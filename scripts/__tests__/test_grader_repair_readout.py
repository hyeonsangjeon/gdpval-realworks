"""scripts/grader_repair_readout.py and the list it reads, before any new mark exists.

* With no new mark it gives the published averages and gaps.
* A made-up set of repeats, one for each run, with the published rows at made-up marks: the new marks land on the
  listed answers and nowhere else. Every refusal.
* A line that is joined again follows the grading program's own rule.
* The list: the repaired choice of files shows a new file of exactly the answers that it names for that reason.

Nothing here is a result. Model-free and offline.
"""
from __future__ import annotations

import importlib.util
import json
import sys
from functools import lru_cache
from pathlib import Path
from types import SimpleNamespace

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
GRADES = REPO_ROOT / "data/grades"


def _load():
    spec = importlib.util.spec_from_file_location("grader_repair_readout", REPO_ROOT / "scripts/grader_repair_readout.py")
    sys.modules[spec.name] = module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


REPAIR = _load()
READ, COMPARE = REPAIR.READ, REPAIR.COMPARE
LISTED = REPAIR.the_list(REPO_ROOT)


@pytest.fixture(autouse=True)
def few_draws(monkeypatch):
    """The averages do not depend on the draws. The published intervals are held by test_a62_full220_readout.py."""
    monkeypatch.setattr(COMPARE, "DRAWS", 400)
    monkeypatch.setattr(COMPARE, "FROM_EACH_END", 10)
    READ._drawn.cache_clear()
    yield
    READ._drawn.cache_clear()


@lru_cache(maxsize=None)
def published(run: str) -> dict:
    (path,) = GRADES.glob(f"{run}__*.json")
    return json.loads(path.read_text(encoding="utf-8"))


def _averages(document: dict, which: str) -> dict:
    return {line["model"]: (line["tasks_with_a_score"], line["with_a_score"], line["all_tasks"])
            for line in document["averages"][which]}


PUBLISHED = {"gpt-5.6-sol": ("86.46", 213, "83.71"), "gpt-6-astra": ("84.49", 205, "78.73"),
             "gpt-6.2-astra": ("83.44", 215, "81.55")}


# -- the made-up repeats ----------------------------------------------------------------------


@pytest.fixture
def made(tmp_path, monkeypatch):
    """Writes made-up repeats: the published rows of the listed answers, each changed by ``change``."""

    def write(change=lambda row: row, whole=lambda grade: grade):
        rows = {}
        for run, config, _ceiling, revision, ordered in REPAIR.registered():
            ids = {answer["task_id"] for answer in LISTED["judged_again"] if answer["run"] == run}
            grade = published(run)
            grade = whole({**grade, "config_name": config, "run_status": "diagnostic", "grader_source_hash": "f" * 64,
                           "tasks": [change(dict(task)) for task in grade["tasks"] if task["task_id"] in ids]})
            folder = tmp_path / ordered / REPAIR.RUN_FOLDER
            folder.mkdir(parents=True, exist_ok=True)
            (folder / f"{run}__{config}__made-up.json").write_text(json.dumps(grade), encoding="utf-8")
            rows.update({(run, task["task_id"]): task for task in grade["tasks"]})
        return rows

    monkeypatch.setattr(REPAIR, "REPEATS", tmp_path)
    monkeypatch.setattr(Path, "relative_to", lambda self, *_other: self)
    return write


def _all_full_marks(row: dict) -> dict:
    return {**row, "error": None, "pct": 100.0, "pct_full_denominator": 100.0}


# -- the figures --------------------------------------------------------------------------------


