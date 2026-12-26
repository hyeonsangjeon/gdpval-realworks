"""The six marked tasks once more on gpt-5.6-sol, with the answer key closed: exp063_sol_marked6, registered 2026-12-27.

Seven published answers of gpt-5.6-sol, to six tasks, hold content of the answer key
(docs/run_records/answer_key_on_runner_20261225.md). docs/astra-preregistration-amendment-17.md registers one more
solve of these tasks behind the lock and fixes how it is read. This file holds:

* the owner's answer: no file may be published while it is missing;
* the tasks: the ones that amendment 16 marks and no other, in the base corpus order, with both digests, the 360
  checklist items, the marked scores and what two of them rest on;
* the sol_batch_controls.RUNS entry and its sol_batch_grading twin at USD 140, as exp051's apart from the identity, the
  tasks and the money, and every amount of section 8 from the committed bookings, tokens and grades;
* the experiment file and the grading config as exp051's with their own tasks and identity;
* install() and the grade preflight: refused without the approval, without the lock's proof, and for another list;
* what the text states: what was known before, the set-ups, the rules of the readings, the published figures, how far
  this model's scores move, and that no file open to the model says which tasks are marked.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import json
import os
import re
import socket
import statistics
import subprocess
from datetime import datetime
from decimal import ROUND_CEILING, ROUND_HALF_UP, Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import solver_key_lock as lock
import step8_grade as step8
from core.cost_receipts import STATE_RESERVED
from core.experiment_config import ExperimentConfig

from .test_astra_220_registration import _base_order, _catalog
from .test_astra_panel_registration import (
    BATCH_RUNNER, EXPERIMENTS, GRADES, GRADING_CONFIGS, INFERENCE_SHA, REPO_ROOT, _composite, _install, _never,
    _newline_sha, _preflight_argv, _task_ids, _withdrawn, _yaml,
)
from .test_astra_p2b_registration import _p2_journal, _p2_judged_items, _prose, _twin
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _made, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

#: The owner's date, words and hour, as every file that carries the approval has them. Single quotes, as in the
#: registries: the words go in with double ones.
ANSWER = '2026-12-27 ("보내", 02:10 KST, 2026-12-26 17:10 UTC)'
#: What stands in the files until the owner has answered. In two parts, so that this line is not one of the places.
PENDING = "OWNER_ANSWER" + "_PENDING"

EXP036, EXP037, EXP041 = "exp036_sol_fixed5", "exp037_sol_first25", "exp041_sol_retry10"
EXP039, EXP040 = "exp039_sol_next98", "exp040_sol_last97"
EXP049, EXP051 = "exp049_sol_ctl20", "exp051_sol_ctl25"
EXP063, CONFIG = "exp063_sol_marked6", "exp063_v2_sol_max"
DOC16 = REPO_ROOT / "docs/astra-preregistration-amendment-16.md"
DOC17 = REPO_ROOT / "docs/astra-preregistration-amendment-17.md"
RECORDS = BATCH_RUNNER / "docs/run_records"
RECORD = RECORDS / "answer_key_on_runner_20261225.md"
SOL220 = RECORDS / "sol220_readout_20261128"
P2B = RECORDS / "astra_p2b_readout_20261220"
ASTRA220 = RECORDS / "astra220_readout_20261224.md"
ORDERED_SHA256 = "18b2c4b62edeec0db0179ec5797626f25e0633ff0d69ec666963ee7a9e8347f6"
NEWLINE_SHA256 = "f2f73e026c17c48602c9c1456672cbc843056a542771a95f2fc29c0e16b9dbb7"
ITEMS = 360
#: The runs that hold the marked answers, by the first eight characters of the task, in the run's order.
MARKED = {"a74ead3b": (EXP051,), "6dcae3f5": (EXP051,), "0353ee0c": (EXP037,), "02aa1805": (EXP036, EXP037),
          "f2986c1f": (EXP041,), "1d4672c8": (EXP037,)}
#: exp036's first grade, made before a fault of our file picker was repaired; the record of 9 November replaced it.
REPLACED = "src_814d56797e9fc3dc"
CEILING, GRADING, ATTEMPT, BUDGET, ADMIT = (Decimal(value) for value in ("140", "30", "30", "110", "80"))
CENT = Decimal("0.01")


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in registration tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _text(path: Path = DOC17) -> str:
    return path.read_text(encoding="utf-8")


def _flat(path: Path = DOC17) -> str:
    return " ".join(_text(path).split())


def _json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _table(text: str, header: str) -> list[list[str]]:
    lines = text.splitlines()
    (start,) = [number for number, line in enumerate(lines) if line.startswith(header)]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


def _any_row(experiment_id: str, task: str) -> dict:
    """The row of a task, by the first eight characters of its id, in the run's published grade."""
    (path,) = [path for path in GRADES.glob(f"{experiment_id}__judge_gpt-5_6-sol__*__v2.2.json")
               if REPLACED not in path.name]
    (row,) = [row for row in _json(path)["tasks"] if row["task_id"].startswith(task)]
    return row


def _row(experiment_id: str, task: str) -> dict:
    """The same, for a task with a score."""
    row = _any_row(experiment_id, task)
    assert row["error"] is None, (experiment_id, task)
    return row


# -- the owner's answer -------------------------------------------------------------------


def _files() -> list[Path]:
    """Every file of the checkout but git's own, installed packages and compiled copies."""
    found = []
    for folder, below, names in os.walk(REPO_ROOT):
        below[:] = [name for name in below if name not in {".git", "node_modules", "__pycache__", ".pytest_cache"}]
        found += [Path(folder, name) for name in names]
    return [path for path in found if path.is_file() and not path.is_symlink()]


def test_no_file_is_published_before_the_owner_has_answered():
    """The one test that fails until the owner's date, words and hour stand where the placeholder is."""
    waiting = sorted(path.relative_to(REPO_ROOT).as_posix() for path in _files()
                     if PENDING.encode("ascii") in path.read_bytes())
    assert waiting == [], f"the owner's answer is missing from {len(waiting)} files"
    # A date, the words in quotes, and the hour.
    assert re.search(r"\b202[67]-\d\d-\d\d\b", ANSWER) and re.search(r'"[^"]+"', ANSWER)
    assert re.search(r"\b\d\d:\d\d UTC\b", ANSWER)


