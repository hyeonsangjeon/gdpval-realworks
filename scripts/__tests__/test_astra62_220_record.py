"""astra62_220_readout_20270102.md, the record of gpt-6.2-astra's 220 (exp065), held to the committed files.

Its tables are made here again from the three files of figures, the two readouts
and the grades that the entry's parts file pins by name and digest. The averages,
the gaps and one interval are also worked out here from the scores, without the
program that made them. The entry itself is rebuilt by test_compose_full220.py,
and the program is tested by test_a62_full220_readout.py. Model-free and offline.
"""
from __future__ import annotations

import hashlib
import json
import random
import re
from fractions import Fraction
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
RECORD = RECORDS / "astra62_220_readout_20270102"
TEXT = RECORD.with_suffix(".md").read_text("utf-8")
FLAT = " ".join(TEXT.split())
MODELS = ("gpt-6.2-astra", "gpt-6-astra", "gpt-5.6-sol")
NAMES = {"exp060_a62_head45": "exp060", "exp061_a62_rest88": "exp061", "exp062_a62_rest87": "exp062",
         "exp064_a62_retry": "exp064, the retry"}
HEAD, RETRY = "exp060_a62_head45", "exp064_a62_retry"
#: gpt-5.6-sol's answers that hold content of the key (answer_key_on_runner_20261225.md, section 3).
MARKED = ("0353ee0c", "02aa1805", "1d4672c8", "f2986c1f")
LOOSER = ("0353ee0c", "f2986c1f")


def _json(path: Path) -> dict:
    return json.loads(path.read_text("utf-8"))


def _rows(path: Path) -> dict[str, dict]:
    return {task["task_id"]: task for task in _json(path)["tasks"]}


AS_IT_IS, ONE_LESS, TWO_LESS = (_json(RECORD / f"figures/{name}.json") for name in (
    "as_it_is", "without_0353ee0c", "without_0353ee0c_and_f2986c1f"))
#: The same averages and gaps once more without the named tasks.
WITHOUT_ONE, WITHOUT_BOTH = ONE_LESS["without_the_marked_tasks"], TWO_LESS["without_the_marked_tasks"]
OLD, NEW = _rows(RECORD / "first_attempt.json"), _rows(RECORD / "with_retry.json")
ASTRA = _rows(RECORDS / "astra220_readout_20261224/with_retry.json")
SOL = _rows(RECORDS / "sol220_readout_20261128/with_retry.json")
META = _json(REPO_ROOT / "batch-runner/results/exp065_a62_full220/report/report_data.json")["meta"]


def _grades(composite: str) -> dict[tuple[str, str], dict]:
    """(run, task) -> grade row, at the bytes the parts file pins."""
    rows = {}
    for part in _json(REPO_ROOT / f"data/grades/_composite/{composite}.json")["parts"]:
        raw = (REPO_ROOT / f"data/grades/{part['grade_id']}.json").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == part["grade_sha256"]
        rows |= {(part["experiment_id"], task["task_id"]): task for task in json.loads(raw)["tasks"]}
    return rows


@pytest.fixture(scope="module")
def grades() -> dict[str, dict[tuple[str, str], dict]]:
    return {"gpt-6.2-astra": _grades("exp065_a62_full220"), "gpt-6-astra": _grades("exp059_astra_full220"),
            "gpt-5.6-sol": _grades("exp042_sol_full220")}


def _judged(row: dict) -> bool:
    return row["cause"] == "judged"


def _pct(row: dict) -> Fraction:
    return Fraction(str(row["pct"]))


def _two(value) -> str:
    return f"{float(value):.2f}"


def _score(row: dict) -> str:
    return _two(row["pct"]) if _judged(row) else "none"


def _table(header: str) -> list[list[str]]:
    """The rows of the one table whose header line starts with ``header``."""
    lines = TEXT.splitlines()
    (start,) = [i for i, line in enumerate(lines) if line.startswith(header)]
    rows = []
    for row in lines[start + 2:]:
        if not row.startswith("|"):
            break
        rows.append([cell.strip() for cell in row.strip("|").split("|")])
    return rows


def _says(*pieces: str) -> None:
    for piece in pieces:
        assert " ".join(piece.split()) in FLAT, f"the record does not say: {piece}"


