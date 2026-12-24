"""answer_key_on_runner_20261225.md, the record of what the models could read, held to the committed files.

Section 6 is worked out here again: first every published figure, then the same calculation without the marked tasks,
with the statistics the published figures were made with (scripts/astra_p2_readout.py, scripts/compare_runs.py). The
marked answers and their scores are held to the published grades. Amendment 16's tables are held to the same figures.

What needs the answers themselves cannot be held here: they are on Hugging Face and not in the repository. So nothing
here checks the strings and wells of section 3, the counted sentences of section 9, or the split of the checklist items
in section 5. The record says so and names the searches that were made. Model-free and offline.
"""
from __future__ import annotations

import importlib.util
import json
import re
import sys
from fractions import Fraction
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
GRADES = REPO_ROOT / "data/grades"
RECORD = RECORDS / "answer_key_on_runner_20261225.md"
AMENDMENT = REPO_ROOT / "docs/astra-preregistration-amendment-16.md"
TEXT = RECORD.read_text("utf-8")
FLAT = " ".join(TEXT.split())


def _flat(path: Path) -> str:
    return " ".join(path.read_text("utf-8").split())


#: exp036's first grade, made before a fault of our file picker was repaired. The record of 9 November replaced it.
REPLACED = "src_814d56797e9fc3dc"
NOVEMBER = ("0353ee0c", "02aa1805", "1d4672c8", "f2986c1f")
#: Marked in exp051 only. gpt-5.6-sol's November answers to these two tasks are not.
DECEMBER = ("6dcae3f5", "a74ead3b")
CASES = "6dcae3f5"
WELLS = ("02aa1805",)


def _load(name: str):
    if name not in sys.modules:
        spec = importlib.util.spec_from_file_location(name, REPO_ROOT / f"scripts/{name}.py")
        sys.modules[name] = module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
    return sys.modules[name]


COMPARE = _load("compare_runs")
P2 = COMPARE.P2


def _grade(run: str) -> dict[str, dict]:
    (path,) = [path for path in GRADES.glob(f"{run}__*__v2.2.json") if REPLACED not in path.name]
    return {task["task_id"]: task for task in json.loads(path.read_text("utf-8"))["tasks"]}


def _judge(run: str) -> str:
    (path,) = [path for path in GRADES.glob(f"{run}__*__v2.2.json") if REPLACED not in path.name]
    return json.loads(path.read_text("utf-8"))["judge"]["model"]


def _printed(run: str) -> str:
    """The average that the run's page prints: over the tasks with a score."""
    (path,) = [path for path in GRADES.glob(f"{run}__*__v2.2.json") if REPLACED not in path.name]
    return f"{json.loads(path.read_text('utf-8'))['summary']['openai_compat']['avg_score_pct']:.2f}"


def _scores(*runs: str) -> dict[str, int | None]:
    """task -> its score in hundredths, or None, in the order of the runs."""
    return {task: None if row["error"] else P2.hundredths(row["pct"])
            for run in runs for task, row in _grade(run).items()}


def _readout(record: str, name: str) -> dict[str, int | None]:
    tasks = json.loads((RECORDS / record / f"{name}.json").read_text("utf-8"))["tasks"]
    return {task["task_id"]: P2.hundredths(task["pct"]) if task["cause"] == "judged" else None for task in tasks}


SOL = {name: _readout("sol220_readout_20261128", name) for name in ("first_attempt", "with_retry")}
ASTRA = {name: _readout("astra220_readout_20261224", name) for name in ("first_attempt", "with_retry")}
FIVE = {"exp036": "exp036_sol_fixed5", "exp043": "exp043_ghcp_fixed5", "exp044": "exp044_ghcp_net5",
        "exp045": "exp045_ghcp_off5", "exp046": "exp046_ghcp_net5b"}


def _without(scores: dict[str, int | None], marked: tuple[str, ...]) -> dict[str, int | None]:
    left = {task: score for task, score in scores.items() if task[:8] not in marked}
    assert len(left) == len(scores) - len(marked)
    return left


def _mean(values: list[int]) -> str:
    return P2.two_dp(Fraction(sum(values), 100 * len(values)))


