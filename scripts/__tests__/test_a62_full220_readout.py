"""scripts/a62_full220_readout.py: gpt-6.2-astra's 220 and its gaps, before any new score exists.

* The proof: with gpt-6-astra's published runs in the place of gpt-6.2-astra's it gives gpt-6-astra's published gaps to
  gpt-5.6-sol: -2.04 over 202 tasks, -3.11 over 213, -1.31 over 198 without the four marked tasks and -1.84 over 201
  with the new scores of exp063. On the first 45 tasks it gives every gap that exp060's report has published. The
  figures are read from the records here.
* The sentences, word for word, with what has to stand in the same sentence.
* A made-up gpt-6.2-astra 220: the real exp060, and three made-up runs that hold gpt-6-astra's answers to the other
  tasks, each 3 points lower. It goes through the whole script, with marked answers, one of another model, and every
  refusal.
* The retry round as it is registered, exp064_a62_retry: with made-up answers under its own list, run file, grading
  config and registry entry the script takes it as the retry run.

Nothing here is a result of gpt-6.2-astra on the 175 tasks. No test asks whether its real runs are there. Model-free
and offline.
"""
from __future__ import annotations

import contextlib
import dataclasses
import importlib.util
import json
import sys
from decimal import Decimal
from fractions import Fraction
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT = REPO_ROOT / "scripts/a62_full220_readout.py"
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"


def _load():
    spec = importlib.util.spec_from_file_location("a62_full220_readout", SCRIPT)
    sys.modules[spec.name] = module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


READ = _load()
COMPARE, MARKED, P2 = READ.COMPARE, READ.MARKED, READ.P2
CONTROLS = COMPARE.controls()
GRADING = READ.SSR._batch_runner_module("sol_batch_grading")
ORDER = READ.published_order(REPO_ROOT)
HEAD = COMPARE.task_list(REPO_ROOT / "batch-runner/experiments" / f"{READ.HEAD}.yaml")
ASTRA_FIRST = ("exp048_astra_head20", "exp050_astra_ext25", "exp052_astra_rest88", "exp053_astra_rest87")
ASTRA_RETRY = "exp056_astra_retry"
VETERANS = next(task for task in MARKED.NOVEMBER if task.startswith("0353ee0c"))
#: The two registries as they are, before a fixture below puts made-up runs in.
REGISTERED, APPROVED = CONTROLS.RUNS, GRADING.APPROVALS
#: The published draws, as the script has them, before a fixture below asks for fewer.
FULL = COMPARE.DRAWS, COMPARE.FROM_EACH_END


def _flat(name: str) -> str:
    return " ".join((RECORDS / name).read_text("utf-8").split())


def _table(name: str, header: str) -> list[list[str]]:
    lines = (RECORDS / name).read_text("utf-8").splitlines()
    (start,) = [number for number, line in enumerate(lines) if line.startswith(header)]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


def _shown(figure: dict) -> tuple[int, str, str]:
    return figure["tasks"], figure["gap"], f"{figure['low']} to {figure['high']}"


def _of_27_december() -> list[tuple[str, str]]:
    """gpt-6-astra minus gpt-5.6-sol in the table of 27 December, with its 95% interval: as published, without the
    marked tasks, with the new scores, and with these but without 0353ee0c."""
    rows = _table("marked6_readout_20261227.md", "| Figure | As published |")
    names = [row[0] for row in rows]
    start = names.index("exp059: gpt-6-astra minus gpt-5.6-sol")
    assert names[start + 2] == "its 95% interval"
    return list(zip(rows[start][1:], rows[start + 2][1:], strict=True))


@pytest.fixture
def full_draws_for(monkeypatch):
    """All published draws for the gaps over so many tasks, and a hundred for the others, whose interval no test
    here compares."""
    def only(*counts: int) -> None:
        def drawn(differences: tuple[int, ...]) -> dict | None:
            draws, from_each_end = FULL if len(differences) in counts else (100, 3)
            monkeypatch.setattr(COMPARE, "DRAWS", draws)
            monkeypatch.setattr(COMPARE, "FROM_EACH_END", from_each_end)
            return COMPARE.gap(list(differences))
        monkeypatch.setattr(READ, "_drawn", drawn)
    return only


@pytest.fixture(scope="module")
def astra():
    return READ.read_entry(READ.ASTRA, ORDER, REPO_ROOT)


@pytest.fixture(scope="module")
def sol():
    return READ.read_entry(READ.SOL, ORDER, REPO_ROOT)


# -- the proof -------------------------------------------------------------------------------


def test_with_every_task_it_gives_gpt_6_astras_published_gaps(astra, sol, full_draws_for):
    full_draws_for(202)
    gaps = READ.figures(astra.counted, sol.counted, (), HEAD)
    record = _flat("astra220_readout_20261224.md")
    assert _shown(gaps["a"]) == (202, "-2.04", "-3.67 to -0.59")
    assert "a 95% interval for the -2.04: from -3.67 to -0.59." in record
    assert gaps["a"]["exact"]["gap"] == "-8247/4040"                     # as in the entry's own file
    # All 220 without the seven zeros of our grader: section 9 of the record, which has no interval for it.
    assert _shown(gaps["b"])[:2] == (213, "-3.11")
    assert ("On the 213 that remain, with every other task without a score as 0, gpt-6-astra averages 81.31 and "
            "gpt-5.6-sol 84.42. The difference is -3.11 and not -4.98.") in record
    # The two groups of tasks apart: the same section.
    assert [_shown(gaps[name])[:2] for name in ("a_first_45", "a_other_175")] == [(45, "+1.47"), (157, "-3.05")]
    assert ("On the 45 tasks of the earlier test it is 1.47 points ahead of gpt-5.6-sol's November answers, and on the "
            "other 157 it is 3.05 behind.") in record


def test_without_the_marked_tasks_and_with_the_new_scores_it_gives_the_published_figures(astra, sol, full_draws_for):
    full_draws_for(198, 201, 200, 197)
    found = READ.readings(astra.counted, astra.counted, sol.counted, HEAD, False, REPO_ROOT)
    published = _of_27_december()

    def of(name: str) -> tuple[str, str]:
        tasks, gap, interval = _shown(found[name]["gaps"]["a"])
        return f"{gap} ({tasks} tasks)", interval

    assert of("second") == published[1] == ("-1.31 (198 tasks)", "-2.67 to -0.09")
    assert of("second_with_new_scores") == published[2] == ("-1.84 (201 tasks)", "-3.37 to -0.48")
    without_the_guide = found["second_with_new_scores_without_0353ee0c"]
    assert of("second_with_new_scores_without_0353ee0c") == published[3] == ("-1.53 (200 tasks)", "-2.91 to -0.27")
    assert [_shown(without_the_guide["gaps"][name])[:2] for name in ("a_first_45", "a_other_175")] == [
        (45, "+1.47"), (155, "-2.40")]
    assert {entry["task_id"][:8]: entry["reason"] for entry in without_the_guide["left_out_of_every_figure"]} == {
        "0353ee0c": "a looser reading of one rule would mark gpt-5.6-sol's new answer too",
        "f2986c1f": "gpt-5.6-sol's answer holds content of the answer key, and exp063_sol_marked6 has no score for it"}
    # -260.08 over the 198. On 0818571f it is 19.64 against 88.73: -260.08 + 69.09 = -190.99, / 197 = -0.969.
    assert _shown(found["second_without_0818571f"]["gaps"]["a"]) == (197, "-0.97", "-2.09 to +0.12")
    # (b) by hand. gpt-6-astra has 17,319.96 points on the 220, and 18.26 + 74.99 + 55.90 + 67.88 = 217.03 of them on
    # the four. gpt-5.6-sol has 18,415.16, 369.30 of them on the four and 433.62 on the five that only gpt-6-astra got
    # no score for from our grader. 17,102.93 - 17,612.24 = -509.31, / 209 = -2.437. Without 0818571f: -440.22 / 208.
    # With the new scores: 90.17 + 82.71 + 98.98 = 271.86 and gpt-6-astra's 161.13 come back: -620.04 / 212 = -2.925.
    assert [_shown(found[name]["gaps"]["b"])[:2] for name in (
        "second", "second_without_0818571f", "second_with_new_scores")] == [
        (209, "-2.44"), (208, "-2.12"), (212, "-2.92")]
    # On the 45 no marked task counts for November's answers, and on the others it is 2.13 behind over 153.
    assert [_shown(found["second"]["gaps"][name])[:2] for name in ("a_first_45", "a_other_175")] == [
        (45, "+1.47"), (153, "-2.13")]
    assert "Without them it is 2.13 behind over 153." in _flat("astra220_readout_20261224.md")
    # The entry against itself: no difference on any task.
    assert {_shown(figure)[1:] for figure in found["main"]["gaps"].values()} == {("+0.00", "+0.00 to +0.00")}
    # Four tasks leave the second gap for both models, one leaves the one with new scores, and each says why.
    assert {entry["task_id"] for entry in found["second"]["left_out_of_every_figure"]} == set(MARKED.NOVEMBER)
    assert found["second_with_new_scores"]["left_out_of_every_figure"] == [
        {"task_id": MARKED.PILLS, "reason": "gpt-5.6-sol's answer holds content of the answer key, and "
                                            "exp063_sol_marked6 has no score for it"}]
    assert {"task_id": READ.NEVER_SEARCHED, "reason": READ.NOT_SEARCHED} in (
        found["second_without_0818571f"]["left_out_of_every_figure"])