def _deltas(other: dict[str, dict], without: tuple[str, ...] = ()) -> list[Fraction]:
    """gpt-6.2-astra minus the other model, per task with a score for both, in the order of the three runs."""
    return [_pct(NEW[task]) - _pct(other[task]) for task in OLD
            if _judged(NEW[task]) and _judged(other[task]) and task[:8] not in without]


def _mean(deltas: list[Fraction]) -> tuple[int, str]:
    return len(deltas), f"{float(sum(deltas) / len(deltas)):+.2f}"


def _controls(run: str) -> list[dict]:
    paths = sorted(RECORDS.glob(f"*/controls_records/{run}.run-*.sol_batch_controls_condition_a.json"))
    return [attempt for path in paths for attempt in _json(path)["attempts"]]


# -- the runs and the scores ------------------------------------------------------------------------


def _days(moments: list[str]) -> str:
    days = sorted({moment.replace("-", "")[:8] for moment in moments})
    (month,) = {day[4:6] for day in days}
    return " and ".join(str(int(day[6:])) for day in days) + {"12": " December", "01": " January"}[month]


def test_the_runs(grades):
    rows = []
    for run, name in NAMES.items():
        tasks = [task for task in (NEW if run == RETRY else OLD).values() if task["stage"] == run]
        judged = [row["graded_at"] for (stage, _), row in grades["gpt-6.2-astra"].items() if stage == run]
        rows.append([name, str(len(tasks)), str(sum(bool(task["files"]) for task in tasks)),
                     str(sum(map(_judged, tasks))), _days([attempt["at_utc"] for attempt in _controls(run)]),
                     _days(judged)])
    assert _table("| Run | Tasks | Left files |") == rows
    assert len(OLD) == len(NEW) == 220 and _json(RECORD / "with_retry.json")["summary"]["one_grader"] is True
    assert META["composition"]["comparison"]["served_model"] == {"checked": list(NAMES), "not_checked": []}


def _averages(source: list[dict], over: str) -> list[str]:
    """The eight cells of one column, in the order of the table's lines."""
    cells = []
    for answers in ("with the retry", "first attempts"):
        (row,) = [row for row in source
                  if (row["model"], row["answers"], row["over"]) == (MODELS[0], answers, over)]
        for figures in (row, row["unmarked_items_as_0"]):
            cells += [f"{figures['tasks_with_a_score']} ({row['with_a_score']})",
                      f"{figures['all_tasks']} ({row['tasks']})"]
    return cells


def test_the_averages():
    lines = [f"{answers}, {tasks}{items}" for answers in ("with the retry", "first attempts")
             for items in ("", ", an item without a mark as 0")
             for tasks in ("the tasks with a score", "all tasks, a lost one as 0")]
    everything, first, rest = (_averages(AS_IT_IS["averages"], over)
                               for over in ("all", "the first 45", "the other 175"))
    assert _table("| Average of gpt-6.2-astra | All 220 |") == [
        list(row) for row in zip(lines, everything, first, rest, strict=True)]
    columns = [_averages(source["averages"], over) for over in ("all", "the other 175")
               for source in (WITHOUT_ONE, WITHOUT_BOTH)]
    assert _table("| Average of gpt-6.2-astra | All, without 0353ee0c |") == [
        list(row) for row in zip(lines, *columns, strict=True)]
    for source in (WITHOUT_ONE, WITHOUT_BOTH):  # both tasks are among the 175
        assert _averages(source["averages"], "the first 45") == first


def test_the_averages_follow_from_the_scores():
    head = {task for task, row in OLD.items() if row["stage"] == HEAD}
    assert len(head) == 45
    for tasks, answers in ((NEW, "with the retry"), (OLD, "first attempts")):
        for over, chosen in (("all", set(tasks)), ("the first 45", head), ("the other 175", set(tasks) - head)):
            for source, without in ((AS_IT_IS["averages"], ()), (WITHOUT_ONE["averages"], LOOSER[:1]),
                                    (WITHOUT_BOTH["averages"], LOOSER)):
                left = [tasks[task] for task in chosen if task[:8] not in without]
                scored = [_pct(row) for row in left if _judged(row)]
                (row,) = [row for row in source if (row["model"], row["answers"], row["over"])
                          == (MODELS[0], answers, over)]
                assert (row["tasks"], row["with_a_score"]) == (len(left), len(scored))
                assert row["tasks_with_a_score"] == _two(sum(scored) / len(scored))
                assert row["all_tasks"] == _two(sum(scored) / len(left))


