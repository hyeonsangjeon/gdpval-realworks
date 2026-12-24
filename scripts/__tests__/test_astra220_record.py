"""astra220_readout_20261224.md, the record of gpt-6-astra's 220 (exp059), held to the committed files.

Every row of its tables, the tasks without a score, the retried tasks and the
sentences that carry a figure are made here from the two readouts, the entry
and the grades that the entry's parts file pins by name and digest. A grade or
a run that comes later changes nothing here. The entry itself is rebuilt by
test_compose_full220.py. Model-free and offline.
"""
from __future__ import annotations

import hashlib
import json
import random
import re
from collections import Counter
from fractions import Fraction
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
RECORD = RECORDS / "astra220_readout_20261224"
TEXT = RECORD.with_suffix(".md").read_text("utf-8")
FLAT = " ".join(TEXT.split())


def _json(path: Path) -> dict:
    return json.loads(path.read_text("utf-8"))


FIRST, WITH = _json(RECORD / "first_attempt.json"), _json(RECORD / "with_retry.json")
SOL_FIRST, SOL_WITH = (_json(RECORDS / f"sol220_readout_20261128/{name}.json")
                       for name in ("first_attempt", "with_retry"))
SPEC = _json(REPO_ROOT / "data/grades/_composite/exp059_astra_full220.json")
META = _json(REPO_ROOT / "batch-runner/results/exp059_astra_full220/report/report_data.json")["meta"]
RUNS = [part["experiment_id"] for part in SPEC["parts"]]


def _rows(readout: dict) -> dict[str, dict]:
    return {task["task_id"]: task for task in readout["tasks"]}


OLD, NEW, SOL = _rows(FIRST), _rows(WITH), _rows(SOL_WITH)


def _grades(composite: str) -> dict[str, dict[str, dict]]:
    """run -> task -> grade row, at the bytes the parts file pins."""
    grades = {}
    for part in _json(REPO_ROOT / f"data/grades/_composite/{composite}.json")["parts"]:
        raw = (REPO_ROOT / f"data/grades/{part['grade_id']}.json").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == part["grade_sha256"]
        grades[part["experiment_id"]] = {task["task_id"]: task for task in json.loads(raw)["tasks"]}
    return grades


@pytest.fixture(scope="module")
def grades() -> dict[str, dict[str, dict]]:
    return _grades("exp059_astra_full220")


@pytest.fixture(scope="module")
def sol_grades() -> dict[str, dict[str, dict]]:
    return _grades("exp042_sol_full220")


def _pct(row: dict) -> Fraction:
    return Fraction(str(row["pct"]))


def _two(value) -> str:
    return f"{float(value):.2f}"


def _judged(row: dict) -> bool:
    return row["cause"] == "judged"


def _table(header: str) -> list[list[str]]:
    """The rows of the tables whose header line starts with ``header``."""
    rows, lines = [], TEXT.splitlines()
    for i, line in enumerate(lines):
        if line.startswith(header):
            for row in lines[i + 2:]:
                if not row.startswith("|"):
                    break
                rows.append([cell.strip() for cell in row.strip("|").split("|")])
    assert rows, f"no table starts with {header}"
    return rows


def _says(*pieces: str) -> None:
    for piece in pieces:
        assert " ".join(piece.split()) in FLAT, f"the record does not say: {piece}"


WORDS = dict(enumerate("zero one two three four five six seven eight nine ten eleven twelve".split()))


def _self_reports(readout: dict, record: str) -> dict[str, dict]:
    """task -> its row in the published report of the run that its counted answer comes from."""
    runs = {task["stage"] for task in readout["tasks"]}
    rows = {(run, row["task_id"]): row for run in runs
            for row in _json(RECORDS / record / f"self_reports/{run}.self_report.json")["task_results"]}
    return {task["task_id"]: rows[task["stage"], task["task_id"]] for task in readout["tasks"]}


def _deltas() -> dict[str, Fraction]:
    """gpt-6-astra minus gpt-5.6-sol, per task with a score for both, in the order the bound is drawn from."""
    return {task: _pct(NEW[task]) - _pct(SOL[task]) for task in OLD if _judged(NEW[task]) and _judged(SOL[task])}


def _mean_over(tasks) -> tuple[int, str]:
    deltas = [delta for task, delta in _deltas().items() if tasks(task)]
    return len(deltas), _two(sum(deltas) / len(deltas))


def _parts(run: str) -> list[dict]:
    paths = RECORDS.glob(f"*/controls_records/{run}.run-*.sol_batch_controls_condition_a.json")
    return [_json(path) for path in sorted(paths)]


def _days(moments: list[str]) -> list[int]:
    assert {moment[:8] for moment in moments} == {"2026-12-"}
    return sorted({int(moment[8:10]) for moment in moments})


# -- the scores -------------------------------------------------------------------------------


def test_the_runs(grades):
    first = {**{run: FIRST for run in RUNS[:-1]}, RUNS[-1]: WITH}
    for run, row in zip(RUNS, _table("| Run | Tasks |"), strict=True):
        tasks = [task for task in first[run]["tasks"] if task["stage"] == run]
        solved = _days([attempt["at_utc"] for part in _parts(run) for attempt in part["attempts"]])
        judged = _days([task["graded_at"] for task in grades[run].values()])
        assert row == [run[:6] + (", the retry" if run == RUNS[-1] else ""), str(len(tasks)),
                       str(sum(bool(task["files"]) for task in tasks)), str(sum(map(_judged, tasks))),
                       " and ".join(map(str, solved)), " and ".join(map(str, judged))]
    assert WITH["summary"]["one_grader"] is True
    assert META["composition"]["comparison"]["served_model"] == {"checked": RUNS, "not_checked": []}