def test_a_task_that_is_left_out_leaves_the_new_scores_too(astra, sol, full_draws_for):
    """The record of 27 December gives the figure with the new scores once more without the guide for veterans."""
    renewed, no_new_score = READ.with_new_scores(sol.counted, REPO_ROOT)
    # Every new score rests on all points of its checklist (section 8 there), so it is the same with (c) and (d).
    assert {task: (renewed.tasks[task].score, renewed.tasks[task].score_unmarked_as_0) for task in MARKED.NOVEMBER
            if task not in no_new_score} == {
        MARKED.WELLS: (9017, 9017), VETERANS: (8271, 8271),
        next(task for task in MARKED.NOVEMBER if task.startswith("1d4672c8")): (9898, 9898)}
    full_draws_for(200)
    gaps = READ.figures(astra.counted, renewed, {**no_new_score, VETERANS: "a trial"}, HEAD)
    tasks, gap, interval = _shown(gaps["a"])
    assert (f"{gap} ({tasks} tasks)", interval) == _of_27_december()[3] == ("-1.53 (200 tasks)", "-2.91 to -0.27")


def test_on_the_45_it_gives_every_gap_that_exp060s_report_published(full_draws_for):
    full_draws_for(42, 43, 45)
    first = READ.read_runs([READ.HEAD], None, HEAD, REPO_ROOT)
    published = json.loads((RECORDS / "astra62_head45_readout_20261224/comparison.json").read_text("utf-8"))
    for runs, pair in zip((ASTRA_FIRST[:2], ("exp049_sol_ctl20", "exp051_sol_ctl25")), published["comparisons"],
                          strict=True):
        other = READ.read_runs(runs, None, HEAD, REPO_ROOT).counted
        gaps = READ.figures(first.counted, other, (), HEAD)
        # On these tasks our grader gave every answer a score, so (b) is over all 45, as published.
        for name, theirs in zip("abcd", pair["gaps"].values(), strict=True):
            assert {key: gaps[name][key] for key in theirs} == theirs
        assert gaps["a_first_45"] == gaps["a"] and gaps["a_other_175"] is None
        said = READ.sentence("gpt-6.2-astra", pair["other"], gaps, False)
        assert said == pair["sentence"] if pair["other"] == "gpt-6-astra" else (
            f"{pair['sentence'].removesuffix('.')}; {READ.JUDGE_CLAUSE}.")
    assert [pair["gaps"]["scored_for_both"]["gap"] for pair in published["comparisons"]] == ["-1.65", "-0.13"]


def test_on_the_45_with_gpt_6_astras_retry(astra, full_draws_for):
    full_draws_for()
    first = READ.read_runs([READ.HEAD], None, HEAD, REPO_ROOT)
    assert _shown(READ.figures(first.counted, astra.counted, (), HEAD)["a"])[:2] == (43, "-1.63")
    report = " ".join((REPO_ROOT / "docs/astra62-head45-report.md").read_text("utf-8").split())
    assert "with that task the main gap would be -1.63, over 43 tasks." in report


def test_the_six_figures_by_hand_on_a_few_made_up_tasks(full_draws_for):
    def task(row: tuple[int, int] | str) -> SimpleNamespace:
        score, strict, lost = (None, None, row) if isinstance(row, str) else (*row, None)
        return SimpleNamespace(score=score, score_unmarked_as_0=strict, lost=lost)

    def side(tasks: dict[str, tuple[int, int] | str]) -> SimpleNamespace:
        return SimpleNamespace(tasks={name: task(row) for name, row in tasks.items()})

    full_draws_for()
    mine = side({"t": (8000, 6000), "u": "own_limit", "v": "judge", "w": (4000, 4000), "x": (9000, 9000),
                 "y": (9900, 9900)})
    other = side({"y": (100, 100), "x": (8500, 8000), "w": "grader", "v": (9000, 9000), "u": (5000, 4500),
                  "t": (7000, 7000)})
    gaps = READ.figures(mine, other, {"y"}, ["t", "u", "v"])
    assert {name: (figure["tasks"], figure["gap"]) for name, figure in gaps.items()} == {
        "a": (2, "+7.50"),                               # 80 - 70 and 90 - 85. y is out for both
        "b": (3, "-11.67"),                              # 10 + 5 - 50. Our grader's zeros, v and w, are out
        "c": (2, "+0.00"),                               # 60 - 70 and 90 - 80
        "d": (3, "-15.00"),                              # -10 + 10 - 45
        "a_first_45": (1, "+10.00"), "a_other_175": (1, "+5.00")}


@pytest.mark.parametrize("how", sorted(COMPARE.LOSSES))
def test_every_loss_counts_0_over_all_tasks_but_a_zero_of_our_grader(full_draws_for, how):
    """Whoever's loss it is, on either side and after the retry too. Our grader's zeros leave the figure for both."""
    full_draws_for()
    scored = SimpleNamespace(score=6000, score_unmarked_as_0=5000, lost=None)
    lost = SimpleNamespace(score=None, score_unmarked_as_0=None, lost=how)
    level = SimpleNamespace(tasks={"t": scored, "u": scored})
    counted = how not in ("judge", "grader", "cost_check")               # the last one never started
    for mine, other, gap, strict in ((lost, scored, "-30.00", "-25.00"), (scored, lost, "+30.00", "+25.00")):
        gaps = READ.figures(SimpleNamespace(tasks={"t": scored, "u": mine}), SimpleNamespace(
            tasks={**level.tasks, "u": other}), (), ["t"])
        assert {name: (gaps[name]["tasks"], gaps[name]["gap"]) for name in "abcd"} == {
            "a": (1, "+0.00"), "b": (2, gap) if counted else (1, "+0.00"),
            "c": (1, "+0.00"), "d": (2, strict) if counted else (1, "+0.00")}


def test_the_averages_are_the_published_ones(astra, sol):
    table = _table("astra220_readout_20261224.md", "| Average | gpt-6-astra, first attempts |")
    for column, side in enumerate((astra.first, astra.counted, sol.first, sol.counted), start=1):
        over = READ.averages(side, ORDER)
        assert [f"{over['tasks_with_a_score']} ({over['with_a_score']} tasks)", over["all_tasks"],
                over["unmarked_items_as_0"]["all_tasks"]] == [row[column] for row in table]
    # The 45 apart, in December's own words: section 6 of the pre-registration of exp060.
    over = READ.averages(astra.first, HEAD)
    assert (over["with_a_score"], over["tasks_with_a_score"], over["all_tasks"]) == (43, "80.06", "76.50")
    groups = READ.all_averages([astra], HEAD)
    assert [(row["answers"], row["over"], row["tasks"], row["with_a_score"]) for row in groups] == [
        ("with the retry", "all", 220, 205), ("with the retry", "the first 45", 45, 45),
        ("with the retry", "the other 175", 175, 160), ("first attempts", "all", 220, 195),
        ("first attempts", "the first 45", 45, 43), ("first attempts", "the other 175", 175, 152)]


