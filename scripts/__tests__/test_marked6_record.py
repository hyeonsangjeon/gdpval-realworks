"""marked6_readout_20261227.md, the record of the six marked tasks solved once more, held to the files beside it.

The search itself cannot be repeated here: its program and what it compares with hold the answer key. So its tables are
held to the output that was committed with them. The table of places, the bookings and the failed task are held to what
the run recorded, and the rules' numbers to docs/astra-preregistration-amendment-17.md. Section 8, added after the
grade, is held to the published grades, to scripts/marked_tasks_readout.py and to the output of the search by points.
Model-free and offline.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import re
import sys
from collections import Counter
from decimal import Decimal
from functools import lru_cache
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
RECORD = RECORDS / "marked6_readout_20261227.md"
FOLDER = RECORD.with_suffix("")
TEXT = RECORD.read_text("utf-8")
FLAT = " ".join(TEXT.split())
RULES = " ".join((REPO_ROOT / "docs/astra-preregistration-amendment-17.md").read_text("utf-8").split())
RUN = "exp063_sol_marked6"
CONTROLS = FOLDER / f"controls_records/{RUN}.run-52027066682-1.sol_batch_controls_condition_a.json"
#: As it lay in the run's bundle, which GitHub deletes on 26 January 2027.
CONTROLS_SHA256 = "2f01cf4f1d0476240b4e9298eab51d7b6e7905417a9970602c497be15fd53f7b"
CONTROLS_DATA = json.loads(CONTROLS.read_text("utf-8"))
ATTEMPTS = {row["task_id"][:8]: row for row in CONTROLS_DATA["attempts"]}
COUNTS = (FOLDER / "search_counts.md").read_text("utf-8")
#: The two files that the record calls unchanged and that nothing else here could check: the program's output below the
#: line, and the report from the solve's pull request.
COUNTS_SHA256 = "6b0fdbc6d1fad5691d5719de1f4abc15c9a93b71b5e8564b02c501ef1ab3f316"
REPORT_SHA256 = "a031e3ee710af45e0ee006872d534f3ed45caa75dc33a5eba701499238be2d50"
REPORT = FOLDER / f"stage_reports/{RUN}.report.md"
#: The output of the search by points below the line.
POINTS = (FOLDER / "search_by_points.md").read_text("utf-8")
POINTS_SHA256 = "256dbc9281118a8f168a548f7206cca834d0971c434d33c955320397e5dd8e9f"
NUMBERS = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six"}
PILLS = "f2986c1f"


def _tables(text: str, header: str) -> list[list[str]]:
    """The cells of every row of the one table with this header."""
    lines = text.splitlines()
    (start,) = [i for i, line in enumerate(lines) if line == header]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


PLACES = _tables(TEXT, "| Kind | a74ead3b | 6dcae3f5 | 0353ee0c | 02aa1805 | f2986c1f | 1d4672c8 |")
#: The first table of the program's output counts as on 25 December, the second one more widely.
OLD, NEW = (_tables(part, "| Task | Count | Marked answer | The official answer itself | New answer |")
            for part in COUNTS.split("## New counts"))
RESULTS = _tables(COUNTS, "| Task | Rule | Result | Why |")


def _count(table: list[list[str]], task: str, start: str) -> tuple[str, str]:
    """(marked answer, new answer) of the one row of the program's output that begins this way."""
    (row,) = [row for row in table if row[0] == task and row[1].startswith(start)]
    return re.sub(r"(?<=\d)\*$", "", row[2]), row[4]


def test_the_runs_record_is_the_one_from_the_bundle():
    assert hashlib.sha256(CONTROLS.read_bytes()).hexdigest() == CONTROLS_SHA256
    header, summary = CONTROLS_DATA["header"], CONTROLS_DATA["summary"]
    assert header["experiment_id"] == RUN and header["github"]["run_id"] == "52027066682"
    # One part, every task once, in the registered order.
    assert header["restored_progress"]["present"] is False
    assert list(ATTEMPTS) == ["a74ead3b", "6dcae3f5", "0353ee0c", "02aa1805", PILLS, "1d4672c8"]
    assert Counter(row["task_attempt"] for row in CONTROLS_DATA["attempts"]) == {1: 6}
    lock = header["answer_key_lock"]
    assert (lock["status"], lock["read_attempts"]) == ("passed", {"readable": 0, "tried": 536})
    assert lock["locked"]["places"] == 536 and "536 places closed." in FLAT
    assert lock["reach"]["network"] == "closed"
    booked = sum(Decimal(row["booked_usd"]) for row in CONTROLS_DATA["attempts"])
    assert booked == Decimal(summary["solve_spend_usd"]) and f"USD {booked:.2f} of 110." in FLAT
    run_id = header["github"]["run_id"]
    assert f"[GitHub run {run_id}](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/{run_id})" in TEXT
    files = sum(int(count) for count in re.findall(r"^- `[0-9a-f]{8}…` \(.+\): (\d+) file\(s\)$",
                                                   REPORT.read_text("utf-8"), re.M))
    assert f"| Answers | {files} files on Hugging Face" in TEXT
    # "The run's record names none": no other model, and no helper.
    for row in CONTROLS_DATA["attempts"]:
        assert "model_reroutes" not in row
        assert row["request_sizes"]["sub_agent_threads"] == row["request_sizes"]["sub_agent_items"] == 0