def test_the_scores():
    sides = [readout["summary"] | {"n": sum(map(_judged, readout["tasks"]))}
             for readout in (FIRST, WITH, SOL_FIRST, SOL_WITH)]
    assert _table("| Average |") == [
        ["over the tasks with a score", *(f"{_two(s['score_judged_only'])} ({s['n']} tasks)" for s in sides)],
        ["over all 220, a task without a score as 0", *(_two(s["score_fixed_denominator"]) for s in sides)],
        ["over all 220, items without a mark as 0 too", *(_two(s["score_full_item_denominator"]) for s in sides)]]
    _says("scored 84.49 out of 100 on the 205 tasks that have a score", "the average over all 220 to 78.73",
          "has 195 scores, 84.62 on average, and 75.01 over all 220")
    zeros = [task for task in NEW.values() if not _judged(task)]
    graders = [task for task in zeros if task["cause"].startswith("grader")]
    _says(f"Counted as 0, the {len(zeros)} tasks without a score",
          f"For these {len(graders)} tasks gpt-6-astra handed in files, but our grader gave no score",
          f"The other {len(zeros) - len(graders)} tasks ended without files")
    # The same averages, worked out from the rows.
    for tasks, side in zip((OLD, NEW, _rows(SOL_FIRST), SOL), sides):
        scored = [_pct(task) for task in tasks.values() if _judged(task)]
        assert _two(sum(scored) / len(scored)) == _two(side["score_judged_only"])
        assert _two(sum(scored) / 220) == _two(side["score_fixed_denominator"])


def test_the_comparison():
    comparison = META["composition"]["comparison"]
    both, zero = comparison["judged_for_both"], comparison["with_retry"]["unjudged_as_zero"]
    assert _table("| Over |") == [
        [f"the {both['tasks']} tasks with a score for both", _two(both["this"]), _two(both["other"]),
         _two(both["mean_difference"]), _two(both["lower_bound"])],
        ["all 220, a task without a score as 0", _two(zero["this"]), _two(zero["other"]), _two(zero["difference"]),
         "not computed"]]
    assert _mean_over(lambda task: True) == (both["tasks"], _two(both["mean_difference"])) == (202, "-2.04")
    _says(f"scored higher on {both['higher']}, lower on {both['lower']} and the same on {both['equal']}",
          f"on the {both['tasks']} tasks that have a score for both, gpt-6-astra got 2.04 points less on average "
          "(84.48 against 86.52)")
    drift = _json(REPO_ROOT / comparison["judge_drift"]["record"])["drift_noise"]["drift"]
    up, down = (sum(sign * Fraction(row["delta"]) > 0 for row in drift["rows"]) for sign in (1, -1))
    _says(f"the same {drift['n']} answers of gpt-5.6-sol got {drift['mean']} points more on average than in November, "
          f"but {up} went up and {down} went down")
    (picked,) = [task for task in NEW if task.startswith("a45bc83b")]
    assert _mean_over(lambda task: task != picked) == (201, "-1.89")
    _says(f"a45bc83b, where gpt-6-astra scored {_two(-_deltas()[picked])} points less",
          "Without this task the difference is -1.89 over 201 tasks")
    only_sol = [NEW[task]["cause"] for task in NEW if _judged(SOL[task]) and not _judged(NEW[task])]
    only_astra = {SOL[task]["cause"] for task in NEW if _judged(NEW[task]) and not _judged(SOL[task])}
    assert (sum(not cause.startswith("grader") for cause in only_sol), only_astra) == (6, {"content_filter"})
    assert sum(_judged(NEW[task]) and not _judged(SOL[task]) for task in NEW) == 3
    _says("no files on 6 tasks where gpt-5.6-sol has a score",
          "lost 3 tasks to the content filter where gpt-6-astra has")
    p2b = _json(RECORDS / "astra_p2b_readout_20261220/p2b_readout.json")
    assert p2b["decision"]["verdict"] == "NO-GO"
    _says(f"On the {p2b['cumulative']['n']} tasks with a score for both, gpt-6-astra was {p2b['cumulative']['mean']} "
          f"points ahead, with a lower bound of {p2b['cumulative']['lb']}. It needed 3 points and a bound above 0")


# -- the tasks without a score ------------------------------------------------------------------

WHY = {"turn_timeout": "Reached our 30-minute limit", "content_filter": "Azure's content filter stopped the answer",
       "grader_refusal": "The file picker gave up"}
SOL_HAS_NONE = {"content_filter": "none: the content filter", "grader_refusal": "none: the file picker gave up",
                "grader_other": "none: its Word file failed in the same way"}