def test_the_three_models_side_by_side():
    def of(model: str) -> dict:
        (row,) = [row for row in AS_IT_IS["averages"]
                  if (row["model"], row["answers"], row["over"]) == (model, "with the retry", "all")]
        return row

    lost = AS_IT_IS["lost"]
    assert _table("| With its own retry |") == [
        ["Average over the tasks with a score",
         *(f"{of(model)['tasks_with_a_score']} ({of(model)['with_a_score']})" for model in MODELS)],
        ["Average over all 220, a lost task as 0", *(of(model)["all_tasks"] for model in MODELS)],
        ["Tasks that the model lost", *(str(lost[model]["model"]) for model in MODELS)],
        ["Answers that our grader gave no score", *(str(lost[model]["judge"]) for model in MODELS)]]
    _says("scored 83.44 out of 100 on the 215 tasks that have a score",
          "the 5 tasks without a score bring the average over all 220 to 81.55",
          "The average is 77.94 on the 45 and 84.86 on the 175",
          "**The headline on the dashboard** is the average over the tasks with a score",
          "no score to seven answers of gpt-6-astra and to one of gpt-6.2-astra",
          "gpt-6-astra lost eight and gpt-6.2-astra four")


def test_the_places_that_the_commands_named():
    """10 of 176: 5 in exp061 and 4 in exp062, and 94925f49 in exp064."""
    record, retry = (" ".join((RECORDS / f"{name}.md").read_text("utf-8").split()) for name in (
        "astra62_rest175_search_20261229", "astra62_retry_search_20270101"))
    assert "With exp061 that makes 9 of the 175 tasks" in record
    assert "that makes 10 tasks out of the 176 that the model has worked on with the key closed" in retry
    _says("On 10 of the tasks that the model did with the key closed, its commands named the folder",
          "So 176 tasks were done with the key closed and 44 with the key within reach")
    # Amendment 2, section 7: what the count does not show stands wherever an average of the 220 does. Those are two
    # paragraphs: "In short" and the lead of section 2. Tables are left out.
    prose = [" ".join(part.split()) for part in re.split(r"\n\n|\n- ", TEXT) if not part.startswith("|")]
    with_average = [part for part in prose if re.search(r"83\.44|81\.55", part)]
    assert len(with_average) == 1
    for part in (*with_average, next(part for part in prose if part.startswith("The key lay within reach on the first 45"))):
        assert "It was closed. This shows that its commands go there, and not what they looked for." in part
        assert "On 10 of the tasks" in part and "the 45 are the harder tasks" in part.lower()


# -- the gaps ----------------------------------------------------------------------------------------

LINES = {"a": ("**a**", "the tasks with a score for both"),
         "b": ("b", "all tasks, a lost one as 0, without those where our grader gave no score"),
         "c": ("c", "as a, an item without a mark as 0"), "d": ("d", "as b, an item without a mark as 0"),
         "a_first_45": ("a, 45", "as a, the first 45 alone"),
         "a_other_175": ("a, 175", "as a, the other 175 alone")}


def _gaps(*columns: dict) -> list[list[str]]:
    def cell(gap: dict) -> str:
        return f"{gap['gap']} ({gap['low']} to {gap['high']}), {gap['tasks']} tasks"

    return [[*names, *(cell(column["gaps"][line]) for column in columns)] for line, names in LINES.items()]


def _left_out(pair: dict, other: str) -> str:
    """The tasks outside lines b and d by name: one of both models first, and the others of the other model alone."""
    reasons = {left["task_id"][:8]: left["reason"] for left in pair["left_out_of_b_and_d"]}
    assert reasons.pop("7de33b48") == f"our grader gave {MODELS[0]} and {other} no score"
    assert set(reasons.values()) == {f"our grader gave {other} no score"}
    *most, last = reasons
    return f"{', '.join(most)} and {last}" if most else last