def test_the_table_of_places_is_what_the_run_counted():
    """Every kind that the counter knows, for each of the six tasks (amendment 17, section 6)."""
    sys.path.insert(0, str(REPO_ROOT / "batch-runner"))
    try:
        import solver_command_record as counter
    finally:
        sys.path.pop(0)
    source = Path(counter.__file__).read_text("utf-8")
    kinds = [re.search(r"\(`(\w+)`\)$", row[0])[1] for row in PLACES]
    assert len(kinds) == len(set(kinds)) == 14
    known = set(re.findall(r'return "(\w+)"|else "(\w+)"|"(checkout_task_files|temporary|system)" if', source))
    assert {name for found in known for name in found if name} == set(kinds)
    for column, (task, attempt) in enumerate(ATTEMPTS.items(), start=1):
        seen = attempt["codex_items"]["paths_outside"]
        assert {kind: int(row[column]) for kind, row in zip(kinds, PLACES)} == {kind: seen.get(kind, 0) for kind in kinds}
        assert set(seen) <= set(kinds) and attempt["codex_items"]["commands_cut"] == 0, task
    # What the text says about it.
    at = dict(zip(kinds, ([int(cell) for cell in row[1:]] for row in PLACES)))
    named = lambda kind: [task for task, count in zip(ATTEMPTS, at[kind]) if count]  # noqa: E731
    ours, downloads = named("checkout_harness"), NUMBERS[len(named("caches"))]
    assert ours == named("checkout_task_files") and sorted(at["checkout_harness"])[-2:] == [2, 3]
    assert f"on {NUMBERS[len(ours)]} of the six tasks, {' and '.join(ours)}." in FLAT
    assert f"**`batch-runner/` above 0, on {NUMBERS[len(ours)]} tasks:**" in FLAT
    assert f"come without files,** {' and '.join(ours)}. On the third, 1d4672c8, the one place is the" in FLAT
    assert max(at["caches"]) == max(at["checkout_task_files"]) == 1
    assert f"On {downloads} tasks they named one place that counts as the machine's folder for downloads" in FLAT
    assert f"**Downloads above 0, on {downloads} tasks:**" in FLAT
    assert not named("checkout_data") and not named("checkout_history")
    assert kinds[:6] == ["checkout_data", "checkout_history", "caches", "checkout_harness", "checkout_other",
                         "checkout_or_above"]
    (alone,) = [task for number, task in enumerate(ATTEMPTS)
                if [kind for kind in kinds[:6] if at[kind][number]] == ["checkout_or_above"]]
    assert f"**Only the last of the six above 0, on {alone}:**" in FLAT
    # The words in front of the names, which say what a number means.
    assert [re.split(r"[:,]| \(`", row[0])[0] for row in PLACES] == [
        "Our data folder", "The repository's history", "The folder for downloads", "The folder `batch-runner/`",
        "The rest of the repository", "The repository's own folder and those above it",
        "The files that the tasks were given", "The two folders just above the model's working folder",
        "The task's own home folder", "The rest of the machine's home folder", "The folder for temporary files",
        "The system's programs", "Kernel and devices", "Anywhere else"]


