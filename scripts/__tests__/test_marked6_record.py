"""marked6_readout_20261227.md, the record of the six marked tasks solved once more, held to the files beside it.

The search itself cannot be repeated here: its program and what it compares with hold the answer key. So its tables are
held to the output that was committed with them. The table of places, the bookings and the failed task are held to what
the run recorded, and the rules' numbers to docs/astra-preregistration-amendment-17.md. Model-free and offline.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from collections import Counter
from decimal import Decimal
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