def _of_scored(scores: dict[str, int | None]) -> tuple[str, int]:
    values = [score for score in scores.values() if score is not None]
    return _mean(values), len(values)


def _of_all(scores: dict[str, int | None]) -> tuple[str, int]:
    return _mean([score or 0 for score in scores.values()]), len(scores)


def _pairs(mine: dict, theirs: dict, order: list[str]) -> list[tuple[str, int]]:
    return [(task, mine[task] - theirs[task]) for task in order if task in mine and task in theirs
            and mine[task] is not None and theirs[task] is not None]


def _sign(text: str) -> str:
    return text if text.startswith("-") else f"+{text}"


def _tables(text: str, header: str) -> list[list[str]]:
    lines = text.splitlines()
    (start,) = [i for i, line in enumerate(lines) if line.startswith(header)]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


def _compared(mine: dict, theirs: dict, marked: tuple[str, ...], order: list[str]) -> list[dict]:
    """The published reading and the one without the marked tasks: mean, lower bound, both ends and the pairs."""
    found = []
    for sides in ((mine, theirs), (_without(mine, marked), _without(theirs, marked))):
        pairs = _pairs(*sides, order)
        statistic, gap = P2.statistic(pairs), COMPARE.gap([delta for _task, delta in pairs])
        found.append({"n": len(pairs), "mean": statistic["mean"], "lower": statistic["lb"],
                      "interval": f"{gap['low']} to {gap['high']}"})
    return found


# -- the marked answers -------------------------------------------------------------------------


def test_the_seven_answers_and_their_scores():
    rows = _tables(TEXT, "| Task | Run | Score |")
    runs = {"exp036": "exp036_sol_fixed5", "exp037": "exp037_sol_first25", "exp041": "exp041_sol_retry10",
            "exp051": "exp051_sol_ctl25"}
    assert [(row[0][:8], row[1]) for row in rows] == [
        ("02aa1805", "exp036"), ("02aa1805", "exp037"), ("1d4672c8", "exp037"), ("0353ee0c", "exp037"),
        ("f2986c1f", "exp041"), ("a74ead3b", "exp051"), ("6dcae3f5", "exp051")]
    assert "content of that key in seven of the 682 published answers" in FLAT and "They belong to six tasks" in FLAT
    assert (len(rows), len({row[0][:8] for row in rows})) == (7, 6)
    for task, run, score, _what in rows:
        (row,) = [row for key, row in _grade(runs[run]).items() if key.startswith(task[:8])]
        assert row["error"] is None and score == P2.two_dp(Fraction(str(row["pct"])))
    before = next(score for task, score in SOL["with_retry"].items() if task.startswith("a74ead3b"))
    assert f"That one scored {_mean([before])}" in FLAT
    # Every marked answer of November is one that exp042 counts, and none of those tasks is among December's 45.
    counted = {task["task_id"][:8]: task["stage"] for task in json.loads(
        (RECORDS / "sol220_readout_20261128/with_retry.json").read_text("utf-8"))["tasks"]}
    assert {task: counted[task][:6] for task in NOVEMBER} == {row[0][:8]: row[1] for row in rows[1:5]}
    assert not {task[:8] for task in _scores("exp049_sol_ctl20", "exp051_sol_ctl25")} & set(NOVEMBER)
    # The open answer.
    (left_open,) = [score for task, score in SOL["with_retry"].items() if task.startswith("2696757c")]
    assert f"2696757c scored {_mean([left_open])}" in FLAT
    # The largest gap to gpt-6-astra among the marked tasks of November.
    gap = {task[:8]: SOL["with_retry"][task] - score for task, score in ASTRA["with_retry"].items()
           if task[:8] in NOVEMBER and score is not None}
    assert max(gap, key=gap.get) == "0353ee0c" and "0353ee0c, which has the largest gap to gpt-6-astra" in FLAT
    # The task that was not opened has the second largest gap of all.
    pairs = sorted(_pairs(SOL["with_retry"], ASTRA["with_retry"], list(ASTRA["with_retry"])), key=lambda pair: -pair[1])
    assert [task[:8] for task, _gap in pairs[:2]] == ["0353ee0c", "0818571f"] and round(pairs[1][1] / 100) == 69
    assert "the second largest gap in gpt-5.6-sol's favor over gpt-6-astra, 69 points" in FLAT