def _lost(pair: dict, other: str) -> str:
    """The tasks that only lines a and c leave out, by whose loss they are."""
    graders = {left["task_id"] for left in pair["left_out_of_b_and_d"]}
    by: dict[tuple[str, ...], list[str]] = {}
    for left in pair["left_out_of_a_and_c"]:
        if left["task_id"] not in graders:
            by.setdefault(tuple(re.findall(r"(gpt-[\w.-]+) \(the model's loss\)", left["reason"])), []).append(
                left["task_id"][:8])
    assert set(by) == {(MODELS[0],), (other,), (MODELS[0], other)}
    return "; ".join(f"{', '.join(names[:-1]) + ' and ' if names[1:] else ''}{names[-1]} ({who})" for who, names in (
        (MODELS[0], by[MODELS[0],]), (other, by[other,]), ("both", by[MODELS[0], other])))


def test_the_gap_to_gpt_6_astra():
    main = AS_IT_IS["gaps"]["main"]
    assert _table("|  | Over | As it is |") == _gaps(main, WITHOUT_ONE["gaps"]["main"], WITHOUT_BOTH["gaps"]["main"])
    _says(main["sentence"], "These 213 tasks (the 220 without the 7 where our grader gave at least one of the two no score)",
          "gpt-6.2-astra minus gpt-6-astra is -0.84 points (95% interval -2.50 to +0.74)")
    assert len(main["left_out_of_b_and_d"]) == 7
    _says(f"{_left_out(main, 'gpt-6-astra')} (gpt-6-astra). Lines a and c also leave out the tasks that a model lost: "
          f"{_lost(main, 'gpt-6-astra')}.")
    judge = "the gap on the tasks that have a score for both is under 1 point, and a change of the judge can be that large; "
    for source, tasks in ((WITHOUT_ONE, 212), (WITHOUT_BOTH, 211)):
        assert source["gaps"]["main"]["sentence"] == main["sentence"].replace(judge, "").replace("213", str(tasks))
    assert judge in main["sentence"]
    _says("Without 0353ee0c our rules say the same of 212 tasks, and without both of 211")


def test_the_gap_to_gpt_5_6_sol():
    gaps = AS_IT_IS["gaps"]
    columns = [gaps[name] for name in ("second", "second_with_new_scores", "second_with_new_scores_without_0353ee0c",
                                       "second_without_0818571f")]
    assert _table("|  | Over | Without the four tasks |") == _gaps(*columns)
    # The program's two sentences, with what the record adds to them: which tasks are left out.
    second = gaps["second"]["sentence"].replace(
        "that have a score for both,",
        "that have a score for both, without the four where gpt-5.6-sol's answers hold content of the answer key,"
    ).replace("over all 214 tasks,", "over 214 tasks (the 220 without these four and the two where our grader gave at least "
              "one of the two models no score),")
    new = gaps["second_with_new_scores"]["sentence"].replace(
        "that have a score for both,", "that have a score for both (f2986c1f has no new score and stays out),"
    ).replace("over all 217 tasks,", "over 217 tasks (the 220 without f2986c1f and the two where our grader gave "
              "at least one of the two models no score),")
    _says(second, new, f"besides the four: 7de33b48 (our grader gave both models no score) and "
          f"{_left_out(gaps['second'], 'gpt-5.6-sol')} (gpt-5.6-sol). Lines a and c also leave out the tasks that a model "
          f"lost: {_lost(gaps['second'], 'gpt-5.6-sol')}.")
    assert FLAT.count(second) == 2 and "over all 214" not in FLAT and "over all 217" not in FLAT
    both_judged = [task[:8] for task in OLD if _judged(NEW[task]) and _judged(SOL[task])]
    assert len(both_judged) == 212 and set(MARKED) <= set(both_judged)
    # Leaving out the two tasks changes nothing where they are out already, and leads to the third column elsewhere.
    for source in (WITHOUT_ONE["gaps"], WITHOUT_BOTH["gaps"]):
        assert source["second"]["gaps"] == gaps["second"]["gaps"]
        assert source["second_without_0818571f"]["gaps"] == gaps["second_without_0818571f"]["gaps"]
        assert (source["second_with_new_scores"]["gaps"]
                == gaps["second_with_new_scores_without_0353ee0c"]["gaps"])