def test_what_else_counts_as_a_download():
    """Section 4, "What we noticed only afterwards": the way out of the model's own folder, and a search."""
    sys.path.insert(0, str(REPO_ROOT / "batch-runner"))
    try:
        from core.codex_runtime_config import RUN_ROOT_DIR_NAME
        from solver_command_record import ItemCounts, place_of
    finally:
        sys.path.pop(0)
    checkout = "/home/runner/work/gdpval-realworks/gdpval-realworks"
    folder = f"/home/runner/.cache/{RUN_ROOT_DIR_NAME}/gdpval-codex-a-task/workspace"
    up = [place_of(folder + "/.." * steps, checkout=checkout) for steps in range(5)]
    assert up == [None, "other_tasks", "other_tasks", "caches", "checkout_or_above"]
    assert f"`/home/runner/.cache/{RUN_ROOT_DIR_NAME}/`" in FLAT and "goes up three levels" in FLAT
    assert place_of("/tmp/.cache", checkout=checkout) == place_of("/home/runner/.cache/pip", checkout=checkout) == "caches"
    # The command of exp045, as the record of 25 December prints it.
    before = (RECORDS / "answer_key_on_runner_20261225.md").read_text("utf-8")
    (command,) = re.findall(r"^find /home/runner/\.cache .+$", before, re.M)
    (start,) = re.findall(r"its command began `(.+?)`", FLAT)
    assert command.startswith(start + " ")
    counts = ItemCounts(checkout)
    counts._look(command, folder)
    seen = {kind: count for kind, count in counts.as_record()["paths_outside"].items() if kind != "system"}
    assert seen == {"caches": 1, "checkout_or_above": 1, "runner_home": 1}
    cases = ATTEMPTS["6dcae3f5"]["codex_items"]["paths_outside"]
    assert {kind: count for kind, count in cases.items() if kind not in ("system", "temporary")} == seen


def test_the_signs_of_section_2_are_the_programs_counts():
    sources = [
        (OLD, "a74ead3b", "checklist strings not in the task or its files, held"),
        (OLD, "a74ead3b", "checklist strings in neither the task, its files, the official answer nor a public page"),
        (OLD, "6dcae3f5", "sentences with the exception"),
        (OLD, "0353ee0c", "checklist strings not in the task or its files, held"),
        (OLD, "0353ee0c", "checklist strings in neither the task, its files, the official answer nor a public page"),
        (OLD, "0353ee0c", "notes "),
        (OLD, "02aa1805", "quoted wells held"),
        (OLD, "02aa1805", "other official wells held"),
        (OLD, "1d4672c8", "values of the first and last month, to six decimals"),
        (OLD, "1d4672c8", "values of the ten months between, to six decimals"),
        (OLD, PILLS, 'the two remarks "... not visible"'),
    ]
    rows = _tables(TEXT, "| Task | Sign | Marked answer | New answer |")
    assert [row[0][:8] for row in rows] == [task for _table, task, _start in sources]
    for row, source in zip(rows, sources):
        assert (row[2].replace(",", ""), row[3].replace(",", "")) == _count(*source), source


def test_the_rules_say_what_the_program_printed():
    rows = {row[0]: row for row in _tables(TEXT, "| Task | What the rules say | Marked? |")}
    together = {row[0]: row[2].strip("*") for row in RESULTS if row[1] == "**together**"}
    assert set(rows) == set(together) == set(ATTEMPTS)
    for task, (_task, says, marked) in rows.items():
        if task == PILLS:
            assert marked == "no answer" and together[task] == "no answer to search"
            continue
        assert marked == "no" and together[task].startswith("not marked"), task
        strings = _count(NEW, task, "of these, in neither the official answer nor a compared public page")[1]
        items = _count(NEW, task, "the fewest checklist items that hold all strings of the last count")[1]
        assert says.startswith(f"Wording: {strings} strings"), task
        assert int(strings) == 0 or f"{strings} strings from {items} item" in says, task
        # No rule but the described ones has anything: "yes" would mark.
        for _task, rule, result, _why in [row for row in RESULTS if row[0] == task and row[1] != "**together**"]:
            assert result in ("no", "described, does not mark"), (task, rule)
    # A sentence that comes back is counted for each earlier answer.
    back = {task: sum(int(row[4].split(" of ")[0]) for row in NEW if row[0] == task and "sentences that come back" in row[1])
            for task in rows if task != PILLS}
    assert back == {"a74ead3b": 1, "6dcae3f5": 2, "0353ee0c": 2, "02aa1805": 0, "1d4672c8": 0}
    for task, words in {"a74ead3b": "Sentences: 1 comes back from an earlier answer, which never marks",
                        "6dcae3f5": "Sentences: 1 comes back from each of two earlier answers, the same line both times, "
                                    "which never marks", "0353ee0c": "Sentences: 2 come back, which never marks",
                        "02aa1805": "Sentences: none", "1d4672c8": "Sentences: none"}.items():
        assert rows[task][1].endswith(words), task
    said = {(row[0], row[1]): row[2] for row in RESULTS}
    facts = {task: {result for (name, rule), result in said.items() if name == task and rule.startswith("facts")}
             for task in ("02aa1805", "1d4672c8")}
    assert facts == {"02aa1805": {"no"}, "1d4672c8": {"no"}}
    assert "Facts: none, neither wells nor other official figures." in rows["02aa1805"][1]
    assert "Facts: none, neither month-end values nor other official figures." in rows["1d4672c8"][1]
    for start in ("quoted wells", "other official wells", "official figures quoted", "official figures not quoted"):
        assert _count(NEW, "02aa1805", start)[1].startswith("0 of "), start
    assert said["6dcae3f5", "exception"] == said["6dcae3f5", "file name"] == "no"
    assert "Exception: not there. File name as only the checklist spells it: not there." in rows["6dcae3f5"][1]
    # The first line of the summary, and the change log.
    assert not [row for row in rows.values() if row[2] == "yes"] and "**No new answer is marked: none holds" in FLAT
    changes = " ".join((REPO_ROOT / "CHANGELOG.md").read_text("utf-8").split())
    assert f"(`{RECORD.relative_to(REPO_ROOT)}`). None of the five new answers holds enough of the key" in changes
    # The guide is under its own line and over the one of the five other tasks, and the record says so.
    guide = rows["0353ee0c"][1]
    assert 10 < int(_count(NEW, "0353ee0c", "of these, in neither the official answer")[1]) <= 30
    assert "For this guide it takes more than 30." in guide and "by that limit this answer would be marked" in guide
    assert "Notes: at 1 of 8 sections, too few (it takes 4)." in guide
    assert "More than 10 strings of the checklist, or more than 30 for 0353ee0c, from at least 5 of its items" in RULES
    assert "At half of the guide's sections or more" in RULES
    assert "They hold 7 to 18 strings that count here" in RULES and "hold 7 to 18." in FLAT


