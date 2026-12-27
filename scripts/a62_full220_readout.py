#!/usr/bin/env python3
"""Work out gpt-6.2-astra's 220 tasks, and its gaps to gpt-6-astra and gpt-5.6-sol.

It does what docs/astra62-preregistration-amendment-2.md fixes about reading the
220. Three runs hold each task once: exp060_a62_head45 the first 45, and
exp061_a62_rest88 and exp062_a62_rest87 the other 175. One retry run solves once
more what Azure or our setup had lost. Once their grades are in ``data/grades/``:

    python -I -B scripts/a62_full220_readout.py --retry <run> --marked [TASK ...] \\
        [--first <run> ...] [--record <folder>] [--json <file>]

It prints tables, and with ``--json`` writes the same figures as JSON:

* the averages over the tasks with a score and over all 220 (a lost task counts
  0), and both with every item without a mark as 0. For all 220 and for the 45 and
  the 175 apart, with the retry and for the first attempts;
* the gap to gpt-6-astra (exp059), which is the main one, and to gpt-5.6-sol
  (exp042) without the four tasks whose answers hold content of the answer key.
  Beside the second: with the new scores that gpt-5.6-sol got for three of the four
  (exp063), once with all three and once without 0353ee0c, and without 0818571f as
  well, whose answers nobody has searched;
* for each gap six figures with a two-sided 95% interval, the tasks that are left
  out for both models by name with the reason, and the one sentence that the rules
  allow;
* every lost task with whose loss it is, the tasks whose answer another model may
  have given, and minutes, tokens and booked dollars.

It calls no model and no network, and changes no file but the ``--json`` one.

**The six figures.** (a), the main figure: the tasks with a score for both. (b): all
tasks, a lost one as 0, without those where our grader gave one of the two answers
no score. (c) and (d): the same two with every item without a mark as 0. Then (a)
once more for the 45 and for the 175 alone. The sentence comes from (a) and (b).

**What it reads.** gpt-6.2-astra's runs are read and checked by
scripts/compare_runs.py: the final grade, ``stage_readouts/<run>.readout.json`` and
the parts' own records in ``controls_records/``, looked for in ``--record`` and then
in the committed run records. The other two models are the committed entries exp059
and exp042, at the bytes that their own files pin, and their readouts go through the
same checks. The interval is the one of scripts/compare_runs.py, with its seed and
draws, over the tasks in the order of exp060, exp061 and exp062.

**The retry.** A task that Azure or our setup lost is solved once more. The new answer
counts, whatever it scores, and if it is lost again the task counts 0. A task that our
cost check never let start is not lost: the retry run may hold it if the owner has said
so, and need not. Every other loss stays as it is.

**Marked answers.** ``--marked`` names the tasks whose new answer was found to hold
content of the key, and stands alone when there is none. Their scores stay, and every
average and gap is given once more without these tasks, for all models.

**An answer that another model may have given** leaves every gap, for both models. It
stays in the averages, and is listed. A lost first attempt that the retry replaced is
no answer, so it leaves nothing out.

**What it refuses.** A run that is not registered, has no final grade or was judged
otherwise than the others, and one whose readout and grade name different judges.
Runs that do not hold the 220 tasks once each, in the published order. A loss that
nobody has looked up. A retry run that leaves out a task it should solve, or solves
another one. A run of gpt-6.2-astra after the first 45 whose record does not say that
the answer key was closed, and one of the first 45 whose record says that it was. And
a run without its parts' own records.

**Stand-ins.** ``--first`` also takes a committed entry of 220 tasks, such as
exp059_astra_full220, in the place of gpt-6.2-astra's runs. The output then says so.
The test puts gpt-6-astra there and gets its published gaps to gpt-5.6-sol.
"""

from __future__ import annotations

import argparse
import dataclasses
import importlib.util
import json
import sys
import tempfile
from collections.abc import Iterable
from dataclasses import dataclass
from decimal import Decimal
from fractions import Fraction
from functools import lru_cache
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_marked_tasks_readout():
    """scripts/marked_tasks_readout.py, by path: under ``python -I`` this folder is not importable."""
    key = "_a62_full220_readout_marked_tasks"
    if key not in sys.modules:
        spec = importlib.util.spec_from_file_location(key, REPO_ROOT / "scripts" / "marked_tasks_readout.py")
        module = importlib.util.module_from_spec(spec)
        # Its dataclasses resolve their (postponed) annotations through sys.modules.
        sys.modules[key] = module
        spec.loader.exec_module(module)
    return sys.modules[key]


#: The readers this script stands on: the marked tasks and their new scores, the runs with the interval and the
#: sentences, the committed entries, and the exact scores.
MARKED = _load_marked_tasks_readout()
COMPARE, COMPOSE, P2 = MARKED.COMPARE, MARKED.COMPOSE, MARKED.P2
SSR = COMPARE.SSR