def test_the_list_is_the_one_that_the_two_new_runs_get():
    """The order of the draws: the 45, then exp052's 88 and exp053's 87, which exp061 and exp062 take over."""
    digest = CONTROLS.ordered_task_ids_sha256
    assert ORDER[:45] == HEAD and len(set(ORDER)) == 220
    assert [digest(ORDER[:45]), digest(ORDER[45:133]), digest(ORDER[133:])] == [
        CONTROLS.registered_run(run).ordered_task_ids_sha256
        for run in (READ.HEAD, "exp052_astra_rest88", "exp053_astra_rest87")]
    assert digest(ORDER[45:133]) == "08d42dd64c2bde9d96dc6c12c2edde23a89bde86186d7ca2ffdb2f8b08fac442"
    assert digest(ORDER[133:]) == "d1be17dce4912ce6574775f0c0d00ad957a3d64f3a0de4d93010598a3ac32c31"
    assert READ.FIRST == ("exp060_a62_head45", "exp061_a62_rest88", "exp062_a62_rest87")


# -- the sentences -----------------------------------------------------------------------------


def _figures(gap: str, low: str, high: str, tasks: int) -> dict:
    values = {"gap": Fraction(gap), "low": Fraction(low), "high": Fraction(high)}
    return {"tasks": tasks, **{name: COMPARE.signed(value) for name, value in values.items()}, "_": values}


HIGHER = ("On the 200 tasks that have a score for both, the setup with {} scored higher than the one with {}: A minus "
          "B is {} points (95% interval {} to {}), and over all 210 tasks, where a lost task counts 0, it is {}")
NONE = "These 210 tasks do not show a gap between A and B. That does not prove that there is none"
NEITHER = ("Neither setup is called higher: on the 200 tasks that have a score for both, A minus B is {}, and over all "
           "210 tasks it is {}")
JUDGE = ("; the gap on the tasks that have a score for both is under 1 point, and a change of the judge can be that "
         "large")
KEY = ("; on the 175 tasks after the first 45 only A worked with the answer key closed, and that is more likely to "
       "have cost it points than to have helped it")


@pytest.mark.parametrize("main, everywhere, said", [
    (("-1.7", "-2.9", "-0.5"), "-2", HIGHER.format("B", "A", "-1.70", "-2.90", "-0.50", "-2.00") + KEY),
    (("1", "0.2", "2"), "2", HIGHER.format("A", "B", "+1.00", "+0.20", "+2.00", "+2.00") + KEY),
    (("0.99", "0.2", "2"), "2", HIGHER.format("A", "B", "+0.99", "+0.20", "+2.00", "+2.00") + JUDGE + KEY),
    (("-0.99", "-2", "-0.2"), "-2", HIGHER.format("B", "A", "-0.99", "-2.00", "-0.20", "-2.00") + JUDGE + KEY),
    # A gap of 0.999 is printed as 1.00 and is under 1 all the same.
    (("0.999", "0.2", "2"), "2", HIGHER.format("A", "B", "+1.00", "+0.20", "+2.00", "+2.00") + JUDGE + KEY),
    (("0.3", "-0.5", "1.1"), "1", NONE + JUDGE + KEY),
    (("1.3", "-0.5", "3.1"), "1", NONE + KEY),
    (("1.3", "0.5", "3.1"), "-1", NEITHER.format("+1.30", "-1.00") + KEY),
    (("0.3", "0.1", "0.5"), "-1", NEITHER.format("+0.30", "-1.00") + JUDGE + KEY),
])
def test_the_sentence(main, everywhere, said):
    gaps = {"a": _figures(*main, 200), "b": _figures(everywhere, "-9", "9", 210)}
    assert READ.sentence("A", "B", gaps, True) == f"{said}."
    # The published words stand unbroken in it, and the clauses follow in the same sentence.
    assert said.startswith(COMPARE.sentence("A", "B", gaps["a"], gaps["b"]).removesuffix("."))
    # With the key open nothing is said about it. gpt-5.6-sol's new scores come from behind the lock too.
    assert READ.sentence("A", "B", gaps, False) == f"{said.removesuffix(KEY)}."
    assert READ.sentence("A", "B", gaps, True, 3).endswith(
        "; on the 175 tasks after the first 45 A worked with the answer key closed and B did so on only 3 of them, and "
        "that is more likely to have cost either of them points than to have helped it.")


def test_without_a_task_that_both_have_a_score_for_there_is_no_gap():
    gaps = {"a": None, "b": _figures("1", "-9", "9", 210)}
    assert READ.sentence("A", "B", gaps, True) == "No task has a score for both, so there is no gap to report."


def test_what_the_numbers_in_a_sentence_count_is_said_beside_it():
    lines = READ.beside(SimpleNamespace(label="A", retried={}), HEAD, True)
    (line,) = [line for line in lines if "goes by the interval of line (a)" in line]
    assert "\"these\" or \"all\" of a number of tasks, it counts the tasks of line (b), and not all 220" in line


def test_what_is_said_of_the_judge_is_what_was_measured():
    p2 = json.loads((RECORDS / "astra_p2_readout_20261219/p2_readout.json").read_text("utf-8"))
    drift = p2["drift_noise"]["drift"]
    (line,) = [line for line in READ.beside(SimpleNamespace(label="A", retried={}), HEAD, True) if "The judge" in line]
    assert f"it gave {drift['n']} answers of gpt-5.6-sol {drift['mean']} points more on average than in Nov" in line


# -- a made-up gpt-6.2-astra 220 -----------------------------------------------------------------


#: The made-up runs, by the run of gpt-6-astra whose answers they hold.
MADE = {"exp052_astra_rest88": READ.FIRST[1], "exp053_astra_rest87": READ.FIRST[2], ASTRA_RETRY: "exp064_made_up"}
RETRY = MADE[ASTRA_RETRY]
#: gpt-6-astra lost it to Azure in exp050. exp060 has a score for it, so gpt-6.2-astra's retry does not take it.
NOT_LOST = "61f546a8-c374-467f-95cc-d0d9b5656eb6"
LOWER = 3                                                # points, on every score of a made-up run


def _config(run: str) -> str:
    return f"{run[:6]}_v2_sol_max"


def _write(path: Path, value: dict | str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value if isinstance(value, str) else json.dumps(value), encoding="utf-8")
    return path


def _lower(row: dict) -> None:
    """3 points less on a scored row of a grade, which has no ``error``, or of a readout, whose ``cause`` is judged."""
    if row.get("cause", "judged") == "judged" and not row.get("error"):
        for field in ("pct", "pct_full_denominator"):
            row[field] = round(row[field] - LOWER, 2)


def _made_grade(root: Path, old: str, new: str) -> dict:
    (path,) = (REPO_ROOT / "data/grades").glob(f"{old}__*.json")
    grade = json.loads(path.read_text("utf-8"))
    revision = f"{int(new[3:6]):02d}" * 20
    grade.update(experiment_id=new, inference_model=READ.MODEL, source_inference_revision=revision,
                 judge={**grade["judge"], "config_name": _config(new)},
                 tasks=[{key: value for key, value in task.items() if key != "items"} for task in grade["tasks"]
                        if task["task_id"] != NOT_LOST])
    for task in grade["tasks"]:
        _lower(task)
    _write(root / "data/grades" / (f"{new}__judge_gpt-5_6-sol__{_config(new)}__cfg_0__inference_{revision}__src_0__"
                                   "v2.2.json"), grade)
    return grade


def _made_records(record: Path, old: str, new: str) -> None:
    """The old run's readout and its parts' own records, under the new run's name and settings."""
    source = record / "stage_readouts" / f"{old}.readout.json"
    readout = json.loads(source.read_text("utf-8"))
    readout["tasks"] = [{**task, "stage": new} for task in readout["tasks"] if task["task_id"] != NOT_LOST]
    for task in readout["tasks"]:
        _lower(task)
    for grader in readout["summary"]["graders"]:
        grader.update(stage=new, config_name=_config(new))
    for line in readout["summary"]["looked_up"]:
        line["experiment_id"] = new
    _write(source.with_name(f"{new}.readout.json"), readout)
    run = CONTROLS.registered_run(new)
    for path in COMPARE.part_records(old, REPO_ROOT):
        part = json.loads(path.read_text("utf-8"))
        gone = [row for row in part["attempts"] if row["task_id"] == NOT_LOST]
        part["attempts"] = [row for row in part["attempts"] if row["task_id"] != NOT_LOST]
        header, summary = part["header"], part["summary"]
        header.update(experiment_id=new, answer_key_lock={"schema": "solver-key-lock-v1", "status": "passed"})
        header["requested"]["model"] = READ.MODEL
        header["catalog"]["sha256"] = CONTROLS.ASTRA62_CATALOG_SHA256
        header["registered_run"]["ordered_task_ids_sha256"] = run.ordered_task_ids_sha256
        header["usd"].update(ceiling=str(run.ceiling_usd), booking_basis=run.booking_basis)
        summary["attempts_admitted"] -= len(gone)
        summary["this_leg_spend_usd"] = str(Decimal(summary["this_leg_spend_usd"])
                                            - sum((Decimal(row["booked_usd"]) for row in gone), Decimal(0)))
        _write(record / "controls_records" / path.name.replace(old, new), part)


