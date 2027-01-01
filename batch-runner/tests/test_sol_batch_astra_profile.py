"""PR-B: the Astra profile runs on the Sol batch path, and nothing Sol records moves.

* Astra is runnable: install() still refuses every unregistered, unapproved
  or drifting Astra run before any Astra code runs, and the real RUNS and
  sol_batch_grading.APPROVALS name exactly PR-C's two Astra runs (exp047,
  exp048), P2b's (exp050), the Astra 220 completion's two (exp052,
  exp053), the audio sample's (exp054), its rerun's (exp057) and the 220's
  one retry round (exp056). All eight are approved: exp047 for P1 (2026-12-18, USD 200), exp048 for P2
  (2026-12-18, USD 225), exp050 for P2b (2026-12-19, USD 315), exp052 and
  exp053 for the 220 completion (2026-12-21, USD 850 and 830), exp054 for
  the audio sample (2026-12-21, USD 305; test_audio_sample_registration.py
  holds it), exp057 for its rerun with saved notes (2026-12-22, USD 150;
  test_audio_notes_registration.py holds it), exp056 for the retry round
  (registered 2026-12-24 under the 220 completion's approval, USD 610;
  test_astra_retry_registration.py holds it). The one run on gpt-6.2-astra is
  exp060 (2026-12-22, USD 475; test_astra62_head45_registration.py holds it).
* A run registered in a test-local registry installs with a header taken from
  the Astra profile and its rates record: Astra's meters, its long-tier
  fallback, its held catalog and its rates file, no Sol meter or basis.
* Sol's header (list and tenant bases), overrides and held catalog are the
  bytes c2475f7e wrote (tests/fixtures/sol_batch_header_c2475f7e.json).

No model is called; the provider settings and the installed runner are built
offline like test_sol_batch_controls.py's.
"""

from __future__ import annotations

import dataclasses
import hashlib
import json
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest

import sol_batch_controls as controls
import sol_batch_grading
from core.codex_runtime_config import CodexProviderSettings, _toml_literal

from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    AUTH_ARGV,
    RUN_ID,
    _executor,
    _install_kwargs,
    _made,
    _patch_run,
    _prepared,
    _record,
    _settings,
    fixed_auth,
    ledgers,
    offline,
    unit_runner,
)

GOLDEN = Path(__file__).resolve().parent / "fixtures" / "sol_batch_header_c2475f7e.json"
GOLDEN_SHA256 = "6e19a2d1c399976178d06d55d0183967bfd4136e55f50b2e628c9138ed820113"
VOLATILE = ("github", "relay_lineage_id", "codex", "restored_progress")


def _astra_settings(**changes) -> CodexProviderSettings:
    return _settings(model=controls.ASTRA_MODEL, **changes)


def _register_astra(monkeypatch, **changes) -> controls.SolRun:
    """exp036's entry as a gpt-6-astra run on astra_list_20261216, in a test-local registry only."""
    fields = dict(model=controls.ASTRA_MODEL, booking_basis=controls.BASIS_ASTRA_LIST_20261216,
                  attempt_reserve_usd=Decimal("60"))
    fields.update(changes)
    _patch_run(monkeypatch, **fields)
    return controls.RUNS["exp036_sol_fixed5"]


def _header(path: Path) -> dict:
    return _record(path / "sol_batch_controls_condition_a.json")["header"]


# -- Astra is runnable; PR-C registered two runs, P1's and P2's approvals approve them, P2b adds a third,
# -- the Astra 220 completion two more and its retry round one, the audio sample and its rerun one each --


