#!/usr/bin/env python3
"""Work out the 220 tasks of three models as the repaired grading program marks them.

It does what docs/grader-repair-20270102.md fixes, and was written before the first new mark. Once the twelve repeats
at run ordinal 3 are in ``data/grades/_diagnostic/``:

    python -I -B scripts/grader_repair_readout.py [--json <file>] [--stopped <run>]...

For gpt-5.6-sol (exp042), gpt-6-astra (exp059) and gpt-6.2-astra (exp065) it puts the new mark in the place of the
published one for the answers in ``list.json`` of the record, and keeps every other published mark. For the answers
that only lose helper files it joins the stored marks of the remaining files again, by the grading program's own rule.
It prints, and with ``--json`` writes:

* every answer that was judged again, with both marks;
* every answer with a line that was joined again, with both scores;
* the averages before and after, over the tasks with a score and over all 220, and once with the new marks alone;
* the three gaps before and after, each with its two-sided 95% interval and the one sentence that the rules allow.
  The gaps to gpt-5.6-sol leave out the four tasks whose answers hold content of the answer key;
* beside the gaps after the repair: items without a mark as 0, the first 45 tasks and the other 175 apart, and all of
  it once more without 0818571f, whose answers we do not open.

It calls no model and no network, and changes no file but the ``--json`` one. The published entries stay as they are.

**What it refuses.** A repeat that is missing, holds other tasks than its config pins, read another published revision,
broke off at a fault of the grading program, or was judged otherwise than the published grade (judge, instructions,
checklists). Repeats that were marked by different grading programs. Step 8 calls the finished grade of a part of a
run "diagnostic" and one that stopped at its ceiling "partial"; ``--stopped <run>`` names a run that is over although
it is partial or has no grade at all. Its answers without a new mark keep the published one and are named.
``--unfinished`` reads whatever is there and says that it is no result.
"""

from __future__ import annotations

