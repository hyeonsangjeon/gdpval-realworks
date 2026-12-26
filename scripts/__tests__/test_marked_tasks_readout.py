"""scripts/marked_tasks_readout.py: the readings that amendment 17 fixes in section 5.

* The proof: with the marked scores put in as if they were new it gives every published figure, and without the marked
  tasks every figure that the record of 25 December gives without them. Both columns are read from the record here.
* Made-up new scores, worked out by hand: the averages and gaps on the published scores, and every figure, the draws
  included, on a few made-up tasks.
* A made-up grade of exp063 through the whole script, with an answer that is marked too, one of another model and a
  missing score, and every refusal.
* What a missing score was lost on, from the committed records of two December runs.

Nothing here is a result of exp063. No test asks whether its real grade is there. Model-free and offline.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT = REPO_ROOT / "scripts/marked_tasks_readout.py"
RECORD = (REPO_ROOT / "batch-runner/docs/run_records/answer_key_on_runner_20261225.md").read_text("utf-8")
AMENDMENT = (REPO_ROOT / "docs/astra-preregistration-amendment-17.md").read_text("utf-8")


def _load():
    spec = importlib.util.spec_from_file_location("marked_tasks_readout", SCRIPT)
    sys.modules[spec.name] = module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


READ = _load()
VETERANS, INDICES, PILLS = (next(task for task in READ.NOVEMBER if task.startswith(short))
                            for short in ("0353ee0c", "1d4672c8", "f2986c1f"))
SURGEONS, LESSONS = READ.DECEMBER
#: The run's six tasks, in its order.
SIX = (LESSONS, SURGEONS, VETERANS, READ.WELLS, PILLS, INDICES)


def _row(task: str, score: str | None):
    """A made-up row; None is an answer without a score."""
    return READ.P2.Row(task, score is not None, None if score is None else READ.P2.hundredths(score),
                       grade_error=None if score is not None else "no_deliverables")


def _rows(scores: dict[str, str | None]) -> dict:
    return {task: _row(task, score) for task, score in scores.items()}


def _table(text: str, header: str) -> list[list[str]]:
    lines = text.splitlines()
    (start,) = [number for number, line in enumerate(lines) if line.startswith(header)]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


@pytest.fixture(scope="module")
def grades() -> dict[str, dict]:
    return READ.read_grades(REPO_ROOT, READ.EARLIER)[1]


@pytest.fixture(scope="module")
def published(grades):
    return READ.read_published(REPO_ROOT, grades)


def _column(published, column) -> dict[tuple[str, str], str]:
    rows = READ.figures(published, column)
    assert len({(reading, figure) for reading, figure, _value in rows}) == len(rows) == 14
    return {(reading, figure): value for reading, figure, value in rows}


# -- the proof -------------------------------------------------------------------------------


def test_the_marked_scores_as_if_new_give_every_published_figure(published, grades):
    record = _table(RECORD, "| Figure | As published |")
    assert [[figure, value] for _reading, figure, value in READ.figures(published, READ.as_published)] == [
        row[:2] for row in record]
    marked = READ.marked_scores(grades)
    assert len(marked) == 7
    # 02aa1805 has two marked answers and gets one new one. So each of the two is put in once.
    for wells, readings in ((READ.EXP037, "bcde"), (READ.EXP036, "f")):
        new = {task: marked[task, run] for task, run in {**READ.NOVEMBER, **READ.DECEMBER, READ.WELLS: wells}.items()}
        rows = READ.figures(published, READ.with_the_new(new))
        assert [[figure, value] for reading, figure, value in rows if reading in readings] == [
            row[:2] for row, (reading, _figure, _value) in zip(record, rows, strict=True) if reading in readings]


def test_without_the_marked_tasks_it_gives_every_figure_of_the_record(published):
    record = _table(RECORD, "| Figure | As published |")
    left = _column(published, READ.without_the_marked)
    assert [[figure, value] for (_reading, figure), value in left.items()] == [[row[0], row[2]] for row in record]
    # Six new answers without a score give the same, but over all tasks each of them counts 0.
    none = _column(published, READ.with_the_new({task: _row(task, None) for task in SIX}))
    over_all = {figure: value for (_reading, figure), value in none.items()
                if "all tasks" in figure or "all five tasks" in figure}
    assert {key: value for key, value in none.items() if key[1] not in over_all} == {
        key: value for key, value in left.items() if key[1] not in over_all}
    # 18,415.16 - 369.30 = 18,045.86. First attempts: 17,519.47 - 271.20 = 17,248.27. gpt-6-astra has 17,319.96.
    # exp036: 363.32 - 94.13 = 269.19.
    assert over_all == {
        "exp042, average of all tasks, no score counted as 0": "82.03 (220 tasks)",
        "exp042, first attempts, average of all tasks": "78.40 (220 tasks)",
        "the same over all tasks, no score counted as 0": "-3.30 (220 tasks)",
        "exp036, average of all five tasks": "53.84 (5 tasks)"}


def test_the_readings_carry_the_amendments_letters_and_tasks(published, grades):
    letters = {row[1]: row[0] for row in _table(AMENDMENT, "| | Reading | As published |")}
    named = {figure.removesuffix(", no score counted as 0"): reading
             for reading, figure, _value in READ.figures(published, READ.as_published)
             if not figure.startswith(("its ", "the same "))}
    assert {"The six new scores beside the seven marked ones": "a", **named} == letters
    # Section 2: the six tasks in the run's order, with the run and the score of every marked answer.
    marked = READ.marked_scores(grades)
    rows = _table(AMENDMENT, "| # | Task | What it is about |")
    assert tuple(row[1].strip("`") for row in rows) == SIX
    assert {(row[1].strip("`"), run, score) for row in rows for run, score in zip(
        row[3].split(", "), row[4].split(", "), strict=True)} == {
        (task, run[:6], READ.P2._fmt_h(answer.pct_h)) for (task, run), answer in marked.items()}


# -- made-up new scores, by hand ---------------------------------------------------------------


MADE_UP = {LESSONS: "50.00", SURGEONS: "60.00", VETERANS: None, READ.WELLS: "40.00", PILLS: "80.00", INDICES: "100.00"}
#: The averages and gaps with these scores, worked out by hand from the published sums.
BY_HAND = {
    # 213 scores, 18,415.16 together. Out: 98.54 + 98.76 + 73.90 + 98.10 = 369.30. In: 40 + 80 + 100 = 220.
    # 18,265.86 / 212 = 86.160, and / 220 = 83.027.
    ("b", "exp042, average of the tasks with a score"): "86.16 (212 tasks)",
    ("b", "exp042, average of all tasks, no score counted as 0"): "83.03 (220 tasks)",
    # 203 scores, 17,519.47 together. Out: 98.54 + 98.76 + 73.90 = 271.20. In: 40 + 100. The 80 of f2986c1f stays out.
    # 17,388.27 / 202 = 86.081, and / 220 = 79.038.
    ("b", "exp042, first attempts, average of the tasks with a score"): "86.08 (202 tasks)",
    ("b", "exp042, first attempts, average of all tasks"): "79.04 (220 tasks)",
    # 202 differences, -412.35 together. The one of 0353ee0c goes: 18.26 - 98.76 = -80.50. The others grow by what the
    # score loses: 98.54 - 40 = 58.54, 98.10 - 80 = 18.10 and 73.90 - 100 = -26.10. -281.31 / 201 = -1.3996.
    ("c", "exp059: gpt-6-astra minus gpt-5.6-sol"): "-1.40 (201 tasks)",
    # (17,319.96 - 18,265.86) / 220 = -4.2995.
    ("c", "the same over all tasks, no score counted as 0"): "-4.30 (220 tasks)",
    # 42 differences, 55.42 together. 92.52 - 60 = 32.52 and 95.88 - 50 = 45.88. 133.82 / 42 = 3.186.
    ("d", "Amendment 8, December: gpt-6-astra minus gpt-5.6-sol"): "+3.19 (42 tasks)",
    # 43 differences, -5.57 together, and the same two. 72.83 / 43 = 1.694.
    ("e", "exp060: gpt-6.2-astra minus gpt-5.6-sol"): "+1.69 (43 tasks)",
    # 4 scores, 363.32 together. 363.32 - 94.13 + 40 = 309.19, / 4 = 77.298, and / 5 = 61.838.
    ("f", "exp036, average of the tasks with a score"): "77.30 (4 tasks)",
    ("f", "exp036, average of all five tasks"): "61.84 (5 tasks)",
}


def test_made_up_scores_among_the_published_ones(published):
    rows = _column(published, READ.with_the_new(_rows(MADE_UP)))
    assert {key: rows[key] for key in BY_HAND} == BY_HAND
    assert [figure for key in rows if key not in BY_HAND for _reading, figure in [key]] == [
        "its one-sided 95% lower bound", "its 95% interval", "its one-sided 95% lower bound", "its 95% interval"]


#: The same without 02aa1805 and 6dcae3f5, as if their new answers were marked too. Both are gone for both models.
WITHOUT_TWO_BY_HAND = {
    # 18,265.86 - 40 = 18,225.86, / 211 = 86.378, and / 219 = 83.223.
    ("b", "exp042, average of the tasks with a score"): "86.38 (211 tasks)",
    ("b", "exp042, average of all tasks, no score counted as 0"): "83.22 (219 tasks)",
    # 17,388.27 - 40 = 17,348.27, / 201 = 86.310, and / 219 = 79.216.
    ("b", "exp042, first attempts, average of the tasks with a score"): "86.31 (201 tasks)",
    ("b", "exp042, first attempts, average of all tasks"): "79.22 (219 tasks)",
    # gpt-6-astra has 74.99 there. 74.99 - 40 = 34.99. -281.31 - 34.99 = -316.30, / 200 = -1.5815.
    ("c", "exp059: gpt-6-astra minus gpt-5.6-sol"): "-1.58 (200 tasks)",
    # 17,319.96 - 74.99 = 17,244.97. 17,244.97 - 18,225.86 = -980.89, / 219 = -4.479.
    ("c", "the same over all tasks, no score counted as 0"): "-4.48 (219 tasks)",
    # gpt-6-astra has 87.25 on 6dcae3f5: 133.82 - 27.25 = 106.57, / 41 = 2.599.
    ("d", "Amendment 8, December: gpt-6-astra minus gpt-5.6-sol"): "+2.60 (41 tasks)",
    # gpt-6.2-astra has 86.51: 72.83 - 26.51 = 46.32, / 42 = 1.103.
    ("e", "exp060: gpt-6.2-astra minus gpt-5.6-sol"): "+1.10 (42 tasks)",
    # 309.19 - 40 = 269.19, / 3 = 89.73, and / 4 = 67.298.
    ("f", "exp036, average of the tasks with a score"): "89.73 (3 tasks)",
    ("f", "exp036, average of all five tasks"): "67.30 (4 tasks)",
}


def test_the_readings_without_new_answers_that_are_marked_too(published):
    new = _rows(MADE_UP)
    rows = _column(published, READ.with_the_new(new, {READ.WELLS, SURGEONS}))
    assert {key: rows[key] for key in WITHOUT_TWO_BY_HAND} == WITHOUT_TWO_BY_HAND
    # All six out give the record's figures without the marked tasks. Only in the first attempts f2986c1f has no score
    # to replace, so it stays there as a 0: 17,519.47 - 271.20 = 17,248.27, / 217 = 79.485.
    out, left = _column(published, READ.with_the_new(new, SIX)), _column(published, READ.without_the_marked)
    one = ("b", "exp042, first attempts, average of all tasks")
    assert {**out, one: left[one]} == left and (out[one], left[one]) == ("79.49 (217 tasks)", "79.85 (216 tasks)")


def test_every_figure_by_hand_on_a_few_made_up_tasks():
    """Small enough for the bounds too. Where all differences are 10, every draw averages 10. Of two differences, 0 and
    10, a quarter of the draws averages 0, a quarter 10 and the rest 5."""
    sol = {READ.WELLS: "90", VETERANS: "90", INDICES: "90", PILLS: "90", "another": "50"}
    few = READ.Published(
        sol=READ.Marked(_rows(sol), READ.NOVEMBER),
        sol_first=READ.Marked(_rows({**sol, PILLS: None, "another": None}), READ.NOVEMBER),
        sol_december=READ.Marked(_rows({SURGEONS: "90", LESSONS: "90"}), READ.DECEMBER),
        sol_five=READ.Marked(_rows({READ.WELLS: "95", "another": "45", "a third": None}), READ.FIVE_TASKS),
        astra=_rows({**dict.fromkeys(sol, "70"), "another": "60"}),
        astra_december=_rows({SURGEONS: "70", LESSONS: "70"}), astra62=_rows({SURGEONS: "80", LESSONS: "80"}))
    new = _rows({READ.WELLS: "60", VETERANS: "60", INDICES: None, PILLS: "60", SURGEONS: "70", LESSONS: "60"})
    assert [value for _reading, _figure, value in READ.figures(few, READ.with_the_new(new))] == [
        "57.50 (4 tasks)",                  # (60 + 60 + 60 + 50) / 4
        "46.00 (5 tasks)",                  # 230 / 5
        "60.00 (2 tasks)",                  # f2986c1f had no score in the first attempts, and its new one stays out
        "24.00 (5 tasks)",                  # 120 / 5
        "+10.00 (4 tasks)",                 # 70 - 60 three times and 60 - 50; 1d4672c8 has no new score
        "+10.00",
        "+10.00 to +10.00",
        "+22.00 (5 tasks)",                 # (4 x 10 + 70 - 0) / 5
        "+5.00 (2 tasks)",                  # 70 - 70 and 70 - 60
        "+0.00",
        "+15.00 (2 tasks)",                 # 80 - 70 and 80 - 60
        "+10.00 to +20.00",
        "52.50 (2 tasks)",                  # (60 + 45) / 2
        "35.00 (3 tasks)"]                  # 105 / 3
    # The marked scores had pulled the first gap below 0: (-20 x 4 + 10) / 5.
    assert _column(few, READ.as_published)["c", "exp059: gpt-6-astra minus gpt-5.6-sol"] == "-14.00 (5 tasks)"


# -- the whole script ------------------------------------------------------------------------


REVISION = "63" * 20
GRADE = (f"{READ.NEW}__judge_gpt-5_6-sol__exp063_v2_sol_max__cfg_made_up__rubric_made_up__inference_{REVISION}"
         "__src_made_up__v2.2.json")


@pytest.fixture
def tree(tmp_path) -> Path:
    """A repository of links to the real one, without a grade of exp063."""
    root = tmp_path / "tree"
    grades = root / "data/grades"
    grades.mkdir(parents=True)
    (root / "batch-runner").symlink_to(REPO_ROOT / "batch-runner")
    for path in [REPO_ROOT / "data/grades/_composite", *(REPO_ROOT / "data/grades").glob("exp0*.json")]:
        if not path.name.startswith(READ.NEW):
            (grades / path.name).symlink_to(path)
    return root


def _made_up_grade(grades: dict[str, dict], scores: dict[str, str | None]) -> dict:
    """exp051's grade with exp063's name, tasks and scores. f2986c1f has a fifth of its points without a verdict, and
    our grader kept a file of it from the judge."""
    grade = json.loads(json.dumps({key: value for key, value in grades[READ.EXP051].items() if key != "tasks"}))
    tasks = [{"task_id": task, "pct": float(score or 0), "error": None if score else "no_deliverables",
              "total_max": 100.0, "score_excluded_max": 0.0, "pct_full_denominator": float(score or 0),
              "selected_deliverables": {"support_artifacts": []}} for task, score in scores.items()]
    for task in tasks:
        if task["task_id"] == PILLS and not task["error"]:
            task.update(total_max=80, score_excluded_max=20, pct_full_denominator=round(task["pct"] * 0.8, 2),
                        selected_deliverables={"support_artifacts": ["Notes.docx"]})
    return {**grade, "experiment_id": READ.NEW, "source_inference_revision": REVISION,
            "judge": {**grade["judge"], "config_name": "exp063_v2_sol_max", "config_hash": "made_up"}, "tasks": tasks}


def _write(tree: Path, grade: dict, name: str = GRADE) -> None:
    (tree / "data/grades" / name).write_text(json.dumps(grade), encoding="utf-8")


def test_a_made_up_grade_through_the_script(tree, tmp_path, grades, capsys):
    _write(tree, _made_up_grade(grades, MADE_UP))
    out = tmp_path / "out.json"
    assert READ.main(["--repo-root", str(tree), "--json", str(out)]) == 0
    document = json.loads(out.read_text("utf-8"))
    written = hashlib.sha256((tree / "data/grades" / GRADE).read_bytes()).hexdigest()
    assert document["new_grade"] == {"run": READ.NEW, "file": GRADE, "sha256": written}
    assert document["draws"] == {"seed": 20261217, "count": 100_000}
    assert [(task["task_id"], task["new"]["score"]) for task in document["tasks"]] == list(MADE_UP.items())

    def scores(kind: str) -> dict[str, dict[str, str]]:
        return {task["task_id"][:8]: {run: one["score"] for run, one in task[kind].items()} for task in document["tasks"]}

    assert scores("marked") == {
        "a74ead3b": {READ.EXP051: "95.88"}, "6dcae3f5": {READ.EXP051: "92.52"}, "0353ee0c": {READ.EXP037: "98.76"},
        "02aa1805": {READ.EXP036: "94.13", READ.EXP037: "98.54"}, "f2986c1f": {READ.EXP041: "98.10"},
        "1d4672c8": {READ.EXP037: "73.90"}}
    # The two scores of this model for these tasks that are not marked.
    assert {task: runs for task, runs in scores("not_marked").items() if runs} == {
        "a74ead3b": {READ.EXP040: "63.04"}, "6dcae3f5": {READ.EXP039: "90.36"}}
    assert (document["new_answers_marked_too"], document["another_model_may_have_answered"]) == (None, None)
    # The record's table, with one more column.
    assert [[row["figure"], row["as_published"], row["without_the_marked_tasks"]] for row in document["figures"]] == (
        _table(RECORD, "| Figure | As published |"))
    after = {(row["reading"], row["figure"]): row["with_the_new_scores"] for row in document["figures"]}
    assert {key: after[key] for key in BY_HAND} == BY_HAND
    first, beside, once, unknown, lost = document["before_reporting"]
    assert "First the new answers are searched for content of the answer key" in first
    assert "never in its place" in beside and "There is no threshold" in beside
    assert "Neither a fall nor a rise is the size of the key's effect" in once
    assert "is not known yet: the run's readout is not there" in unknown
    assert lost.startswith(f"{VETERANS} has no new score. The loss: not known yet (no_deliverables). In readings b and c")
    assert "counts 0 over all tasks" in lost
    printed = _printed(capsys.readouterr().out)
    # Reading a: the new answer, the marked ones, and the one that is not.
    for row in ([VETERANS, "new", "no score", "-", "-", "-"],
                [VETERANS, "exp037, marked", "98.76", "109 of 109", "98.76", "-"],
                [READ.WELLS, "new", "40.00", "100 of 100", "40.00", "-"],
                [READ.WELLS, "exp036, marked", "94.13", "86 of 86", "94.13", "-"],
                [READ.WELLS, "exp037, marked", "98.54", "79 of 86", "90.52", "-"],
                [LESSONS, "exp040, not marked", "63.04", "85 of 85", "63.04", "-"],
                [PILLS, "new", "80.00", "80 of 100", "64.00", "Notes.docx"],
                [INDICES, "exp037, marked", "73.90", "59 of 59", "73.90",
                 "NexVen_International_Correlation_Analysis.xlsx"]):
        assert row in printed, row
    # Readings b to f, each value under its own heading.
    assert ["", "figure", "as published", "without the marked tasks", "with the new scores"] in printed
    for row in (["b", "exp042, average of the tasks with a score", "86.46 (213 tasks)", "86.34 (209 tasks)",
                 "86.16 (212 tasks)"],
                ["d", "Amendment 8, December: gpt-6-astra minus gpt-5.6-sol", "+1.32 (42 tasks)", "+2.52 (40 tasks)",
                 "+3.19 (42 tasks)"]):
        assert row in printed, row
    assert all([f"- {line}"] in printed for line in document["before_reporting"])


def _printed(out: str) -> list[list[str]]:
    return [[cell.strip() for cell in line.split(" | ")] if " | " in line else [line] for line in out.splitlines()]


def _before(grades: dict[str, dict], scores: dict[str, str | None], again=(), ending=None, change=None) -> list[str]:
    grade = _made_up_grade(grades, scores)
    if change is not None:
        change(grade)
    new = {task["task_id"]: READ.P2._grade_row(task) for task in grade["tasks"]}
    return READ.before_reporting(new, {**grades, READ.NEW: grade}, again, ending)


def test_another_rendering_is_said_beside_the_scores(grades):
    whole, ending = {**MADE_UP, VETERANS: "70.00"}, READ.Ending({}, (), ())
    assert len(_before(grades, whole, ending=ending)) == 3
    (said,) = _before(grades, whole, ending=ending, change=lambda grade: grade.update(
        renderer_fingerprint={"libreoffice_version": "another"}))[3:]
    assert said.startswith("The runs' files were rendered by different versions")


@pytest.mark.parametrize("task, where", [
    (SURGEONS, "Its pair leaves readings d and e, and no figure over all tasks here holds it"),
    (LESSONS, "Its pair leaves readings d and e, and no figure over all tasks here holds it"),
    (PILLS, "In readings b and c it is in no average"), (READ.WELLS, "In readings b, c and f it is in no average")])
def test_a_missing_score_is_told_with_its_loss_and_what_it_does_to_the_readings(published, grades, task, where):
    scores = {**{name: score or "70.00" for name, score in MADE_UP.items()}, task: None}
    ending = READ.Ending({task: ("azure", "Azure or the connection failed")}, (), ("something to settle",))
    line, settle = _before(grades, scores, ending=ending)[3:]
    assert line.startswith(f"{task} has no new score. The loss: azure (Azure or the connection failed). {where}")
    assert settle == "something to settle"
    # And it is so: the new score of a December task is in no figure over all tasks.
    lost, scored = (READ.with_the_new(_rows(given)) for given in (scores, {**scores, task: "70.00"}))
    moves = [READ.of_all(lost(side)) != READ.of_all(scored(side)) for side in (published.sol, published.sol_five)]
    assert moves == [task in READ.NOVEMBER, task in READ.FIVE_TASKS] and any(moves) is ("counts 0" in line)


def test_whose_loss_it_is_comes_from_the_runs_own_records(grades):
    """On December's committed runs: Azure ended a task of one, and the content filter one of the other."""
    for run, short, loss in ((READ.ASTRA_DECEMBER[0], "be830ca0", ("azure", "Azure or the connection failed")),
                             (READ.EXP051, "4c18ebae", ("model", "the content filter stopped it"))):
        ending = READ.ending_of(run, [task["task_id"] for task in grades[run]["tasks"]], REPO_ROOT, None)
        assert {task[:8]: found for task, found in ending.lost.items()} == {short: loss}
        assert (ending.another_model, ending.to_settle) == ((), ())