def test_the_two_answers_that_repeat_a_grade():
    """What the record quotes stands in the judge's evidence of the two earlier grades, which it names."""
    please = ("Please let me know if you would like me to initiate the validation workstream or contact the shortlisted "
              "system owners.")
    earliest = ("Earliest PGY when each 2025 graduating resident's cumulative count met or exceeded the published graduation "
                "minimum.")
    for run, task, sentence in (("exp036_sol_fixed5", WELLS[0], please), ("exp039_sol_next98", CASES, earliest)):
        (row,) = [row for key, row in _grade(run).items() if key.startswith(task)]
        assert sentence in FLAT and any(sentence in (item["evidence"] or "") for item in row["items"])
        assert f"data/grades/{run}__*" in FLAT
    # 6dcae3f5: the item, the quote beside it in November's grade, and the sentence with the item's exception in December's.
    november, december = (next(row["items"] for key, row in _grade(run).items() if key.startswith(CASES))
                          for run in ("exp039_sol_next98", "exp051_sol_ctl25"))
    (at,) = [at for at, item in enumerate(november) if "blank or NA indicator counts" in item["criterion"]]
    item = "Treats blank or NA indicator counts in Key Indicators.xlsx as zero for calculations unless the source file explicitly specifies otherwise"
    earlier = "Blank/NA source indicator counts are treated as zero."
    later = "Blank or NA indicator counts are treated as zero unless the source explicitly indicates otherwise."
    assert november[at]["criterion"] == december[at]["criterion"] == item and f'The item: "{item}".' in FLAT
    assert november[at]["evidence"] == earlier and f'had quoted "{earlier}" beside the item with the exception' in FLAT
    assert later in december[at]["evidence"] and later not in json.dumps(november) and f'The answer: "{later}"' in FLAT
    # What that grade had taken points for: the negative limits (1 point) and the file name (2 and 2).
    lost = {row["criterion"]: row["max_score"] - row["awarded_score"] for row in november if not row["awarded_score"]}
    assert sum(points for text, points in lost.items() if "negative counts" in text) == 1
    assert sum(points for text, points in lost.items() if "'Chief Key Indicators 5 Year.xlsx'" in text) == 4 and len(lost) == 3
    assert "The negative limits for which that grade had taken a point are gone as well. But the file name for which it had taken four points is the same again" in FLAT
    # gpt-5.6-sol's November answers to the two marked tasks of December count in exp042 and exp059.
    counted = {task[:8] for task, _delta in _pairs(ASTRA["with_retry"], SOL["with_retry"], list(SOL["with_retry"]))}
    assert {*DECEMBER} <= counted
    for text in (FLAT, _flat(AMENDMENT)):
        assert "gpt-5.6-sol's November answers to" in text
    # What the record of exp059 and the report of exp060 say about the two.
    assert "gpt-5.6-sol's December answers to 6dcae3f5 and a74ead3b hold content of the answer key too" in _flat(
        RECORDS / "astra220_readout_20261224.md")
    ours = {task[:8]: score for task, score in _scores("exp051_sol_ctl25").items()}
    assert (f"to 6dcae3f5 (exp051, {_mean([ours['6dcae3f5']])} points) and to a74ead3b (exp051, "
            f"{_mean([ours['a74ead3b']])} points)") in _flat(REPO_ROOT / "docs/astra62-head45-report.md")


def test_what_was_not_searched():
    """The answers with a score to the task whose answers were not opened, in the runs of section 2."""
    runs = re.findall(r"\bexp0\d\d\b", " ".join(row[0] for row in _tables(TEXT, "| Runs | Model |")))
    runs.remove("exp042")  # not a run: exp037, exp039, exp040 and exp041 together
    assert len(runs) == len(set(runs)) == 22
    scored = [(run, task) for run in runs for task, score in _scores(f"{run}_*").items() if score is not None]
    closed = [run for run, task in scored if task.startswith("0818571f")]
    assert closed == ["exp037", "exp047", "exp053", "exp043", "exp044", "exp045"]
    assert "Ten more answers with a score did not go into these searches, and neither did the six to task 0818571f" in FLAT
    assert f"all {len(scored)} answers with a score of the runs in section 2" in FLAT
    assert f"682 answers had text to search, {len(scored) - 10 - len(closed)} of them with a score" in FLAT