def test_every_place_carries_the_same_answer():
    run, twin = controls.RUNS[EXP063], grading.EXP063_SOL_MARKED6
    assert run.approval == (f"owner {ANSWER}: the six tasks of amendment 17 once more on gpt-5.6-sol,"
                            f" USD {CEILING} = {BUDGET} solve + {GRADING} grading")
    assert twin.approved == (f"owner {ANSWER}: solve the six tasks of amendment 17 once more on gpt-5.6-sol and grade"
                             f" them; USD {CEILING} for the solve and its grade together")
    ask = f"at USD {CEILING} for the solve and its grade together. The answer: {ANSWER}."
    assert ask in _flat() and "The run is not sent without it." in _flat()
    header = _prose(_text(EXPERIMENTS / f"{EXP063}.yaml").split("\nexperiment:")[0])
    assert f"asked for USD {CEILING} for the solve and its grade together. The answer: {ANSWER}." in header


# -- the six tasks ------------------------------------------------------------------------


def test_the_tasks_are_the_marked_ones_and_no_other_in_the_base_corpus_order():
    marked = {row[0].strip("`"): None for row in _table(_text(DOC16), "| Task | Run | Score |")}
    tasks = _task_ids(EXP063)
    assert tasks == [task for task in _base_order() if task in marked] and len(tasks) == len(marked) == 6
    assert [task[:8] for task in tasks] == list(MARKED)
    assert controls.RUNS[EXP063].task_count == 6
    assert controls.ordered_task_ids_sha256(tasks) == ORDERED_SHA256 == controls.RUNS[EXP063].ordered_task_ids_sha256
    assert _newline_sha(tasks) == NEWLINE_SHA256
    text = _text()
    assert f"`{ORDERED_SHA256}`" in text and f"`{NEWLINE_SHA256}`" in text
    assert sum(_catalog()[task]["rubric_item_count"] for task in tasks) == ITEMS
    assert f"Their checklists have {ITEMS} items together." in text
    # The two that come close, with the reason why each is left out.
    assert "- 2696757c (exp039) is not marked." in text and "- 0818571f was never searched." in text
    assert not {"2696757c", "0818571f"} & set(MARKED)


def test_the_marked_scores_are_the_published_ones():
    rows = _table(_text(), "| # | Task | What it is about |")
    assert [row[0] for row in rows] == [str(number) for number in range(1, 7)]
    assert [row[1].strip("`") for row in rows] == _task_ids(EXP063)
    published = {}
    for _number, task, _about, runs, scores in rows:
        task = task.strip("`")[:8]
        assert runs == ", ".join(run[:6] for run in MARKED[task])
        assert scores == ", ".join(f"{_row(run, task)['pct']:.2f}" for run in MARKED[task])
        published |= {(task, run): _row(run, task)["pct"] for run in MARKED[task]}
    # Amendment 16 names the same seven answers with the same scores.
    assert {(row[0].strip("`")[:8], row[1], row[2]) for row in _table(_text(DOC16), "| Task | Run | Score |")} == {
        (task, run[:6], f"{score:.2f}") for (task, run), score in published.items()}
    assert (len(published), sum(score > 92 for score in published.values())) == (7, 6)
    assert "six of the seven marked answers scored above 92" in _flat()


def test_two_marked_scores_rest_on_a_part_only():
    flat, rows = _flat(), {(task, run): _row(run, task) for task, runs in MARKED.items() for run in runs}
    # Points without a verdict: one of the seven.
    (part,) = [key for key, row in rows.items() if row["score_excluded_max"]]
    wells = rows[part]
    assert part == ("02aa1805", EXP037) and (wells["pct"], wells["pct_full_denominator"]) == (98.54, 90.52)
    assert (wells["total_max"], wells["total_max"] + wells["score_excluded_max"], wells["score_excluded_items"]) == (
        79, 86, 3)
    assert ("**The 98.54 of 02aa1805 (exp037)** stands on 79 of 86 points, because three items got no verdict. With "
            "these items as 0 it is 90.52.") in flat
    # A file that the judge did not get: one more.
    (back,) = [key for key, row in rows.items() if row["selected_deliverables"]["support_artifacts"]]
    chosen = rows[back]["selected_deliverables"]
    assert back == ("1d4672c8", EXP037) and rows[back]["pct"] == 73.90
    assert [Path(path).suffix for target in chosen["primary_targets"] for path in target["paths"]] == [".pdf"]
    assert [Path(path).suffix for path in chosen["support_artifacts"]] == [".xlsx"]
    assert "was given on the PDF alone. Our grader had kept the workbook from the judge." in flat


def test_what_was_known_about_these_tasks_before_the_run():
    flat = _flat()
    assert (_row(EXP040, "a74ead3b")["pct"], _row(EXP039, "6dcae3f5")["pct"]) == (63.04, 90.36)
    assert "63.04 for a74ead3b (exp040) and 90.36 for 6dcae3f5 (exp039)" in flat
    # Neither is marked: amendment 16 names exp051's answers to these two tasks only.
    assert not {("a74ead3b", "exp040"), ("6dcae3f5", "exp039")} & {
        (row[0].strip("`")[:8], row[1]) for row in _table(_text(DOC16), "| Task | Run | Score |")}
    copilot = [_any_row(run, "02aa1805") for run in ("exp043_ghcp_fixed5", "exp044_ghcp_net5", "exp045_ghcp_off5")]
    assert [row["error"] for row in copilot] == ["no_deliverables"] * 3
    assert _row("exp046_ghcp_net5b", "02aa1805")["pct"] == 98.66
    assert "In three runs (exp043, exp044 and exp045) it handed in no file." in flat
    assert "In the fourth (exp046) it reached the web and scored 98.66." in flat
    assert "**So 02aa1805 may well end without a file.**" in flat


# -- the registry entries -----------------------------------------------------------------


