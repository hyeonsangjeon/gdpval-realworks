#!/usr/bin/env python3
"""Read the new scores of the six marked tasks beside the published figures.

It does what docs/astra-preregistration-amendment-17.md fixes in section 5.
Seven published answers of gpt-5.6-sol, to six tasks, hold content of the answer
key. exp063_sol_marked6 solves these tasks once more with the key closed. Once
its grade is in ``data/grades/``:

    python -I -B scripts/marked_tasks_readout.py --marked [TASK ...] [--record <folder>] [--json <file>]

It prints two tables, and with ``--json`` writes them as JSON:

* reading a: the six new scores beside the seven marked ones and the two other
  scores that this model got for these tasks through Codex with our setting.
  Beside each stand the points that got a verdict, the score with the other items
  as 0, and the files that our grader kept from the judge;
* readings b to f: the table of section 6 of the record
  (batch-runner/docs/run_records/answer_key_on_runner_20261225.md), as published
  and without the marked tasks, with one more column. There a new score stands
  in the place of each marked one.

Every column is worked out from the grades, in the same way. The averages are
exact. The lower bound is the one of scripts/astra_p2_readout.py and the interval
the one of scripts/compare_runs.py, with their seed and draws, over the tasks in
their published order.

**A new answer without a score** leaves the averages of the tasks with a score,
and its pair leaves the comparisons. Over all tasks it counts 0. The grade does
not say why a score is missing. scripts/compare_runs.py works out whose loss it
is, from the readout that scripts/sol_stage_readout.py writes and the run's own
records, and this script says it in the words of section 5. The records are looked
for in ``--record`` and then in the committed run records, as compare_runs.py does.

**A new answer that is marked too.** ``--marked`` names the tasks whose new
answers were found to hold content of the key, and stands alone when there is
none. Their scores stay in every reading, and one more column gives the readings
without these tasks, for both models.

**An answer that another model may have given** is shown in reading a and enters
no other: its task is left out for both models. Only the run's own records say so,
and one attempt that was handed to another model is enough, whichever attempt gave
the answer. Without a score there is nothing to leave out, so the task counts 0
over all tasks as above, and only that is said.

**f2986c1f in exp042's first attempts.** Azure refused that attempt, so there is
no marked score to replace. The task stays without a score, and counts 0 over all
tasks, whatever becomes of the new answer. The column without the marked tasks
leaves it out, as the record does.

It refuses a run without exactly one final grade of its registered tasks, in
order, by gpt-5.6-sol at max under its own config, and grades that were made with
another judge, prompt or version of the checklists. It calls no model and no
network, and changes no file but the ``--json`` one.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import sys
from collections.abc import Collection
from dataclasses import dataclass, replace
from fractions import Fraction
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_compare_runs():
    """scripts/compare_runs.py, by path: under ``python -I`` this folder is not importable."""
    key = "_marked_tasks_readout_compare_runs"
    if key not in sys.modules:
        spec = importlib.util.spec_from_file_location(key, REPO_ROOT / "scripts" / "compare_runs.py")
        module = importlib.util.module_from_spec(spec)
        # Its dataclasses resolve their (postponed) annotations through sys.modules.
        sys.modules[key] = module
        spec.loader.exec_module(module)
    return sys.modules[key]


#: The readers this script stands on: the interval, the composed entries with their grades, and the lower bound.
COMPARE = _load_compare_runs()
COMPOSE, P2 = COMPARE.COMPOSE, COMPARE.P2

RULES = "docs/astra-preregistration-amendment-17.md"
NEW = "exp063_sol_marked6"
EXP036, EXP037, EXP041, EXP051 = "exp036_sol_fixed5", "exp037_sol_first25", "exp041_sol_retry10", "exp051_sol_ctl25"
EXP039, EXP040 = "exp039_sol_next98", "exp040_sol_last97"
#: The two composed entries of 220 tasks, and December's runs, which hold the same 45 tasks in the same order.
SOL_220, ASTRA_220 = "exp042_sol_full220", "exp059_astra_full220"
SOL_DECEMBER, ASTRA_DECEMBER = ("exp049_sol_ctl20", EXP051), ("exp048_astra_head20", "exp050_astra_ext25")
ASTRA62 = "exp060_a62_head45"
#: exp036's first grade, made before a fault of our file picker was repaired. The record of 9 November replaced it.
REPLACED_GRADE = "src_814d56797e9fc3dc"

WELLS, PILLS = "02aa1805-c658-4069-8a6a-02dec146063a", "f2986c1f-2bbf-4b83-bc93-624a9d617f45"
#: The marked answers that each set of published scores counts: the task, and the run that wrote the answer.
NOVEMBER = {WELLS: EXP037, "0353ee0c-18b5-4ad3-88e8-e001d223e1d7": EXP037,
            "1d4672c8-b0a7-488f-905f-9ab4e25a19f7": EXP037, PILLS: EXP041}
DECEMBER = {"6dcae3f5-bf1c-48e0-8b4b-23e6486a934c": EXP051, "a74ead3b-f67d-4b1c-9116-f6bb81b29d4f": EXP051}
FIVE_TASKS = {WELLS: EXP036}
#: The same model's answers to these tasks through Codex with our setting that are not marked, for reading a. exp046
#: has one more, through GitHub Copilot with the web within reach. Amendment 17 leaves it out.
NOT_MARKED = {"6dcae3f5-bf1c-48e0-8b4b-23e6486a934c": EXP039, "a74ead3b-f67d-4b1c-9116-f6bb81b29d4f": EXP040}


@dataclass(frozen=True)
class Marked:
    """gpt-5.6-sol's scores in one set of published figures, and the marked answers among them."""

    rows: dict[str, Any]         # task -> its P2.Row, in the published order
    answers: dict[str, str]      # task -> the run that wrote the marked answer


