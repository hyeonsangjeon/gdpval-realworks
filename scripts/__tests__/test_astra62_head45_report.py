"""docs/astra62-head45-report.md, the report of exp060, held to the committed records.

* The stage readout and the comparison are made again with
  scripts/sol_stage_readout.py and scripts/compare_runs.py, from the committed
  grades, journals and parts' records. They must be the record's files byte for
  byte.
* Every number of the report is worked out here or found in the
  pre-registration. Its tables are held row by row and its sentences with
  figures word for word. When those are taken out, only names, dates, links and
  the size of the set may still hold a digit. So a number that nobody held
  fails, too. Counts written as words, and the words that the lost tasks ended
  with, are held one by one.

It reads the five grades that the comparison names, by name and digest, and the
two journals of exp060's judging. A grade that comes later, of another run or a
second one of these runs, changes nothing here. Nor does a later change of the
grader: whether the grade was made by the grader of today is not asked again.

The published self_report.json is not committed (the record's commands.md says
so). What the readout reads of it is put together from the parts' records and
the readout, and the times are held to the stage report. Model-free and offline.
"""
from __future__ import annotations

import contextlib
import hashlib
import importlib.util
import io
import json
import re
import shutil
import sys
from decimal import Decimal
from fractions import Fraction
from pathlib import Path
from types import SimpleNamespace

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
RECORD = RECORDS / "astra62_head45_readout_20261224"
REPORT_PATH = REPO_ROOT / "docs/astra62-head45-report.md"
RULES_PATH = REPO_ROOT / "docs/astra62-preregistration.md"
AMENDMENT_PATH = REPO_ROOT / "docs/astra62-preregistration-amendment-1.md"
RUN = "exp060_a62_head45"
SIDES = ((RUN,), ("exp048_astra_head20", "exp050_astra_ext25"), ("exp049_sol_ctl20", "exp051_sol_ctl25"))
NEW, ASTRA, SOL = "gpt-6.2-astra", "gpt-6-astra", "gpt-5.6-sol"
JUDGINGS = ("51484954762", "51535674787")
PUBLISHED = json.loads((RECORD / "comparison.json").read_text("utf-8"))
RETRY = REPO_ROOT / "data/grades" / (
    "exp056_astra_retry__judge_gpt-5_6-sol__exp056_v2_sol_max__cfg_2b530b55bd8fb0e8"
    "__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b67b8d01b0ffb536e1ad4bb6777eaafa491d3df9"
    "__src_c62f3b73cceaeb0f__v2.2.json")
READOUT_PATH = RECORD / f"stage_readouts/{RUN}.readout.json"
READOUT = json.loads(READOUT_PATH.read_text("utf-8"))
PARTS = [json.loads(path.read_text("utf-8")) for path in sorted((RECORD / "controls_records").iterdir())]


def _load(name: str):
    spec = importlib.util.spec_from_file_location(f"_head45_report_{name}", REPO_ROOT / "scripts" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


RUNS = _load("compare_runs")
STAGE = RUNS.SSR


def _flat(text: str) -> str:
    return " ".join(text.split())


REPORT = REPORT_PATH.read_text("utf-8")
RULES, AMENDMENT = _flat(RULES_PATH.read_text("utf-8")), _flat(AMENDMENT_PATH.read_text("utf-8"))


# -- the records, made again ----------------------------------------------------------------


def _self_report() -> dict:
    """What the stage readout reads of the published answers, from the record's own files."""
    attempts = {row["task_id"]: row for part in PARTS for row in part["attempts"]}
    assert len(attempts) == sum(len(part["attempts"]) for part in PARTS) == 45      # one attempt each
    rows = []
    for task in READOUT["tasks"]:
        attempt, category = attempts[task["task_id"]], attempts[task["task_id"]]["error_category"]
        rows.append({
            "task_id": task["task_id"], "status": "success" if attempt["success"] else "error",
            "latency_ms": round(task["solve_seconds"] * 1000, 2), "deliverable_files": task["files"],
            "observability": {
                "budget_metrics": {"conservative_cost_usd": float(attempt["booked_usd"]), "usage_complete": True},
                **({} if category is None else {"error_category": category})}})
    return {"meta": {"experiment_id": RUN, "ordered_task_ids": [row["task_id"] for row in rows]}, "task_results": rows}


@pytest.fixture(scope="module")
def tree(tmp_path_factory) -> Path:
    """A repository with the five grades that the comparison names and nothing that came later."""
    root = tmp_path_factory.mktemp("head45") / "tree"
    for name in ("batch-runner/experiments", "batch-runner/grading_configs", "docs/astra-lost-tasks.json",
                 "docs/astra62-preregistration.md", *(f"{RECORDS.relative_to(REPO_ROOT)}/{folder}" for folder in (
                     "astra_p2_readout_20261219", "astra_p2b_readout_20261220")),
                 *(f"data/grades/{run['grade']}" for side in PUBLISHED["sides"] for run in side["runs"])):
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).symlink_to(REPO_ROOT / name)
    journals = root / "data/grades/_combined_usd" / RUN
    journals.mkdir(parents=True)
    for judging in JUDGINGS:                                             # the reader takes no link for a journal
        shutil.copy(REPO_ROOT / f"data/grades/_combined_usd/{RUN}/run-{judging}-1.combined_usd.jsonl", journals)
    return root


