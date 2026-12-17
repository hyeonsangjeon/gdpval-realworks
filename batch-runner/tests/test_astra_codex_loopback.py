"""The pinned Codex 0.147.0 binary drives gpt-6-astra from the held single-slug catalog.

Real binary, scripted Responses server on 127.0.0.1, no model and no money:
the same SolBatchSession / SolBatchCodexRunner production installs, for a
test-local Astra run (the real RUNS has none). It shows what the held catalog
does to the requests the binary sends:

* every request is gpt-6-astra at effort max, in Sol's responses-lite shape
  (no service_tier, no instructions key, no top-level tools);
* the app-server reports the 1,000,000 window the run asks for (the unedited
  0.163.0 entry would give 828,400);
* spawn_agent(model=gpt-5.6-sol) is refused by Codex itself, with no request
  for gpt-5.6-sol, because the catalog has one slug; and
* the tools offered are Sol's, name for name and spec for spec, apart from
  the description of collaboration.spawn_agent, which lists the models.

Skipped when the pinned runtime is absent; run it locally with the network off.
"""

from __future__ import annotations

import dataclasses
import json
from decimal import Decimal
from pathlib import Path

import pytest

import sol_batch_controls as controls
from core.codex_runtime_config import LoopbackCodexProvider, requested_model_config_overrides

from .test_codex_runtime_end_to_end import (
    _RUNTIME_PROBLEM,
    TOOL_TURN_USAGE,
    ScriptedResponses,
    _sse,
    says,
)
from .test_sol_batch_controls import _exp036, _record, ledgers  # noqa: F401 - fixture

pytestmark = pytest.mark.skipif(
    _RUNTIME_PROBLEM is not None,
    reason=f"the pinned Codex runtime is not installed: {_RUNTIME_PROBLEM}",
)

BODY_KEYS = {"client_metadata", "include", "input", "model", "parallel_tool_calls", "prompt_cache_key",
             "reasoning", "store", "stream", "text", "tool_choice"}
REFUSAL = "Unknown model `gpt-5.6-sol` for spawn_agent. Available models: gpt-6-astra"


def _astra_run() -> controls.SolRun:
    return dataclasses.replace(_exp036(), model=controls.ASTRA_MODEL,
                               booking_basis=controls.BASIS_ASTRA_LIST_20261216,
                               attempt_reserve_usd=Decimal("60"))


def spawns(model: str) -> callable:
    """One reply that calls collaboration.spawn_agent for ``model``."""
    def reply(_request: dict, index: int) -> tuple[int, bytes]:
        item = {"type": "function_call", "id": f"fc_{index}", "call_id": "c_spawn", "name": "spawn_agent",
                "namespace": "collaboration", "status": "completed",
                "arguments": json.dumps({"task_name": "helper", "message": "Reply with the word hi.",
                                         "fork_turns": "none", "model": model})}
        return 200, _sse([
            {"type": "response.created", "response": {"id": f"resp_{index}", "status": "in_progress"}},
            {"type": "response.output_item.done", "output_index": 0, "item": item},
            {"type": "response.completed",
             "response": {"id": f"resp_{index}", "status": "completed", "usage": TOOL_TURN_USAGE}},
        ])
    return reply


def _run(tmp_path: Path, ledgers, script, *, overrides, model: str, run: controls.SolRun):
    @dataclasses.dataclass(frozen=True)
    class Loopback(LoopbackCodexProvider):
        def config_overrides(self) -> tuple[str, ...]:
            return overrides(super().config_overrides())

    ledger = ledgers(tmp_path.name, run_id="codex-e2e")
    record_path = tmp_path / "r.json"
    session = controls.SolBatchSession(
        run=run, ledger=ledger, rates=controls.load_booking_rates(run.booking_basis), record_path=record_path,
        seed_usd=Decimal(0), prior_legs_usd=Decimal(0), window_mismatch=False, header={})
    with ScriptedResponses(script) as server:
        provider = Loopback(port=server.port, model=model)
        runner = controls.SolBatchCodexRunner(
            provider, session=session, timeout=180, cost_ledger=ledger,
            run_id="codex-e2e", condition_name="condition_a")
        result = runner.run("Reply with the word done.", model=model, task_id="task-e2e")
        runner.close()
        bodies = server.request_bodies()
        overruns = server.overruns
    return result, bodies, overruns, _record(record_path)


def _requested(base: tuple[str, ...]) -> tuple[str, ...]:
    return (*base, *requested_model_config_overrides(reasoning_effort="max", model_context_window=1_000_000))


def _astra_overrides(base):
    return controls.sol_overrides(_requested(base), profile=controls.ASTRA_PROFILE)