@dataclass(frozen=True)
class Published:
    """The scores that the published figures count."""

    sol: Marked                  # exp042
    sol_first: Marked            # exp042's first attempts
    sol_december: Marked         # exp049 and exp051
    sol_five: Marked             # exp036
    astra: dict[str, Any]        # exp059
    astra_december: dict[str, Any]
    astra62: dict[str, Any]      # exp060


# -- the three columns ----------------------------------------------------------------------


def as_published(side: Marked) -> dict[str, Any]:
    return side.rows


def without_the_marked(side: Marked) -> dict[str, Any]:
    return {task: row for task, row in side.rows.items() if task not in side.answers}


def with_the_new(new: dict[str, Any], left_out: Collection[str] = ()) -> Callable[[Marked], dict[str, Any]]:
    """The new row in the place of each marked score, and no row where the task is in ``left_out``.

    Where a marked task has no score, there is none to replace, and nothing new to leave out.
    """
    def put_in(side: Marked) -> dict[str, Any]:
        replaced = {task for task, row in side.rows.items() if task in side.answers and row.judged}
        return {task: new[task] if task in replaced else row for task, row in side.rows.items()
                if not (task in replaced and task in left_out)}
    return put_in


# -- the figures ----------------------------------------------------------------------------


def _of(value: str, tasks: int) -> str:
    return f"{value} ({tasks} tasks)"


def of_scored(rows: dict[str, Any]) -> str:
    scores = [row.pct_h for row in rows.values() if row.judged]
    return _of(COMPARE._average(scores, len(scores)), len(scores))


def of_all(rows: dict[str, Any]) -> str:
    return _of(COMPARE._average([row.pct_h for row in rows.values() if row.judged], len(rows)), len(rows))


def pairs(mine: dict[str, Any], theirs: dict[str, Any]) -> tuple[int, ...]:
    """Mine minus theirs, in hundredths, on the tasks with a score for both, in the order of mine."""
    return tuple(difference for _task, difference in P2.pairs(mine, theirs, list(mine)))


def gap(mine: dict[str, Any], theirs: dict[str, Any]) -> str:
    differences = pairs(mine, theirs)
    return _of(COMPARE.signed(Fraction(sum(differences), 100 * len(differences))), len(differences))


def gap_over_all(mine: dict[str, Any], theirs: dict[str, Any]) -> str:
    """The same over every task that both sides hold, a task without a score as 0."""
    tasks = [task for task in mine if task in theirs]
    total = sum((mine[task].pct_h or 0) - (theirs[task].pct_h or 0) for task in tasks)
    return _of(COMPARE.signed(Fraction(total, 100 * len(tasks))), len(tasks))