def _links(root: Path, skip: tuple[str, ...]) -> None:
    """A repository of links to the real one, without the files whose names start with one of ``skip``."""
    for folder in ("batch-runner", "batch-runner/experiments", "batch-runner/grading_configs", "data/grades"):
        (root / folder).mkdir(parents=True)
        for path in (REPO_ROOT / folder).iterdir():
            if path.name not in ("experiments", "grading_configs") and not path.name.startswith(skip):
                (root / folder / path.name).symlink_to(path)


@pytest.fixture(scope="module")
def made(tmp_path_factory):
    """A repository of links to the real one, with the made-up runs beside exp060, and few draws."""
    root = tmp_path_factory.mktemp("made") / "tree"
    record = root / "record"
    astra_entry = READ.COMPOSE._read_other(READ.ASTRA, REPO_ROOT)
    record.mkdir(parents=True)
    READ._write_readouts(astra_entry, ASTRA_FIRST, ASTRA_RETRY, record)
    skip = tuple(MADE.values())
    # The real runs may be registered or judged by now, and here they are made up.
    _links(root, (*skip, *(_config(run) for run in skip)))
    lost = json.loads((REPO_ROOT / READ.SSR.LOST_TASKS).read_text("utf-8"))
    lost["tasks"] = [line for line in lost["tasks"] if line["experiment_id"] not in skip]
    lost["tasks"] += [{**line, "experiment_id": MADE[line["experiment_id"]]} for line in lost["tasks"]
                      if line["experiment_id"] in MADE]
    _write(root / READ.SSR.LOST_TASKS, lost)
    with pytest.MonkeyPatch.context() as patch:
        (head,) = (REPO_ROOT / "data/grades").glob(f"{READ.HEAD}__*.json")
        hashes = {f"grading_configs/{_config(READ.HEAD)}.yaml": json.loads(head.read_text("utf-8"))[
            "grader_source_hash"]}
        for old, new in MADE.items():
            for name, copy in ((f"experiments/{old}.yaml", f"experiments/{new}.yaml"),
                               (f"grading_configs/{_config(old)}.yaml", f"grading_configs/{_config(new)}.yaml")):
                _write(root / "batch-runner" / copy, (REPO_ROOT / "batch-runner" / name).read_text("utf-8"))
            grade = _made_grade(root, old, new)
            hashes[f"grading_configs/{_config(new)}.yaml"] = grade["grader_source_hash"]
            tasks = [task["task_id"] for task in grade["tasks"]]
            run = dataclasses.replace(
                CONTROLS.RUNS[READ.HEAD], experiment_id=new, grading_config_name=_config(new), task_count=len(tasks),
                ordered_task_ids_sha256=CONTROLS.ordered_task_ids_sha256(tasks), approval="test: a made-up run")
            twin = dataclasses.replace(GRADING.EXP060_A62_HEAD45, experiment_id=new, config_name=_config(new),
                                       approved="test: a made-up run")
            patch.setattr(CONTROLS, "RUNS", MappingProxyType({**CONTROLS.RUNS, new: run}))
            patch.setattr(GRADING, "APPROVALS", (*(entry for entry in GRADING.APPROVALS if entry.experiment_id != new),
                                                 twin))
            _made_records(record, old, new)
        # The grader's sources are not the subject here: this tree's are the ones that marked these four runs.
        patch.setattr(READ.SSR._batch_runner_module("step8_grade"), "compute_grader_source_hash",
                      lambda relative, config, batch_root=None: hashes.get(relative))
        # The draws are proven above. A thousand of them do here.
        patch.setattr(COMPARE, "DRAWS", 1_000)
        patch.setattr(COMPARE, "FROM_EACH_END", 25)
        READ._drawn.cache_clear()
        yield SimpleNamespace(root=root, record=record, hashes=hashes)
        READ._drawn.cache_clear()


def _build(made, **changes) -> dict:
    return READ.build(made.root, **{"retry": RETRY, "marked": [], "record": made.record, **changes})


@pytest.fixture(scope="module")
def document(made) -> dict:
    return _build(made)


def test_the_made_up_220(document):
    main, second, new, unsearched, without_the_guide = document["gaps"].values()
    assert [side["side"] for side in document["sides"]] == ["gpt-6.2-astra", "gpt-6-astra", "gpt-5.6-sol"]
    assert [run["run"] for run in document["sides"][0]["runs"]] == [*READ.FIRST, RETRY]
    # The made-up runs are 3 points below gpt-6-astra on each of the 160 tasks with a score.
    assert _shown(main["gaps"]["a_other_175"]) == (160, "-3.00", "-3.00 to -3.00")
    # On the 45: the 42 tasks of exp060's report, and two that count with a retry. gpt-6-astra got 65.13 there for
    # 61f546a8, where exp060 has 64.38, and be830ca0 has 78.13 and, made up, 3 points less.
    published = json.loads((RECORDS / "astra62_head45_readout_20261224/comparison.json").read_text("utf-8"))
    of_42 = Fraction(published["comparisons"][0]["gaps"]["scored_for_both"]["exact"]["gap"]) * 42
    of_44 = of_42 + Fraction("64.38") - Fraction("65.13") - 3
    assert (main["gaps"]["a_first_45"]["tasks"], main["gaps"]["a_first_45"]["exact"]["gap"]) == (
        44, P2._exact(of_44 / 44))
    assert (main["gaps"]["a"]["tasks"], main["gaps"]["a"]["exact"]["gap"]) == (204, P2._exact((of_44 - 480) / 204))
    # (b) has 4c18ebae too, which the content filter cost gpt-6.2-astra (88.48), and no zero of our grader.
    assert (main["gaps"]["b"]["tasks"], main["gaps"]["b"]["exact"]["gap"]) == (
        213, P2._exact((of_44 - 480 - Fraction("88.48")) / 213))
    assert main["sentence"].startswith("On the 204 tasks that have a score for both, the setup with gpt-6-astra scored "
                                       "higher than the one with gpt-6.2-astra: gpt-6.2-astra minus gpt-6-astra is ")
    key = ("; on the 175 tasks after the first 45 only gpt-6.2-astra worked with the answer key closed, and that is "
           "more likely to have cost it points than to have helped it.")
    assert all(one["sentence"].endswith(key) for one in (main, second, unsearched))
    assert "gpt-5.6-sol did so on only 3 of them" in new["sentence"]
    assert "gpt-5.6-sol did so on only 2 of them" in without_the_guide["sentence"]
    assert without_the_guide["what"].endswith("new scores for 2 of the four, without 0353ee0c")
    assert document["answer_key_closed_after_the_first_45"] is True
    assert (document["marked"], document["without_the_marked_tasks"]) == ([], None)


def test_what_is_left_out_is_named_with_its_reason(document):
    main = document["gaps"]["main"]
    assert main["left_out_of_every_figure"] == []
    reasons = {entry["task_id"][:8]: entry["reason"] for entry in main["left_out_of_a_and_c"]}
    assert len(reasons) == 16 and reasons["4c18ebae"] == "no score: gpt-6.2-astra (the model's loss)"
    assert reasons["8079e27d"] == "no score: gpt-6.2-astra (our grader's loss) and gpt-6-astra (our grader's loss)"
    assert {entry["task_id"][:8] for entry in main["left_out_of_b_and_d"]} == {
        "8079e27d", "46fc494e", "8077e700", "9a8c8e28", "a941b6d8", "7de33b48", "5d0feb24"}
    assert document["gaps"]["second"]["gaps"]["b"]["tasks"] == 220 - 4 - 7