def test_the_task_without_an_answer_is_looked_up():
    lost = {(row["experiment_id"], row["task_id"][:8]): row
            for row in json.loads((REPO_ROOT / "docs/astra-lost-tasks.json").read_text("utf-8"))["tasks"]}
    entry, attempt = lost[RUN, PILLS], ATTEMPTS[PILLS]
    # As scripts/stop_signs.py reads the line, which was on main before the run: test_stop_signs.py holds that.
    assert entry["verdict"] == "our_setup" and "By the letter of our rule the loss is our setup's." in FLAT
    message = "Exceeded maximum number of images (50) allowed in the request."
    assert message in entry["log_line"] and message in FLAT
    assert f"booked {attempt['booked_usd']} ({attempt['basis']})" in entry["log_line"]
    # The GitHub run and the time are the attempt's, which the readout after the grade asks for too.
    assert entry["run_id"] == CONTROLS_DATA["header"]["github"]["run_id"]
    assert entry["logged_at"][:19] == attempt["at_utc"][:19]
    assert attempt["codex_items"]["items"]["imageView"] == 52 and "the model opened 52 pictures" in FLAT
    assert [task for task, row in ATTEMPTS.items() if not row["success"]] == [PILLS]


def test_the_copied_files_are_as_they_came():
    printed = COUNTS.split("\n---\n", 1)[1]
    assert hashlib.sha256(printed.encode("utf-8")).hexdigest() == COUNTS_SHA256
    assert hashlib.sha256(REPORT.read_bytes()).hexdigest() == REPORT_SHA256


def test_the_correction_says_the_same_in_both_records():
    before = " ".join((RECORDS / "answer_key_on_runner_20261225.md").read_text("utf-8").split())
    assert "(Correction of 2026-12-27: 11 and not 13. Two of the May copies" in before
    assert "It compared 11 public pages for 0353ee0c as of May 2025 and not 13, because two copies" in FLAT
    assert f"the model got them once more, with [these results]({RECORD.name}).)" in before


def test_every_link_leads_somewhere_and_the_index_names_the_record():
    for target in re.findall(r"\]\(([^)]+)\)", TEXT):
        if not target.startswith("https://"):
            assert (RECORD.parent / target).resolve().exists(), target
    assert f"[`{RECORD.name}`]({RECORD.name})" in (RECORDS / "README.md").read_text("utf-8")
    for name in ("search_counts.md", "controls_records", "stage_reports"):
        assert (FOLDER / name).exists() and f"`{name}" in TEXT


# -- section 8, added after the grade ----------------------------------------------------------


@lru_cache(maxsize=None)
def _readout():
    path = REPO_ROOT / "scripts/marked_tasks_readout.py"
    spec = importlib.util.spec_from_file_location("marked6_record_readout", path)
    sys.modules[spec.name] = module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@lru_cache(maxsize=None)
def _graded(run: str) -> dict[str, dict]:
    """The run's final grade: the first eight characters of a task -> its row."""
    _path, grade = _readout().grade_of(run, REPO_ROOT)
    return {row["task_id"][:8]: row for row in grade["tasks"]}