@lru_cache(maxsize=None)
def _lower_bound(differences: tuple[int, ...]) -> str:
    return COMPARE.signed(P2.bootstrap_lb(list(differences))[1])


@lru_cache(maxsize=None)
def _interval(differences: tuple[int, ...]) -> str:
    drawn = COMPARE.gap(list(differences))
    return f"{drawn['low']} to {drawn['high']}"


def figures(published: Published, column: Callable[[Marked], dict[str, Any]]) -> list[tuple[str, str, str]]:
    """One column of the record's table, as (reading, figure, value)."""
    sol, first, december, five = (column(side) for side in (
        published.sol, published.sol_first, published.sol_december, published.sol_five))
    astra, astra_december, astra62 = published.astra, published.astra_december, published.astra62
    return [
        ("b", "exp042, average of the tasks with a score", of_scored(sol)),
        ("b", "exp042, average of all tasks, no score counted as 0", of_all(sol)),
        ("b", "exp042, first attempts, average of the tasks with a score", of_scored(first)),
        ("b", "exp042, first attempts, average of all tasks", of_all(first)),
        ("c", "exp059: gpt-6-astra minus gpt-5.6-sol", gap(astra, sol)),
        ("c", "its one-sided 95% lower bound", _lower_bound(pairs(astra, sol))),
        ("c", "its 95% interval", _interval(pairs(astra, sol))),
        ("c", "the same over all tasks, no score counted as 0", gap_over_all(astra, sol)),
        ("d", "Amendment 8, December: gpt-6-astra minus gpt-5.6-sol", gap(astra_december, december)),
        ("d", "its one-sided 95% lower bound", _lower_bound(pairs(astra_december, december))),
        ("e", "exp060: gpt-6.2-astra minus gpt-5.6-sol", gap(astra62, december)),
        ("e", "its 95% interval", _interval(pairs(astra62, december))),
        ("f", "exp036, average of the tasks with a score", of_scored(five)),
        ("f", "exp036, average of all five tasks", of_all(five)),
    ]


# -- the grades -----------------------------------------------------------------------------


def grade_of(run: str, repo_root: Path) -> tuple[Path, dict]:
    """The run's one final grade, checked as scripts/compose_full220.py checks a part's."""
    entry = COMPARE.controls().registered_run(run)
    found = [path for path in sorted((repo_root / COMPOSE.GRADES).glob(f"{run}__*.json"))
             if REPLACED_GRADE not in path.name]
    if len(found) != 1:
        COMPARE.refuse(f"{run} has {len(found) or 'no'} grade{'s' * (len(found) > 1)} in {COMPOSE.GRADES}, and a "
                       "reading takes its only one")
    grade = json.loads(found[0].read_text(encoding="utf-8"))
    model = COMPARE.controls().profile_for_model(entry.model).slug
    if problems := COMPOSE._grade_problems(entry, model, grade, found[0]):
        COMPARE.refuse("\n".join([f"{run} cannot be read:", *(f"  - {problem}" for problem in problems)]))
    return found[0], grade


def _composed(entry: str, repo_root: Path) -> tuple[dict[str, Any], dict[str, Any]]:
    """A composed entry's rows with its retry, and its first attempts': each from the grade of the run that counts.

    Both in the order of the first attempts, in which the published comparison of the 220 draws its tasks.
    """
    other = COMPOSE._read_other(entry, repo_root)
    with_retry, first = ({task["task_id"]: P2._grade_row(other.grades[task["stage"]][task["task_id"]])
                          for task in readout["tasks"]} for readout in (other.with_retry, other.first_attempt))
    return {task: with_retry[task] for task in first}, first


def _rows(grades: dict[str, dict], *runs: str) -> dict[str, Any]:
    return {task["task_id"]: P2._grade_row(task) for run in runs for task in grades[run]["tasks"]}