def test_every_lost_task_has_its_owner_and_what_the_retry_gave(document):
    lost = {task["task_id"][:8]: task for task in document["lost_tasks"]}
    # exp060 lost two, exp052 sixteen and exp053 seven.
    assert len(lost) == 2 + 16 + 7 and len(document["lost_tasks"]) == len(lost)
    again = {task: (row["whose"], row["retry"]["score"]) for task, row in lost.items() if row["retry"]}
    assert len(again) == 11 and {whose for whose, _score in again.values()} == {"azure"}
    assert again["be830ca0"] == ("azure", "75.13") and again["9a8c8e28"] == ("azure", None)
    assert lost["9a8c8e28"]["retry"] == {"run": RETRY, "score": None, "whose": "judge",
                                         "why": "it could not choose or open the files for the judge"}
    assert (lost["4c18ebae"]["whose"], lost["4c18ebae"]["retry"]) == ("model", None)
    assert "request timed out" in lost["9a8c8e28"]["log_line"]
    # After the retry: the filter's and the seven of our grader, with gpt-6-astra's eight losses of its own.
    assert document["lost"]["gpt-6.2-astra"] == {"azure": 0, "setup": 0, "model": 9, "judge": 7, "nobody": 0}
    assert [len(tasks) for tasks in document["lost_tasks_of_the_others"].values()] == [15, 7]


def test_what_was_used(document):
    used = document["used"]
    assert [(run["run"], run["tasks_started"]) for run in used["by_run"]] == [
        (READ.FIRST[0], 45), (READ.FIRST[1], 88), (READ.FIRST[2], 87), (RETRY, 11)]
    head = used["by_run"][0]
    # Section 5 of exp060's report.
    assert (head["minutes_per_task"], head["tokens_per_task"]) == (
        "11.21", {"new_input": 54_455, "cached_input": 1_001_089, "output": 38_911})
    assert (head["booked_solving_usd"]["total"], head["booked_judging_usd"]["total"]) == ("131.71", "114.36")
    # Each made-up run booked what the real one did (section 6 of exp059's record), the retry less 61f546a8.
    assert [run["booked_solving_usd"]["total"] for run in used["by_run"][1:3]] == ["434.26", "357.71"]
    every = sum(Decimal(run["booked_solving_usd"]["total"]) for run in used["by_run"])
    assert abs(Decimal(used["every_attempt"]["booked_solving_usd"]) - every) <= Decimal("0.02")
    mine, astra, sol = used["answers_that_count"]
    assert mine["tasks_started"] == astra["tasks_started"] == sol["tasks_started"] == 220
    assert mine["tokens_per_task"] is not None and sol["tokens_per_task"] is None
    # exp042's runs were booked at two kinds of rates, which are not one sum. The ten of the retry booked 41.37.
    assert sol["booked_solving_usd"]["total"] is None
    assert sol["booked_solving_usd"]["by_basis"]["tenant_observed_20261126"] == "41.37"
    assert mine["booked_solving_usd"]["basis"] == "astra62_list_20261222"


def test_what_is_said_beside_the_figures(document, made):
    assert "Of the first 45, be830ca0 was solved again in the retry, with the key closed" in document["say_beside"]
    # Nothing else is left to settle: for the November runs of gpt-5.6-sol the records are not in the repository.
    assert [line.split(":")[0] for line in document["before_reporting"]] == [
        "exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97", "exp041_sol_retry10"]
    assert _build(made, marked=None)["before_reporting"][0].startswith("The new answers are searched for content")


def test_the_command_prints_and_writes_the_same_figures(document, made, tmp_path, capsys):
    out = tmp_path / "out.json"
    assert READ.main(["--retry", RETRY, "--marked", "--record", str(made.record), "--repo-root", str(made.root),
                      "--json", str(out)]) == 0
    written = json.loads(out.read_text("utf-8"))
    assert written == json.loads(json.dumps(COMPARE._public(document)))
    printed = capsys.readouterr().out
    for one in written["gaps"].values():
        assert f"-> {one['sentence']}\n" in printed and one["gap_is"] in printed
    assert "0353ee0c, 02aa1805, f2986c1f, 1d4672c8 (gpt-5.6-sol's answer holds content of the answer key)" in printed
    assert "two kinds of rates" in printed and str(made.root) not in out.read_text("utf-8")


# -- marked answers and other models --------------------------------------------------------------------


def test_marked_answers_give_every_figure_once_more_without_them(document, made):
    tasks = [ORDER[50], VETERANS]
    marked = _build(made, marked=[VETERANS[:8], ORDER[50]])
    # The figures with them stay, and the ones without them stand beside.
    assert {key: marked[key] for key in ("averages", "gaps", "lost_tasks")} == {
        key: document[key] for key in ("averages", "gaps", "lost_tasks")}
    assert marked["marked"] == [task for task in ORDER if task in tasks]
    without = marked["without_the_marked_tasks"]
    assert list(without["gaps"]) == list(document["gaps"])
    main = without["gaps"]["main"]
    assert main["left_out_of_every_figure"] == [
        {"task_id": task, "reason": "the search marked gpt-6.2-astra's answer"} for task in marked["marked"]]
    # Both had a score for both models: 3 points each on two fewer tasks.
    before = document["gaps"]["main"]["gaps"]
    assert _shown(main["gaps"]["a_other_175"]) == (158, "-3.00", "-3.00 to -3.00")
    assert main["gaps"]["a"]["exact"]["gap"] == P2._exact((Fraction(before["a"]["exact"]["gap"]) * 204 + 6) / 202)
    assert [without["gaps"][name]["gaps"]["a"]["tasks"] - document["gaps"][name]["gaps"]["a"]["tasks"]
            for name in document["gaps"]] == [-2, -1, -2, -1, -1]        # the guide is out of the second gap already
    assert "gpt-5.6-sol did so on only 2 of them" in without["gaps"]["second_with_new_scores"]["sentence"]
    averages = {(row["model"], row["answers"], row["over"]): row for row in without["averages"]}
    row = averages["gpt-6.2-astra", "with the retry", "all"]
    assert (row["tasks"], row["with_a_score"]) == (218, 202)
    assert averages["gpt-5.6-sol", "first attempts", "the other 175"]["tasks"] == 173


@pytest.mark.parametrize("name, message", [
    ("deadbeef", "--marked deadbeef is not one of the 220 tasks"),
    (READ.NEVER_SEARCHED[:8], "nobody opens the answers to this task, so no search can have marked one"),
    ("4c18ebae", "exp060_a62_head45 left no answer to it that could be marked"),
])
def test_a_mark_that_cannot_be_is_refused(made, name, message):
    with pytest.raises(SystemExit, match=message):
        _build(made, marked=[name])


def _record_with(made, tmp_path: Path, run: str, change) -> Path:
    """The made-up record with ``change(number, part)`` applied to each part's own record of one run."""
    record = tmp_path / "record"
    for path in made.record.glob("*/*.json"):
        target = record / path.relative_to(made.record)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.symlink_to(path)
    for number, path in enumerate(sorted((record / "controls_records").glob(f"{run}.run-*"))):
        part = json.loads(path.read_text("utf-8"))
        path.unlink()
        change(number, part)
        _write(path, part)
    return record


def _rerouted(task: str):
    """Azure passed the attempt at ``task`` on to another model."""
    def change(number: int, part: dict) -> None:
        for row in part["attempts"]:
            if row["task_id"] == task:
                row["model_reroutes"] = {"count": 1, "unreadable": 0, "other_pairs": 0, "pairs": [
                    {"from_model": READ.MODEL, "to_model": "another", "reason": None, "count": 1,
                     "dated_form_of_requested": False}]}
    return change


@pytest.mark.parametrize("run, task", [(READ.FIRST[2], ORDER[133]), (RETRY, HEAD[4])])
def test_an_answer_that_another_model_may_have_given_leaves_every_gap(document, made, tmp_path, run, task):
    changed = _build(made, record=_record_with(made, tmp_path, run, _rerouted(task)))
    assert changed["another_model_may_have_answered"] == {"gpt-6.2-astra": [task], "gpt-6-astra": [], "gpt-5.6-sol": []}
    for name, one in changed["gaps"].items():
        assert {"task_id": task, "reason": "another model may have given gpt-6.2-astra's answer"} in (
            one["left_out_of_every_figure"])
        assert one["gaps"]["b"]["tasks"] == document["gaps"][name]["gaps"]["b"]["tasks"] - 1
    assert changed["averages"] == document["averages"]
    assert f"gpt-6.2-astra: another model may have answered {task}. Ask the owner" in changed["before_reporting"]