def test_the_fifteen_tasks_without_a_score(grades):
    rows = _table("| Task | Whose work it is | Run | W")
    zeros = {task[:8]: row for task, row in NEW.items() if not _judged(row)}
    assert len(rows) == len(zeros) == 15 and {row[0] for row in rows} == set(zeros)
    assert [row[0] for row in rows[:8]] == [row[0] for row in rows if not zeros[row[0]]["files"]]
    for task, work, run, why, other in rows:
        zero = zeros[task]
        sol = SOL[zero["task_id"]]
        assert work == grades[zero["stage"]][zero["task_id"]]["occupation"] and run == zero["stage"][:6]
        assert why == WHY.get(zero["cause"], why)
        assert other == (_two(sol["pct"]) if _judged(sol) else SOL_HAS_NONE[sol["cause"]])
    causes = Counter(zero["cause"] for zero in zeros.values())
    assert causes == {"turn_timeout": 5, "content_filter": 2, "model_other": 1, "grader_refusal": 5, "grader_other": 2}
    # The entry's page prints the same: whose loss each is, and the five that hit only gpt-6-astra.
    unscored = META["composition"]["unscored"]
    graders = [task for task in unscored if task["outcome"] == "grader_side"]
    assert {task["task_id"][:8] for task in graders} == {row[0] for row in rows[8:]}
    assert [task["task_id"][:8] for task in graders if task["other_scored"]] == [
        "8079e27d", "46fc494e", "8077e700", "9a8c8e28", "a941b6d8"] == [row[0] for row in rows[8:13]]
    # The pages link to these two headings (`noScoreNote` and `comparisonView` in src/lib/composedReport.ts).
    assert "\n## 4. The tasks without a score\n" in TEXT and "\n## 7. What was not the same\n" in TEXT
    alone = WORDS[sum(task["other_scored"] for task in graders)]
    _says(f"The first {alone} hit only gpt-6-astra, so the comparison over all 220 is not even-handed",
          f"{alone} of our grader's {len(graders)} zeros hit only gpt-6-astra",
          f"gpt-5.6-sol has a score on those {alone} tasks",
          f"Our grader gave no score to {alone} answers of gpt-6-astra",
          f"{WORDS[15 - len(graders)].capitalize()} ended without files",
          f"{WORDS[len(graders)].capitalize()} left files, and our grader gave no score")


def test_why_our_grader_gave_no_score(grades, sol_grades):
    def row(run: str, task: str, source: dict) -> dict:
        (found,) = [value for key, value in source[run].items() if key.startswith(task)]
        return found

    for run, task in (("exp052_astra_rest88", "8079e27d"), ("exp052_astra_rest88", "46fc494e"),
                      ("exp052_astra_rest88", "8077e700"), ("exp056_astra_retry", "9a8c8e28"),
                      ("exp053_astra_rest87", "7de33b48")):
        assert row(run, task, grades)["selection_error"] == "no requested format among format variants"
    looks = row("exp056_astra_retry", "a941b6d8", grades)["items"]
    assert {item["evidence"] for item in looks} == {"task_visual_budget_exceeded:required_calls=294,cap=112"}
    assert (len(looks), {len(item["selected_paths"]) for item in looks}) == (49, {6}) and 49 * 6 == 294
    sols = row("exp040_sol_last97", "a73fbc98", sol_grades)
    cut = [item for item in sols["items"] if item["score_excluded"]]
    assert {item["evidence"] for item in cut} == {"task_visual_budget_exceeded:required_calls=136,cap=112"}
    assert len(cut) == 34 and sols["error"] is None
    for run, source in (("exp053_astra_rest87", grades), ("exp039_sol_next98", sol_grades)):
        word = row(run, "5d0feb24", source)["items"]
        assert len(word) == 46 and all("LibreOffice conversion failed" in item["evidence"] for item in word)
    assert any("INCOMPLETE" in Path(name).name for name in next(
        task["files"] for task in NEW.values() if task["task_id"].startswith("8079e27d")))
    _says("It would have needed 294 looks at pictures, and the limit is 112 a task", "for each of the 49 items",
          "over the limit as well (136 looks). That cost it the marks on 34 items", "all 46 items were left out")


# -- the retry ----------------------------------------------------------------------------------


def test_the_twelve_tasks_that_were_solved_again():
    rows = _table("| Task | First run |")
    retried = [entry["task_id"] for entry in META["composition"]["retry_replaces"]]
    assert [row[0] for row in rows] == [task[:8] for task in retried]
    looked_up = {entry["task_id"]: entry for entry in FIRST["summary"]["looked_up"]}
    legs = {attempt["task_id"]: part["header"]["github"]["run_id"] for run in RUNS[:-1] for part in _parts(run)
            for attempt in part["attempts"]}
    for task, (_, run, github, words, score) in zip(retried, rows, strict=True):
        assert (run, github) == (OLD[task]["stage"][:6], legs[task])
        assert score == (_two(NEW[task]["pct"]) if _judged(NEW[task]) else "none (section 4)")
        if task in looked_up:
            line = looked_up[task]["log_line"].split("✗ the Codex turn failed: ")[1]
            assert words == re.sub(r", mem=\d+MB$", "", line) and github == looked_up[task]["run_id"]
        else:
            assert OLD[task]["error_category"] == "transport_error" and "Transport error" in words
    assert len(looked_up) == 8 and all(NEW[task]["files"] for task in retried)
    scored = [_pct(NEW[task]) for task in retried if _judged(NEW[task])]
    late = [task for task in retried if task in looked_up and looked_up[task]["verdict"] == "azure_timeout"]
    assert (len(scored), _two(sum(scored) / len(scored))) == (10, "81.82")
    assert [task[:8] for task in late] == ["24d1e93f", "a45bc83b", "9a8c8e28", "a941b6d8"]
    assert _two(sum(_pct(NEW[task]) for task in late) / 220) == "0.74"
    every, four, two = (WORDS[len(tasks)] for tasks in (retried, late, [t for t in late if _judged(NEW[t])]))
    _says(f"The other {WORDS[len(looked_up)]} were looked up in the job log")
    _says(f"All {every} left files this time, and {WORDS[len(scored)]} have a score, 81.82 on average",
          f"{every.capitalize()} tasks ended when a request to Azure broke off",
          f"{four.capitalize()} of the {every} rest on a rule that was written after the losses were known",
          "24d1e93f, a45bc83b, 9a8c8e28 and a941b6d8",
          f"{two.capitalize()} of the {four} now have a score, and those {two} make up 0.74 of the 78.73",
          f"The other {WORDS[len(retried) - len(late)]} are Azure's by section 6")