def test_the_quotes_from_the_official_answers_are_where_the_record_says():
    held = {path: path.read_text("utf-8") for path in (GRADES / "_diagnostic").rglob("*.json")
            if "exp_gold_baseline" in str(path.relative_to(GRADES))}
    assert len(held) == 56 and "in 56 files" in FLAT
    tasks = {task for text in held.values() for task in re.findall(r'"task_id": "([0-9a-f-]{36})"', text)}
    assert len(tasks) == 185 and "For 185 tasks also the judge's quotes" in FLAT
    assert f"For {220 - len(tasks)} tasks our files hold no quotes of an official answer" in FLAT
    # The judge of the seven answers wrote the quotes too, and the record says so.
    judges = {json.loads(text)["judge"]["model"] for text in held.values()}
    judges |= {_judge(run) for run in ("exp036_sol_fixed5", "exp037_sol_first25", "exp041_sol_retry10", "exp051_sol_ctl25")}
    assert judges == {"gpt-5.6-sol"} and "**gpt-5.6-sol is also the judge.** It graded its own seven answers" in FLAT
    everything = "\n".join(held.values())
    for remark in ("194 not visible", "RDY not visible"):
        assert remark in everything
    # The first and the last month of the index table, and nothing of the months between but one value of June.
    assert all(value in everything for value in ("2733.960", "2978.610")) and "2853.979" not in everything


# -- what changes ---------------------------------------------------------------------------------


def _expected() -> list[list[str]]:
    rows = []

    def average(name: str, scores: dict, marked: tuple[str, ...]) -> None:
        for what, of in (("the tasks with a score", _of_scored), ("all tasks", _of_all)):
            published, left = of(scores), of(_without(scores, marked))
            rows.append([name.format(what), *(f"{value} ({n} tasks)" for value, n in (published, left))])

    average("exp042, average of {}", SOL["with_retry"], NOVEMBER)
    average("exp042, first attempts, average of {}", SOL["first_attempt"], NOVEMBER)
    rows[1][0] += ", no score counted as 0"

    def gap(name: str, readings: list[dict]) -> None:
        rows.append([name, *(f"{_sign(reading['mean'])} ({reading['n']} tasks)" for reading in readings)])

    order = list(ASTRA["first_attempt"])
    published, left = _compared(ASTRA["with_retry"], SOL["with_retry"], NOVEMBER, order)
    gap("exp059: gpt-6-astra minus gpt-5.6-sol", [published, left])
    rows.append(["its one-sided 95% lower bound", *(_sign(r["lower"]) for r in (published, left))])
    rows.append(["its 95% interval", *(r["interval"] for r in (published, left))])
    zeros = []
    for marked in ((), NOVEMBER):
        mine, theirs = (_without(side["with_retry"], marked) for side in (ASTRA, SOL))
        zeros.append(f"{_sign(_mean([(mine[task] or 0) - (theirs[task] or 0) for task in mine]))} ({len(mine)} tasks)")
    rows.append(["the same over all tasks, no score counted as 0", *zeros])

    december = _scores("exp048_astra_head20", "exp050_astra_ext25"), _scores("exp049_sol_ctl20", "exp051_sol_ctl25")
    published, left = _compared(*december, DECEMBER, list(december[0]))
    gap("Amendment 8, December: gpt-6-astra minus gpt-5.6-sol", [published, left])
    rows.append(["its one-sided 95% lower bound", *(_sign(r["lower"]) for r in (published, left))])
    # The rule of section 8: 3 points and a lower bound above 0. One of the two is met without the marked tasks.
    assert Fraction(published["mean"]) < 3 and Fraction(published["lower"]) < 0
    assert Fraction(left["mean"]) < 3 and Fraction(left["lower"]) > 0

    published, left = _compared(_scores("exp060_a62_head45"), december[1], DECEMBER, list(december[0]))
    gap("exp060: gpt-6.2-astra minus gpt-5.6-sol", [published, left])
    rows.append(["its 95% interval", *(r["interval"] for r in (published, left))])
    assert all(low < 0 < high for low, high in (map(Fraction, r["interval"].split(" to ")) for r in (published, left)))

    average("exp036, average of {}", _scores(FIVE["exp036"]), WELLS)
    rows[-1][0] = "exp036, average of all five tasks"
    return rows


