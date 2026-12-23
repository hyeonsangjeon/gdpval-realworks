"""PR-B: the native diagnostic for gpt-6-astra, offline (synthetic upstream, no model, no money).

* the response capture admits gpt-6-astra and its dated form as served
  models of an Astra diagnostic, and nothing else; Sol's checks do not move;
* the wire receipt's precheck admits an Astra request in diagnostic mode
  only, plus the reasoning items and tool-output parts 0.147.0 replays after
  a tool turn, while the pilot and budget modes refuse both as before;
* the held Astra catalog reaches Codex through the observer at every window;
* the Astra reservation is one full bounded attempt at the long-tier list
  rates x margin (14.9625 USD), verified like Sol's (still 7.20); and
* the workflow's leak check verifies it, admits tool execution only for the
  tool probe and accepts the rollout audit only as its closed projection.
"""

from __future__ import annotations

import ast
import hashlib
import json
import threading
from decimal import Decimal
from pathlib import Path

import pytest

pytestmark = pytest.mark.usefixtures("native_hosted_runner")

import gpt56_native_response_capture as evidence
import gpt56_pilot_wire_receipt as wire
import native_diagnostic_controls as helper
import sol_batch_controls as controls
from core.codex_runtime_config import CodexProviderSettings, _toml_literal
from scripts import diagnose_codex_foundry_connection as diagnostic
from .test_gpt56_pilot_provider_observation import CANARY, UPSTREAM, _body, _post, _upstream, loopback_only  # noqa: F401

ASTRA = "gpt-6-astra"
DATED = "gpt-6-astra-2026-09-03"
SOL = "gpt-5.6-sol"


def _response(model=ASTRA, **changes):
    value = json.loads(_body(model))
    value.update(model_version="2026-09-03", reasoning={"effort": "max"}, context_window=1_000_000)
    value.update(changes)
    return value


def _astra_record(monkeypatch, tmp_path, value, *, request_model=ASTRA):
    store = evidence.NativeResponseArtifacts(tmp_path, "astra-responses", expected_model=ASTRA)
    row = {"body": json.dumps(value).encode(), "type": "application/json",
           "headers": {"x-request-id": "synthetic-request-id"}}
    stop = threading.Event()
    with _upstream(monkeypatch, [row]) as (received, _):
        observer = wire._ProviderHTTPObservation(UPSTREAM, 60, artifacts=store)
        observer.stop_runtime = stop.set
        try:
            result = _post(observer.base_url, body=json.dumps({"model": request_model, "input": "x"}).encode())
        finally:
            observer.close()
    return result, observer, store, received


# -- the response capture -------------------------------------------------------


def test_the_native_models_are_the_runnable_profiles_and_the_dated_form_is_the_rates_records():
    runnable = {slug for slug, profile in controls.PROFILES.items() if profile.runnable}
    # gpt-6.2-astra solves on the batch path only: this diagnostic was not opened to it.
    assert set(evidence.NATIVE_DIAGNOSTIC_MODELS) == runnable - {controls.ASTRA62_MODEL} == {SOL, ASTRA}
    assert evidence.NATIVE_DIAGNOSTIC_MODELS[SOL] == frozenset({SOL})
    record = json.loads(controls.ASTRA_RATES_PATH.read_bytes())
    assert evidence.NATIVE_DIAGNOSTIC_MODELS[ASTRA] == frozenset({ASTRA, ASTRA + "-" + record["model_version"]})
    assert DATED in evidence.NATIVE_DIAGNOSTIC_MODELS[ASTRA]


@pytest.mark.parametrize("model", ["gpt-5.4", DATED, "GPT-6-ASTRA", "gpt-6.2-astra", None, 1])
def test_artifacts_refuse_an_expected_model_that_is_not_a_native_diagnostic_model(tmp_path, model):
    with pytest.raises(evidence.ResponseCaptureRefused, match="native_response_fields_invalid"):
        evidence.NativeResponseArtifacts(tmp_path, "x", expected_model=model)
    assert not (tmp_path / "x").exists()


@pytest.mark.parametrize("served", [ASTRA, DATED])
def test_an_astra_diagnostic_accepts_either_served_form(monkeypatch, tmp_path, served):
    result, observer, store, received = _astra_record(monkeypatch, tmp_path, _response(served))
    assert result[0] == 200 and len(received) == 1
    assert json.loads(received[0][1])["model"] == ASTRA
    report = store.report()
    assert report["state"] == "observed" and report["served_model"] == served
    assert observer.stop_reason is None
    summary = observer.summary()
    assert summary["served_model"] == served
    assert wire.bounded_provider_observation(summary, allowed=evidence.NATIVE_DIAGNOSTIC_MODELS[ASTRA]) == summary


