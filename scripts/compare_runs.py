#!/usr/bin/env python3
"""Compare one model's judged runs with others' on a fixed list of tasks.

It does what docs/astra62-preregistration.md fixes in sections 5 and 6, for
runs named on the command line. A side is one model's run or runs; together
they must hold every task of the list exactly once. The first side is compared
with each other side:

    python -I -B scripts/compare_runs.py --tasks docs/astra62-preregistration.md \\
        --side exp060_a62_head45 \\
        --side exp048_astra_head20 exp050_astra_ext25 \\
        --side exp049_sol_ctl20 exp051_sol_ctl25 \\
        [--record <folder>] [--json <file>]

It prints a table, and with ``--json`` writes the same figures as JSON:

* per side: the tasks with a score, their average, the average over the whole
  list (a lost task counts 0), every lost task with whose loss it is, and
  minutes, tokens and booked dollars;
* per pair: the four gaps of section 6, each with its two-sided 95% interval,
  the one sentence section 6 allows, and what both sides used on the tasks that
  have a score for both.

It calls no model and no network, and changes no file but the ``--json`` one.

What it reads, for each run:

* its one final grade in ``data/grades/``, checked as
  scripts/compose_full220.py checks it: the registered task list and grading
  config, gpt-5.6-sol at max;
* ``stage_readouts/<run>.readout.json``, which scripts/sol_stage_readout.py
  writes from that grade and the run's self_report.json;
* ``controls_records/<run>.run-<GitHub run>-<attempt>.sol_batch_controls_condition_a.json``,
  each part's own record. Tokens are only there, and only there it says that
  another model answered. Without it the first are reported as not computed, and
  the second is listed under "before reporting".

The last two are looked for in ``--record`` and then in the committed
``batch-runner/docs/run_records/*/``. ``--tasks`` is any file that has the ids
on lines of their own, such as the pre-registration or an experiment file, in
the order the runs are registered in: the intervals depend on the order.

**Whose loss.** docs/astra-lost-tasks.json holds what the job log said about a
failure whose run did not say whose it was. A time-out that is not named there
counts as the model's, and so does a failure without a recorded cause. Both are
listed under "before reporting". An answer without files is called that only when
the run says that the task was answered. The gaps do not depend on whose a loss is.

**What it refuses.** A task missing, twice or not on the list; a list in another
order; a run that is not registered, has no final grade or was judged by another
judge or under another config; a readout that is not of that grade, is older than
the list of lost tasks, or books or ends a task otherwise than the parts' records;
sides judged with other instructions or another version of the checklists; and a
part's record that is missing, is not whole or was made under other settings.
"""

from __future__ import annotations

import argparse
import dataclasses
import hashlib
import importlib.util
import json
import random
import re
import sys
from collections import Counter
from dataclasses import dataclass
from decimal import Decimal
from fractions import Fraction
from pathlib import Path
from typing import Any, Iterable

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load(name: str):
    """A script of this folder, by path: under ``python -I`` the folder is not importable."""
    key = f"_compare_runs_{name}"
    if key not in sys.modules:
        spec = importlib.util.spec_from_file_location(key, REPO_ROOT / "scripts" / f"{name}.py")
        module = importlib.util.module_from_spec(spec)
        # Its dataclasses resolve their (postponed) annotations through sys.modules.
        sys.modules[key] = module
        spec.loader.exec_module(module)
    return sys.modules[key]


#: The readers this script stands on: the grade's, the parts' records', the statistic's helpers and the readout's.
COMPOSE = _load("compose_full220")
P2B = COMPOSE.load_script("astra_p2b_readout")
P2 = P2B.P2
SSR = P2.SSR

RULES = "docs/astra62-preregistration.md"
RECORDS = COMPOSE.RECORDS
#: Section 6: the draws are December's; the interval is two-sided.
SEED = P2.SEED
DRAWS = P2.RESAMPLES
FROM_EACH_END = 2_500
#: Section 7's one check that reads the score: the main gap between these two models, in points, either way.
FAULT_CHECK_MODELS = frozenset({"gpt-6.2-astra", "gpt-6-astra"})
FAULT_CHECK_POINTS = Fraction(5)
TOKENS = ("new_input", "cached_input", "output")
_METER = {"new_input": "uncached_input", "cached_input": "cached_input", "output": "output"}
#: What an attempt that began books when it reported its tokens (sol_batch_controls.book_row), and one that never began.
WITH_TOKENS = frozenset({"settled", "settled_partial"})
NEVER_BEGAN = frozenset({"abandoned", "no_row"})
_TASK_LINE = re.compile(r"\s*(?:-\s+)?[\"'`]?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})[\"'`]?\s*")


def refuse(message: str) -> None:
    raise SystemExit(message)