def test_the_run_is_exp051s_entry_with_its_own_tasks_and_money():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    run, twin = controls.RUNS[EXP063], grading.EXP063_SOL_MARKED6
    assert run == dataclasses.replace(
        controls.RUNS[EXP051], experiment_id=EXP063, grading_config_name=CONFIG, task_count=6,
        ordered_task_ids_sha256=ORDERED_SHA256, approval=run.approval, ceiling_usd=CEILING, grading_reserve_usd=GRADING)
    assert (run.attempt_reserve_usd, run.solve_budget_usd, run.admit_while_at_most_usd) == (ATTEMPT, BUDGET, ADMIT)
    assert (run.model, run.catalog, run.booking_basis) == (
        "gpt-5.6-sol", controls.CATALOG_SOL_SINGLE_SLUG, controls.BASIS_TENANT_20261126)
    assert (run.prior_lineage_spend_usd, dict(run.lost_booking_usd)) == (Decimal(0), {})
    # Counted from the front, so a run registered later does not move it.
    assert _twin(EXP063) is twin is grading.APPROVALS[26]
    assert twin == dataclasses.replace(
        _twin(EXP051), experiment_id=EXP063, config_name=CONFIG, ceiling_usd=CEILING, approved=twin.approved)
    assert twin.judge_model == grading.SOL_JUDGE == run.model
    # A second grade would be let in too, at any ordinal, so section 10 says that "once" is kept by hand.
    for ordinal in (1, 2, 3):
        grading.check_run_ordinal(twin, ordinal)
    assert "The approval also admits a second grade, at any run ordinal. So \"once\" is kept by hand for both." in _flat()
    assert [approval for approval in grading.APPROVALS if approval.experiment_id == EXP063] == [twin]


def _solved_before() -> tuple[dict[str, Decimal], dict[str, Decimal]]:
    """What the six tasks booked when gpt-5.6-sol solved them last: on this run's basis, and on exp037's."""
    here = {}
    for path in sorted((P2B / "controls_records").glob(f"{EXP051}.*.json")):
        for attempt in _json(path)["attempts"]:
            if MARKED.get(attempt["task_id"][:8]) == (EXP051,):
                assert (attempt["basis"], attempt["tier"], attempt["success"]) == ("settled", "short", True)
                here[attempt["task_id"][:8]] = Decimal(attempt["booked_usd"])
    retry = {row["task_id"][:8]: row for row in _report(EXP041)}["f2986c1f"]
    here["f2986c1f"] = Decimal(str(retry["observability"]["budget_metrics"]["conservative_cost_usd"]))
    listed = {row["task_id"][:8]: Decimal(str(row["observability"]["budget_metrics"]["conservative_cost_usd"]))
              for row in _report(EXP037) if row["task_id"][:8] in MARKED}
    assert controls.RUNS[EXP041].booking_basis == controls.RUNS[EXP051].booking_basis == (
        controls.RUNS[EXP063].booking_basis)
    assert controls.RUNS[EXP037].booking_basis == controls.BASIS_LIST_LONG
    return here, listed


def _report(experiment_id: str) -> list[dict]:
    return _json(SOL220 / f"self_reports/{experiment_id}.self_report.json")["task_results"]


def _both_books() -> tuple[Decimal, Decimal, int]:
    """The exp037 tasks whose tokens its report holds: what they booked at list prices, what they book here, how many."""
    listed = here = Decimal(0)
    count = 0
    lists, tenant = (controls.load_booking_rates(basis) for basis in (
        controls.BASIS_LIST_LONG, controls.BASIS_TENANT_20261126))
    for row in _report(EXP037):
        usage = row["problem_solving_cost"]["usage"]
        if not usage:
            continue
        assert row["task_id"][:8] not in MARKED and row["problem_solving_cost"]["model_calls"] == 1
        tokens = {key: usage[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens",
                                              "reasoning_tokens")}
        booked = Decimal(str(row["observability"]["budget_metrics"]["conservative_cost_usd"]))
        assert controls.booked_price_usd(**tokens, rates=lists) == booked
        listed, here, count = listed + booked, here + controls.floor_price_usd(**tokens, rates=tenant), count + 1
    return listed, here, count


def test_the_solve_estimate_is_the_same_tasks_earlier_bookings():
    here, listed = _solved_before()
    assert here == {"a74ead3b": Decimal("5.46593523"), "6dcae3f5": Decimal("4.64807616"),
                    "f2986c1f": Decimal("3.46603719")}
    assert listed == {"0353ee0c": Decimal("10.3719745"), "02aa1805": Decimal("23.7099525"),
                      "1d4672c8": Decimal("37.118473")}
    book_listed, book_here, count = _both_books()
    assert (count, book_listed.quantize(CENT), book_here.quantize(CENT)) == (10, Decimal("52.53"), Decimal("19.66"))
    converted = {task: usd * book_here / book_listed for task, usd in listed.items()}
    known, three = sum(here.values()), sum(converted.values())
    assert [value.quantize(CENT) for value in (known, sum(listed.values()), three, known + three)] == [
        Decimal("13.58"), Decimal("71.20"), Decimal("26.65"), Decimal("40.23")]
    # The dearest case: the kind of token whose two prices lie closest together.
    lists, tenant = (controls.load_booking_rates(basis) for basis in (
        controls.BASIS_LIST_LONG, controls.BASIS_TENANT_20261126))
    million = 1_000_000
    prices = {kind: (controls.floor_price_usd(**tokens, rates=lists), controls.floor_price_usd(**tokens, rates=tenant))
              for kind, tokens in {
                  "uncached input": dict(input_tokens=million, cached_input_tokens=0, output_tokens=0),
                  "cached input": dict(input_tokens=million, cached_input_tokens=million, output_tokens=0),
                  "output": dict(input_tokens=0, cached_input_tokens=0, output_tokens=million)}.items()}
    assert prices["output"] == (Decimal(45), Decimal(21))
    assert min(prices, key=lambda kind: prices[kind][0] / prices[kind][1]) == "output"
    dearest = sum(listed.values()) * 21 / 45
    assert [value.quantize(CENT) for value in (dearest, known + dearest)] == [Decimal("33.23"), Decimal("46.81")]
    # That case and the conversion hold on the short tier, where every attempt of the two December runs was.
    peaks = [attempt["tier_request_input_tokens"]
             for path in RECORDS.glob("astra_p2*_readout_*/controls_records/*.json") if path.name[:6] in ("exp049", "exp051")
             for attempt in _json(path)["attempts"]]
    assert (len(peaks), max(peaks)) == (45, 171_330)
    rates = _json(controls.TENANT_RATES_PATH)
    assert max(peaks) < rates["short_tier_through_request_input_tokens"] == 187_594
    text, flat = _text(), _flat()
    for row in ("| Booked on these rates: a74ead3b 5.46593523 and 6dcae3f5 4.64807616 (exp051), f2986c1f 3.46603719 "
                "(exp041) | 13.58 |",
                "0353ee0c 10.3719745, 02aa1805 23.7099525, 1d4672c8 37.118473, together 71.20. Here that is about "
                "| 26.65 |", "| Together | 40.23 |"):
        assert row in text, row
    for sentence in ("**What the solve should book: 40.23.**",
                     "Those ten booked 52.53 at list prices and book 19.66 on these rates, so 71.20 becomes 26.65.",
                     "45.00 against 21.00. Had every token been output, the three would book 33.23 and all six 46.81.",
                     "requests of up to 187,594 input tokens. The largest of exp049 and exp051 had 171,330."):
        assert sentence in flat, sentence