def test_the_gaps_and_an_interval_follow_from_the_scores():
    gaps = AS_IT_IS["gaps"]
    for other, without, gap in ((ASTRA, (), gaps["main"]), (ASTRA, LOOSER[:1], WITHOUT_ONE["gaps"]["main"]),
                                (ASTRA, LOOSER, WITHOUT_BOTH["gaps"]["main"]), (SOL, MARKED, gaps["second"]),
                                (SOL, (*MARKED, "0818571f"), gaps["second_without_0818571f"])):
        assert _mean(_deltas(other, without)) == (gap["gaps"]["a"]["tasks"], gap["gaps"]["a"]["gap"])
    # Section 6 of the registration: 100,000 draws with this seed, and the 2,500th lowest and highest average.
    deltas = [int(delta * 100) for delta in _deltas(ASTRA)]
    rng = random.Random(AS_IT_IS["interval"]["seed"])
    means = sorted(sum(deltas[rng.randrange(len(deltas))] for _ in deltas) for _ in range(100_000))
    low, high = (Fraction(means[place], 100 * len(deltas)) for place in (2_499, 97_500))
    assert (f"{float(low):+.2f}", f"{float(high):+.2f}") == ("-2.50", "+0.74")
    assert (str(low), str(high)) == tuple(gaps["main"]["gaps"]["a"]["exact"][end] for end in ("low", "high"))


# -- lost tasks, tokens and dollars -----------------------------------------------------------------------

WHY = {"content_filter": "Azure's content filter stopped the answer",
       "grader_refusal": "Our grader's file picker gave up"}


def test_the_tasks_without_a_score(grades):
    lost = [loss for loss in AS_IT_IS["lost_tasks"] if not loss.get("retry")]
    assert {loss["task_id"] for loss in lost} == {task for task, row in NEW.items() if not _judged(row)}
    assert _table("| Task | Whose work it is | Run |") == [
        [loss["task_id"][:8], grades[MODELS[0]][loss["run"], loss["task_id"]]["occupation"], NAMES[loss["run"]],
         WHY[NEW[loss["task_id"]]["cause"]], {"model": "the model's", "judge": "our grader's"}[loss["whose"]],
         loss["minutes"], _score(ASTRA[loss["task_id"]]), _score(SOL[loss["task_id"]])] for loss in lost]
    stopped = [loss["task_id"] for loss in lost if loss["whose"] == "model"]
    assert [sum(other[task]["cause"] == "content_filter" for task in stopped) for other in (SOL, ASTRA)] == [3, 2]
    (ours,) = [loss["task_id"] for loss in lost if loss["whose"] == "judge"]
    assert {side[ours]["cause"] for side in (NEW, ASTRA, SOL)} == {"grader_refusal"}
    # The entry's page links to these two headings (`noScoreNote` and `comparisonView` in src/lib/composedReport.ts).
    assert "\n## 4. The tasks without a score\n" in TEXT and "\n## 7. What was not the same\n" in TEXT


def test_the_three_tasks_that_were_solved_again(grades):
    rules = (REPO_ROOT / "docs/astra62-preregistration-amendment-3.md").read_text("utf-8")
    rows = []
    for loss in (loss for loss in AS_IT_IS["lost_tasks"] if loss.get("retry")):
        task = loss["task_id"]
        entry = rules.split(f"- `{task}`")[1].split("\n- `")[0]
        rows.append([task[:8], grades[MODELS[0]][RETRY, task]["occupation"], NAMES[loss["run"]],
                     re.search(r"actions/runs/(\d+)", entry)[1],
                     re.search(r"✗ the Codex turn failed: (.*?), mem=", entry)[1], loss["minutes"],
                     _score(NEW[task]), _score(ASTRA[task]), _score(SOL[task])])
        assert loss["retry"] == {"run": RETRY, "score": _score(NEW[task])} and not _judged(OLD[task])
    assert len(rows) == 3 and _table("| Task | Whose work it is | First run |") == rows