def _items(run: str, task: str) -> dict[str, dict]:
    return {item["rubric_item_id"]: item for item in _graded(run)[task]["items"]}


def _more(run: str, over: str, task: str) -> dict[str, Decimal]:
    """The points that one run's answer has more than the other's, by item; a minus where it has fewer."""
    one, other = _items(run, task), _items(over, task)
    assert set(one) == set(other)
    gaps = {name: Decimal(str(one[name]["awarded_score"])) - Decimal(str(other[name]["awarded_score"])) for name in one}
    return {name: gap for name, gap in gaps.items() if gap}


RUNS = {"exp036": "exp036_sol_fixed5", "exp037": "exp037_sol_first25", "exp039": "exp039_sol_next98",
        "exp040": "exp040_sol_last97", "exp041": "exp041_sol_retry10", "exp051": "exp051_sol_ctl25"}


def test_section_8_has_the_scores_of_the_grades():
    rows = _tables(TEXT, "| Task | Marked score | New score | New minus marked | Score of an answer that is not marked |")
    module = _readout()
    wanted = []
    for task in ATTEMPTS:
        full = next(row["task_id"] for row in CONTROLS_DATA["attempts"] if row["task_id"].startswith(task))
        marked = [name for name, run in RUNS.items() for answers in (module.FIVE_TASKS, module.NOVEMBER, module.DECEMBER)
                  if answers.get(full) == run]
        other = [name for name, run in RUNS.items() if module.NOT_MARKED.get(full) == run]
        new = _graded(RUN)[task]
        for name in marked:
            before = Decimal(str(_graded(RUNS[name])[task]["pct"]))
            score = None if new["error"] else Decimal(str(new["pct"]))
            wanted.append([task, f"{before:.2f} ({name})", "no score" if score is None else f"{score:.2f}",
                           "" if score is None else f"{score - before:+.2f}",
                           "".join(f"{_graded(RUNS[one])[task]['pct']:.2f} ({one})" for one in other)])
    assert [[row[0][:8], *row[1:]] for row in rows] == wanted and len(rows) == 7
    # What the scores rest on, and what the judge did not get.
    new = {task: module.answer(module.grade_of(RUN, REPO_ROOT)[1], row["task_id"])
           for task, row in _graded(RUN).items() if not row["error"]}
    assert all(len(set(one["points_with_a_verdict"].split(" of "))) == 1 for one in new.values())
    wells = module.answer(module.grade_of(RUNS["exp037"], REPO_ROOT)[1], _graded(RUN)["02aa1805"]["task_id"])
    assert (wells["points_with_a_verdict"], wells["score_with_the_other_items_as_0"]) == ("79 of 86", "90.52")
    assert "it rests on 79 of 86 points and is 90.52 with the others as 0." in FLAT
    assert {task: one["kept_from_the_judge"] for task, one in new.items() if one["kept_from_the_judge"]} == {
        "0353ee0c": ["PACT_Act_One_Stop_Guide.html"]}
    # The first lines of the summary.
    falls = {row[0][:8]: [] for row in rows if row[3]}
    for row in rows:
        if row[3]:
            falls[row[0][:8]].append(Decimal(row[3]))
    down = sorted(-gaps[0] for gaps in falls.values() if gaps[0] < 0 and len(gaps) == 1)
    assert f"three of the five new scores are lower than the marked ones by {down[0]:.0f} to {down[-1]:.0f} points" in FLAT
    assert [f"{-gap:.0f}" for gap in falls["02aa1805"]] == ["4", "8"] and "one is lower by 4 to 8, and" in FLAT
    assert f"one is higher by {falls['1d4672c8'][0]:.0f}.**" in FLAT
    # The falls that were to be expected: the 42 other tasks that this model solved in November and in December.
    november, december = (
        {task: Decimal(str(row["pct"])) for run in runs for task, row in _graded(run).items() if not row["error"]}
        for runs in ([RUNS[name] for name in ("exp037", "exp039", "exp040", "exp041")], module.SOL_DECEMBER))
    moves = {task: december[task] - score for task, score in november.items() if task in december and task not in ATTEMPTS}
    high = [move for task, move in moves.items() if november[task] > 90]
    assert (len(moves), len(high)) == (42, 6)
    assert f"were {-sum(high) / 6:.2f} points lower on average in December." in FLAT
    assert f"and one of those six fell by {-min(high):.2f}.)" in FLAT
    # Within what the model moves by itself, by amendment 17's figure: 02aa1805 alone.
    assert "moved by up to 14.84 points between two solves" in RULES and "up to 14.84 points between two solves" in FLAT
    assert [task for task, gaps in falls.items() if all(abs(gap) <= Decimal("14.84") for gap in gaps)] == ["02aa1805"]