def controls():
    """batch-runner/sol_batch_controls.py: the registered runs."""
    return SSR._batch_runner_module("sol_batch_controls")


# -- whose loss (section 5) -------------------------------------------------------------

#: The infrastructure categories that are our setup's. The others are Azure's or the connection's.
SETUP_CATEGORIES = frozenset({"turn_start_failed", "runtime_unavailable", "runtime_start_failed",
                              "session_start_failed", "workspace_error", "out_of_memory"})
#: How a task was lost -> (whose loss, in words). ``setup`` is counted with Azure's.
LOSSES = {
    "azure": ("azure", "Azure or the connection failed"),
    "azure_timeout": ("azure", "a request to Azure timed out before our own limit, and the loss is named"),
    "cut_by_cost_check": ("azure", "Azure refused it or it never began, and our cost check stopped it before the next "
                                   "attempt"),
    "setup": ("setup", "our setup failed"),
    "setup_refusal": ("setup", "Azure refused our settings or our sign-in"),
    "own_limit": ("model", "it reached our own time limit"),
    "content_filter": ("model", "the content filter stopped it"),
    "no_file": ("model", "it handed in no file"),
    "no_cause": ("model", "it failed, and none of the causes of section 5 is named"),
    "unnamed_timeout": ("model", "a time-out before our own limit that nobody has named"),
    "not_looked_up": ("model", "it failed without a recorded cause, and nobody has looked it up"),
    "cost_check": ("nobody", "our cost check did not let it start"),
    "cost_check_unclear": ("unknown", "our cost check stopped it, and only the parts' own records say whether an "
                                      "attempt came before"),
    "judge": ("judge", "the judge could mark none of its items"),
    "grader": ("judge", "the grader stopped on it, which section 5 does not name"),
}
#: How step 2 ends the log line of an answer that left no file although the task asks for one.
NO_FILE = "needs_files=True but no deliverable files produced"
#: Only the job log can say whose these are.
LOOK_UP = frozenset({"unnamed_timeout", "not_looked_up"})
WHOSE = ("azure", "setup", "model", "judge", "nobody", "unknown")


def how_lost(row: dict, entry: dict | None, own_limit: int, began: bool | None,
             answered: bool | None = None) -> str | None:
    """How a task was lost, as a key of LOSSES, or None when it has a score.

    ``row`` is a task row of sol_stage_readout.py, ``entry`` its line in
    docs/astra-lost-tasks.json, ``own_limit`` the run's limit for one attempt
    in seconds, ``began`` whether the task had an attempt that our cost check
    let start, and ``answered`` whether the record of its last attempt says that
    the model answered (None for both: the parts' records are not there).
    """
    group, category = SSR.outcome_class(row), row.get("error_category")
    verdict = None if entry is None else entry["verdict"]
    if group == "judged":
        return None
    if group == "grader_side":
        return "judge" if row.get("grade_error") == "all_items_score_excluded" else "grader"
    if group == "content_filter":
        return "content_filter"
    if group == "harness_gate":
        return "cost_check_unclear" if began is None else "cut_by_cost_check" if began else "cost_check"
    if verdict == SSR.OUR_SETUP:
        return "setup_refusal"
    if verdict == SSR.AZURE_TIMEOUT:
        return "azure_timeout"
    if group in ("azure_side", "task_attempt_budget_exhausted"):
        return "setup" if category in SETUP_CATEGORIES else "azure"
    if group == "timeout":
        if (row.get("solve_seconds") or 0) >= own_limit or category != "timeout":
            return "own_limit"
        return "unnamed_timeout" if verdict is None else "no_cause"
    if group == "unclassified" or category == "permission_error":
        return {None: "not_looked_up", SSR.AZURE_FAULT: "azure"}.get(verdict, "no_cause")
    if category:
        return "no_cause"
    # No category: an answer without files, or a failure that only the job log explains. Step 2 calls the first a
    # success, or an error with the attempt's time. When it fails on the answer itself, the row has no time.
    if row.get("status") == "success":
        return "no_file"
    if entry is not None:
        return "no_file" if NO_FILE in entry.get("log_line", "") else "no_cause"
    return "no_file" if answered and row.get("solve_seconds") else "not_looked_up"


# -- the runs -----------------------------------------------------------------------------


@dataclass(frozen=True)
class Task:
    """One task of a side, with a score or lost."""

    task_id: str
    run: str
    score: int | None            # hundredths of a point; None: lost
    score_unmarked_as_0: int | None
    lost: str | None             # a key of LOSSES
    minutes: Fraction
    solve_usd: Decimal
    judge_usd: Decimal
    began: bool                  # an attempt started
    tokens: dict[str, int] | None
    no_tokens: str | None        # why ``tokens`` is None or only a lower bound
    log_line: dict | None        # its entry in docs/astra-lost-tasks.json


