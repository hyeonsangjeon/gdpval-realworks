"""Hosted-only real Codex 0.147.0 -> production precheck -> scripted HTTP.

No provider, credential or model is used. This is wiring evidence, never
served-model/capability evidence. NAS runs must not select this integration.
"""

import json
import os
import re
import sys

import pytest

from core import codex_runner, runner_environment
from core.codex_runtime_config import CodexProviderSettings, require_pinned_runtime
import gpt56_pilot_wire_receipt as wire
from scripts import diagnose_codex_foundry_connection as diagnostic
from .test_codex_retry_pins_are_enforced import _token_printer
from .test_gpt56_pilot_provider_observation import MODEL, UPSTREAM, _upstream, loopback_only


pytestmark = [pytest.mark.integration, pytest.mark.skipif(
    os.environ.get("GDPVAL_NATIVE_LOOPBACK_PROOF") != "1",
    reason="explicit hosted model-free runtime proof only",
)]


def _scripted_response(*, report_context=True):
    response = {"object": "response", "id": "synthetic-response", "model": MODEL,
                "model_version": "synthetic-test-version", "reasoning": {"effort": "max"},
                "context_window": 1_000_000, "status": "completed",
                "usage": {"input_tokens": 90, "output_tokens": 1, "total_tokens": 91,
                          "input_tokens_details": {"cached_tokens": 0},
                          "output_tokens_details": {"reasoning_tokens": 0}}}
    if not report_context:
        response.pop("context_window")
    message = {"type": "message", "id": "synthetic-message", "role": "assistant",
               "status": "completed", "content": [{"type": "output_text", "text": "CONNECTED"}]}
    events = [
        {"type": "response.created", "response": {"object": "response", "id": "synthetic-response",
                                                  "model": MODEL, "status": "in_progress"}},
        {"type": "response.output_item.done", "output_index": 0, "item": message},
        {"type": "response.completed", "response": {**response, "output": [message]}},
    ]
    return b"".join(b"event: " + event["type"].encode() + b"\ndata: "
                    + json.dumps(event).encode() + b"\n\n" for event in events)


def _input_shape(value):
    """Only schema labels and value types, never text, references or payloads."""
    def label(raw):
        return raw if type(raw) is str and re.fullmatch(r"[a-z_]{1,48}", raw) else None
    result = {"container": type(value).__name__}
    if type(value) is not list:
        return result
    result["items"] = []
    for item in value[:32]:
        if type(item) is not dict:
            result["items"].append({"container": type(item).__name__})
            continue
        content = item.get("content")
        row = {"type": label(item.get("type")), "role": label(item.get("role")),
               "content_container": type(content).__name__,
               "opaque_fields_present": [key for key in (
                   "encrypted_content", "image_url", "file_id", "file_data", "file_url", "audio")
                   if item.get(key) is not None]}
        if item.get("type") == "additional_tools":
            tools = item.get("tools")
            row["local_definitions_only"] = wire._local_tool_definitions(tools, namespaces=True)
            row["definition_count"] = len(tools) if type(tools) is list else None
            row["definition_types"] = [label(tool.get("type")) if type(tool) is dict else None
                                       for tool in tools[:32]] if type(tools) is list else []
        if type(content) is list:
            row["parts"] = [{"container": type(part).__name__,
                              "type": label(part.get("type")) if type(part) is dict else None,
                              "text_container": type(part.get("text")).__name__ if type(part) is dict else None}
                             for part in content[:32]]
        result["items"].append(row)
    return result


