"""astra62_retry_search_20270101.md, the search of gpt-6.2-astra's three retried answers before they are judged, held to
the files beside it.

The search itself cannot be repeated here: its programs and what they compare with hold the answer key. So the record is
held to the output that was committed with it, the output to the rule in amendment 2, and the places, the bookings and
the stop signs to what the run recorded. Model-free and offline.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from decimal import Decimal
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
RECORD = RECORDS / "astra62_retry_search_20270101.md"
FOLDER = RECORD.with_suffix("")
TEXT = RECORD.read_text("utf-8")
FLAT = " ".join(TEXT.split())
RUN, PART = "exp064_a62_retry", "53103619562"
BEFORE = RECORDS / "astra62_rest175_search_20261229"
#: The files that nothing else here could check. Of the program's output: what stands below the line.
SHA256 = {
    "search_counts_exp064.md": "78e1485f2b1846ccd047622f919ee7a10b5826fe58f408b53a433ffa2a8bfa56",
    "software_exp064.md": "ca2fc7075f302ff90598eb94a19ff88cd70d1e8cb8419741b387617c31aaff54",
    f"stage_reports/{RUN}.report.md": "acc6615c44d3cbe2b26245142c3b502adfa74945626d44664d6a77ec50b43828",
    f"controls_records/{RUN}.run-{PART}-1.sol_batch_controls_condition_a.json": "ca133e13fb4b3456ed92e3751bf3abbb01f0a31b700e1f26b56acc9140aa464a",
    f"stop_signs/{RUN}.after-part-1.json": "2178afb5b06f2c8a13ab01124df62cf51c2928bfdf0b2eac7cf495fb27f2248a",
}


def _table(text: str, header: str) -> list[list[str]]:
    lines = text.splitlines()
    (start,) = [i for i, line in enumerate(lines) if line.startswith(header)]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


def _flat(path: Path) -> str:
    return " ".join(path.read_text("utf-8").split())


def _places(folder: Path) -> dict[str, dict[str, int]]:
    seen = {}
    for path in sorted((folder / "controls_records").glob("*.json")):
        for row in json.loads(path.read_text("utf-8"))["attempts"]:
            assert row["codex_items"]["commands_cut"] == 0
            seen[row["task_id"][:8]] = row["codex_items"]["paths_outside"] | row["codex_items"]["caches_by_kind"]
    return seen


CONTROLS = json.loads((FOLDER / f"controls_records/{RUN}.run-{PART}-1.sol_batch_controls_condition_a.json").read_text("utf-8"))
ATTEMPTS = {row["task_id"][:8]: row for row in CONTROLS["attempts"]}
SIGNS = json.loads((FOLDER / f"stop_signs/{RUN}.after-part-1.json").read_text("utf-8"))
COUNTS = {row[0]: row for row in _table((FOLDER / "search_counts_exp064.md").read_text("utf-8"),
                                        "| Task | Strings of the checklist |")}


def test_the_copied_files_are_as_they_were_committed():
    for name, digest in SHA256.items():
        text = (FOLDER / name).read_text("utf-8")
        printed = text.split("\n---\n\n", 1)[1] if name.startswith("search_counts") else text
        assert hashlib.sha256(printed.encode("utf-8")).hexdigest() == digest, name


def test_the_run_is_the_registered_one():
    header = CONTROLS["header"]
    assert (header["experiment_id"], header["github"]["run_id"]) == (RUN, PART)
    assert f"[{PART}](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/{PART})" in TEXT
    registered = (REPO_ROOT / f"batch-runner/experiments/{RUN}.yaml").read_text("utf-8")
    full = {row["task_id"] for row in CONTROLS["attempts"]}
    assert full == set(re.findall(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", registered)) and len(full) == 3
    amendment = (REPO_ROOT / "docs/astra62-preregistration-amendment-3.md").read_text("utf-8")
    assert full == set(re.findall(r"^- `([0-9a-f-]{36})`, lost in exp06[012],", amendment, re.M))
    assert {(row["task_attempt"], row["success"]) for row in ATTEMPTS.values()} == {(1, True)}
    assert "**All three tasks have an answer now, and none of the answers is marked.**" in FLAT and "Every task was tried once" in FLAT
    lock = header["answer_key_lock"]
    assert lock["status"] == "passed" and lock["reach"]["network"] == "closed"
    assert lock["read_attempts"] == {"readable": 0, "tried": lock["locked"]["places"]}
    assert f"{lock['locked']['places']} places closed." in FLAT
    # One copy of the table with all checklists, as in every part of exp061 and exp062.
    assert lock["locked"]["by_place"]["hugging_face"] == 1 and "a copy of the table with all checklists lay" in FLAT
    booked = sum(Decimal(row["booked_usd"]) for row in ATTEMPTS.values())
    assert booked == Decimal(CONTROLS["summary"]["solve_spend_usd"])
    assert f"USD {booked:.2f}, or {booked / 3:.2f} for each task." in FLAT
    for row in ATTEMPTS.values():
        assert "model_reroutes" not in row
        assert row["request_sizes"]["sub_agent_threads"] == row["request_sizes"]["sub_agent_items"] == 0
    report = (FOLDER / f"stage_reports/{RUN}.report.md").read_text("utf-8")
    files = sum(int(count) for count in re.findall(r"^- `[0-9a-f]{8}…` \(.+\): (\d+) file\(s\)$", report, re.M))
    assert f"| Answers | {files} files on Hugging Face, [{RUN}]" in TEXT


def test_the_packages_and_what_is_newer():
    listed = {}
    for name, path in (("now", FOLDER / "software_exp064.md"), ("before", BEFORE / "software_exp062.md")):
        text = path.read_text("utf-8")
        assert "version 20261129.29.1" in " ".join(text.split())
        python = text.split("## Python packages")[1].split("## System packages")[0]
        # Of a package with two versions, the last part's.
        listed[name] = {name: versions.split(", then ")[-1].split(" (from")[0]
                        for name, versions in re.findall(r"^- (\S+) (.+)$", python, re.M)}
    now, before = listed["now"], listed["before"]
    assert set(now) == set(before) and len(now) == 263 and "The same 263 Python packages" in FLAT
    newer = [name for name in now if now[name] != before[name]]
    number = lambda version: [int(part) for part in re.findall(r"\d+", version)]
    assert len(newer) == 10 and all(number(now[name]) > number(before[name]) for name in newer)
    assert "image ubuntu-24.04, version 20261129.29.1, the same as for exp061 and exp062." in FLAT
    assert "but ten of them in a newer version than in the last part of exp062" in FLAT


def test_the_stop_signs():
    assert (SIGNS["run"], SIGNS["parts"], SIGNS["tasks_started"], SIGNS["attempts"]) == (RUN, [PART], 3, 3)
    assert SIGNS["met"] == SIGNS["cannot_be_read"] == SIGNS["lost_tasks"] == [] and "**No stop sign of our rules was met.**" in FLAT
    read = {row["sign"]: row for row in SIGNS["signs"]}
    assert {name for name, row in read.items() if row["reading"] == "no line"} == {"Cost", "Tokens per task", "Time"}
    assert {row["reading"] for row in read.values()} == {"no line", "not met"}
    (little,) = [row for name, row in read.items() if "5,000" in json.dumps(row) or "5000" in json.dumps(row)]
    assert little["reading"] == "not met" and "Fewer than 5,000 would have stopped us." in FLAT
    written = sorted(row["output_tokens"] for row in ATTEMPTS.values())
    assert f"Each answer was made with {written[0]:,} to {written[-1]:,} output tokens" in FLAT and written[0] > 5000
    assert (read["Cost"]["value"], read["Tokens per task"]["value"].split("output ")[1], read["Time"]["value"]) == (
        "3.29 (9.87 for 3 tasks)", "56,022", "13.99 minutes")
    assert "They were USD 3.29, 56,022 output tokens and 14 minutes for each task." in FLAT


def test_no_answer_is_marked_and_the_rule_says_the_same():
    """Every row of the program's output, worked out again from its own numbers by the rule of amendment 2."""
    rules = _flat(REPO_ROOT / "docs/astra62-preregistration-amendment-2.md")
    assert "It holds more strings of the checklist than 10 plus twice the highest number in any of those answers" in rules
    assert "at least 5 of the quoted ones, plus twice the highest such number in any of those answers" in rules
    assert set(COUNTS) == set(ATTEMPTS)
    shown = {row[0][:8]: [int(cell) for cell in row[1:4]] for row in _table(TEXT, "| Task | Strings | From items |")}
    assert set(shown) == set(COUNTS)
    for task, row in COUNTS.items():
        held, items, highest, line = int(row[1].split(" of ")[0]), int(row[2]), int(row[3]), int(row[4])
        assert line == 10 + 2 * highest and held <= line and row[12] == "not marked", task
        assert shown[task] == [held, items, line], task
    assert "None goes over the limits in our rules." in FLAT
    # The rule on figures: no line for two tasks, and one that is higher than the number of quoted figures.
    assert [COUNTS[task][5:8] for task in ("68d8d901", "94925f49")] == [["-"] * 3] * 2
    assert "In two tasks our judge had quoted fewer than five such figures." in FLAT
    (held, quoted), (other, others) = ([int(n) for n in cell.split(" of ")] for cell in COUNTS["be830ca0"][5:7])
    needed = int(COUNTS["be830ca0"][7])
    assert needed > quoted
    assert f"In be830ca0 it had quoted {quoted}, and an answer would need {needed}, because an earlier one holds {(needed - 5) // 2}." in FLAT
    assert f"The new answer holds {held} of the {quoted} too, and {other} of the {others} that our judge had not quoted." in FLAT
    assert f"all {held + other} out again" in FLAT
    # Wording of the official answers, and sentences of earlier answers.
    official = {task: [int(cell.split(" of ")[0]) for cell in row[8:10]] for task, row in COUNTS.items()}
    assert official == {"68d8d901": [0, 0], "94925f49": [0, 0], "be830ca0": [4, 26]}
    assert "The school reports and the beef plan hold none. The slides hold 4 that our judge had quoted," in FLAT
    assert "They hold 26 others." in FLAT
    back = {task: sum(int(cell.split(" of ")[0]) for cell in row[10:12]) for task, row in COUNTS.items()}
    assert back == {"68d8d901": 0, "94925f49": 4, "be830ca0": 2}
    assert "There are six: - Four in the school reports." in FLAT and "- Two in the slides." in FLAT
    small = re.search(r"Claude Code listed (\d+) small things .+? has (\d+) of them, (\d+) in part, and (\d+) not at all", FLAT)
    assert int(small[1]) == sum(int(small[n]) for n in (2, 3, 4))


