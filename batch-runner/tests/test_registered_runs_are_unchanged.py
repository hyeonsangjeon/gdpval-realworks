"""Every run registered before gpt-6.2-astra sends, books and publishes what it did at 9e4380b4.

sol_batch_controls learned a third model on 2026-12-23, while gpt-6-astra's last solves and every grade still read the
same file. So three things are held here, offline and model-free:

* each run, installed as step 2 installs it and taken through one scripted leg, gives the Codex overrides, the
  published record, the prompts and the job-log lines that 9e4380b4 gave. Left out are what belongs to one leg
  (LEG_KEYS) and the sha256 of the code files, which any edit of them moves (CODE). The fixture holds the rest as
  sha256, written by ``_facts`` and ``_prices`` at that commit; to see what moved, run them there and here and
  compare. It also holds each run's approval and money as registered then, so this tests the code and not later
  edits of the registry;
* so does every price function, on each basis those runs book on;
* the eight controls records of exp047 to exp051 under docs/run_records are what today's code writes for those runs,
  and every attempt in them books the same USD again.

Every committed grading journal is replayed by test_sol_batch_tenant_basis.py, section 16.
"""

from __future__ import annotations

import copy
import hashlib
import itertools
import json
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

import sol_batch_controls as controls
from core.codex_cost import CodexTokenTotals, settle_codex_turn
from core.codex_runner import CodexAgentRunner, TurnObservation

from .test_astra_panel_registration import BATCH_RUNNER, EXPERIMENTS, _yaml
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    RECORD_NAME, _executor, _install_kwargs, _last, _patch_run, _prepared, _record, _settings, fixed_auth, ledgers,
    offline, unit_runner,
)
from .test_sol_batch_tenant_basis import _FakeHandle, _sub_agent_item, _updates

GOLDEN = Path(__file__).resolve().parent / "fixtures/sol_batch_runs_9e4380b4.json"
GOLDEN_SHA256 = "17d943bdd1a0bd773452eb3480d6eae0fae3bf1046a8b76e589853821b6d08ff"
RUNS = ("exp036_sol_fixed5", "exp037_sol_first25", "exp038_sol_rest195", "exp039_sol_next98", "exp040_sol_last97",
        "exp041_sol_retry10", "exp047_astra_fixed5", "exp048_astra_head20", "exp049_sol_ctl20", "exp050_astra_ext25",
        "exp051_sol_ctl25", "exp052_astra_rest88", "exp053_astra_rest87", "exp054_astra_audio4", "exp055_sol_audio4",
        "exp057_astra_notes3", "exp058_sol_notes3")
BASES = ("list_long_context", "tenant_observed_20261126", "astra_list_20261216")
#: The readouts that published controls records before 2026-12-23. A later readout has a folder of its own.
READOUTS = ("astra_p1_readout_20261218", "astra_p2_readout_20261219", "astra_p2b_readout_20261220")
PUBLISHED = sorted(path for readout in READOUTS
                   for path in (BATCH_RUNNER / "docs/run_records" / readout / "controls_records").glob("*.json"))
MONEY = ("ceiling_usd", "grading_reserve_usd", "attempt_reserve_usd", "narrative_allowance_usd",
         "prior_lineage_spend_usd")
#: What differs between two legs of one run, and the two code files whose sha256 moves with any edit of them.
LEG_KEYS = ("run_id", "github", "relay_lineage_id", "restored_progress", "codex")
LEG_USD_KEYS = ("prior_legs_spend_usd", "prior_leg_tasks")
CODE = ("batch-runner/sol_batch_controls.py", "batch-runner/step2_run_inference.py")
#: One leg, one attempt per entry: the request sizes its stream reports, and how it ends.
TURNS: tuple[dict[str, Any], ...] = (
    dict(sizes=[50_000, 120_000, 180_000]),
    dict(sizes=[50_000, 230_000]),  # above the tenant bound, below the Astra one
    dict(sizes=[90_000, 300_000]),  # long on every basis
    dict(sizes=[50_000, 20_000]),  # shrank, so the size is unknown
    dict(sizes=[60_000, 90_000], category="transport_error"),  # left a request in flight
    dict(sizes=[], category="rate_limited"),  # refused before any item
    dict(sizes=[70_000], child="thread-a"),  # started a sub-agent
    dict(sizes=[], category="timeout"),  # no usage: books the whole reserve
)


def _digest(value: Any) -> str:
    text = json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _golden() -> dict:
    data = GOLDEN.read_bytes()
    assert hashlib.sha256(data).hexdigest() == GOLDEN_SHA256
    return json.loads(data)


def _entry(name: str) -> dict[str, str | None]:
    """A run's approval and money as its registry entry names them."""
    run = controls.RUNS[name]
    return {"approval": run.approval} | {key: None if getattr(run, key) is None else str(getattr(run, key))
                                         for key in MONEY}