def test_real_pinned_sol_diagnostic_passes_unchanged_token_precheck(monkeypatch, tmp_path):
    # Actual runner admission, never the synthetic native_hosted_runner fixture.
    host = runner_environment.require_execution()
    require_pinned_runtime()
    printer, _ = _token_printer(tmp_path)
    monkeypatch.setenv("GDPVAL_CODEX_RUN_ROOT", str(tmp_path / "isolated-runtimes"))
    monkeypatch.setattr(codex_runner, "resolve_run_root_base", lambda: tmp_path / "isolated-runtimes")

    class FakeAuthSettings(CodexProviderSettings):
        def auth_command(self, source_environment=None):
            return [sys.executable, str(printer)]

    settings = FakeAuthSettings(endpoint=UPSTREAM, model=MODEL, reasoning_effort="max",
                                model_context_window=1_000_000)
    shapes, ingress = [], []
    original_precheck = wire._ProviderHTTPObservation._token_request
    original_forward = wire._ProviderHTTPObservation.forward

    def observe_precheck(self, body, suffix):
        # Do not publish arbitrary body values, prompt text or headers. These
        # facts locate the refusal without changing the production decision.
        try:
            document = json.loads(body)
            tools = document.get("tools", [])
            shape = {"bytes": len(body), "text_input": wire._text_input(document.get("input")),
                     "input_shape": _input_shape(document.get("input")),
                     "tool_count": len(tools), "local_tools_only": all(
                         tool.get("type") in {"function", "custom"} for tool in tools),
                     "sol_requested": document.get("model") == MODEL,
                     "max_requested": (document.get("reasoning") or {}).get("effort") == "max",
                     "opaque_context_keys": [key for key in (
                         "previous_response_id", "conversation", "prompt", "context_management")
                         if document.get(key) is not None]}
        except (ValueError, TypeError, AttributeError):
            shape = {"json_shape": "uninspectable"}
        shapes.append(shape)
        try:
            admitted = original_precheck(self, body, suffix)
        except wire._TokenPrecheckRefused as error:
            shape["refusal"] = error.reason
            raise
        shape["forwarded_max_output_tokens"] = json.loads(admitted)["max_output_tokens"]
        return admitted

    def observe_ingress(self, handler):
        ingress.append({"json_content_type": handler.headers.get("Content-Type", "").lower().replace(" ", "")
                        in {"application/json", "application/json;charset=utf-8"},
                        "identity_encoding": handler.headers.get("Content-Encoding", "identity").lower() == "identity"})
        return original_forward(self, handler)

    monkeypatch.setattr(wire._ProviderHTTPObservation, "_token_request", observe_precheck)
    monkeypatch.setattr(wire._ProviderHTTPObservation, "forward", observe_ingress)
    with _upstream(monkeypatch, [{"body": _scripted_response(), "type": "text/event-stream",
                                 "headers": {"x-ratelimit-remaining-tokens": "0"}}]) as (received, _):
        record = diagnostic.probe(settings, timeout=30, response_artifact_parent=tmp_path)
    proof = {"schema": "sol_native_loopback/1", "evidence_type": "synthetic_model_free",
             "model_calls": 0, "fake_upstream_requests": len(received),
             "ingress": list(ingress), "request_shapes": list(shapes), "verdict": record["verdict"],
             "runner": host, "observed": record["observed"]}
    destination = os.environ.get("GDPVAL_NATIVE_LOOPBACK_REPORT")
    if destination:
        from pathlib import Path
        Path(destination).write_text(json.dumps(proof, indent=2) + "\n")
    assert len(received) == 1, json.dumps(proof)
    assert len(shapes) == 1 and ingress == [{"json_content_type": True, "identity_encoding": True}]
    assert shapes[0]["text_input"] and shapes[0]["local_tools_only"]
    assert shapes[0]["sol_requested"] and shapes[0]["max_requested"]
    assert shapes[0]["opaque_context_keys"] == []
    assert shapes[0]["forwarded_max_output_tokens"] == 10_000
    assert record["verdict"] == diagnostic.VERDICT_CONNECTED, json.dumps(proof)
    assert record["observed"]["provider_transport"]["native_request_count"] == 1
    assert record["observed"]["provider_transport"]["runtime_caps"]["stop_reason"] is None
    assert record["observed"]["provider_response_evidence"]["state"] == "observed"
    # Owner decision 2026-10-30: the held catalog lifts Codex 0.147.0's bundled
    # 272,000 Sol maximum, so the app-server reports the requested window.
    assert record["observed"]["usage"]["model_context_window"] == 1_000_000, json.dumps(proof)
    assert not list((tmp_path / "isolated-runtimes").glob("**/workspace"))

    # The observed live response shape, replayed with NO provider/credential/
    # model: HTTP 200 without a context window is recorded as not_reported and
    # the turn completes (owner decision 2026-10-30), instead of a refusal.
    refused_root = tmp_path / "missing-context"
    refused_root.mkdir(mode=0o700)
    with _upstream(monkeypatch, [{"body": _scripted_response(report_context=False),
                                 "type": "text/event-stream",
                                 "headers": {"x-ratelimit-remaining-tokens": "0"}}]) as (denied_received, _):
        refused = diagnostic.probe(settings, timeout=30, response_artifact_parent=refused_root)
    proof["missing_context_case"] = {"verdict": refused["verdict"],
        "fake_upstream_requests": len(denied_received),
        "state": refused["observed"]["provider_response_evidence"]["state"],
        "context_tokens": refused["observed"]["provider_response_evidence"]["context_tokens"],
        "stop_reason": refused["observed"]["provider_transport"]["runtime_caps"]["stop_reason"]}
    if destination:
        Path(destination).write_text(json.dumps(proof, indent=2) + "\n")
    assert proof["missing_context_case"] == {
        "verdict": diagnostic.VERDICT_CONNECTED, "fake_upstream_requests": 1,
        "state": "observed", "context_tokens": "not_reported", "stop_reason": None,
    }, json.dumps(proof)
    assert not list((tmp_path / "isolated-runtimes").glob("**/workspace"))