# -- the rest of the tables -----------------------------------------------------------------------


def test_the_booked_amounts():
    assert _table("| Run | Solving, USD |") == [
        [stage["stage"][:6], _two(stage["solve_usd"]), _two(stage["grading_usd"])]
        for stage in WITH["summary"]["stages"]]
    assert {(entry["what"], entry["basis"]) for entry in META["composition"]["booked"]} == {
        ("solving", "astra_list_20261216"), ("judging", "tenant_observed_20261126")}
    assert {stage["narrative_allowance_usd"] for stage in WITH["summary"]["stages"]} == {2.0}


def test_the_tasks_judged_by_ear():
    heard = META["composition"]["listening"]["tasks"]
    assert _table("| Task | Whose work it is | gpt-6-astra: score | Items heard | Heard, without a mark") == [
        [task["task_id"][:8], task["occupation"], _two(NEW[task["task_id"]]["pct"]), str(task["items"]),
         str(task["without_verdict"]), _two(SOL[task["task_id"]]["pct"]), str(task["other_items"]),
         str(task["other_without_verdict"])] for task in heard]
    assert [task["task_id"][:8] for task in heard if not task["items"]] == ["c94452e4"]
    _says(f"{WORDS[sum(task['items'] > 0 for task in heard)]} of its answers were judged partly by ear, and "
          f"{WORDS[sum(task['other_items'] > 0 for task in heard)]} of gpt-5.6-sol's")


def test_the_days_and_the_machine_images(grades, sol_grades):
    assert {part["runner_image"] for part in META["parts"]} == {"20261129.29.1"}
    sols = _json(REPO_ROOT / "batch-runner/results/exp042_sol_full220/report/report_data.json")["meta"]["parts"]
    images = {part["experiment_id"][:6]: part["runner_image"] for part in sols}
    assert images["exp039"] == images["exp040"]

    def span(days: list[str]) -> str:
        assert {day[:8] for day in days} in ({"2026-12-"}, {"2026-11-"})
        return f"{int(min(days)[8:10])} to {int(max(days)[8:10])} {'December' if days[0][5:7] == '12' else 'November'}"

    assert _table("| | gpt-6-astra, all five runs |")[:3] == [
        ["Runs started, 2026", *(span([part["date"] for part in parts]) for parts in (META["parts"], sols))],
        ["Judged, 2026", *(span([task["graded_at"] for run in source.values() for task in run.values()])
                           for source in (grades, sol_grades))],
        ["GitHub's machine image, solving and judging", "20261129.29.1",
         f"exp037: {images['exp037']}. exp039 and exp040: {images['exp039']}. exp041: {images['exp041']}"]]
    catalogs = [{model["slug"] for model in _json(REPO_ROOT / f"batch-runner/codex_catalogs/codex-0.147.0-models-{name}"
                                                  "-1m.json")["models"]} for name in ("astra", "gpt56-sol")]
    assert catalogs[0] == {"gpt-6-astra"} and "gpt-5.6-sol" in catalogs[1]
    assert _table("| | gpt-6-astra, all five runs |")[4] == [
        "Codex's list of models", "gpt-6-astra only", f"gpt-5.6-sol and {WORDS[len(catalogs[1]) - 1]} others"]
    attempts = [attempt for run in RUNS for part in _parts(run) for attempt in part["attempts"]]
    assert not any(attempt["request_sizes"]["sub_agent_threads"] for attempt in attempts)
    _says(f"None of gpt-6-astra's {len(attempts)} attempts started one")


