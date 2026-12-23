"""The pinned Codex 0.147.0 binary drives gpt-6.2-astra from its held single-slug catalog.

Real binary, scripted Responses server on 127.0.0.1, no model and no money, through the session and runner
production installs, as test_astra_codex_loopback.py does for gpt-6-astra:

* the held entry loads, and every request is gpt-6.2-astra at effort max in gpt-6-astra's shape; the app-server
  reports the 1,000,000 window the run asks for (the untouched source entry gives 828,400);
* a sub-agent on another model is refused by Codex itself, with no request for it;
* beside gpt-6-astra's request, only the model's name, its own two texts and its line in spawn_agent's description
  differ: the tools are the same, name for name and spec for spec;
* the usage the server reports is what the ledger settles and the gate books at gpt-6.2-astra's own rates, on the
  short tier through 272,000 request input tokens and on the long tier above;
* a first request that is refused for rate books the whole 48;
* a refusal of our settings or our sign-in, and a fault of Azure's that Codex prints in words of its own or that
  step 2 files as a timeout, end on the words that scripts/sol_stage_readout.py knows them by; and
* a served model other than the one asked for comes back in the attempt's record, its dated form marked as such.

It shows what Codex sends and what our side reads back. It cannot show what Foundry accepts or answers.

Skipped when the pinned runtime is absent; run it locally with the network off.
"""

from __future__ import annotations

import dataclasses
import importlib.util
import json
import re
from decimal import Decimal
from pathlib import Path

import pytest

import sol_batch_controls as controls
from core.codex_runtime_config import _toml_literal

from . import test_astra_codex_loopback as astra_loopback
from .test_astra_codex_loopback import BODY_KEYS, _astra_overrides, _astra_run, _requested, _run, _tools, spawns
from .test_codex_runtime_end_to_end import _RUNTIME_PROBLEM, ScriptedResponses, _usage, refuses, says
from .test_sol_batch_controls import _exp036, ledgers  # noqa: F401 - fixture
from .test_sol_batch_tenant_basis import _calls

pytestmark = pytest.mark.skipif(
    _RUNTIME_PROBLEM is not None,
    reason=f"the pinned Codex runtime is not installed: {_RUNTIME_PROBLEM}",
)

MODEL = "gpt-6.2-astra"
SOURCE = controls.ROOT / "batch-runner/codex_catalogs/codex-0.169.1-models-astra62-source.json"


def _entry(path: Path) -> dict:
    (entry,) = json.loads(path.read_text(encoding="utf-8"))["models"]
    return entry


def _astra62_overrides(base):
    return controls.sol_overrides(_requested(base), profile=controls.ASTRA62_PROFILE)


def _astra62_run() -> controls.SolRun:
    return dataclasses.replace(_exp036(), model=controls.ASTRA62_MODEL, attempt_reserve_usd=Decimal("48"),
                               booking_basis=controls.BASIS_ASTRA62_LIST_20261222)


def _turn(tmp_path, ledgers, script, *, overrides=_astra62_overrides) -> tuple[dict, list[dict], dict]:
    """One finished turn of a test-local gpt-6.2-astra run: ``(result, request bodies, the attempt's row)``."""
    result, bodies, overruns, record = _run(tmp_path, ledgers, script, overrides=overrides, model=MODEL,
                                            run=_astra62_run())
    assert result["success"] is True, result.get("error")
    assert overruns == 0 and len(bodies) == len(script)
    (attempt,) = record["attempts"]
    assert attempt["admitted"] is True and "booking_error" not in attempt
    return result, bodies, attempt


def test_the_held_entry_loads_and_every_request_asks_for_max_and_the_1m_window(
        tmp_path, native_hosted_runner, ledgers):
    assert _astra62_overrides(())[:2] == ('model_reasoning_effort="max"', "model_context_window=1000000")
    _result, bodies, attempt = _turn(tmp_path, ledgers, [spawns("gpt-6-astra"), says("done")])
    for body in bodies:
        assert body["model"] == MODEL and body["reasoning"]["effort"] == "max"
        assert set(body) == BODY_KEYS, sorted(set(body) ^ BODY_KEYS)
    # Codex took the window: its app-server reports it back, unclamped.
    assert attempt["app_server"]["model_context_window"] == 1_000_000
    assert attempt["window_matches_request"] is True
    # The catalog lists one model, so a sub-agent on any other is refused and sends nothing.
    assert [item["output"] for item in bodies[1]["input"] if item.get("type") == "function_call_output"] == [
        "Unknown model `gpt-6-astra` for spawn_agent. Available models: gpt-6.2-astra"]
    assert attempt["request_sizes"]["sub_agent_items"] == 0 and attempt["sub_agent_usd"] is None