def _by_task(rate: Decimal | None = None) -> list[Decimal]:
    """What each of the six should book, in the run's order; ``rate`` converts exp037's three at another rate."""
    here, listed = _solved_before()
    book_listed, book_here, _count = _both_books()
    found = {**here, **{task: usd * (rate or book_here / book_listed) for task, usd in listed.items()}}
    return [found[task[:8]] for task in _task_ids(EXP063)]


def test_the_ceiling_has_room_for_one_lost_attempt():
    here, listed = _solved_before()
    by_task = _by_task()
    expected, last = sum(by_task), by_task[-1]
    run, margin, text, flat = controls.RUNS[EXP063], Decimal("1.3"), _text(), _flat()
    basis = controls.PROFILES[run.model].solve_bases[run.booking_basis]
    assert basis.attempt_reserve_usd == basis.sub_agent_usd_per_thread == ATTEMPT
    # The grade: exp051's spend per rubric item it judged.
    _solve, spent = _p2_journal(EXP051)
    judged = _p2_judged_items(EXP051)
    assert (spent, judged) == (Decimal("64.85914597"), 1140)
    grade = spent / judged * ITEMS
    figure = grade * margin + run.narrative_allowance_usd
    assert (grade.quantize(CENT), figure.quantize(CENT)) == (Decimal("20.48"), Decimal("28.63"))
    assert run.grading_reserve_usd == (figure / 5).to_integral_value(rounding=ROUND_CEILING) * 5
    # The usual sum is a little above the 110 of the ask, and the line holds all the same.
    usual = expected * margin + 2 * ATTEMPT
    assert (usual.quantize(CENT), (usual - BUDGET).quantize(CENT)) == (Decimal("112.30"), Decimal("2.30"))
    assert last == max(by_task)
    before = (expected - last) * margin
    dearest = sum(here.values()) + sum(listed.values()) * 21 / 45
    assert [value.quantize(CENT) for value in (before, before + ATTEMPT, dearest + ATTEMPT)] == [
        Decimal("34.24"), Decimal("64.24"), Decimal("76.81")]
    assert dearest + ATTEMPT <= ADMIT
    whole = expected + grade + run.narrative_allowance_usd
    assert round(whole) == 63
    for row in (f"| **Ceiling** | **{CEILING}** |",
                f"exp051's {spent} for {judged:,} judged checklist items, x {ITEMS} x 1.3 + 2.00 for a short text about "
                f"the run = 28.63 | {GRADING} |", f"| Solve budget | {BUDGET} |",
                f"(the {ATTEMPT} for one attempt less) | {ADMIT} |"):
        assert row in text, row
    for sentence in (f"It holds back {ATTEMPT}, the most that one attempt should book",
                     f"An attempt that reports no usage books the whole {ATTEMPT}, a refusal at its first request included.",
                     "With one of them even the dearest case books 76.81, within the 80.",
                     f"**The 110 is 2.30 under the usual sum,** 40.23 x 1.3 + {ATTEMPT} for the last attempt + {ATTEMPT} "
                     "for a lost attempt = 112.30.",
                     "what comes before the last task books 34.24 with the same margin, and 64.24 with a lost attempt too",
                     "**About USD 63 is expected in all:** 40.23 for the solve, 20.48 for the grade and 2.00 for the "
                     "short text.",
                     f"each helper that it starts books {ATTEMPT} more"):
        assert sentence in flat, sentence


def test_a_second_lost_attempt_can_cost_the_last_two_tasks_and_a_third_one_all_that_are_left():
    run = controls.RUNS[EXP063]
    assert [task[:8] for task in _task_ids(EXP063)[-2:]] == ["f2986c1f", "1d4672c8"]
    first_four = sum(_by_task()[:4])
    assert [value.quantize(CENT) for value in (first_four, first_four + 2 * ATTEMPT)] == [
        Decimal("22.87"), Decimal("82.87")]
    # As booked before, with the margin, and in the dearest case: four tasks start, and the fifth does not.
    for by_task in (_by_task(), [usd * Decimal("1.3") for usd in _by_task()], _by_task(Decimal(21) / 45)):
        started = [sum(by_task[:number]) + 2 * ATTEMPT <= ADMIT for number in range(6)]
        assert started == [True] * 4 + [False] * 2
        assert all(sum(by_task[:number]) + ATTEMPT <= ADMIT for number in range(6))
    assert 3 * ATTEMPT > ADMIT >= 2 * ATTEMPT
    # A refusal for rate after the turn had begun, and a task is tried four times at most.
    refused = controls.book_row({"state": STATE_RESERVED}, rates=controls.load_booking_rates(run.booking_basis),
                                reserve=ATTEMPT, evidence={"error_category": "rate_limited", "items_seen": 1})
    assert refused == (ATTEMPT, "usage_unreported") and controls.MAX_RETRIES == 3
    flat = _flat()
    for sentence in ("**A second one can close the line before the last two tasks,** f2986c1f and 1d4672c8. The four "
                     "before them should book 22.87, and with two lost attempts that is 82.87.",
                     "A third one stops every task that has not started. One task can use up all three, because a task "
                     "that Azure refuses for rate is tried up to four times."):
        assert sentence in flat, sentence
    assert ("a second one can close it before the last two tasks, and a third one stops every task that has not "
            "started.") in _prose(_text(EXPERIMENTS / f"{EXP063}.yaml").split("\nexperiment:")[0])