def test_it_is_the_same_for_the_other_models_answers_and_only_for_an_answer(astra, sol, full_draws_for):
    """Without an answer there is nothing that another model may have given: the lost task counts 0 as before."""
    full_draws_for()
    answered, lost = ORDER[50], next(task for task in ORDER if task.startswith("afe56d05"))
    other = dataclasses.replace(sol.counted, doubtful=(answered, lost))
    assert sol.counted.tasks[answered].score is not None and sol.counted.tasks[lost].lost == "content_filter"
    one = READ.reading("", astra.counted, other, {}, HEAD, False)
    assert one["left_out_of_every_figure"] == [
        {"task_id": answered, "reason": "another model may have given gpt-5.6-sol's answer"}]
    assert (one["gaps"]["a"]["tasks"], one["gaps"]["b"]["tasks"]) == (202 - 1, 213 - 1)


def test_a_lost_first_attempt_of_another_model_leaves_nothing_out_once_the_retry_has_answered(document, made, tmp_path):
    """Azure passed 99ac6944's first attempt on and then lost it. The answer that counts is the retry's own."""
    (task,) = [task["task_id"] for task in document["lost_tasks"] if task["task_id"].startswith("99ac6944")]
    changed = _build(made, record=_record_with(made, tmp_path, READ.FIRST[1], _rerouted(task)))
    assert {key: changed[key] for key in ("averages", "gaps", "another_model_may_have_answered")} == {
        key: document[key] for key in ("averages", "gaps", "another_model_may_have_answered")}
    assert (f"gpt-6.2-astra: another model may have answered the first attempt at {task}. The retry has replaced it. "
            "Ask the owner") in changed["before_reporting"]


def test_the_new_scores_are_counted_after_everything_that_leaves_the_reading(document, made, tmp_path):
    """gpt-6.2-astra's answer to the guide for veterans may be another model's: two of the three new scores are left."""
    changed = _build(made, record=_record_with(made, tmp_path, READ.FIRST[1], _rerouted(VETERANS)))
    before, after = (one["gaps"]["second_with_new_scores"] for one in (document, changed))
    assert ("new scores for 3 of the four" in before["what"], "new scores for 2 of the four" in after["what"]) == (
        True, True)
    assert "gpt-5.6-sol did so on only 2 of them" in after["sentence"]


# -- refusals ----------------------------------------------------------------------------------------------


@pytest.mark.parametrize("run, parts, lock, message", [
    (READ.FIRST[1], range(9), None, "the record does not say that the answer key was closed"),
    (READ.FIRST[1], (1,), None, "some of its parts say that the answer key was closed, and others do not"),
    # The retry run is held to the same, and a lock that refused is not a closed key.
    (RETRY, range(9), None, "the record does not say that the answer key was closed"),
    (RETRY, range(9), {"status": "refused"}, "the record does not say that the answer key was closed"),
])
def test_a_run_that_did_not_close_the_key_is_refused(made, tmp_path, run, parts, lock, message):
    def change(number: int, part: dict) -> None:
        if number in parts:
            part["header"]["answer_key_lock"] = lock

    with pytest.raises(SystemExit, match=f"{run}: {message}"):
        _build(made, record=_record_with(made, tmp_path, run, change))


def test_first_45_that_were_solved_with_the_key_closed_are_refused(made, tmp_path):
    """The sentences say that the key was closed for the other 175 alone. For such a run they would be false."""
    record = _record_with(made, tmp_path, RETRY, lambda number, part: None)
    for path in COMPARE.part_records(READ.HEAD, REPO_ROOT):
        part = json.loads(path.read_text("utf-8"))
        part["header"]["answer_key_lock"] = {"schema": "solver-key-lock-v1", "status": "passed"}
        _write(record / "controls_records" / path.name, part)
    with pytest.raises(SystemExit, match=f"{READ.HEAD}: the record says that the answer key was closed for the first"):
        _build(made, record=record)


def test_a_run_without_its_parts_records_is_refused(made, tmp_path):
    record = _record_with(made, tmp_path, RETRY, lambda number, part: None)
    for path in (record / "controls_records").glob(f"{RETRY}.*"):
        path.unlink()
    with pytest.raises(SystemExit, match=f"{RETRY}: the parts' own records are not there"):
        _build(made, record=record)


@pytest.mark.parametrize("changes, message", [
    ({"retry": None}, r"--retry names no run for 11 of the 11 lost tasks that get a second try: be830ca0-"),
    ({"first": READ.FIRST[:2]}, "do not hold the 220 listed tasks: 87 missing"),
    ({"first": (*READ.FIRST, READ.FIRST[1])}, "a side holds every task once"),
    ({"first": (READ.FIRST[0], READ.FIRST[1], "exp053_astra_rest87")}, "are runs of different models"),
    ({"retry": "exp065_nothing"}, "it is not registered in sol_batch_controls.RUNS"),
    ({"retry": ASTRA_RETRY}, f"{ASTRA_RETRY} is a run of gpt-6-astra, and the first runs are gpt-6.2-astra's"),
    ({"retry": READ.FIRST[1]}, f"{READ.FIRST[1]} has a score for it: the first answer stays"),
    ({"first": (READ.ASTRA,)}, "brings its own retry run: --retry goes with runs"),
    # gpt-5.6-sol's runs of November hold the tasks in another order.
    ({"first": (READ.SOL,), "retry": None}, "another order gives other intervals"),
])
def test_an_incomplete_or_contradictory_set_of_runs_is_refused(made, changes, message):
    with pytest.raises(SystemExit, match=message):
        _build(made, **changes)


def test_a_run_that_is_not_judged_yet_is_refused(made):
    (path,) = (made.root / "data/grades").glob(f"{RETRY}__*.json")
    aside = path.rename(made.root / "aside.json")
    try:
        with pytest.raises(SystemExit, match=f"{RETRY} cannot be compared:\n  - it has no grade in data/grades"):
            _build(made)
    finally:
        aside.rename(path)


def _answers(first: dict[str, str | None], retried: dict[str, str | None]):
    """Made-up answers: task -> how it was lost, or None for a score."""
    def rows(tasks: dict[str, str | None], run: str) -> dict:
        return {task: SimpleNamespace(task_id=task, run=run, lost=how, score=None if how else 100)
                for task, how in tasks.items()}
    return READ.Answers(SimpleNamespace(tasks=rows(first, "first")),
                        SimpleNamespace(runs=[{"run": "first"}, {"run": "again"}]), rows(retried, "again"))


@pytest.mark.parametrize("first, retried, message", [
    # What Azure or our setup lost is solved once more, and what our cost check never let start may be, or may not.
    ({"x": "azure", "y": "setup_refusal", "z": "cost_check"}, {"x": None, "y": "no_file", "z": None}, None),
    ({"x": "azure", "z": "cost_check"}, {"x": None}, None),
    ({"x": "azure_timeout", "y": "cut_by_cost_check"}, {"x": None}, "again leaves out 1 of the 2 lost tasks that get a "
     "second try: y \\(first: Azure refused it or it never began"),
    ({"x": "azure", "y": "setup_refusal"}, {"x": None}, "y \\(first: Azure refused our settings, our sign-in or a "
     "request with too many pictures"),
    ({"x": "azure", "y": "own_limit"}, {"x": None, "y": None}, "again solves y again, and the rules give it no second "
     "try: it reached our own time limit"),
    *(({"x": how}, {"x": None}, "the rules give it no second try") for how in (
        "content_filter", "no_file", "no_cause", "judge", "grader")),
    # Nobody has looked these up, so nobody can say whose they are.
    ({"x": "unnamed_timeout"}, {}, "first x: .*. Its line in the job log has to stand in docs/astra-lost-tasks.json"),
    ({"x": "azure"}, {"x": "not_looked_up"}, "again x: .*. Its line in the job log has to stand in docs"),
    ({"x": None, "y": "content_filter"}, {}, None),
])
def test_which_losses_the_retry_takes(first, retried, message):
    if message is None:
        assert READ.check_the_losses(_answers(first, retried)) is None
    else:
        with pytest.raises(SystemExit, match=message):
            READ.check_the_losses(_answers(first, retried))