def test_every_figure_of_section_6():
    expected = _expected()
    test = next(row for row in expected if row[0].startswith("Amendment 8"))
    published, left = (cell.split()[0].lstrip("+") for cell in test[1:])
    assert (f"In the December test of the same two models gpt-6-astra is {left} points ahead and not {published}. That test "
            "needed 3, so its answer stays no") in FLAT
    assert _tables(TEXT, "| Figure | As published |") == expected
    published = {row[0]: row[1] for row in expected}
    # As published: the same figures stand in the records they come from.
    entry = json.loads(
        (REPO_ROOT / "batch-runner/results/exp059_astra_full220/report/report_data.json").read_text("utf-8"))
    both = entry["meta"]["composition"]["comparison"]["judged_for_both"]
    assert published["exp059: gpt-6-astra minus gpt-5.6-sol"] == (
        f"{both['mean_difference']:.2f} ({both['tasks']} tasks)")
    p2b = json.loads((RECORDS / "astra_p2b_readout_20261220/p2b_readout.json").read_text("utf-8"))["cumulative"]
    assert published["Amendment 8, December: gpt-6-astra minus gpt-5.6-sol"] == f"+{p2b['mean']} ({p2b['n']} tasks)"
    a62 = json.loads((RECORDS / "astra62_head45_readout_20261224/comparison.json").read_text("utf-8"))["comparisons"][1]
    assert published["exp060: gpt-6.2-astra minus gpt-5.6-sol"] == (
        f"{a62['gaps']['scored_for_both']['gap']} ({a62['gaps']['scored_for_both']['tasks']} tasks)")
    drop = [Fraction(row[1].split()[0]) - Fraction(row[2].split()[0]) for row in expected[:4]]
    assert max(map(abs, drop)) < Fraction(1, 4) and "less than a quarter of a point" in FLAT


def test_the_split_of_the_202_tasks():
    """The record of exp059, section 9: the 45 tasks of the earlier test, and the other 157 with every marked task."""
    text = _flat(RECORDS / "astra220_readout_20261224.md")
    pairs = _pairs(ASTRA["with_retry"], SOL["with_retry"], list(ASTRA["first_attempt"]))
    earlier = {task for task in _scores("exp049_sol_ctl20", "exp051_sol_ctl25")}
    assert len(earlier) == 45
    sides = [[pair for pair in pairs if (pair[0] in earlier) is old] for old in (True, False)]
    left = [pair for pair in sides[1] if pair[0][:8] not in NOVEMBER]
    figures = [(len(side), _mean([delta for _task, delta in side])) for side in (*sides, left)]
    assert figures == [(45, "1.47"), (157, "-3.05"), (153, "-2.13")] and len(sides[1]) - len(left) == len(NOVEMBER)
    assert ("On the 45 tasks of the earlier test it is 1.47 points ahead of gpt-5.6-sol's November answers, and on the other "
            "157 it is 3.05 behind. (Added on 2026-12-25: all four tasks whose answers hold content of the answer key are "
            "among the 157. Without them it is 2.13 behind over 153.)") in text


def test_the_first_look_of_december_holds_no_marked_task():
    pairs = _pairs(_scores("exp048_astra_head20"), _scores("exp049_sol_ctl20"), list(_scores("exp048_astra_head20")))
    assert len(pairs) == 19 and not {task[:8] for task, _delta in pairs} & {*NOVEMBER, *DECEMBER}
    assert "the first look of the December test (19 tasks," in FLAT