@dataclass(frozen=True)
class Side:
    label: str
    model: str
    runs: tuple[dict, ...]
    tasks: dict[str, Task]       # in the order of the list
    solve_basis: str
    judge_basis: str
    doubtful: tuple[str, ...]    # tasks that another model may have answered
    in_order: bool               # the list has its runs' tasks as they are registered, one run after the other


def task_list(path: Path) -> list[str]:
    """The ids that stand on lines of their own in ``path``, in order."""
    found = [match.group(1) for line in path.read_text(encoding="utf-8").splitlines()
             if (match := _TASK_LINE.fullmatch(line))]
    if not found:
        refuse(f"{path} has no task id on a line of its own")
    repeated = [task for task, count in Counter(found).items() if count > 1]
    if repeated:
        refuse(f"{path} lists {repeated[0]} more than once")
    return found


def find_record(relative: str, repo_root: Path, record: Path | None = None) -> list[Path]:
    """The files called ``relative`` in ``record``, or else in the one committed run record that has them."""
    if record is not None and (given := sorted(record.glob(relative))):
        return given
    found = sorted((repo_root / RECORDS).glob(f"*/{relative}"))
    folders = sorted({path.parent.parent.name for path in found})
    if len(folders) > 1:
        refuse(f"{relative} is in {' and '.join(folders)}: say which with --record")
    return found


def part_records(run: str, repo_root: Path, record: Path | None = None) -> list[Path]:
    """The run's own records, one per part, the first part first."""
    found = find_record(f"controls_records/{run}.run-*.sol_batch_controls_condition_a.json", repo_root, record)
    return sorted(found, key=lambda path: int(path.name.split(".run-", 1)[1].split("-", 1)[0]))


def read_attempts(run: str, records: list[dict], order: list[str]) -> list[dict]:
    """Every part's attempts, checked as P2b's were. Refuses a missing part, one that is not whole and one run under
    other settings."""
    registry = controls()
    entry = registry.registered_run(run)
    attempts, problems = P2B.load_controls(run, records, order)
    # That reader knows the Codex entries of December's two models. The registry holds every model's.
    _path, held = registry._held_catalog(registry.profile_for_model(entry.model), entry.catalog)
    problems = [problem for problem in problems if ": catalog.sha256 is " not in problem]
    for number, record in enumerate(records, start=1):
        seen = ((record.get("header") or {}).get("catalog") or {}).get("sha256")
        if seen != held:
            problems.append(f"{run} leg {number}: catalog.sha256 is {seen!r}, not {held!r}")
    if problems:
        refuse("; ".join(problems))
    for number, record in enumerate(records, start=1):
        summary = record.get("summary")
        if isinstance(summary, dict) and summary.get("solve_spend_usd") is not None:
            check_whole(run, f"the record of {run}'s part {number}", record["attempts"],
                        summary.get("attempts_admitted"), summary.get("attempts_refused"),
                        summary.get("this_leg_spend_usd"))
    return attempts


def check_whole(run: str, where: str, rows: list[dict], admitted: Any, refused: Any, spent: Any) -> None:
    """Refuse a part whose attempts are not the ones it counted and booked when it closed.

    An attempt that is lost or twice in what was read shows nowhere else.
    """
    began = [row for row in rows if row.get("admitted") is True]
    if (len(began), len(rows) - len(began)) != (admitted, refused) or spent is None:
        refuse(f"{where} is not whole: it closed with {admitted} attempts admitted, {refused} refused and {spent} "
               f"booked dollars, and {len(began)} admitted and {len(rows) - len(began)} refused are in it")
    booked = sum((Decimal(str(row.get("booked_usd") or 0)) for row in began), Decimal(0))
    # A booking that failed is in the total only, and so is what a run with preprocessors paid for them.
    all_there = (all(row.get("booked_usd") is not None for row in began)
                 and controls().registered_run(run).preprocessors_sha256 is None)
    if booked > Decimal(str(spent)) or (all_there and booked != Decimal(str(spent))):
        refuse(f"{where} is not whole: it closed with {spent} booked dollars, and its attempts add up to {booked}")


def check_readout(run: str, name: str, readout: dict, records: list[dict]) -> dict[str, dict]:
    """Each task's last row in the parts' records. Refuses a readout that books or ends a task in another way."""
    by_task: dict[str, list[dict]] = {}
    for record in records:
        for row in record["attempts"]:
            by_task.setdefault(str(row["task_id"]), []).append(row)
    for task in readout["tasks"]:
        rows = by_task.get(task["task_id"], [])
        if not rows or any("booking_error" in row for row in rows):      # such a row stops before its booking
            continue
        booked = sum((Decimal(str(row.get("booked_usd") or 0)) for row in rows), Decimal(0))
        category = rows[-1].get("error_category") if rows[-1].get("admitted") is True else rows[-1].get("refusal")
        read = round(Decimal(repr(float(task["solve_usd"]))), 8), task.get("error_category")
        if read != (round(booked, 8), category):
            refuse(f"{run} {task['task_id']}: {name} has {read[0]} booked dollars and the ending {read[1]}, and the "
                   f"parts' own records have {booked} and {category}. Make the readout again with "
                   "scripts/sol_stage_readout.py")
    return {task: rows[-1] for task, rows in by_task.items()}