def test_the_real_registry_and_approvals_name_eight_astra_runs_and_approve_them():
    assert controls.registry_problems(controls.RUNS) == []
    assert controls.registry_problems() == []
    astra = {name: run for name, run in controls.RUNS.items() if run.model == controls.ASTRA_MODEL}
    assert set(astra) == {"exp047_astra_fixed5", "exp048_astra_head20", "exp050_astra_ext25",
                          "exp052_astra_rest88", "exp053_astra_rest87", "exp054_astra_audio4",
                          "exp057_astra_notes3", "exp056_astra_retry"}
    p1, p2, p2b = astra["exp047_astra_fixed5"], astra["exp048_astra_head20"], astra["exp050_astra_ext25"]
    # P1, approved 2026-12-18 at the figures its registration named.
    assert p1.approval is not None and p1.approval.startswith("owner 2026-12-18 ")
    assert (p1.ceiling_usd, p1.grading_reserve_usd, p1.attempt_reserve_usd, p1.narrative_allowance_usd) == (
        Decimal("200"), Decimal("30"), Decimal("60"), Decimal("2.00"))
    assert (p1.solve_budget_usd, p1.admit_while_at_most_usd) == (Decimal("170"), Decimal("110"))
    assert p1.booking_basis == controls.BASIS_ASTRA_LIST_20261216 and p1.catalog is None
    assert p1.prior_lineage_spend_usd == 0 and dict(p1.lost_booking_usd) == {}
    # P2, approved 2026-12-18 at the cap the plan's rule gives after P1.
    assert p2.approval is not None and p2.approval.startswith("owner 2026-12-18 ")
    assert (p2.ceiling_usd, p2.grading_reserve_usd, p2.attempt_reserve_usd, p2.narrative_allowance_usd) == (
        Decimal("225"), Decimal("70"), Decimal("60"), Decimal("2.00"))
    assert (p2.solve_budget_usd, p2.admit_while_at_most_usd) == (Decimal("155"), Decimal("95"))
    assert p2.booking_basis == controls.BASIS_ASTRA_LIST_20261216 and p2.catalog is None
    # P2b, registered and approved together on 2026-12-19 at the cap amendment 6 records, split from P2's
    # rates as section 12 says.
    assert p2b.approval is not None and p2b.approval.startswith("owner 2026-12-19 ")
    assert (p2b.ceiling_usd, p2b.grading_reserve_usd, p2b.attempt_reserve_usd, p2b.narrative_allowance_usd) == (
        Decimal("315"), Decimal("105"), Decimal("60"), Decimal("2.00"))
    assert (p2b.solve_budget_usd, p2b.admit_while_at_most_usd) == (Decimal("210"), Decimal("150"))
    assert p2b.booking_basis == controls.BASIS_ASTRA_LIST_20261216 and p2b.catalog is None
    # The Astra 220 completion, registered and approved together on 2026-12-21 at the caps amendment 9
    # records (test_astra_220_registration.py recomputes them).
    rest = (astra["exp052_astra_rest88"], astra["exp053_astra_rest87"])
    for run, caps in zip(rest, (("850", "325", "525", "465"), ("830", "310", "520", "460"))):
        assert run.approval is not None and run.approval.startswith("owner 2026-12-21 ")
        assert (run.ceiling_usd, run.grading_reserve_usd, run.solve_budget_usd, run.admit_while_at_most_usd) == (
            tuple(Decimal(value) for value in caps))
        assert (run.attempt_reserve_usd, run.narrative_allowance_usd) == (Decimal("60"), Decimal("2.00"))
        assert run.booking_basis == controls.BASIS_ASTRA_LIST_20261216 and run.catalog is None
    # The audio sample, 2026-12-21 (test_audio_sample_registration.py recomputes its caps).
    audio = astra["exp054_astra_audio4"]
    assert audio.approval is not None and audio.approval.startswith("owner 2026-12-21 ")
    assert (audio.ceiling_usd, audio.grading_reserve_usd, audio.solve_budget_usd, audio.admit_while_at_most_usd) == (
        Decimal("305"), Decimal("20"), Decimal("285"), Decimal("225"))
    assert audio.booking_basis == controls.BASIS_ASTRA_LIST_20261216 and audio.catalog is None
    assert all(run.preprocessors_sha256 is None for name, run in astra.items() if name != "exp054_astra_audio4")
    # Its rerun with saved notes, 2026-12-22 (test_audio_notes_registration.py recomputes its caps).
    notes = astra["exp057_astra_notes3"]
    assert notes.approval is not None and notes.approval.startswith("owner 2026-12-22 ")
    assert (notes.ceiling_usd, notes.grading_reserve_usd, notes.attempt_reserve_usd, notes.narrative_allowance_usd) == (
        Decimal("150"), Decimal("10"), Decimal("60"), Decimal("2.00"))
    assert (notes.solve_budget_usd, notes.admit_while_at_most_usd) == (Decimal("140"), Decimal("80"))
    assert notes.booking_basis == controls.BASIS_ASTRA_LIST_20261216 and notes.catalog is None
    # The 220's one retry round, under the completion's approval, at what exp052 and exp053 left of it
    # (test_astra_retry_registration.py recomputes its caps).
    retry = astra["exp056_astra_retry"]
    assert retry.approval is not None and retry.approval.startswith("owner 2026-12-21 ")
    assert (retry.ceiling_usd, retry.grading_reserve_usd, retry.attempt_reserve_usd, retry.narrative_allowance_usd) == (
        Decimal("610"), Decimal("50"), Decimal("60"), Decimal("2.00"))
    assert (retry.solve_budget_usd, retry.admit_while_at_most_usd) == (Decimal("560"), Decimal("500"))
    assert retry.booking_basis == controls.BASIS_ASTRA_LIST_20261216 and retry.catalog is None
    # Four runs are gpt-6.2-astra's, every other one Sol's.
    assert {name for name, run in controls.RUNS.items() if name not in astra and run.model != controls.SOL_MODEL} == {
        "exp060_a62_head45", "exp061_a62_rest88", "exp062_a62_rest87", "exp064_a62_retry"}
    entries = [approval for approval in sol_batch_grading.APPROVALS if approval not in sol_batch_grading.REPAIR]
    assert len(entries) == 30
    # Besides the second-judge repeats of exp048 and exp049 (graded by gpt-6.3-astra, solving nothing),
    # "astra" appears only in the eight Astra twins and in gpt-6.2-astra's four, each carrying its run's ceiling.
    repeats = [approval for approval in entries
               if "astra" in repr(approval).lower() and approval.solve_seed == sol_batch_grading.SOLVE_SEED_NONE]
    assert repeats == [sol_batch_grading.EXP048_A63_R2, sol_batch_grading.EXP049_A63_R2]
    named = [approval for approval in entries
             if "astra" in repr(approval).lower() and approval not in repeats]
    assert [approval.experiment_id for approval in named] == [
        "exp047_astra_fixed5", "exp048_astra_head20", "exp050_astra_ext25", "exp052_astra_rest88",
        "exp053_astra_rest87", "exp054_astra_audio4", "exp057_astra_notes3", "exp060_a62_head45",
        "exp056_astra_retry", "exp061_a62_rest88", "exp062_a62_rest87", "exp064_a62_retry"]
    twin, other, extension, *completion, sample, rerun, newer, again, _rest88, _rest87, _retry = named
    # test_astra62_rest175_registration.py holds the first two, and test_a62_retry_registration.py the third.
    assert (_rest88, _rest87) == (sol_batch_grading.EXP061_A62_REST88, sol_batch_grading.EXP062_A62_REST87)
    assert _retry is sol_batch_grading.EXP064_A62_RETRY
    assert again is sol_batch_grading.EXP056_ASTRA_RETRY
    assert again.approved is not None and again.approved.startswith("2026-12-21 owner ")
    assert again.ceiling_usd == retry.ceiling_usd
    assert (again.booking_basis, again.solve_booking_basis) == (
        sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA_LIST_20261216)
    assert newer is sol_batch_grading.EXP060_A62_HEAD45
    assert newer.approved is not None and newer.approved.startswith("2026-12-22 owner ")
    assert newer.ceiling_usd == controls.RUNS["exp060_a62_head45"].ceiling_usd == Decimal("475")
    assert (newer.booking_basis, newer.solve_booking_basis) == (
        sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA62_LIST_20261222)
    assert rerun.approved is not None and rerun.approved.startswith("2026-12-22 owner ")
    assert rerun.ceiling_usd == notes.ceiling_usd
    assert (rerun.booking_basis, rerun.solve_booking_basis) == (
        sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA_LIST_20261216)
    assert sample.approved is not None and sample.approved.startswith("2026-12-21 owner ")
    assert sample.ceiling_usd == audio.ceiling_usd
    assert (sample.booking_basis, sample.solve_booking_basis) == (
        sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA_LIST_20261216)
    for approval, run in zip(completion, rest):
        assert approval.approved is not None and approval.approved.startswith("2026-12-21 owner ")
        assert approval.ceiling_usd == run.ceiling_usd
        assert (approval.booking_basis, approval.solve_booking_basis) == (
            sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA_LIST_20261216)
    assert twin.approved is not None and twin.approved.startswith("2026-12-18 owner ")
    assert twin.ceiling_usd == p1.ceiling_usd
    assert (twin.booking_basis, twin.solve_booking_basis) == (
        sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA_LIST_20261216)
    assert other.approved is not None and other.approved.startswith("2026-12-18 owner ")
    assert other.ceiling_usd == p2.ceiling_usd
    assert (other.booking_basis, other.solve_booking_basis) == (
        sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA_LIST_20261216)
    assert extension.approved is not None and extension.approved.startswith("2026-12-19 owner ")
    assert extension.ceiling_usd == p2b.ceiling_usd
    assert (extension.booking_basis, extension.solve_booking_basis) == (
        sol_batch_grading.BASIS_TENANT_20261126, sol_batch_grading.BASIS_ASTRA_LIST_20261216)
    assert all(approval.solve_seed == sol_batch_grading.SOLVE_SEED_SOL_BATCH for approval in named)