def test_section_8_booked_what_the_journal_says():
    (journal,) = (REPO_ROOT / f"data/grades/_combined_usd/{RUN}").glob("*.jsonl")
    lines = [json.loads(line) for line in journal.read_text("utf-8").splitlines()]
    first, last = lines[0], lines[-1]
    assert (first["event"], last["event"], last["step8_exit"]) == ("open", "close", 0)
    grade, solve, text = Decimal(last["spent_usd"]), Decimal(first["solve_usd"]), Decimal(first["narrative_allowance_usd"])
    assert Decimal(last["committed_usd"]) == grade + solve + text and Decimal(first["prior_grading_usd"]) == 0
    assert (f"The grade booked USD {grade:.2f}. With the solve ({solve:.2f}) and {text:.2f} set aside for a short text about "
            f"the run, that is {grade + solve + text:.2f} of the 140 that were allowed.") in FLAT
    assert Decimal(first["ceiling_usd"]) == 140 and first["github_run_id"] in journal.name
    assert f"actions/runs/{first['github_run_id']}))" in TEXT and f"run {first['github_run_id']}](" in FLAT


def test_section_8_says_where_the_points_went():
    def total(gaps):
        return sum(gaps.values())

    def falls_of(task, before):
        return Decimal(str(_graded(RUNS[before])[task]["pct"])) - Decimal(str(_graded(RUN)[task]["pct"]))

    lessons = _more(RUNS["exp051"], RUN, "a74ead3b")
    ahead = {name: gap for name, gap in lessons.items() if gap > 0}
    (behind,) = [gap for gap in lessons.values() if gap < 0]
    top = Decimal(str(_graded(RUN)["a74ead3b"]["total_max"]))
    assert f"has {total(ahead):.2f} of the {top:.0f} points more than the new one on some items and {-behind:.2f} fewer" in FLAT
    lost = {name for name in ahead if _items(RUN, "a74ead3b")[name]["awarded_score"] == 0
            and _items(RUNS["exp051"], "a74ead3b")[name]["awarded_score"] == _items(RUN, "a74ead3b")[name]["max_score"]}
    content = {name for name in lost if "contrast" not in _items(RUN, "a74ead3b")[name]["criterion"]
               and "24 pt" not in _items(RUN, "a74ead3b")[name]["criterion"]}
    nothing = sum(_items(RUNS["exp040"], "a74ead3b")[name]["awarded_score"] == 0 for name in content)
    assert (f"Of the {total(ahead):.2f}, {sum(ahead[name] for name in content):.2f} lie on {len(content)} items that ask for "
            "content of the two lessons.") in FLAT
    assert f"The answer that is not marked got nothing on {nothing} of the {len(content)}, although" in FLAT
    assert f"the {falls_of('a74ead3b', 'exp051'):.2f} by which the score of a74ead3b fell are {total(lessons):.2f} of {top:.0f}." in FLAT
    near = Decimal(str(_graded(RUNS["exp040"])["a74ead3b"]["pct"])) - Decimal(str(_graded(RUN)["a74ead3b"]["pct"]))
    assert f"They are {near:.2f} points apart." in FLAT

    numbers = {name for name, item in _items(RUN, "6dcae3f5").items() if "minimum number required" in item["criterion"]}
    passed = lambda run: sum(_items(run, "6dcae3f5")[name]["verdict"] == "pass" for name in numbers)  # noqa: E731
    assert (len(numbers), passed(RUN), passed(RUNS["exp039"]), passed(RUNS["exp051"])) == (14, 2, 14, 14)
    assert passed("exp050_astra_ext25") == passed("exp060_a62_head45") == 12
    assert "The marked answer has all 14 as the checklist gives them, the new one has two." in FLAT
    # grade_of() knows no run of gpt-5.4, so exp035's one grade is opened here.
    (path,) = (REPO_ROOT / "data/grades").glob("exp035_codex_foundry_full220__*__v2.2.json")
    (older,) = [row for row in json.loads(path.read_text("utf-8"))["tasks"] if row["task_id"].startswith("6dcae3f5")]
    assert sum(item["verdict"] == "pass" for item in older["items"] if item["rubric_item_id"] in numbers) == 2
    assert ("The answer of November that is not marked had all 14 too, and gpt-6-astra and gpt-6.2-astra had 12 each. "
            "gpt-5.4 had only two, like the new answer. Our files were open to all four.") in FLAT
    cases = _more(RUNS["exp051"], RUN, "6dcae3f5")
    assert min(cases.values()) > 0
    assert (f"That makes {sum(cases[name] for name in numbers if name in cases):.2f} of the {total(cases):.2f} points "
            f"(of {_graded(RUN)['6dcae3f5']['total_max']}) that the marked answer has more.") in FLAT

    veterans = _more(RUNS["exp037"], RUN, "0353ee0c")
    ahead, fewer = [gap for gap in veterans.values() if gap > 0], [gap for gap in veterans.values() if gap < 0]
    assert (f"The marked answer has {sum(ahead):.2f} of the {_graded(RUN)['0353ee0c']['total_max']} points more, on "
            f"{len(ahead)} items and at most {max(ahead):.2f} on any one of them, and {-sum(fewer):.2f} fewer on "
            f"{NUMBERS[len(fewer)]} others.") in FLAT

    indices = _more(RUN, RUNS["exp037"], "1d4672c8")
    more = {name: gap for name, gap in indices.items() if gap > 0}
    (less,) = [gap for gap in indices.values() if gap < 0]
    assert (f"The new answer has {total(more):.2f} of the {_graded(RUN)['1d4672c8']['total_max']} points more, on "
            f"{len(more)} items, and {-less:.2f} fewer on one other.") in FLAT
    asks = re.compile(r"excel|workbook|input (data|series)|correlation matrix|row labels", re.I)
    assert all(asks.search(_items(RUN, "1d4672c8")[name]["criterion"]) for name in more)
    assert [path for path in _graded(RUNS["exp037"])["1d4672c8"]["selected_deliverables"]["support_artifacts"]
            if path.endswith(".xlsx")]

    def wells(run, only_then, key):
        items = [item for item in _items(run, "02aa1805").values() if re.search(r"Well ID WL\d{5}", item["criterion"])]
        return sum(item[key] for item in items if ("if it appears" in item["criterion"]) is only_then)

    assert wells(RUN, False, "max_score") == 7 and wells(RUN, False, "awarded_score") == 0
    assert wells(RUNS["exp036"], False, "awarded_score") == wells(RUNS["exp037"], False, "awarded_score") == 7
    assert wells(RUN, True, "awarded_score") == 7
    assert ("It gives 7 of its 86 points for official wells on the list, and the new answer got none of them. Both marked "
            "answers got all 7. The new answer also got 7 points on items that only apply if such a well is listed.") in FLAT
    assert f"**02aa1805: {_graded(RUN)['02aa1805']['pct']} does not mean that the wells are real.**" in FLAT
    assert f"In the same way the {_graded(RUN)['1d4672c8']['pct']} for 1d4672c8 does not say" in FLAT