@pytest.mark.parametrize("served,reason", [
    (SOL, "served_model_mismatch"), ("gpt-6-astra-2027-01-01", "served_model_mismatch"),
    ("GPT-6-ASTRA", "served_model_mismatch"),
])
def test_an_astra_diagnostic_stops_on_any_other_served_model(monkeypatch, tmp_path, served, reason):
    result, observer, store, _ = _astra_record(monkeypatch, tmp_path, _response(served))
    assert result == (502, b"")
    assert store.report()["reason"] in (reason, "served_model_unverified")
    assert observer.stop_reason is not None


def test_an_astra_diagnostic_refuses_a_sol_request_before_it_leaves(monkeypatch, tmp_path):
    result, observer, store, received = _astra_record(monkeypatch, tmp_path, _response(), request_model=SOL)
    assert received == [] and result[0] != 200


# -- the wire receipt -------------------------------------------------------------


def _replayed_input():
    return [
        {"type": "message", "role": "user", "content": [{"type": "input_text", "text": "probe"}]},
        {"type": "reasoning", "id": "rs_1", "summary": [{"type": "summary_text", "text": "plan"}],
         "encrypted_content": "gAAAA-opaque"},
        {"type": "custom_tool_call", "call_id": "c1", "name": "exec", "input": "text('x')"},
        {"type": "custom_tool_call_output", "call_id": "c1",
         "output": [{"type": "input_text", "text": "Script completed"}, {"type": "input_text", "text": "x"}]},
        {"type": "function_call", "call_id": "c2", "name": "exec_command", "arguments": "{}"},
        {"type": "function_call_output", "call_id": "c2", "output": [{"type": "input_text", "text": "ok"}]},
    ]


def test_replayed_mode_admits_what_0_147_0_replays_and_only_that():
    items = _replayed_input()
    assert wire._text_input(items, replayed=True) is True
    # The pilot and budget modes refuse both kinds, as before.
    assert wire._text_input(items) is False
    assert wire._text_input([items[1]]) is False and wire._text_input([items[3]]) is False
    for damaged in (
        {**items[1], "extra": 1},
        {**items[1], "summary": [{"type": "summary_text", "text": "x", "more": 1}]},
        {**items[1], "summary": [{"type": "input_image", "text": "x"}]},
        {**items[1], "encrypted_content": {"blob": 1}},
        {**items[3], "output": [{"type": "input_image", "image_url": "data:"}]},
        {**items[3], "output": [{"type": "input_text", "text": "x", "extra": 1}]},
        {**items[3], "output": [{"type": "input_text", "text": 1}]},
        {**items[5], "output": [{"type": "input_file", "file_id": "f"}]},
        {"type": "message", "role": "user", "content": [{"type": "input_text", "text": "x"}],
         "encrypted_content": "opaque"},
    ):
        assert wire._text_input([items[0], damaged], replayed=True) is False, damaged


def _observer(tmp_path, *, model):
    artifacts = evidence.NativeResponseArtifacts(tmp_path, "wire-" + model.replace(".", "-"), expected_model=model)
    return wire._ProviderHTTPObservation(UPSTREAM, 60, artifacts=artifacts)


def _request(model, items):
    return json.dumps({"model": model, "input": items, "stream": True}, separators=(",", ":")).encode()


@pytest.mark.parametrize("own,other", [(ASTRA, SOL), (SOL, ASTRA)])
def test_the_precheck_admits_its_artifacts_model_and_refuses_the_other(tmp_path, own, other):
    observer = _observer(tmp_path, model=own)
    try:
        assert observer.request_model == own
        assert observer.served_models == (None if own == SOL else evidence.NATIVE_DIAGNOSTIC_MODELS[ASTRA])
        sent = json.loads(observer._token_request(_request(own, _replayed_input()), "/responses"))
        assert sent["model"] == own and sent["max_output_tokens"] == 10_000
        with pytest.raises(wire._TokenPrecheckRefused):
            observer._token_request(_request(other, "x"), "/responses")
    finally:
        observer.close()