RULES = "docs/astra62-preregistration-amendment-2.md"
MODEL = "gpt-6.2-astra"
#: The run of the first 45 tasks, and all three first runs in the order in which the draws take their tasks. The retry
#: run has no number of its own here: --retry names it.
HEAD = "exp060_a62_head45"
FIRST = (HEAD, "exp061_a62_rest88", "exp062_a62_rest87")
ASTRA, SOL, NEW_SCORES = MARKED.ASTRA_220, MARKED.SOL_220, MARKED.NEW
#: Nobody opens the answers to this task, so no model's was ever searched for content of the key.
NEVER_SEARCHED = "0818571f-5ff7-4d39-9d2c-ced5ae44299e"
#: A looser reading of one rule would mark gpt-5.6-sol's new answer to this task, so the record of 27 December gives
#: every figure that uses it once more without the task.
NEARLY_MARKED = "0353ee0c-18b5-4ad3-88e8-e001d223e1d7"
#: Whose losses the one retry run has to take, and whose tasks it may take as well: the ones that our cost check never
#: let start, if the owner has said so.
RETRIED, MAY_BE_RETRIED = frozenset({"azure", "setup"}), frozenset({"nobody"})
#: Below this many points, either way, the sentence says that a change of the judge can be as large.
JUDGE_POINTS = Fraction(1)

#: How a task was lost, where the words of scripts/compare_runs.py name a section of another file or say too little:
#: a request with more pictures than Azure takes is our setup's loss too.
WHY = {**MARKED.WHY, "setup_refusal": "Azure refused our settings, our sign-in or a request with too many pictures"}

#: Why a task leaves a gap for both models.
HOLDS_THE_KEY = "gpt-5.6-sol's answer holds content of the answer key"
NOT_SEARCHED = "nobody has searched the answers to it for content of the answer key"
MARKED_TOO = "the search marked gpt-6.2-astra's answer"
LOOSER = "a looser reading of one rule would mark gpt-5.6-sol's new answer too"

GAPS = {
    "a": "tasks with a score for both",
    "b": "all tasks, lost as 0, without our grader's zeros",
    "c": "as (a), items without a mark as 0",
    "d": "as (b), items without a mark as 0",
    "a_first_45": "as (a), the first 45 alone",
    "a_other_175": "as (a), the other 175 alone",
}


# -- a model's answers ------------------------------------------------------------------------


@dataclass(frozen=True)
class Answers:
    """One model's answers to the listed tasks, in the order of the list."""

    first: Any                   # compare_runs.Side: the first attempts
    counted: Any                 # the same, with the retry's answer in the place of the lost first one
    retried: dict[str, Any]      # task -> its compare_runs.Task in the retry run

    @property
    def label(self) -> str:
        return self.counted.label

    def labelled(self, label: str) -> "Answers":
        return Answers(dataclasses.replace(self.first, label=label), dataclasses.replace(self.counted, label=label),
                       self.retried)


def read_runs(first: Iterable[str], retry: str | None, order: list[str], repo_root: Path,
              record: Path | None = None) -> Answers:
    """The first runs as one side that holds every task once, and the retry run's answers in place of the lost ones."""
    side = COMPARE.read_side(list(first), order, repo_root, record)
    if retry is None:
        return Answers(side, side, {})
    about, tasks, uncertain = COMPARE.read_run(retry, repo_root, record)
    if about["model"] != side.model:
        COMPARE.refuse(f"{retry} is a run of {about['model']}, and the first runs are {side.model}'s")
    for task in tasks:
        if task not in side.tasks:
            COMPARE.refuse(f"{retry} holds {task}, which is in none of the first runs")
        if side.tasks[task].score is not None:
            COMPARE.refuse(f"{retry} solves {task} again, and {side.tasks[task].run} has a score for it: the first "
                           "answer stays")
    # Where the retry gave the answer, only its own record says whose answer that is.
    counted = dataclasses.replace(side, runs=(*side.runs, about), tasks={**side.tasks, **tasks},
                                  doubtful=(*(task for task in side.doubtful if task not in tasks), *uncertain))
    return Answers(side, counted, tasks)


def _write_readouts(entry: Any, first: Iterable[str], retry: str, folder: Path) -> None:
    """A committed entry's two readouts as one readout per run, the shape that scripts/compare_runs.py reads."""
    for readout, runs in ((entry.first_attempt, first), (entry.with_retry, (retry,))):
        for run in runs:
            summary = {"graders": [grader for grader in readout["summary"]["graders"] if grader["stage"] == run],
                       "looked_up": [line for line in readout["summary"].get("looked_up", [])
                                     if line["experiment_id"] == run]}
            path = folder / "stage_readouts" / f"{run}.readout.json"
            path.parent.mkdir(exist_ok=True)
            path.write_text(json.dumps({"summary": summary, "tasks": [
                task for task in readout["tasks"] if task["stage"] == run]}), encoding="utf-8")


def read_entry(entry_id: str, order: list[str], repo_root: Path) -> Answers:
    """A committed entry of 220 tasks, from the runs that its own files name."""
    entry = COMPOSE._read_other(entry_id, repo_root)
    plan = COMPOSE.committed(repo_root / COMPOSE.SPECS / f"{entry_id}.json", repo_root)
    with tempfile.TemporaryDirectory() as folder:
        _write_readouts(entry, plan.first_attempt, plan.retry, Path(folder))
        return read_runs(plan.first_attempt, plan.retry, order, repo_root, Path(folder))