def read_published(repo_root: Path, grades: dict[str, dict]) -> Published:
    sol, sol_first = _composed(SOL_220, repo_root)
    astra, _first = _composed(ASTRA_220, repo_root)
    return Published(
        sol=Marked(sol, NOVEMBER), sol_first=Marked(sol_first, NOVEMBER),
        sol_december=Marked(_rows(grades, *SOL_DECEMBER), DECEMBER), sol_five=Marked(_rows(grades, EXP036), FIVE_TASKS),
        astra=astra, astra_december=_rows(grades, *ASTRA_DECEMBER), astra62=_rows(grades, ASTRA62))


def marked_scores(grades: dict[str, dict]) -> dict[tuple[str, str], Any]:
    """(task, run) -> the marked answer's row, for all seven."""
    return {(task, run): _rows(grades, run)[task]
            for answers in (FIVE_TASKS, NOVEMBER, DECEMBER) for task, run in answers.items()}


def answer(grade: dict, task_id: str) -> dict[str, Any]:
    """One answer in its grade: the score, what it rests on, and the files that our grader kept from the judge."""
    (task,) = [task for task in grade["tasks"] if task["task_id"] == task_id]
    row = P2._grade_row(task)
    return {
        "score": P2._fmt_h(row.pct_h) if row.judged else None,
        "points_with_a_verdict": f"{task['total_max']:g} of {float(row.full_max):g}" if row.judged else None,
        "score_with_the_other_items_as_0": (
            P2._fmt_h(P2.hundredths(task["pct_full_denominator"])) if row.judged else None),
        "kept_from_the_judge": list((task.get("selected_deliverables") or {}).get("support_artifacts") or []),
    }


def reading_a(grades: dict[str, dict], task_id: str) -> dict[str, dict[str, Any]]:
    """The new answer to a task, the marked ones, and the one that is not marked, each by the run that wrote it."""
    marked = dict.fromkeys(run for answers in (FIVE_TASKS, NOVEMBER, DECEMBER)
                           for task, run in answers.items() if task == task_id)
    return {"new": answer(grades[NEW], task_id),
            "marked": {run: answer(grades[run], task_id) for run in marked},
            "not_marked": {run: answer(grades[run], task_id) for task, run in NOT_MARKED.items() if task == task_id}}


def read_grades(repo_root: Path, runs: tuple[str, ...]) -> tuple[dict[str, Path], dict[str, dict]]:
    """The runs' grades. Refuses unless one judge gave them all, with one prompt and one version of the checklists."""
    paths, grades, judged = {}, {}, {}
    for run in runs:
        paths[run], grades[run] = grade_of(run, repo_root)
        judge = {name: value for name, value in grades[run]["judge"].items() if not name.startswith("config_")}
        judged.setdefault(json.dumps([judge, grades[run]["prompt"], grades[run]["rubric"]], sort_keys=True), run)
    if len(judged) != 1:
        COMPARE.refuse(f"{' and '.join(judged.values())} were not judged alike (judge, prompt or checklists differ): "
                       + " and ".join(judged))
    return paths, grades


#: Every run whose grade is read by itself. The two composed entries bring their own.
EARLIER = (EXP036, EXP037, EXP039, EXP040, EXP041, *SOL_DECEMBER, *ASTRA_DECEMBER, ASTRA62)


# -- what the grade does not say --------------------------------------------------------------

#: Whose loss it is in the words of section 5, by the words of scripts/compare_runs.py.
WHOSE = {"model": "the model's", "azure": "Azure's", "setup": "our setup's", "nobody": "our cost check's",
         "judge": "our grader's", "unknown": "not known yet"}
#: The endings that scripts/compare_runs.py tells by a section of another file.
WHY = {"grader": "it could not choose or open the files for the judge",
       "judge": "none of the items got a verdict",
       "no_cause": "it failed, and the job log names no cause of Azure's or of our setup's"}
#: The two refusals before an attempt that are not about money (section 4), by their codes in sol_batch_controls.
OUR_CHECKS = {
    "sol_batch_context_window_mismatch": "our check of the context window did not let it start",
    "sol_batch_gate_unverified": "our count of the money could not be read, so it was not started"}


def whose_loss(how: str, category: str | None) -> tuple[str, str]:
    """(Whose loss, how it was lost) for a key of LOSSES in scripts/compare_runs.py and the ending in the readout."""
    if category in OUR_CHECKS:
        return WHOSE["setup"], OUR_CHECKS[category]
    whose, why = COMPARE.LOSSES[how]
    return WHOSE[whose], WHY.get(how, why)


