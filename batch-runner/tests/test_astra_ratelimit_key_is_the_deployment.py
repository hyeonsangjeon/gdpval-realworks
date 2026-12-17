"""A served-model name in Foundry's x-ratelimit-key must not erase the served model.

P0 (run 50170532159, 2026-12-17) sent one native turn to gpt-6-astra. Foundry
answered HTTP 200 with a complete stream, ``"model": "gpt-6-astra"`` in the
response object, ``x-ms-served-model: gpt-6-astra-2026-09-03`` and an
``x-ratelimit-key`` header whose value was the deployment name itself. The
capture treats that header as a secret and used its value to redact every
string, so the response fields read ``"model": "[REDACTED]"``, served_model
became not_reported, and the capture stopped the turn on
served_model_unverified before Codex could run the tool probe.

The fix exempts one thing only: a response-header value that is exactly a
served-model name this capture accepts (NATIVE_DIAGNOSTIC_MODELS, which is
public). The header itself is still written as [REDACTED]. Any other value of
the header, any other deployment's name, request headers and private values
(the resource host) are secrets as before.
"""

from __future__ import annotations

import json
import threading

import pytest

import gpt56_native_response_capture as evidence
import gpt56_pilot_wire_receipt as wire
from .test_gpt56_pilot_provider_observation import UPSTREAM, _body, _post, _upstream, loopback_only  # noqa: F401

pytestmark = pytest.mark.usefixtures("native_hosted_runner")

ASTRA = "gpt-6-astra"
DATED = "gpt-6-astra-2026-09-03"
SOL = "gpt-5.6-sol"


def _response(model, **changes):
    value = json.loads(_body(model))
    value.update(model_version="2026-09-03", reasoning={"effort": "max"}, context_window=1_000_000)
    value.update(changes)
    return value


def _payload(value, kind):
    if kind == "json":
        return json.dumps(value).encode()
    created = {"type": "response.created", "response": {"object": "response", "model": value["model"]}}
    return (b"data: " + json.dumps(created).encode() + b"\r\n\r\ndata: "
            + json.dumps({"type": "response.completed", "response": value}).encode() + b"\r\n\r\n")


def _capture(monkeypatch, tmp_path, *, expected, value, headers, kind):
    store = evidence.NativeResponseArtifacts(tmp_path, "ratelimit-key-responses", expected_model=expected)
    row = {"body": _payload(value, kind), "type": "application/json" if kind == "json" else "text/event-stream",
           "headers": {"x-request-id": "synthetic-request-id", **headers}}
    stop = threading.Event()
    with _upstream(monkeypatch, [row]) as (received, _):
        observer = wire._ProviderHTTPObservation(UPSTREAM, 60, artifacts=store)
        observer.stop_runtime = stop.set
        try:
            result = _post(observer.base_url, body=json.dumps({"model": expected, "input": "x"}).encode())
        finally:
            observer.close()
        assert len(received) == 1
    report = store.report()
    saved = (json.loads((tmp_path / report["responses"][0]["artifact"]["path"]).read_bytes())
             if report["responses"] else None)
    return result, report, saved


@pytest.mark.parametrize("kind", ["json", "sse"])
@pytest.mark.parametrize("expected,served", [(ASTRA, ASTRA), (ASTRA, DATED), (SOL, SOL)])
def test_the_deployment_name_as_ratelimit_key_keeps_the_served_model(monkeypatch, tmp_path, kind, expected, served):
    headers = {"x-ratelimit-key": expected, "x-ms-served-model": served if served != ASTRA else DATED}
    result, report, saved = _capture(monkeypatch, tmp_path, expected=expected, value=_response(served),
                                     headers=headers, kind=kind)
    assert result[0] == 200
    assert report["state"] == "observed" and report["reason"] is None
    assert report["served_model"] == served and report["reasoning_effort"] == "max"
    assert ["x-ratelimit-key", "[REDACTED]"] in saved["headers"]
    assert ["x-ms-served-model", headers["x-ms-served-model"]] in saved["headers"]
    # The fixture body also carries a canary that is redacted on purpose; the model is not.
    assert '"model": "[REDACTED]"' not in saved["body_utf8"]
    assert '"model":"[REDACTED]"' not in saved["body_utf8"]
    assert f'"model": "{served}"' in saved["body_utf8"] or f'"model":"{served}"' in saved["body_utf8"]
    evidence.verify_artifact_bundle(tmp_path, report)