def test_what_was_looked_at_after_the_scores():
    refused = [task for task in NEW if NEW[task]["cause"].startswith("grader")]
    assert {task for task in SOL if SOL[task]["cause"].startswith("grader")} < set(refused) and len(refused) == 7
    left = [task for task in NEW if task not in refused]
    mine, theirs = (sum(_pct(side[task]) for task in left if _judged(side[task])) / len(left) for side in (NEW, SOL))
    assert (len(left), _two(mine), _two(theirs), _two(mine - theirs)) == (213, "81.31", "84.42", "-3.11")
    _says("On the 213 that remain, with every other task without a score as 0, gpt-6-astra averages 81.31 and "
          "gpt-5.6-sol 84.42. The difference is -3.11 and not -4.98")
    order = sorted(_deltas(), key=_deltas().get)
    worst, best = order[:2], order[-2:]
    assert [task[:8] for task in worst] == ["0353ee0c", "0818571f"]
    assert sum(_deltas()[task] for task in worst) / sum(_deltas().values()) > Fraction(1, 3)
    assert _mean_over(lambda task: task not in worst) == (200, "-1.31")
    assert _mean_over(lambda task: task not in best) == (200, "-2.29")
    assert _mean_over(lambda task: task not in worst + best) == (198, "-1.55")
    scores = {task[:8]: (_two(NEW[task]["pct"]), _two(SOL[task]["pct"])) for task in NEW}
    _says("On 0353ee0c gpt-6-astra scored {} and gpt-5.6-sol {}".format(*scores["0353ee0c"]),
          "On 0818571f it was {} against {}".format(*scores["0818571f"]),
          "Without these two the difference is -1.31 over 200 tasks (not the calculation of the -1.31 over 198 tasks in "
          "section 3). Without gpt-6-astra's two largest gains instead it is -2.29, and without all four it is -1.55")
    earlier = lambda task: OLD[task]["stage"] in RUNS[:2]  # noqa: E731
    assert (_mean_over(earlier), _mean_over(lambda task: not earlier(task))) == ((45, "1.47"), (157, "-3.05"))
    _says("On the 45 tasks of the earlier test it is 1.47 points ahead of gpt-5.6-sol's November answers, and on the "
          "other 157 it is 3.05 behind")


def test_the_interval_of_the_main_difference():
    # Section 7 of the pre-registration, read at both ends of the same 100,000 sorted means.
    deltas = [int(delta * 100) for delta in _deltas().values()]
    rng = random.Random(20261217)
    means = sorted(sum(deltas[rng.randrange(len(deltas))] for _ in deltas) for _ in range(100_000))
    low, bound, high = (Fraction(means[place], 100 * len(deltas)) for place in (2_499, 4_999, 97_500))
    assert str(bound) == META["composition"]["comparison"]["judged_for_both"]["lower_bound_exact"]
    _says(f"a 95% interval for the -2.04: from {_two(low)} to {_two(high)}")


# A website or an online source that could not be reached, also where the 300 characters end inside the word.
NO_WEB = re.compile(r"\buna(vail\w*)?\b|\binac(cessible)?\b|unreachable|\bblocked\b|\bdisabled\b|\bfailed\b"
                    r"|[Nn]etwork restrictions|could not be verified")
# Read by hand: what these two could not get is a field of a table and a check on AWS.
NOT_THE_WEB = {"f2986c1f", "4122f866"}


def _without_web(readout: dict, record: str) -> set[str]:
    messages = {task: row.get("deliverable_summary") or "" for task, row in _self_reports(readout, record).items()}
    assert max(map(len, messages.values())) == 300
    return {task for task, text in messages.items()
            if task[:8] not in NOT_THE_WEB and NO_WEB.search(re.sub(r"\]\([^)]*\)", "]", text))}


def test_the_tasks_where_the_web_could_not_be_reached():
    mine = _without_web(WITH, RECORD.name)
    assert len(mine) == 41 and _without_web(SOL_WITH, "sol220_readout_20261128") == set()
    assert {task[:8] for task in mine} > {"0353ee0c", "0818571f", "2696757c", "c94452e4"}
    said, others = _mean_over(lambda task: task in mine), _mean_over(lambda task: task not in mine)
    assert (said, others) == ((37, "-11.02"), (165, "-0.03"))
    _says("keep the first 300 characters of the last message of each answer",
          f"In {len(mine)} of gpt-6-astra's 220 they say that a website or an online source could not be reached. In "
          f"gpt-5.6-sol's 220 we found none. On the {said[0]} of these tasks with a score for both the difference is "
          f"{said[1]}. On the other {others[0]} it is {others[1]}",
          f"lies on {said[0]} tasks where gpt-6-astra wrote that it could not reach the web.** On the other "
          f"{others[0]} the two are level")


# gpt-5.6-sol's answers that hold content of the answer key (answer_key_on_runner_20261225.md, section 3).
MARKED = ("0353ee0c", "02aa1805", "1d4672c8", "f2986c1f")