def tokens_of(attempts: list[dict]) -> tuple[dict[str, dict[str, int]], dict[str, str]]:
    """(tokens per task over its attempts, why a task's count is only a lower bound)."""
    counted = {task: {name: meters[meter] for name, meter in _METER.items()}
               for task, meters in P2.tokens_by_task(attempts).items()}
    short: dict[str, str] = {}
    for row in attempts:
        task = str(row.get("task_id"))
        if reported_no_tokens(row):
            short[task] = "an attempt reported no tokens"
        elif started_a_sub_agent(row):
            short[task] = "a sub-agent started, and its tokens reach no record"
    return counted, short


def _parts_of(basis: Any) -> set[str]:
    return set(str(basis or "").replace("_with_sub_agents", "").split("+"))


def never_began(row: dict) -> bool:
    return _parts_of(row.get("basis")) <= NEVER_BEGAN


def reported_no_tokens(row: dict) -> bool:
    """Whether an attempt that began left no token count."""
    return not never_began(row) and not _parts_of(row.get("basis")) <= WITH_TOKENS | NEVER_BEGAN


def started_a_sub_agent(row: dict) -> bool | None:
    """Whether the attempt started a sub-agent; None when its record cannot say."""
    if "_with_sub_agents" in str(row.get("basis")):
        return True
    if not row.get("basis"):                             # its booking failed, so neither its record nor the log says
        return None
    if "request_sizes" not in row:                       # read from the job log, where the basis says it
        return False
    sizes = row["request_sizes"]
    if not isinstance(sizes, dict):
        return False if never_began(row) else None
    return bool(sizes.get("sub_agent_items") or sizes.get("sub_agent_threads"))


def read_run(run: str, repo_root: Path, record: Path | None) -> tuple[dict, dict[str, Task], list[str]]:
    """One judged run: what it is, its tasks, and the tasks another model may have answered."""
    entry, grade_path, raw, problems = COMPOSE._read_grade(run, repo_root)
    if problems:
        refuse("\n".join([f"{run} cannot be compared:", *(f"  - {problem}" for problem in problems)]))
    grade = json.loads(raw)
    order = [task["task_id"] for task in grade["tasks"]]
    found = find_record(f"stage_readouts/{run}.readout.json", repo_root, record)
    if not found:
        refuse(f"{run} has no stage_readouts/{run}.readout.json in {record or 'a --record folder'} or in a committed "
               "record: scripts/sol_stage_readout.py --json writes it")
    readout = json.loads(found[0].read_text(encoding="utf-8"))
    rows = P2B.stage_identity(readout, run, order, "run's tasks", grade, P2.primary_grade(grade, run, order))
    listed = SSR.lost_tasks(repo_root).get(run, {})
    if (readout.get("summary") or {}).get("looked_up", []) != list(listed.values()):
        refuse(f"{found[0]} was made before {SSR.LOST_TASKS} held {run}'s entries as they stand: make it again with "
               "scripts/sol_stage_readout.py")
    paths = part_records(run, repo_root, record)
    attempts = None
    tokens, short, doubtful, last = {}, {}, [], {}
    if paths:
        records = [json.loads(path.read_text(encoding="utf-8")) for path in paths]
        attempts = read_attempts(run, records, order)
        P2B.controls_cover(run, rows, attempts)
        P2B.measures_agree(run, readout, attempts)
        last = check_readout(run, found[0].name, readout, records)
        tokens, short = tokens_of(attempts)
        doubtful = sorted(set().union(*P2.reroute_tasks(attempts)))
    tried = None if attempts is None else {str(row["task_id"]) for row in attempts}
    own_limit = SSR.own_limit_seconds(run, repo_root / "batch-runner")
    marked = {task["task_id"]: task for task in grade["tasks"]}
    tasks = {}
    for row in readout["tasks"]:
        task, name = marked[row["task_id"]], row["task_id"]
        cause = SSR._cause(task, {"observability": {"error_category": row.get("error_category")}}, listed.get(name))
        full = None if cause != "judged" else P2.hundredths(task.get("pct_full_denominator"))
        if row["cause"] != cause or (full is not None and P2.hundredths(row["pct_full_denominator"]) != full):
            refuse(f"{run} {name}: {found[0]} and the grade do not say the same")
        booked = Decimal(repr(float(row["solve_usd"])))
        began = name in tried if tried is not None else True if booked else None
        lost = how_lost(row, listed.get(name), own_limit, began, last.get(name, {}).get("success"))
        started = row["cause"] not in SSR.CAUSES.NOT_ATTEMPTED or bool(began)
        tasks[name] = Task(
            task_id=name, run=run, score=rows[name].pct_h, score_unmarked_as_0=full,
            lost=lost, minutes=Fraction(repr(float(row["solve_seconds"]))) / 60, solve_usd=booked,
            judge_usd=Decimal(repr(float(row["grading_usd"]))), began=started, tokens=tokens.get(name),
            no_tokens="the parts' own records are not there" if attempts is None else short.get(name),
            log_line=listed.get(name))
    grader = readout["summary"]["graders"][0]
    about = {"run": run, "model": controls().profile_for_model(entry.model).slug, "grade": grade_path.name,
             "grade_sha256": hashlib.sha256(raw).hexdigest(),
             "readout": found[0].name, "part_records": [path.name for path in paths],
             "judge": grader["judge"], "template_blocks_sha256": grader["template_blocks_sha256"],
             "renderer": grader["renderer_fingerprint"], "solve_basis": entry.booking_basis,
             "judge_basis": SSR.sol_batch_approval(run).booking_basis}
    return about, tasks, doubtful