def test_what_it_used():
    used = AS_IT_IS["used"]

    def row(label: str, line: dict) -> list[str]:
        tokens = line["tokens_per_task"]
        return [label, str(line["tasks_started"]), line["minutes_per_task"],
                *([f"{tokens[kind]:,}" for kind in ("new_input", "cached_input", "output")] if tokens
                  else ["not known"] * 3),
                *(line[kind]["per_task"] or "two kinds of rates"
                  for kind in ("booked_solving_usd", "booked_judging_usd"))]

    assert _table("| Per task |") == [
        *(row(NAMES[line["run"]], line) for line in used["by_run"]),
        *(row(f"{line['model']}, the answers that count", line) for line in used["answers_that_count"])]
    new, old = (line["tokens_per_task"] for line in used["answers_that_count"][:2])
    less, more, wrote = (round(100 * (new[kind] / old[kind] - 1)) for kind in ("new_input", "cached_input", "output"))
    _says(f"took in {-less}% less new input and {more}% more cached input, and wrote {wrote}% more")
    stages = _json(RECORD / "with_retry.json")["summary"]["stages"]
    assert _table("| Run | Solving, USD |") == [
        [NAMES[stage["stage"]], _two(stage["solve_usd"]), _two(stage["grading_usd"]), _two(stage["committed_usd"]),
         f"{stage['ceiling_usd']:.0f}"] for stage in stages]
    assert {stage["narrative_allowance_usd"] for stage in stages} == {2.0}
    _says(f"1,500 for the three others together, of which {_two(sum(s['committed_usd'] for s in stages[1:]))} were booked")
    assert {(entry["what"], entry["basis"]) for entry in META["composition"]["booked"]} == {
        ("solving", "astra62_list_20261222"), ("judging", "tenant_observed_20261126")}


def test_no_attempt_reached_our_limit_or_started_a_helper():
    attempts = [attempt for run in NAMES for attempt in _controls(run)]
    assert len(attempts) == 223 and not any(attempt["request_sizes"]["sub_agent_threads"] for attempt in attempts)
    # "unclassified" is 68d8d901: the run gave its loss no class, and docs/astra-lost-tasks.json holds its line.
    causes = {row["cause"] for row in OLD.values() if not _judged(row)}
    assert causes == {"content_filter", "infrastructure", "unclassified_failure", "grader_refusal"}


def test_what_was_not_the_same():
    assert {part["runner_image"] for part in META["parts"]} == {"20261129.29.1"}
    asked = {name: next(model["minimal_client_version"] for model in _json(
        REPO_ROOT / f"batch-runner/codex_catalogs/codex-0.147.0-models-{file}-1m.json")["models"]
        if model["slug"] == name) for name, file in zip(MODELS, ("astra62", "astra", "gpt56-sol"))}
    rows = {row[0]: row[1:] for row in _table("| | gpt-6.2-astra | gpt-6-astra (exp059) |")}
    assert rows["Version of Codex that its list of models asks for"] == [
        f"{asked[model]} or later" for model in MODELS]
    assert rows["GitHub's machine image"] == ["20261129.29.1", "20261129.29.1", "three older ones"]


def test_the_tasks_judged_by_ear():
    assert _table("| Task | Whose work it is | gpt-6.2-astra: score |") == [
        [task["task_id"][:8], task["occupation"], _score(NEW[task["task_id"]]), str(task["items"]),
         str(task["without_verdict"]), _score(ASTRA[task["task_id"]]), str(task["other_items"]),
         str(task["other_without_verdict"])] for task in META["composition"]["listening"]["tasks"]]


# -- looked at after the scores -------------------------------------------------------------------------


def test_the_single_tasks_that_carry_the_main_gap():
    def without(*tasks: str) -> list[str]:
        """The gap as it is, without 0353ee0c, and without f2986c1f as well."""
        means = [_mean(_deltas(ASTRA, (*tasks, *LOOSER[:count]))) for count in range(3)]
        return [f"{gap} ({count})" for count, gap in means]

    ours, film, guide, closed = "15ddd28d", "c94452e4", "0353ee0c", "0818571f"
    both = {task[:8]: _pct(NEW[task]) - _pct(ASTRA[task]) for task in OLD if _judged(NEW[task]) and _judged(ASTRA[task])}
    order = sorted(both, key=both.get)
    assert order[:2] == [ours, film] and set(order[-2:]) == {guide, closed}
    assert _table("| The main gap without |") == [
        ["nothing", *without()], ["15ddd28d, our grader's 0 for a PDF", *without(ours)],
        ["15ddd28d and c94452e4, the two largest losses", *without(ours, film)],
        ["0353ee0c and 0818571f, the two largest gains", *without(guide, closed)],
        ["all four", *without(ours, film, guide, closed)]]
    score = {side: {task[:8]: _score(row) for task, row in rows.items()}
             for side, rows in (("new", NEW), ("astra", ASTRA), ("sol", SOL))}
    _says(f"gpt-6-astra scored {score['astra'][ours]} and gpt-5.6-sol {score['sol'][ours]}",
          f"gpt-6-astra's {score['astra'][film]} is for a PDF of notes",
          *(f"gpt-6-astra scored {score['astra'][task]} and gpt-6.2-astra {score['new'][task]}"
            for task in (guide, closed)))
    assert _two(Fraction(100, sum(map(_judged, NEW.values())))) == "0.47"
    assert all(OLD[task]["stage"] != HEAD for task in OLD if task[:8] in (ours, film, guide, closed))