def test_the_untouched_source_entry_would_give_828_400(tmp_path, native_hosted_runner, ledgers):
    _result, bodies, attempt = _turn(
        tmp_path, ledgers, [says("done")],
        overrides=lambda base: (*_requested(base), "model_catalog_json=" + _toml_literal(str(SOURCE))))
    assert bodies[0]["model"] == MODEL
    assert attempt["app_server"]["model_context_window"] == 828_400
    assert attempt["window_matches_request"] is False


def _messages(body: dict, entry: dict) -> list[tuple[str, str]]:
    """The messages Codex sent, ``(role, text)``, with the entry's own two texts and the task folder's name marked."""
    texts = [(item["role"], "".join(part["text"] for part in item["content"]))
             for item in body["input"] if item["type"] == "message"]
    own = {"instructions": entry["model_messages"]["instructions_template"],
           "default mode": entry["model_messages"]["collaboration_modes"]["default"]}
    for name, text in own.items():
        assert sum(sent.count(text.strip()) for _role, sent in texts) == 1, name
        texts = [(role, sent.replace(text.strip(), f"<{name}>")) for role, sent in texts]
    return [(role, re.sub(r"gdpval-codex-task-e2e-\w+", "<task folder>", sent)) for role, sent in texts]


def _rest(body: dict) -> str:
    """The request without its model and input, with the ids and the start time of its turn marked."""
    text = json.dumps({key: value for key, value in body.items() if key not in ("model", "input")}, sort_keys=True)
    text = re.sub(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}", "<id>", text)
    return re.sub(r"(turn_started_at_unix_ms\W+)\d+", r"\1<time>", text)


def test_beside_gpt_6_astra_only_its_name_and_its_own_texts_differ(tmp_path, native_hosted_runner, ledgers):
    new_dir, old_dir = tmp_path / "astra62", tmp_path / "astra"
    new_dir.mkdir()
    old_dir.mkdir()
    _result, (new,), _attempt = _turn(new_dir, ledgers, [says("done")])
    result, (old,), _overruns, _record = _run(old_dir, ledgers, [says("done")], overrides=_astra_overrides,
                                              model=controls.ASTRA_MODEL, run=_astra_run())
    assert result["success"] is True, result.get("error")
    new_entry, old_entry = _entry(controls.ASTRA62_CATALOG_PATH), _entry(controls.ASTRA_CATALOG_PATH)

    new_tools, old_tools = _tools(new), _tools(old)
    assert list(new_tools) == list(old_tools) and "functions.exec" in new_tools
    assert sorted(name for name in new_tools if new_tools[name] != old_tools[name]) == ["collaboration.spawn_agent"]

    def own_line(entry: dict) -> str:
        return f"- `{entry['slug']}`: {entry['description']} "

    spawn = json.dumps(new_tools["collaboration.spawn_agent"], ensure_ascii=False)
    assert spawn.count(own_line(new_entry)) == 1
    assert json.loads(spawn.replace(own_line(new_entry), own_line(old_entry))) == old_tools["collaboration.spawn_agent"]
    # The rest of the request is the same, its list of the tools callable inside functions.exec included.
    assert _rest(new) == _rest(old)
    nested = json.loads(new["client_metadata"]["x-codex-turn-metadata"])["code_mode_tool_names"]
    assert "exec_command" in nested
    # Its entry also lists trial tools (experimental_supported_tools): 0.147.0 offers none of them.
    offered = {name.split(".")[-1] for name in new_tools} | set(nested)
    assert not offered & set(new_entry["experimental_supported_tools"])
    assert [item["type"] for item in new["input"]] == [item["type"] for item in old["input"]]
    assert _messages(new, new_entry) == _messages(old, old_entry)