def read_side(names: list[str], order: list[str], repo_root: Path, record: Path | None) -> Side:
    """The runs of one side as one: one model, and every task of the list exactly once."""
    runs, held, doubtful, registered = [], {}, [], []
    for name in names:
        about, tasks, uncertain = read_run(name, repo_root, record)
        twice = [task for task in tasks if task in held]
        if twice:
            refuse(f"{twice[0]} is in {held[twice[0]].run} and in {name}: a side holds every task once")
        held.update(tasks)
        registered.append(list(tasks))
        runs.append(about)
        doubtful += uncertain
    side = " and ".join(names)
    if len({about["model"] for about in runs}) != 1:
        refuse(f"{side} are runs of different models")
    extra = [task for task in held if task not in set(order)]
    missing = [task for task in order if task not in held]
    if extra or missing:
        refuse(f"{side} do not hold the {len(order)} listed tasks: "
               + "; ".join([*([f"{len(missing)} missing, {missing[0]} among them"] if missing else []),
                            *([f"{len(extra)} not on the list, {extra[0]} among them"] if extra else [])]))
    bases = {(about["solve_basis"], about["judge_basis"]) for about in runs}
    if len(bases) != 1:
        refuse(f"{side} were booked at different rates, which are not one sum")
    ((solve_basis, judge_basis),) = bases
    registered.sort(key=lambda tasks: order.index(tasks[0]))
    return Side(runs[0]["model"], runs[0]["model"], tuple(runs), {task: held[task] for task in order}, solve_basis,
                judge_basis, tuple(doubtful), [task for tasks in registered for task in tasks] == order)


def read_sides(sides: list[list[str]], order: list[str], repo_root: Path, record: Path | None) -> list[Side]:
    names = [name for side in sides for name in side]
    repeated = [name for name, count in Counter(names).items() if count > 1]
    if repeated:
        refuse(f"{repeated[0]} is named twice")
    if len(sides) < 2:
        refuse("a comparison needs two sides or more")
    read = [read_side(side, order, repo_root, record) for side in sides]
    if not any(side.in_order for side in read):
        refuse("the list is in no side's registered order, one run after the other, and section 6 draws the tasks in "
               "the order of the list: another order gives other intervals")
    marked = {json.dumps([about["judge"], about["template_blocks_sha256"]], sort_keys=True)
              for side in read for about in side.runs}
    if len(marked) != 1:
        refuse("the sides were not judged alike (judge, instructions or checklists differ): " + " and ".join(
            sorted(marked)))
    twice = {model for model, count in Counter(side.model for side in read).items() if count > 1}
    return [side if side.model not in twice else dataclasses.replace(side, label=(
        f"{side.model} ({', '.join(COMPOSE._short(about['run']) for about in side.runs)})")) for side in read]


# -- the gaps (section 6) ----------------------------------------------------------------