def test_the_pilot_mode_still_refuses_replayed_items_and_binds_only_sol(tmp_path):
    pilot = wire._ProviderHTTPObservation(UPSTREAM, 60)
    try:
        assert pilot.request_model == SOL and pilot.served_models is None
        with pytest.raises(wire._TokenPrecheckRefused):
            pilot._token_request(_request(SOL, _replayed_input()), "/responses")
    finally:
        pilot.close()
    astra = _observer(tmp_path, model=ASTRA)
    try:
        budget = wire._NativeRequestBudget(["a", "b", "c", "d", "e"])
        with pytest.raises(wire.PilotWireReceiptRefused):
            astra.bind_budget(budget, "a")
    finally:
        astra.close()


def test_the_response_parser_takes_the_astra_set_and_keeps_the_sol_pattern_by_default():
    allowed = evidence.NATIVE_DIAGNOSTIC_MODELS[ASTRA]
    for model, expected in ((ASTRA, (ASTRA, None)), (DATED, (DATED, None)),
                            (SOL, (None, "response_model_not_allowlisted")),
                            ("gpt-6-astra-2027-01-01", (None, "response_model_not_allowlisted"))):
        parser = wire._ResponseModel("application/json", "identity", 200, allowed=allowed)
        parser.feed(_body(model))
        assert parser.finish() == expected, model
    parser = wire._ResponseModel("application/json", "identity", 200)
    parser.feed(_body(SOL))
    assert parser.finish() == (SOL, None)
    parser = wire._ResponseModel("application/json", "identity", 200)
    parser.feed(_body(ASTRA))
    assert parser.finish() == (None, "response_model_not_allowlisted")
    # Two forms in one stream still differ.
    parser = wire._ResponseModel("text/event-stream", "", 200, allowed=allowed)
    for model in (ASTRA, DATED):
        parser.feed(b"data: " + json.dumps({"type": "response.created",
                                            "response": json.loads(_body(model))}).encode() + b"\n\n")
    assert parser.finish()[1] == "response_models_differ"


def test_the_bounded_projection_keeps_its_default():
    summary = wire._provider_summary(None)
    for model, default, astra in ((SOL, True, False), (ASTRA, False, True), (DATED, False, True)):
        raw = {**summary, "native_request_count": 1, "native_request_count_reason": None,
               "served_model": model, "served_model_reason": None}
        assert (wire.bounded_provider_observation(raw) == raw) is default, model
        assert (wire.bounded_provider_observation(
            raw, allowed=evidence.NATIVE_DIAGNOSTIC_MODELS[ASTRA]) == raw) is astra, model


def test_the_astra_catalog_is_handed_over_at_every_window_and_a_changed_byte_refuses(tmp_path):
    held = (controls.ASTRA_CATALOG_PATH, controls.ASTRA_CATALOG_SHA256)
    expected = ("model_catalog_json=" + _toml_literal(str(controls.ASTRA_CATALOG_PATH)),)
    for overrides in ((), ("model_context_window=1000000",), ("model_context_window=200000",)):
        assert wire._long_context_catalog(overrides, model=ASTRA, held=held) == expected
    for bad in (None, (str(held[0]), held[1]), (held[0], "0" * 64)):
        with pytest.raises(wire.PilotWireReceiptRefused):
            wire._long_context_catalog(("model_context_window=1000000",), model=ASTRA, held=bad)
    with pytest.raises(wire.PilotWireReceiptRefused):
        wire._long_context_catalog(('model_catalog_json="x"',), model=ASTRA, held=held)
    with pytest.raises(wire.PilotWireReceiptRefused):
        wire._long_context_catalog(("model_context_window=1", "model_context_window=2"), model=ASTRA, held=held)
    copy = tmp_path / "astra.json"
    data = bytearray(controls.ASTRA_CATALOG_PATH.read_bytes())
    data[100] ^= 0x01
    copy.write_bytes(bytes(data))
    with pytest.raises(wire.PilotWireReceiptRefused):
        wire._long_context_catalog((), model=ASTRA, held=(copy, controls.ASTRA_CATALOG_SHA256))
    # Sol's path refuses a held argument and is otherwise unchanged.
    with pytest.raises(wire.PilotWireReceiptRefused):
        wire._long_context_catalog(("model_context_window=1000000",), held=held)
    assert wire._long_context_catalog(()) == ()


def test_the_wire_receipt_does_not_import_the_batch_controls():
    tree = ast.parse(Path(wire.__file__).read_text(encoding="utf-8"))
    names = {alias.name for node in ast.walk(tree) if isinstance(node, ast.Import) for alias in node.names}
    names |= {node.module for node in ast.walk(tree) if isinstance(node, ast.ImportFrom) and node.module}
    assert not any(name.split(".")[0] == "sol_batch_controls" for name in names)
    assert "native_diagnostic_controls" not in names