# -- the files ----------------------------------------------------------------------------


def test_the_experiment_file_is_exp051s_with_its_own_tasks():
    text, exp051_text = (_text(EXPERIMENTS / f"{name}.yaml") for name in (EXP063, EXP051))
    document, exp051 = yaml.safe_load(text), yaml.safe_load(exp051_text)
    # Byte for byte from the condition on: the model, the prompt, the execution and the output.
    assert text[text.index("\ncondition_a:\n"):] == exp051_text[exp051_text.index("\ncondition_a:\n"):]
    assert set(document) == set(exp051)
    assert document["data"] == {**exp051["data"], "source": f"HyeonSang/{EXP063}",
                                "filter": {**exp051["data"]["filter"], "task_ids": _task_ids(EXP063)}}
    # Against the same model's earlier solves of these tasks, as exp058 against the Sol 220.
    assert document["control"]["fixed"] == ["tasks", *exp051["control"]["fixed"]]
    assert document["control"]["changed"] == ["answer_key_access", "codex_catalog"]
    experiment = document["experiment"]
    assert set(experiment) == set(exp051["experiment"]) and experiment["author"] == exp051["experiment"]["author"]
    assert (experiment["id"], experiment["created_at"]) == (EXP063, "2026-12-27")
    # batch-run.yml's own checks of the file and its title.
    config = ExperimentConfig.from_yaml(str(EXPERIMENTS / f"{EXP063}.yaml"))
    assert config.validate() == [] and config.experiment_id == EXP063 and len(experiment["name"]) <= 200
    # Step 1 copies the name and the description to a file that stays open to the model, so they give no reason.
    assert lock.PREPARED == "batch-runner/workspace/step1_tasks_prepared.json"
    assert "batch-runner/workspace" in lock.OPEN_IN_CHECKOUT
    assert not re.search(r"answer key|checklist|rubric|marked", f"{experiment['name']} {experiment['description']}")
    header = _prose(text.split("\nexperiment:")[0])
    for phrase in ("docs/astra-preregistration-amendment-17.md", "there is no second round",
                   "sol_batch_controls.RUNS and sol_batch_grading.APPROVALS carry it.",
                   f"USD {CEILING} = {BUDGET} solve + {GRADING} grading", f"booked solve spend <= {ADMIT}",
                   "should book about 40.23", "46.81 in the dearest case", f"{ITEMS} checklist items"):
        assert phrase in header, phrase
    assert ORDERED_SHA256[:8] in text and "gpt-6" not in text.lower()


def test_one_leg_is_expected_and_two_cover_our_own_limit():
    solves = [*_json(SOL220 / "with_retry.json")["tasks"],
              *_json(P2B / f"stage_readouts/{EXP051}.readout.json")["tasks"]]
    seconds = {}
    for solve in solves:  # exp051's come last and replace November's unmarked ones
        if solve["task_id"] in _task_ids(EXP063):
            assert solve["status"] == "success"
            seconds[solve["task_id"][:8]] = solve["solve_seconds"]
    execution = _yaml(EXPERIMENTS / f"{EXP063}.yaml")["execution"]
    assert set(seconds) == set(MARKED) and round(sum(seconds.values()) / 60) == 90 < execution["wall_timeout"] == 170
    assert 6 * execution["timeout"] / 60 == 180 <= 2 * execution["wall_timeout"]
    # The grade, at the pace of exp051's.
    (journal,) = (GRADES / "_combined_usd" / EXP051).glob("run-*.combined_usd.jsonl")
    lines = [json.loads(line) for line in _text(journal).splitlines()]
    opened, closed = (datetime.fromisoformat(lines[at][key].replace("Z", "+00:00")) for at, key in (
        (0, "opened_at"), (-1, "closed_at")))
    pace = (closed - opened).total_seconds() / _p2_judged_items(EXP051)
    assert (round(pace, 1), round(pace * ITEMS / 3600, 1)) == (16.0, 1.6)
    assert "exp051's 16.0 s per item are 1.6 hours" in _prose(_text(EXPERIMENTS / f"{EXP063}.yaml"))
    assert "| Leg | A run works in parts of at most 170 minutes." in _flat()
    assert ("One leg is expected: the six earlier solves took 90 minutes together. At our own limit of 30 minutes for "
            "every task it would be 180, two legs.") in _flat()


def test_the_config_is_exp051s_with_its_own_identity(monkeypatch):
    text, exp051_text = (_text(GRADING_CONFIGS / f"{name}.yaml") for name in (CONFIG, "exp051_v2_sol_max"))
    template = _text(BATCH_RUNNER / grading.TEMPLATE)
    assert text[text.index("\njudge:"):] == exp051_text[exp051_text.index("\njudge:"):] == (
        template[template.index("\njudge:"):])
    config = yaml.safe_load(text)
    assert set(config) == set(yaml.safe_load(exp051_text)) and config["config_name"] == CONFIG
    assert EXP063 in config["description"] and "sol_batch_grading.APPROVALS" in config["description"]
    monkeypatch.chdir(BATCH_RUNNER)
    path = f"grading_configs/{CONFIG}.yaml"
    out = grading.check_name_budget(step8, config, path, EXP063, INFERENCE_SHA)
    assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