def gap(differences: list[int]) -> dict[str, Any] | None:
    """The average of ``differences`` (hundredths, in the order of the list) with its two-sided 95% interval.

    A fresh ``random.Random(20261217)``, 100,000 draws of as many tasks as
    there are, one ``randrange(n)`` each, and the averages in order: the
    2,500th smallest and the 2,500th largest. Exact; the text form has two
    decimals.
    """
    if not differences:
        return None
    n = len(differences)
    draw = random.Random(SEED).randrange
    sums = sorted(sum(differences[draw(n)] for _ in range(n)) for _ in range(DRAWS))
    figures = {"gap": Fraction(sum(differences), n * 100), "low": Fraction(sums[FROM_EACH_END - 1], n * 100),
               "high": Fraction(sums[-FROM_EACH_END], n * 100)}
    return {"tasks": n, **{name: signed(value) for name, value in figures.items()},
            "exact": {name: P2._exact(value) for name, value in figures.items()}, "_": figures}


def signed(value: Fraction) -> str:
    text = P2.two_dp(value)
    return text if text.startswith("-") else f"+{text}"


GAPS = {
    "scored_for_both": "tasks with a score for both",
    "all_listed": "all listed tasks",
    "scored_for_both_unmarked_items_as_0": "tasks with a score for both, items without a mark as 0",
    "all_listed_unmarked_items_as_0": "all listed tasks, items without a mark as 0",
}


def four_gaps(first: Side, other: Side) -> dict[str, dict | None]:
    pairs = [(first.tasks[task], other.tasks[task]) for task in first.tasks]
    both = [(a, b) for a, b in pairs if a.score is not None and b.score is not None]
    return dict(zip(GAPS, (gap(differences) for differences in (
        [a.score - b.score for a, b in both],
        [(a.score or 0) - (b.score or 0) for a, b in pairs],
        [a.score_unmarked_as_0 - b.score_unmarked_as_0 for a, b in both],
        [(a.score_unmarked_as_0 or 0) - (b.score_unmarked_as_0 or 0) for a, b in pairs]))))


def sentence(first: str, other: str, main: dict | None, everywhere: dict) -> str:
    """What section 6 lets us say about one pair. These are the only sentences there are.

    One setup is called higher only when the interval of the main gap leaves 0
    out and the gap over all listed tasks points the same way. A gap of
    exactly 0 over all of them points no way, so neither is called higher.
    """
    if main is None:
        return "No task has a score for both, so there is no gap to report."
    value, over_all = main["_"]["gap"], everywhere["_"]["gap"]
    if main["_"]["low"] <= 0 <= main["_"]["high"]:
        return (f"These {everywhere['tasks']} tasks do not show a gap between {first} and {other}. That does not prove "
                "that there is none.")
    if (value > 0) != (over_all > 0) or over_all == 0:
        return (f"Neither setup is called higher: on the {main['tasks']} tasks that have a score for both, {first} "
                f"minus {other} is {main['gap']}, and over all {everywhere['tasks']} tasks it is {everywhere['gap']}.")
    higher, lower = (first, other) if value > 0 else (other, first)
    return (f"On the {main['tasks']} tasks that have a score for both, the setup with {higher} scored higher than the "
            f"one with {lower}: {first} minus {other} is {main['gap']} points (95% interval {main['low']} to "
            f"{main['high']}), and over all {everywhere['tasks']} tasks, where a lost task counts 0, it is "
            f"{everywhere['gap']}.")


# -- what a side used ---------------------------------------------------------------------


def used(side: Side, tasks: Iterable[str]) -> dict[str, Any]:
    """Averages per task started and sums, over ``tasks``. Tokens are None, with the reason, unless all are known."""
    started = [side.tasks[task] for task in tasks if side.tasks[task].began]
    n = len(started)
    if not n:
        return {"tasks_started": 0}

    def dollars(field: str, basis: str) -> dict[str, str]:
        total = sum((getattr(task, field) for task in started), Decimal(0))
        return {"per_task": P2.two_dp(total / n), "total": P2.two_dp(total), "basis": basis}

    why = Counter(task.no_tokens for task in started if task.no_tokens is not None)
    known = [task.tokens for task in started if task.tokens is not None]
    counts = None if len(known) < n else {
        name: P2._places(Fraction(sum(tokens[name] for tokens in known), n), "1") for name in TOKENS}
    return {
        "tasks_started": n,
        "minutes_per_task": P2.two_dp(sum((task.minutes for task in started), Fraction(0)) / n),
        "tokens_per_task": None if why or counts is None else {name: int(value) for name, value in counts.items()},
        "tokens_not_computed": None if not why else "; ".join(f"{reason} ({count} of {n} tasks)"
                                                              for reason, count in sorted(why.items())),
        "tokens_per_task_at_least": None if not why or counts is None else {
            name: int(value) for name, value in counts.items()},
        "booked_solving_usd": dollars("solve_usd", side.solve_basis),
        "booked_judging_usd": dollars("judge_usd", side.judge_basis),
    }


# -- the document ------------------------------------------------------------------------------


def _average(values: list[int], count: int) -> str | None:
    return P2.two_dp(Fraction(sum(values), count * 100)) if count else None