def published_order(repo_root: Path) -> list[str]:
    """The 220 tasks in the order in which exp059's published figures are drawn: its first runs, one after another."""
    record = COMPOSE.committed(repo_root / COMPOSE.SPECS / f"{ASTRA}.json", repo_root).record
    readout = json.loads((repo_root / record / COMPOSE.READOUTS[0]).read_text(encoding="utf-8"))
    return [task["task_id"] for task in readout["tasks"]]


def _judge(grader: dict[str, Any]) -> str:
    """The judge, its instructions and the version of the checklists, as a readout or a grade names them."""
    return json.dumps([grader["judge"], grader["template_blocks_sha256"]], sort_keys=True)


def grader_of(about: dict[str, Any], repo_root: Path) -> dict[str, Any]:
    """Who marked the run, by its grade itself."""
    grade = json.loads((repo_root / COMPOSE.GRADES / about["grade"]).read_text(encoding="utf-8"))
    return SSR.grader_identity(about["run"], grade, (repo_root / "batch-runner").resolve())


def with_new_scores(sol: Any, repo_root: Path) -> tuple[Any, dict[str, str]]:
    """gpt-5.6-sol's side with exp063's scores for its marked answers, and the marked tasks that got no new score."""
    _path, grade = MARKED.grade_of(NEW_SCORES, repo_root)
    identity = SSR.grader_identity(NEW_SCORES, grade, (repo_root / "batch-runner").resolve())
    if {_judge(about) for about in sol.runs} != {_judge(identity)}:
        COMPARE.refuse(f"{NEW_SCORES} was not judged as {SOL}'s runs were (judge, instructions or checklists differ)")
    new, without = {}, {}
    for task in grade["tasks"]:
        name, row = task["task_id"], P2._grade_row(task)
        if name not in MARKED.NOVEMBER:
            continue                                     # its earlier answer in exp042 is not a marked one
        if row.judged:
            new[name] = dataclasses.replace(
                sol.tasks[name], run=NEW_SCORES, score=row.pct_h, lost=None,
                score_unmarked_as_0=P2.hundredths(task["pct_full_denominator"]))
        else:
            without[name] = f"{HOLDS_THE_KEY}, and {NEW_SCORES} has no score for it"
    return dataclasses.replace(sol, tasks={**sol.tasks, **new}), without


# -- what is refused ---------------------------------------------------------------------------


def _whose(task: Any) -> str:
    return COMPARE.LOSSES[task.lost][0]


def _why(task: Any) -> str:
    return _words(task.lost)


def _words(how: str) -> str:
    return WHY.get(how, COMPARE.LOSSES[how][1])


def check_the_losses(answers: Answers) -> None:
    """Refuse a loss that nobody has looked up, and a retry run that is not of exactly the tasks it should solve."""
    retry = answers.counted.runs[-1]["run"] if answers.retried else None
    rows = [*answers.first.tasks.values(), *answers.retried.values()]
    problems = [f"{task.run} {task.task_id}: {_why(task)}. Its line in the job log has to stand in {SSR.LOST_TASKS} "
                "first" for task in rows if task.lost in COMPARE.LOOK_UP]
    if not problems:
        due = {name: task for name, task in answers.first.tasks.items() if task.lost and _whose(task) in RETRIED}
        missing = [f"{name} ({task.run}: {_why(task)})" for name, task in due.items() if name not in answers.retried]
        if missing:
            problems.append(f"{f'{retry} leaves out' if retry else '--retry names no run for'} {len(missing)} of the "
                            f"{len(due)} lost tasks that get a second try: {'; '.join(missing)}")
        problems += [f"{retry} solves {name} again, and the rules give it no second try: {_why(task)}"
                     for name, task in answers.first.tasks.items()
                     if name in answers.retried and name not in due and not (
                         task.lost and _whose(task) in MAY_BE_RETRIED)]
    if problems:
        COMPARE.refuse("\n".join(["The 220 cannot be read yet:", *(f"  - {problem}" for problem in problems)]))


def key_was_closed(run: str, repo_root: Path, record: Path | None = None) -> bool:
    """Whether the run's own records say that the answer key was closed. Refuses a run whose parts say both."""
    headers = [json.loads(path.read_text(encoding="utf-8"))["header"]
               for path in COMPARE.part_records(run, repo_root, record)]
    said = {(header.get("answer_key_lock") or {}).get("status") == "passed" for header in headers}
    if len(said) > 1:
        COMPARE.refuse(f"{run}: some of its parts say that the answer key was closed, and others do not")
    return said == {True}


def check_the_records(answers: Answers, head: list[str], repo_root: Path, record: Path | None) -> bool:
    """Whether every run after the first 45 worked with the key closed. Refuses gpt-6.2-astra's runs unless they did."""
    if absent := [about["run"] for about in answers.counted.runs if not about["part_records"]]:
        COMPARE.refuse(f"{' and '.join(absent)}: the parts' own records are not there. Only they say whether another "
                       "model answered, what was used, and whether the answer key was closed")
    of_the_head = {answers.first.tasks[task].run for task in head}
    runs = [about["run"] for about in answers.counted.runs]
    later = [run for run in runs if run not in of_the_head]
    still_open = [run for run in later if not key_was_closed(run, repo_root, record)]
    if answers.counted.model == MODEL:
        if still_open:
            COMPARE.refuse(f"{' and '.join(still_open)}: the record does not say that the answer key was closed, and "
                           "every sentence about the 175 tasks says so")
        if closed := [run for run in runs if run in of_the_head and key_was_closed(run, repo_root, record)]:
            COMPARE.refuse(f"{' and '.join(closed)}: the record says that the answer key was closed for the first 45 "
                           "tasks too, and every sentence here says that it was closed for the other 175 alone")
    return bool(later) and not still_open