# -- approved, and refused before anything otherwise --------------------------------------


def test_install_refuses_the_run_without_its_approval_before_anything(tmp_path, monkeypatch):
    _withdrawn(monkeypatch, EXP063)
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, EXP063)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


def test_the_run_installs_with_its_money_and_the_catalog_of_one_model(tmp_path, monkeypatch, unit_runner, ledgers):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run, ledger = controls.RUNS[EXP063], ledgers()
    executor, settings = _executor(ledger, _settings(model=run.model))
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP063,
                                                           task_ids=_task_ids(EXP063)))
    assert session.run is run and type(executor.runner.provider) is controls.SolSingleSlugProviderSettings
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    assert (header["registered_run"]["approval"], header["registered_run"]["ordered_task_ids_sha256"],
            header["registered_run"]["task_count"], header["registered_run"]["catalog"]) == (
        run.approval, ORDERED_SHA256, 6, controls.CATALOG_SOL_SINGLE_SLUG)
    assert {key: Decimal(header["usd"][key]) for key in (
        "ceiling", "grading_reserve", "attempt_reserve", "solve_budget", "admit_while_spend_at_most")} == {
        "ceiling": CEILING, "grading_reserve": GRADING, "attempt_reserve": ATTEMPT, "solve_budget": BUDGET,
        "admit_while_spend_at_most": ADMIT}
    assert header["catalog"]["path"] == controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE
    assert header["catalog"]["slugs"] == [run.model]
    assert header["requested"] == {"model": run.model, "reasoning_effort": "max", "model_context_window": 1_000_000}
    # A second dispatch would start from here again: nothing carries this run's spend over (section 10).
    assert {key: Decimal(header["usd"][key]) for key in ("prior_lineage_spend_usd", "prior_legs_spend_usd")} == {
        "prior_lineage_spend_usd": Decimal(0), "prior_legs_spend_usd": Decimal(0)}
    assert "**Nothing in the code stops a second dispatch.** It would start its count at 0" in _flat()


@pytest.mark.parametrize("change", ["one_left_out", "the_open_one_added", "another_order"])
def test_the_run_takes_its_own_six_tasks_only(tmp_path, unit_runner, ledgers, change):
    tasks = _task_ids(EXP063)
    left_open = next(task for task in _base_order() if task.startswith("2696757c"))
    asked = {"one_left_out": tasks[:-1], "the_open_one_added": [*tasks, left_open], "another_order": tasks[::-1]}[change]
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=controls.SOL_MODEL))
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_task_set_drift$"):
        controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP063, task_ids=asked))
    assert executor.runner is runner


def test_the_run_does_not_start_in_the_batch_workflow_without_the_locks_proof(
        tmp_path, monkeypatch, unit_runner, ledgers):
    monkeypatch.setenv("GITHUB_WORKFLOW_REF", "o/r/.github/workflows/batch-run.yml@refs/heads/main")
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=controls.SOL_MODEL))
    runner, workspace = executor.runner, tmp_path / "workspace"
    workspace.mkdir()
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_key_lock_missing$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace, experiment_id=EXP063,
                                                     task_ids=_task_ids(EXP063)))
    assert executor.runner is runner and _made(workspace) == []


def test_the_preflight_refuses_without_the_approval_and_admits_with_it(monkeypatch, capsys):
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))

    class Reached(Exception):
        pass

    def preflight(*args, **kwargs):
        raise Reached
    monkeypatch.setattr(grading, "preflight", preflight)
    assert grading.approval_for(EXP063, f"grading_configs/{CONFIG}.yaml") is _twin(EXP063)
    with pytest.raises(Reached):
        grading.main(_preflight_argv(EXP063, CONFIG))
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        dataclasses.replace(approval, approved=None, ceiling_usd=None) if approval.experiment_id == EXP063
        else approval for approval in grading.APPROVALS))
    assert grading.approval_problems() == []
    capsys.readouterr()
    assert grading.main(_preflight_argv(EXP063, CONFIG)) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED
    assert "registered but not approved for spending" in refusal["detail"]


@pytest.mark.parametrize("experiment_id, config_name", [
    (EXP063, "exp051_v2_sol_max"), (EXP051, CONFIG), (EXP037, CONFIG), (EXP063, "exp058_v2_sol_max")])
def test_the_config_grades_this_run_only(monkeypatch, experiment_id, config_name):
    monkeypatch.chdir(BATCH_RUNNER)
    with pytest.raises(grading.CombinedUsdRefused, match="only grade each other"):
        grading.approval_for(experiment_id, f"grading_configs/{config_name}.yaml")


# -- what amendment 17 states -------------------------------------------------------------


def test_what_differs_from_the_earlier_runs():
    mine = _yaml(EXPERIMENTS / f"{EXP063}.yaml")
    legs = {}
    for name in (EXP036, EXP037, EXP041, EXP051):
        other = _yaml(EXPERIMENTS / f"{name}.yaml")
        legs[name] = other["execution"].pop("relay_max_runs")
        assert (other["condition_a"], other["execution"]) == (
            mine["condition_a"], {key: value for key, value in mine["execution"].items() if key != "relay_max_runs"})
    assert (legs, mine["execution"]["relay_max_runs"]) == ({EXP036: 3, EXP037: 5, EXP041: 10, EXP051: 10}, 10)
    # The models that a helper could have run on besides gpt-5.6-sol.
    assert {name: lock.helper_models(name) for name in (EXP036, EXP037, EXP041, EXP051, EXP063)} == {
        EXP036: 7, EXP037: 7, EXP041: 7, EXP051: 0, EXP063: 0}
    days = {attempt["at_utc"][:10] for path in (P2B / "controls_records").glob(f"{EXP051}.*.json")
            for attempt in _json(path)["attempts"]}
    assert days == {"2026-12-20"}
    flat = _flat()
    for sentence in ("exp051 ran on 20 December", "Theirs has eight models and this one has gpt-5.6-sol alone.",
                     "exp036 and exp037 could also have fewer further legs, 3 and 5 against 10",
                     "The answer key is closed, and with it everything else of ours that a solve does not need",
                     "In December it gave the same 20 answers of gpt-5.6-sol 0.62 points more on average than in "
                     "November."):
        assert sentence in flat, sentence
    assert "In December the same 20 answers of gpt-5.6-sol got 0.62 points more on average than in November" in _flat(
        ASTRA220)