def test_an_answer_that_is_marked_too_and_one_of_another_model(tree, tmp_path, grades, monkeypatch, capsys):
    """The scores of 02aa1805 and 6dcae3f5 are the ones that WITHOUT_TWO_BY_HAND takes out."""
    _write(tree, _made_up_grade(grades, MADE_UP))
    out = tmp_path / "out.json"

    def run(*marked: str) -> dict:
        assert READ.main(["--repo-root", str(tree), "--json", str(out), "--marked", *marked]) == 0
        return json.loads(out.read_text("utf-8"))

    def column(document: dict, name: str) -> dict[tuple[str, str], str]:
        return {(row["reading"], row["figure"]): row[name] for row in document["figures"]}

    # The search found nothing: that is said, and there is no further column.
    document = run()
    assert document["new_answers_marked_too"] == [] and len(document["figures"][0]) == 5
    assert document["before_reporting"][0].startswith("No new answer is marked (section 6).")
    # Two are marked too: both columns are there. The ids or their first eight characters name them.
    document = run(READ.WELLS[:8], SURGEONS)
    assert document["new_answers_marked_too"] == [SURGEONS, READ.WELLS]
    both = [column(document, name) for name in ("with_the_new_scores", "and_without_the_new_marked_ones")]
    assert [{key: rows[key] for key in BY_HAND} for rows in both] == [BY_HAND, WITHOUT_TWO_BY_HAND]
    printed = _printed(capsys.readouterr().out)
    assert [READ.WELLS, "new, marked too", "40.00", "100 of 100", "40.00", "-"] in printed
    assert ["d", "Amendment 8, December: gpt-6-astra minus gpt-5.6-sol", "+1.32 (42 tasks)", "+2.52 (40 tasks)",
            "+3.19 (42 tasks)", "+2.60 (41 tasks)"] in printed
    # Another model may have answered one: it enters no reading, whether it is marked or not.
    monkeypatch.setattr(READ, "ending_of", lambda *_args: READ.Ending(
        {VETERANS: ("model", "it handed in no file")}, (READ.WELLS,), ()))
    document = run(SURGEONS)
    assert document["another_model_may_have_answered"] == [READ.WELLS]
    new, left = (column(document, name) for name in ("with_the_new_scores", "and_without_the_new_marked_ones"))
    assert {key: left[key] for key in BY_HAND} == WITHOUT_TWO_BY_HAND
    assert {key: new[key] for key in BY_HAND} == {key: (BY_HAND if key[0] in "de" else WITHOUT_TWO_BY_HAND)[key]
                                                  for key in BY_HAND}
    assert any(line.startswith(f"Another model may have answered {READ.WELLS}.") for line in document["before_reporting"])
    assert [READ.WELLS, "new, perhaps another model's", "40.00", "100 of 100", "40.00", "-"] in _printed(
        capsys.readouterr().out)
    with pytest.raises(SystemExit, match="--marked 2696757c is not one of exp063_sol_marked6's tasks"):
        run("2696757c")