@pytest.mark.parametrize("experiment_id", ["exp990_astra_unregistered", "exp036_sol_fixed5_astra"])
def test_an_unregistered_astra_run_is_refused(tmp_path, capsys, experiment_id):
    sentinel = SimpleNamespace(runner=object())
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_unregistered_experiment$"):
        controls.install(sentinel, **_install_kwargs(_astra_settings(), None, workspace,
                                                     experiment_id=experiment_id))
    assert _made(workspace) == [] and capsys.readouterr().out == ""


def _workspace(tmp_path: Path) -> Path:
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    return workspace


def test_an_unapproved_astra_run_is_refused(tmp_path, monkeypatch, unit_runner, ledgers):
    _register_astra(monkeypatch, approval=None)
    ledger = ledgers()
    executor, settings = _executor(ledger, _astra_settings())
    runner = executor.runner
    workspace = _workspace(tmp_path)
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace))
    assert executor.runner is runner and _made(workspace) == []


def test_an_astra_run_asked_for_with_sols_model_is_drift(tmp_path, monkeypatch, unit_runner, ledgers):
    _register_astra(monkeypatch)
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings())
    workspace = _workspace(tmp_path)
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace))
    assert _made(workspace) == []


def test_an_astra_run_with_preprocessors_is_refused(tmp_path, monkeypatch, unit_runner, ledgers):
    _register_astra(monkeypatch)
    ledger = ledgers()
    executor, settings = _executor(ledger, _astra_settings())
    workspace = _workspace(tmp_path)
    _prepared(workspace, condition_a={"preprocessors": [{"type": "video_analyzer"}]})
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_preprocessors_refused$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace))
    assert _made(workspace) == []