def test_no_file_that_stays_open_says_which_tasks_are_marked():
    """test_solver_key_lock.py compares every open file with the checklists. This looks for the six tasks."""
    closed = set(lock.closed_paths(REPO_ROOT, lock.OPEN_IN_CHECKOUT, lock.CLOSED_IN_CHECKOUT))
    listed = subprocess.run(["git", "ls-files", "-z"], cwd=REPO_ROOT, capture_output=True, check=True).stdout.decode()
    stays_open = [path for path in (REPO_ROOT / name for name in listed.split("\0") if name)
                  if path.is_file() and not closed & {path, *path.parents}]
    assert len(stays_open) > 200
    text = {path.relative_to(REPO_ROOT).as_posix(): path.read_bytes() for path in stays_open}
    assert not [name for name, raw in text.items() if sum(task.encode("ascii") in raw for task in MARKED) > 1]
    # The dated notes for the dataset cards name all six and what is wrong with their answers.
    notes = BATCH_RUNNER / "answer_key_card_notes.py"
    assert notes in closed and all(task in _text(notes) for task in _task_ids(EXP063))
    # What an open file does say: that the key lies on the machine and is closed.
    assert b"The answer key is closed to the model while it solves" in text["batch-runner/sol_batch_controls.py"]
    assert "batch-runner/solver_key_lock.py" in text
    # The run's name has the word in it, and the entries that carry it do not explain it.
    assert "marked" in EXP063 and not re.search(
        r"\bmarked\b", f"{controls.RUNS[EXP063].approval} {grading.EXP063_SOL_MARKED6.approved}")
    flat = _flat()
    assert "They hold nothing of the key, but they say that the key lies on the machine and is closed." in flat
    assert "The name of this run has the word \"marked\" in it, and no open file explains it." in flat


def test_the_published_figures_beside_the_readings_are_the_records():
    listed = _table(_text(RECORD), "| Figure | As published |")
    record = {row[0]: row[1] for row in listed if not row[0].startswith(("its ", "the same "))}
    rows = {row[1]: (row[0], row[2], row[3]) for row in _table(_text(), "| | Reading | As published |")}

    def gap_of(name: str, *below: str) -> list[str]:
        """A comparison's published gap, and what the record's lines under it say, which carry no name of their own."""
        at = [row[0] for row in listed].index(name)
        assert [row[0] for row in listed[at + 1:at + 1 + len(below)]] == list(below)
        return [row[1] for row in listed[at:at + 1 + len(below)]]

    lower, both = "its one-sided 95% lower bound", "its 95% interval"
    november = "02aa1805, 0353ee0c, 1d4672c8"
    assert rows["exp042, average of the tasks with a score"] == (
        "b", record["exp042, average of the tasks with a score"], f"{november}, f2986c1f")
    assert rows["exp042, average of all tasks"] == (
        "b", record["exp042, average of all tasks, no score counted as 0"], "the same four")
    for of in ("the tasks with a score", "all tasks"):
        assert rows[f"exp042, first attempts, average of {of}"][:2] == (
            "b", record[f"exp042, first attempts, average of {of}"])
    assert rows["exp042, first attempts, average of the tasks with a score"][2] == november
    assert rows["exp042, first attempts, average of all tasks"][2] == "the same three"
    name = "exp059: gpt-6-astra minus gpt-5.6-sol"
    gap, bound, interval, everything = gap_of(name, lower, both, "the same over all tasks, no score counted as 0")
    assert rows[name] == ("c", f"{gap}, lower bound {bound}, interval {interval}; over all tasks {everything}",
                          "the four of exp042")
    name = "Amendment 8, December: gpt-6-astra minus gpt-5.6-sol"
    gap, bound = gap_of(name, lower)
    assert rows[name] == ("d", f"{gap}, lower bound {bound}", "6dcae3f5, a74ead3b")
    name = "exp060: gpt-6.2-astra minus gpt-5.6-sol"
    gap, interval = gap_of(name, both)
    assert rows[name] == ("e", f"{gap}, interval {interval}", "6dcae3f5, a74ead3b")
    for of in ("average of the tasks with a score", "average of all five tasks"):
        assert rows[f"exp036, {of}"] == ("f", record[f"exp036, {of}"], "02aa1805")
    assert rows["The six new scores beside the seven marked ones"][0] == "a" and len(rows) == 10
    # f2986c1f: the first attempt had no score and the marked one came with the retry.
    tries = [{task["task_id"][:8]: task for task in _json(SOL220 / f"{name}.json")["tasks"]}["f2986c1f"]
             for name in ("first_attempt", "with_retry")]
    assert [(entry["stage"], entry["status"], entry["cause"] == "judged") for entry in tries] == [
        ("exp040_sol_last97", "error", False), (EXP041, "success", True)]
    flat = _flat()
    assert "So the first attempts hold no marked score of it, and nothing is replaced there." in flat
    assert "It stays as published: without a score, and a 0 in the average of all tasks." in flat
    assert "leave it out (216 tasks)." in flat
    assert record["exp042, first attempts, average of all tasks"] == "79.63 (220 tasks)"
    assert {row[0]: row[2] for row in listed}["exp042, first attempts, average of all tasks"].endswith("(216 tasks)")
    # The warning beside the one figure over all tasks that is not even-handed.
    assert "**Do not compare the two averages over all 220**" in _flat(ASTRA220)
    assert "five of our grader's 7 zeros hit only gpt-6-astra" in _flat(ASTRA220)
    assert "**The -4.98 in reading c is not even-handed.** Five zeros of our grader hit only gpt-6-astra" in flat