def test_the_five_tasks_against_github_copilot():
    five = {short: _scores(run) for short, run in FIVE.items()}
    common = [task for task in five["exp036"] if all(scores[task] is not None for scores in five.values())]
    assert len(common) == 3
    assert _tables(TEXT, "| Average over | exp036 |") == [
        ["all five tasks, no file counted as 0", *(_of_all(scores)[0] for scores in five.values())],
        ["the four without 02aa1805", *(_of_all(_without(scores, WELLS))[0] for scores in five.values())],
        ["the three with a score in every run",
         *(_mean([scores[task] for task in common]) for scores in five.values())]]
    exact = Fraction(sum(score or 0 for score in _without(five["exp044"], WELLS).values()), 400)
    assert exact == Fraction("92.345") and "(92.34 is 92.345 before rounding, and 92.35 in the table.)" in FLAT
    # What our pages print for the four Copilot runs, and the one figure of the first line that had been published.
    printed = [_printed(FIVE[short]) for short in ("exp043", "exp044", "exp045", "exp046")]
    assert (f"Of the first line only exp036's {_of_all(five['exp036'])[0]} had been published. For the four Copilot runs our "
            "pages print the average of the four tasks with a score: {}, {}, {} and {}.".format(*printed)) in FLAT
    # In three of the four Copilot runs 02aa1805 has no file, and in the fourth it has a score.
    (wells,) = [task for task in five["exp036"] if task.startswith("02aa1805")]
    assert [five[run][wells] is None for run in ("exp043", "exp044", "exp045", "exp046")] == [True, True, True, False]
    # Beside gpt-5.4: the record of 9 November.
    parity = json.loads((RECORDS / "exp035_parity_regrade_20261109.json").read_text("utf-8"))["compare"]
    older = Fraction(str(parity["this"]["fixed_denominator_mean_pct"]))
    newer = Fraction(str(parity["other"]["fixed_denominator_mean_pct"]))
    assert P2.two_dp(newer) == _of_all(five["exp036"])[0]
    assert f"exp036 had {_of_all(five['exp036'])[0]} and gpt-5.4 {P2.two_dp(older)}" in FLAT
    # gpt-5.4 had no file for 02aa1805, so its other four carry the whole sum.
    four = _of_all(_without(five["exp036"], WELLS))[0]
    assert f"Without 02aa1805 it is {four} against {P2.two_dp(older * 5 / 4)}" in FLAT
    left = _without(five["exp036"], WELLS)
    leads = [P2.two_dp(newer - older), P2.two_dp(Fraction(sum(score or 0 for score in left.values()), 400) - older * 5 / 4)]
    assert f"So a lead of {leads[0]} points becomes one of {leads[1]}" in FLAT
    assert f"lead over gpt-5.4 shrinks from {leads[0]} points to {leads[1]}" in FLAT
    # gpt-5.4's own published grade: no file for 02aa1805, and another score for 3baa0009 than the second judging gave.
    grade = _grade("exp035_codex_foundry_full220")
    assert grade[wells]["error"] == "no_deliverables"
    older_grade = {task: None if grade[task]["error"] else P2.hundredths(grade[task]["pct"]) for task in five["exp036"]}
    assert _of_all(older_grade)[0] == "52.22"
    assert "gpt-5.4 handed in no file for 02aa1805, because Azure's content filter stopped it, and that counts as 0" in FLAT
    assert f"With exp035's published grade it is {_of_all(older_grade)[0]}" in FLAT
    # Most of the lead was this one task.
    assert Fraction(five["exp036"][wells], 500) / (newer - older) > Fraction(9, 10) and "Most of that lead was the marked task" in FLAT
    # The orders that change, against three of the four Copilot runs.
    whole = {short: Fraction(_of_all(scores)[0]) for short, scores in five.items()}
    without = {short: Fraction(_of_all(_without(scores, WELLS))[0]) for short, scores in five.items()}
    ahead = lambda side: {short for short in five if side["exp036"] > side[short]}  # noqa: E731
    assert ahead(whole) == {"exp043", "exp045"} and ahead(without) == {"exp046"}
    behind, lead = whole["exp046"] - whole["exp036"], without["exp036"] - without["exp046"]
    assert (f"On all five tasks exp036 is ahead of exp043 and exp045 and {P2.two_dp(behind)} points behind exp046. Without "
            f"02aa1805 it is behind exp043 and exp045 and {P2.two_dp(lead)} points ahead of exp046.") in FLAT
    assert "exp036's order against three of the same model's four runs in GitHub Copilot changes" in FLAT