def test_the_zeros(grades):
    zeros = {task[:8]: grades[MODELS[0]][row["stage"], task] for task, row in NEW.items()
             if _judged(row) and row["pct"] == 0}
    assert set(zeros) == {"15ddd28d", "c94452e4", "a95a5829", "6074bba3"}
    assert {task for task, row in zeros.items() if row["judge_call_count"] == 0} == {"15ddd28d", "a95a5829"}
    assert zeros["15ddd28d"]["selection_error"].endswith(": .doc, .docx")
    assert zeros["a95a5829"]["selection_error"].endswith(": .pdf")
    assert all(zeros[task]["total_awarded"] < 0 for task in ("c94452e4", "6074bba3"))
    for other in (ASTRA, SOL):
        assert {task[:8] for task, row in other.items() if _judged(row) and row["pct"] == 0} == {"a95a5829", "6074bba3"}


ASKS_FOR = {".docx": r"\.docx|\bword (doc|file)|in word", ".xlsx": r"\.xlsx|excel (file|workbook)",
            ".pptx": r"\.pptx|powerpoint", ".pdf": r"\bpdf\b", ".mp4": r"\bmp4\b"}


def test_the_files_that_our_grader_kept_from_the_judge(grades):
    """The look of the record of exp059, section 9, for all three models."""
    def kept_back(rows: dict[str, dict], source: dict) -> list[str]:
        found = []
        for task, answer in rows.items():
            row = source.get((answer["stage"], task))
            if not _judged(answer) or not row["judge_call_count"]:
                continue
            chosen = row["selected_deliverables"]
            read = {Path(path).suffix.lower() for target in chosen["primary_targets"] for path in target["paths"]}
            aside = {Path(path).suffix.lower() for path in chosen["support_artifacts"]} - read
            if any(item["max_score"] > 0 and item["awarded_score"] == 0 and not item["score_excluded"]
                   and re.search(ASKS_FOR[kind], item["criterion"], re.I)
                   for kind in aside & set(ASKS_FOR) for item in row["items"]):
                found.append(task[:8])
        return sorted(found)

    mine, astras, sols = (kept_back(rows, grades[model]) for rows, model in zip((NEW, ASTRA, SOL), MODELS))
    assert (len(mine), len(astras), len(sols)) == (4, 14, 5)
    _says(f"four such answers of gpt-6.2-astra with a score: {', '.join(mine[:-1])} and {mine[-1]}",
          "gpt-6-astra has 14 such answers and gpt-5.6-sol 5", "the main gap is -0.81 over 189 tasks (-1.18 over 188 without 0353ee0c too, and -1.17 over 187 without both)")
    assert [_mean(_deltas(ASTRA, (*mine, *astras, *LOOSER[:count]))) for count in range(3)] == [
        (189, "-0.81"), (188, "-1.18"), (187, "-1.17")]
    # The earlier reading of the 45 names three more answers of each Astra model.
    report = (REPO_ROOT / "docs/astra62-head45-report.md").read_text("utf-8")
    lost = {row[0]: row[4:6] for row in (
        [cell.strip() for cell in line.strip("|").split("|")] for line in report.splitlines()
        if re.match(r"\| [0-9a-f]{8} \|", line)) if len(row) == 7}
    more = [{task for task, points in lost.items() if points[side] != "-"} - set(found)
            for side, found in enumerate((mine, astras))]
    assert more == [{"1752cb53", "c44e9b62", "a73fbc98"}, {"1752cb53", "c44e9b62", "b1a79ce1"}]
    _says("1752cb53 and c44e9b62 of both, a73fbc98 of gpt-6.2-astra and b1a79ce1 of gpt-6-astra")