def describe(side: Side) -> dict[str, Any]:
    scores = [task.score for task in side.tasks.values() if task.score is not None]
    lost = [task for task in side.tasks.values() if task.lost is not None]
    whose = Counter(LOSSES[task.lost][0] for task in lost)
    return {
        "side": side.label, "model": side.model, "runs": list(side.runs),
        "tasks_with_a_score": len(scores), "average_of_those": _average(scores, len(scores)),
        "average_over_all_listed": _average(scores, len(side.tasks)),
        "lost": {name: whose.get(name, 0) for name in WHOSE if name != "unknown" or whose.get(name)},
        "lost_tasks": [{"task_id": task.task_id, "run": task.run, "whose": LOSSES[task.lost][0], "how": task.lost,
                        "why": LOSSES[task.lost][1], "minutes": P2.two_dp(task.minutes),
                        **({} if task.log_line is None else {
                            "github_run": task.log_line["run_id"], "log_line": task.log_line["log_line"]})}
                       for task in lost],
        "used": used(side, side.tasks),
    }


def compare(sides: list[Side]) -> list[dict[str, Any]]:
    first = sides[0]
    result = []
    for other in sides[1:]:
        gaps = four_gaps(first, other)
        both = [task for task in first.tasks
                if first.tasks[task].score is not None and other.tasks[task].score is not None]
        result.append({
            "gap_is": f"{first.label} minus {other.label}", "first": first.label, "other": other.label, "gaps": gaps,
            "sentence": sentence(first.label, other.label, gaps["scored_for_both"], gaps["all_listed"]),
            "used_on_tasks_with_a_score_for_both": {side.label: used(side, both) for side in (first, other)},
        })
    return result


def before_reporting(sides: list[Side]) -> list[str]:
    """What sections 5 and 7 want settled before a figure is reported."""
    found = []
    for side in sides:
        for task in side.tasks.values():
            if task.lost == "cost_check_unclear":
                found.append(f"{task.run} {task.task_id}: {LOSSES[task.lost][1]}")
            if task.lost in LOOK_UP:
                found.append(f"{task.run} {task.task_id}: {LOSSES[task.lost][1]}. It counts as the model's. Find its "
                             f"line in the job log and add it to {SSR.LOST_TASKS}")
        found += [f"{about['run']}: whether another model answered cannot be read. The parts' own records are not there"
                  for about in side.runs if not about["part_records"]]
        found += [f"{side.label}: another model may have answered {task}. Ask the owner" for task in side.doubtful]
    for number, one in enumerate(sides):
        for other in sides[number + 1:]:
            differences = [one.tasks[task].score - other.tasks[task].score for task in one.tasks
                           if one.tasks[task].score is not None and other.tasks[task].score is not None]
            if {one.model, other.model} != FAULT_CHECK_MODELS or not differences:
                continue
            value = Fraction(sum(differences), len(differences) * 100)
            if abs(value) >= FAULT_CHECK_POINTS:
                found.append(f"{one.label} minus {other.label} is {signed(value)}, {FAULT_CHECK_POINTS} points or "
                             "more: look for a fault in the files and the tool calls first (section 7)")
    renderers = {json.dumps(about["renderer"], sort_keys=True) for side in sides for about in side.runs}
    if len(renderers) > 1:
        found.append("the runs' files were rendered by different versions, which is to be said beside the gap: "
                     + " and ".join(sorted(renderers)))
    return found


def booked_at(sides: list[Side]) -> list[str]:
    """What a booked dollar is on each side: not every basis is the list price."""
    def rates(basis: str) -> str:
        return "the rates Azure billed us" if basis == controls().BASIS_TENANT_20261126 else "Azure's list price"

    lines = [f"{side.label}: solving is booked at {rates(side.solve_basis)} plus 5% ({side.solve_basis}), judging at "
             f"{rates(side.judge_basis)} plus 5% ({side.judge_basis})" for side in sides]
    if len({rates(side.solve_basis) for side in sides}) > 1:
        lines.append("The sides' solving dollars are booked at two kinds of rates. So they do not show who used more: "
                     "compare tokens and minutes")
    return lines


def build(sides: list[Side], order: list[str], source: str) -> dict[str, Any]:
    pairs = compare(sides)
    return {
        "schema_version": "run-comparison-v1", "rules": RULES,
        "tasks": {"count": len(order), "source": source,
                  "ordered_task_ids_sha256": controls().ordered_task_ids_sha256(order)},
        "interval": {"draws": DRAWS, "seed": SEED, "low": f"{FROM_EACH_END}th smallest average",
                     "high": f"{FROM_EACH_END}th largest average"},
        "sides": [describe(side) for side in sides],
        "comparisons": pairs,
        "before_reporting": before_reporting(sides),
        "booked_dollars": booked_at(sides),
        "say_beside_a_gap": f"A gap is between two setups on these tasks. {RULES}, section 4, lists what else differs, "
                            "and section 2 what a gap cannot say.",
        "per_task": [{"task_id": task, **{side.label: P2._fmt_h(side.tasks[task].score) if side.tasks[task].lost is None
                                          else LOSSES[side.tasks[task].lost][0] for side in sides}} for task in order],
    }


