"""gpt-6.2-astra on the Sol batch path: its held Codex entry, its price record, and what the gate does with them.

It is set up as gpt-6-astra is, on an entry and prices of its own:

* the held catalog is the entry Codex tag rust-v0.169.1 ships, held untouched beside it, with the three window
  fields changed and nothing else;
* the price record is the published eastus Global Standard list, x1.05, and the profile's figures follow from it;
* a run registered in a test-local registry installs with a record of 6.2's own meters, rates, catalog and evidence,
  names no other model's, and books every kind of turn at 6.2's rates.

The pinned Codex program is driven in test_astra62_codex_loopback.py, and the grade of such a run, whose judge rows
stay on gpt-5.6-sol's basis, in test_sol_batch_tenant_basis.py, section 15b. Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import hashlib
import json
import re
import shutil
from decimal import Decimal
from pathlib import Path

import pytest

import sol_batch_controls as controls
from core.codex_runtime_config import _toml_literal
from scripts.diagnose_codex_foundry_connection import host_fingerprint

from .test_astra_codex_catalog import WINDOW_FIELDS
from .test_registered_runs_are_unchanged import TURNS, _script
from .test_sol_batch_astra_profile import _register_astra
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    ENDPOINT, RECORD_NAME, TASKS, _exp036, _executor, _install_kwargs, _made, _record, _settings, fixed_auth, ledgers,
    offline, unit_runner,
)
from .test_sol_batch_grading import _input_paths

D = Decimal
MODEL = "gpt-6.2-astra"
BASIS = "astra62_list_20261222"
PROFILE = controls.ASTRA62_PROFILE
CATALOGS = controls.ROOT / "batch-runner/codex_catalogs"
#: The gpt-6.2-astra entry, cut out unchanged from codex-rs/models-manager/models.json at Codex tag rust-v0.169.1
#: (git blob 56e0f43cb66259e3b8d5a59d8ff12f41e1c8be06). It is not in rust-v0.169.0.
SOURCE = CATALOGS / "codex-0.169.1-models-astra62-source.json"
SOURCE_SHA256 = "3bb9cf080b877c86d1c06b4e4980c13842381d0dc02de80c0750c3be1f6bed89"
HELD_SHA256 = "5ff55b65fe7d8aa7c6d06b6ea518b16ada9a1af48178e8e13c42a667b781c709"
RATES_SHA256 = "6e7aae50e54873fb8700c9b8effb6340929cc14ba79bda916b8fb416f4d94371"
ADDED = "model_catalog_json=batch-runner/codex_catalogs/codex-0.147.0-models-astra62-1m.json"


def _entry(path: Path) -> dict:
    document = json.loads(path.read_text(encoding="utf-8"))
    assert list(document) == ["models"]
    (entry,) = document["models"]
    return entry


def _encoded(entry: dict) -> bytes:
    """The encoding of the tag's own file and of every held catalog."""
    return (json.dumps({"models": [entry]}, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


# -- the Codex entry ------------------------------------------------------------------


def test_the_held_entry_is_the_untouched_source_with_the_window_edit_alone():
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SOURCE_SHA256
    source = _entry(SOURCE)
    assert _encoded(source) == SOURCE.read_bytes() and source["slug"] == MODEL
    # As shipped: 272,000 / 872,000 at the default 95%.
    assert (source["context_window"], source["max_context_window"]) == (272_000, 872_000)
    assert "effective_context_window_percent" not in source
    held = {**source, "context_window": 1_050_000, "max_context_window": 1_050_000,
            "effective_context_window_percent": 100}
    data = controls.ASTRA62_CATALOG_PATH.read_bytes()
    assert data == _encoded(held)
    assert hashlib.sha256(data).hexdigest() == controls.ASTRA62_CATALOG_SHA256 == HELD_SHA256
    assert "max" in {level["effort"] for level in held["supported_reasoning_levels"]}


def test_beside_gpt_6_astras_held_entry_only_its_name_texts_and_lists_differ():
    new, old = _entry(controls.ASTRA62_CATALOG_PATH), _entry(controls.ASTRA_CATALOG_PATH)
    assert {key: new[key] for key in WINDOW_FIELDS} == {key: old[key] for key in WINDOW_FIELDS}
    assert {key for key in set(new) & set(old) if new[key] != old[key]} == {
        "slug", "display_name", "description", "minimal_client_version", "model_messages",
        "experimental_supported_tools", "available_in_plans"}
    # Two fields are in one of the two entries only, the newer one, and both are off.
    assert {key: new.get(key) for key in set(new) ^ set(old)} == {
        "allow_only_chatgpt_workspace_executor": False, "allow_only_codex_cloud_agent_orchestrator": False}


def test_a_changed_catalog_refuses(tmp_path, monkeypatch):
    override = "model_catalog_json=" + _toml_literal(str(controls.ASTRA62_CATALOG_PATH))
    assert controls.held_catalog_override(PROFILE) == override
    copy = tmp_path / "models.json"
    shutil.copyfile(controls.ASTRA62_CATALOG_PATH, copy)
    monkeypatch.setattr(controls, "ASTRA62_CATALOG_PATH", copy)
    assert controls.held_catalog_override(PROFILE) == "model_catalog_json=" + _toml_literal(str(copy))
    copy.write_bytes(copy.read_bytes() + b" ")
    for profile in (PROFILE, dataclasses.replace(PROFILE, catalog_sha256=controls.ASTRA_CATALOG_SHA256)):
        with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_catalog_unverified$"):
            controls.held_catalog_override(profile)


# -- the prices -----------------------------------------------------------------------


def _rates(rates: controls.SolRates) -> tuple[Decimal, ...]:
    return rates.input, rates.cached_input, rates.cache_write, rates.output


def test_the_price_record_is_held_and_reads_as_listed():
    raw = controls.ASTRA62_RATES_PATH.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == controls.ASTRA62_RATES_SHA256 == RATES_SHA256
    assert controls.booking_source_sha256(BASIS) == RATES_SHA256
    pricing = controls.load_booking_rates(BASIS)
    assert pricing == controls.load_astra62_list_pricing() and pricing.basis == BASIS
    assert _rates(pricing.observed) == (D("8.00"), D("0.40"), D("10.00"), D("40.00"))
    assert _rates(pricing.booked) == (D("8.40"), D("0.42"), D("10.50"), D("42.00"))
    assert _rates(pricing.fallback) == (D("16.80"), D("0.84"), D("21.00"), D("63.00"))
    assert (pricing.margin, pricing.short_through_input_tokens, pricing.retrieved) == (
        D("1.05"), 272_000, "2026-12-22")
    assert (pricing.source_relative, pricing.source_sha256) == (controls.ASTRA62_RATES_RELATIVE, RATES_SHA256)

    record, old = json.loads(raw), json.loads(controls.ASTRA_RATES_PATH.read_bytes())
    assert (record["model"], record["model_version"]) == (MODEL, "2026-11-17")
    assert record["long"]["list_usd_per_million"] == {
        "input": "16.00", "cached_input": "0.80", "cache_write": "20.00", "output": "60.00"}
    for tier, word in (("short", "ShCo"), ("long", "LoCo")):
        assert record[tier]["meters"] == {
            "input": f"6.2-astra {word} Inp Std Gl 1M Tokens",
            "cached_input": f"6.2-astra {word} Cd Inp Std Gl 1M Tokens",
            "cache_write": f"6.2-astra {word} Cd Wr Std Gl 1M Tokens",
            "output": f"6.2-astra {word} Opt Std Gl 1M Tokens"}
    # The 12-hour cache-write meters are named and not booked.
    assert [(row["meter"], row["list_usd_per_million"]) for row in record["not_booked"]] == [
        ("6.2 astra ShCo Cd Wr 12hr Gl 1M Tokens", "20.00"), ("6.2 astra LoCo Cd Wr 12hr Gl 1M Tokens", "40.00")]
    # gpt-6-astra's record in every other respect: the same list, sku, margin, bound and booking rules.
    for key in ("schema", "safety_margin", "short_tier_through_request_input_tokens", "uncached_input_rule"):
        assert record[key] == old[key], key
    moved = {"effective_start_utc", "retrieved_utc"}
    assert {key: record["source"][key] for key in set(record["source"]) - moved} == {
        key: old["source"][key] for key in set(old["source"]) - moved}
    # A grade of such a run reads it too, so both grade jobs verify it: it lies under one of their input paths.
    for job, step in (("grade-dry-run", "Verify read-only checkout and input files"),
                      ("grade", "Verify checked out main and input files")):
        assert any(controls.ASTRA62_RATES_RELATIVE.startswith(path + "/") for path in _input_paths(job, step)), job
    # Public prices only: no address, no resource, no spend.
    text = raw.decode("utf-8")
    assert "https://" not in text and ".azure.com" not in text and "subscription" not in text.lower()
    assert not re.search(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-", text)


def test_the_profiles_figures_are_its_rates_under_gpt_6_astras_formulas():
    solve = PROFILE.solve_bases[BASIS]
    # A refused first request: 64,000 x 10.50 + 128,000 x 42.00, per 1M.
    assert solve.refused_request_usd == D("0.672") + D("5.376")
    # The largest request in flight: 1,050,000 x (16.80 + 21.00) + 128,000 x 63.00, per 1M.
    assert solve.in_flight_max_usd == D("39.69") + D("8.064") == D("47.754")
    assert solve.attempt_reserve_usd == solve.sub_agent_usd_per_thread == D("48")
    old = controls.ASTRA_PROFILE
    own = {"slug", "catalog_relative", "catalog_sha256", "solve_bases"}
    assert {field.name: getattr(PROFILE, field.name) for field in dataclasses.fields(old) if field.name not in own} == {
        field.name: getattr(old, field.name) for field in dataclasses.fields(old) if field.name not in own}
    pricing = controls.load_astra62_list_pricing()
    assert controls.reservation_usd_per_million(pricing, 272_000) == (D("10.50"), D("42.00"))
    assert controls.reservation_usd_per_million(pricing, 272_001) == (D("37.80"), D("63.00"))


@pytest.mark.parametrize("change", [
    lambda record: record["short"]["booked_usd_per_million"].update(output="42.01"),
    lambda record: record["long"]["meters"].update(input="6-astra LongCo Inp Std Gl 1M Tokens"),
    lambda record: record.update(basis="astra_list_20261216"),
    lambda record: record.update(model="gpt-6-astra"),
    lambda record: record["source"].update(sku="Data Zone Standard"),
], ids=["booked", "meter", "basis", "model", "sku"])
def test_a_price_record_that_is_not_its_own_or_not_coherent_refuses(tmp_path, monkeypatch, change):
    record = json.loads(controls.ASTRA62_RATES_PATH.read_text(encoding="utf-8"))
    change(record)
    path = tmp_path / "rates.json"
    path.write_text(json.dumps(record), encoding="utf-8")
    monkeypatch.setattr(controls, "ASTRA62_RATES_PATH", path)
    pins = [RATES_SHA256, hashlib.sha256(path.read_bytes()).hexdigest()]  # an edited file, then one also re-pinned
    for pin in pins:
        monkeypatch.setattr(controls, "ASTRA62_RATES_SHA256", pin)
        with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_astra62_rates_unverified$"):
            controls.load_booking_rates(BASIS)


def test_no_other_model_reads_its_files_and_it_reads_none_of_theirs(monkeypatch):
    others = {basis: controls.load_booking_rates(basis) for basis in controls.BOOKING_BASES - {BASIS}}
    mine, nowhere = controls.load_booking_rates(BASIS), Path("/nonexistent/x.json")
    with monkeypatch.context() as patch:
        for name in ("ASTRA62_RATES_PATH", "ASTRA62_CATALOG_PATH"):
            patch.setattr(controls, name, nowhere)
        assert {basis: controls.load_booking_rates(basis) for basis in others} == others
        for profile in (controls.SOL_PROFILE, controls.ASTRA_PROFILE):
            controls.held_catalog_override(profile)
    for name in ("ASTRA_RATES_PATH", "ASTRA_CATALOG_PATH", "TENANT_RATES_PATH", "CATALOG_PATH"):
        monkeypatch.setattr(controls, name, nowhere)
    assert controls.load_booking_rates(BASIS) == mine
    controls.held_catalog_override(PROFILE)


# -- the gate -------------------------------------------------------------------------


def pin_the_fixture_host(monkeypatch) -> None:
    """Let gpt-6.2-astra solve at the fixture endpoint.

    The change that brings the model's own Azure address lets it solve on one pinned host only
    (sol_batch_controls.EASTUS_HOST_FINGERPRINT). Before that change nothing reads the name.
    """
    monkeypatch.setattr(controls, "EASTUS_HOST_FINGERPRINT", host_fingerprint(ENDPOINT), raising=False)


def _registered(monkeypatch, **changes) -> controls.SolRun:
    """exp036's entry as a gpt-6.2-astra run on its own basis and reserve, in a test-local registry only."""
    pin_the_fixture_host(monkeypatch)
    return _register_astra(monkeypatch, **{"model": MODEL, "booking_basis": BASIS, "attempt_reserve_usd": D("48"),
                                           **changes})


def _header(workspace: Path) -> dict:
    return _record(workspace / RECORD_NAME)["header"]


def test_a_registered_run_installs_with_its_own_record(tmp_path, capsys, monkeypatch, unit_runner, ledgers):
    # gpt-6-astra on the same entry, for the parts both records share.
    old_dir, new_dir = tmp_path / "astra", tmp_path / "astra62"
    old_dir.mkdir()
    new_dir.mkdir()
    _register_astra(monkeypatch)
    ledger = ledgers("astra")
    executor, settings = _executor(ledger, _settings(model=controls.ASTRA_MODEL))
    controls.install(executor, **_install_kwargs(settings, ledger, old_dir))
    capsys.readouterr()

    _registered(monkeypatch)
    assert controls.registry_problems() == []
    ledger = ledgers("astra62")
    executor, settings = _executor(ledger, _settings(model=MODEL))
    session = controls.install(executor, **_install_kwargs(settings, ledger, new_dir))
    assert session.profile is PROFILE
    assert executor.runner.provider.config_overrides()[-3:] == (
        'model_reasoning_effort="max"', "model_context_window=1000000",
        "model_catalog_json=" + _toml_literal(str(controls.ASTRA62_CATALOG_PATH)))

    header, old = _header(new_dir), _header(old_dir)
    assert set(header) == set(old) and set(header["usd"]) == set(old["usd"])
    assert header["requested"] == {"model": MODEL, "reasoning_effort": "max", "model_context_window": 1_000_000}
    assert header["catalog"] == {"path": controls.ASTRA62_CATALOG_RELATIVE, "sha256": HELD_SHA256,
                                 "model_window": 1_050_000, "effective_percent": 100, "bundled_window": None,
                                 "slugs": [MODEL]}
    assert header["added_codex_overrides"] == [ADDED]
    assert header["evidence_boundary"] == controls.ASTRA62_EVIDENCE_BOUNDARY
    assert "not_foundry_served_capability" in header["evidence_boundary"]
    pricing, usd = controls.load_astra62_list_pricing(), header["usd"]
    source = {"path": controls.ASTRA62_RATES_RELATIVE, "sha256": RATES_SHA256}
    assert {key: usd[key] for key in ("booking_basis", "attempt_reserve", "admit_while_spend_at_most",
                                      "refused_request", "meter", "rates", "list_rates", "rates_source",
                                      "fallback")} == {
        "booking_basis": BASIS, "attempt_reserve": "48.00000000", "admit_while_spend_at_most": "98.00000000",
        "refused_request": "6.04800000", "meter": dict(controls.ASTRA62_SHORT_METERS),
        "rates": {"input": "8.4", "cached_input": "0.42", "cache_write": "10.5", "output": "42"},
        "list_rates": {"input": "8.00", "cached_input": "0.40", "cache_write": "10.00", "output": "40.00"},
        "rates_source": source,
        "fallback": {"basis": BASIS, "tier": "long", "meter": dict(controls.ASTRA62_LONG_METERS),
                     "rates": {"input": "16.8", "cached_input": "0.84", "cache_write": "21", "output": "63"},
                     "rates_retrieved": pricing.retrieved, "rates_source": source}}
    for rule in ("cache_write_rule", "tier_rule", "sub_agent_rule", "in_flight_rule", "unknown_usage"):
        assert usd[rule] == old["usd"][rule].replace("astra_list_20261216", BASIS), rule
    assert set(header["sources"]) == {
        "batch-runner/step2_run_inference.py", "batch-runner/sol_batch_controls.py",
        controls.ASTRA62_CATALOG_RELATIVE, controls.ASTRA62_RATES_RELATIVE}
    text = json.dumps(header)
    for other in ("gpt-6-astra", "gpt-5.6-sol", "6-astra ShortCo", "6-astra LongCo", "astra_list_20261216",
                  "list_long_context", "tenant_observed", "standard_global", "price_table_sha256"):
        assert other not in text, other

    banner = capsys.readouterr().out
    assert f"reasoning effort max for {MODEL}\n" in banner
    assert f"context window 1,000,000 via held catalog {HELD_SHA256[:12]}\n" in banner
    assert f"booking basis {BASIS} ({RATES_SHA256[:12]})\n" in banner


def test_every_kind_of_turn_books_at_its_own_rates(tmp_path, monkeypatch, unit_runner, ledgers):
    _registered(monkeypatch)
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=MODEL))
    controls.install(executor, **_install_kwargs(settings, ledger, tmp_path))
    _script(monkeypatch)
    for index in range(len(TURNS)):
        executor.runner.run("x", model=MODEL, task_id=TASKS[index % len(TASKS)])
    attempts = _record(tmp_path / RECORD_NAME)["attempts"]
    # Per 1M: short 10.50 uncached, 0.42 cached, 42.00 output; long 37.80, 0.84, 63.00. Each turn wrote 4,000 tokens
    # and half its input was cached.
    assert [(row["booked_usd"], row["basis"], row["tier"]) for row in attempts] == [
        ("2.07900000", "settled", "short"),  # 175,000 uncached
        ("1.69680000", "settled", "short"),  # 140,000, in a request of 230,000
        ("7.78680000", "settled", "fallback"),  # 195,000, in a request of 300,000
        ("1.60440000", "settled", "fallback"),  # 35,000, at an unknown request size
        ("8.37900000", "settled_partial", "short"),  # 75,000, and 192,000 in and 128,000 out left in flight
        # No item at all, which Codex 0.147.0 never reports: its real 429 books 48 (test_astra62_codex_loopback.py).
        ("6.04800000", "rate_limited_first_request", None),
        ("49.60440000", "settled_with_sub_agents", "fallback"),  # 35,000, and 48 for the sub-agent
        ("48.00000000", "usage_unreported", None)]
    assert attempts[-1]["spend_after_usd"] == "125.19840000"


@pytest.mark.parametrize("changes, settings, code", [
    ({"approval": None}, {}, "sol_batch_run_not_approved"),
    ({}, {"model": "gpt-6-astra"}, "sol_batch_model_drift"),
    ({}, {"model": "gpt-6.2-astra-2026-11-17"}, "sol_batch_model_drift"),
    ({}, {"reasoning_effort": "xhigh"}, "sol_batch_request_drift"),
    ({}, {"model_context_window": 1_050_000}, "sol_batch_request_drift"),
    ({"attempt_reserve_usd": D("47")}, {}, "sol_batch_registry_invalid"),
])
def test_a_run_that_is_not_approved_or_drifts_is_refused_before_anything(
        tmp_path, monkeypatch, unit_runner, ledgers, changes, settings, code):
    _registered(monkeypatch, **changes)
    ledger = ledgers()
    executor, provider = _executor(ledger, _settings(**{"model": MODEL, **settings}))
    runner = executor.runner
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    with pytest.raises(controls.SolBatchControlsRefused, match=f"^{code}$"):
        controls.install(executor, **_install_kwargs(provider, ledger, workspace))
    assert executor.runner is runner and _made(workspace) == []


@pytest.mark.parametrize("changes, problem", [
    ({"attempt_reserve_usd": D("47")},
     "the attempt reserve is below gpt-6.2-astra's in-flight bound on astra62_list_20261222"),
    ({"booking_basis": "astra_list_20261216"}, "gpt-6.2-astra does not book on astra_list_20261216"),
    ({"booking_basis": "tenant_observed_20261126"}, "gpt-6.2-astra does not book on tenant_observed_20261126"),
    ({"model": "gpt-6-astra"}, "gpt-6-astra does not book on astra62_list_20261222"),
    ({"catalog": "sol_single_slug"}, "catalog 'sol_single_slug' is not a held catalog for gpt-6.2-astra"),
])
def test_the_registry_holds_the_model_to_its_own_basis_catalog_and_reserve(changes, problem):
    values = {"model": MODEL, "booking_basis": BASIS, "attempt_reserve_usd": D("48")}
    run = dataclasses.replace(_exp036(), **values)
    assert controls.registry_problems({run.experiment_id: run}) == []
    run = dataclasses.replace(run, **changes)
    assert controls.registry_problems({run.experiment_id: run}) == [f"exp036_sol_fixed5: {problem}"]