def _register(monkeypatch, name: str, entry: dict[str, str | None]) -> None:
    """The run with that approval and money, in a test-local registry."""
    _patch_run(monkeypatch, name, approval=entry["approval"],
               **{key: None if entry[key] is None else Decimal(entry[key]) for key in MONEY})


def _script(monkeypatch) -> list[str]:
    """Each attempt takes the next turn, with core's own reservation and settlement; the prompts it was handed."""
    turns, prompts = iter(TURNS), []

    def await_turn(self, turn_handle, **kwargs):
        for _event in turn_handle.stream():
            pass
        return TurnObservation(result=None, usage=turn_handle.usage, items_seen=3)

    def run(self, task_prompt, task_id=None, **kwargs):
        turn = next(turns)
        sizes, category = turn["sizes"], turn.get("category")
        prompts.append(task_prompt)
        call_id = self._reserve_call(task_id)
        if sizes:
            totals = CodexTokenTotals(
                input_tokens=sum(sizes), cached_input_tokens=sum(sizes) // 2, cache_write_input_tokens=30_000,
                output_tokens=4_000, reasoning_output_tokens=1_000)
            events = _updates(sizes)
            if "child" in turn:
                events.append(_sub_agent_item("subAgentActivity", "act-1", agent_thread_id=turn["child"]))
            handle = _FakeHandle(events)
            handle.usage = SimpleNamespace(model_context_window=1_000_000, last=_last(sizes[-1], 40_000, 2_000),
                                           total=totals)
            self._await_turn(handle)
            settle_codex_turn(self.cost_ledger, call_id, totals=totals, resolved_model=self.provider.model)
        return {"success": category is None, "text": "", "files": [], "error_category": category,
                "codex_diagnostics": {"items_seen": 3 if sizes else 0}}

    monkeypatch.setattr(CodexAgentRunner, "_await_turn", await_turn)
    monkeypatch.setattr(CodexAgentRunner, "run", run)
    return prompts


def _run_header(header: dict) -> dict:
    """A published header without what belongs to one leg or to the code's own bytes."""
    header = copy.deepcopy(header)
    for key in LEG_KEYS:
        header.pop(key)
    for key in LEG_USD_KEYS:
        header["usd"].pop(key)
    for key in CODE:
        header["sources"].pop(key)
    return header


def _installed(name: str, workspace: Path, ledgers):
    """The run on step 2's executor, through install(): ``(executor, its task ids)``."""
    document = _yaml(EXPERIMENTS / f"{name}.yaml")
    workspace.mkdir()
    _prepared(workspace, condition_a={key: value for key, value in document["condition_a"].items()
                                      if key == "preprocessors"})
    ledger = ledgers(name)
    tasks = document["data"]["filter"]["task_ids"]
    executor, settings = _executor(ledger, _settings(model=document["execution"]["codex"]["model"]))
    controls.install(executor, **_install_kwargs(settings, ledger, workspace, experiment_id=name, task_ids=tasks))
    return executor, tasks


def _facts(name: str, entry: dict, tmp_path: Path, monkeypatch, capsys, ledgers) -> dict[str, str]:
    """What the run sends, books, publishes and prints over one scripted leg, as sha256; or its refusal."""
    _register(monkeypatch, name, entry)
    prompts = _script(monkeypatch)
    workspace = tmp_path / name
    capsys.readouterr()
    try:
        executor, tasks = _installed(name, workspace, ledgers)
    except controls.SolBatchControlsRefused as refused:
        return {"refused": str(refused)}
    overrides = [item.replace(str(controls.ROOT), "{ROOT}") for item in executor.runner.provider.config_overrides()]
    budgets = [executor.runner.run(f"task {index}", model=executor.runner.provider.model,
                                   task_id=tasks[index % len(tasks)])["budget_metrics"]
               for index in range(len(TURNS))]
    executor.runner.close()
    record = _record(workspace / RECORD_NAME)
    for attempt in record["attempts"]:
        attempt.pop("at_utc")
        # Counts of item kinds, new on 2026-12-25 (test_solver_command_record.py). They book and send nothing.
        attempt.pop("codex_items", None)
    record["summary"].pop("closed_at_utc")
    log = capsys.readouterr().out.replace(str(workspace), "{WORKSPACE}")
    return {"overrides": _digest(overrides), "header": _digest(_run_header(record["header"])),
            "leg": _digest([record["attempts"], record["summary"], budgets, prompts]), "log": _digest(log)}