@pytest.fixture(scope="module")
def again(tree) -> SimpleNamespace:
    """The two commands of commands.md, run in that tree."""
    record = tree / "record"
    (record / "stage_readouts").mkdir(parents=True)
    (record / "controls_records").symlink_to(RECORD / "controls_records")
    answers = record / "self_report.json"
    answers.write_text(json.dumps(_self_report()), encoding="utf-8")
    (grade,) = (tree / "data/grades").glob(f"{RUN}__*.json")
    (grader,) = READOUT["summary"]["graders"]
    with pytest.MonkeyPatch.context() as patch, contextlib.redirect_stdout(io.StringIO()):
        # The grader may change after this run. The readout says what it was then.
        patch.setattr(STAGE._batch_runner_module("step8_grade"), "compute_grader_source_hash",
                      lambda relative, config, batch_root=None: grader["this_tree_source_hash"])
        assert STAGE.main(["--repo-root", str(tree), "--measures", "--stage", RUN, str(grade), str(answers), *(
            piece for path in sorted((RECORD / "controls_records").iterdir())
            for piece in ("--controls-record", RUN, str(path))),
            "--json", str(record / f"stage_readouts/{RUN}.readout.json")]) == 0
    printed = io.StringIO()
    with contextlib.redirect_stdout(printed):
        assert RUNS.main(["--tasks", str(tree / "docs/astra62-preregistration.md"), "--repo-root", str(tree),
                          *(piece for side in SIDES for piece in ("--side", *side)),
                          "--record", str(record), "--json", str(record / "comparison.json")]) == 0
    order = RUNS.task_list(RULES_PATH)
    return SimpleNamespace(record=record, printed=printed.getvalue(), order=order, sides=dict(zip(
        (NEW, ASTRA, SOL), RUNS.read_sides([list(side) for side in SIDES], order, tree, record))))


def test_the_grades_are_the_ones_that_were_compared(tree):
    for side in PUBLISHED["sides"]:
        for run in side["runs"]:
            raw = (tree / "data/grades" / run["grade"]).read_bytes()
            assert hashlib.sha256(raw).hexdigest() == run["grade_sha256"], run["run"]
    assert [tuple(run["run"] for run in side["runs"]) for side in PUBLISHED["sides"]] == list(SIDES)


def test_the_two_scripts_give_the_record_again(again):
    assert (again.record / f"stage_readouts/{RUN}.readout.json").read_bytes() == READOUT_PATH.read_bytes()
    assert (again.record / "comparison.json").read_bytes() == (RECORD / "comparison.json").read_bytes()
    assert again.printed == (RECORD / "comparison.txt").read_text("utf-8")
    assert PUBLISHED["before_reporting"] == []


def test_the_stage_report_has_the_same_endings_and_times():
    text = (RECORD / f"stage_reports/{RUN}.report.md").read_text("utf-8")
    rows = re.findall(r"^\| \d+ \| `(\w{8})…` \|.*\| (✅ success|❌ error) \| - \| (\d+) \| - \| (\d+)ms \|$",
                      text, re.M)
    assert rows == [(task["task_id"][:8], "✅ success" if task["status"] == "success" else "❌ error",
                     str(len(task["files"])), f"{task['solve_seconds'] * 1000:.0f}") for task in READOUT["tasks"]]


def test_commands_md_names_every_file_with_its_digest():
    text = (RECORD / "commands.md").read_text("utf-8")
    files = {str(path.relative_to(RECORD)): hashlib.sha256(path.read_bytes()).hexdigest()
             for path in RECORD.rglob("*") if path.is_file() and path.name != "commands.md"}
    assert dict(re.findall(r"^\| `([^`]+)` \| `([0-9a-f]{64})` \|$", text, re.M)) == files
    for name in (*(run["grade"] for run in PUBLISHED["sides"][0]["runs"]), *JUDGINGS,
                 *(part["header"]["github"]["run_id"] for part in PARTS)):
        assert name in text


def _log_lines() -> dict[tuple[str, str], tuple[str, str]]:
    """(model, task) -> (GitHub run, line of its job log), for every lost task, from commands.md."""
    rows = re.findall(r"^\| (gpt-\S+) \| (\d{11}) \| [\dT:-]{19} \| `(\[sol-batch\] (\w{8}) attempt 1: [^`]+)` \|$",
                      (RECORD / "commands.md").read_text("utf-8"), re.M)
    return {(model, task): (run, line) for model, run, line, task in rows}


def test_the_job_log_lines_are_those_of_the_lost_tasks(tree, again):
    lines = _log_lines()
    assert set(lines) == {(side["side"], task["task_id"][:8]) for side in PUBLISHED["sides"]
                          for task in side["lost_tasks"]}
    parts = [json.loads(path.read_text("utf-8")) for names in SIDES for run in names
             for path in RUNS.part_records(run, tree, again.record)]
    for (_model, task), (run, line) in lines.items():
        (attempt,) = [row for part in parts if part["header"]["github"]["run_id"] == run
                      for row in part["attempts"] if row["task_id"].startswith(task)]
        assert f": booked {attempt['booked_usd']} ({attempt['basis']}); " in line and "://" not in line


# -- the figures ----------------------------------------------------------------------------


def _grade(tree: Path, run: str) -> dict:
    (path,) = (tree / "data/grades").glob(f"{run}__*.json")
    return json.loads(path.read_text("utf-8"))


def _marks(tree: Path, run: str, task: str) -> dict:
    return next(row for row in _grade(tree, run)["tasks"] if row["task_id"].startswith(task))


def _two(value) -> str:
    return RUNS.P2.two_dp(Fraction(value))


def _points(value) -> str:
    return RUNS.signed(Fraction(value))


def _interval(gap: dict) -> str:
    return f"{gap['low']} to {gap['high']}"


def _percent_less(one: float, other: float) -> str:
    return f"{100 * (1 - one / other):.0f}%"