def check_the_judge(mine: Any, others: Iterable[Any], repo_root: Path) -> None:
    """Refuse runs that were not judged alike. The other two models' grades are pinned by their entries; for ``mine``
    the grade has to name the same judge as the readout that was made of it."""
    for about in mine.runs:
        if _judge(about) != (in_the_grade := _judge(grader_of(about, repo_root))):
            COMPARE.refuse(f"{about['run']}: its readout and its grade do not name the same judge, instructions and "
                           f"checklists: {_judge(about)} and {in_the_grade}")
    judged = {_judge(about) for side in (mine, *others) for about in side.runs}
    if len(judged) != 1:
        COMPARE.refuse("the runs were not judged alike (judge, instructions or checklists differ): "
                       + " and ".join(sorted(judged)))


def named(short: list[str] | None, counted: Any) -> list[str] | None:
    """The tasks that ``--marked`` names, by their ids or the first eight characters; None when it was not given."""
    if short is None:
        return None
    found = []
    for name in short:
        matches = [task for task in counted.tasks if name in (task, task[:8])]
        if len(matches) != 1:
            COMPARE.refuse(f"--marked {name} is not one of the {len(counted.tasks)} tasks")
        (task,) = matches
        if task == NEVER_SEARCHED:
            COMPARE.refuse(f"--marked {name}: nobody opens the answers to this task, so no search can have marked one")
        if counted.tasks[task].lost and _whose(counted.tasks[task]) != "judge":
            COMPARE.refuse(f"--marked {name}: {counted.tasks[task].run} left no answer to it that could be marked")
        found.append(task)
    return [task for task in counted.tasks if task in found]


# -- the figures --------------------------------------------------------------------------------


def averages(side: Any, tasks: list[str]) -> dict[str, Any]:
    """The four averages over ``tasks``: a lost task is left out of one pair of them and counts 0 in the other."""
    scored = [side.tasks[task] for task in tasks if side.tasks[task].score is not None]

    def pair(field: str) -> dict[str, str | None]:
        scores = [getattr(task, field) for task in scored]
        return {"tasks_with_a_score": COMPARE._average(scores, len(scores)),
                "all_tasks": COMPARE._average(scores, len(tasks))}

    return {"tasks": len(tasks), "with_a_score": len(scored), **pair("score"),
            "unmarked_items_as_0": pair("score_unmarked_as_0")}


@lru_cache(maxsize=None)
def _drawn(differences: tuple[int, ...]) -> dict[str, Any] | None:
    return COMPARE.gap(list(differences))


def figures(mine: Any, other: Any, left_out: Iterable[str], head: Iterable[str]) -> dict[str, dict | None]:
    """The six figures of one gap: ``mine`` minus ``other`` without the tasks in ``left_out``."""
    skip, first_45 = set(left_out), set(head)
    kept = [(name, task, other.tasks[name]) for name, task in mine.tasks.items() if name not in skip]
    both = [row for row in kept if row[1].score is not None and row[2].score is not None]
    everywhere = [row for row in kept if not any(graders_zero(task) or never_started(task) for task in row[1:])]

    def drawn(rows: list[tuple], field: str) -> dict[str, Any] | None:
        return _drawn(tuple((getattr(a, field) or 0) - (getattr(b, field) or 0) for _name, a, b in rows))

    return {"a": drawn(both, "score"), "b": drawn(everywhere, "score"),
            "c": drawn(both, "score_unmarked_as_0"), "d": drawn(everywhere, "score_unmarked_as_0"),
            "a_first_45": drawn([row for row in both if row[0] in first_45], "score"),
            "a_other_175": drawn([row for row in both if row[0] not in first_45], "score")}


def graders_zero(task: Any) -> bool:
    """Whether the task has an answer to which our grader gave no score."""
    return task.lost is not None and _whose(task) == "judge"


def never_started(task: Any) -> bool:
    """Whether our cost check never let the task start. Then it is not lost, and it counts nowhere as 0."""
    return task.lost is not None and _whose(task) == "nobody"


# -- the words -----------------------------------------------------------------------------------

JUDGE_CLAUSE = ("the gap on the tasks that have a score for both is under 1 point, and a change of the judge can be "
                "that large")
KEY_CLAUSE = ("on the 175 tasks after the first 45 only {first} worked with the answer key closed, and that is more "
              "likely to have cost it points than to have helped it")
#: Where gpt-5.6-sol's new scores are used: it got those with the key closed too.
KEY_CLAUSE_NEW = ("on the 175 tasks after the first 45 {first} worked with the answer key closed and {other} did so on "
                  "only {count} of them, and that is more likely to have cost either of them points than to have "
                  "helped it")