@pytest.mark.parametrize("kind", ["json", "sse"])
@pytest.mark.parametrize("key", ["gpt-6-astra-rate-7", "private-rate-id", "GPT-6-ASTRA"])
def test_any_other_ratelimit_key_is_still_a_secret(monkeypatch, tmp_path, kind, key):
    value = _response(ASTRA, metadata={"echo": key})
    result, report, saved = _capture(monkeypatch, tmp_path, expected=ASTRA, value=value,
                                     headers={"x-ratelimit-key": key}, kind=kind)
    assert result[0] == 200 and report["state"] == "observed" and report["served_model"] == ASTRA
    assert key not in json.dumps(saved)
    assert ["x-ratelimit-key", "[REDACTED]"] in saved["headers"]
    evidence.verify_artifact_bundle(tmp_path, report)


def test_another_deployments_name_is_still_a_secret(monkeypatch, tmp_path):
    # A Sol capture accepts only gpt-5.6-sol; gpt-6-astra in its rate-limit key stays private.
    value = _response(SOL, metadata={"echo": ASTRA})
    result, report, saved = _capture(monkeypatch, tmp_path, expected=SOL, value=value,
                                     headers={"x-ratelimit-key": ASTRA}, kind="json")
    assert result[0] == 200 and report["state"] == "observed" and report["served_model"] == SOL
    assert ASTRA not in json.dumps(saved)


def test_the_exemption_is_for_response_headers_only(tmp_path):
    store = evidence.NativeResponseArtifacts(tmp_path, "ratelimit-key-unit", expected_model=ASTRA)
    exempt = store.begin(200, [("x-ratelimit-key", ASTRA)], [])
    assert ASTRA not in exempt.secrets
    exempt.finished = True
    for request_headers, private in (([("Authorization", ASTRA)], ()), ([], (ASTRA,)),
                                     ([("api-key", DATED)], ())):
        artifact = store.begin(200, [("x-ratelimit-key", ASTRA)], request_headers, private)
        assert set(artifact.secrets) & {ASTRA, DATED}
        artifact.finished = True


def test_before_the_fix_the_deployment_name_erased_the_model(monkeypatch, tmp_path):
    """What P0 hit, replayed against the d16d85fa bytes: same input, served_model_unverified."""
    from pathlib import Path
    import importlib.util
    import sys

    from .test_astra_ratelimit_key_overlay import ROLE, ROOT, restore_pre_ratelimit_key_fix_bytes

    old = restore_pre_ratelimit_key_fix_bytes(ROLE, (ROOT / ROLE).read_bytes())
    path = Path(tmp_path) / "old_capture.py"
    path.write_bytes(old)
    spec = importlib.util.spec_from_file_location("gpt56_native_response_capture_d16d85fa", path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    try:
        spec.loader.exec_module(module)
        store = module.NativeResponseArtifacts(tmp_path, "old-responses", expected_model=ASTRA)
        body = _payload(_response(ASTRA), "sse")
        artifact = store.begin(200, [("x-ratelimit-key", ASTRA)], [])
        assert ASTRA in artifact.secrets
        artifact.feed(body)
        fields = module.response_fields(_response(ASTRA))
        assert fields["served_model"] == ASTRA
        assert artifact.finish(fields, complete=True) == "served_model_unverified"
        assert store.report()["served_model"] == "not_reported"
    finally:
        sys.modules.pop(spec.name, None)