def _sol_overrides(base):
    return controls.sol_overrides(_requested(base))


def _tools(body: dict) -> dict[str, dict]:
    """name -> spec of every tool offered, namespaces flattened (``namespace.name``)."""
    found: dict[str, dict] = {}

    def walk(tools, prefix=""):
        for tool in tools or ():
            if tool.get("type") == "namespace":
                walk(tool.get("tools"), tool["name"] + ".")
                continue
            found[prefix + str(tool.get("name") or tool.get("type"))] = tool

    walk(body.get("tools"))
    for item in body.get("input") or ():
        if isinstance(item, dict) and item.get("type") == "additional_tools":
            walk(item.get("tools"))
    return found


def test_astra_requests_are_astra_at_max_and_a_sol_spawn_sends_nothing(tmp_path, native_hosted_runner, ledgers):
    result, bodies, overruns, record = _run(
        tmp_path, ledgers, [spawns("gpt-5.6-sol"), says("done")],
        overrides=_astra_overrides, model=controls.ASTRA_MODEL, run=_astra_run())

    assert result["success"] is True, result.get("error")
    assert len(bodies) == 2 and overruns == 0
    for body in bodies:
        assert body["model"] == "gpt-6-astra"
        assert body["reasoning"]["effort"] == "max"
        assert set(body) == BODY_KEYS, sorted(set(body) ^ BODY_KEYS)
        assert "service_tier" not in body and "instructions" not in body and "tools" not in body
    outputs = [item for item in bodies[1]["input"]
               if isinstance(item, dict) and item.get("type") == "function_call_output"]
    assert [item["output"] for item in outputs] == [REFUSAL]
    assert not any("gpt-5.6-sol" == body.get("model") for body in bodies)
    attempt = record["attempts"][-1]
    assert attempt["admitted"] is True and attempt["basis"] == "settled"
    assert attempt["app_server"]["model_context_window"] == 1_000_000
    assert attempt["window_matches_request"] is True
    assert attempt["request_sizes"]["sub_agent_items"] == 0
    assert attempt["sub_agent_usd"] is None


def test_the_unedited_upstream_entry_would_give_828_400(tmp_path, native_hosted_runner, ledgers):
    source = controls.ROOT / "batch-runner/codex_catalogs/codex-0.163.0-models-gpt56-sol-1m.json"
    (entry,) = [model for model in json.loads(source.read_text(encoding="utf-8"))["models"]
                if model["slug"] == controls.ASTRA_MODEL]
    catalog = tmp_path / "upstream-astra.json"
    catalog.write_text(json.dumps({"models": [entry]}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    from core.codex_runtime_config import _toml_literal

    result, bodies, _overruns, record = _run(
        tmp_path, ledgers, [says("done")],
        overrides=lambda base: (*_requested(base), "model_catalog_json=" + _toml_literal(str(catalog))),
        model=controls.ASTRA_MODEL, run=_astra_run())
    assert result["success"] is True, result.get("error")
    assert bodies[0]["model"] == "gpt-6-astra"
    attempt = record["attempts"][-1]
    assert attempt["app_server"]["model_context_window"] == 828_400
    assert attempt["window_matches_request"] is False


def test_astra_is_offered_sols_tools(tmp_path, native_hosted_runner, ledgers):
    astra_dir, sol_dir = tmp_path / "astra", tmp_path / "sol"
    astra_dir.mkdir()
    sol_dir.mkdir()
    astra = _run(astra_dir, ledgers, [says("done")], overrides=_astra_overrides,
                 model=controls.ASTRA_MODEL, run=_astra_run())
    sol = _run(sol_dir, ledgers, [says("done")], overrides=_sol_overrides,
               model=controls.SOL_MODEL, run=_exp036())
    assert astra[0]["success"] is True and sol[0]["success"] is True
    astra_body, sol_body = astra[1][0], sol[1][0]
    assert set(astra_body) == set(sol_body) == BODY_KEYS
    astra_tools, sol_tools = _tools(astra_body), _tools(sol_body)
    assert astra_tools and set(astra_tools) == set(sol_tools)
    assert "collaboration.spawn_agent" in astra_tools
    for name in ("clock", "send_user_message_async"):
        assert not any(key.split(".")[-1] == name for key in astra_tools), name
        assert not any(key.split(".")[-1] == name for key in sol_tools), name
    differing = sorted(name for name in astra_tools if astra_tools[name] != sol_tools[name])
    assert differing == ["collaboration.spawn_agent"]
    strip = {key: value for key, value in astra_tools["collaboration.spawn_agent"].items() if key != "description"}
    assert strip == {key: value for key, value in sol_tools["collaboration.spawn_agent"].items()
                     if key != "description"}