@dataclass(frozen=True)
class Ending:
    """What the readout and the run's own records say, by the rules of scripts/compare_runs.py."""

    lost: dict[str, tuple[str, str]]         # task without a score -> whose loss, and how it was lost
    another_model: tuple[str, ...]           # tasks with a score whose answer another model may have given
    to_settle: tuple[str, ...]               # what compare_runs.py wants settled first


def ending_of(run: str, tasks: list[str], repo_root: Path, record: Path | None) -> Ending | None:
    """None while the run's readout is neither in ``record`` nor committed."""
    found = COMPARE.find_record(f"stage_readouts/{run}.readout.json", repo_root, record)
    if not found:
        return None
    side = COMPARE.read_side([run], tasks, repo_root, record)
    ended = {row["task_id"]: row.get("error_category")
             for row in json.loads(found[0].read_text(encoding="utf-8"))["tasks"]}
    return Ending(lost={task: whose_loss(row.lost, ended[task]) for task, row in side.tasks.items() if row.lost},
                  another_model=tuple(task for task, row in side.tasks.items()
                                      if task in side.doubtful and row.score is not None),
                  # Amendment 17 has its own rule for an answer of another model.
                  to_settle=tuple(COMPARE.before_reporting([replace(side, doubtful=())])))


def named(short: list[str] | None, tasks: Collection[str]) -> tuple[str, ...] | None:
    """The tasks that ``--marked`` names, by their ids or the first eight characters; None when it was not given."""
    if short is None:
        return None
    found = {name: [task for task in tasks if name in (task, task[:8])] for name in short}
    if unknown := [name for name, matches in found.items() if not matches]:
        COMPARE.refuse(f"--marked {unknown[0]} is not one of {NEW}'s tasks")
    return tuple(task for task in tasks if [task] in found.values())


# -- the document -----------------------------------------------------------------------------


def without_a_score(task: str) -> str:
    """What a missing new score does to the readings."""
    if task in DECEMBER:
        return "Its pair leaves readings d and e, and no figure over all tasks here holds it"
    readings = "b, c and f" if task in FIVE_TASKS else "b and c"
    return (f"In readings {readings} it is in no average of the tasks with a score and in no comparison of them, and "
            "counts 0 over all tasks. Say so in the same sentence as such a figure")


def but_in_the_first_attempts(left_out: Collection[str]) -> str:
    """The one place where a task that is left out stays: exp042's first attempts have no score of it to replace."""
    return ", except that exp042's first attempts keep f2986c1f as published" if PILLS in left_out else ""


def before_reporting(new: dict[str, Any], grades: dict[str, dict], marked_again: tuple[str, ...] | None,
                     ending: Ending | None) -> list[str]:
    """What amendment 17 wants done or said with the scores."""
    if marked_again is None:
        found = ["First the new answers are searched for content of the answer key (section 6). --marked says what was "
                 "found, and stands alone if nothing was"]
    elif marked_again:
        found = [f"The new answers to {', '.join(marked_again)} are marked too (section 6). The last column is without "
                 f"these tasks, for both models{but_in_the_first_attempts(marked_again)}. Both columns are reported"]
    else:
        found = ["No new answer is marked (section 6). That does not prove that the earlier answers had read our files"]
    found += [
        "Each reading stands beside the published figure and never in its place. There is no threshold: P2b stays "
        "NO-GO and H1 stays shown false (section 5)",
        "One solve per task. Neither a fall nor a rise is the size of the key's effect (sections 5 and 7)",
    ]
    if ending is None:
        found.append("Whose loss a missing score is, and whether another model answered, is not known yet: the run's "
                     "readout is not there (--record)")
    for task, row in new.items():
        if not row.judged:
            whose, why = ending.lost[task] if ending else ("not known yet", row.grade_error)
            found.append(f"{task} has no new score. The loss: {whose} ({why}). {without_a_score(task)}")
    if ending:
        found += [f"Another model may have answered {task}. Its score is shown apart, and the readings leave the task "
                  f"out for both models{but_in_the_first_attempts([task])} (section 4)"
                  for task in ending.another_model]
        found += ending.to_settle
    if len(renderers := {json.dumps(grade["renderer_fingerprint"], sort_keys=True) for grade in grades.values()}) > 1:
        found.append("The runs' files were rendered by different versions, which is to be said beside the scores: "
                     + " and ".join(sorted(renderers)))
    return found