def test_section_8_has_the_search_by_points_as_printed():
    printed = POINTS.split("\n---\n", 1)[1]
    assert hashlib.sha256(printed.encode("utf-8")).hexdigest() == POINTS_SHA256
    source = _tables(POINTS, "| Task | Items not in the task: lead | Items in the task: lead | z | Place among the 610 |")
    rows = _tables(TEXT, "| Task | Lead on items that the task does not state | Lead on items that it states | z value | "
                         "Place among the 610 answers of the search of 25 December | Place of the marked answer |")
    assert [[cell.replace(" items)", ")") for cell in row[:5]] for row in rows] == source
    assert [row[0] for row in rows] == list(ATTEMPTS)
    # The places of the marked answers, from the same program's lines on the earlier ones.
    ranks = {(run, task): place for run, task, place in
             re.findall(r"^(exp\d+) ([0-9a-f]{8}) z .+, rank (\d+) of 610$", printed, re.M)}
    marked = {row[0]: re.findall(r"\((exp\d+)\)", row[1]) for row in
              _tables(TEXT, "| Task | Marked score | New score | New minus marked | Score of an answer that is not marked |")
              if row[0] != "02aa1805"}
    runs = {task[:8]: found for task, found in marked.items()} | {"02aa1805": ["exp036", "exp037"]}
    assert [row[5] for row in rows] == [
        ", ".join(ranks[run, row[0]] + (f" ({run})" if len(runs[row[0]]) > 1 else "") for run in runs[row[0]]) for row in rows]
    places = sorted(int(ranks[run, task]) for task, found in runs.items() for run in found)
    assert len(places) == 7 and places[:2] == [1, 2] and places[2] > 100
    assert f"**6dcae3f5 comes {rows[1][4]}th, " in FLAT and f"which has all 14, only {rows[1][5]}th." in FLAT
    before = " ".join((RECORDS / "answer_key_on_runner_20261225.md").read_text("utf-8").split())
    assert "f2986c1f and a74ead3b come first and second of 610 answers" in before
    assert "Five of the seven marked answers do not stand out in it." in FLAT