def test_the_correction_of_25_december():
    """What the correction adds. The figures without the marked tasks are held in test_answer_key_record.py too.

    Not held here: the 13 and the 88 tasks. They were counted in the full last messages and in the files, which are on
    Hugging Face and not in the repository.
    """
    deltas = {task: delta for task, delta in _deltas().items() if task[:8] not in MARKED}
    assert _mean_over(lambda task: task[:8] not in MARKED) == (198, "-1.31")
    rng, drawn = random.Random(20261217), [int(delta * 100) for delta in deltas.values()]
    means = sorted(sum(drawn[rng.randrange(len(drawn))] for _ in drawn) for _ in range(100_000))
    assert _two(Fraction(means[4_999], 100 * len(drawn))) == "-2.43"
    left = [task for task in NEW if task[:8] not in MARKED]
    zero = sum((_pct(NEW[task]) if _judged(NEW[task]) else 0) - (_pct(SOL[task]) if _judged(SOL[task]) else 0)
               for task in left) / len(left)
    assert (len(left), _two(zero)) == (216, "-4.37")
    ends = [_two(Fraction(means[at], 100 * len(drawn))) for at in (2_499, 97_500)]
    # The December test without its marked tasks: held in test_answer_key_record.py, and the same figures as there.
    other = " ".join((RECORDS / "answer_key_on_runner_20261225.md").read_text("utf-8").split())
    assert "| +1.32 (42 tasks) | +2.52 (40 tasks) | | its one-sided 95% lower bound | -1.15 | +0.76 |" in other
    assert f"| its 95% interval | -3.67 to -0.59 | {ends[0]} to {ends[1]} |" in other
    _says("Without both tasks gpt-6-astra was 2.52 points ahead over 40 tasks, with a lower bound of +0.76. The 2.52 is still "
          "less than 3, so the no stands", "without the four tasks whose answers hold content of the answer key it is "
          f"{ends[0]} to {ends[1]} for the -1.31. That leaves out 0 too, but only just")
    _says("**Corrected on 2026-12-25.** By a mistake in our own setup, the answer key lay on the machine that the models "
          "worked on. Four of gpt-5.6-sol's answers hold content of it. That the model read it there is very likely, but we did "
          "not see it",
          "Without these four tasks gpt-6-astra got 1.31 points less, not 2.04",
          f"Its answers to {', '.join(MARKED[:3])} and {MARKED[3]} hold content of the answer key. Without these tasks "
          "the difference is -1.31 over 198 tasks, with a lower bound of -2.43. Over all tasks that remain, a task "
          "without a score as 0, it is -4.37 over 216")

    # What the gap on the 37 tasks is made of.
    lost = {task: -_deltas()[task] for task in _without_web(WITH, RECORD.name) if task in _deltas()}
    points = {task[:8]: _two(value) for task, value in lost.items()}
    key = sum(value for task, value in lost.items() if task[:8] in MARKED)
    (closed,) = [value for task, value in lost.items() if task.startswith("0818571f")]
    whole, *parts = [round(value) for value in (sum(lost.values()), key, closed, sum(lost.values()) - key - closed)]
    assert (whole, parts, sum(parts), len(lost) - 4) == (408, [110, 69, 228], 407, 33)
    assert "f2986c1f" not in points
    outside = _two(-next(delta for task, delta in _deltas().items() if task.startswith("f2986c1f")))
    _says("gpt-6-astra has 408 points less on them in all (the parts are rounded, so they add up to 407)", f"110 points lie on three tasks where gpt-5.6-sol's answer "
          f"holds content of the answer key: {points['0353ee0c']} on 0353ee0c, {points['02aa1805']} on 02aa1805 and "
          f"{points['1d4672c8']} on 1d4672c8. A fourth, f2986c1f, is outside the 37 and makes up {outside} points",
          "69 points lie on 0818571f", "228 points lie on the other 33 tasks",
          f"It got {points['90f37ff3']} points more")

    # Without the marked tasks, which all lie among the 157.
    earlier = {task for task in OLD if OLD[task]["stage"] in RUNS[:2]}
    assert _mean_over(lambda task: task not in earlier and task[:8] not in MARKED) == (153, "-2.13")
    assert not {task[:8] for task in earlier} & {*MARKED}
    _says("(Added on 2026-12-25: all four tasks whose answers hold content of the answer key are among the 157. Without them "
          "it is 2.13 behind over 153.)")

    # The checked facts of section 10: the lists have as many tasks as the sentence says.
    counted = re.search(r"in each of (\d+) of its answers: (\d+) were right \(([^)]+)\), (\d+) mostly or partly right "
                        r"\(([^)]+)\), and (\d+) wrong, out of date or made up \(([^)]+)\)", FLAT).groups()
    lists = [re.findall(r"\b[0-9a-f]{8}\b", counted[at]) for at in (2, 4, 6)]
    assert [len(tasks) for tasks in lists] == [int(counted[at]) for at in (1, 3, 5)] == [5, 6, 7]
    assert sum(map(len, lists)) == int(counted[0]) == len({task for tasks in lists for task in tasks})
    assert all(any(task.startswith(short) for task in NEW) for tasks in lists for short in tasks)
    assert len({*lists[0]} & {*MARKED}) == 3
    _says("Three of the 5 right ones are among the four answers that hold content of the answer key")
    counted = re.search(r"In (\d+) answers of gpt-6-astra (\d+) were right \(([^)]+)\), (\d+) mostly or partly right "
                        r"\(([^)]+)\), and (\d+) out of date \(([^)]+)\)", FLAT).groups()
    lists = [re.findall(r"\b[0-9a-f]{8}\b", counted[at]) for at in (2, 4, 6)]
    assert [len(tasks) for tasks in lists] == [int(counted[at]) for at in (1, 3, 5)] == [8, 3, 1]
    assert sum(map(len, lists)) == int(counted[0]) == len({task for tasks in lists for task in tasks})
    assert all(any(task.startswith(short) for task in NEW) for tasks in lists for short in tasks)
    _says("The full list of the facts, and what they were checked against, is not published")

    # The corrected sentences are gone, and each new passage has its date.
    for old in ("we do not know why", "We do not know whether gpt-6-astra did not use it",
                "We do not know what gpt-5.6-sol could reach", "that it had no way to open", "By our own reading"):
        assert old not in FLAT
    assert FLAT.count("2026-12-25)") + FLAT.count("on 2026-12-25") >= 8