def test_without_a_new_mark_it_gives_the_published_figures(monkeypatch, tmp_path):
    monkeypatch.setattr(REPAIR, "REPEATS", tmp_path)
    document = REPAIR.build(REPO_ROOT, unfinished=True)
    assert not document["finished"] and len(document["no_new_mark"]) == 68 and not document["judged_again"]
    assert _averages(document, "published") == _averages(document, "new_marks_alone") == PUBLISHED
    assert [gap["gaps"]["a"]["gap"] for gap in document["gaps"]["published"]] == ["-0.84", "-2.56", "-1.31"]
    assert [gap["gaps"]["a"]["tasks"] for gap in document["gaps"]["published"]] == [203, 208, 198]
    assert [gap["gaps"]["b"]["gap"] for gap in document["gaps"]["published"]] == ["+0.61", "-2.17", "-2.44"]
    # What the rules say about the lines that are joined again.
    rules = " ".join((REPO_ROOT / REPAIR.RULES).read_text(encoding="utf-8").split())
    after = _averages(document, "repaired")
    added = [f"{float(after[model][0]) - float(PUBLISHED[model][0]):.2f}" for model in PUBLISHED]
    assert len(document["joined_again"]) == 20 and "This concerns 20 of the 34 answers" in rules
    assert (f"it adds {added[0]} points for gpt-5.6-sol, {added[1]} for gpt-6-astra and {added[2]} for "
            "gpt-6.2-astra") in rules
    # What the rules foresee: the answers of the list that have no score or count as 0 today.
    low = {model: 0 for model in PUBLISHED}
    for answer in document["no_new_mark"]:
        low[REPAIR.ENTRIES[answer["entry"]]] += answer["published"] in (None, "0.00")
    assert low == {"gpt-5.6-sol": 3, "gpt-6-astra": 7, "gpt-6.2-astra": 3}
    none = [answer for answer in document["no_new_mark"] if answer["published"] is None]
    assert len(none) == 9 and "9 have no score and 4 count as 0" in rules
    rise = [f"{low[model] * float(average) / 220:.1f}" for model, (average, *_rest) in PUBLISHED.items()]
    assert (f"rise by {rise[0]} points for gpt-5.6-sol (3 answers), {rise[1]} for gpt-6-astra (7) and {rise[2]} for "
            "gpt-6.2-astra (3)") in rules
    more = [f"{scored + sum(REPAIR.ENTRIES[answer['entry']] == model for answer in none)} instead of {scored}"
            for model, (_average, scored, _all) in PUBLISHED.items()]
    assert f"up to {more[0]} for gpt-5.6-sol, {more[1]} for gpt-6-astra, and {more[2]} for gpt-6.2-astra" in rules


def test_the_same_marks_again_change_nothing(made):
    made()
    document = REPAIR.build(REPO_ROOT)
    assert document["finished"] and len(document["judged_again"]) == 68
    assert all(answer["published"] == answer["new"] for answer in document["judged_again"])
    assert _averages(document, "new_marks_alone") == PUBLISHED


def test_new_marks_land_on_the_listed_answers_alone(made):
    made(_all_full_marks)
    document = REPAIR.build(REPO_ROOT)
    order = READ.published_order(REPO_ROOT)
    for entry, model in REPAIR.ENTRIES.items():
        side = READ.read_entry(entry, order, REPO_ROOT).counted
        listed = {answer["task_id"] for answer in LISTED["judged_again"] if answer["entry"] == entry}
        scores = [10000 if name in listed else task.score for name, task in side.tasks.items()
                  if name in listed or task.score is not None]
        assert _averages(document, "new_marks_alone")[model][:2] == (
            COMPARE._average(scores, len(scores)), len(scores))


def test_an_answer_that_still_cannot_be_marked_counts_as_our_loss(made):
    lost = LISTED["judged_again"][0]

    def change(row):
        return {**row, "error": "all_items_score_excluded"} if row["task_id"] == lost["task_id"] else row

    made(change)
    document = REPAIR.build(REPO_ROOT)
    (answer,) = [a for a in document["judged_again"]
                 if (a["entry"], a["task_id"]) == (lost["entry"], lost["task_id"])]
    assert answer["new"] is None
    assert _averages(document, "new_marks_alone")[REPAIR.ENTRIES[lost["entry"]]][1] == 212


# -- what is refused ------------------------------------------------------------------------------