# -- amendment 16 -----------------------------------------------------------------------------------


def test_amendment_16_has_the_same_tasks_and_figures():
    text = AMENDMENT.read_text("utf-8")
    flat = " ".join(text.split())
    answers = [(row[0][:8], row[1], row[2]) for row in _tables(TEXT, "| Task | Run | Score |")]
    marked = [(row[0].strip("`"), row[1], row[2]) for row in _tables(text, "| Task | Run | Score |")]
    assert sorted((task[:8], run, score) for task, run, score in marked) == sorted(answers)
    assert {task for task, _run, _score in marked} < {*SOL["with_retry"]}
    rows = {row[0].split(" (")[0]: row[1:] for row in _tables(text, "| Reading | As published |")}
    section = _tables(TEXT, "| Figure | As published |")
    main = next(i for i, row in enumerate(section) if row[0].startswith("exp059:"))
    test = next(i for i, row in enumerate(section) if row[0].startswith("Amendment 8"))
    for name, at in (("The 220", main), ("P2b", test)):
        for cell, column in ((0, 1), (1, 2)):
            gap, pairs = re.match(r"(\S+) \((\d+) tasks\)", section[at][column]).groups()
            assert rows[name][cell] == f"{pairs} pairs, {gap}, lower bound {section[at + 1][column]}"
    p2 = json.loads((RECORDS / "astra_p2_readout_20261219/p2_readout.json").read_text("utf-8"))
    assert rows["P2"][0].startswith("19 pairs, +1.82, lower bound +0.15") and "1.82" in json.dumps(p2)
    # The sentences it corrects stand in amendment 3 as quoted.
    third = " ".join((REPO_ROOT / "docs/astra-preregistration-amendment-3.md").read_text("utf-8").split())
    quoted = "did not call Codex's remote web search or the deployment did not serve it"
    assert quoted in third and quoted in flat
    assert "Both held catalog entries declare `supports_search_tool` true" in third
    assert "This is disclosed, not acted on" in third and '"disclosed, not acted on"' in FLAT
    assert "amendments 1 to 15, and edits none of them" in flat
    # Both files mark an answer by the same definition.
    for text_of in (flat, FLAT):
        assert "stands in neither the task, its files nor any other public source that we compared" in text_of or (
            "stand in neither the task, its files nor any other public source that we compared" in text_of)
        assert "a pattern that only the key explains" in text_of


# -- the text ---------------------------------------------------------------------------------------


def test_every_link_into_the_repository_leads_somewhere():
    for path in (RECORD, AMENDMENT):
        links = [link for link in re.findall(r"\]\(([^)]+)\)", path.read_text("utf-8"))
                 if not link.startswith("https://")]
        assert links and [link for link in links if not (path.parent / link).exists()] == []
    for run in re.findall(r"huggingface\.co/datasets/HyeonSang/(\w+)/tree/([0-9a-f]{40})", TEXT):
        assert [path for path in GRADES.glob(f"{run[0]}__*__inference_{run[1]}__*") if REPLACED not in path.name]


def test_the_record_says_what_it_does_not_know():
    for sentence in ("This record is about a mistake in our own setup", "There may be more",
                     "we cannot rule out that the model knew it from its training",
                     "We had seen the first signs and did not follow them up",
                     "Nobody can repeat our searches from this repository",
                     "We did not see the model open the key", "No list of commands was kept for these runs",
                     "No published score, grade or pre-registration changes",
                     "The instructions that Codex adds even said that it may read files",
                     "The sandbox permits reading files, and editing files in `cwd` and `writable_roots`",
                     "Nothing in the transcript shows that it looked for an answer key or knew that there was one",
                     "It cannot check what needs the answers themselves",
                     "**Every figure in the last column is new and was worked out after the scores were seen.**",
                     "**Is the key still within reach?** It was in every run of this kind up to the day of this record",
                     "could read none of the 268 closed places", "No model has worked behind it yet", "The key is public too"):
        assert sentence in FLAT
    for path in (RECORD, AMENDMENT):
        text = path.read_text("utf-8")
        # Nothing private in a public text.
        assert not re.search(r"\.azure\.com|/Users/|[\w.+-]+@[\w-]+\.\w+", text)