# ── PR-B: the Astra tool probe, same real binary, same production precheck ────

ASTRA = "gpt-6-astra"
TOOL_PROBE_COMMAND = "printf TOOLS-OK > tool_probe.txt && cat tool_probe.txt"


def _astra_events(index, items, *, output_tokens):
    response = {"object": "response", "id": f"synthetic-astra-{index}", "model": ASTRA,
                "model_version": "2026-09-03", "reasoning": {"effort": "max"},
                "context_window": 1_000_000, "status": "completed",
                "usage": {"input_tokens": 20_000, "output_tokens": output_tokens,
                          "total_tokens": 20_000 + output_tokens,
                          "input_tokens_details": {"cached_tokens": 0},
                          "output_tokens_details": {"reasoning_tokens": output_tokens // 2}}}
    events = [{"type": "response.created", "response": {"object": "response", "id": response["id"],
                                                        "model": ASTRA, "status": "in_progress"}}]
    events += [{"type": "response.output_item.done", "output_index": n, "item": item}
               for n, item in enumerate(items)]
    events.append({"type": "response.completed", "response": {**response, "output": items}})
    return b"".join(b"event: " + event["type"].encode() + b"\ndata: "
                    + json.dumps(event).encode() + b"\n\n" for event in events)


def _offered_tools(document):
    found = {}

    def walk(tools, namespace=None):
        for tool in tools or ():
            if type(tool) is not dict:
                continue
            if tool.get("type") == "namespace":
                walk(tool.get("tools"), tool.get("name"))
            else:
                found.setdefault(tool.get("name") or tool.get("type"), (tool.get("type"), namespace))

    walk(document.get("tools"))
    for item in document.get("input") or ():
        if type(item) is dict and item.get("type") == "additional_tools":
            walk(item.get("tools"))
    return found


def _tool_call(index, document):
    """The shell call the request offers: code-mode exec, else exec_command, else shell_command."""
    tools = _offered_tools(document)
    if tools.get("exec", (None,))[0] == "custom":
        script = ('const r = await tools.exec_command({cmd: %s, yield_time_ms: 10000});\n'
                  'text(typeof r === "string" ? r : JSON.stringify(r));\n') % json.dumps(TOOL_PROBE_COMMAND)
        return {"type": "custom_tool_call", "id": f"ctc_{index}", "call_id": "c_probe", "name": "exec",
                "input": script, "status": "completed"}
    for name, arguments in (("exec_command", {"cmd": TOOL_PROBE_COMMAND, "yield_time_ms": 10000}),
                            ("shell_command", {"command": TOOL_PROBE_COMMAND, "timeout_ms": 10000})):
        if name in tools:
            item = {"type": "function_call", "id": f"fc_{index}", "call_id": "c_probe", "name": name,
                    "arguments": json.dumps(arguments), "status": "completed"}
            if tools[name][1]:
                item["namespace"] = tools[name][1]
            return item
    raise AssertionError("no shell tool offered: " + ",".join(sorted(map(str, tools))))


class _ReactiveRows:
    """Rows built from the request they answer; _upstream reads rows[len(received) - 1]."""

    def __init__(self, received):
        self.received = received

    def __getitem__(self, index):
        document = json.loads(self.received[index][1])
        answered = any(type(item) is dict and item.get("call_id") == "c_probe"
                       and str(item.get("type", "")).endswith("_output") for item in document.get("input") or ())
        if not answered:
            items = [{"type": "reasoning", "id": f"rs_{index}",
                      "summary": [{"type": "summary_text", "text": "write, run, reply"}],
                      "encrypted_content": "gAAAAB-synthetic-opaque-reasoning"},
                     _tool_call(index, document)]
            output_tokens = 120
        else:
            items = [{"type": "message", "id": f"msg_{index}", "role": "assistant", "status": "completed",
                      "content": [{"type": "output_text", "text": "TOOLS-OK"}]}]
            output_tokens = 30
        return {"body": _astra_events(index, items, output_tokens=output_tokens), "type": "text/event-stream",
                "headers": {"x-ratelimit-remaining-tokens": "0"}}


def test_real_pinned_astra_tool_probe_passes_the_token_precheck(monkeypatch, tmp_path):
    import native_diagnostic_controls as helper

    host = runner_environment.require_execution()
    require_pinned_runtime()
    printer, _ = _token_printer(tmp_path)
    monkeypatch.setenv("GDPVAL_CODEX_RUN_ROOT", str(tmp_path / "isolated-runtimes"))
    monkeypatch.setattr(codex_runner, "resolve_run_root_base", lambda: tmp_path / "isolated-runtimes")

    class FakeAuthSettings(CodexProviderSettings):
        def auth_command(self, source_environment=None):
            return [sys.executable, str(printer)]

    settings = FakeAuthSettings(endpoint=UPSTREAM, model=ASTRA, reasoning_effort="max",
                                model_context_window=1_000_000)
    forwarded = []
    original_precheck = wire._ProviderHTTPObservation._token_request

    refused = []

    def observe_precheck(self, body, suffix):
        try:
            admitted = original_precheck(self, body, suffix)
        except wire._TokenPrecheckRefused as error:
            # Schema labels and types only, never text (see _input_shape).
            document = json.loads(body)
            refused.append({"reason": error.reason, "input_shape": _input_shape(document.get("input")),
                            "replayed_text_input": wire._text_input(document.get("input"), replayed=True)})
            raise
        document = json.loads(admitted)
        forwarded.append({"model": document.get("model"),
                          "effort": (document.get("reasoning") or {}).get("effort"),
                          "max_output_tokens": document.get("max_output_tokens"),
                          "input_types": sorted({str(item.get("type")) for item in document.get("input") or ()
                                                 if type(item) is dict})})
        return admitted

    monkeypatch.setattr(wire._ProviderHTTPObservation, "_token_request", observe_precheck)
    rows = _ReactiveRows(None)
    with _upstream(monkeypatch, rows) as (received, _):
        rows.received = received
        record = diagnostic.probe(settings, timeout=120, response_artifact_parent=tmp_path, prompt="tool-probe")
    proof = {"schema": "astra_native_loopback/1", "evidence_type": "synthetic_model_free", "model_calls": 0,
             "fake_upstream_requests": len(received), "forwarded": forwarded, "refused": refused,
             "verdict": record["verdict"],
             "runner": host, "observed": record["observed"]}
    destination = os.environ.get("GDPVAL_NATIVE_LOOPBACK_REPORT")
    if destination:
        from pathlib import Path
        Path(destination + ".astra.json").write_text(json.dumps(proof, indent=2) + "\n")
    assert len(received) == len(forwarded) >= 2, json.dumps(proof)
    assert all(row["model"] == ASTRA and row["effort"] == "max" for row in forwarded), json.dumps(proof)
    maxima = [row["max_output_tokens"] for row in forwarded]
    assert maxima[0] == 10_000 and maxima == sorted(maxima, reverse=True) and maxima[-1] < 10_000
    assert "reasoning" in forwarded[-1]["input_types"], json.dumps(proof)
    observed = record["observed"]
    assert observed["usage"]["model_context_window"] == 1_000_000, json.dumps(proof)
    assert observed["tool_probe"] == {"present": True, "matched": True, "bytes": 8}, json.dumps(proof)
    assert record["verdict"] == diagnostic.VERDICT_CONNECTED, json.dumps(proof)
    assert record["note"] == diagnostic.connected_note("tool-probe")
    assert record["request"]["prompt_id"] == "tool-probe/write-run-return/1"
    audit = observed["rollout_audit"]
    assert audit["exit"] == 0 and audit["files"] >= 1 and audit["unknown_types"] == 0, json.dumps(proof)
    assert audit["models"] == {"slugs": [ASTRA], "unrecognised": 0}
    assert observed["provider_response_evidence"]["state"] == "observed"
    assert observed["provider_transport"]["runtime_caps"]["stop_reason"] is None
    budget = observed["diagnostic_budget"]
    assert budget["full_attempt_reference_reserve_usd"] == "14.9625"
    helper.verify_astra_diagnostic_reservation(tmp_path, record["settings"], budget)
    assert not (tmp_path / diagnostic.SOL_DIAGNOSTIC_RESERVATION).exists()
    assert not list((tmp_path / "isolated-runtimes").glob("**/workspace"))
