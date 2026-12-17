"""The pinned Codex 0.147.0 binary drives gpt-5.6-sol from the held single-slug Sol catalog (exp049).

Real binary, scripted Responses server on 127.0.0.1, no model and no money,
as test_astra_codex_loopback.py does for Astra: under the single-slug
catalog spawn_agent(model=gpt-5.4-mini) is refused by Codex itself, naming
gpt-5.6-sol as the only model, and no request for another model is sent.
Every request stays gpt-5.6-sol at effort max with the 1,000,000 window.

Skipped when the pinned runtime is absent; run it locally with the network off.
"""

from __future__ import annotations

import dataclasses

import sol_batch_controls as controls

from .test_astra_codex_loopback import _requested, _run, spawns
from .test_codex_runtime_end_to_end import _RUNTIME_PROBLEM, says
from .test_sol_batch_controls import _exp036, ledgers  # noqa: F401 - fixture

import pytest

pytestmark = pytest.mark.skipif(
    _RUNTIME_PROBLEM is not None,
    reason=f"the pinned Codex runtime is not installed: {_RUNTIME_PROBLEM}",
)

REFUSAL = "Unknown model `gpt-5.4-mini` for spawn_agent. Available models: gpt-5.6-sol"


def _single_slug_overrides(base):
    return controls.sol_overrides(_requested(base), catalog=controls.CATALOG_SOL_SINGLE_SLUG)


def test_an_other_model_spawn_under_the_single_slug_catalog_sends_nothing(tmp_path, native_hosted_runner, ledgers):
    run = dataclasses.replace(_exp036(), booking_basis=controls.BASIS_TENANT_20261126,
                              attempt_reserve_usd=controls.SOL_PROFILE.solve_bases[
                                  controls.BASIS_TENANT_20261126].attempt_reserve_usd,
                              catalog=controls.CATALOG_SOL_SINGLE_SLUG)
    result, bodies, overruns, record = _run(
        tmp_path, ledgers, [spawns("gpt-5.4-mini"), says("done")],
        overrides=_single_slug_overrides, model=controls.SOL_MODEL, run=run)

    assert result["success"] is True, result.get("error")
    assert len(bodies) == 2 and overruns == 0
    for body in bodies:
        assert body["model"] == "gpt-5.6-sol" and body["reasoning"]["effort"] == "max"
    outputs = [item for item in bodies[1]["input"]
               if isinstance(item, dict) and item.get("type") == "function_call_output"]
    assert [item["output"] for item in outputs] == [REFUSAL]
    attempt = record["attempts"][-1]
    assert attempt["app_server"]["model_context_window"] == 1_000_000
    assert attempt["request_sizes"]["sub_agent_items"] == 0 and attempt["sub_agent_usd"] is None
    # The scripted server names no other model in a header: no reroute, no key.
    assert "model_reroutes" not in attempt