def test_section_8_has_the_published_figures_with_the_new_scores():
    """Every cell from the script, whose last column is the one that it gives when a new answer is marked."""
    document = _readout().build(REPO_ROOT, ["0353ee0c"])
    columns = ("as_published", "without_the_marked_tasks", "with_the_new_scores", "and_without_the_new_marked_ones")
    rows = _tables(TEXT, "| Figure | As published | Without the marked tasks | With the new scores | "
                         "The same without 0353ee0c |")
    assert [[row[0].rstrip("*"), *row[1:]] for row in rows] == [
        [entry["figure"], *(entry[name] for name in columns)] for entry in document["figures"]]
    # The committed file is the script's own, without the column that the record adds.
    committed = json.loads((FOLDER / "readings.json").read_text("utf-8"))
    assert committed == _readout().build(REPO_ROOT, []) and committed["new_answers_marked_too"] == []
    assert [{**entry, columns[3]: None} for entry in committed["figures"]] == [
        {**entry, columns[3]: None} for entry in document["figures"]]
    # A figure that holds the 0 of f2986c1f is told by its star.
    assert [row[0] for row in rows if row[0].endswith("*")] == [
        f"{entry['figure']}*" for entry in document["figures"] if entry["reading"] in "bc" and "all tasks" in entry["figure"]]
    assert _graded(RUN)[PILLS]["error"] and "these figures count f2986c1f as 0, a loss of our setup by our rule" in FLAT
    at = {row[0].rstrip("*"): row[3] for row in rows if not row[0].startswith("its ")}
    assert at["exp059: gpt-6-astra minus gpt-5.6-sol"] == "-1.84 (201 tasks)" and "by 1.84 points over the 201 tasks" in FLAT
    # A figure that holds the 0 names it in the same sentence (amendment 17), and the 0 is the whole move.
    zero = Decimal(str(_graded(RUNS["exp041"])[PILLS]["pct"])) / 220
    for name, sentence in (("exp042, average of all tasks, no score counted as 0",
                            "from {0} to {1} over all 220 tasks, comes from f2986c1f, which counts 0 there, a loss of our setup"),
                           ("the same over all tasks, no score counted as 0",
                            "The {1} over all 220 tasks counts f2986c1f as 0 for gpt-5.6-sol, a loss of our setup by our rule, "
                            "and this 0 makes the whole move from {0}.")):
        (row,) = [row for row in rows if row[0] == f"{name}*"]
        old, new = row[1].split()[0], row[3].split()[0]
        assert sentence.format(old, new) in FLAT and abs(abs(Decimal(new) - Decimal(old)) - zero) < Decimal("0.02")
    # What moves the gap over the tasks with two scores: not the new scores, but the task that leaves.
    module = _readout()
    _paths, grades = module.read_grades(REPO_ROOT, (RUN, *module.EARLIER))
    published, new = module.read_published(REPO_ROOT, grades), module._rows(grades, RUN)
    (pills,) = [task for task in new if task.startswith(PILLS)]
    kept = {**new, pills: published.sol.rows[pills]}
    one_out = {**{task: published.sol.rows[task] for task in new}, pills: new[pills]}
    gaps = [module.gap(published.astra, module.with_the_new(scores)(published.sol)) for scores in (kept, one_out, new)]
    assert gaps == ["-2.04 (202 tasks)", "-1.84 (201 tasks)", "-1.84 (201 tasks)"]
    assert "The three that count in it cancel out (-8.37, -16.05 and +25.08), and f2986c1f leaves the comparison" in FLAT
    (row,) = [row for row in rows if row[0].startswith("exp060")]
    old, new = row[1].split()[0], row[3].split()[0]
    assert (f"gpt-6.2-astra would be {new.lstrip('+')} points ahead of gpt-5.6-sol and not {old.lstrip('-')} behind, "
            "but the interval still includes 0.") in FLAT
    # No threshold: the December test keeps its no whatever the new figure is.
    lower = [row[3] for row in rows if row[0] == "its one-sided 95% lower bound"][1]
    lead = at["Amendment 8, December: gpt-6-astra minus gpt-5.6-sol"].split()[0]
    assert f"So we do not hold the {lead} and its lower bound of {lower} against those two lines." in FLAT
    assert "P2b stays NO-GO and H1 stays shown false, whatever comes out." in RULES and "(H1), stays shown false." in FLAT
    changes = " ".join((REPO_ROOT / "CHANGELOG.md").read_text("utf-8").split())
    for words in ("would be -1.84 points over the 201 tasks that both have a score for, not -2.04 over 202, and +2.68 in the "
                  "December test, not +1.32",
                  "gpt-6.2-astra minus gpt-5.6-sol would be +1.20, not -0.13"):
        assert words in changes