def test_a_task_that_our_cost_check_never_let_start_goes_to_the_owner(astra, sol):
    (name, task), *_rest = astra.counted.tasks.items()
    never = dataclasses.replace(task, score=None, score_unmarked_as_0=None, lost="cost_check", began=False)
    mine = READ.Answers(astra.first, dataclasses.replace(astra.counted, tasks={**astra.counted.tasks, name: never}), {})
    lines = READ.before_reporting([mine, astra, sol], [], REPO_ROOT)
    assert lines[1] == (f"{task.run} {name}: our cost check did not let it start. It leaves every gap, and the 220 "
                        "are not complete. Without its answer, give no average over all 220")


def test_a_task_that_never_started_has_its_first_attempt_in_the_retry_run(astra):
    """Section 4 of the amendment: such an answer counts like a first one."""
    name, task = next(item for item in astra.first.tasks.items() if item[1].score is not None)
    never = dataclasses.replace(task, score=None, score_unmarked_as_0=None, lost="cost_check", began=False)
    late = READ.Answers(dataclasses.replace(astra.first, tasks={**astra.first.tasks, name: never}), astra.counted,
                        {name: dataclasses.replace(task, run="again")})
    assert READ.all_averages([late], HEAD) == READ.all_averages([astra], HEAD)


@contextlib.contextmanager
def _grade_with(made, run: str, change):
    """The run's made-up grade with ``change(grade)`` applied, for the time of the test."""
    (path,) = (made.root / "data/grades").glob(f"{run}__*.json")
    as_it_was = path.read_text("utf-8")
    grade = json.loads(as_it_was)
    change(grade)
    _write(path, grade)
    try:
        yield
    finally:
        _write(path, as_it_was)


@pytest.mark.parametrize("in_the_grade, in_the_readout, message", [
    ("v9", "v9", "the runs were not judged alike"),
    # A readout is made from a grade. If the two name different instructions, one of them is not what it says.
    ("v9", "v2.2", f"{RETRY}: its readout and its grade do not name the same judge, instructions and checklists"),
    ("v2.2", "v9", f"{RETRY}: its readout and its grade do not name the same judge, instructions and checklists"),
])
def test_a_run_that_was_judged_in_another_way_is_refused(made, tmp_path, in_the_grade, in_the_readout, message):
    record = _record_with(made, tmp_path, RETRY, lambda number, part: None)
    path = record / "stage_readouts" / f"{RETRY}.readout.json"
    readout = json.loads(path.read_text("utf-8"))
    readout["summary"]["graders"][0]["judge"]["prompt_version"] = in_the_readout
    path.unlink()
    _write(path, readout)
    with _grade_with(made, RETRY, lambda grade: grade["prompt"].update(version=in_the_grade)):
        with pytest.raises(SystemExit, match=message):
            _build(made, record=record)


def test_the_other_two_models_have_to_be_judged_alike_too(astra, sol):
    assert READ.check_the_judge(astra.counted, (sol.counted,), REPO_ROOT) is None
    other = dataclasses.replace(sol.counted, runs=({**sol.counted.runs[0], "template_blocks_sha256": "0" * 64},))
    with pytest.raises(SystemExit, match="the runs were not judged alike"):
        READ.check_the_judge(astra.counted, (other,), REPO_ROOT)


def test_a_grade_by_another_judge_is_refused(made):
    with _grade_with(made, READ.FIRST[2], lambda grade: grade["judge"].update(model="gpt-6-astra")):
        with pytest.raises(SystemExit, match="it was judged by gpt-6-astra at max, not by gpt-5.6-sol at max"):
            _build(made)


def test_another_state_of_the_grader_is_named(made, monkeypatch):
    monkeypatch.setitem(made.hashes, f"grading_configs/{_config(RETRY)}.yaml", "0" * 64)
    (line,) = [line for line in _build(made)["before_reporting"] if "another state of our grader" in line]
    assert line.startswith(f"{RETRY} was marked by another state of our grader than the one in this checkout.")


def test_five_points_or_more_look_like_a_fault_first(made, monkeypatch):
    read = READ.read_runs

    def lower(first, *rest):
        answers = read(first, *rest)
        if answers.counted.model != READ.MODEL:
            return answers
        tasks = {name: task if task.score is None else dataclasses.replace(task, score=task.score - 300)
                 for name, task in answers.counted.tasks.items()}
        return READ.Answers(answers.first, dataclasses.replace(answers.counted, tasks=tasks), answers.retried)

    assert not any("look for a fault" in line for line in _build(made)["before_reporting"])
    monkeypatch.setattr(READ, "read_runs", lower)
    # It stands before the four lines that every readout has, about gpt-5.6-sol's runs of November.
    line, *rest = _build(made)["before_reporting"]
    assert line.startswith("gpt-6.2-astra minus gpt-6-astra is -5.") and "5 points or more: look for a fault" in line
    assert [one.split("_")[0] for one in rest] == ["exp037", "exp039", "exp040", "exp041"]


def test_the_check_for_a_fault_reads_the_main_figure_as_it_is_given(astra, sol):
    """An answer that may be another model's is not in the main figure: it neither sets the check off nor stops it."""
    def faults(rest: int, doubtful: int) -> list[str]:
        more = dict.fromkeys(ORDER, rest) | {ORDER[0]: doubtful}
        tasks = {name: task if task.score is None else dataclasses.replace(task, score=task.score + more[name])
                 for name, task in astra.counted.tasks.items()}
        side = dataclasses.replace(astra.counted, label="A", model=READ.MODEL, tasks=tasks, doubtful=(ORDER[0],))
        return [line for line in READ.before_reporting([READ.Answers(astra.first, side, {}), astra, sol], [], REPO_ROOT)
                if "look for a fault" in line]

    assert faults(-499, -100_000) == []
    (line,) = faults(-500, 100_000)
    assert line.startswith("A minus gpt-6-astra is -5.00, 5 points or more")


def test_missing_tokens_are_explained(made, tmp_path, capsys):
    """An attempt that began and reported no tokens leaves a lower bound, and the output says why."""
    def silent(number: int, part: dict) -> None:
        if number == 0:
            part["attempts"][0].update(basis="reserve", input_tokens=None, cached_input_tokens=None, output_tokens=None)

    record = _record_with(made, tmp_path, READ.FIRST[1], silent)
    assert READ.main(["--retry", RETRY, "--marked", "--record", str(record), "--repo-root", str(made.root)]) == 0
    printed = capsys.readouterr().out
    assert (f"{READ.FIRST[1]}: tokens are not computed: an attempt reported no tokens (1 of 88 tasks). Per task they "
            "are at least ") in printed
    assert "gpt-5.6-sol: tokens are not computed: the parts' own records are not there (220 of 220 tasks)\n" in printed


# -- stand-ins -------------------------------------------------------------------------------------------------


def test_a_committed_entry_stands_in_for_the_runs_and_says_so(made, tmp_path, capsys):
    out = tmp_path / "out.json"
    assert READ.main(["--first", READ.ASTRA, "--repo-root", str(made.root), "--json", str(out)]) == 0
    entry = json.loads(out.read_text("utf-8"))
    assert entry["sides"][0]["side"] == "gpt-6-astra (stand-in)"
    assert entry["before_reporting"][0] == "This is a trial with stand-ins. No figure here is gpt-6.2-astra's"
    # gpt-6-astra worked with the key within reach, so no sentence says that it was closed.
    assert entry["answer_key_closed_after_the_first_45"] is False
    assert not any("key closed" in one["sentence"] for one in entry["gaps"].values())
    assert _shown(entry["gaps"]["second"]["gaps"]["a"])[:2] == (198, "-1.31")
    assert "gpt-6-astra (stand-in) minus gpt-5.6-sol is -1.31 points" in capsys.readouterr().out
    # The same runs by their names, each with a readout of its own, give the same document.
    assert json.loads(json.dumps(COMPARE._public(READ.build(
        made.root, ASTRA_FIRST, ASTRA_RETRY, None, made.record)))) == entry