def test_the_places_are_what_the_run_counted():
    sys.path.insert(0, str(REPO_ROOT / "batch-runner"))
    try:
        import solver_command_record as counter
    finally:
        sys.path.pop(0)
    rows = {re.search(r"\(`(\w+)`\)$", row[0])[1]: [int(cell) for cell in row[1:]]
            for row in _table(TEXT, "| Kind | Tasks with at least one | Places in all |")}
    before = re.findall(r"\(`(\w+)`\) \| [\d,]+ \| [\d,]+ \|$", BEFORE.with_suffix(".md").read_text("utf-8"), re.M)
    assert set(rows) == set(before) and len(rows) == 17
    seen = _places(FOLDER)
    for kind, found in rows.items():
        assert found == [sum(kind in row for row in seen.values()), sum(row.get(kind, 0) for row in seen.values())], kind
    lines = (FOLDER / "places_exp064.md").read_text("utf-8")
    (header,) = [line for line in lines.splitlines() if line.startswith("| Task |")]
    kinds = [re.findall(r"`(\w+)`", cell)[-1] for cell in header.strip("|").split("|")[1:]]
    table = {row[0]: [int(cell) for cell in row[1:]] for row in _table(lines, "| Task |")}
    assert set(kinds) == set(rows) and list(table) == [*ATTEMPTS, "Tasks above 0", "All"]
    assert all(table[task] == [seen[task].get(kind, 0) for kind in kinds] for task in seen)
    assert list(zip(table["Tasks above 0"], table["All"])) == [tuple(rows[kind]) for kind in kinds]
    # The folder with our copy of the table: on this task now, on nine others before, and not in this task's lost attempt.
    assert [task for task, row in seen.items() if counter.HUGGING_FACE_COPY in row] == ["94925f49"]
    assert "**On one of the three tasks, reports on five schools (94925f49), the model's commands named the folder" in FLAT
    earlier = _places(BEFORE)
    assert counter.FOLDER_ITSELF in earlier["94925f49"] and counter.HUGGING_FACE_COPY not in earlier["94925f49"]
    named = {task for task, row in (*earlier.items(), *seen.items()) if counter.HUGGING_FACE_COPY in row}
    assert len(named) == 10 and "With the nine tasks of exp061 and exp062" in FLAT and len(set(earlier) | set(seen)) == 176 and len(earlier) == 175
    assert "that makes 10 tasks out of the 176 that the model has worked on with the key closed: those 175, and be830ca0." in FLAT


def test_the_readers_of_the_220_find_the_run():
    """scripts/stop_signs.py and scripts/a62_full220_readout.py look for the parts' records by name."""
    sys.path.insert(0, str(REPO_ROOT / "scripts"))
    try:
        import compare_runs
    finally:
        sys.path.pop(0)
    found = [path.name.split(".run-")[1].split("-")[0] for path in compare_runs.part_records(RUN, REPO_ROOT)]
    assert found == [PART]


def test_every_file_of_the_folder_is_named_and_every_link_leads_somewhere():
    listed = {re.match(r"`([^`]+)`", row[0])[1].rstrip("/") for row in _table(TEXT, "| File in `astra62_retry_search_20270101/` |")}
    assert listed == {path.name for path in FOLDER.iterdir()}
    for path in (RECORD, *FOLDER.glob("*.md")):
        for target in re.findall(r"\]\((?!https?://)([^)#]+)", path.read_text("utf-8")):
            assert (path.parent / target).exists(), (path.name, target)