def sentence(first: str, other: str, gaps: dict[str, dict | None], closed: bool, new_scores: int = 0) -> str:
    """The published sentence for (a) and (b), word for word, with what has to stand in the same sentence.

    The words are ``sentence`` of scripts/compare_runs.py. A clause is added
    before the last full stop when (a) is under 1 point either way, and one when
    ``closed``: gpt-6.2-astra solved the 175 with the answer key closed.
    ``new_scores`` counts the tasks that ``other`` solved that way too.
    """
    said = COMPARE.sentence(first, other, gaps["a"], gaps["b"])
    if gaps["a"] is None:
        return said
    clauses = [JUDGE_CLAUSE] if abs(gaps["a"]["_"]["gap"]) < JUDGE_POINTS else []
    if closed:
        clauses.append((KEY_CLAUSE_NEW if new_scores else KEY_CLAUSE).format(
            first=first, other=other, count=new_scores))
    return "; ".join([said.removesuffix("."), *clauses]) + "."


# -- the readings ---------------------------------------------------------------------------------

def _by_name(reasons: dict[str, str]) -> list[dict[str, str]]:
    return [{"task_id": task, "reason": reason} for task, reason in reasons.items()]


def reading(what: str, mine: Any, other: Any, left_out: dict[str, str], head: list[str], closed: bool,
            new_scores: Iterable[str] = ()) -> dict[str, Any]:
    """One gap with everything that has to stand beside it. ``left_out``: task -> why it is out for both models.

    ``new_scores``: the tasks where ``other`` counts with exp063's scores. ``what`` names their number as ``{new}``.
    """
    reasons = {task: left_out[task] for task in mine.tasks if task in left_out}
    for side in (mine, other):
        for task in side.doubtful:
            if side.tasks[task].score is not None:
                reasons.setdefault(task, f"another model may have given {side.label}'s answer")
    gaps = figures(mine, other, reasons, head)
    new = sum(task not in reasons for task in new_scores)
    pairs = [(task, [side for side in (mine, other) if side.tasks[task].score is None]) for task in mine.tasks
             if task not in reasons]
    return {
        "what": what.format(new=new), "gap_is": f"{mine.label} minus {other.label}", "gaps": gaps,
        "sentence": sentence(mine.label, other.label, gaps, closed, new),
        "left_out_of_every_figure": _by_name(reasons),
        "left_out_of_a_and_c": _by_name({task: "no score: " + " and ".join(
            f"{side.label} ({MARKED.WHOSE[_whose(side.tasks[task])]} loss)" for side in lost)
            for task, lost in pairs if lost}),
        "left_out_of_b_and_d": _by_name({
            **{task: f"our cost check never let {' and '.join(by)} start it" for task, lost in pairs
               if (by := [side.label for side in lost if never_started(side.tasks[task])])},
            **{task: f"our grader gave {' and '.join(by)} no score" for task, lost in pairs
               if (by := [side.label for side in lost if graders_zero(side.tasks[task])])}}),
    }


def readings(mine: Any, astra: Any, sol: Any, head: list[str], closed: bool, repo_root: Path,
             marked: Iterable[str] = ()) -> dict[str, dict[str, Any]]:
    """The main gap, the second one and the three that stand beside the second, without the tasks in ``marked``."""
    out = {task: MARKED_TOO for task in marked}
    of_sol = {task: HOLDS_THE_KEY for task in MARKED.NOVEMBER}
    renewed, no_new_score = with_new_scores(sol, repo_root)
    return {
        "main": reading("The main gap", mine, astra, out, head, closed),
        "second": reading("The second gap, without the four tasks whose answers by gpt-5.6-sol hold content of the "
                          "answer key", mine, sol, {**out, **of_sol}, head, closed),
        "second_with_new_scores": reading(
            f"Beside the second: with gpt-5.6-sol's new scores for {{new}} of the four ({COMPOSE._short(NEW_SCORES)})",
            mine, renewed, {**out, **no_new_score}, head, closed, MARKED.NOVEMBER),
        "second_without_0818571f": reading(
            "Beside the second: without 0818571f as well", mine, sol,
            {**out, **of_sol, NEVER_SEARCHED: NOT_SEARCHED}, head, closed),
        "second_with_new_scores_without_0353ee0c": reading(
            f"Beside the second: with gpt-5.6-sol's new scores for {{new}} of the four, without {NEARLY_MARKED[:8]}",
            mine, renewed, {**out, **no_new_score, NEARLY_MARKED: LOOSER}, head, closed, MARKED.NOVEMBER),
    }


def first_answers(answers: Answers) -> Any:
    """The first attempts. A task that our cost check never let start has its first one in the retry run."""
    late = {name: task for name, task in answers.retried.items() if never_started(answers.first.tasks[name])}
    return dataclasses.replace(answers.first, tasks={**answers.first.tasks, **late})


def all_averages(models: Iterable[Answers], head: list[str], marked: Iterable[str] = ()) -> list[dict[str, Any]]:
    skip, first_45 = set(marked), set(head)
    result = []
    for answers in models:
        for which, side in (("with the retry", answers.counted), ("first attempts", first_answers(answers))):
            tasks = [task for task in side.tasks if task not in skip]
            result += [{"model": answers.label, "answers": which, "over": over, **averages(side, group)}
                       for over, group in (("all", tasks), ("the first 45", [t for t in tasks if t in first_45]),
                                           ("the other 175", [t for t in tasks if t not in first_45]))]
    return result


# -- lost tasks, and what was used ------------------------------------------------------------------