def test_how_far_one_solve_of_this_model_moves():
    november = _composite()[0]
    pairs = [(row, november[row["task_id"]]) for name in (EXP049, EXP051)
             for path in GRADES.glob(f"{name}__judge_gpt-5_6-sol__{controls.RUNS[name].grading_config_name}__*__v2.2.json")
             for row in _json(path)["tasks"]]
    moved = {new["task_id"][:8]: (old["pct"], new["pct"]) for new, old in pairs if not new["error"] and not old["error"]}
    assert (len(pairs), len(moved), moved["a74ead3b"]) == (45, 44, (63.04, 95.88))
    rest = sorted(abs(new - old) for task, (old, new) in moved.items() if MARKED.get(task) != (EXP051,))
    assert (len(rest), round(statistics.median(rest), 1), sum(gap > 10 for gap in rest), round(rest[-1], 2)) == (
        42, 2.7, 3, 14.84)
    flat = _flat()
    assert ("This model scored 63.04 on a74ead3b in November and 95.88 in December. The second answer is marked, so nobody "
            "can say how much of the gap is the key and how much is chance.") in flat
    assert ("On the 42 other tasks that it solved in both months and that have both scores, half of the scores moved by "
            "2.7 points or less, and three by more than 10, up to 14.84.") in flat
    assert "On 42 other tasks this model's score moved by up to 14.84 points between two solves" in flat
    # A high score mostly has a lower one beside it, whichever of the two came first.
    others = {task: scores for task, scores in moved.items() if MARKED.get(task) != (EXP051,)}
    for first, second, high, lower, less in ((0, 1, 6, 5, "2.90"), (1, 0, 4, 3, "1.88")):
        falls = [Decimal(str(scores[first])) - Decimal(str(scores[second])) for scores in others.values()
                 if scores[first] > 90]
        assert (len(falls), sum(fall > 0 for fall in falls)) == (high, lower)
        assert str((sum(falls) / high).quantize(CENT, rounding=ROUND_HALF_UP)) == less
    assert ("this model scored over 90 on six in November. In December five of the six were lower, and the six together "
            "fell by 2.90 points on average.") in flat
    assert ("four were over 90 in December, three of them had been lower in November, and the four together by 1.88 on "
            "average.") in flat
    # The search by points found two of the seven.
    assert "| f2986c1f and a74ead3b come first and second of 610 answers |" in _flat(RECORD)


def test_amendment_17_fixes_the_terms_and_holds_nothing_private_or_of_the_key():
    text, flat = _text(), _flat()
    for sentence in ("amendments 1 to 16, and edits none of them", "It changes no published figure and no rule, with one "
                     "exception to a sentence of amendment 16",
                     "We found content of it in seven published answers, and there may be more.",
                     "This run can close our copy only.",
                     # Once (section 4).
                     "**Every result is published, whatever it is.**", "There is no second round and no second grade.",
                     "**No stop rule holds the grade back.**",
                     "**A run that breaks off after its first paid request is not sent again.**",
                     "the answer is shown in reading a, named as such, and enters no other reading.",
                     # The readings (section 5).
                     "Each reading stands beside the published figure and never in its place.",
                     "**A score is the one in the grade:** the points over the items with a verdict, whichever files our "
                     "grader picked. None is set aside afterwards.",
                     "**The one new score of 02aa1805** stands for exp037's in b and c and for exp036's in f.",
                     "its score stays in every reading of the table. Each reading that uses it is given once more without "
                     "that task, for both models, and both stand together.",
                     "leaves the averages over tasks with a score, and its pair leaves the comparisons. In the averages "
                     "over all tasks it counts 0.",
                     "A figure that holds such a 0 names it in the same sentence.",
                     "**Reading a is the one exception to amendment 16.**",
                     "**There is no threshold.** No outcome is a pass or a fail. P2b stays NO-GO and H1 stays shown "
                     "false, whatever comes out.",
                     "That does not show that the key had no part in the earlier answer.",
                     "**Nothing else is worked out from the new scores.**",
                     "`scripts/marked_tasks_readout.py` works the readings out from the published grades. It goes on main "
                     "before the run is sent.",
                     # The search and the count (section 6), and the limits (section 7).
                     "Before the grade is sent, the new answers are searched for content of the key",
                     "A repeated sentence alone does not mark an answer.",
                     "or the model wrote it again by itself",
                     "If the search finds nothing, that does not prove that the earlier answers had read our files.",
                     "We publish the counts for all six tasks, whatever they are.",
                     "0 says nothing about November and December.",
                     "No unmarked task is solved again behind it.", "**Readings b to f are not figures \"without the key\".**",
                     "no earlier solve of exp063 is queued, running or",
                     "In that workflow `install()` refuses the run if the job has no passed proof."):
        assert sentence in flat, sentence
    # The sentence that reading a makes an exception to stands in amendment 16.
    assert ("They are not to be used to compare these answers with any other run's, of this model or of another."
            ) in _flat(DOC16)
    links = re.findall(r"\]\(([^)]+)\)", " ".join(text.split()))
    assert len(links) == 4 and all((DOC17.parent / link).is_file() for link in links)
    new = (DOC17, EXPERIMENTS / f"{EXP063}.yaml", GRADING_CONFIGS / f"{CONFIG}.yaml", Path(__file__),
           REPO_ROOT / "scripts/marked_tasks_readout.py", REPO_ROOT / "scripts/__tests__/test_marked_tasks_readout.py")
    for path in new:
        assert not re.search(r"\.azure\.com|/Use" + r"rs/|[\w.+-]+@[\w-]+\.\w+", path.read_text(encoding="utf-8")), path
    # No wording of these tasks' checklists: six words in a row, whatever stands between them.
    items = [item["criterion"] for run, task in ((run, task) for task, runs in MARKED.items() for run in runs)
             for item in _row(run, task)["items"]]
    assert len(items) > ITEMS
    for path in new:
        words = f" {' '.join(re.findall(r'[a-z0-9]+', path.read_text(encoding='utf-8').lower()))} "
        for item in items:
            mine = re.findall(r"[a-z0-9]+", item.lower())
            assert not [run for run in (" ".join(mine[at:at + 6]) for at in range(len(mine) - 5)) if f" {run} " in words]