def test_how_many_tasks_went_up_and_down():
    counts = [[sum(delta > 0 for delta in deltas), sum(delta < 0 for delta in deltas), sum(delta == 0 for delta in deltas)]
              for deltas in (_deltas(ASTRA), _deltas(ASTRA, LOOSER[:1]), _deltas(ASTRA, LOOSER), _deltas(SOL, MARKED))]
    assert counts == [[75, 114, 14], [74, 114, 14], [74, 113, 14], [82, 118, 8]]
    _says("higher than gpt-6-astra on 75 of the 203 tasks, lower on 114 and the same on 14",
          "Without 0353ee0c these are 74, 114 and 14, and without both 74, 113 and 14",
          "it scored higher on 82 of the 208, lower on 118 and the same on 8")


# -- what the rules ask of every text, and the files ---------------------------------------------------------


def test_every_gap_stands_beside_the_lock():
    """Amendment 2, section 6: with every gap we say who worked with the key closed, and what that means."""
    section = TEXT.split("\n## 3. The gaps\n")[1].split("\n## 4. ")[0]
    for start in ("**gpt-6.2-astra minus gpt-6-astra.**", "**gpt-6.2-astra minus gpt-5.6-sol.**"):
        lead = " ".join(section.split(start)[1].split("\n|")[0].split())
        assert "only gpt-6.2-astra worked with the key closed" in lead and "more likely to have cost" in lead
        assert "Where a figure is under 1 point, a change of the judge can be that large." in lead
    after = " ".join(TEXT.split("**Single tasks carry much of the main gap.**")[1].split("\n|")[0].split())
    assert "only gpt-6.2-astra worked with the key closed" in after and "a change of the judge" in after
    # Outside the tables: each sentence that gives a gap with its interval or its number of tasks.
    gaps = re.findall(r"(?:-0\.84 points|-2\.56 points|-2\.72 points|-0\.81 over 189)[^|]*?(?:helped it|\n\n)", FLAT)
    assert len(gaps) == 5 and all("worked with the" in gap and "key closed" in gap for gap in gaps)
    _says("because the 45 are the harder tasks", "The 45 are the harder tasks, so these two numbers say nothing about the key")


def test_no_figure_stands_only_in_a_sentence():
    # Every figure with two decimals is in a table that is held above, or in this list of worked-out ones.
    tables = " ".join(line for line in TEXT.splitlines() if line.startswith("|"))
    prose = " ".join(line for line in TEXT.splitlines() if not line.startswith("|"))
    figure = re.compile(r"(?<![\w.])[-+]?\d+\.\d\d(?![\w.]\d|\d)")
    assert set(figure.findall(prose)) - set(figure.findall(tables)) == {
        "0.62", "0.47", "1.55", "1.63", "1.34", "920.05", "-0.81", "85.79", "89.86", "18.26", "86.70", "19.64", "65.20"}


def test_every_file_of_the_record_is_named_with_its_digest():
    files = {str(path.relative_to(RECORD)): hashlib.sha256(path.read_bytes()).hexdigest()
             for path in RECORD.rglob("*") if path.is_file()}
    assert dict(re.findall(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|$", TEXT, re.M)) == files
    assert {name.split("/")[1].split(".")[0] for name in files if name.startswith("self_reports/")} == set(NAMES)
    assert {(part["repo_id"], part["revision"]) for part in META["parts"]} == set(
        re.findall(r"huggingface\.co/datasets/([\w/]+)/tree/([0-9a-f]{40})", TEXT))


def test_every_link_into_the_repository_leads_somewhere():
    links = [link for link in re.findall(r"\]\(([^)]+)\)", TEXT) if not link.startswith("https://")]
    assert links and [link for link in links if not (RECORDS / link).exists()] == []


def test_the_record_holds_no_address():
    for path in [RECORD.with_suffix(".md"), *RECORD.rglob("*")]:
        if path.is_file():
            text = path.read_text("utf-8")
            assert not re.search(r"\.azure\.com|/Users/|@(?:microsoft|gmail)\.", text), path.name