def _gap_without(sides: dict, order: list[str], *without: str) -> dict:
    new, other = sides[NEW].tasks, sides[ASTRA].tasks
    return RUNS.gap([new[task].score - other[task].score for task in order if task[:8] not in without
                     and new[task].score is not None and other[task].score is not None])


def _days(moments: list[str]) -> str:
    days = sorted({int(moment[8:10]) for moment in moments})
    assert {moment[:8] for moment in moments} == {"2026-12-"}
    return {1: f"{days[0]}", 2: f"{days[0]} and {days[-1]}"}.get(len(days), f"{days[0]} to {days[-1]}") + " December"


class Text:
    """The report's text. Each piece that is held is taken out, and at the end no other number may be left."""

    def __init__(self, text: str):
        self.left = _flat(text)

    def take(self, piece: str, times: int = 1) -> None:
        piece = _flat(piece)
        # Not inside a longer number or word.
        found = re.compile(rf"(?<![\w.,]){re.escape(piece)}(?!\w|[.,]\d)")
        there = len(found.findall(self.left))
        assert there == times, f"the report says this {there} times, not {times}: {piece}"
        self.left = found.sub(" # ", self.left)


def _rows(*cells: tuple) -> str:
    return " ".join("| " + " | ".join(str(cell) for cell in row) + " |" for row in cells)


#: Section 6: a file the judge was not shown, what it was shown instead, the items about the file (from 1), and for
#: each answer that lost points on them the ending of the file and of what was shown.
NOT_SHOWN = {
    "27e8912c": ("the Word document", "the PDF", (2, *range(23, 37)), {
        NEW: (".docx", ".pdf"), ASTRA: (".docx", ".pdf"), SOL: (".docx", ".pdf")}),
    "c44e9b62": ("the briefing note and the staffing report", "the organization chart", (5, 15, 16, 37), {
        NEW: (".docx .xlsx", ".pdf"), ASTRA: (".docx .xlsx", ".pdf"), SOL: (".docx .xlsx", ".pdf")}),
    "1752cb53": ("the e-mail", "the workbook", (2,), {NEW: (".eml", ".xlsx"), ASTRA: (".eml", ".xlsx")}),
    "b1a79ce1": ("the picture", "a text file or a script", (34, 35), {ASTRA: (".png", ".md"), SOL: (".png", ".py")}),
    "a73fbc98": ("the table plan", "the workbook", (14, 37), {NEW: (".pdf", ".xlsx")}),
    "c6269101": ("the presentation", "a PDF of it", (1,), {ASTRA: (".pptx", ".pdf")}),
}


def _files_of(row: dict) -> set[str]:
    chosen = row["selected_deliverables"]
    return {*chosen["support_artifacts"], *(path for target in chosen["primary_targets"] for path in target["paths"])}


def _not_shown_row(tree: Path, runs: dict[str, tuple[str, ...]], task: str) -> tuple:
    """A row of section 6's second table, each cell checked against the published marks."""
    file, instead, places, touched = NOT_SHOWN[task]
    lost, worth = [], set()
    for name in (NEW, ASTRA, SOL):
        (row,) = [row for run in runs[name] for row in _grade(tree, run)["tasks"] if row["task_id"].startswith(task)]
        items = [row["items"][place - 1] for place in places]
        worth.add(sum(item["max_score"] for item in items))
        points = sum(Fraction(str(item["max_score"])) - Fraction(str(item["awarded_score"])) for item in items)
        shown = {Path(path).suffix for item in items for path in item["selected_paths"]}
        if name in touched:
            endings, was_shown = touched[name]
            assert shown == {was_shown} and points > 0
            assert set(endings.split()) <= {Path(path).suffix for path in _files_of(row)}
            lost.append(_two(points))
        else:                                          # nothing lost, or the answer has no such file
            assert points == 0 or (task, name) == ("1752cb53", SOL) and _files_of(row) == {
                path for item in items for path in item["selected_paths"]}
            lost.append("-")
    (worth,) = worth
    return (task, file, instead, f"{worth:g}", *lost)