@pytest.mark.parametrize("changes", [
    {"reasoning_effort": "xhigh"}, {"model_context_window": 1_050_000}, {"request_max_retries": 1},
])
def test_an_astra_run_that_drifts_from_max_and_one_million_is_refused(
        tmp_path, monkeypatch, unit_runner, ledgers, changes):
    _register_astra(monkeypatch)
    ledger = ledgers()
    executor, settings = _executor(ledger, _astra_settings(**changes))
    workspace = _workspace(tmp_path)
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_request_drift$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace))
    assert _made(workspace) == []


# -- a test-local Astra run installs with Astra's header ----------------------


def test_a_registered_astra_run_installs_with_astras_header(tmp_path, capsys, monkeypatch, unit_runner, ledgers):
    run = _register_astra(monkeypatch)
    assert controls.registry_problems() == []
    assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd) == (
        Decimal("200"), Decimal("54"), Decimal("60"))
    ledger = ledgers()
    executor, settings = _executor(ledger, _astra_settings())

    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path))

    assert session.profile is controls.ASTRA_PROFILE
    provider = executor.runner.provider
    assert type(provider) is controls.SolLongContextProviderSettings
    catalog_override = "model_catalog_json=" + _toml_literal(str(controls.ASTRA_CATALOG_PATH))
    assert provider.config_overrides()[-3:] == (
        'model_reasoning_effort="max"', "model_context_window=1000000", catalog_override)
    raw = (tmp_path / "sol_batch_controls_condition_a.json").read_bytes()
    header = _header(tmp_path)
    assert header["requested"] == {"model": "gpt-6-astra", "reasoning_effort": "max",
                                   "model_context_window": 1_000_000}
    assert header["catalog"] == {
        "path": controls.ASTRA_CATALOG_RELATIVE,
        "sha256": "a26ed4295c7d7e758af8ece3ea34131508f3efb6f87fba973e91fe6001277daa",
        "model_window": 1_050_000, "effective_percent": 100, "bundled_window": None,
        "slugs": ["gpt-6-astra"]}
    assert header["added_codex_overrides"] == [
        "model_catalog_json=batch-runner/codex_catalogs/codex-0.147.0-models-astra-1m.json"]
    usd = header["usd"]
    assert {key: usd[key] for key in ("ceiling", "grading_reserve", "attempt_reserve", "solve_budget",
                                      "admit_while_spend_at_most", "refused_request", "booking_basis")} == {
        "ceiling": "200.00000000", "grading_reserve": "54.00000000", "attempt_reserve": "60.00000000",
        "solve_budget": "146.00000000", "admit_while_spend_at_most": "86.00000000",
        "refused_request": "7.56000000", "booking_basis": "astra_list_20261216"}
    pricing = controls.load_astra_list_pricing()
    assert usd["meter"] == dict(controls.ASTRA_SHORT_METERS)
    def decimals(record):
        return {kind: Decimal(value) for kind, value in record.items()}

    assert usd["rates"] == controls._rates_record(pricing.booked)
    assert decimals(usd["rates"]) == {"input": Decimal("10.50"), "cached_input": Decimal("1.05"),
                                      "cache_write": Decimal("13.125"), "output": Decimal("52.50")}
    assert usd["list_rates"] == controls._rates_record(pricing.observed)
    assert decimals(usd["list_rates"]) == {"input": Decimal("10"), "cached_input": Decimal("1"),
                                           "cache_write": Decimal("12.50"), "output": Decimal("50")}
    assert "observed_rates" not in usd
    rates_source = {"path": controls.ASTRA_RATES_RELATIVE,
                    "sha256": "7b9691ff85229aa1b43316f52dc6ca93d9b4ecf8ae39a990d21a41c335791799"}
    assert usd["rates_source"] == rates_source
    assert usd["safety_margin"] == "1.05" and usd["short_tier_through_request_input_tokens"] == 272_000
    assert usd["fallback"] == {
        "basis": "astra_list_20261216", "tier": "long", "meter": dict(controls.ASTRA_LONG_METERS),
        "rates": controls._rates_record(pricing.fallback),
        "rates_retrieved": pricing.retrieved, "rates_source": rates_source}
    assert decimals(usd["fallback"]["rates"]) == {"input": Decimal("21"), "cached_input": Decimal("2.10"),
                                                  "cache_write": Decimal("26.25"), "output": Decimal("78.75")}
    assert "once_at_higher_of_input_and_cache_write" in usd["cache_write_rule"]
    assert "input_plus_cache_write" in usd["cache_write_rule"]
    for rule in ("tier_rule", "sub_agent_rule", "in_flight_rule"):
        assert "list_long_context" not in usd[rule], rule
    assert "the astra_list_20261216 long tier" in usd["tier_rule"]
    assert "1050000" in usd["in_flight_rule"]
    text = json.dumps(header)
    assert "price_table_sha256" not in text
    for sol_only in ("short_context_standard_global", "long_context_standard_global", "list_long_context",
                     "tenant_observed_20261126", "gpt-5.6-sol", controls.TENANT_RATES_RELATIVE,
                     controls.CATALOG_RELATIVE):
        assert sol_only not in text, sol_only
    assert set(header["sources"]) == {
        "batch-runner/step2_run_inference.py", "batch-runner/sol_batch_controls.py",
        controls.ASTRA_CATALOG_RELATIVE, controls.ASTRA_RATES_RELATIVE}
    assert header["sources"][controls.ASTRA_CATALOG_RELATIVE] == controls.ASTRA_CATALOG_SHA256
    assert header["sources"][controls.ASTRA_RATES_RELATIVE] == controls.ASTRA_RATES_SHA256
    assert header["window_rule"].endswith("other than 1000000")
    assert header["evidence_boundary"] == controls.ASTRA_EVIDENCE_BOUNDARY
    for secret in (b"fixture-host", b"openai.azure.com", *(part.encode() for part in AUTH_ARGV)):
        assert secret not in raw

    banner = capsys.readouterr().out
    assert "reasoning effort max for gpt-6-astra" in banner
    assert "context window 1,000,000 via held catalog a26ed4295c7d" in banner
    assert "gpt-5.6-sol" not in banner and controls.CATALOG_SHA256[:12] not in banner