def test_without_a_grade_of_the_run_it_says_so(tree):
    """As the command that stands in the script, so that it is loaded alone."""
    result = subprocess.run([sys.executable, "-I", "-B", str(SCRIPT), "--repo-root", str(tree)], capture_output=True,
                            text=True, check=False)
    assert (result.returncode, result.stdout) == (1, "")
    assert result.stderr.startswith(f"{READ.NEW} has no grade in data/grades")


def _another_prompt(grade: dict) -> None:
    grade["prompt"] = {**grade["prompt"], "version": "v3"}


def _another_way_to_look(grade: dict) -> None:
    grade["judge"]["perception"]["visual"]["reasoning_effort"] = "low"


def _another_checklist(grade: dict) -> None:
    grade["rubric"]["commit_sha"] = "0" * 40


@pytest.mark.parametrize("change, says", [
    (lambda grade: grade.update(run_status="partial"), "its grade is partial, not final"),
    (lambda grade: grade["tasks"].reverse(), "does not hold its 6 registered tasks in order"),
    (lambda grade: grade["tasks"].pop(), "does not hold its 6 registered tasks in order"),
    (lambda grade: grade["judge"].update(model="gpt-6.3-astra"), "not by gpt-5.6-sol at max"),
    (lambda grade: grade["judge"].update(config_name="exp051_v2_sol_max"), "graded under config exp051_v2_sol_max"),
    (_another_prompt, "were not judged alike"),
    (_another_way_to_look, "were not judged alike"),
    (_another_checklist, "were not judged alike"),
], ids=["not_final", "another_order", "one_missing", "another_judge", "another_config", "another_prompt",
        "another_way_to_look", "another_checklist"])
def test_it_refuses_a_grade_that_is_not_the_registered_one(tree, grades, change, says):
    grade = _made_up_grade(grades, MADE_UP)
    change(grade)
    _write(tree, grade)
    with pytest.raises(SystemExit, match=says):
        READ.build(tree)


def test_it_refuses_a_second_grade(tree, grades):
    for name in (GRADE, GRADE.replace("src_made_up", "src_again")):
        _write(tree, _made_up_grade(grades, MADE_UP), name)
    with pytest.raises(SystemExit, match="has 2 grades in data/grades, and a reading takes its only one"):
        READ.build(tree)


def test_the_amendment_names_the_script_and_its_proof():
    flat = " ".join(AMENDMENT.split())
    assert ("`scripts/marked_tasks_readout.py` works the readings out from the published grades. It goes on main before "
            "the run is sent.") in flat
    assert "`scripts/__tests__/test_marked_tasks_readout.py`" in flat
    assert READ.RULES == "docs/astra-preregistration-amendment-17.md"
