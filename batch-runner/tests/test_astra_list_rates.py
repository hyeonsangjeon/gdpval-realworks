"""The held Astra list-rates record and the figures the gate derives from it.

astra_list_20261216 is a solve-only basis: gpt-6-astra's published Azure list
prices on Global Standard in eastus, booked at list x 1.05 on both tiers. No
run is registered on it yet; these tests hold the record, its loader and the
numbers ASTRA_PROFILE declares, and that the Sol bases never read it.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest

import sol_batch_controls as controls
from .test_sol_batch_grading import _input_paths

REPO_ROOT = Path(__file__).resolve().parents[2]
ASTRA = controls.BASIS_ASTRA_LIST_20261216
ASTRA_RATES_SHA256 = "7b9691ff85229aa1b43316f52dc6ca93d9b4ecf8ae39a990d21a41c335791799"
D = Decimal


def _astra() -> controls.SolTenantPricing:
    return controls.load_astra_list_pricing()


def _rates(rates: controls.SolRates) -> tuple[Decimal, Decimal, Decimal, Decimal]:
    return rates.input, rates.cached_input, rates.cache_write, rates.output


def test_the_astra_rates_record_is_held_and_reads_as_listed():
    raw = controls.ASTRA_RATES_PATH.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == controls.ASTRA_RATES_SHA256 == ASTRA_RATES_SHA256
    assert controls.ASTRA_RATES_PATH == REPO_ROOT / controls.ASTRA_RATES_RELATIVE
    assert controls.ASTRA_RATES_RELATIVE == "batch-runner/experiments/execution_envelope/astra_list_rates_20261216.json"
    assert raw.endswith(b"\n") and b"\r" not in raw
    raw.decode("utf-8")

    pricing = _astra()
    assert pricing.basis == ASTRA
    assert _rates(pricing.observed) == (D("10"), D("1"), D("12.50"), D("50"))
    assert _rates(pricing.booked) == (D("10.50"), D("1.05"), D("13.125"), D("52.50"))
    assert _rates(pricing.fallback) == (D("21"), D("2.10"), D("26.25"), D("78.75"))
    assert pricing.margin == D("1.05") and pricing.short_through_input_tokens == 272_000
    assert (pricing.source_relative, pricing.source_sha256) == (controls.ASTRA_RATES_RELATIVE, ASTRA_RATES_SHA256)
    assert pricing.retrieved == "2026-12-16"
    assert controls.load_booking_rates(ASTRA) == pricing
    assert controls.booking_source_sha256(ASTRA) == ASTRA_RATES_SHA256

    record = json.loads(raw)
    assert record["short"]["meters"] == dict(controls.ASTRA_SHORT_METERS) == {
        "input": "6-astra ShortCo Inp Std Gl 1M Tokens",
        "cached_input": "6-astra ShortCo Cd Inp Std Gl 1M Tokens",
        "cache_write": "6-astra ShortCo Cd Wr Std Gl 1M Tokens",
        "output": "6-astra ShortCo Opt Std Gl 1M Tokens",
    }
    assert record["long"]["meters"] == dict(controls.ASTRA_LONG_METERS) == {
        "input": "6-astra LongCo Inp Std Gl 1M Tokens",
        "cached_input": "6-astra LongCo Cd Inp Std Gl 1M Tokens",
        "cache_write": "6-astra LongCo Cd Wr Std Gl 1M Tokens",
        "output": "6-astra LongCo Opt Std Gl 1M Tokens",
    }
    # The 12-hour cache-write meters are named and not booked.
    assert [row["meter"] for row in record["not_booked"]] == [
        "6astra ShCo Cd Wr 12hr Gl 1M Tokens", "6astra LoCo Cd Wr 12hr Gl 1M Tokens"]

    # A grade's checkout verifies it: under a GRADING_INPUT_PATHS entry in both jobs.
    for job, step in (("grade-dry-run", "Verify read-only checkout and input files"),
                      ("grade", "Verify checked out main and input files")):
        entries = _input_paths(job, step)
        assert any(controls.ASTRA_RATES_RELATIVE == entry or controls.ASTRA_RATES_RELATIVE.startswith(entry + "/")
                   for entry in entries), job

    # The #795 table is untouched and prices no Astra provider.
    table = (REPO_ROOT / "batch-runner/experiments/execution_envelope/model_price_table.json").read_bytes()
    assert hashlib.sha256(table).hexdigest() == controls.PRICE_TABLE_SHA256 == (
        "b01b384c532b1457804e3a77713d2b079b06b363a5ff3b8b939fe65a4cb30b4e")
    assert "azure:gpt-6-astra" not in json.loads(table)["providers"]


def _refused(path: Path | None = None) -> str:
    with pytest.raises(controls.SolBatchControlsRefused) as refused:
        controls.load_astra_list_pricing(path)
    return str(refused.value)


def test_an_astra_rates_record_that_is_not_the_held_file_refuses(tmp_path):
    raw = controls.ASTRA_RATES_PATH.read_bytes()
    appended = tmp_path / "appended.json"
    appended.write_bytes(raw + b" ")
    linked = tmp_path / "linked.json"
    linked.symlink_to(controls.ASTRA_RATES_PATH)
    copy = tmp_path / "copy.json"
    copy.write_bytes(raw)
    assert controls.load_astra_list_pricing(copy).booked == _astra().booked
    os.link(copy, tmp_path / "second-name.json")
    for path in (appended, linked, copy, tmp_path / "missing.json"):
        assert _refused(path) == "sol_batch_astra_rates_unverified", path.name


def _repinned(tmp_path: Path, monkeypatch, change=None) -> Path:
    record = json.loads(controls.ASTRA_RATES_PATH.read_text(encoding="utf-8"))
    if change is not None:
        change(record)
    path = tmp_path / "astra.json"
    data = (json.dumps(record, indent=2) + "\n").encode("utf-8")
    path.write_bytes(data)
    monkeypatch.setattr(controls, "ASTRA_RATES_SHA256", hashlib.sha256(data).hexdigest())
    return path


def _set(*keys, value):
    def change(record):
        node = record
        for key in keys[:-1]:
            node = node[key]
        node[keys[-1]] = value
    change.__name__ = "_".join(str(key) for key in keys) + f"={value!r}"
    return change


@pytest.mark.parametrize("change", [
    _set("short", "booked_usd_per_million", "output", value="52.51"),
    _set("long", "booked_usd_per_million", "input", value="20.00"),
    # A margin below 1, with booked kept equal to list x margin.
    lambda record: (record.__setitem__("safety_margin", "0.99"), [
        record[tier]["booked_usd_per_million"].__setitem__(
            kind, str(Decimal(record[tier]["list_usd_per_million"][kind]) * Decimal("0.99")))
        for tier in ("short", "long") for kind in record[tier]["booked_usd_per_million"]]),
    # A long rate below its short one, coherent otherwise.
    lambda record: (record["long"]["list_usd_per_million"].__setitem__("output", "49.00"),
                    record["long"]["booked_usd_per_million"].__setitem__("output", "51.45")),
    _set("short", "meters", "output", value="6-astra LongCo Opt Std Gl 1M Tokens"),
    _set("long", "meters", "input", value="6-astra LongCo Inp DZ 1M Tokens"),
    _set("source", "region", value="westus"),
    _set("source", "sku", value="Data Zone Standard"),
    _set("source", "retrieved_utc", value=""),
    _set("short_tier_through_request_input_tokens", value=0),
    _set("short_tier_through_request_input_tokens", value=1_050_000),
    _set("short_tier_through_request_input_tokens", value=True),
    _set("short_tier_through_request_input_tokens", value=272_000.0),
    _set("uncached_input_rule", "short", value="input_plus_cache_write"),
    _set("uncached_input_rule", "long", value="once_at_higher_of_input_and_cache_write"),
    _set("schema", value="astra-list-rates-v2"),
    _set("basis", value="tenant_observed_20261126"),
    _set("model", value="gpt-6.2-astra"),
    _set("short", "list_usd_per_million", "input", value="-1"),
])
def test_a_repinned_astra_record_must_still_be_coherent(tmp_path, monkeypatch, change):
    # The unchanged record re-pinned loads; each change on its own refuses.
    assert controls.load_astra_list_pricing(_repinned(tmp_path, monkeypatch)).booked == _astra().booked
    assert _refused(_repinned(tmp_path, monkeypatch, change)) == "sol_batch_astra_rates_unverified"


def test_astra_figures_and_the_sol_bases_never_read_the_file(monkeypatch):
    pricing = _astra()
    profile = controls.ASTRA_PROFILE
    solve = profile.solve_bases[ASTRA]
    assert controls.refused_request_usd(pricing) == D("7.56") == solve.refused_request_usd
    assert controls.in_flight_bound_usd(None, rates=pricing, window=1_050_000) == D("59.6925") == (
        solve.in_flight_max_usd)
    assert controls.in_flight_bound_usd(None, rates=pricing, window=872_000) == D("51.282")
    # The reserve of 60 covers the 1,050,000 window PR-B uses (59.6925).
    assert solve.attempt_reserve_usd == D("60") >= D("59.6925")
    sizes = SimpleNamespace(sub_agent_items=2, sub_agent_threads=2)
    assert controls.sub_agent_bound_usd(sizes, rates=pricing, reserve=solve.attempt_reserve_usd) == D("120")
    assert controls.reservation_usd_per_million(pricing, 100_000) == (D("13.125"), D("52.50"))
    assert controls.reservation_usd_per_million(pricing, 300_000) == (D("47.25"), D("78.75"))
    # Long tier: 50K uncached x (21 + 26.25) + 250K cached x 2.10 + 10K out x 78.75, per 1M.
    assert controls.booked_tier(pricing, 300_000) == "fallback"
    assert controls.booked_price_usd(input_tokens=300_000, cached_input_tokens=250_000, output_tokens=10_000,
                                     request_input_tokens=300_000, rates=pricing) == D("3.675")

    # Sol's bases book without the Astra file.
    monkeypatch.setattr(controls, "ASTRA_RATES_PATH", Path("/nonexistent/astra_list_rates_20261216.json"))
    for basis in (controls.BASIS_LIST_LONG, controls.BASIS_TENANT_20261126):
        controls.load_booking_rates(basis)
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_astra_rates_unverified$"):
        controls.load_booking_rates(ASTRA)

    # Prices only: no GUID and nothing that names spend, a subscription or a tenant.
    text = (REPO_ROOT / controls.ASTRA_RATES_RELATIVE).read_text(encoding="utf-8")
    assert not re.search(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", text)
    keys: set[str] = set()

    def walk(node):
        if isinstance(node, dict):
            keys.update(node)
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(json.loads(text))
    assert not keys & {"cost_usd", "meterId", "meter_id", "skuId", "productId", "subscription", "tenant",
                       "subscription_id", "tenant_id", "quantity_million_tokens"}
    assert not any("subscription" in key.lower() or "tenant" in key.lower() for key in keys)
    assert "subscriptions/" not in text and ".azure.com" not in text and "https://" not in text