def without_a_score(side: Any) -> list[dict[str, Any]]:
    return [{**task, "why": _words(task["how"])} for task in COMPARE.describe(side)["lost_tasks"]]


def lost_tasks(answers: Answers) -> list[dict[str, Any]]:
    """Every task that a first attempt lost, whose loss it is, and what became of it in the retry."""
    result = []
    for lost in without_a_score(answers.first):
        again = answers.retried.get(lost["task_id"])
        result.append({**lost, "retry": None if again is None else {
            "run": again.run, "score": None if again.score is None else P2._fmt_h(again.score),
            **({} if again.lost is None else {"whose": _whose(again), "why": _why(again)})}})
    return result


def used(side: Any, tasks: Iterable[str]) -> dict[str, Any]:
    """What compare_runs.py gives. Dollars that were booked at two kinds of rates are listed apart, not added up."""
    started = [side.tasks[task] for task in tasks if side.tasks[task].began]
    amounts = COMPARE.used(side, [task.task_id for task in started])
    about = {run["run"]: run for run in side.runs}
    for name, field, basis in (("booked_solving_usd", "solve_usd", "solve_basis"),
                               ("booked_judging_usd", "judge_usd", "judge_basis")):
        totals: dict[str, Decimal] = {}
        for task in started:
            rates = about[task.run][basis]
            totals[rates] = totals.get(rates, Decimal(0)) + getattr(task, field)
        if len(totals) > 1:
            amounts[name] = {"per_task": None, "total": None, "by_basis": {
                rates: P2.two_dp(total) for rates, total in totals.items()}}
        elif totals:
            amounts[name]["basis"] = next(iter(totals))
    return amounts


def used_by(answers: Answers) -> dict[str, Any]:
    """Each run by itself, and every attempt together: the answers that a retry replaced were booked as well."""
    rows = [*answers.first.tasks.values(), *answers.retried.values()]
    retry = dataclasses.replace(answers.counted, tasks=answers.retried)
    by_run = []
    for about in answers.counted.runs:
        side = answers.first if about in answers.first.runs else retry
        by_run.append({"run": about["run"], **used(side, [name for name, task in side.tasks.items()
                                                          if task.run == about["run"]])})
    return {"by_run": by_run, "every_attempt": {
        "booked_solving_usd": P2.two_dp(sum((task.solve_usd for task in rows), Decimal(0))),
        "booked_judging_usd": P2.two_dp(sum((task.judge_usd for task in rows), Decimal(0)))}}


# -- what has to be said and settled ------------------------------------------------------------------


def beside(answers: Answers, head: list[str], closed: bool) -> list[str]:
    """What stands beside the figures whatever they are."""
    lines = ["Take no difference between two averages. They are not over the same tasks, and our grader's zeros do not "
             "hit the models alike. The gaps go task by task",
             "Whether a sentence speaks of a gap goes by the interval of line (a). Where it says \"these\" or \"all\" "
             "of a number of tasks, it counts the tasks of line (b), and not all 220. What is left out is named under "
             "each table",
             f"The first 45 tasks are harder than the other 175 ({COMPARE.RULES}, section 2). The difference between "
             "the averages of the two groups says nothing about the answer key"]
    if closed:
        lines.append(f"{answers.label} solved the first 45 with the answer key within its reach, and the others with "
                     "the key closed. gpt-6-astra and gpt-5.6-sol had it within their reach on all 220")
        if again := [task[:8] for task in head if task in answers.retried]:
            lines.append(f"Of the first 45, {', '.join(again)} was solved again in the retry, with the key closed")
        lines.append("The figures for the first 45 are not those of docs/astra62-head45-report.md. Here both Astra "
                     "models count with their retry, and gpt-5.6-sol with its answers of November")
    return lines + [
        f"gpt-5.6-sol's averages are {COMPOSE._short(SOL)}'s as published. They hold the scores of its four marked "
        "answers, which no other model's are to be compared with (docs/astra-preregistration-amendment-16.md)",
        f"The two readings with {COMPOSE._short(NEW_SCORES)}'s scores were chosen after those scores had been seen "
        f"({MARKED.RULES}, section 5)",
        "The judge may have changed between the runs. In December it gave 20 answers of gpt-5.6-sol 0.62 points more "
        "on average than in November, and nothing later was measured. No interval covers that",
        "Booked dollars are not a bill, and each model has prices of its own. They do not show who is cheaper: compare "
        "tokens and minutes",
        f"A gap is between two setups on these tasks. {COMPARE.RULES}, section 4, lists what else differs, and "
        "section 2 what a gap cannot say"]


def _as_in_the_gaps(side: Any) -> Any:
    """The side without the scores that no gap counts, so that the check for a fault reads the main figure as given."""
    return dataclasses.replace(side, tasks={
        name: dataclasses.replace(task, score=None) if name in side.doubtful else task
        for name, task in side.tasks.items()})