import argparse
import dataclasses
import importlib.util
import json
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any, Iterable

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_readout():
    """scripts/a62_full220_readout.py, by path: under ``python -I`` this folder is not importable."""
    key = "_grader_repair_a62_full220_readout"
    if key not in sys.modules:
        spec = importlib.util.spec_from_file_location(key, REPO_ROOT / "scripts" / "a62_full220_readout.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules[key] = module
        spec.loader.exec_module(module)
    return sys.modules[key]


READ = _load_readout()
COMPARE, COMPOSE, P2 = READ.COMPARE, READ.COMPOSE, READ.P2

RULES = "docs/grader-repair-20270102.md"
RECORD = Path("batch-runner/docs/run_records/grader_repair_20270102")
LIST = RECORD / "list.json"
#: The three entries, in the order in which the tables name them, and the model of each.
ENTRIES = {"exp042_sol_full220": "gpt-5.6-sol", "exp059_astra_full220": "gpt-6-astra",
           "exp065_a62_full220": "gpt-6.2-astra"}
#: The gaps: (first, other, whether the four marked tasks of gpt-5.6-sol leave it).
GAPS = (("exp065_a62_full220", "exp059_astra_full220", False), ("exp065_a62_full220", "exp042_sol_full220", True),
        ("exp059_astra_full220", "exp042_sol_full220", True))
REPEATS = Path("data/grades/_diagnostic")
RUN_FOLDER = Path("_repeats/run-003")
#: What a grade row may say instead of a score when the grading itself went through (step8_grade.py).
SETTLED = frozenset({None, "", "all_items_score_excluded", "no_deliverables", "selection_error"})


def refuse(message: str) -> None:
    COMPARE.refuse(message)


def the_list(repo_root: Path) -> dict[str, Any]:
    return json.loads((repo_root / LIST).read_text(encoding="utf-8"))


def registered() -> tuple[tuple[str, str, str, str, str], ...]:
    """The twelve repeats as sol_batch_grading.py registers them."""
    return READ.SSR._batch_runner_module("sol_batch_grading").REPAIR_RUNS


# -- the new marks --------------------------------------------------------------------------------


def new_grade(run: str, config: str, revision: str, ordered: str, tasks: list[str], repo_root: Path,
              may_lack: bool) -> tuple[str, dict[str, Any]] | None:
    """The repeat's grade, by file name and content. ``may_lack``: answers, or the whole grade, may be missing."""
    folder = repo_root / REPEATS / ordered / RUN_FOLDER
    found = sorted(path for path in folder.glob("*.json") if f"__{config}__" in path.name)
    if not found and may_lack:
        return None
    if len(found) != 1:
        refuse(f"{run}: {len(found)} grades under {config} in {folder.relative_to(repo_root)}, and there has to be one")
    grade = json.loads(found[0].read_text(encoding="utf-8"))
    if grade.get("experiment_id") != run or grade.get("source_inference_revision") != revision:
        refuse(f"{found[0].name}: not a grade of {run} at {revision}")
    if grade.get("run_status") not in (("diagnostic", "partial") if may_lack else ("diagnostic",)):
        refuse(f"{found[0].name}: run_status is {grade.get('run_status')!r}, so it is not the finished grade of a part")
    held = [task["task_id"] for task in grade["tasks"]]
    if len(held) != len(set(held)) or not (set(held) <= set(tasks) if may_lack else set(held) == set(tasks)):
        refuse(f"{found[0].name}: holds other tasks than the list names for {run}")
    broken = [task["task_id"] for task in grade["tasks"] if task.get("error") not in SETTLED]
    if broken:
        refuse(f"{found[0].name}: the grading broke off at {broken[0]}")
    return found[0].name, grade


def new_marks(listed: dict[str, Any], repo_root: Path, unfinished: bool,
              stopped: Iterable[str] = ()) -> tuple[dict[tuple[str, str], dict], list]:
    """(run, task) -> its new grade row, and who marked each run."""
    wanted: dict[str, list[str]] = {}
    for answer in listed["judged_again"]:
        wanted.setdefault(answer["run"], []).append(answer["task_id"])
    runs = registered()
    if {run for run, *_rest in runs} != set(wanted):
        refuse(f"{LIST} and the registered repeats name different runs")
    if set(stopped) - set(wanted):
        refuse(f"no repeat is registered for {sorted(set(stopped) - set(wanted))[0]}")
    rows, graders, sources = {}, [], set()
    for run, config, _ceiling, revision, ordered in runs:
        read = new_grade(run, config, revision, ordered, wanted[run], repo_root, unfinished or run in stopped)
        if read is None:
            continue
        name, grade = read
        identity = READ.SSR.grader_identity(run, grade, (repo_root / "batch-runner").resolve())
        graders.append({"run": run, "grade": name, "identity": identity})
        sources.add(grade["grader_source_hash"])
        rows.update({(run, task["task_id"]): task for task in grade["tasks"]})
    if len(sources) > 1:
        refuse(f"the repeats were marked by {len(sources)} different grading programs")
    return rows, graders


# -- the line that is joined again ------------------------------------------------------------------


def joined(children: list[dict[str, Any]], maximum: float) -> float:
    """core/grader.py's ``blocking_min_else_mean``: the lowest mark when one file fails, else their average."""
    if any(child["verdict"] == "judge_error" or child.get("score_excluded") for child in children):
        refuse("a file without a mark cannot be joined again")
    parts = [max(0.0, min(1.0, child["awarded_score"] / maximum)) for child in children]
    return maximum * (min(parts) if any(child["verdict"] == "fail" for child in children)
                      else sum(parts) / len(parts))


def without_helpers(row: dict[str, Any], set_aside: list[str]) -> tuple[dict[str, Any], int]:
    """The published grade row with the marks of the set-aside files taken out, and in how many lines there were any."""
    gone, lines, change = set(set_aside), 0, 0.0
    for item in row["items"]:
        children = item.get("child_grades") or []
        kept = [child for child in children if not set(child["selected_paths"]) <= gone]
        if not children or len(kept) == len(children) or item.get("score_excluded"):
            continue
        if not kept:
            refuse(f"{row['task_id']}: every file of a line would be set aside")
        again = joined(kept, item["max_score"])
        if abs(joined(children, item["max_score"]) - item["awarded_score"]) > 1e-6:
            refuse(f"{row['task_id']}: the stored marks do not give the published one")
        lines += 1
        change += again - item["awarded_score"]
    if not lines:
        return row, lines
    awarded = row["total_awarded"] + change

    def percent(maximum: float) -> float:
        return round(max(0.0, min(100.0, awarded / maximum * 100.0)), 2) if maximum else 0.0

    return {**row, "total_awarded": awarded, "pct": percent(row["total_max"]),
            "pct_full_denominator": percent(row["total_max"] + (row.get("score_excluded_max") or 0))}, lines


# -- the three sides --------------------------------------------------------------------------------


def _marked(task: Any, row: dict[str, Any]) -> Any:
    """The side's task with the score of a grade row. A row that the grader could not mark leaves it lost to us."""
    read = P2._grade_row(row)
    if not read.judged:
        return dataclasses.replace(task, score=None, score_unmarked_as_0=None, lost="judge")
    return dataclasses.replace(task, score=read.pct_h, score_unmarked_as_0=P2.hundredths(row["pct_full_denominator"]),
                               lost=None)


def published_rows(entry: str, repo_root: Path) -> dict[tuple[str, str], dict[str, Any]]:
    other = COMPOSE._read_other(entry, repo_root)
    return {(run, name): row for run, rows in other.grades.items() for name, row in rows.items()}


def repaired(entry: str, side: Any, listed: dict[str, Any], rows: dict[tuple[str, str], dict],
             repo_root: Path) -> tuple[Any, Any, dict[str, list]]:
    """``side`` with the new marks, the same with the lines joined again as well, and what was done to it."""
    tasks, done = dict(side.tasks), {"judged_again": [], "no_new_mark": [], "joined_again": []}
    for answer in listed["judged_again"]:
        if answer["entry"] != entry:
            continue
        name = answer["task_id"]
        if tasks[name].run != answer["run"]:
            refuse(f"{entry} takes {name} from {tasks[name].run}, and the list names {answer['run']}")
        row = rows.get((answer["run"], name))
        if row is None:
            done["no_new_mark"].append({**answer, "published": _points(tasks[name].score)})
            continue
        new = _marked(tasks[name], row)
        done["judged_again"].append({**answer, "published": _points(tasks[name].score), "new": _points(new.score)})
        tasks[name] = new
    alone = dataclasses.replace(side, tasks=dict(tasks))
    stored = published_rows(entry, repo_root)
    for answer in listed["only_helper_files_set_aside"]:
        if answer["entry"] != entry:
            continue
        name = answer["task_id"]
        row, lines = without_helpers(stored[(answer["run"], name)], answer["set_aside"])
        if not lines or tasks[name].score is None:
            continue
        new = _marked(tasks[name], row)
        done["joined_again"].append({"entry": entry, "run": answer["run"], "task_id": name, "lines": lines,
                                     "published": _points(tasks[name].score), "new": _points(new.score)})
        tasks[name] = new
    return alone, dataclasses.replace(side, tasks=tasks), done


def _points(score: int | None) -> str | None:
    return None if score is None else f"{Decimal(score) / 100:.2f}"


# -- the readout -------------------------------------------------------------------------------------


def gaps_of(sides: dict[str, Any], head: list[str], beside: bool) -> list[dict[str, Any]]:
    """The three gaps, each with its sentence. ``beside``: with the figures that have to stand beside them."""
    found = []
    for first, other, without_marked in GAPS:
        out = tuple(READ.MARKED.NOVEMBER) if without_marked else ()
        figures = READ.figures(sides[first], sides[other], out, head)
        gap = {"first": ENTRIES[first], "other": ENTRIES[other], "without_the_marked_tasks": without_marked,
               "gaps": _plain({name: figures[name] for name in ("a", "b")}),
               "sentence": READ.sentence(ENTRIES[first], ENTRIES[other], figures, first == "exp065_a62_full220")}
        if beside:
            gap["beside"] = _plain({name: figures[name] for name in figures if name not in ("a", "b")})
            gap["without_0818571f"] = _plain(READ.figures(sides[first], sides[other], (*out, READ.NEVER_SEARCHED),
                                                          head))
        found.append(gap)
    return found


def _plain(figures: dict[str, dict | None]) -> dict[str, dict | None]:
    return {name: gap and {key: value for key, value in gap.items() if key != "_"} for name, gap in figures.items()}


def build(repo_root: Path, unfinished: bool = False, stopped: Iterable[str] = ()) -> dict[str, Any]:
    listed = the_list(repo_root)
    order = READ.published_order(repo_root)
    head = COMPARE.task_list(repo_root / "batch-runner/experiments" / f"{READ.HEAD}.yaml")
    rows, graders = new_marks(listed, repo_root, unfinished, stopped)
    before = {entry: dataclasses.replace(READ.read_entry(entry, order, repo_root).counted, label=model)
              for entry, model in ENTRIES.items()}
    judges = {READ._judge(about) for side in before.values() for about in side.runs}
    if {READ._judge(about["identity"]) for about in graders} - judges or len(judges) != 1:
        refuse("the repeats were not judged as the published grades were (judge, instructions or checklists differ)")
    alone, after, done = {}, {}, {"judged_again": [], "no_new_mark": [], "joined_again": []}
    for entry, side in before.items():
        alone[entry], after[entry], what = repaired(entry, side, listed, rows, repo_root)
        for name, lines in what.items():
            done[name] += lines

    def averages(sides: dict[str, Any]) -> list[dict[str, Any]]:
        rest = [name for name in order if name not in set(head)]
        return [{"entry": entry, "model": ENTRIES[entry], **READ.averages(side, list(side.tasks)),
                 "first_45": READ.averages(side, head), "other_175": READ.averages(side, rest)}
                for entry, side in sides.items()]

    return {"rules": RULES, "finished": not unfinished, "stopped_at_the_ceiling": sorted(stopped), "graders": graders,
            **done,
            "averages": {"published": averages(before), "new_marks_alone": averages(alone),
                         "repaired": averages(after)},
            "gaps": {"published": gaps_of(before, head, False), "repaired": gaps_of(after, head, True)}}


def report(document: dict[str, Any]) -> None:
    print("Answers judged again" if document["finished"] else "Answers judged again so far: this is no result yet")
    for answer in document["judged_again"]:
        print(f"  {ENTRIES[answer['entry']]:14} {answer['task_id'][:8]} {answer['published'] or 'no score':>8} -> "
              f"{answer['new'] or 'no score':>8}  {', '.join(answer['because'])}")
    for answer in document["no_new_mark"]:
        print(f"  {ENTRIES[answer['entry']]:14} {answer['task_id'][:8]} has no new mark and keeps its published one")
    print("Lines joined again without helper files")
    for answer in document["joined_again"]:
        print(f"  {ENTRIES[answer['entry']]:14} {answer['task_id'][:8]} {answer['published']:>8} -> {answer['new']:>8}")
    for which, words in (("published", "as published"), ("new_marks_alone", "with the new marks alone"),
                         ("repaired", "with the new marks and the lines joined again")):
        print(f"Averages {words}")
        for line in document["averages"][which]:
            first, rest = line["first_45"], line["other_175"]
            print(f"  {line['model']:14} {line['tasks_with_a_score']} over the {line['with_a_score']} tasks "
                  f"with a score, {line['all_tasks']} over all {line['tasks']} "
                  f"(first 45: {first['tasks_with_a_score']} over {first['with_a_score']}; "
                  f"other 175: {rest['tasks_with_a_score']} over {rest['with_a_score']})")
        for gap in document["gaps"].get(which, ()):
            print(f"  {gap['first']} minus {gap['other']}: {_said(gap['gaps'])}\n    {gap['sentence']}")
            if "beside" in gap:
                print(f"    beside it: {_said(gap['beside'])}\n    without 0818571f: "
                      f"{_said(gap['without_0818571f'])}")


FIGURES = {"a": "tasks with a score for both", "b": "a lost task as 0",
           "c": "tasks with a score for both, items without a mark as 0", "d": "both as 0",
           "a_first_45": "first 45", "a_other_175": "other 175"}


def _said(gaps: dict[str, dict | None]) -> str:
    return "; ".join(f"{FIGURES[name]} {gap['gap']} ({gap['low']} to {gap['high']}) over {gap['tasks']}"
                     for name, gap in gaps.items() if gap)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--json", type=Path)
    parser.add_argument("--unfinished", action="store_true")
    parser.add_argument("--stopped", action="append", default=[], metavar="RUN")
    options = parser.parse_args(argv)
    document = build(REPO_ROOT, options.unfinished, options.stopped)
    report(document)
    if options.json:
        options.json.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