# -- the retry round as it is registered -----------------------------------------------------------------------


#: The one retry round of the 220 (docs/astra62-preregistration-amendment-3.md).
RETRY_ROUND = "exp064_a62_retry"
#: gpt-6-astra lost it to Azure in exp052, with a line in the job log and no cause in the run's own record.
CUT_OFF = "c94452e4-39cd-4846-b73a-ab75933d1ad7"


@pytest.fixture
def as_registered(tmp_path, monkeypatch):
    """exp061, exp062 and exp064 by their real lists, files and registry entries, with made-up answers.

    Each task has gpt-6-astra's answer. Only what exp064's list holds was lost in its first run, on the line that the
    committed list of lost tasks gives. A run without money cannot be judged, so exp064 gets some while it has none.
    """
    root, record = tmp_path / "tree", tmp_path / "record"
    runs = (*READ.FIRST[1:], RETRY_ROUND)
    _links(root, tuple(f"{run}__" for run in runs))      # their grades: the real ones may be there by now
    (root / "docs").symlink_to(REPO_ROOT / "docs")
    entry = REGISTERED[RETRY_ROUND]
    if entry.approval is None:
        entry = dataclasses.replace(entry, approval="a test's stand-in", ceiling_usd=Decimal("260"),
                                    grading_reserve_usd=Decimal("10"), attempt_reserve_usd=Decimal("48"),
                                    narrative_allowance_usd=Decimal("2.00"))
    monkeypatch.setattr(CONTROLS, "RUNS", MappingProxyType({**REGISTERED, RETRY_ROUND: entry}))
    monkeypatch.setattr(GRADING, "APPROVALS", APPROVED)
    monkeypatch.setattr(COMPARE, "DRAWS", 100)
    monkeypatch.setattr(COMPARE, "FROM_EACH_END", 3)
    monkeypatch.setattr(READ, "_drawn", lambda differences: COMPARE.gap(list(differences)))

    # gpt-6-astra's answers, the ones that count last: a row of the readout and of the grade, and the attempts.
    (record / "source").mkdir(parents=True)
    READ._write_readouts(READ.COMPOSE._read_other(READ.ASTRA, REPO_ROOT), ASTRA_FIRST, ASTRA_RETRY, record / "source")
    rows: dict[str, tuple[dict, dict, list[dict]]] = {}
    for run in (*ASTRA_FIRST[2:], ASTRA_RETRY):
        (path,) = (REPO_ROOT / "data/grades").glob(f"{run}__*.json")
        grade = json.loads(path.read_text("utf-8"))
        readout = json.loads((record / "source/stage_readouts" / f"{run}.readout.json").read_text("utf-8"))
        parts = [json.loads(path.read_text("utf-8")) for path in COMPARE.part_records(run, REPO_ROOT)]
        graded = {task["task_id"]: {key: value for key, value in task.items() if key != "items"}
                  for task in grade["tasks"]}
        for row in readout["tasks"]:
            if row["task_id"] == CUT_OFF and run != ASTRA_RETRY:
                lost = row, graded[CUT_OFF], [one for part in parts for one in part["attempts"]
                                              if one["task_id"] == CUT_OFF]
            rows[row["task_id"]] = row, graded[row["task_id"]], [
                one for part in parts for one in part["attempts"] if one["task_id"] == row["task_id"]]
    listed = READ.SSR.lost_tasks(REPO_ROOT)
    again = COMPARE.task_list(REPO_ROOT / "batch-runner/experiments" / f"{RETRY_ROUND}.yaml")

    def ended(run: str, task: str) -> tuple[dict, dict, list[dict]]:
        if run == RETRY_ROUND or task not in again:
            return rows[task]
        line = listed.get(run, {}).get(task)
        category = ("transport_error" if line is None else
                    "timeout" if "timed out" in line["log_line"] else "turn_failed")
        row, graded, attempts = lost
        cause = READ.SSR._cause(graded, {"observability": {"error_category": category}}, line)
        return ({**row, "error_category": category, "cause": cause}, graded,
                [{**one, "error_category": category} for one in attempts])

    hashes = {}
    for run in runs:
        config, real = REGISTERED[run].grading_config_name, CONTROLS.RUNS[run]
        tasks = COMPARE.task_list(REPO_ROOT / "batch-runner/experiments" / f"{run}.yaml")
        made_up = {task: ended(run, task) for task in tasks}
        revision = f"{int(run[3:6]):02d}" * 20
        name = f"{run}__judge_gpt-5_6-sol__{config}__cfg_0__inference_{revision}__src_0__v2.2.json"
        _write(root / "data/grades" / name, {
            **{key: value for key, value in grade.items() if key != "tasks"}, "experiment_id": run,
            "inference_model": READ.MODEL, "source_inference_revision": revision,
            "judge": {**grade["judge"], "config_name": config},
            "tasks": [{**graded, "task_id": task} for task, (_row, graded, _tries) in made_up.items()]})
        hashes[f"grading_configs/{config}.yaml"] = grade["grader_source_hash"]
        (grader,) = readout["summary"]["graders"]
        _write(record / "stage_readouts" / f"{run}.readout.json", {
            "summary": {"graders": [{**grader, "stage": run, "config_name": config}],
                        "looked_up": list(listed.get(run, {}).values())},
            "tasks": [{**row, "task_id": task, "stage": run} for task, (row, _graded, _tries) in made_up.items()]})
        attempts = [{**one, "task_id": task} for task, (_row, _graded, tries) in made_up.items() for one in tries]
        spent = sum((Decimal(one["booked_usd"]) for one in attempts), Decimal(0))
        header = json.loads(json.dumps(parts[0]["header"]))
        header.update(experiment_id=run, answer_key_lock={"schema": "solver-key-lock-v1", "status": "passed"})
        header["requested"]["model"] = READ.MODEL
        header["catalog"]["sha256"] = CONTROLS.ASTRA62_CATALOG_SHA256
        header["registered_run"]["ordered_task_ids_sha256"] = real.ordered_task_ids_sha256
        header["usd"].update(ceiling=str(real.ceiling_usd), booking_basis=real.booking_basis)
        _write(record / "controls_records" / f"{run}.run-60000000001-1.sol_batch_controls_condition_a.json", {
            **parts[0], "header": header, "attempts": attempts,
            "summary": {**parts[0]["summary"], "attempts_admitted": len(attempts), "attempts_refused": 0,
                        "this_leg_spend_usd": str(spent), "solve_spend_usd": str(spent)}})
    monkeypatch.setattr(READ.SSR._batch_runner_module("step8_grade"), "compute_grader_source_hash",
                        lambda relative, config, batch_root=None: hashes.get(relative))
    return SimpleNamespace(root=root, record=record, again=again)


def test_the_script_takes_the_retry_round_as_it_is_registered(as_registered, capsys):
    out = as_registered.record / "out.json"
    assert READ.main(["--retry", RETRY_ROUND, "--marked", "--record", str(as_registered.record), "--repo-root",
                      str(as_registered.root), "--json", str(out)]) == 0
    capsys.readouterr()
    document = json.loads(out.read_text("utf-8"))
    side = document["sides"][0]
    assert (side["side"], [run["run"] for run in side["runs"]]) == (READ.MODEL, [*READ.FIRST, RETRY_ROUND])
    # Each task of its list was lost in a first run, on Azure's side or our setup's, and counts with its new score.
    lost = {task["task_id"]: task for task in document["lost_tasks"] if task["retry"]}
    assert set(lost) == set(as_registered.again) and len(lost) == REGISTERED[RETRY_ROUND].task_count
    assert {task["whose"] for task in lost.values()} <= {"azure", "setup"}
    assert {task["retry"]["run"] for task in lost.values()} == {RETRY_ROUND}
    assert all(task["retry"]["score"] is not None for task in lost.values())
    scored = {row["answers"]: row["with_a_score"] for row in document["averages"]
              if (row["model"], row["over"]) == (READ.MODEL, "all")}
    assert scored["with the retry"] == scored["first attempts"] + len(lost)


def test_without_the_retry_round_the_220_cannot_be_read(as_registered):
    count = len(as_registered.again)
    with pytest.raises(SystemExit, match=f"--retry names no run for {count} of the {count} lost tasks that get a"):
        READ.build(as_registered.root, retry=None, marked=[], record=as_registered.record)