def test_the_astra_evidence_boundary_says_what_it_does_not_prove():
    text = controls.ASTRA_EVIDENCE_BOUNDARY
    assert "1000000" in text and "0.147.0" in text and "single-slug" in text
    assert "not_foundry_served_capability" in text and "no Astra solve has run" in text
    assert controls.EVIDENCE_BOUNDARY == (
        "codex_app_server_client_window_not_foundry_served_capability; "
        "clamped 258400 baseline = run 39407062120 and #796 probe")


# -- Sol is byte-identical ----------------------------------------------------


def _golden() -> dict:
    data = GOLDEN.read_bytes()
    assert hashlib.sha256(data).hexdigest() == GOLDEN_SHA256
    return json.loads(data.decode("utf-8").replace("{ROOT}", str(controls.ROOT)))


@pytest.mark.parametrize("basis, reserve", [
    (controls.BASIS_LIST_LONG, None), (controls.BASIS_TENANT_20261126, Decimal("30"))])
def test_sols_header_is_the_one_c2475f7e_wrote(tmp_path, monkeypatch, unit_runner, ledgers, basis, reserve):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    _patch_run(monkeypatch, booking_basis=basis,
               **({} if reserve is None else {"attempt_reserve_usd": reserve}))
    assert controls.registry_problems() == []
    ledger = ledgers()
    executor, settings = _executor(ledger)
    controls.install(executor, **_install_kwargs(settings, ledger, tmp_path))
    header = _header(tmp_path)
    for key in VOLATILE:
        header.pop(key)
    header["sources"].pop("batch-runner/sol_batch_controls.py")
    assert header == _golden()[basis]["header"]