def _public(value: Any) -> Any:
    """The document without the exact figures kept for the code."""
    if isinstance(value, dict):
        return {key: _public(item) for key, item in value.items() if key != "_"}
    return [_public(item) for item in value] if isinstance(value, (list, tuple)) else value


def _amounts(figures: dict) -> dict[str, str]:
    """One row of the table of what was used."""
    if not figures["tasks_started"]:
        return {"tasks": "0"}
    tokens = figures["tokens_per_task"]
    return {"tasks": str(figures["tasks_started"]), "minutes": figures["minutes_per_task"],
            **{name.replace("_", " "): "not computed" if tokens is None else f"{tokens[name]:,}" for name in TOKENS},
            "solving USD": figures["booked_solving_usd"]["per_task"],
            "judging USD": figures["booked_judging_usd"]["per_task"]}


def report(document: dict) -> None:
    count = document["tasks"]["count"]
    print(f"{count} tasks from {document['tasks']['source']} (digest of the list "
          f"{document['tasks']['ordered_task_ids_sha256'][:12]}), rules of {document['rules']}")
    P2._print_table("Scores", [{
        "side": side["side"], "runs": ", ".join(about["run"] for about in side["runs"]),
        "with a score": side["tasks_with_a_score"], "average of those": side["average_of_those"],
        f"average over all {count}": side["average_over_all_listed"]} for side in document["sides"]],
        ["side", "runs", "with a score", "average of those", f"average over all {count}"])
    for pair in document["comparisons"]:
        P2._print_table(f"Gap: {pair['gap_is']}", [
            {"over": GAPS[name], "tasks": figures["tasks"], "gap": figures["gap"],
             "95% interval": f"{figures['low']} to {figures['high']}"} if figures else
            {"over": GAPS[name], "tasks": 0, "gap": "not computed"} for name, figures in pair["gaps"].items()],
            ["over", "tasks", "gap", "95% interval"])
        print(f"-> {pair['sentence']}")
    print(f"\n{document['say_beside_a_gap']}")
    columns = ["tasks", "minutes", *(name.replace("_", " ") for name in TOKENS), "solving USD", "judging USD"]
    P2._print_table(f"Lost tasks, of {count} (setup is counted with Azure's)", [
        {"side": side["side"], **side["lost"]} for side in document["sides"]],
        ["side", *dict.fromkeys(name for side in document["sides"] for name in side["lost"])])
    P2._print_table("Each lost task", [{"side": side["side"], "task": task["task_id"], "run": task["run"],
                                        "whose": task["whose"], "why": task["why"]}
                                       for side in document["sides"] for task in side["lost_tasks"]],
                    ["side", "task", "run", "whose", "why"])
    P2._print_table("Used per task started, all listed tasks (minutes of the last attempt; booked dollars)", [
        {"side": side["side"], **_amounts(side["used"])} for side in document["sides"]], ["side", *columns])
    for pair in document["comparisons"]:
        P2._print_table(f"Used per task, tasks with a score for both ({pair['gap_is']})", [
            {"side": label, **_amounts(figures)}
            for label, figures in pair["used_on_tasks_with_a_score_for_both"].items()], ["side", *columns])
    print("\n" + "\n".join(document["booked_dollars"]))
    for side in document["sides"]:
        if side["used"].get("tokens_not_computed"):
            print(f"{side['side']}: tokens are not computed: {side['used']['tokens_not_computed']}")
    print("\n== Before reporting")
    print("\n".join(f"- {line}" for line in document["before_reporting"]) or "(nothing)")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--tasks", required=True, type=Path, help="a file with the task ids on lines of their own")
    parser.add_argument("--side", nargs="+", action="append", required=True, metavar="RUN",
                        help="one side's run or runs; the first side is compared with each other one")
    parser.add_argument("--record", type=Path, default=None,
                        help="a folder with stage_readouts/ and controls_records/ of a run that is not committed yet")
    parser.add_argument("--json", type=Path, default=None, help="write the figures here")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    args = parser.parse_args(argv)
    order = task_list(args.tasks)
    document = _public(build(read_sides(args.side, order, args.repo_root, args.record), order, args.tasks.name))
    if args.json is not None:
        args.json.write_text(json.dumps(document, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    report(document)
    return 0


if __name__ == "__main__":
    sys.exit(main())