def _prices(basis: str) -> str:
    """Every price function on one basis, over token counts around both tier bounds, as one sha256."""
    rates = controls.load_booking_rates(basis)
    counts = (0, 1, 64_000, 187_594, 187_595, 272_000, 272_001, 900_000)
    rows: list[Any] = [str(controls.refused_request_usd(rates)), controls.booking_source_sha256(basis)]
    for inputs, share, outputs, written in itertools.product(counts, (0, 2, 3), (0, 7, 128_000), (None, 0, 950_000)):
        tokens = dict(input_tokens=inputs, cached_input_tokens=inputs * share // 3, output_tokens=outputs,
                      reasoning_tokens=outputs // 2)
        rows.append([str(controls.floor_price_usd(**tokens, rates=rates))] + [
            str(controls.booked_price_usd(**tokens, reported_cache_write_tokens=written, request_input_tokens=size,
                                          rates=rates)) for size in (None, *counts)])
    for size in counts:
        rows.append([controls.booked_tier(rates, size), [str(rate) for rate in
                                                         controls.reservation_usd_per_million(rates, size)],
                     *(str(controls.in_flight_bound_usd(last, rates=rates, window=window))
                       for last in (None, _last(size, size // 2, 5_000)) for window in (872_000, 1_050_000))])
    return _digest(rows)


@pytest.mark.parametrize("name", RUNS)
def test_a_registered_run_sends_books_and_publishes_what_it_did(
        tmp_path, monkeypatch, capsys, unit_runner, ledgers, name):
    golden = _golden()["runs"][name]
    assert _facts(name, golden["entry"], tmp_path, monkeypatch, capsys, ledgers) == golden["facts"]


@pytest.mark.parametrize("basis", BASES)
def test_every_price_on_an_earlier_basis_is_what_it_was(basis):
    assert _prices(basis) == _golden()["bases"][basis]


def test_the_fixture_covers_every_earlier_run_and_its_leg_reaches_every_kind_of_booking(
        tmp_path, monkeypatch, unit_runner, ledgers):
    golden = _golden()
    assert set(golden["runs"]) == set(RUNS) <= set(controls.RUNS) and set(golden["bases"]) == set(BASES)
    assert {controls.RUNS[name].booking_basis for name in RUNS} == set(BASES)
    refused = {name: run["facts"].get("refused") for name, run in golden["runs"].items()}
    assert {name: code for name, code in refused.items() if code} == {
        "exp038_sol_rest195": "sol_batch_run_not_approved", "exp055_sol_audio4": "sol_batch_preprocessors_refused"}
    # The script is not idle: on a wide ceiling every turn starts and each books in its own way.
    _register(monkeypatch, "exp052_astra_rest88", golden["runs"]["exp052_astra_rest88"]["entry"])
    _script(monkeypatch)
    executor, tasks = _installed("exp052_astra_rest88", tmp_path / "wide", ledgers)
    for index in range(len(TURNS)):
        executor.runner.run("x", model=controls.ASTRA_MODEL, task_id=tasks[index])
    attempts = _record(tmp_path / "wide" / RECORD_NAME)["attempts"]
    assert [(row["basis"], row["tier"]) for row in attempts] == [
        ("settled", "short"), ("settled", "short"), ("settled", "fallback"), ("settled", "fallback"),
        ("settled_partial", "short"), ("rate_limited_first_request", None),
        ("settled_with_sub_agents", "fallback"), ("usage_unreported", None)]


@pytest.mark.parametrize("path", PUBLISHED, ids=lambda path: path.name.split(".sol_batch")[0])
def test_a_published_record_is_what_todays_code_writes_and_books(
        tmp_path, monkeypatch, unit_runner, ledgers, path):
    published = json.loads(path.read_text(encoding="utf-8"))
    name = published["header"]["experiment_id"]
    _register(monkeypatch, name, _golden()["runs"][name]["entry"])
    _installed(name, tmp_path / name, ledgers)
    today = _record(tmp_path / name / RECORD_NAME)["header"]
    assert json.dumps(_run_header(today), sort_keys=True) == json.dumps(_run_header(published["header"]),
                                                                        sort_keys=True)
    rates = controls.load_booking_rates(controls.RUNS[name].booking_basis)
    spend = Decimal(published["header"]["usd"]["prior_legs_spend_usd"])
    for attempt in published["attempts"]:
        booked = controls.booked_price_usd(
            **{key: attempt[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens",
                                             "reasoning_tokens", "reported_cache_write_tokens")},
            request_input_tokens=attempt["tier_request_input_tokens"], rates=rates)
        # A turn that did not finish also booked the request it may have left in flight.
        in_flight = Decimal(attempt["in_flight_usd"] or 0)
        assert (attempt["basis"], attempt["sub_agent_usd"]) == (
            "settled_partial" if in_flight else "settled", None)
        assert controls.fmt(booked + in_flight) == attempt["booked_usd"]
        assert controls.booked_tier(rates, attempt["tier_request_input_tokens"]) == attempt["tier"]
        spend += booked + in_flight
        assert controls.fmt(spend) == attempt["spend_after_usd"]


def test_the_published_records_are_the_eight_of_exp047_to_exp051():
    names = [path.name.split(".")[0] for path in PUBLISHED]
    assert sorted(names) == ["exp047_astra_fixed5", *["exp048_astra_head20"] * 2, "exp049_sol_ctl20",
                             *["exp050_astra_ext25"] * 2, *["exp051_sol_ctl25"] * 2]
    assert sum(len(json.loads(path.read_text(encoding="utf-8"))["attempts"]) for path in PUBLISHED) == 95