def test_sols_overrides_and_held_catalog_are_the_ones_c2475f7e_built():
    golden = _golden()
    base = ("x=1", 'model_reasoning_effort="max"', "model_context_window=1000000")
    assert list(controls.sol_overrides(base)) == golden["sol_overrides"]
    assert list(controls.sol_overrides(base, profile=controls.SOL_PROFILE)) == golden["sol_overrides"]
    assert controls.held_catalog_override() == golden["held_catalog_override"]


# -- the provider settings follow the profile ---------------------------------


@pytest.mark.parametrize("changes", [
    {"reasoning_effort": "xhigh"}, {"model_context_window": 1_050_000}, {"model_context_window": 272_000},
    {"request_max_retries": 1}, {"stream_max_retries": 1},
])
def test_astra_provider_settings_refuse_drift(fixed_auth, changes):
    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_request_drift$"):
        controls.SolLongContextProviderSettings.from_settings(_astra_settings(**changes))


@pytest.mark.parametrize("model", ["gpt-6.3-astra", "gpt-6-astra-2026-09-03", "GPT-6-ASTRA", "gpt-5.4"])
def test_provider_settings_for_a_model_without_an_exact_profile_refuse(fixed_auth, model):
    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_request_drift$"):
        controls.SolLongContextProviderSettings.from_settings(_settings(model=model))


def test_provider_settings_for_a_profile_that_cannot_run_refuse(fixed_auth, monkeypatch):
    monkeypatch.setattr(controls, "PROFILES", MappingProxyType({
        **controls.PROFILES, controls.ASTRA_MODEL: dataclasses.replace(controls.ASTRA_PROFILE, runnable=False)}))
    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_request_drift$"):
        controls.SolLongContextProviderSettings.from_settings(_astra_settings())
    monkeypatch.setattr(controls, "PROFILES", MappingProxyType({
        **controls.PROFILES,
        controls.ASTRA_MODEL: dataclasses.replace(controls.ASTRA_PROFILE, runnable=True, catalog_sha256=None)}))
    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_request_drift$"):
        controls.SolLongContextProviderSettings.from_settings(_astra_settings())


def test_astra_provider_settings_at_max_and_one_million_end_with_the_astra_catalog(fixed_auth):
    plain = _astra_settings()
    astra = controls.SolLongContextProviderSettings.from_settings(plain)
    catalog = "model_catalog_json=" + _toml_literal(str(controls.ASTRA_CATALOG_PATH))
    assert astra.config_overrides() == (*plain.config_overrides(), catalog)
    assert controls.sol_overrides(plain.config_overrides(), profile=controls.ASTRA_PROFILE)[-1] == catalog
    # Sol's provider still ends with Sol's catalog.
    sol = controls.SolLongContextProviderSettings.from_settings(_settings())
    assert sol.config_overrides()[-1] == "model_catalog_json=" + _toml_literal(str(controls.CATALOG_PATH))


def test_an_existing_catalog_or_a_drifted_window_in_astras_overrides_refuses(fixed_auth):
    requested = ('model_reasoning_effort="max"', "model_context_window=1000000")
    for base in [('model_catalog_json="elsewhere.json"', *requested),
                 ("x=1", 'model_reasoning_effort="max"', "model_context_window=1050000")]:
        with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_override_drift$"):
            controls.sol_overrides(base, profile=controls.ASTRA_PROFILE)
