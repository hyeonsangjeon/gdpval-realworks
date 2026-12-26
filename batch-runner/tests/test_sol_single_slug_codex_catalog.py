"""The held Sol single-slug catalog, and the run-level catalog choice that names it.

``codex_catalogs/codex-0.147.0-models-gpt56-sol-1m-single-slug.json`` is the
held Sol 1M catalog's gpt-5.6-sol entry, unchanged, with every other model
removed: spawn_agent's description then lists Sol alone, and a sub-agent
request on any other model is refused. exp049_sol_ctl20 and exp051_sol_ctl25,
the plan's same-week Sol controls, name it through ``SolRun.catalog``;
exp036-exp041 name none and keep the open held catalog, their overrides,
provider type and header byte for byte.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import hashlib
import json
from decimal import Decimal
from pathlib import Path

import pytest

import sol_batch_controls as controls
from core.codex_runtime_config import _toml_literal

from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _made, _patch_run, _record, _settings, fixed_auth, ledgers, offline, unit_runner,
)

BATCH_RUNNER = Path(__file__).resolve().parents[1]
SINGLE = BATCH_RUNNER / "codex_catalogs/codex-0.147.0-models-gpt56-sol-1m-single-slug.json"
OPEN = BATCH_RUNNER / "codex_catalogs/codex-0.147.0-models-gpt56-sol-1m.json"
SINGLE_SHA256 = "5877aa56661226e3e54f5b77b68077ff7888fbad1f498a41b44658f9765f1c8a"
OPEN_SHA256 = "41e884c807616100cc92c8b734337725d37ecd096586c598f3c389032e8db49e"
EXP049 = "exp049_sol_ctl20"
#: P2b's same-week Sol control (2026-12-19), on the same catalog.
EXP051 = "exp051_sol_ctl25"
SOL_RUNS = ("exp036_sol_fixed5", "exp037_sol_first25", "exp038_sol_rest195", "exp039_sol_next98",
            "exp040_sol_last97", "exp041_sol_retry10")


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_the_single_slug_catalog_is_the_held_sol_entry_alone():
    data = SINGLE.read_bytes()
    assert hashlib.sha256(data).hexdigest() == SINGLE_SHA256 and len(data) == 21_558
    assert _sha(OPEN) == OPEN_SHA256
    held = json.loads(OPEN.read_text(encoding="utf-8"))
    # The open catalog's own encoding reproduces its bytes, so this one is encoded the same way.
    assert (json.dumps(held, indent=2, ensure_ascii=False) + "\n").encode("utf-8") == OPEN.read_bytes()
    kept = [model for model in held["models"] if model["slug"] == "gpt-5.6-sol"]
    assert len(kept) == 1 and len(held["models"]) > 1
    assert data == (json.dumps({"models": kept}, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def test_the_constants_name_the_file():
    assert controls.SOL_SINGLE_SLUG_CATALOG_SHA256 == SINGLE_SHA256
    assert controls.SOL_SINGLE_SLUG_CATALOG_PATH == SINGLE
    assert controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE == SINGLE.relative_to(BATCH_RUNNER.parent).as_posix()
    assert dict(controls.RUN_CATALOGS) == {"sol_single_slug": "gpt-5.6-sol"}
    assert controls.CATALOG_SOL_SINGLE_SLUG == "sol_single_slug"
    assert controls._held_catalog(controls.SOL_PROFILE, controls.CATALOG_SOL_SINGLE_SLUG) == (
        SINGLE, SINGLE_SHA256)
    assert controls.held_catalog_relative(controls.SOL_PROFILE, controls.CATALOG_SOL_SINGLE_SLUG) == (
        controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE)
    # No catalog named: the profile's, as before.
    assert controls._held_catalog(controls.SOL_PROFILE) == (controls.CATALOG_PATH, controls.CATALOG_SHA256)
    assert controls.held_catalog_relative(controls.SOL_PROFILE) == controls.CATALOG_RELATIVE


def test_a_changed_byte_refuses(tmp_path, monkeypatch):
    copy = tmp_path / SINGLE.name
    data = bytearray(SINGLE.read_bytes())
    data[100] ^= 1
    copy.write_bytes(bytes(data))
    monkeypatch.setattr(controls, "SOL_SINGLE_SLUG_CATALOG_PATH", copy)
    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_catalog_unverified$"):
        controls.held_catalog_override(catalog=controls.CATALOG_SOL_SINGLE_SLUG)
    # The open catalog still reads.
    assert controls.held_catalog_override().endswith(_toml_literal(str(controls.CATALOG_PATH)))


@pytest.mark.parametrize("profile, catalog", [
    (controls.SOL_PROFILE, "sol_open"), (controls.SOL_PROFILE, 7),
    (controls.ASTRA_PROFILE, "sol_single_slug"),
])
def test_a_catalog_not_held_for_the_profile_refuses(profile, catalog):
    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_catalog_unverified$"):
        controls._held_catalog(profile, catalog)


@pytest.mark.parametrize("experiment_id, changes", [
    (EXP049, {"catalog": "sol_open"}),
    ("exp047_astra_fixed5", {"catalog": "sol_single_slug"}),
    ("exp036_sol_fixed5", {"catalog": ["sol_single_slug"]}),
])
def test_the_registry_refuses_a_catalog_not_held_for_the_runs_model(monkeypatch, experiment_id, changes):
    _patch_run(monkeypatch, experiment_id, **changes)
    problems = controls.registry_problems()
    assert any(f"{experiment_id}: catalog" in problem and "is not a held catalog for" in problem
               for problem in problems), problems


def test_only_the_same_week_sol_controls_and_the_runs_that_copy_them_name_a_catalog():
    # exp055_sol_audio4 and exp058_sol_notes3, the audio sample's Sol run and its rerun, and exp063_sol_marked6, six
    # tasks solved once more, copy exp051's setup, catalog included.
    assert {name: run.catalog for name, run in controls.RUNS.items() if run.catalog is not None} == {
        EXP049: "sol_single_slug", EXP051: "sol_single_slug", "exp055_sol_audio4": "sol_single_slug",
        "exp058_sol_notes3": "sol_single_slug", "exp063_sol_marked6": "sol_single_slug"}


def test_the_provider_type_follows_the_runs_catalog(fixed_auth):
    plain = _settings()
    single = controls.SolLongContextProviderSettings.from_settings(plain, catalog=controls.CATALOG_SOL_SINGLE_SLUG)
    assert type(single) is controls.SolSingleSlugProviderSettings
    assert [field.name for field in dataclasses.fields(single)] == [
        field.name for field in dataclasses.fields(controls.SolLongContextProviderSettings)]
    catalog = "model_catalog_json=" + _toml_literal(str(SINGLE))
    assert single.config_overrides() == (*plain.config_overrides(), catalog)
    opened = controls.SolLongContextProviderSettings.from_settings(plain)
    assert type(opened) is controls.SolLongContextProviderSettings
    assert opened.config_overrides()[-1] == "model_catalog_json=" + _toml_literal(str(controls.CATALOG_PATH))
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_catalog_unverified$"):
        controls.SolLongContextProviderSettings.from_settings(plain, catalog="sol_open")
    # The single-slug catalog is Sol's: an Astra request under it is drift.
    with pytest.raises(controls.SolLongContextRefused):
        controls.SolLongContextProviderSettings.from_settings(
            _settings(model=controls.ASTRA_MODEL), catalog=controls.CATALOG_SOL_SINGLE_SLUG)


def test_sol_overrides_name_the_catalog_asked_for():
    base = ("x=1", 'model_reasoning_effort="max"', "model_context_window=1000000")
    assert controls.sol_overrides(base, catalog=controls.CATALOG_SOL_SINGLE_SLUG)[-1] == (
        "model_catalog_json=" + _toml_literal(str(SINGLE)))
    assert controls.sol_overrides(base)[-1] == "model_catalog_json=" + _toml_literal(str(controls.CATALOG_PATH))


def _panel() -> list[str]:
    import yaml

    document = yaml.safe_load((BATCH_RUNNER / "experiments" / f"{EXP049}.yaml").read_text(encoding="utf-8"))
    return document["data"]["filter"]["task_ids"]


def _approve_exp049(monkeypatch) -> controls.SolRun:
    """exp049 at its approved money (2026-12-18), under a test-local approval string."""
    _patch_run(monkeypatch, EXP049, approval="test: a would-be approval", ceiling_usd=Decimal("200"),
               grading_reserve_usd=Decimal("70"), attempt_reserve_usd=Decimal("30"),
               narrative_allowance_usd=Decimal("2.00"))
    assert controls.registry_problems() == []
    run = controls.RUNS[EXP049]
    assert run.approval == "test: a would-be approval"
    return run


def test_exp049_installs_with_the_single_slug_catalog(tmp_path, monkeypatch, unit_runner, ledgers):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run = _approve_exp049(monkeypatch)
    ledger = ledgers()
    executor, settings = _executor(ledger)
    controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP049,
                                                 task_ids=_panel()))
    provider = executor.runner.provider
    assert type(provider) is controls.SolSingleSlugProviderSettings
    assert provider.config_overrides()[-1] == "model_catalog_json=" + _toml_literal(str(SINGLE))
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    assert header["catalog"] == {
        "path": controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE, "sha256": SINGLE_SHA256,
        "sol_window": 1_050_000, "effective_percent": 100, "bundled_window": 272_000,
        "slugs": ["gpt-5.6-sol"]}
    assert header["added_codex_overrides"] == ["model_catalog_json=" + controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE]
    assert controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE in header["sources"]
    assert controls.CATALOG_RELATIVE not in header["sources"]
    assert header["registered_run"]["catalog"] == "sol_single_slug"
    assert run.booking_basis == controls.BASIS_TENANT_20261126


def test_exp049_refuses_a_changed_single_slug_catalog_before_anything(tmp_path, monkeypatch, unit_runner,
                                                                       ledgers):
    _approve_exp049(monkeypatch)
    copy = tmp_path / SINGLE.name
    copy.write_bytes(SINGLE.read_bytes() + b" ")
    monkeypatch.setattr(controls, "SOL_SINGLE_SLUG_CATALOG_PATH", copy)
    ledger = ledgers()
    executor, settings = _executor(ledger)
    runner = executor.runner
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_catalog_unverified$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace, experiment_id=EXP049,
                                                     task_ids=_panel()))
    assert executor.runner is runner and _made(workspace) == []


@pytest.mark.parametrize("experiment_id", SOL_RUNS)
def test_exp036_to_exp041_keep_the_open_catalog(fixed_auth, experiment_id):
    run = controls.RUNS[experiment_id]
    assert run.catalog is None and run.model == controls.SOL_MODEL
    provider = controls.SolLongContextProviderSettings.from_settings(_settings(), catalog=run.catalog)
    assert type(provider) is controls.SolLongContextProviderSettings
    assert provider.config_overrides()[-1] == "model_catalog_json=" + _toml_literal(str(controls.CATALOG_PATH))
    assert controls.held_catalog_override(catalog=run.catalog) == controls.held_catalog_override()