def test_the_reported_usage_is_settled_and_booked_at_its_own_rates(tmp_path, native_hosted_runner, ledgers):
    # Two requests: a sub-agent call Codex refuses on the spot, then the answer.
    first = _calls("spawn_agent", {"task_name": "helper", "message": "hi", "fork_turns": "none",
                                   "model": "gpt-6-astra"}, "c1",
                   _usage(input_tokens=60_000, output_tokens=2_000, cached=0, reasoning=1_500))
    last = says("done", usage=_usage(input_tokens=90_000, output_tokens=4_000, cached=58_000, reasoning=3_000))
    result, _bodies, attempt = _turn(tmp_path, ledgers, [first, last])
    assert {key: attempt[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens",
                                          "reasoning_tokens")} == {
        "input_tokens": 150_000, "cached_input_tokens": 58_000, "output_tokens": 6_000, "reasoning_tokens": 4_500}
    assert (attempt["basis"], attempt["tier"], attempt["tier_request_input_tokens"]) == ("settled", "short", 90_000)
    # 92,000 uncached x 10.50 + 58,000 cached x 0.42 + 6,000 output x 42.00, per 1M.
    assert attempt["booked_usd"] == "1.24236000"
    assert result["budget_metrics"] == {"conservative_cost_usd": "1.24236000", "usage_complete": True}


@pytest.mark.parametrize("size, tier, booked", [
    # 202,000 uncached x 10.50 + 70,000 cached x 0.42 + 4,000 output x 42.00, per 1M.
    (272_000, "short", "2.31840000"),
    # 202,001 uncached x (16.80 + 21.00) + 70,000 cached x 0.84 + 4,000 output x 63.00, per 1M.
    (272_001, "fallback", "7.94643780"),
])
def test_a_request_above_272_000_input_tokens_books_on_the_long_tier(
        tmp_path, native_hosted_runner, ledgers, size, tier, booked):
    _result, _bodies, attempt = _turn(tmp_path, ledgers, [
        says("done", usage=_usage(input_tokens=size, output_tokens=4_000, cached=70_000, reasoning=3_000))])
    assert (attempt["tier_request_input_tokens"], attempt["tier"], attempt["booked_usd"]) == (size, tier, booked)


def test_a_first_request_refused_for_rate_books_the_whole_reserve(tmp_path, native_hosted_runner, ledgers):
    result, bodies, _overruns, record = _run(tmp_path, ledgers, [refuses(429, "Too many requests")],
                                             overrides=_astra62_overrides, model=MODEL, run=_astra62_run())
    (attempt,) = record["attempts"]
    # The prompt is one completed item, so the cheaper 6.048 for a turn without any never applies.
    assert (result["error_category"], result["codex_diagnostics"]["items_seen"], len(bodies)) == ("rate_limited", 1, 1)
    assert (attempt["booked_usd"], attempt["basis"]) == ("48.00000000", "usage_unreported")


def _refused_with(tmp_path, ledgers, status: int, error: dict) -> tuple[dict, list[dict]]:
    """The result of a turn whose every request gets this HTTP error, and the requests Codex sent."""
    def refusal(_request: dict, _index: int) -> tuple[int, bytes]:
        return status, json.dumps({"error": error}, indent=2).encode()

    result, bodies, overruns, _record = _run(tmp_path, ledgers, [refusal] * 40, overrides=_astra62_overrides,
                                             model=MODEL, run=_astra62_run())
    assert (result["success"], overruns) == (False, 0)
    return result, bodies


def _readout():
    """scripts/sol_stage_readout.py, which reads docs/astra-lost-tasks.json."""
    spec = importlib.util.spec_from_file_location("_loopback_sol_stage_readout",
                                                  controls.ROOT / "scripts/sol_stage_readout.py")
    readout = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(readout)
    return readout


@pytest.mark.parametrize("status, code, message, category, our_setup", [
    (400, "unsupported_value", "'max' is not supported with this model.", "turn_failed", True),
    (400, "context_length_exceeded", "Your input exceeds the context window of this model.", "turn_failed", False),
    (400, "invalid_prompt", "Invalid prompt: your prompt was flagged as potentially violating our usage policy.",
     "turn_failed", False),
    (401, "PermissionDenied", "The principal lacks the required data action.", "turn_failed", True),
    (403, "AccessDenied", "Permission denied.", "permission_error", True),
])
def test_a_refusal_of_our_settings_or_our_sign_in_can_be_told_from_its_words(
        tmp_path, native_hosted_runner, ledgers, status, code, message, category, our_setup):
    result, bodies = _refused_with(tmp_path, ledgers, status, {"message": message, "code": code})
    assert result["error_category"] == category
    # Codex asks again after a 401 or a 403, not after a 400.
    assert len(bodies) == 1 if status == 400 else len(bodies) > 1
    # The words name the status, except for a 400: then they are Azure's reply as it came.
    assert (f"unexpected status {status} " in result["error"]) == (status != 400)
    readout = _readout()
    line = " ".join(f"[sol-batch] 00000000 attempt 1: booked 48.00 ✗ {result['error']}".split())
    assert bool(readout.SETUP_REFUSALS.search(line) and not readout.NOT_THE_SETUP.search(line)) is our_setup