def test_every_number_of_the_report(tree, again):
    text, sides, order = Text(REPORT), again.sides, again.order
    described = {side["side"]: side for side in PUBLISHED["sides"]}
    to_astra, to_sol = PUBLISHED["comparisons"]
    main, everywhere = to_astra["gaps"]["scored_for_both"], to_astra["gaps"]["all_listed"]
    new = described[NEW]

    # Section 6 of the rules prescribes one sentence for each pair. The first has the gap over all 45 in it.
    assert everywhere["gap"] in to_astra["sentence"] and "scored higher" in to_astra["sentence"]
    for pair in (to_astra, to_sol):
        text.take(pair["sentence"], times=2)
    text.take(f"{NEW} scored {new['average_of_those']} out of 100 on the {new['tasks_with_a_score']} tasks that have a "
              "score")
    text.take(f"they bring the average over all 45 to {new['average_over_all_listed']}")
    text.take("Two tasks were lost, one to a broken connection and one to Azure's content filter")
    assert sorted(task["how"] for task in new["lost_tasks"]) == ["azure", "content_filter"]
    (first_day,) = {row["at_utc"][:10] for part in PARTS for row in part["attempts"]}
    text.take(f"On {first_day} the AI model {NEW} worked on 45 tasks")
    assert Fraction(main["exact"]["high"]) < 0
    assert Fraction(everywhere["exact"]["low"]) < 0 < Fraction(everywhere["exact"]["high"])
    text.take(f"Over all 45 tasks the interval includes 0 ({_interval(everywhere)})")

    # 1. What was run.
    text.take(f"The 45 tasks have {sum(row['items'] for row in READOUT['tasks']):,} items")
    assert STAGE.own_limit_seconds(RUN, REPO_ROOT / "batch-runner") == 30 * 60
    text.take("works alone for at most 30 minutes")
    solved, judged, judged_on = [], [], []
    for names in SIDES:
        parts = [json.loads(path.read_text("utf-8")) for run in names
                 for path in RUNS.part_records(run, tree, again.record)]
        solved.append(_days([row["at_utc"] for part in parts for row in part["attempts"]]))
        judged_on.append([row["graded_at"] for run in names for row in _grade(tree, run)["tasks"]])
        judged.append(_days(judged_on[-1]))
    text.take(_rows(("Runs", *(" and ".join(run[:6] for run in names) for names in SIDES)),
                    ("Worked on the tasks", *solved), ("Judged", *judged)))
    assert "Codex 0.147.0 through Azure AI Foundry" in RULES
    text.take("the same version of Codex (0.147.0)")
    assert "| Reasoning effort | max, asked for in every request |" in RULES
    assert {part["header"]["requested"]["reasoning_effort"] for names in SIDES for run in names for part in (
        json.loads(path.read_text("utf-8")) for path in RUNS.part_records(run, tree, again.record))} == {"max"}
    text.take("here it was `max`")
    assert len(PARTS) == 3
    text.take("The run went in three parts")
    parts = [part["header"]["github"]["run_id"] for part in PARTS]
    actions = r"\[(\d+)\]\(https://github\.com/hyeonsangjeon/gdpval-realworks/actions/runs/(\d+)\)"
    assert re.findall(actions, REPORT) == [(run, run) for run in (*parts, *JUDGINGS)]
    left_files = sum(bool(row["files"]) for row in READOUT["tasks"])
    assert left_files == sum(row["status"] == "success" for row in READOUT["tasks"])
    text.take(f"All 45 tasks were started, each of them once, and {left_files} left files")

    # 2. The scores.
    text.take(_rows(*((name, side["tasks_with_a_score"], side["average_of_those"], side["average_over_all_listed"])
                      for name, side in described.items())))
    both = [task for task in order if None not in (sides[NEW].tasks[task].score, sides[ASTRA].tasks[task].score)]
    averages = [_two(Fraction(sum(sides[name].tasks[task].score for task in both), len(both) * 100))
                for name in (NEW, ASTRA)]
    text.take(f"On the {len(both)} tasks with a score for both, {NEW} averages {averages[0]} and {ASTRA} "
              f"{averages[1]}.")

    # 3. The gaps. Two differences stand beside them, because section 4 of the rules says so.
    assert RULES.count("We say so beside the gap") == 2
    to_section_7 = _flat(REPORT.split("## 3. The gaps")[1].split("## 4. ")[0])
    assert "Two things besides the model may be part of this gap, and the interval covers neither** (section 7)" in (
        to_section_7)
    december = json.loads((RECORDS / "astra_p2_readout_20261219/p2_readout.json").read_text("utf-8"))
    drift = december["drift_noise"]["drift"]                                # December minus November: more points
    assert (drift["mean"], drift["n"]) == ("0.62", 20)
    assert f"it gave the same 20 answers of {SOL} 0.62 points more on average" in RULES
    text.take(f"from November to December it gave the same 20 answers of {SOL} 0.62 points more on average")
    days = [int(moment[8:10]) for moment in judged_on[1]]
    assert {24 - day for day in days} == {4, 5} and set(judged_on[0]) and judged[0] == "24 December"
    text.take(f"it judged {NEW} four to five days after {ASTRA}")
    asked_for = {}
    for file in ("astra62-1m", "astra-1m", "gpt56-sol-1m-single-slug"):
        (entry,) = json.loads((REPO_ROOT / f"batch-runner/codex_catalogs/codex-0.147.0-models-{file}.json").read_text(
            "utf-8"))["models"]
        asked_for[entry["slug"]] = entry["minimal_client_version"]
        assert [level["effort"] for level in entry["supported_reasoning_levels"]][-2:] == ["max", "ultra"]
    assert asked_for == {NEW: "0.166.0", ASTRA: "0.153.0", SOL: "0.144.0"}
    text.take(f"For {SOL}, version {asked_for[SOL]} is enough.")
    over = {"scored_for_both": "tasks with a score for both", "all_listed": "all tasks",
            "scored_for_both_unmarked_items_as_0": "tasks with a score for both, items without a mark as 0",
            "all_listed_unmarked_items_as_0": "all tasks, items without a mark as 0"}
    for pair in (to_astra, to_sol):
        text.take(_rows(*((over[name], gap["tasks"], gap["gap"], _interval(gap))
                          for name, gap in pair["gaps"].items())))
    assert -3.5 < Fraction(main["exact"]["low"]) < -2.5 and -0.3 < Fraction(main["exact"]["high"]) < -0.2
    assert "from a quarter of a point to about three points" in text.left
    lost_here = sides[ASTRA].tasks[order[40]].score
    assert order[40].startswith("4c18ebae") and 1.8 < lost_here / 4500 < 2
    text.take("A single lost task moves that average by almost 2 points")
    assert RUNS.FAULT_CHECK_POINTS == 5 and abs(Fraction(main["exact"]["gap"])) < 5
    text.take("If the main figure had been 5 points or more, either way")
    assert all(Fraction(gap["exact"]["low"]) < 0 < Fraction(gap["exact"]["high"]) for gap in to_sol["gaps"].values())
    text.take("All four intervals include 0.")
    sol_a73, new_a73 = _marks(tree, "exp051_sol_ctl25", "a73fbc98"), _marks(tree, RUN, "a73fbc98")
    text.take(f"There {sol_a73['score_excluded_items']} of the {len(sol_a73['items'])} items of {SOL}'s answer got no "
              f"mark, against {new_a73['score_excluded_items']} of {NEW}'s.")
    step = sum(Fraction(to_sol["gaps"][name]["exact"]["gap"]) * sign for name, sign in (
        ("scored_for_both_unmarked_items_as_0", 1), ("scored_for_both", -1)))
    a73 = [Decimal(str(row["pct"])) - Decimal(str(row["pct_full_denominator"])) for row in (sol_a73, new_a73)]
    assert (a73[0] - a73[1]) / 43 > Decimal("0.5") * Decimal(float(step))

    # 4. The two lost tasks.
    lost = {task["task_id"][:8]: task for task in new["lost_tasks"]}
    assert {name: (task["whose"], task["how"]) for name, task in lost.items()} == {
        "be830ca0": ("azure", "azure"), "4c18ebae": ("model", "content_filter")}
    score = {name: {task[:8]: None if row.score is None else _two(Fraction(row.score, 100))
                    for task, row in side.tasks.items()} for name, side in sides.items()}
    also_lost = {(name, task["task_id"][:8], task["how"]) for name in (ASTRA, SOL)
                 for task in described[name]["lost_tasks"]}
    assert also_lost == {(ASTRA, "be830ca0", "azure"), (ASTRA, "61f546a8", "azure"),
                         (SOL, "4c18ebae", "content_filter")}
    ended = {pair: line.split("before completion: ")[1].split(", mem=")[0] for pair, (_, line) in _log_lines().items()}
    assert ended[(ASTRA, "be830ca0")] == ended[(NEW, "be830ca0")]
    assert ended[(SOL, "4c18ebae")] == ended[(NEW, "4c18ebae")]
    broken = ended[(NEW, "be830ca0")].removeprefix("Transport error: network error: ")
    text.take(f'while the answer was coming in: "{broken}" | Azure\'s | {lost["be830ca0"]["minutes"]} | '
              f'{ASTRA} lost it with the same message. {SOL} scored {score[SOL]["be830ca0"]} |')
    text.take(f'Azure\'s content filter stopped the answer: "{ended[(NEW, "4c18ebae")]}" | The model\'s | '
              f'{lost["4c18ebae"]["minutes"]} | {SOL} lost it to the filter too. {ASTRA} scored '
              f'{score[ASTRA]["4c18ebae"]} |')
    text.take("Both count 0 here.")
    shift = [_points(Fraction(-Fraction(score[ASTRA]["4c18ebae"]), 45)),
             _points(Fraction(Fraction(score[NEW]["61f546a8"]), 45))]
    text.take(f"Losing 4c18ebae, where {ASTRA} scored {score[ASTRA]['4c18ebae']}, moves it by {shift[0]}.")
    text.take(f"{ASTRA} lost 61f546a8 to Azure, where {NEW} scored {score[NEW]['61f546a8']}, and that moves it by "
              f"{shift[1]}.")

    longest = {}
    for name, names in zip((NEW, ASTRA, SOL), SIDES):
        paths = [path for run in names for path in (
            [READOUT_PATH] if run == RUN else RECORDS.glob(f"astra_*/stage_readouts/{run}.readout.json"))]
        readouts = [json.loads(path.read_text("utf-8")) for path in paths]
        waits = [readout["summary"]["measures"]["timeouts"] for readout in readouts]
        assert (sum(row["attempts"] for row in waits), sum(row["timeouts"] for row in waits)) == (45, 0)
        longest[name] = f"{max(task['solve_seconds'] for readout in readouts for task in readout['tasks']) / 60:.2f}"
        assert float(longest[name]) < 30
    text.take("No attempt of any of the three timed out or reached our 30-minute limit. The longest took "
              f"{longest[NEW]} minutes for {NEW}, {longest[ASTRA]} for {ASTRA} and {longest[SOL]} for {SOL}.")
    faults = [described[name]["lost"]["azure"] + described[name]["lost"]["setup"] for name in (NEW, ASTRA, SOL)]
    assert faults == [1, 2, 0]
    text.take(f"Azure's faults cost {NEW} one task, {ASTRA} two and {SOL} none.")

    # 5. What it used.
    used = {name: side["used"] for name, side in described.items()}
    text.take(_rows(*((name, row["minutes_per_task"], *(f"{row['tokens_per_task'][meter]:,}" for meter in RUNS.TOKENS),
                       row["booked_solving_usd"]["per_task"], row["booked_judging_usd"]["per_task"])
                      for name, row in used.items())))
    tokens = {name: row["tokens_per_task"] for name, row in used.items()}
    less = {name: {meter: _percent_less(tokens[NEW][meter], tokens[name][meter]) for meter in RUNS.TOKENS}
            for name in (ASTRA, SOL)}
    text.take(f"{NEW} took in {less[ASTRA]['new_input']} less new input and {less[ASTRA]['cached_input']} less cached "
              f"input, and wrote {less[ASTRA]['output']} less.")
    text.take(f"it took in {less[SOL]['new_input']} less new input and {less[SOL]['cached_input']} less cached input, "
              "and wrote about as much.")
    assert less[SOL]["output"] in ("0%", "-0%")
    assert "read a third less new text" in text.left and less[ASTRA]["new_input"] in ("32%", "33%", "34%")
    minutes = {name: Decimal(row["minutes_per_task"]) for name, row in used.items()}
    assert abs(minutes[NEW] - minutes[ASTRA]) < Decimal("0.5")
    text.take(f"It took {minutes[NEW] - minutes[SOL]:.1f} minutes longer per task.")
    on_both = {name: row["tokens_per_task"]["new_input"]
               for name, row in to_astra["used_on_tasks_with_a_score_for_both"].items()}
    text.take(f"On the {len(both)} tasks with a score for both, the new input is {on_both[NEW]:,} against {ASTRA}'s "
              f"{on_both[ASTRA]:,}, which is {_percent_less(on_both[NEW], on_both[ASTRA])} less.")
    assert [side["used"]["booked_solving_usd"]["basis"] for side in PUBLISHED["sides"]] == [
        "astra62_list_20261222", "astra_list_20261216", "tenant_observed_20261126"]
    assert {side["used"]["booked_judging_usd"]["basis"] for side in PUBLISHED["sides"]} == {"tenant_observed_20261126"}
    assert sum(" plus 5% (" in line for line in PUBLISHED["booked_dollars"]) == 3
    text.take("solving at Azure's list price plus 5%")
    text.take("at the rates Azure billed us plus 5%")
    assert "costs 20% less for new input and output and 60% less for cached input" in RULES
    text.take("list price per token is lower: 20% for new input and output, 60% for cached input")
    # What gpt-6-astra's tokens book at the new model's prices, and how much of the difference the price makes.
    prices = dict(zip(RUNS.TOKENS, map(Decimal, ("10.50", "0.42", "42.00"))))
    assert f"{NEW}'s booked prices per million are 10.50, 0.42 and 42.00" in RULES
    old_prices = {meter: price / Decimal(less) for (meter, price), less in zip(prices.items(), ("0.8", "0.4", "0.8"))}
    at_new, at_old = (sum(tokens[ASTRA][meter] * rate[meter] for meter in RUNS.TOKENS) / 10**6
                      for rate in (prices, old_prices))
    assert f"at {NEW}'s prices | {at_new * 45:.2f} |" in RULES
    booked = {name: Decimal(used[name]["booked_solving_usd"]["per_task"]) for name in (NEW, ASTRA)}
    assert at_old - at_new > (booked[ASTRA] - booked[NEW]) / 2
    text.take(f"Most of the difference between {booked[ASTRA]} and {booked[NEW]} is that price, not less use. At "
              f"{NEW}'s prices, {ASTRA}'s tokens would have booked {at_new:.2f} a task.")
    (money,) = READOUT["summary"]["stages"]
    text.take(f"exp060 booked {money['solve_usd']:.2f} for solving and {money['grading_usd']:.2f} for judging. With "
              f"{money['narrative_allowance_usd']:.2f} set aside for a short text about the run that {SOL} writes, "
              f"that is {money['committed_usd']:.2f} of the USD {money['ceiling_usd']:.0f} that the owner of this "
              "project had approved.")

    # The sign that was relaxed: after each part, from the parts' own records.
    signs = RULES_PATH.read_text("utf-8").split("| Sign | Stop and ask when |")[1].split("\n\n")[0].splitlines()[2:]
    assert len(signs) == 12
    text.take("Twelve signs were read after every part")
    attempts = [row for part in PARTS for row in part["attempts"]]
    assert [row["task_id"] for row in attempts] == order
    ends = [len(PARTS[0]["attempts"]), len(PARTS[0]["attempts"]) + len(PARTS[1]["attempts"]), 45]
    after = [{meter: round(sum(sides[NEW].tasks[task].tokens[meter] for task in order[:end]) / end)
              for meter in RUNS.TOKENS} for end in ends]
    assert after[2] == tokens[NEW]
    lines = {meter: (round(count / 1.5), round(count * 1.5)) for meter, count in tokens[ASTRA].items()}
    assert f"New input outside {lines['new_input'][0]:,} to" in RULES
    assert "If that average falls under 40,000, we stop and ask again" in AMENDMENT
    text.take(f"new input under {lines['new_input'][0]:,} tokens per task, a third less than {ASTRA}'s average. After "
              f"the first part the average was {after[0]['new_input']:,}.")
    assert f"new input was {after[0]['new_input']:,} tokens per task" in AMENDMENT
    text.take("this sign alone stopped the run only under 40,000")
    fault = "a fault that only makes the model read 33 to 51 percent less than gpt-6-astra would no longer"
    assert f"{fault} stop the run" in AMENDMENT
    assert [round(100 * (1 - line / tokens[ASTRA]["new_input"]))
            for line in (lines["new_input"][0], 40_000)] == [33, 51]
    text.take(f"{fault} have stopped the run")
    assert min(row["new_input"] for row in after[1:]) >= lines["new_input"][0] > after[0]["new_input"]
    text.take(f"After the second part the average was {after[1]['new_input']:,}, and over all 45 tasks it is "
              f"{after[2]['new_input']:,}, against {ASTRA}'s {tokens[ASTRA]['new_input']:,}.")
    text.take(f"{after[2]['new_input']:,} lies inside the original line by only "
              f"{after[2]['new_input'] - lines['new_input'][0]} tokens.")
    # What the parts' records say about the other signs: none was met after any part.
    for end, seen in zip(ends, after):
        rows, started = attempts[:end], [sides[NEW].tasks[task] for task in order[:end]]
        outside = {meter for meter, (low, high) in lines.items() if not low <= seen[meter] <= high}
        assert outside == ({"new_input"} if end == ends[0] else set())
        assert sum(Decimal(row["booked_usd"]) for row in rows) / end < Decimal("5.71")
        assert sum(task.minutes for task in started) / end < 17 and all(task.minutes < 30 for task in started)
        assert sum(RUNS.LOSSES[task.lost][0] == "model" for task in started if task.lost) <= end / 10
        assert all(row["admitted"] and row["basis"] in ("settled", "settled_partial") for row in rows)
        assert not any(row["request_sizes"]["sub_agent_threads"] or row.get("model_reroutes") for row in rows)

    # 6. Looked at after the scores were seen, with the registered draws.
    text.take(f"the main figure, {main['gap']} ({_interval(main)}), leans on single tasks")
    six = tuple(NOT_SHOWN)
    without = {names: _gap_without(sides, order, *names) for names in (
        ("27e8912c",), six, (*six, "87da214f"), ("c2e8f271",))}
    text.take(_rows(*((label, gap["tasks"], gap["gap"], _interval(gap)) for label, gap in zip((
        "27e8912c, where the fault below cost the most points",
        "the six tasks where we found that points were lost on a file the judge was not shown",
        "these six and 87da214f", "c2e8f271, the task with the largest difference"), without.values()))))
    highs = [gap["_"]["high"] for gap in without.values()]
    assert len(six) == 6 and max(highs) < 0 and max(highs[:2]) < Fraction(-1, 5) and min(highs[2:]) > Fraction(-1, 10)
    text.take("Every one of these intervals leaves out 0, the last two only just.")
    commands = (RECORD / "commands.md").read_text("utf-8")
    exact = re.findall(r"^\| ([^|]+) \| (\d+) \| (-\d+/\d+) \| (-\d+/\d+) \| (-\d+/\d+) \|$", commands, re.M)
    assert exact == [(" and ".join((", ".join(names[:-1]), names[-1])).removeprefix(" and "), str(gap["tasks"]),
                      *gap["exact"].values()) for names, gap in without.items()]
    text.take(f"We went through the published marks of the {len(both)} tasks for this.")
    text.take(_rows(*(_not_shown_row(tree, dict(zip((NEW, ASTRA, SOL), SIDES)), task) for task in six)))
    assert dict(re.findall(r"^\| (\w{8}) \| ([\d, to]+) \|$", commands, re.M)) == {
        task: ", ".join(map(str, places)).replace(", ".join(map(str, range(23, 37))), "23 to 36")
        for task, (_, _, places, _) in NOT_SHOWN.items()}
    items = _marks(tree, RUN, "27e8912c")["items"]
    assert [place for place, item in enumerate(items, 1) if re.search(r"Word|Process section", item["criterion"])] == [
        *NOT_SHOWN["27e8912c"][2]]
    slides = _marks(tree, "exp050_astra_ext25", "87da214f")
    assert {Path(path).suffix for item in slides["items"] for path in item["selected_paths"]} == {".pdf"}
    assert ".pptx" in {Path(path).suffix for path in slides["selected_deliverables"]["support_artifacts"]}
    differences = {name: {task: sides[NEW].tasks[task].score - sides[name].tasks[task].score for task in order
                          if None not in (sides[NEW].tasks[task].score, sides[name].tasks[task].score)}
                   for name in (ASTRA, SOL)}
    largest = max(differences[ASTRA], key=lambda task: abs(differences[ASTRA][task]))[:8]
    text.take(f"On {largest} {NEW} scored {score[NEW][largest]} and {ASTRA} {score[ASTRA][largest]}, a difference of "
              f"{_points(Fraction(score[NEW][largest]) - Fraction(score[ASTRA][largest]))}.")
    assert largest == "c2e8f271" and without[(largest,)]["_"]["high"] < 0
    text.take(f"the interval still leaves out 0, but only by {_two(-without[(largest,)]['_']['high'])} points")
    lower, higher = ({name: sum(sign * value > 0 for value in found.values()) for name, found in differences.items()}
                     for sign in (-1, 1))
    text.take(f"{NEW} scored lower than {ASTRA} on {lower[ASTRA]} of the {len(both)} tasks and higher on "
              f"{higher[ASTRA]}. Against {SOL} it scored lower on {lower[SOL]} of the {len(differences[SOL])} and "
              f"higher on {higher[SOL]}.")

    # 7. What they cannot say. Most of these figures are the pre-registration's.
    assert f"{NEW}'s entry asks for 0.166.0 or later, {ASTRA}'s for 0.153.0" in RULES
    text.take(f"it is version 0.147.0, and Codex's own list of models asks for {asked_for[NEW]} or later for {NEW} and "
              f"for {asked_for[ASTRA]} for {ASTRA}.")
    assert "**Whether it should become our default model.** That needs a rule fixed in advance" in RULES
    assert "about 3 to 4 points before we would see it four times out of five" in RULES
    text.take("four times out of five only if it is at least about 3 to 4 points. This one is smaller")
    assert abs(Fraction(main["exact"]["gap"])) < 3
    text.take(f"The interval of the main figure ends {_two(-Fraction(main['exact']['high']))} points from 0")
    assert "the average moved by 0.19 points" in RULES and "2.7 points or less, and one by 33" in RULES
    text.take("its average moved by 0.19 points, but one task moved by 33")
    # The note of 25 December and its words in section 7: gpt-5.6-sol's December answers to two tasks hold content of the
    # answer key (batch-runner/docs/run_records/answer_key_on_runner_20261225.md).
    (marked,) = [task for task in order if task.startswith("a74ead3b")]
    (cases,) = [task for task in order if task.startswith("6dcae3f5")]
    text.take(f"to 6dcae3f5 (exp051, {score[SOL]['6dcae3f5']} points) and to a74ead3b (exp051, {score[SOL]['a74ead3b']} points)")
    kept = RUNS.gap([differences[SOL][task] for task in order if task in differences[SOL] and task not in (marked, cases)])
    text.take(f"Without both tasks {NEW} minus {SOL} is {kept['gap']} over {kept['tasks']} tasks (95% interval "
              f"{_interval(kept)})")
    assert kept["_"]["low"] < 0 < kept["_"]["high"] and "do not show a gap" in to_sol["sentence"]
    november = {task["task_id"]: Fraction(str(task["pct"])) for task in json.loads(
        (RECORDS / "sol220_readout_20261128/with_retry.json").read_text("utf-8"))["tasks"] if task["cause"] == "judged"}
    moves = {task: Fraction(score[SOL][task[:8]]) - november[task] for task in order
             if task in november and score[SOL][task[:8]] is not None}
    assert (len(moves), _two(sum(moves.values()) / len(moves)), round(moves[marked])) == (44, "0.19", 33)
    rest = [move for task, move in moves.items() if task != marked]
    text.take(f"that one task is {marked[:8]}, so its move is very likely not chance alone")
    text.take(f"Without it the average moved by {_points(sum(rest) / len(rest))} points, and the next largest move is "
              f"{_two(max(map(abs, rest)))}")
    assert "because gpt-5.4 had scored below 85 on each of them" in RULES
    text.take("an older model, gpt-5.4, had scored below 85 on each of them")

    # 8. What comes next.
    assert "The other 175 of the 220 tasks are not registered here" in RULES
    text.take("The other 175 tasks need their own registration")
    text.take(f"all 45 tasks were started, {left_files} left files")
    retried = {row["task_id"][:8]: Fraction(str(row["pct"])) for row in json.loads(RETRY.read_text("utf-8"))["tasks"]
               if row["task_id"] in order}
    lost = sorted(task for task in score[NEW] if score[ASTRA][task] is None)
    assert sorted(retried) == lost == ["61f546a8", "be830ca0"]
    text.take(f"{_two(retried['be830ca0'])} on be830ca0 and {_two(retried['61f546a8'])} on 61f546a8.")
    now = Fraction(score[NEW]["61f546a8"]) - retried["61f546a8"]
    assert score[NEW]["be830ca0"] is None and now < 0
    with_it = (sum(differences[ASTRA].values()) / Fraction(100) + now) / (len(both) + 1)
    text.take(f"There {NEW} is {_two(-now)} points lower, and with that task the main gap would be {_points(with_it)}, "
              f"over {len(both) + 1} tasks.")

    # 10. All 45 tasks.
    catalog = json.loads((REPO_ROOT / "batch-runner/experiments/execution_envelope/gdpval_task_catalog.json").read_text(
        "utf-8"))
    work = {task["task_id"]: task["occupation"] for task in catalog["tasks"]}
    text.take(_rows(*((task[:8], work[task], *(score[name][task[:8]] or "lost" for name in (NEW, ASTRA, SOL)),
                       _points(Fraction(differences[ASTRA][task], 100)) if task in differences[ASTRA] else "-")
                      for task in order)))

    # The names are known ones.
    assert set(re.findall(r"\bgpt-\d+\.\d+(?:-\w+)?|\bgpt-\d+-\w+", REPORT)) == {NEW, ASTRA, SOL, "gpt-5.4"}
    assert {run[:6] for run in re.findall(r"\bexp0\d\d", REPORT)} == {
        *(run[:6] for names in SIDES for run in names), "exp056"}

    # What is left holds names, dates, links and headings, and the size of the set.
    left = text.left
    for name in (r"\]\([^)]*\)", r"`[^`]*`", r"\[(?:\d{11}|HyeonSang/\S+|test_\w+\.py)", r"\bexp0\d\d(?:_\w+)?",
                 r"\bgpt-\d+(?:\.\d+)?(?:-\w+)?", r"\b(?:27e8912c|61f546a8|be830ca0|4c18ebae|a73fbc98|87da214f|c2e8f271"
                 r"|4b894ae3|a74ead3b)\b", r"^# .*?Dated 2026-12-24\.", r"\bNote of 2026-12-25\b", r"\(Added on 2026-12-25\b", r"\b24 December\b", r"\b[Aa]mendment \d\b",
                 r"\b[Ss]ections? \d(?: (?:to|and) \d)?\b", r"## \d+\. ", r"\b95% interval\b",
                 r"\b(?:all|the same|on|these|These|All|first) 45\b", r"\b45 (?:hard )?tasks\b", r"\b220\b",
                 r"\bcounts? 0 in\b",
                 r"\b(?:ends close to|as|Counted as|includes|closer to|to reach) 0\b"):
        left = re.sub(name, " ", left)
    assert not re.findall(r".{0,60}\d.{0,40}", left)


def test_the_report_names_the_rules_and_its_links_lead_somewhere():
    head = _flat(REPORT.split("**In short**")[0])
    assert "`docs/astra62-preregistration.md`" in head and "`docs/astra62-preregistration-amendment-1.md`" in head
    assert "names both and edits neither" in head
    links = [target for target in re.findall(r"\]\(([^)]+)\)", REPORT) if not target.startswith("https://")]
    assert links and all((REPORT_PATH.parent / target).exists() for target in links)
    revision = re.search(r"/tree/([0-9a-f]{40})\)", REPORT).group(1)
    assert f"__inference_{revision}__" in PUBLISHED["sides"][0]["runs"][0]["grade"]


def test_the_report_makes_no_claim_that_the_rules_leave_out():
    text = _flat(REPORT)
    assert not re.search(r"\b(?:beats|wins|outperform\w*|significant\w*|cheapest)\b", text)
    # Better and cheaper stand only where the report says that it cannot tell.
    assert re.findall(r"[^.|]*\b(?:better|cheaper)\b[^.|]*", text) and all(
        re.search(r"not (?:say|show)|Which model is better|Who is cheaper", found)
        for found in re.findall(r"[^.|]*\b(?:better|cheaper)\b[^.|]*", text))
