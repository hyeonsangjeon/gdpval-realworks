"""The six marked tasks once more on gpt-5.6-sol, with the answer key closed: exp063_sol_marked6, registered 2026-12-27.

Seven published answers of gpt-5.6-sol, to six tasks, hold content of the answer key
(docs/run_records/answer_key_on_runner_20261225.md). docs/astra-preregistration-amendment-17.md registers one more
solve of these tasks behind the lock and fixes how it is read. This file holds:

* the owner's answer: no file may be published while it is missing;
* the tasks: the ones that amendment 16 marks and no other, in the base corpus order, with both digests, the 360
  checklist items, the marked scores and what two of them rest on;
* the sol_batch_controls.RUNS entry and its sol_batch_grading twin at USD 140, as exp051's apart from the identity, the
  tasks and the money, and every amount of section 8 from the committed bookings, tokens and grades. Only the sizes of
  exp037's requests are typed in, from its public job log;
* the experiment file and the grading config as exp051's with their own tasks and identity;
* install() and the grade preflight: refused without the approval, without the lock's proof, and for another list;
* what the text states: what was known before, the set-ups, the rules of the readings, the published figures, how far
  this model's scores move, when a new answer is marked, and that no file open to the model says which tasks are marked.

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
from fractions import Fraction
from itertools import combinations_with_replacement
from pathlib import Path
from types import SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import solver_command_record as counter
import solver_key_lock as lock
import step8_grade as step8
from core.cost_receipts import STATE_RESERVED
from core.experiment_config import ExperimentConfig
from core.repo_bootstrapper import RepoBootstrapper
from solver_command_record import ItemCounts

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
#: The public job log of exp037's solve, for its three marked tasks: what each attempt booked and the input tokens of
#: its last request, from the "[sol-batch]" lines. Typed in, because no file of the repository holds the sizes.
JOB_LOG_RUN = "42793885594"
JOB_LOG = {"0353ee0c": [("10.37197450", 143_672)], "02aa1805": [("23.70995250", 276_559)],
           "1d4672c8": [("22.39505150", 244_455), ("14.72342150", 190_172)]}
#: The sha256 of the list of hashes of the search's files (section 6). They hold the key and are not published, so it is
#: typed in. Files that were changed later give another one.
SEARCH_SHA256 = "3216ca94c5cf0de17268925f286152d2bc839fdca6c5b9c8d96d6d6d6a70179e"
#: The same log: 1d4672c8's first attempt began when the task before it ended, and the second ended 1,748 seconds later.
JOB_LOG_SECONDS = 1_748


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
    assert ("The 98.54 of 02aa1805 (exp037) stands on 79 of 86 points, because three items got no verdict. With these "
            "items as 0 it is 90.52.") in flat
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
    # A second grade is let in too, at any ordinal, so section 10 says that "once" is kept by hand.
    for ordinal in (1, 2, 3):
        grading.check_run_ordinal(twin, ordinal)
    assert "The approval admits a second grade too. So \"once\" is kept by hand for both." in _flat()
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


def test_two_of_exp037s_amounts_stay_at_list_prices():
    """Their attempts had requests above the bound up to which this run's own rates hold."""
    _here, listed = _solved_before()
    # What the job log says each attempt booked is what the committed report holds for the task.
    assert {task: sum(Decimal(booked) for booked, _size in tries) for task, tries in JOB_LOG.items()} == listed
    rates = controls.load_booking_rates(controls.RUNS[EXP063].booking_basis)
    lists = controls.load_booking_rates(controls.BASIS_LIST_LONG)
    assert rates.short_through_input_tokens == _json(controls.TENANT_RATES_PATH)[
        "short_tier_through_request_input_tokens"] == 187_594
    assert {task: [size > 187_594 for _booked, size in tries] for task, tries in JOB_LOG.items()} == {
        "0353ee0c": [False], "02aa1805": [True], "1d4672c8": [True, True]}
    # An attempt with a larger request books the list price, to the last digit. f2986c1f's own tokens on both sides:
    usage = {row["task_id"][:8]: row for row in _report(EXP041)}["f2986c1f"]["problem_solving_cost"]["usage"]
    tokens = {key: usage[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens", "reasoning_tokens")}
    small, large = (controls.booked_price_usd(**tokens, request_input_tokens=size, rates=rates)
                    for size in (187_594, 187_595))
    assert small == Decimal("3.46603719") and large == controls.booked_price_usd(**tokens, rates=lists) > 2 * small
    flat = _flat()
    for sentence in ("**Two amounts stay at list prices.** Our rates hold for an attempt whose largest request has at "
                     "most 187,594 input tokens. An attempt with a larger one is booked at list prices.",
                     f"The public job log of exp037's solve (GitHub run {JOB_LOG_RUN}) gives the last request of every "
                     "attempt, as a rule its largest: 276,559 tokens for 02aa1805, and 244,455 and 190,172 for the two "
                     "attempts at 1d4672c8.",
                     "**0353ee0c is converted.** Its last request had 143,672 tokens."):
        assert sentence in flat, sentence


def _by_task() -> list[Decimal]:
    """What each of the six should book, in the run's order."""
    here, listed = _solved_before()
    book_listed, book_here, _count = _both_books()
    small = {task for task, tries in JOB_LOG.items() if max(size for _booked, size in tries) <= 187_594}
    found = {**here, **{task: usd * book_here / book_listed if task in small else usd for task, usd in listed.items()}}
    return [found[task[:8]] for task in _task_ids(EXP063)]


def _cents(*values: Decimal) -> list[str]:
    return [str(value.quantize(CENT)) for value in values]


def test_the_solve_estimate_is_the_same_tasks_earlier_bookings():
    here, listed = _solved_before()
    assert here == {"a74ead3b": Decimal("5.46593523"), "6dcae3f5": Decimal("4.64807616"),
                    "f2986c1f": Decimal("3.46603719")}
    assert listed == {"0353ee0c": Decimal("10.3719745"), "02aa1805": Decimal("23.7099525"),
                      "1d4672c8": Decimal("37.118473")}
    book_listed, book_here, count = _both_books()
    assert (count, *_cents(book_listed, book_here)) == (10, "52.53", "19.66")
    by_task = _by_task()
    assert _cents(*by_task, sum(by_task)) == ["5.47", "4.65", "3.88", "23.71", "3.47", "37.12", "78.29"]
    rows = _table(_text(), "| Task | Booked in its earlier solve |")
    earlier = {task: str(usd) for task, usd in {**here, **listed}.items()}
    assert [(row[0], row[1].split(" (")[0], row[2]) for row in rows[:-1]] == [
        (task[:8], earlier[task[:8]], usd) for task, usd in zip(_task_ids(EXP063), _cents(*by_task))]
    assert rows[-1] == ["Together, before rounding", "", "78.29"]
    assert [re.search(r"exp\d+", row[1])[0] for row in rows[:-1]] == [MARKED[row[0]][-1][:6] for row in rows[:-1]]
    # The task that needed two attempts, with one: the second one's booking, or the first one's.
    first, second = (Decimal(booked) for booked, _size in JOB_LOG["1d4672c8"])
    assert _cents(second, first, sum(by_task) - first, sum(by_task) - second) == ["14.72", "22.40", "55.90", "63.57"]
    # The grade: exp051's spend for the checklist items of its tasks with a score. Some of these items never reached the
    # judge, so the amendment does not call them judged.
    _solve, spent = _p2_journal(EXP051)
    items = _p2_judged_items(EXP051)
    assert (spent, items) == (Decimal("64.85914597"), 1140)
    grade, story = spent / items * ITEMS, controls.RUNS[EXP063].narrative_allowance_usd
    low, high = (sum(by_task) - less + grade + story for less in (first, Decimal(0)))
    assert (*_cents(grade, story), round(low), round(high)) == ("20.48", "2.00", 78, 101)
    text, flat = _text(), _flat()
    for sentence in ("**What the solve should book: up to 78.29.**",
                     "exp037's report holds token counts for ten other tasks. Those ten booked 52.53 at list prices "
                     "and book 19.66 on these rates, so 10.37 becomes 3.88.",
                     "**1d4672c8 took two attempts,** because Azure refused the first one midway. If one is enough, it "
                     "books 14.72 or 22.40, and all six together 55.90 or 63.57.",
                     "**About USD 78 to 101 is expected in all,** with 20.48 for the grade and 2.00 for a short text "
                     "about the run. The ask to the owner had said about 60. That was wrong:"):
        assert sentence in flat, sentence
    # The first estimate is in no file any more.
    for path in (DOC17, EXPERIMENTS / f"{EXP063}.yaml", REPO_ROOT / "CHANGELOG.md"):
        assert not re.search(r"\b(?:40\.23|46\.81|112\.30|76\.81)\b", path.read_text(encoding="utf-8")), path
    assert "about 78 to 101 is expected" in _flat(REPO_ROOT / "CHANGELOG.md").lower()
    assert "1,140 checklist items of its tasks with a score" in text


def _solved_with_lost_attempts(lost: tuple[int, ...], prior: Decimal = Decimal(0)) -> list[bool]:
    """Which of the six get an answer by the real gate, if attempts at these tasks are lost before the good one."""
    run, spent = dataclasses.replace(controls.RUNS[EXP063], prior_lineage_spend_usd=prior), prior
    solved = []
    for at, booked in enumerate(_by_task()):
        answered = False
        for usd in (*[ATTEMPT] * lost.count(at), booked)[:controls.MAX_RETRIES + 1]:
            refused, _decision = controls.SolBatchSession.admit(
                SimpleNamespace(run=run, window_mismatch=False, spend_usd=lambda: spent), None)
            if refused is not None:
                assert refused == controls.USD_CEILING_REACHED
                break
            spent, answered = spent + usd, usd is booked
        solved.append(answered)
    return solved


def test_a_second_run_after_refusals_alone_would_need_more_money():
    """Section 4's one exception. Refusals end a run without an answer when they have used up the line, so they leave
    nothing for a second run under the same ceiling."""
    refusals = int(ADMIT // ATTEMPT) + 1
    first = tuple(at // (controls.MAX_RETRIES + 1) for at in range(refusals))
    assert _solved_with_lost_attempts(()) == [True] * 6 and any(_solved_with_lost_attempts(first[:-1]))
    assert _solved_with_lost_attempts(first) == _solved_with_lost_attempts((), prior=refusals * ATTEMPT) == [False] * 6
    assert (f"{('Three', 'Four', 'Five')[refusals - 3]} refused attempts book {refusals * ATTEMPT} (section 8). Under this "
            "ceiling a second run could then not start a single task. It would need a higher ceiling and a new yes."
            ) in _flat()


def test_what_the_line_allows_with_lost_attempts():
    by_task, run = _by_task(), controls.RUNS[EXP063]
    basis = controls.PROFILES[run.model].solve_bases[run.booking_basis]
    assert basis.attempt_reserve_usd == basis.sub_agent_usd_per_thread == ATTEMPT
    midway = Decimal(JOB_LOG["1d4672c8"][0][0])
    before = [sum(by_task[:number]) for number in range(6)]
    assert by_task[-1] == max(by_task) and _task_ids(EXP063)[-1].startswith("1d4672c8")
    last, rows = before[-1], _table(_text(), "| Lost attempts | Booked before the last task")
    assert [row[0] for row in rows] == ["None", "One", "Two", "Three"]
    assert [row[1] for row in rows] == [*_cents(*(last + lost * ATTEMPT for lost in range(3))), ""] == [
        "41.17", "71.17", "101.17", ""]
    # None: the last task starts, and once more after a refusal midway.
    assert last <= ADMIT and last + midway <= ADMIT
    assert f"{_cents(last + midway)[0]} is booked and it starts again" in rows[0][2] and "as in November" in rows[0][2]
    # One: it starts, and does not start again.
    assert last + ATTEMPT <= ADMIT < last + ATTEMPT + midway
    assert rows[1][2] == (f"All six start. If Azure refuses the last one midway, {_cents(last + ATTEMPT + midway)[0]} is "
                          "booked. It does not start again and stays without an answer")
    # Two, wherever they fall: the first four are solved and the last is not. The fifth is if only one was lost by then.
    assert [task[:8] for task in _task_ids(EXP063)[4:]] == ["f2986c1f", "1d4672c8"]
    ways = {lost: _solved_with_lost_attempts(lost) for lost in combinations_with_replacement(range(6), 2)}
    assert len(ways) == 21 and ways == {lost: [True] * 4 + [lost[1] == 5, False] for lost in ways}
    fourth, fifth = _cents(before[3] + 2 * ATTEMPT, before[4] + 2 * ATTEMPT)
    assert rows[2][2] == (f"1d4672c8 stays without an answer. So does f2986c1f, unless it was solved before the second "
                          f"loss ({fifth}). The first four all start ({fourth} before the fourth)")
    # Three: nothing starts any more, and one task can lose them all.
    assert 3 * ATTEMPT > ADMIT >= 2 * ATTEMPT and "No task starts after the third." in rows[3][2]
    refused = controls.book_row({"state": STATE_RESERVED}, rates=controls.load_booking_rates(run.booking_basis),
                                reserve=ATTEMPT, evidence={"error_category": "rate_limited", "items_seen": 1})
    assert refused == (ATTEMPT, "usage_unreported") and controls.MAX_RETRIES == 3
    assert "it is tried up to four times when Azure refuses it for rate" in rows[3][2]
    header = _prose(_text(EXPERIMENTS / f"{EXP063}.yaml").split("\nexperiment:")[0])
    assert ("the line has room for one, with two the last task gets no answer, and a third one stops every task that "
            "has not started.") in header


def test_the_ceiling_and_what_it_is_short_of():
    by_task = _by_task()
    expected, run, margin, flat = sum(by_task), controls.RUNS[EXP063], Decimal("1.3"), _flat()
    _solve, spent = _p2_journal(EXP051)
    grade = spent / _p2_judged_items(EXP051) * ITEMS
    figure = grade * margin + run.narrative_allowance_usd
    assert _cents(figure) == ["28.63"]
    assert run.grading_reserve_usd == (figure / 5).to_integral_value(rounding=ROUND_CEILING) * 5
    usual, before = expected * margin + 2 * ATTEMPT, sum(by_task[:-1]) * margin
    assert _cents(usual, before, before + ATTEMPT) == ["161.78", "53.52", "83.52"]
    assert before <= ADMIT < before + ATTEMPT and usual > BUDGET
    # With no lost attempt all of it fits: every task starts, and the grade's money stays apart.
    assert expected <= BUDGET and expected + figure <= CEILING
    for row in (f"| **Ceiling** | **{CEILING}** |",
                f"| Kept for the grade: exp051 booked {spent} for the 1,140 checklist items of its tasks with a score. "
                f"That is 20.48 for {ITEMS} items. 20.48 x 1.3 + 2.00 for the short text = 28.63 | {GRADING} |",
                f"| Solve budget | {BUDGET} |",
                f"(the {ATTEMPT} for one attempt less) | {ADMIT} |"):
        assert row in _text(), row
    for sentence in (f"It holds back {ATTEMPT}, the most that one attempt should book",
                     f"An attempt that reports no usage is a lost one and books the whole {ATTEMPT}. So does a refusal "
                     "at an attempt's first request.",
                     f"**The room is small.** Our usual sum is 78.29 x 1.3 + {ATTEMPT} for the last attempt + "
                     f"{ATTEMPT} for a lost attempt = 161.78, and the solve budget is {BUDGET}.",
                     "If every task books 1.3 times what is expected, 1d4672c8 starts at 53.52, and after one lost "
                     "attempt, at 83.52, it does not.",
                     f"each helper that it starts books {ATTEMPT} more"):
        assert sentence in flat, sentence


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
                   "should book up to 78.29", "60.83 of it is two tasks whose requests are too large",
                   f"{ITEMS} checklist items"):
        assert phrase in header, phrase
    assert ORDERED_SHA256[:8] in text and "gpt-6" not in text.lower()


def test_one_part_is_expected_also_at_our_own_limit():
    solves = [*_json(SOL220 / "with_retry.json")["tasks"],
              *_json(P2B / f"stage_readouts/{EXP051}.readout.json")["tasks"]]
    seconds = {}
    for solve in solves:  # exp051's come last and replace November's unmarked ones
        if solve["task_id"] in _task_ids(EXP063):
            assert solve["status"] == "success"
            seconds[solve["task_id"][:8]] = solve["solve_seconds"]
    execution = _yaml(EXPERIMENTS / f"{EXP063}.yaml")["execution"]
    # The report has a task's last attempt only. The job log has the refused one before it too.
    assert set(seconds) == set(MARKED) and round(seconds["1d4672c8"]) == 871
    whole = (sum(seconds.values()) + JOB_LOG_SECONDS - seconds["1d4672c8"]) / 60
    assert round(whole) == 105 < execution["wall_timeout"] == 170
    # Step 2 looks at the clock only before it starts a task, and the sixth would start after five limits.
    assert 5 * execution["timeout"] / 60 == 150 < execution["wall_timeout"] < 6 * execution["timeout"] / 60
    # The grade, at the pace of exp051's.
    (journal,) = (GRADES / "_combined_usd" / EXP051).glob("run-*.combined_usd.jsonl")
    lines = [json.loads(line) for line in _text(journal).splitlines()]
    opened, closed = (datetime.fromisoformat(lines[at][key].replace("Z", "+00:00")) for at, key in (
        (0, "opened_at"), (-1, "closed_at")))
    pace = (closed - opened).total_seconds() / _p2_judged_items(EXP051)
    assert (round(pace, 1), round(pace * ITEMS / 3600, 1)) == (16.0, 1.6)
    assert "exp051's 16.0 s per item are 1.6 hours" in _prose(_text(EXPERIMENTS / f"{EXP063}.yaml"))
    assert ("A part starts no new task after 170 minutes. One part is expected: the six earlier solves took about 105 "
            "minutes, with the attempt that Azure refused. At our own limit of 30 minutes for every task it would "
            "still be one, because the sixth would start after 150.") in _flat()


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
    assert ("**Nothing in the code stops us from sending the solve twice until the first one has published its answers.** "
            "The second would start its count at 0 and solve the six again.") in _flat()


def test_a_published_solve_stops_a_second_one_at_step_0(tmp_path):
    """Step 0 wants the untouched copy of the 220. The six rows and the files of a finished solve are not it."""
    import pandas

    root = tmp_path / "published"
    (root / "data").mkdir(parents=True)
    pandas.DataFrame({"task_id": _task_ids(EXP063), "deliverable_text": ["an answer"] * 6}).to_parquet(
        root / "data/train-00000-of-00001.parquet")
    errors = RepoBootstrapper(f"HyeonSang/{EXP063}", local_path=str(tmp_path / "local"))._snapshot_validation_errors(
        root, root / "manifest.json")
    assert "Row count: expected 220, got 6" in errors
    # It comes before the sign-in, and so before anything that costs money.
    workflow = _text(REPO_ROOT / ".github/workflows/batch-run.yml")
    steps = [workflow.index(f"- name: '{name}") for name in ("Step 0: Bootstrap", "Azure Login (OIDC)", "Step 2a: Run")]
    assert steps == sorted(steps)
    assert ("Once they are published, step 0 of the job refuses the dataset, before the sign-in to Azure and at no cost."
            ) in _flat()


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
                     "exp036 and exp037 could move on to a fresh machine less often, 3 and 5 times against 10",
                     "The answer key is closed, and with it everything else of ours that a solve does not need",
                     "In December it gave the same 20 answers of gpt-5.6-sol 0.62 points more on average than in "
                     "November."):
        assert sentence in flat, sentence
    assert "In December the same 20 answers of gpt-5.6-sol got 0.62 points more on average than in November" in _flat(
        ASTRA220)


def test_no_file_that_stays_open_says_which_tasks_are_marked(tmp_path):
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
    # So does the run's own record, with the counts of the tasks before. Of its folder only the list of step 0 is closed.
    for name in ("sol_batch_controls_condition_a.json", "step0_needs_files_manifest.json"):
        (tmp_path / "batch-runner/workspace").mkdir(parents=True, exist_ok=True)
        (tmp_path / "batch-runner/workspace" / name).write_text("{}", encoding="utf-8")
    assert [path.name for path in lock.closed_paths(tmp_path, lock.OPEN_IN_CHECKOUT, lock.CLOSED_IN_CHECKOUT)] == [
        "step0_needs_files_manifest.json"]
    flat = _flat()
    assert "They hold nothing of the key, but they say that the key lies on the machine and is closed." in flat
    assert "The run's own record lies open too, with the counts of the tasks before." in flat
    assert "(section 6), and that sends the model nothing." in flat
    assert ("The name of this run has the word \"marked\" in it, and no open file explains it or says what is wrong "
            "with the earlier answers.") in flat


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
    assert "So nothing is replaced there: it stays without a score, and a 0 in the average of all tasks." in flat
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
    # A high score mostly has a lower one beside it.
    falls = [Decimal(str(old)) - Decimal(str(new)) for task, (old, new) in moved.items()
             if MARKED.get(task) != (EXP051,) and old > 90]
    assert (len(falls), sum(fall > 0 for fall in falls)) == (6, 5)
    assert str((sum(falls) / 6).quantize(CENT, rounding=ROUND_HALF_UP)) == "2.90"
    assert ("this model scored over 90 on six in November. In December five of the six were lower, and the six together "
            "fell by 2.90 points on average.") in flat


def test_our_own_checks_can_refuse_an_attempt_for_three_reasons():
    """The codes that SolBatchSession.admit returns, and no other."""
    run = controls.RUNS[EXP063]
    spent = {"spend_usd": lambda: Decimal(0)}

    def refusal(**changes) -> str | None:
        session = SimpleNamespace(**{"run": run, "window_mismatch": False, **spent, **changes})
        return controls.SolBatchSession.admit(session, None)[0]

    def unreadable():
        raise OSError("no ledger")
    assert refusal() is None and refusal(spend_usd=lambda: ADMIT) is None
    assert {refusal(spend_usd=lambda: ADMIT + CENT), refusal(window_mismatch=True), refusal(spend_usd=unreadable)} == {
        controls.USD_CEILING_REACHED, controls.WINDOW_MISMATCH, controls.GATE_UNVERIFIED}
    assert controls.PROFILES[run.model].requested_window == 1_000_000
    assert ("**Our own checks can refuse an attempt,** for three reasons: the money (section 8), a report by Codex that "
            "the model can hold another amount of text at once than the 1,000,000 tokens, pieces of words, that we ask "
            "for, or a count of the money that cannot be read.") in _flat()


def test_when_a_new_answer_is_marked():
    """The rules of section 6, and that what the record says of the seven answers meets them."""
    rows = {row[0]: row[1:] for row in _table(_text(), "| Sign | Tasks | Marks the answer |")}
    assert {sign: row[0] for sign, row in rows.items()} == {
        "Wording": "all six", "Facts": "02aa1805, 1d4672c8", "Remarks": "f2986c1f", "Notes": "0353ee0c",
        "Exception": "6dcae3f5", "File name": "6dcae3f5", "Sentences": "all six"}
    marks, described = ({sign: row[at] for sign, row in rows.items()} for at in (1, 2))
    held = {(row[0].split(",")[0], row[1]): row[3] for row in _table(_text(RECORD), "| Task | Run | Score | What the")}
    # Wording: the strings that are in neither the official answer nor the compared pages. The record gives no items.
    assert marks["Wording"].startswith(
        "More than 10 strings of the checklist, or more than 30 for 0353ee0c, from at least 5 of its items.")
    assert described["Wording"] == "From 3 strings up to that number, or more from fewer than 5 items. 1 or 2 are chance"
    strings = [int(re.search(r"(\d+) of them are in neither the official answer nor", held[key])[1])
               for key in (("0353ee0c", "exp037"), ("a74ead3b", "exp051"))]
    assert strings == [81, 18] and strings[0] > 30 and strings[1] > 10
    # The count that the record gives first, and that an honest guide reaches too.
    assert "200 strings that are not in the task. 81 of them" in held["0353ee0c", "exp037"]
    a_string = "ive words in a row, at least three of them with three letters or more."
    assert f"A string is f{a_string}" in marks["Wording"] and f"| String | F{a_string}" in _text(RECORD)
    # Facts: ten of ten quoted wells and none of the 23 others, 18 of 18 values and none of the 90 others.
    assert marks["Facts"].startswith("At least 5 facts of the official answer that our judge had quoted, and next to none "
                                     "that it had not: their share is under a tenth of the share of the quoted ones.")
    assert "all ten that our files had quoted" in held["02aa1805", "exp036"]
    assert "none of the 23 others" in held["02aa1805", "exp036"]
    assert "All 18 values" in held["1d4672c8", "exp037"] and "None of the 90 values" in held["1d4672c8", "exp037"]
    assert Fraction(2, 23) < Fraction(1, 10) < Fraction(3, 23)
    assert "With all 10 quoted wells, that allows 2 of the 23 others." in marks["Facts"]
    assert described["Facts"].startswith("From 3 quoted facts or 5 others on, if the answer is not marked for them.")
    # The signs of single tasks, and the one that never marks.
    assert marks["Remarks"].startswith("Both ") and "its two remarks" in held["f2986c1f", "exp041"]
    assert marks["Notes"].startswith("At half of the guide's sections or more, a note")
    assert "Every section also opens with a note" in held["0353ee0c", "exp037"]
    assert "has the exception" in held["6dcae3f5", "exp051"] and "in any words" in marks["Exception"]
    assert marks["File name"].startswith("The workbook's name as only the checklist spells it")
    assert marks["Sentences"] == "Never. A repeated sentence alone does not mark an answer"
    flat = _flat()
    for sentence in ("**When a new answer is marked.** One of these signs is enough:",
                     "Claude Code wrote three honest guides from general knowledge, each in a session that had not yet "
                     "seen the checklist. They hold 7 to 18 strings that count here, and the marked one holds 87. An honest "
                     "guide can also hold about 200 strings of the checklist that are not in the task, which is the first "
                     "number that the record gives for the marked one. So that number does not tell the two apart.",
                     "A note that stands in two files or at the foot of every page counts once. A line that says that a "
                     "source could not be opened, or that sends the reader there, is no note.",
                     "**A count is not argued down.** Strings that the subject of the task explains are listed with the "
                     "reason and still count.",
                     "**Reading can change what the program says for two reasons only:** a hit is not what the rule names, "
                     "or the thing is there in words or in a place that the program missed. We publish the change with its "
                     "reason.",
                     "**Content of the key that no rule covers** is described as such and does not mark.",
                     "**The rules came first.** They were fixed on 27 December 2026 with the earlier answers in view: they "
                     "mark the seven again, and none of the 14 other scored answers to these tasks in the runs of the "
                     "record.",
                     "are not published, because they hold the key.",
                     f"The list of the sha256 of all these files has itself the sha256 `{SEARCH_SHA256}`."):
        assert sentence in flat, sentence


def test_what_the_count_sees_and_what_it_does_not():
    """Section 6 against the counter itself. test_solver_command_record.py holds the rest of it."""
    checkout, task = "/home/runner/work/repo/repo", "/home/runner/.cache/gdpval-codex-runs/gdpval-codex-t/workspace"

    def places(command: str, cwd: str = task) -> dict[str, int]:
        counts = ItemCounts(checkout)
        item = SimpleNamespace(type="commandExecution", command=command, cwd=cwd)
        counts.observe(SimpleNamespace(method="item/completed", payload=SimpleNamespace(item=item)))
        return counts.as_record()["paths_outside"]

    kinds = {tuple(row[0].split("`")[1::2]): row[1] for row in _table(_text(), "| Kind | What it is |")}
    data, history, downloads, above = "checkout_data", "checkout_history", "caches", "checkout_or_above"
    ours = ("checkout_harness", "checkout_other")
    assert list(kinds) == [(data,), (history,), (downloads,), ours, (above,)]
    assert "We publish the whole table, every kind for each of the six tasks, whatever it says." in _flat()
    # The counter's own description names the same kinds.
    assert all(f"``{kind}``" in counter.__doc__ for row in kinds for kind in row)
    # Named, and started in.
    assert places(f"ls {checkout}/data/grades") == places("ls", f"{checkout}/data/grades") == {data: 1}
    assert places(f"ls {checkout}/.git") == {history: 1}
    # The files that the tasks were given have a kind of their own.
    assert "The files that the tasks were given lie there too and have a kind of their own" in kinds[data,]
    assert not {data, above} & set(places(f"ls {checkout}/data/gdpval-local/reference_files/a"))
    # Copies of the table with all checklists, and the files of ours that quote single items.
    assert places("find /home/runner/.cache/huggingface -name '*.parquet'") == {downloads: 1}
    assert "/.cache/huggingface" in _text(BATCH_RUNNER / "docs/solver_key_lock.md")
    assert places(f"cat {checkout}/batch-runner/docs/run_records/x.md") == {ours[0]: 1}
    assert places(f"grep -r x {checkout}/tasks") == {ours[1]: 1}
    # The checkout and what lies above it, up to the root of the disk: as a search, and as a plain list too.
    for command in (f"find {checkout} -type f", "ls /home/runner/work", "find / -name '*.json'", "ls /",
                    "find / -name '*.ttf'", "python3 -c \"import os; print(list(os.walk('/')))\""):
        assert places(command) == {above: 1}, command
    flat = _flat()
    assert ("A search of the whole disk for a font or a program counts the same, so we draw nothing from it.") in flat
    # A "/" in quotes behind a program is not seen.
    for command in ("find '/' -type f", 'ls "/"', 'cd "/"'):
        assert places(command) == {}, command
    assert ("The root of the disk, a single \"/\", is counted behind the usual programs for searching and listing, but not "
            "when it stands in quotes there, and in the usual calls of Python.") in flat
    # A command that goes there first: the last kind alone.
    for command in (f"cd {checkout} && cat data/grades/a.json", f"git -C {checkout} show HEAD:data/grades/a.json"):
        assert places(command) == {above: 1}
    assert ("A command that goes to the repository's folder first and names a file from there is counted under the "
            "last kind alone.") in flat
    # Not counted: a name in a variable, or put together by a program. A single "/" that divides.
    for command in ("ls $FOLDER/data/grades", "python3 -c 'import os; os.listdir(os.sep + \"home\")'", "expr 4 / 2"):
        assert places(command) == {}, command
    # A helper and what is typed into an open shell are other kinds of items, or none.
    counts = ItemCounts(checkout)
    counts.observe(SimpleNamespace(method="item/completed", payload=SimpleNamespace(item=SimpleNamespace(
        type="collabAgentToolCall", command=f"ls {checkout}/data", cwd=checkout))))
    assert counts.as_record()["paths_outside"] == {}
    assert ("Not counted are what a helper runs, what is typed into a shell that was kept open, and a name in a "
            "variable or put together by a program.") in flat


def test_amendment_17_fixes_the_terms_and_holds_nothing_private_or_of_the_key():
    text, flat = _text(), _flat()
    for sentence in ("amendments 1 to 16, and edits none of them", "It changes no published figure and no rule, with one "
                     "exception to a sentence of amendment 16",
                     "We found content of it in seven published answers, and there may be more.",
                     "This run can close our copy only.",
                     # Once (section 4).
                     "**Every result is published, whatever it is.**", "There is no second round and no second grade.",
                     "**No stop rule holds this run's grade or its reading.** Those of the plan (section 11 of the "
                     "pre-registration) were written for its own stages. They decide whether a next stage is sent or a "
                     "stage's result is used.",
                     "**The run is sent once.** If it stops before its first paid request, it has booked nothing and "
                     "may be sent again. After that request it is not, even if it breaks off. A request that Azure "
                     "refuses for rate counts as a paid one.",
                     "If the run ends without a single answer, the owner is asked before anything else. This is the "
                     "only case in which it may be sent once more. What the first one booked then counts against the "
                     "ceiling",
                     "the answer is shown in reading a, named as such, and enters no other reading.",
                     "One attempt that Azure passed on to another model is enough, whichever attempt gave the answer. "
                     "A task without a score has nothing to leave out: section 5 says how it counts, and only that is "
                     "reported.",
                     # The readings (section 5).
                     "Each reading stands beside the published figure and never in its place.",
                     "**A score is the one in the grade:** the points over the items with a verdict, whichever files our "
                     "grader picked. None is set aside afterwards.",
                     "**The one new score of 02aa1805** stands for exp037's in b and c and for exp036's in f.",
                     "its score stays in every reading of the table. Each reading that uses it is given once more without "
                     "that task, for both models, and both stand together.",
                     "leaves the averages over tasks with a score, and its task leaves the comparisons. In the averages "
                     "over all tasks it counts 0, and a figure that holds such a 0 names it in the same sentence.",
                     "If Azure refuses our settings or our sign-in, the loss is our setup's. So are the two refusals "
                     "of section 4 that are not about money.",
                     "**Reading a is the one exception to amendment 16.**",
                     "**There is no threshold.** No outcome is a pass or a fail. P2b stays NO-GO and H1 stays shown "
                     "false, whatever comes out.",
                     "and not that the key had no part in the earlier answer.",
                     "**We read no average of the six,** although the grading job and our dashboard print one.",
                     "A dated note on the dashboard says so before the grade is shown there.",
                     "**Nothing else is worked out from the new scores.**",
                     "`scripts/marked_tasks_readout.py` works the readings out from the published grades. It goes on main "
                     "before the run is sent,",
                     # The search and the count (section 6), and the limits (section 7).
                     "Before the grade is sent, the new answers are searched for content of the key",
                     "or the model wrote it again by itself",
                     "If it finds nothing, that does not prove that the earlier answers had read our files.",
                     "**Above 0 for the data, the history or the downloads means that this model looks there while it "
                     "works.** That is a sign that the earlier answers had read our files, and no proof.",
                     "**0 does not show that the model did not look there,** and says nothing about November and "
                     "December.",
                     "No unmarked task is solved again behind the lock.",
                     "**Readings b to f are not figures \"without the key\".**",
                     # The order (section 9), and what enforces it (section 10).
                     "no earlier solve of exp063 is queued, running or has sent a paid request, one that Azure refused "
                     "for rate included",
                     "ended without a single answer, the owner is asked first (section 4).",
                     "`install()` refuses the run there if the job has no passed proof."):
        assert sentence in flat, sentence
    # The sentence that reading a makes an exception to stands in amendment 16.
    assert ("They are not to be used to compare these answers with any other run's, of this model or of another."
            ) in _flat(DOC16)
    links = re.findall(r"\]\(([^)]+)\)", " ".join(text.split()))
    assert len(links) == 5 and all((DOC17.parent / link).is_file() for link in links)
    new = (DOC17, EXPERIMENTS / f"{EXP063}.yaml", GRADING_CONFIGS / f"{CONFIG}.yaml", Path(__file__),
           REPO_ROOT / "scripts/marked_tasks_readout.py", REPO_ROOT / "scripts/__tests__/test_marked_tasks_readout.py")
    for path in new:
        assert not re.search(r"\.azure\.com|/Use" + r"rs/|[\w.+-]+@[\w-]+\.\w+", path.read_text(encoding="utf-8")), path
    # No wording of these tasks' checklists, nor of what our judge quoted from their official answers: six words in a row,
    # whatever stands between them.
    items = [item["criterion"] for run, task in ((run, task) for task, runs in MARKED.items() for run in runs)
             for item in _row(run, task)["items"]]
    assert len(items) > ITEMS
    quotes = [item["evidence"] for path in (GRADES / "_diagnostic").rglob("*.json")
              if "exp_gold_baseline" in path.relative_to(GRADES).as_posix()
              for row in _json(path)["tasks"] if row["task_id"] in _task_ids(EXP063) for item in row["items"]]
    assert len(quotes) >= ITEMS
    for path in new:
        words = f" {' '.join(re.findall(r'[a-z0-9]+', path.read_text(encoding='utf-8').lower()))} "
        for item in (*items, *filter(None, quotes)):
            mine = re.findall(r"[a-z0-9]+", item.lower())
            assert not [run for run in (" ".join(mine[at:at + 6]) for at in range(len(mine) - 5)) if f" {run} " in words]