@pytest.mark.parametrize("status, error, category, words, verdict", [
    # Codex prints no status for this one, and our records have no cause for it.
    (503, {"message": "The server is busy.", "code": "server_is_overloaded"}, "turn_failed",
     "the Codex turn failed: Selected model is at capacity.", "azure_fault"),
    # Azure's own text says "timed out" here, so step 2 files both under the word for our own limit.
    (504, {"message": "The request timed out."}, "timeout",
     "the Codex turn failed: unexpected status 504 Gateway Timeout: The request timed out.", "azure_fault"),
    (408, {"message": "The request timed out."}, "timeout",
     "the Codex turn failed: unexpected status 408 Request Timeout: The request timed out.", "azure_timeout"),
])
def test_a_fault_of_azures_can_be_named_from_its_words(
        tmp_path, native_hosted_runner, ledgers, status, error, category, words, verdict):
    result, bodies = _refused_with(tmp_path, ledgers, status, error)
    assert result["error_category"] == category and result["error"].startswith(words) and len(bodies) > 1
    readout, task = _readout(), "b7a5912e-0e63-41f5-8c22-9cdb8f46ab01"
    entry = {"experiment_id": "exp060_a62_head45", "task_id": task, "verdict": verdict, "run_id": "1",
             "logged_at": "2027-01-05T01:00:00Z", "log_line": f"[sol-batch] {task[:8]} attempt 1: booked 48.00 ✗ "
                                                              f"{result['error'].split(', url: ')[0]}"}
    readout.check_entry(entry, "the entry")
    solved = {"status": "error", "latency_ms": 700_000, "observability": {
        "error_category": category, "runner_evidence": {"observation": {"run_id": "1"}}}}
    marked = {"error": "no_deliverables"}
    readout._check_lost_task(entry, solved, readout._cause(marked, solved), 1800)
    # As Azure's, it is a zero that one retry may take.
    cause = readout._cause(marked, solved, entry)
    assert cause in readout.RETRY_REPLACES
    assert readout.outcome_class({"cause": cause, "error_category": category}) in ("azure_side", "unclassified")


def _served_as(name: str | None) -> type[ScriptedResponses]:
    """The scripted server with an ``openai-model`` header, which is where Codex reads the served model."""
    class Served(ScriptedResponses):
        def __init__(self, script, **options):
            super().__init__(script, **options)

            class WithHeader(self._server.RequestHandlerClass):
                def end_headers(self):
                    if name is not None:
                        self.send_header("openai-model", name)
                    super().end_headers()

            self._server.RequestHandlerClass = WithHeader
    return Served


@pytest.mark.parametrize("served, dated", [
    (None, None), (MODEL, None), ("gpt-6.2-astra-2026-11-17", True), ("gpt-6-astra", False)])
def test_a_served_model_other_than_the_requested_one_is_read_back(
        tmp_path, monkeypatch, native_hosted_runner, ledgers, served, dated):
    monkeypatch.setattr(astra_loopback, "ScriptedResponses", _served_as(served))
    _result, bodies, attempt = _turn(tmp_path, ledgers, [says("done")])
    assert bodies[0]["model"] == MODEL
    if dated is None:
        # The requested name, or no header at all: Codex says nothing and the record has no key.
        assert "model_reroutes" not in attempt
        return
    reroutes = attempt["model_reroutes"]
    (pair,) = reroutes["pairs"]
    assert (reroutes["count"], reroutes["unreadable"]) == (1, 0)
    assert (pair["from_model"], pair["to_model"], pair["dated_form_of_requested"]) == (MODEL, served, dated)
    # Record only: it books what the same usage books without it.
    assert attempt["basis"] == "settled" and attempt["tier"] == "short"