def build(repo_root: Path, marked_again: list[str] | None = None, record: Path | None = None) -> dict[str, Any]:
    paths, grades = read_grades(repo_root, (NEW, *EARLIER))
    published, new = read_published(repo_root, grades), _rows(grades, NEW)
    again, ending = named(marked_again, new), ending_of(NEW, list(new), repo_root, record)
    apart = ending.another_model if ending else ()
    columns = {"as_published": as_published, "without_the_marked_tasks": without_the_marked,
               "with_the_new_scores": with_the_new(new, apart)}
    if again:
        columns["and_without_the_new_marked_ones"] = with_the_new(new, {*apart, *again})
    worked_out = {name: figures(published, column) for name, column in columns.items()}
    return {
        "schema_version": "marked-tasks-readout-v1", "rules": f"{RULES}, section 5",
        "new_grade": {"run": NEW, "file": paths[NEW].name,
                      "sha256": hashlib.sha256(paths[NEW].read_bytes()).hexdigest()},
        "draws": {"seed": P2.SEED, "count": P2.RESAMPLES},
        "new_answers_marked_too": None if again is None else list(again),
        "another_model_may_have_answered": None if ending is None else list(apart),
        "tasks": [{"task_id": task, **reading_a(grades, task)} for task in new],
        "figures": [{"reading": rows[0][0], "figure": rows[0][1],
                     **{name: value for name, (_reading, _figure, value) in zip(worked_out, rows, strict=True)}}
                    for rows in zip(*worked_out.values(), strict=True)],
        "before_reporting": before_reporting(new, grades, again, ending),
    }


def report(document: dict[str, Any]) -> None:
    print(f"{document['new_grade']['file']}\nread by {document['rules']}")
    marked, doubtful = (document[name] or [] for name in ("new_answers_marked_too", "another_model_may_have_answered"))
    said = {task: "new" + ", marked too" * (task in marked) + ", perhaps another model's" * (task in doubtful)
            for task in (entry["task_id"] for entry in document["tasks"])}

    def shown(task: str, what: str, one: dict[str, Any]) -> dict[str, str]:
        return {"task": task, "answer": what, "score": one["score"] or "no score",
                "points with a verdict": one["points_with_a_verdict"] or "-",
                "other items as 0": one["score_with_the_other_items_as_0"] or "-",
                "kept from the judge": ", ".join(one["kept_from_the_judge"]) or "-"}

    P2._print_table("a. The six new scores beside the seven marked ones", [
        row for task in document["tasks"] for row in (
            shown(task["task_id"], said[task["task_id"]], task["new"]),
            *(shown(task["task_id"], f"{COMPOSE._short(run)}, {kind.replace('_', ' ')}", one)
              for kind in ("marked", "not_marked") for run, one in task[kind].items()))],
        ["task", "answer", "score", "points with a verdict", "other items as 0", "kept from the judge"])
    names = [name for name in document["figures"][0] if name not in ("reading", "figure")]
    P2._print_table("b to f. The published figures, and what they are with the new scores", [
        {"": row["reading"], "figure": row["figure"], **{name.replace("_", " "): row[name] for name in names}}
        for row in document["figures"]], ["", "figure", *(name.replace("_", " ") for name in names)])
    print("\n== Before reporting")
    print("\n".join(f"- {line}" for line in document["before_reporting"]))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--marked", nargs="*", default=None, metavar="TASK",
                        help="the new answers that hold content of the key; without a task: the search found none")
    parser.add_argument("--record", type=Path, default=None,
                        help="a folder with stage_readouts/ and controls_records/ of the run, if not committed yet")
    parser.add_argument("--json", type=Path, default=None, help="write the figures here")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    args = parser.parse_args(argv)
    document = build(args.repo_root, args.marked, args.record)
    if args.json is not None:
        args.json.write_text(json.dumps(document, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    report(document)
    return 0


if __name__ == "__main__":
    sys.exit(main())