@pytest.mark.parametrize("whole, message", [
    (lambda grade: {**grade, "run_status": "partial"}, "not the finished grade of a part"),
    (lambda grade: {**grade, "run_status": "final"}, "not the finished grade of a part"),
    (lambda grade: {**grade, "tasks": [{**grade["tasks"][0], "error": "invalid_items"}, *grade["tasks"][1:]]},
     "broke off at"),
    (lambda grade: {**grade, "source_inference_revision": "0" * 40}, "not a grade of"),
    (lambda grade: {**grade, "tasks": grade["tasks"][:-1]}, "holds other tasks"),
    (lambda grade: {**grade, "grader_source_hash": grade["experiment_id"]}, "different grading programs"),
])
def test_a_repeat_that_is_not_the_registered_one_is_refused(made, whole, message):
    made(whole=whole)
    with pytest.raises(SystemExit, match=message):
        REPAIR.new_marks(LISTED, REPO_ROOT, unfinished=False)


def test_it_reads_a_finished_repeat_of_november():
    """The one thing that a made-up grade cannot show: what step 8 really writes for a part of a run."""
    (path,) = (GRADES / "_diagnostic").glob("*/_repeats/run-002/exp039_sol_next98__*.json")
    grade = json.loads(path.read_text(encoding="utf-8"))
    (config,) = [part for part in path.name.split("__") if part.startswith("exp039") and part != "exp039_sol_next98"]
    ids, ordered = [task["task_id"] for task in grade["tasks"]], path.parents[2].name
    read = lambda tasks: REPAIR.new_grade("exp039_sol_next98", config, grade["source_inference_revision"],  # noqa: E731
                                          ordered, tasks, REPO_ROOT, may_lack=False)
    REPAIR_FOLDER = REPAIR.RUN_FOLDER
    try:
        REPAIR.RUN_FOLDER = Path("_repeats/run-002")
        assert read(ids)[1]["tasks"] == grade["tasks"]
        with pytest.raises(SystemExit, match="holds other tasks"):
            read(ids[1:])
    finally:
        REPAIR.RUN_FOLDER = REPAIR_FOLDER


def test_a_run_that_stopped_at_its_ceiling_is_read_once_it_is_named(made):
    (run, *_rest), *_others = REPAIR.registered()
    made(whole=lambda grade: {**grade, "run_status": "partial", "tasks": grade["tasks"][:1]}
         if grade["experiment_id"] == run else grade)
    with pytest.raises(SystemExit, match="not the finished grade of a part"):
        REPAIR.new_marks(LISTED, REPO_ROOT, unfinished=False)
    document = REPAIR.build(REPO_ROOT, stopped=[run])
    assert document["finished"] and document["stopped_at_the_ceiling"] == [run]
    of_it = [answer for answer in LISTED["judged_again"] if answer["run"] == run]
    assert len(document["no_new_mark"]) == len(of_it) - 1 and {a["run"] for a in document["no_new_mark"]} == {run}
    assert _averages(document, "new_marks_alone") == PUBLISHED
    with pytest.raises(SystemExit, match="no repeat is registered"):
        REPAIR.new_marks(LISTED, REPO_ROOT, unfinished=False, stopped=["exp001"])


def test_a_missing_repeat_is_refused_unless_the_reading_says_that_it_is_unfinished(monkeypatch, tmp_path):
    monkeypatch.setattr(REPAIR, "REPEATS", tmp_path)
    monkeypatch.setattr(Path, "relative_to", lambda self, *_other: self)
    with pytest.raises(SystemExit, match="there has to be one"):
        REPAIR.new_marks(LISTED, REPO_ROOT, unfinished=False)
    assert REPAIR.new_marks(LISTED, REPO_ROOT, unfinished=True) == ({}, [])


# -- the line that is joined again ------------------------------------------------------------------


@pytest.mark.parametrize("marks, maximum, expected", [
    ([("pass", 5.0), ("partial", 2.0)], 5, 3.5), ([("pass", 5.0), ("fail", 0.0)], 5, 0.0),
    ([("partial", 4.0), ("fail", 0.5), ("pass", 5.0)], 5, 0.5), ([("pass", 2.0)], 2, 2.0)])