ASKS_FOR = {".docx": r"\.docx|\bword (doc|file)|in word", ".xlsx": r"\.xlsx|excel (file|workbook)",
            ".pptx": r"\.pptx|powerpoint", ".pdf": r"\bpdf\b", ".mp4": r"\bmp4\b"}


def test_the_files_that_our_grader_kept_from_the_judge(grades, sol_grades):
    def kept_back(readout: dict, source: dict) -> list[str]:
        found = []
        for task in filter(_judged, readout["tasks"]):
            row = source[task["stage"]][task["task_id"]]
            chosen = row["selected_deliverables"]
            read = {Path(path).suffix.lower() for target in chosen["primary_targets"] for path in target["paths"]}
            aside = {Path(path).suffix.lower() for path in chosen["support_artifacts"]}
            if row["judge_call_count"] and any(
                    item["max_score"] > 0 and item["awarded_score"] == 0 and not item["score_excluded"]
                    and re.search(asks, item["criterion"], re.I)
                    for kind, asks in ASKS_FOR.items() if kind in aside - read for item in row["items"]):
                found.append(task["task_id"][:8])
        return sorted(found)

    mine, sols = kept_back(WITH, grades), kept_back(SOL_WITH, sol_grades)
    assert _mean_over(lambda task: task[:8] not in mine + sols) == (187, "-1.51")
    _says(f"There are {len(mine)} such answers of gpt-6-astra with a score: {', '.join(mine[:-1])} and {mine[-1]}",
          f"There are {len(sols)} of gpt-5.6-sol: {', '.join(sols[:-1])} and {sols[-1]}",
          "Without all these tasks the difference is -1.51 over 187 tasks",
          f"We found this in {len(mine)} answers of gpt-6-astra and in {len(sols)} of gpt-5.6-sol")

    def chosen(task: str) -> tuple[list[str], list[str]]:
        (found,) = [row for key, row in grades[RUNS[-1]].items() if key.startswith(task)]
        files = found["selected_deliverables"]
        return [Path(path).suffix for target in files["primary_targets"] for path in target["paths"]], [
            Path(path).suffix for path in files["support_artifacts"] if "/" not in path]
    assert chosen("a45bc83b")[0] == [".pdf"] and chosen("a45bc83b")[1].count(".docx") == 2
    assert chosen("c94452e4")[0] == [".pdf"] and ".mp4" in chosen("c94452e4")[1]


def test_the_zero_for_both_that_counts_as_a_score(grades, sol_grades):
    (task,) = [task for task in NEW if task.startswith("a95a5829")]
    for side, source in ((NEW, grades), (SOL, sol_grades)):
        row = source[side[task]["stage"]][task]
        assert (side[task]["cause"], side[task]["pct"], row["judge_call_count"]) == ("judged", 0, 0)
        assert row["selection_status"] == "wrong_format_primary" and row["selection_error"].endswith(": .pdf")
        assert any(name.endswith(".docx") for name in side[task]["files"])
        assert sum("PDF" in item["criterion"] for item in row["items"]) == 1
    asked = _self_reports(WITH, RECORD.name)[task]["instruction"]
    assert "in a Word document (.docx) format" in asked and "pdf" not in asked.lower()
    _says("The text of a95a5829 asks for a Word document, and both models handed one in. One item of the checklist "
          "wants a PDF",
          f"one of the {sum(map(_judged, NEW.values()))} and one of the {sum(map(_judged, SOL.values()))}")


# -- what else the plan asked for -------------------------------------------------------------------