# -- the reservation ---------------------------------------------------------------


def _astra_description(**changes):
    settings = CodexProviderSettings(endpoint=UPSTREAM + "/", model=ASTRA, reasoning_effort="max",
                                     model_context_window=1_000_000, **changes)
    return diagnostic.describe_settings(settings)


def test_the_helper_fingerprint_is_the_scripts():
    description = _astra_description()
    assert helper._settings_fingerprint(description) == diagnostic.settings_fingerprint(description)
    assert diagnostic._astra_diagnostic_budget is helper._astra_diagnostic_budget
    assert diagnostic.verify_astra_diagnostic_reservation is helper.verify_astra_diagnostic_reservation


def test_the_astra_reservation_is_one_full_attempt_at_long_list_rates(tmp_path):
    description = _astra_description()
    budget = helper._astra_diagnostic_budget(description)
    assert budget["full_attempt_reference_reserve_usd"] == "14.9625"
    assert budget["rates_usd_per_million"] == {"input_plus_cache_write": "47.25", "output": "78.75"}
    assert budget["attempt_reserve_bound_usd"] == "60"
    assert budget["caps_record_sha256"] == wire.NATIVE_CAPS_SHA256
    assert wire.NATIVE_CAPS_SHA256.startswith("7c3c139b")
    assert budget["attempt_caps"] == wire._native_caps()["per_attempt"]
    assert (budget["attempt_caps"]["input_tokens"], budget["attempt_caps"]["output_tokens"]) == (300_000, 10_000)
    assert budget["rates_source"] == {"path": controls.ASTRA_RATES_RELATIVE, "sha256": controls.ASTRA_RATES_SHA256}
    assert budget["booking_basis"] == controls.BASIS_ASTRA_LIST_20261216
    assert budget["owner_approval"] is None
    assert budget["shared_pilot_ledger_updated"] is budget["pilot_progression_allowed"] is False
    assert budget["requires_reconciliation_before_pilot"] is True
    assert budget["actual_billing_hard_limit_verified"] is False
    assert budget["settings_fingerprint"] == diagnostic.settings_fingerprint(description)
    assert budget["retries"] == {"request_max_retries": 0, "stream_max_retries": 0}
    assert (Decimal(300_000) * Decimal("47.25") + Decimal(10_000) * Decimal("78.75")) / Decimal(10**6) == Decimal(
        budget["full_attempt_reference_reserve_usd"])

    reserved = helper._reserve_astra_diagnostic(tmp_path, description)
    path = tmp_path / helper.ASTRA_DIAGNOSTIC_RESERVATION
    assert reserved["reservation_file"] == {"path": helper.ASTRA_DIAGNOSTIC_RESERVATION,
                                            "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    helper.verify_astra_diagnostic_reservation(tmp_path, description, reserved)
    with pytest.raises(FileExistsError):
        helper._reserve_astra_diagnostic(tmp_path, description)
    # Another fingerprint, a changed byte or a changed receipt refuses.
    moved = {**description, "held_catalog": {**description["held_catalog"], "sha256": "0" * 64}}
    with pytest.raises(ValueError, match="^diagnostic_budget_unverified$"):
        helper.verify_astra_diagnostic_reservation(tmp_path, moved, reserved)
    with pytest.raises(ValueError, match="^diagnostic_budget_unverified$"):
        helper.verify_astra_diagnostic_reservation(tmp_path, description, {**reserved, "owner_approval": "x"})
    path.write_bytes(path.read_bytes() + b"\n")
    with pytest.raises(ValueError, match="^diagnostic_budget_unverified$"):
        helper.verify_astra_diagnostic_reservation(tmp_path, description, reserved)


@pytest.mark.parametrize("change", ["retries", "deployment", "effort", "window", "no-controls"])
def test_the_astra_reservation_refuses_other_settings(tmp_path, change):
    description = _astra_description()
    if change == "retries":
        description = _astra_description(request_max_retries=1)
    elif change == "deployment":
        description = {**description, "deployment": SOL}
    elif change == "effort":
        description = {**description, "requested_controls": {**description["requested_controls"],
                                                             "reasoning_effort": "xhigh"}}
    elif change == "window":
        description = {**description, "requested_controls": {**description["requested_controls"],
                                                             "model_context_window": 1_050_000}}
    else:
        description = {key: value for key, value in description.items() if key != "requested_controls"}
    with pytest.raises(ValueError):
        helper._reserve_astra_diagnostic(tmp_path, description)
    assert not (tmp_path / helper.ASTRA_DIAGNOSTIC_RESERVATION).exists()
    with pytest.raises(ValueError, match="^diagnostic_budget_unverified$"):
        helper.verify_astra_diagnostic_reservation(tmp_path, description, {})


def test_a_reserve_over_the_astra_attempt_bound_refuses(tmp_path, monkeypatch):
    pricing = controls.load_astra_list_pricing()
    import dataclasses

    doubled = dataclasses.replace(pricing, fallback=dataclasses.replace(
        pricing.fallback, input=pricing.fallback.input * 5, cache_write=pricing.fallback.cache_write * 5))
    monkeypatch.setattr(controls, "load_astra_list_pricing", lambda: doubled)
    with pytest.raises(ValueError, match="usd_ceiling_exceeded"):
        helper._reserve_astra_diagnostic(tmp_path, _astra_description())
    assert not (tmp_path / helper.ASTRA_DIAGNOSTIC_RESERVATION).exists()


def test_sols_reservation_is_unchanged(tmp_path):
    settings = CodexProviderSettings(endpoint=UPSTREAM + "/", model=SOL, reasoning_effort="max",
                                     model_context_window=1_000_000)
    description = diagnostic.describe_settings(settings)
    budget = diagnostic._sol_diagnostic_budget(description)
    assert budget["full_attempt_reference_reserve_usd"] == "7.20"
    assert diagnostic.SOL_DIAGNOSTIC_RESERVATION == "codex-foundry-sol-diagnostic-reservation.json"


# -- the tool probe file and the rollout audit -----------------------------------


def test_the_tool_probe_file_is_read_bounded_and_never_through_a_link(tmp_path):
    assert helper.read_tool_probe(tmp_path) == {"present": False, "matched": False, "bytes": 0}
    (tmp_path / "tool_probe.txt").write_bytes(b"TOOLS-OK\n")
    assert helper.read_tool_probe(tmp_path) == {"present": True, "matched": True, "bytes": 9}
    (tmp_path / "tool_probe.txt").write_bytes(b"TOOLS-NO")
    assert helper.read_tool_probe(tmp_path)["matched"] is False
    (tmp_path / "tool_probe.txt").write_bytes(b"TOOLS-OK" + b" " * 100)
    assert helper.read_tool_probe(tmp_path) == {"present": True, "matched": True, "bytes": 64}
    (tmp_path / "tool_probe.txt").unlink()
    (tmp_path / "elsewhere.txt").write_bytes(b"TOOLS-OK")
    (tmp_path / "tool_probe.txt").symlink_to(tmp_path / "elsewhere.txt")
    assert helper.read_tool_probe(tmp_path)["present"] is False
    (tmp_path / "tool_probe.txt").unlink()
    (tmp_path / "tool_probe.txt").mkdir()
    assert helper.read_tool_probe(tmp_path)["present"] is False


FIXTURES = controls.ROOT / "scripts" / "__tests__" / "fixtures" / "codex_rollouts"


def test_the_rollout_audit_projection_is_closed(tmp_path):
    home = tmp_path / "home"
    (home / "sessions" / "2026").mkdir(parents=True)
    # No rollout at all (a diagnostic that failed before any thread started)
    # is exit 2, never the clean 0.
    assert helper.audit_rollouts(home, model=ASTRA) == {
        "exit": 2, "files": 0, "models": {"slugs": [], "unrecognised": 0}, "unknown_types": 0, "findings": {}}
    assert helper.audit_rollouts(tmp_path / "missing-home", model=ASTRA)["exit"] == 2
    for source in sorted((FIXTURES / "V-single-spawn-c-astra").glob("*.jsonl")):
        (home / "sessions" / "2026" / source.name).write_bytes(source.read_bytes())
    projection = helper.audit_rollouts(home, model=ASTRA)
    assert list(projection) == ["exit", "files", "models", "unknown_types", "findings"]
    assert projection["exit"] == 0 and projection["files"] == 2 and projection["unknown_types"] == 0
    assert projection["models"] == {"slugs": [ASTRA], "unrecognised": 0}
    assert projection["findings"]["collaboration.spawn_agent"] == 1 and projection["findings"]["child_thread"] == 1
    text = json.dumps(projection)
    assert "Reply with the word hi" not in text
    (home / "sessions" / "2026" / "broken.jsonl").write_bytes(b"{not json\n")
    assert helper.audit_rollouts(home, model=ASTRA)["exit"] == 2


def test_the_projection_folds_any_finding_key_the_leak_check_would_refuse(tmp_path, monkeypatch):
    # The audit makes only admissible keys; the projection does not rely on it.
    fake = tmp_path / "fake_audit.py"
    fake.write_text(
        "SLUGS = ('gpt-6-astra',)\n"
        "def audit(files, *, model):\n"
        "    return {'exit': 0, 'files': 1, 'models': {'seen': {'gpt-6-astra': 1}, 'unrecognised': 0},\n"
        "            'unknown_types': {}, 'findings': {'collaboration.spawnAgent': 2, 'child_thread': 1,\n"
        "                                          'x' * 65: 1, 'collaboration.close-agent': 1}}\n",
        encoding="utf-8")
    monkeypatch.setattr(helper, "_ROLLOUT_AUDIT", fake)
    projection = helper.audit_rollouts(tmp_path, model=ASTRA)
    assert projection["findings"] == {"child_thread": 1, "other_finding": 4}


# -- the workflow's leak check -----------------------------------------------------


def _connection_record(description, **observed):
    record = diagnostic._record(verdict=diagnostic.VERDICT_NOT_SENT, description=description,
                                observed=diagnostic._empty_observation())
    record["observed"].update(observed)
    return record


@pytest.mark.parametrize("prompt,tool,ok", [
    ("connectivity", False, True), ("connectivity", True, False),
    ("tool-probe", True, True), ("tool-probe", False, True),
])
def test_only_the_tool_probe_may_say_a_tool_ran(tmp_path, prompt, tool, ok):
    from .test_codex_foundry_connection_probe import _run_redaction_check

    record = _connection_record(diagnostic.describe_settings(
        CodexProviderSettings(endpoint=UPSTREAM + "/", model=ASTRA, reasoning_effort="max",
                              model_context_window=1_000_000), prompt=prompt), tool_execution_observed=tool)
    result = _run_redaction_check(tmp_path, record)
    assert (result.returncode == 0) is ok, result.stdout + result.stderr


@pytest.mark.parametrize("audit,ok", [
    (None, True),
    ({"exit": 0, "files": 2, "models": {"slugs": [ASTRA], "unrecognised": 0}, "unknown_types": 0,
      "findings": {"collaboration.spawn_agent": 1, "child_thread": 1}}, True),
    ({"exit": 1, "files": 1, "models": {"slugs": [ASTRA, SOL], "unrecognised": 1}, "unknown_types": 2,
      "findings": {}}, True),
    ({"exit": 0, "files": 1, "models": {"slugs": ["private-deployment-name"], "unrecognised": 0},
      "unknown_types": 0, "findings": {}}, False),
    ({"exit": 0, "files": 1, "models": {"slugs": [], "unrecognised": 0}, "unknown_types": 0,
      "findings": {"Reply with the word hi.": 1}}, False),
    ({"exit": 0, "files": 1, "models": {"slugs": [], "unrecognised": 0}, "unknown_types": 0,
      "findings": {}, "text": "x"}, False),
    ("exit 0", False),
])
def test_the_rollout_audit_is_published_only_as_its_closed_projection(tmp_path, audit, ok):
    from .test_codex_foundry_connection_probe import _run_redaction_check

    record = _connection_record(_astra_description(), rollout_audit=audit)
    result = _run_redaction_check(tmp_path, record)
    assert (result.returncode == 0) is ok, result.stdout + result.stderr


@pytest.mark.parametrize("name", ["spawn_agent", "spawnAgent", "close-agent", "ns:spawn", "a" * 60, "two words"])
def test_a_collaboration_call_with_any_name_passes_the_workflow_leak_check(tmp_path, name):
    """The real audit and projection over a real rollout, then the workflow's own check."""
    from .test_codex_foundry_connection_probe import _run_redaction_check

    home = tmp_path / "home"
    (home / "sessions" / "2026").mkdir(parents=True)
    (source,) = sorted((FIXTURES / "V-single-tools").glob("*.jsonl"))
    extra = [
        {"type": "response_item", "payload": {"type": "function_call", "namespace": "collaboration",
                                              "name": name, "call_id": "c9",
                                              "arguments": json.dumps({"message": "x"})}},
        {"type": "response_item", "payload": {"type": "function_call_output", "call_id": "c9", "output": "ok"}},
    ]
    (home / "sessions" / "2026" / source.name).write_bytes(
        source.read_bytes() + b"".join(json.dumps(line).encode() + b"\n" for line in extra))
    projection = helper.audit_rollouts(home, model=ASTRA)
    assert projection["exit"] == 0 and sum(projection["findings"].values()) == 1
    assert name not in json.dumps(projection) or name == "spawn_agent"
    result = _run_redaction_check(tmp_path, _connection_record(_astra_description(), rollout_audit=projection))
    assert result.returncode == 0, result.stdout + result.stderr


@pytest.mark.parametrize("damage", [None, "sha-drift", "missing-receipt", "missing-file", "as-sol"])
def test_workflow_rechecks_the_astra_reservation(tmp_path, damage):
    from .test_codex_foundry_connection_probe import _run_redaction_check

    description = _astra_description()
    budget = helper._reserve_astra_diagnostic(tmp_path, description)
    record = {"schema": "codex_foundry_connection/4", "settings": description,
              "observed": {"tool_execution_observed": False, "diagnostic_budget": budget}}
    path = tmp_path / helper.ASTRA_DIAGNOSTIC_RESERVATION
    if damage == "sha-drift":
        path.write_bytes(path.read_bytes() + b"\n")
    elif damage == "missing-receipt":
        del record["observed"]["diagnostic_budget"]
    elif damage == "missing-file":
        path.unlink()
    elif damage == "as-sol":
        record["settings"] = {**description, "deployment": SOL}
    result = _run_redaction_check(tmp_path, record)
    assert (result.returncode == 0) is (damage is None), result.stdout + result.stderr


# -- the plan's import surface and record (verify of baa188dd, F1/F6) -------------


def test_the_helper_native_models_are_the_response_captures_and_need_no_import():
    assert dict(helper.NATIVE_DIAGNOSTIC_MODELS) == evidence.NATIVE_DIAGNOSTIC_MODELS
    assert set(helper.NATIVE_DIAGNOSTIC_MODELS) == {SOL, ASTRA}
    assert helper.NATIVE_DIAGNOSTIC_MODELS[ASTRA] == frozenset({ASTRA, DATED})
    assert helper.native_diagnostic_models() is helper.NATIVE_DIAGNOSTIC_MODELS
    # A constant, never an import of the response capture.
    tree = ast.parse(Path(helper.__file__).read_text(encoding="utf-8"))
    (function,) = [node for node in tree.body
                   if isinstance(node, ast.FunctionDef) and node.name == "native_diagnostic_models"]
    assert not [node for node in ast.walk(function) if isinstance(node, (ast.Import, ast.ImportFrom))]


#: What a plan must not load. c2475f7e's plan loaded none of these; an
#: ImportError from any of them would end main() with a traceback and no record.
PLAN_FORBIDDEN_MODULES = ("datasets", "huggingface_hub", "prepare_dataset", "step1_prepare_tasks",
                          "gpt56_native_response_capture")

_PLAN_DRIVER = r"""
import importlib.util, json, sys
batch_runner, script, out, argv, forbidden = sys.argv[1], sys.argv[2], sys.argv[3], json.loads(sys.argv[4]), json.loads(sys.argv[5])
sys.path.insert(0, batch_runner)
spec = importlib.util.spec_from_file_location("diagnose_under_test", script)
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)
module._plan_auth_command = lambda settings: None
code = module.main(argv + ["--out", out])
loaded = sorted(name for name in sys.modules if name.split(".")[0] in forbidden)
with open(out + ".imports.json", "w", encoding="utf-8") as handle:
    json.dump({"code": code, "loaded": loaded}, handle)
"""


def _run_plan(tmp_path, script, name, argv):
    import os
    import subprocess
    import sys

    from .test_codex_foundry_connection_probe import ROUTED

    out = tmp_path / f"{name}.json"
    result = subprocess.run(
        [sys.executable, "-I", "-c", _PLAN_DRIVER, str(controls.ROOT / "batch-runner"), str(script), str(out),
         json.dumps(argv), json.dumps(PLAN_FORBIDDEN_MODULES)],
        capture_output=True, text=True, cwd=tmp_path,
        env={"PATH": os.environ.get("PATH", ""), "HOME": str(tmp_path), "PYTHONDONTWRITEBYTECODE": "1", **ROUTED},
    )
    assert result.returncode == 0, result.stdout + result.stderr
    imports = json.loads((tmp_path / f"{name}.json.imports.json").read_text(encoding="utf-8"))
    return json.loads(out.read_text(encoding="utf-8")), imports


def _pre_pr_b_script(tmp_path):
    from .test_astra_pr_b_overlay import restore_pre_astra_pr_b_bytes

    role = "batch-runner/scripts/diagnose_codex_foundry_connection.py"
    folder = tmp_path / "c2475f7e" / "scripts"
    folder.mkdir(parents=True)
    path = folder / "diagnose_codex_foundry_connection.py"
    path.write_bytes(restore_pre_astra_pr_b_bytes(role, (controls.ROOT / role).read_bytes()))
    return path


@pytest.mark.parametrize("deployment,prompt", [
    (SOL, "connectivity"), ("gpt-5.4", "connectivity"), (ASTRA, "connectivity"), (ASTRA, "tool-probe"),
])
def test_a_plan_loads_none_of_the_dataset_stack_as_at_c2475f7e(tmp_path, deployment, prompt):
    argv = ["--deployment", deployment] + (["--prompt", prompt] if prompt != "connectivity" else [])
    record, imports = _run_plan(tmp_path, Path(diagnostic.__file__), "live", argv)
    assert imports == {"code": 0, "loaded": []}
    assert record["verdict"] == diagnostic.VERDICT_NOT_SENT
    assert record["settings"]["deployment"] == deployment
    assert record["settings"].get("prompt", "connectivity") == prompt
    if prompt == "connectivity":
        # c2475f7e's own plan of the same deployment loaded none of them either.
        _, before = _run_plan(tmp_path, _pre_pr_b_script(tmp_path), "c2475f7e", argv)
        assert before == {"code": 0, "loaded": []}


@pytest.mark.parametrize("deployment", [SOL, "gpt-5.4"])
def test_the_plan_record_is_c2475f7es_plus_two_null_keys(tmp_path, deployment):
    argv = ["--deployment", deployment]
    live, _ = _run_plan(tmp_path, Path(diagnostic.__file__), "live", argv)
    before, _ = _run_plan(tmp_path, _pre_pr_b_script(tmp_path), "c2475f7e", argv)
    added = set(live["observed"]) - set(before["observed"])
    assert added == {"tool_probe", "rollout_audit"} and set(before["observed"]) < set(live["observed"])
    assert live["observed"]["tool_probe"] is None and live["observed"]["rollout_audit"] is None
    trimmed = {**live, "observed": {key: value for key, value in live["observed"].items() if key not in added}}
    assert trimmed == before
    # Settings, fingerprint, request and (for Sol) the requested controls did not move.
    assert live["settings_fingerprint"] == before["settings_fingerprint"]
    assert live["settings"] == before["settings"] and live["request"] == before["request"]


# -- the connected note and the native-only summary (F2/F4) ------------------------


def test_the_connected_note_names_the_tool_leg_only_for_the_tool_probe():
    assert diagnostic.connected_note("connectivity") == (
        "the model leg answered under these settings; the tool leg was not exercised")
    tool = diagnostic.connected_note("tool-probe")
    assert "not exercised" not in tool and "the tool leg ran" in tool and "observed.tool_probe" in tool
    source = Path(diagnostic.__file__).read_text(encoding="utf-8")
    assert source.count("note=connected_note(prompt)") == 1


@pytest.mark.parametrize("model", [SOL, ASTRA])
def test_the_native_only_summary_reads_a_v4_send_record(tmp_path, model):
    from .test_codex_foundry_connection_probe import _run_native_only_summary

    observed = diagnostic._empty_observation()
    observed.update(thread_started=True, turn_sent=True, turn_status="completed", final_response_present=True,
                    final_response_matched_instruction=True, provider_response_evidence=evidence.empty_evidence())
    settings = CodexProviderSettings(endpoint=UPSTREAM + "/", model=model, reasoning_effort="max",
                                     model_context_window=1_000_000)
    record = diagnostic._record(verdict=diagnostic.VERDICT_CONNECTED,
                                description=diagnostic.describe_settings(settings), observed=observed,
                                note=diagnostic.connected_note("connectivity"))
    assert record["schema"] == diagnostic.RESPONSE_CAPTURE_SCHEMA == "codex_foundry_connection/4"
    summary = _run_native_only_summary(tmp_path, sending=True, record=record)
    assert "Evidence: native result." in summary and "invalid shape" not in summary
    assert f"Verdict: {diagnostic.VERDICT_CONNECTED}." in summary
    assert "turn_sent: true." in summary and "final_response_present: true." in summary
    assert "tool execution is observed only by the tool probe's file check" in summary
    # Any other schema is still an invalid shape.
    summary = _run_native_only_summary(tmp_path, sending=True,
                                       record={**record, "schema": "codex_foundry_connection/5"})
    assert "Evidence: unavailable: selected record has an invalid shape." in summary