def test_marks_of_several_files_become_one(marks, maximum, expected):
    children = [{"verdict": verdict, "awarded_score": mark} for verdict, mark in marks]
    assert REPAIR.joined(children, maximum) == pytest.approx(expected)


def test_a_file_without_a_mark_is_not_joined():
    with pytest.raises(SystemExit, match="cannot be joined"):
        REPAIR.joined([{"verdict": "judge_error", "awarded_score": 0.0}], 5)


def test_it_joins_as_the_grading_program_does():
    """Every stored line over several files, of the 34 answers: the same rule gives the published mark."""
    seen = 0
    for answer in LISTED["only_helper_files_set_aside"]:
        (row,) = [task for task in published(answer["run"])["tasks"] if task["task_id"] == answer["task_id"]]
        for item in row["items"]:
            if item.get("child_grades") and not item["score_excluded"]:
                assert REPAIR.joined(item["child_grades"], item["max_score"]) == pytest.approx(item["awarded_score"])
                seen += 1
    assert seen >= 20


# -- the list ---------------------------------------------------------------------------------------


def _files(row: dict) -> tuple[set[str], list[str]]:
    chosen = row.get("selected_deliverables") or {}
    shown = {path for target in chosen.get("primary_targets") or [] for path in target["paths"]}
    return shown, [path for target in chosen.get("primary_targets") or [] for path in target["paths"]] + (
        chosen.get("support_artifacts") or []) + (chosen.get("reference_files_excluded") or [])


@pytest.mark.parametrize("entry", list(REPAIR.ENTRIES))
def test_the_repaired_choice_shows_a_new_file_of_exactly_the_listed_answers(entry):
    selector = READ.SSR._batch_runner_module("core.deliverable_selector")
    tasks = {task["task_id"]: task for task in json.loads(
        (REPO_ROOT / f"batch-runner/results/{entry}/report/report_data.json").read_text(encoding="utf-8"))["task_results"]}
    counted = READ.read_entry(entry, READ.published_order(REPO_ROOT), REPO_ROOT).counted.tasks
    more, fewer = set(), {}
    for (run, name), row in REPAIR.published_rows(entry, REPO_ROOT).items():
        was, files = _files(row)
        if counted[name].run != run or name.startswith("0818571f") or not files:
            continue
        chosen = selector.select_deliverables(
            task_id=name, deliverable_files=files, reference_file_urls=tasks[name].get("reference_file_urls") or [],
            instruction=tasks[name]["instruction"],
            rubric_items=[{"criterion": item["criterion"], "score": item["max_score"]} for item in row["items"]])
        now = {path for target in chosen.primary_targets for path in target.paths}
        if now - was:
            more.add(name)
        elif was - now:
            fewer[name] = sorted(was - now)
    assert more == {answer["task_id"] for answer in LISTED["judged_again"]
                    if answer["entry"] == entry and "files" in answer["because"]}
    again = {answer["task_id"] for answer in LISTED["judged_again"] if answer["entry"] == entry}
    assert {name: files for name, files in fewer.items() if name not in again} == {
        answer["task_id"]: answer["set_aside"] for answer in LISTED["only_helper_files_set_aside"]
        if answer["entry"] == entry}


def test_the_command_writes_what_it_prints(made, tmp_path, capsys, monkeypatch):
    made()
    target = tmp_path / "out.json"
    assert REPAIR.main(["--json", str(target)]) == 0
    document = json.loads(target.read_text(encoding="utf-8"))
    said = capsys.readouterr().out
    assert "no result yet" not in said
    for line in document["averages"]["repaired"]:
        assert f"{line['tasks_with_a_score']} over the {line['with_a_score']} tasks" in said
    assert all(gap["sentence"] in said for gap in document["gaps"]["repaired"])
    assert SimpleNamespace(**document).rules == REPAIR.RULES