def before_reporting(models: list[Answers], marked: list[str] | None, repo_root: Path) -> list[str]:
    """What is to be done or settled before a figure is reported."""
    mine = models[0]
    found = []
    if mine.counted.model != MODEL:
        found.append(f"This is a trial with stand-ins. No figure here is {MODEL}'s")
    if marked is None:
        found.append("The new answers are searched for content of the answer key before they are judged. --marked says "
                     "what was found, and stands alone if nothing was")
    found += [f"{task.run} {task.task_id}: our cost check did not let it start. It leaves every gap, and the 220 are "
              "not complete. Without its answer, give no average over all 220"
              for task in mine.counted.tasks.values() if task.lost and _whose(task) == "nobody"]
    found += [f"{about['run']} was marked by another state of our grader than the one in this checkout. So nothing "
              "here shows that one grader marked all of the runs"
              for about in mine.counted.runs if not grader_of(about, repo_root)["graded_by_this_tree"]]
    found += [f"{mine.label}: another model may have answered the first attempt at {task}. The retry has replaced it. "
              "Ask the owner" for task in mine.first.doubtful if task not in mine.counted.doubtful]
    # Of gpt-5.6-sol's runs in November no part's record is left. Nobody can settle that, so it stands last.
    without_records = tuple(f"{about['run']}: " for answers in models[1:] for about in answers.counted.runs
                            if not about["part_records"])
    return found + sorted(COMPARE.before_reporting([_as_in_the_gaps(answers.counted) for answers in models]),
                          key=lambda line: line.startswith(without_records))


# -- the document -----------------------------------------------------------------------------------------


def build(repo_root: Path, first: Iterable[str] = FIRST, retry: str | None = None, marked: list[str] | None = None,
          record: Path | None = None) -> dict[str, Any]:
    order = published_order(repo_root)
    head = COMPARE.task_list(repo_root / "batch-runner/experiments" / f"{HEAD}.yaml")
    first = tuple(first)
    if len(first) == 1 and (repo_root / COMPOSE.SPECS / f"{first[0]}.json").is_file():
        if retry is not None:
            COMPARE.refuse(f"{first[0]} is an entry of 220 tasks and brings its own retry run: --retry goes with runs")
        mine = read_entry(first[0], order, repo_root)
    else:
        mine = read_runs(first, retry, order, repo_root, record)
    if not mine.first.in_order or order[:len(head)] != head:
        COMPARE.refuse(f"the first runs do not hold their tasks in the order of {ASTRA}'s, in which the published "
                       "intervals are drawn: another order gives other intervals")
    if mine.counted.model != MODEL:
        mine = mine.labelled(f"{mine.counted.model} (stand-in)")
    closed = check_the_records(mine, head, repo_root, record)
    check_the_losses(mine)
    astra, sol = read_entry(ASTRA, order, repo_root), read_entry(SOL, order, repo_root)
    models = [mine, astra, sol]
    check_the_judge(mine.counted, (astra.counted, sol.counted), repo_root)
    again = named(marked, mine.counted)

    def scores(without: Iterable[str] = ()) -> dict[str, Any]:
        return {"averages": all_averages(models, head, without),
                "gaps": readings(mine.counted, astra.counted, sol.counted, head, closed, repo_root, without)}

    return {
        "schema_version": "a62-full220-readout-v1", "rules": RULES,
        "tasks": {"count": len(order), "ordered_task_ids_sha256": COMPARE.controls().ordered_task_ids_sha256(order)},
        "interval": {"draws": COMPARE.DRAWS, "seed": COMPARE.SEED, "low": f"{COMPARE.FROM_EACH_END}th smallest average",
                     "high": f"{COMPARE.FROM_EACH_END}th largest average"},
        "sides": [{"side": answers.label, "model": answers.counted.model, "runs": list(answers.counted.runs)}
                  for answers in models],
        "answer_key_closed_after_the_first_45": closed,
        "figures": GAPS,
        **scores(),
        "marked": again,
        "without_the_marked_tasks": scores(again) if again else None,
        "lost_tasks": lost_tasks(mine),
        "lost_tasks_of_the_others": {answers.label: without_a_score(answers.counted) for answers in (astra, sol)},
        "lost": {answers.label: COMPARE.describe(answers.counted)["lost"] for answers in models},
        "another_model_may_have_answered": {answers.label: list(answers.counted.doubtful) for answers in models},
        "used": {**used_by(mine), "answers_that_count": [
            {"model": answers.label, **used(answers.counted, order)} for answers in models]},
        "say_beside": beside(mine, head, closed),
        "before_reporting": before_reporting(models, again, repo_root),
        "per_task": [{"task_id": task, **{answers.label: _shown(answers.counted.tasks[task]) for answers in models}}
                     for task in order],
    }


def _shown(task: Any) -> str:
    return P2._fmt_h(task.score) if task.lost is None else _whose(task)


def _together(entries: list[dict[str, str]]) -> str:
    """Tasks with the same reason in one group, by their first eight characters."""
    groups: dict[str, list[str]] = {}
    for entry in entries:
        groups.setdefault(entry["reason"], []).append(entry["task_id"][:8])
    return "; ".join(f"{', '.join(tasks)} ({reason})" for reason, tasks in groups.items()) or "none"


def _amounts(amounts: dict[str, Any]) -> dict[str, str]:
    return {name: "two kinds of rates" if value is None else value for name, value in COMPARE._amounts(amounts).items()}