def test_what_else_the_plan_asked_for():
    def classes(readout: dict) -> list[int]:
        causes = Counter(task["cause"] for task in readout["tasks"])
        azure = causes["infrastructure"] + causes["azure_timeout"] + causes["unclassified_failure"]
        counts = [causes["judged"], azure, causes["turn_timeout"], causes["content_filter"], causes["model_other"],
                  causes["grader_refusal"] + causes["grader_other"]]
        assert sum(counts) == 220
        return counts

    assert [list(map(int, row[1:])) for row in _table("| How it ended |")] == [
        list(pair) for pair in zip(classes(FIRST), classes(SOL_FIRST))]

    def per_task(runs: list[str]) -> list[float]:
        attempts = [attempt for run in runs for part in _parts(run) for attempt in part["attempts"]]
        read, cached, wrote = (sum(attempt[f"{what}_tokens"] for attempt in attempts)
                               for what in ("input", "cached_input", "output"))
        return [value / len({attempt["task_id"] for attempt in attempts}) for value in (cached, read - cached, wrote)]

    bands = [(1229692.6, 2766808.4), (66691.9, 150056.9), (25764.5, 57970.1)]  # section 11 of the pre-registration
    inside = lambda values: [low <= value <= high for value, (low, high) in zip(values, bands)]  # noqa: E731
    cached, fresh, wrote = first = per_task(RUNS[:-1])
    assert inside(first) == [False, True, True] == inside(per_task([RUNS[2]])) == inside(per_task([RUNS[3]]))
    assert inside(per_task([RUNS[4]])) == [True] * 3
    _says(f"It read {cached:,.0f} cached input tokens per task, and the band starts at 1,229,693",
          f"{fresh:,.0f} of uncached input and {wrote:,.0f} of output",
          f"we had expected no attempt to end at our limit, and {classes(FIRST)[2]} did")
    stages = {stage["stage"]: stage for stage in WITH["summary"]["stages"]}
    most = {run: max(float(attempt["booked_usd"]) for part in _parts(run) for attempt in part["attempts"])
            for run in RUNS}
    met = lambda is_met: ", met" if is_met else ""  # noqa: E731
    booked = {run: f"{_two(stages[run]['committed_usd'])} of {stages[run]['ceiling_usd']:.0f}" for run in RUNS}
    assert _table("| | exp052 | exp053 | exp056 |") == [
        ["Most booked for one attempt, USD (rule: 10.60)",
         *(_two(most[run]) + met(most[run] > 10.6) for run in RUNS[2:])],
        ["Cached input tokens per task (band: 1,229,693 to 2,766,808)",
         *(f"{per_task([run])[0]:,.0f}" + met(not inside(per_task([run]))[0]) for run in RUNS[2:])],
        ["Every other rule", *["not met"] * 3], ["Booked of the ceiling, USD", *(booked[run] for run in RUNS[2:])]]
    _says(f"exp048 booked {booked[RUNS[0]]} and exp050 {booked[RUNS[1]]}")
    retry = [row["latency_ms"] for row in _json(RECORD / f"self_reports/{RUNS[4]}.self_report.json")["task_results"]]
    _says(f"exp056 took {sum(retry) / len(retry) / 60_000:.1f} minutes per task (the rule: 15.6) and lost no task")


def test_the_call_that_was_counted_twice(grades):
    (part,) = [part for part in SPEC["parts"] if part["experiment_id"] == "exp053_astra_rest87"]
    (task,) = [task for key, task in grades["exp053_astra_rest87"].items() if key.startswith("552b7dd0")]
    ledger = (REPO_ROOT / f"data/grades/{part['grade_id']}.cost_ledger.jsonl").read_text("utf-8").splitlines()
    paid = sum(json.loads(line).get("task_id") == task["task_id"] for line in ledger)
    assert (task["judge_call_count"] + task["perception_call_count"], paid) == (162, 161)
    _says("The grade counts 162 calls for task 552b7dd0 and the list of paid calls holds 161")


def test_no_score_or_amount_stands_only_in_a_sentence():
    # Every figure with two decimals is in a table that is held above, or in this list of worked-out ones.
    tables = " ".join(line for line in TEXT.splitlines() if line.startswith("|"))
    prose = " ".join(line for line in TEXT.splitlines() if not line.startswith("|"))
    figure = re.compile(r"(?<![\w.])-?\d+\.\d\d(?![\w.]\d|\d)")
    worked_out = {"81.82", "0.74", "0.62", "2.04", "2.00", "81.31", "84.42", "-3.11", "-1.31", "18.26", "98.76",
                  "19.64", "88.73", "1.32", "-1.15", "32.53", "-1.89", "-11.02", "-0.03", "-3.67", "-0.59", "-1.51",
                  "-2.29", "-1.55", "1.47", "3.05", "158.98", "192.35", "1.31", "-2.43", "-4.37", "80.50", "23.55",
                  "6.02", "42.20", "33.30", "-2.67", "-0.09", "2.52", "0.76", "2.13"}
    assert set(figure.findall(prose)) - set(figure.findall(tables)) == worked_out
    _says("Seven of those zeros can only make the 78.73 too low", "They can only make the 78.73 too low",
          "two averages over all 220** (78.73 against 83.71)", "The -4.98 is not even-handed",
          "at least 3 points more). It was not in force here (amendments 8 and 9), and -2.04 would not have met it",
          "7 for gpt-6-astra with the retry, 2 for gpt-5.6-sol. So 78.73 is too low", "headline is 84.49",
          "rose from 75.01 to 78.73 because ten zeros became scores", "fell from 84.62 to 84.49")


# -- the files ------------------------------------------------------------------------------------


def test_every_file_of_the_record_is_named_with_its_digest():
    files = {str(path.relative_to(RECORD)): hashlib.sha256(path.read_bytes()).hexdigest()
             for path in RECORD.rglob("*") if path.is_file()}
    assert dict(re.findall(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|$", TEXT, re.M)) == files
    assert {name.split("/")[1].split(".")[0] for name in files if name.startswith("self_reports/")} == set(RUNS)
    assert {(part["repo_id"], part["revision"]) for part in META["parts"]} <= set(
        re.findall(r"huggingface\.co/datasets/([\w/]+)/tree/([0-9a-f]{40})", TEXT))


def test_every_link_into_the_repository_leads_somewhere():
    links = [link for link in re.findall(r"\]\(([^)]+)\)", TEXT) if not link.startswith("https://")]
    assert links and [link for link in links if not (RECORDS / link).exists()] == []


def test_the_record_holds_no_address():
    for path in [RECORD.with_suffix(".md"), *RECORD.rglob("*")]:
        if path.is_file():
            text = path.read_text("utf-8")
            assert not re.search(r"\.azure\.com|/Users/|@(?:microsoft|gmail)\.", text), path.name