def report_scores(scores: dict[str, Any], without: str = "") -> None:
    P2._print_table(f"Averages{without} (a lost task leaves the first and counts 0 in the second)", [
        {"model": row["model"], "answers": row["answers"], "over": f"{row['over']} ({row['tasks']})",
         "with a score": row["with_a_score"], "of those": row["tasks_with_a_score"], "of all": row["all_tasks"],
         "of those, no mark as 0": row["unmarked_items_as_0"]["tasks_with_a_score"],
         "of all, no mark as 0": row["unmarked_items_as_0"]["all_tasks"]} for row in scores["averages"]],
        ["model", "answers", "over", "with a score", "of those", "of all", "of those, no mark as 0",
         "of all, no mark as 0"])
    for one in scores["gaps"].values():
        P2._print_table(f"{one['what']}{without}: {one['gap_is']}", [
            {"": name.split("_")[0], "over": over, **({"tasks": 0, "gap": "not computed"} if one["gaps"][name] is None
             else {"tasks": one["gaps"][name]["tasks"], "gap": one["gaps"][name]["gap"],
                   "95% interval": f"{one['gaps'][name]['low']} to {one['gaps'][name]['high']}"})}
            for name, over in GAPS.items()], ["", "over", "tasks", "gap", "95% interval"])
        print(f"-> {one['sentence']}")
        print(f"Left out of every line: {_together(one['left_out_of_every_figure'])}")
        print(f"Out of (a) and (c) as well: {_together(one['left_out_of_a_and_c'])}")
        print(f"Out of (b) and (d) as well: {_together(one['left_out_of_b_and_d'])}")


def report(document: dict[str, Any]) -> None:
    listed = document["tasks"]
    print(f"{listed['count']} tasks (digest of the list {listed['ordered_task_ids_sha256'][:12]}), rules of "
          f"{document['rules']}")
    for side in document["sides"]:
        print(f"{side['side']}: {', '.join(about['run'] for about in side['runs'])}")
    report_scores(document)
    if document["marked"]:
        report_scores(document["without_the_marked_tasks"],
                      f", once more without {', '.join(task[:8] for task in document['marked'])}")
    P2._print_table(f"Each task that {document['sides'][0]['side']} lost at first", [
        {"task": task["task_id"], "run": task["run"], "whose": task["whose"], "why": task["why"],
         "in the retry": "-" if task["retry"] is None else task["retry"]["score"] or
         f"lost again ({task['retry']['whose']}: {task['retry']['why']})"} for task in document["lost_tasks"]],
        ["task", "run", "whose", "why", "in the retry"])
    P2._print_table("Each task that the others have no score for, after their retry", [
        {"model": model, "task": task["task_id"], "run": task["run"], "whose": task["whose"], "why": task["why"]}
        for model, tasks in document["lost_tasks_of_the_others"].items() for task in tasks],
        ["model", "task", "run", "whose", "why"])
    P2._print_table("Tasks without a score, by whose loss (setup is counted with Azure's)", [
        {"answers": f"{label}'s", **lost} for label, lost in document["lost"].items()],
        ["answers", *dict.fromkeys(name for lost in document["lost"].values() for name in lost)])
    P2._print_table("Used per task started (minutes of the last attempt; booked dollars are not a bill)", [
        *({"answers": f"{one['model']}, the answers that count", **_amounts(one)}
          for one in document["used"]["answers_that_count"]),
        *({"answers": one["run"], **_amounts(one)} for one in document["used"]["by_run"])],
        ["answers", "tasks", "minutes", *(name.replace("_", " ") for name in COMPARE.TOKENS), "solving USD",
         "judging USD"])
    for one in (*document["used"]["answers_that_count"], *document["used"]["by_run"]):
        if one.get("tokens_not_computed"):
            least = one["tokens_per_task_at_least"] or {}
            print(f"{one.get('run') or one['model']}: tokens are not computed: {one['tokens_not_computed']}"
                  + ". Per task they are at least " * bool(least)
                  + ", ".join(f"{value:,} {name.replace('_', ' ')}" for name, value in least.items()))
    every = document["used"]["every_attempt"]
    print(f"{document['sides'][0]['side']}, every attempt: USD {every['booked_solving_usd']} booked for solving and "
          f"{every['booked_judging_usd']} for judging")
    print("\n== Say beside the figures")
    print("\n".join(f"- {line}" for line in document["say_beside"]))
    print(f"\n== Before reporting (a section without a file is one of {COMPARE.RULES})")
    print("\n".join(f"- {line}" for line in document["before_reporting"]) or "(nothing)")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--first", nargs="+", default=list(FIRST), metavar="RUN",
                        help="the runs of the first attempts, in order, or one committed entry of 220 tasks")
    parser.add_argument("--retry", default=None, metavar="RUN", help="the one run that solved the lost tasks again")
    parser.add_argument("--marked", nargs="*", default=None, metavar="TASK",
                        help="the new answers that hold content of the key; without a task: the search found none")
    parser.add_argument("--record", type=Path, default=None,
                        help="a folder with stage_readouts/ and controls_records/ of runs that are not committed yet")
    parser.add_argument("--json", type=Path, default=None, help="write the figures here")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    args = parser.parse_args(argv)
    document = COMPARE._public(build(args.repo_root, args.first, args.retry, args.marked, args.record))
    if args.json is not None:
        args.json.write_text(json.dumps(document, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    report(document)
    return 0


if __name__ == "__main__":
    sys.exit(main())
