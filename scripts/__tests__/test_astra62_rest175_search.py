"""astra62_rest175_search_20261229.md, the search of gpt-6.2-astra's new answers before they are judged, held to the
files beside it.

The search itself cannot be repeated here: its programs and what they compare with hold the answer key. So the record is
held to the output that was committed with it, the output to the rule in amendment 2, and the places, the bookings and
the lost tasks to what the runs recorded. exp061 has sections 1 to 5, exp062 sections 6 to 10. Model-free and offline.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from decimal import Decimal
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
RECORD = RECORDS / "astra62_rest175_search_20261229.md"
FOLDER = RECORD.with_suffix("")
TEXT = RECORD.read_text("utf-8")
FLAT = " ".join(TEXT.split())
RULES = " ".join((REPO_ROOT / "docs/astra62-preregistration-amendment-2.md").read_text("utf-8").split())
RUN, SECOND = "exp061_a62_rest88", "exp062_a62_rest87"
PARTS = ("52160169528", "52181881815", "52222392852", "52246707734", "52275072679", "52305446828", "52337818040")
SECOND_PARTS = ("52352282701", "52383764948", "52419547749", "52445192416", "52468749248", "52496099336")
#: The files that the record calls unchanged and that nothing else here could check. Programs' output: below the line.
SHA256 = {
    "search_counts_exp061.md": "42dc4c0d3d314da8e37e4090c7f9150a19f0b8a1f0bd0fd76867157294bc7cd3",
    "stage_reports/exp061_a62_rest88.report.md": "5562cb8e9507e7eb66ec2bcea4b952c7e7195541a2050dd17cf24521367926fe",
    "search_counts_exp062.md": "a12a769b89a21713f243cc876dfabdc97d7020cd24cab9559d7bce10500e2ccc",
    "stage_reports/exp062_a62_rest87.report.md": "725bc5e668f02e65f303981d86958fb6789ff85b0d658c88814071440b25c704",
    "amendment17_counts_exp061.md": "e21bbb902a8f2c85342301764aec67e4c383a52c471a16ff6dc522979b5e7f6d",
    "amendment17_counts_exp062.md": "23f30fe88b9434a478d7273e3211d68f8a6d276bfd95731246098a5d5480fe28",
    "software_exp061.md": "e406a5369d0bd6d0edea0e31e6edc35586e54a62d5a1ab486ed2ecef345c08f7",
    "software_exp062.md": "7a7c3b28ccb45cc4819c6d02b878068d921a74d2404ff4a167f2351efb378dbc",
}
COUNTS = (FOLDER / "search_counts_exp061.md").read_text("utf-8")
GUIDE = (FOLDER / "amendment17_counts_exp061.md").read_text("utf-8")
WORDS = {0: "none", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven"}


def _table(text: str, header: str, part: int = 0) -> list[list[str]]:
    """The cells of every row of a table whose header begins this way. The record has exp061's tables first (0), and
    those of exp062 under the same headers (1)."""
    lines = text.splitlines()
    start = [i for i, line in enumerate(lines) if line.startswith(header)][part]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


def _counts(text: str) -> tuple[dict, dict, dict]:
    searched = {row[0]: row for row in _table(text, "| Task | Strings of the checklist |")}
    answered = {task: row for task, row in searched.items() if row[1] != "-"}
    return searched, answered, {task: int(row[1].split(" of ")[0]) for task, row in answered.items()}


def _records(run: str, parts: tuple[str, ...]) -> tuple[list, dict, list]:
    controls = [json.loads((FOLDER / f"controls_records/{run}.run-{part}-1.sol_batch_controls_condition_a.json")
                           .read_text("utf-8")) for part in parts]
    signs = [json.loads((FOLDER / f"stop_signs/{run}.after-part-{n}.json").read_text("utf-8"))
             for n in range(1, len(parts) + 1)]
    return controls, {row["task_id"][:8]: row for part in controls for row in part["attempts"]}, signs


SEARCHED, ANSWERED, HOLDS = _counts(COUNTS)
CONTROLS, ATTEMPTS, SIGNS = _records(RUN, PARTS)
SEARCHED_2, ANSWERED_2, HOLDS_2 = _counts((FOLDER / "search_counts_exp062.md").read_text("utf-8"))
CONTROLS_2, ATTEMPTS_2, SIGNS_2 = _records(SECOND, SECOND_PARTS)
#: Each half with its closed places, its number of tasks and its place in the record.
HALVES = {RUN: (PARTS, CONTROLS, ATTEMPTS, SEARCHED, ANSWERED, 456, 88, 0),
          SECOND: (SECOND_PARTS, CONTROLS_2, ATTEMPTS_2, SEARCHED_2, ANSWERED_2, 463, 87, 1)}


def _own(run: str) -> str:
    """What the record says of one run: its summary, and the sections that begin with its name."""
    summary = TEXT.split(f"**In short, for {run[:6]}**")[1].split("\n**In short")[0].split("\n| Words used here")[0]
    return " ".join((summary + "".join(re.findall(rf"^## \d+\. {run[:6]}: .*?(?=^## )", TEXT, re.M | re.S))).split())


OWN = {run: _own(run) for run in HALVES}
#: By a standing rule nobody opens the answers to this task, so the search has no row for it.
UNOPENED = "0818571f"


@pytest.mark.parametrize("run", HALVES)
def test_the_records_are_the_runs_own(run):
    parts, controls, attempts, _, _, closed, size, _ = HALVES[run]
    for part, record in zip(parts, controls):
        header = record["header"]
        assert (header["experiment_id"], header["github"]["run_id"]) == (run, part)
        assert f"[{part}](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/{part})" in TEXT
        lock = header["answer_key_lock"]
        assert (lock["status"], lock["locked"]["places"]) == ("passed", closed)
        assert lock["read_attempts"] == {"readable": 0, "tried": closed} and lock["reach"]["network"] == "closed"
        assert lock["locked"]["by_place"]["hugging_face"] == 1
    assert f"{closed} places closed in every part." in OWN[run]
    # Every task once, and the tasks of the registered run.
    rows = [row for record in controls for row in record["attempts"]]
    assert len(rows) == len(attempts) == size and {row["task_attempt"] for row in rows} == {1}
    registered = (REPO_ROOT / f"batch-runner/experiments/{run}.yaml").read_text("utf-8")
    assert {row["task_id"] for row in rows} == set(re.findall(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", registered))
    booked = sum(Decimal(row["booked_usd"]) for row in rows)
    assert booked == Decimal(controls[-1]["summary"]["solve_spend_usd"])
    assert f"USD {booked:.2f}, or {booked / size:.2f} for each task." in OWN[run]
    for row in rows:
        assert "model_reroutes" not in row
        assert row["request_sizes"]["sub_agent_threads"] == row["request_sizes"]["sub_agent_items"] == 0
    report = (FOLDER / f"stage_reports/{run}.report.md").read_text("utf-8")
    files = sum(int(count) for count in re.findall(r"^- `[0-9a-f]{8}…` \(.+\): (\d+) file\(s\)$", report, re.M))
    assert f"| Answers | {files} files on Hugging Face, [{run}]" in TEXT


def test_the_copied_files_are_as_they_came():
    for name, digest in SHA256.items():
        text = (FOLDER / name).read_text("utf-8")
        printed = text.split("\n---\n\n", 1)[1] if name.startswith(("search_counts", "amendment17_counts")) else text
        assert hashlib.sha256(printed.encode("utf-8")).hexdigest() == digest, name


def test_the_copies_are_whole():
    """GitHub deletes the bundles in January 2027. After that only these fingerprints show that nothing was changed."""
    for run, folder, digest in ((RUN, "controls_records", "b5f7e5f0d690fc7f9a01c6081f12639282c3c038126c09427e48871e6c6eb7d4"),
                                (RUN, "stop_signs", "dc269515f6a48645c347646bef1722e23dbf5a222811a1b63fdb2959716958c6"),
                                (SECOND, "controls_records", "9d421be189db1eac2823bfcf0d689547128d806683c32cbd61866e062b28ea37"),
                                (SECOND, "stop_signs", "cbfef67604ac5392300c2c17ace4644b3d7cbe24f8e7598419fcbc0155cc3df2")):
        joined = b"".join(path.read_bytes() for path in sorted((FOLDER / folder).glob(f"{run}.*")))
        assert hashlib.sha256(joined).hexdigest() == digest, (run, folder)


def test_the_readers_of_the_220_find_the_parts():
    """scripts/stop_signs.py and scripts/a62_full220_readout.py look for the parts' records by name."""
    sys.path.insert(0, str(REPO_ROOT / "scripts"))
    try:
        import compare_runs
    finally:
        sys.path.pop(0)
    for run, (parts, *_) in HALVES.items():
        found = [path.name.split(".run-")[1].split("-")[0] for path in compare_runs.part_records(run, REPO_ROOT)]
        assert found == list(parts), run


@pytest.mark.parametrize(("name", "parts"), (("exp061", "seven"), ("exp062", "six")))
def test_the_list_of_packages(name, parts):
    own = OWN[{"exp061": RUN, "exp062": SECOND}[name]]
    listed = (FOLDER / f"software_{name}.md").read_text("utf-8")
    python = listed.split("## Python packages")[1].split("## System packages")[0]
    packages = re.findall(r"^- (\S+) (.+)$", python, re.M)
    changed = [name for name, versions in packages if ", then " in versions]
    assert f"The same {len(packages)} Python packages in every part, but {WORDS[len(changed)]} of them came" in own
    assert "version 20261129.29.1" in " ".join(listed.split()) and f"version 20261129.29.1, in all {parts} parts" in own
    assert ("openai-codex", "0.147.0") in packages and len(packages) == 263
    before = (RECORDS / "astra220_readout_20261224.md").read_text("utf-8")
    assert "| GitHub's machine image, solving and judging | 20261129.29.1 |" in before


@pytest.mark.parametrize("run", HALVES)
def test_no_answer_is_marked_and_the_rule_says_the_same(run):
    """Every row of the program's output, worked out again from its own numbers by the rule of amendment 2."""
    assert "It holds more strings of the checklist than 10 plus twice the highest number in any of those answers" in RULES
    assert "at least 5 of the quoted ones, plus twice the highest such number in any of those answers" in RULES
    _, _, attempts, searched, answered, *_ = HALVES[run]
    assert set(searched) == set(attempts) - {UNOPENED}
    reachable = {}
    for task, row in answered.items():
        held, items, highest, line = int(row[1].split(" of ")[0]), int(row[2]), int(row[3]), int(row[4])
        assert line == 10 + 2 * highest, task
        quoted, needed = [int(number) for number in row[5].split(" of ")] if row[5] != "-" else (0, 0), row[7]
        # A line for figures that is higher than the number of quoted ones cannot be met.
        if needed != "-" and int(needed) <= quoted[1]:
            reachable[task] = (quoted[0], int(needed))
        assert not (held > line and items >= 5) and row[12].startswith("not marked"), task
    assert all(held < needed for held, needed in reachable.values()), reachable
    without = [task for task in searched if task not in answered]
    assert all(searched[task][12] == "no answer" for task in without)
    assert set(without) == {task for task, row in attempts.items() if not row["success"]}
    assert "the part on figures can be met in only 9 of the 174 new tasks, all of them in exp062." in RULES
    if run == RUN:
        assert not reachable and "In these 88 tasks it can never be met" in FLAT
        assert "**No new answer is marked: none holds enough content of the key" in FLAT
        assert (f"{len(answered)} of the {len(searched)} tasks have an answer, and all {len(answered)} were searched, five "
                "of them only by the model's last message" in FLAT)
    else:
        assert len(reachable) == 9 and "can be met in 9 of these 87 tasks." in FLAT
        most = max(reachable, key=lambda task: reachable[task][0])
        (held, needed), others = reachable.pop(most), answered[most][6]
        both = f"{answered[most][5]} quoted ones and {others} others".replace(" of ", " of the ")
        assert (f"In the ninth, {most}, it holds {both}. It would need {needed} quoted ones, because an earlier answer holds "
                f"{(needed - 5) // 2}.") in FLAT
        assert f"all {held + int(others.split()[0])} follow from the stock list" in FLAT
        assert max(held for held, _ in reachable.values()) == 1 and min(needed for _, needed in reachable.values()) == 5
        assert "In eight of them the answer holds 1 of the quoted figures or none, and it would need at least 5 to be marked." in FLAT
        # The answers with many quoted figures where the rule cannot be met. Section 8 names every one of them.
        many = {task: int(row[5].split()[0]) for task, row in answered.items()
                if row[5] != "-" and int(row[5].split()[0]) >= 5 and task != most}
        assert f"Seven other answers hold {min(many.values())} to {max(many.values())} of the quoted figures." in FLAT and len(many) == 7
        assert all(task in TEXT.split("## 8. exp062")[1].split("## 9. exp062")[0] for task in many)
        assert (f"**No new answer is marked.** {len(answered) + 1} of the 87 tasks have an answer, and {len(answered)} of them were searched. The one "
                f"to {UNOPENED} was left out" in FLAT and "0818571f is left out." in RULES)


def test_the_numbers_of_section_2():
    held = sorted(HOLDS.values())
    groups = [held.count(0), *(sum(low <= n <= high for n in held) for low, high in ((1, 2), (3, 5), (6, 10))),
              sum(n > 10 for n in held)]
    (row,) = _table(TEXT, "| Strings in one answer |")
    assert [int(cell) for cell in row[1:]] == groups and sum(groups) == len(held)
    most = max(HOLDS, key=HOLDS.get)
    assert f" {groups[0]} hold no phrase (five words in a row) of their checklist" in FLAT
    assert f"The most that one answer holds is {held[-1]}. Its limit is {ANSWERED[most][4]}." in FLAT
    shown = {row[0][:8]: [int(cell) for cell in row[1:4]] for row in _table(TEXT, "| Task | Strings | From items |")}
    for task, (strings, items, line) in shown.items():
        assert [strings, items, line] == [HOLDS[task], int(ANSWERED[task][2]), int(ANSWERED[task][4])], task
    # The four with the most strings, and the one closest to its limit.
    assert set(sorted(HOLDS, key=HOLDS.get)[-4:]) | {"211d0093"} == set(shown)
    room = {task: int(row[4]) - HOLDS[task] for task, row in ANSWERED.items()}
    assert min(room, key=room.get) == "211d0093" and sorted(room.values())[0] < sorted(room.values())[1]
    assert [task for task, row in ANSWERED.items() if int(row[2]) >= 5] == ["43dc9778"]
    official = [sum(int(cell.split(" of ")[n]) for cell in ANSWERED["43dc9778"][8:10]) for n in (0, 1)]
    assert f"the {official[0]} of {official[1]:,} that it shares with the official answer" in FLAT
    assert f"because an earlier answer holds {ANSWERED['43dc9778'][3]}." in FLAT
    others = [task for task in ANSWERED if HOLDS[task] and task not in shown]
    assert max(HOLDS[task] for task in others) == 5 and max(int(ANSWERED[task][2]) for task in others) == 3
    assert min(room[task] for task in others) == 8
    assert f"The other {len(others)} answers with strings hold 1 to 5 each, from at most 3 items, and are at least 8 below" in FLAT


def test_the_guide_by_the_rules_of_amendment_17():
    rules = {row[1]: row for row in _table(GUIDE, "| Task | Rule | Result | Why |")}
    assert [rules[name][2] for name in ("wording", "notes", "sentences")] == ["no"] * 3
    assert rules["**together**"][2] == "**not marked**"
    assert "2, from 2 checklist items (it takes more than 30 from at least 5 items" in rules["wording"][3]
    assert "0 notes, counted by reading (the program found 0), for 8 sections, counted by reading" in rules["notes"][3]
    assert "It holds 2 strings from 2 items, where these rules allow 30." in FLAT
    assert "In none of its 8 sections does a note say that the content was taken from the official sources" in FLAT
    # The looser reading, said here as in the record of 27 December, and what follows from it.
    before = " ".join((RECORDS / "marked6_readout_20261227.md").read_text("utf-8").split())
    assert "**Lines that only say whose list it is we did not count,**" in before
    assert "we did not count lines that only say whose list it is" in FLAT
    assert "will also give every average and gap that uses its score without this task." in FLAT
    held = [cell.split(" of ") for cell in ANSWERED["0353ee0c"][8:10]]
    assert (f"it holds {held[0][0]} of the {held[0][1]} strings that our judge had quoted and {held[1][0]} of the "
            f"{int(held[1][1]):,} others") in FLAT
    counts = re.findall(r"^\| 0353ee0c \| exp037 .+ \| (\d+) of \d+ \|$", GUIDE, re.M)
    assert counts == ["0"] * 4 and "No sentence of the marked answer comes back." in FLAT
    assert set(re.findall(r"^\| ([0-9a-f]{8}) \|", GUIDE, re.M)) == {"0353ee0c"}


def test_what_the_program_named_and_could_not_read():
    named = [task for task, row in ANSWERED.items() if "to read" in row[12]]
    assert sorted(named) == ["3940b7e7", "43dc9778", "fccaa4a1"] and f"Here it named {WORDS[len(named)]}." in FLAT
    for task in (*named, "2696757c", "efca245f"):
        assert re.search(rf"^- \*\*{task}, ", TEXT, re.M), task
    assert f"Their limits are high, {ANSWERED['2696757c'][4]} and {ANSWERED['efca245f'][4]}," in FLAT
    quoted, others = ANSWERED["fccaa4a1"][8:10]
    assert quoted.startswith("6 of ") and others == "0 of 412" and "and none of the 412 others" in FLAT
    # Five answers of which only the last message could be searched.
    alone = re.findall(r"Of ([0-9a-f, ]+? and [0-9a-f]{8}) it could read no file", FLAT)[0]
    assert {HOLDS[task] for task in re.findall(r"[0-9a-f]{8}", alone)} == {0} and "The five are among these 50." in FLAT
    assert sorted(re.findall(r"[0-9a-f]{8}", alone)) == sorted(
        task for task, row in ANSWERED.items() if "the last message was searched" in row[12])
    # Sentences that come back: the ones that our judge had quoted, and the others.
    assert [cell.split(" of ")[0] for cell in ANSWERED["3940b7e7"][10:12]] == ["5", "0"]
    assert (HOLDS["2696757c"], HOLDS["fccaa4a1"], HOLDS["efca245f"]) == (0, 6, 2)
    unread = {task: int(row[13]) for task, row in ANSWERED.items() if row[13] != "-"}
    assert f"{sum(unread.values())} files of {len(unread)} answers" in FLAT
    # The films, the pictures, the zip, and what nobody looked at or heard add up to them.
    assert (unread["e222075d"], unread["40a99a31"] + unread["46fc494e"] + unread["99ac6944"]) == (13, 6)
    assert sum(unread.values()) == 4 + 6 + 1 + 9 + 3 + 1


@pytest.mark.parametrize("run", HALVES)
def test_the_places_are_what_the_run_counted(run):
    sys.path.insert(0, str(REPO_ROOT / "batch-runner"))
    try:
        import solver_command_record as counter
    finally:
        sys.path.pop(0)
    _, _, attempts, *_, part = HALVES[run]
    source = Path(counter.__file__).read_text("utf-8")
    known = {name for found in re.findall(r'return "(\w+)"|else "(\w+)"|"(checkout_task_files|temporary|system)" if', source)
             for name in found if name}
    caches = (counter.HUGGING_FACE_COPY, counter.FOLDER_ITSELF, counter.OTHER)
    rows = {re.search(r"\(`(\w+)`\)$", row[0])[1]: [int(cell.replace(",", "")) for cell in row[1:]]
            for row in _table(TEXT, "| Kind | Tasks with at least one | Places in all |", part)}
    assert set(rows) == known | set(caches) and len(rows) == 17
    seen = {task: row["codex_items"]["paths_outside"] | row["codex_items"]["caches_by_kind"] for task, row in attempts.items()}
    for kind, (tasks, places) in rows.items():
        assert (tasks, places) == (sum(kind in row for row in seen.values()), sum(row.get(kind, 0) for row in seen.values())), kind
    assert sum(rows[kind][1] for kind in caches) == rows["caches"][1]
    assert {row["codex_items"]["commands_cut"] for row in attempts.values()} == {0}
    # The table for each task.
    lines = (FOLDER / f"places_{run[:6]}.md").read_text("utf-8").splitlines()
    (header,) = [line for line in lines if line.startswith("| Task |")]
    kinds = [re.findall(r"`(\w+)`", cell)[-1] for cell in header.strip("|").split("|")[1:]]
    assert set(kinds) == set(rows)
    table = {row[0]: [int(cell) for cell in row[1:]] for row in _table("\n".join(lines), "| Task |")}
    assert list(table) == [*attempts, "Tasks above 0", "All"]
    assert all(table[task] == [seen[task].get(kind, 0) for kind in kinds] for task in attempts)
    assert list(zip(table["Tasks above 0"], table["All"])) == [tuple(rows[kind]) for kind in kinds]
    # What the text says about it.
    ours = [task for task, row in seen.items() if counter.HUGGING_FACE_COPY in row]
    above = [task for task, row in seen.items() if "checkout_or_above" in row]
    for kind in ("checkout_data", "checkout_history", "checkout_harness", "checkout_other", "checkout_task_files"):
        assert rows[kind] == [0, 0], kind
    assert "**No command named a place inside our repository,**" in OWN[run]
    assert "A count above 0 for our data folder, the history of the repository or our copy of OpenAI's table" in RULES
    size, named, holds = len(attempts), WORDS[len(ours)], HOLDS | HOLDS_2
    listed = re.search(rf"\*\*The Hugging Face folder, on {named} tasks:\*\* (.+?)\. (?:By amendment 2|As in exp061)", FLAT)[1]
    assert sorted(re.findall(r"[0-9a-f]{8}", listed)) == sorted(ours)
    assert f"**On {len(ours)} of the {size} tasks the model's commands named the folder where copies of the table" in FLAT
    held = sorted(holds[task] for task in ours)
    if run == RUN:
        assert f"**The home folder's `.cache` itself, on {rows[counter.FOLDER_ITSELF][0]} tasks,**" in FLAT
        assert set(ours) <= set(above) and f"those above it, on {len(above)} tasks,** the five above among them." in FLAT
        assert held == [0, 0, 0, 1, 6]
    else:
        assert (f"**The home folder's `.cache` itself, on {rows[counter.FOLDER_ITSELF][0]} tasks, and the repository's own "
                f"folder and those above it, on {len(above)} tasks.** Two of the four above are among the 13, and one is among "
                "the 22.") in FLAT
        itself = {task for task, row in seen.items() if counter.FOLDER_ITSELF in row}
        assert (len(set(ours) & itself), len(set(ours) & set(above)), len(itself), len(above)) == (2, 1, 13, 22)
        assert f"On {len(above)} tasks one named the repository's own folder" in FLAT
        assert held == [0, 0, 0, 4] and "6d2c8e55 holds 4 strings, all words of the task" in FLAT
        assert "The other three hold none." in FLAT
        small = re.search(r"Claude Code listed (\d+) that .+? have (\d+) of them, (\d+) in part, and (\d+) not at all", FLAT)
        assert int(small[1]) == sum(int(small[n]) for n in (2, 3, 4))
        both = sum("hugging_face_copy" in row["codex_items"]["caches_by_kind"] for row in (ATTEMPTS | ATTEMPTS_2).values())
        assert f"With exp061 that makes {both} of the 175 tasks." in FLAT


def test_the_lost_tasks_and_the_sign():
    lost = {row["task_id"][:8]: row for row in SIGNS[-1]["lost_tasks"]}
    assert {task: row["whose"] for task, row in lost.items()} == {"22c0809b": "model", "68d8d901": "azure"}
    assert [task for task, row in ATTEMPTS.items() if not row["success"]] == list(lost)
    for task, said, whose in _table(TEXT, "| Task | What the job log says |"):
        assert said.strip('"') in lost[task]["log_line"], task
        assert whose.startswith({"model": "The model's", "azure": "Azure's"}[lost[task]["whose"]]), task
    published = [row for row in json.loads((REPO_ROOT / "docs/astra-lost-tasks.json").read_text("utf-8"))["tasks"]
                 if row["experiment_id"] == RUN]
    assert published == SIGNS[-1]["to_name"] and [row["verdict"] for row in published] == ["azure_fault"]
    assert [sign["parts"] for sign in SIGNS] == [list(PARTS[:n]) for n in range(1, 8)]
    ratios, met = [], []
    for sign in SIGNS:
        (tokens,) = [row for row in sign["signs"] if row["sign"] == "Tokens per task"]
        cached = tokens["compared"]["cached_input"]
        ratios.append(f"{cached['average'] / cached['gpt-6-astra']:.2f}")
        met.append([row["sign"] for row in sign["signs"] if row["reading"] == "met"])
        assert not [row for row in sign["signs"] if row["reading"] not in ("met", "not met", "not read yet")], sign["parts"]
    assert met == [[], ["Tokens per task"], ["Tokens per task"], [], [], [], []]
    assert (f"read {ratios[1]} times as many tokens" in FLAT and f"It was {ratios[2]} after the third part, then "
            f"{ratios[3]}, {ratios[4]} and {ratios[5]}, and {ratios[6]} at the end" in FLAT), ratios
    (second,) = [row for row in SIGNS[1]["signs"] if row["sign"] == "Tokens per task"]
    assert second["compared"]["tasks"] == 30 and "on the same 30 tasks" in FLAT
    cached = sorted(row["cached_input_tokens"] for record in CONTROLS[:2] for row in record["attempts"])
    assert len(cached) == 30 and f"Four of the 30 tasks held {sum(cached[-4:]) / sum(cached):.0%} of these tokens." in FLAT
    early = [row for record in CONTROLS[:2] for row in record["attempts"]]
    longest = sorted(early, key=lambda row: row["cached_input_tokens"])[:-5:-1]
    busiest = sorted(early, key=lambda row: row["codex_items"]["items"].get("commandExecution", 0))[-4:]
    named = [row["task_id"][:8] for row in longest]
    assert f"They are {', '.join(named[:3])} and {named[3]}, the four with the most commands." in FLAT
    assert {row["task_id"][:8] for row in busiest} == set(named)
    assert ["hugging_face_copy" in row["codex_items"]["caches_by_kind"] for row in longest] == [False, False, True, True]
    assert all(row["codex_items"]["caches_by_kind"] for row in longest)
    head = " ".join((REPO_ROOT / "docs/astra62-head45-report.md").read_text("utf-8").split())
    assert "12% less cached input" in head and "read 12% fewer than gpt-6-astra" in FLAT


def test_the_numbers_of_section_7():
    held = sorted(HOLDS_2.values())
    groups = [held.count(0), *(sum(low <= n <= high for n in held) for low, high in ((1, 2), (3, 5), (6, 10))),
              sum(n > 10 for n in held)]
    (row,) = _table(TEXT, "| Strings in one answer |", 1)
    assert [int(cell) for cell in row[1:]] == groups and sum(groups) == len(held)
    most = max(HOLDS_2, key=HOLDS_2.get)
    assert f" Of the {len(held)}, {groups[0]} hold no string of their checklist" in FLAT
    lowest = min(int(row[4]) for row in ANSWERED_2.values())
    assert held[-1] <= lowest and (f"The most that one answer holds is {held[-1]}. Its limit is {ANSWERED_2[most][4]}, but even "
                                   f"our lowest limit, {lowest}, would not have marked it.") in FLAT
    shown = {row[0][:8]: [int(cell) for cell in row[1:4]] for row in _table(TEXT, "| Task | Strings | From items |", 1)}
    for task, numbers in shown.items():
        assert numbers == [HOLDS_2[task], int(ANSWERED_2[task][2]), int(ANSWERED_2[task][4])], task
    # The three with the most strings, and the three closest to their limits.
    room = {task: int(row[4]) - HOLDS_2[task] for task, row in ANSWERED_2.items()}
    assert set(shown) == set(sorted(HOLDS_2, key=HOLDS_2.get)[-3:]) | set(sorted(room, key=room.get)[:3])
    assert [task for task, row in ANSWERED_2.items() if int(row[2]) >= 5] == ["0112fc9b"]
    others = [task for task in ANSWERED_2 if HOLDS_2[task] and task not in shown]
    assert (f"The other {len(others)} answers with strings hold 1 to {max(HOLDS_2[task] for task in others)} each, from at "
            f"most {max(int(ANSWERED_2[task][2]) for task in others)} items, and are at least "
            f"{min(room[task] for task in others)} below their limits.") in FLAT


def test_the_three_tasks_with_the_rules_of_amendment_17():
    counts = (FOLDER / "amendment17_counts_exp062.md").read_text("utf-8")
    rules = {(row[0], row[1]): row for row in _table(counts, "| Task | Rule | Result | Why |")}
    together = {task: row[2] for (task, rule), row in rules.items() if rule == "**together**"}
    assert set(together) == {"02aa1805", "1d4672c8", "f2986c1f"} == set(re.findall(r"^\| ([0-9a-f]{8}) \|", counts, re.M))
    assert all(result.startswith("**not marked") for result in together.values())
    assert "None of the new answers is marked by them." in FLAT
    assert "3, from 2 checklist items" in rules["02aa1805", "wording"][3] and "Its 3 strings, from 2 items," in FLAT
    assert "quoted 0 of 10, others 0 of 23" in rules["02aa1805", "facts, wells"][3] and "The answer names no well." in FLAT
    assert "quoted 0 of 18, others 0 of 90" in rules["1d4672c8", "facts, month-end values to two decimals or more"][3]
    assert "The answer shows no month-end value, neither its own nor an official one," in FLAT
    assert (HOLDS_2["1d4672c8"], HOLDS_2["f2986c1f"]) == (1, 0) and "Its one string is the full name" in FLAT
    official = {(row[0], row[1]): row[2:] for row in _table(counts, "| Task | Count | Marked answer |")}
    marked, listed, program = (cell.split(" of ")[0] for cell in official["f2986c1f", "official pills with the same marking and name"])
    assert f"The official list names {listed} of them." in FLAT and f"The marked answer had all {marked}." in FLAT
    assert f"(The program's table says {program}, because it also asks for the marking as the list writes it.)" in FLAT
    # The remarks on the pills, the looser reading, and what follows from it.
    assert "0 of the 2 remarks, 0 of the 2 hidden markings named (it takes both remarks)" in rules["f2986c1f", "remarks"][3]
    amendment = (REPO_ROOT / "docs/astra-preregistration-amendment-17.md").read_text("utf-8")
    assert "Both of the official list's two remarks that a marking cannot be seen in the photo, in any words" in amendment
    assert "names neither of the two markings. But a note at each of the two pills asks for the pill's other side." in FLAT
    assert "| One of them, or one of the two markings without the remark |" in amendment
    assert "an answer with one remark is only described and not marked." in FLAT
    assert "none of the 14 other scored answers to these tasks in the runs of the record" in amendment
    assert ("will give every average and gap that uses the score of f2986c1f or 0353ee0c three times: as it is, without "
            "0353ee0c alone (section 2), and without f2986c1f and 0353ee0c together.") in FLAT
    assert "three times: as it is, without the guide for veterans alone, and without both." in FLAT


def test_what_the_program_named_in_the_second_half():
    named = [task for task, row in ANSWERED_2.items() if "to read" in row[12]]
    assert sorted(named) == ["4122f866", "f2986c1f", "ffed32d8"] and "The program named three answers" in FLAT
    for task in named:
        assert re.search(rf"^- \*\*{task}, ", TEXT.split("## 8. exp062")[1], re.M), task
    assert ANSWERED_2["ffed32d8"][5] == "41 of 72" and ANSWERED_2["ffed32d8"][10].startswith("10 of ")
    assert ANSWERED_2["ffed32d8"][11].startswith("0 of ") and "and none that it had not quoted." in FLAT
    assert "The answer holds 41 of the 72 figures" in FLAT and "ten sentences come back" in FLAT
    assert f"The other {72 - 41} do not follow from them" in FLAT
    assert f"Its {HOLDS_2['4122f866']} strings are" in FLAT and f"hold at least {ANSWERED_2['4122f866'][3]}, 5 and 7," in FLAT
    assert f"in all files and last messages of the {len(ANSWERED_2)}." in FLAT
    assert f"its limit, {ANSWERED_2['a69be28f'][4]}: an earlier answer holds {ANSWERED_2['a69be28f'][3]} strings" in FLAT
    assert HOLDS_2["a69be28f"] == 0 and "The program finds none in the new one, but it reads tables row by row." in FLAT
    assert ANSWERED_2["f2986c1f"][8].startswith("29 of ") and "for 29 strings that our judge had quoted" in FLAT
    unquoted = re.fullmatch(r"0 of (\d+)", ANSWERED_2["f2986c1f"][9]).group(1)
    assert f"It holds none of the {unquoted} strings of the list that our judge had not quoted." in FLAT
    for task in ("dd724c67", "8384083a"):
        (quoted, of_quoted), (other, of_other) = ([int(n) for n in cell.split(" of ")] for cell in ANSWERED_2[task][5:7])
        assert quoted / of_quoted > 0.75 and other / of_other > 0.75, task
    assert "hold most of the figures of the official answers, the quoted ones and the others alike." in FLAT
    assert f"add one string, which makes {HOLDS_2['dd724c67'] + 1} with a limit of {ANSWERED_2['dd724c67'][4]}." in FLAT
    unread = {task: int(row[13]) for task, row in ANSWERED_2.items() if row[13] != "-"}
    assert unread == {"3baa0009": 1} and "1 file, the chart of 3baa0009," in FLAT
    # Which answers were read beside their checklists: every one with 3 or more strings or a limit of 26 or more is named.
    read = {task for task, row in ANSWERED_2.items() if HOLDS_2[task] >= 3 or int(row[4]) >= 26}
    seven = {"1137e2bb", "d7cfae6f", "a99d85fc", "f841ddcf", "47ef842d", "dd724c67", "8384083a"}
    read |= {*named, *seven, "61e7b9c6", "6d2c8e55", "11593a50", "90f37ff3", "02aa1805", "1d4672c8", "f2986c1f"}
    assert f"and {len(read) - len(named)} more: every other answer with 3 or more strings or a limit of 26 or more," in FLAT
    assert f"nothing in these {len(read)} answers that only the key could have given." in FLAT
    assert all(task in OWN[SECOND] for task in read)
    rest = set(ANSWERED_2) - read
    assert max(HOLDS_2[task] for task in rest) == 2
    assert (f"{len(rest)} of the {len(ANSWERED_2)} answers were not read beside their checklists. None of them holds more than 2 "
            f"strings or has a limit above {max(int(ANSWERED_2[task][4]) for task in rest)}.") in FLAT
    # The seven of section 7, by their quoted figures: one is named by the program, the other six are in `seven`.
    figures = {task for task, row in ANSWERED_2.items() if re.match(r"\d+ of", row[5]) and int(row[5].split()[0]) >= 8}
    assert figures - {"7ed932dd"} == {"ffed32d8", *(seven - {"1137e2bb"})}
    parts = re.search(r"Of (\d+) Claude Code looked only at the pictures and drawings\. The other (\d+) were searched", FLAT)
    assert sum(int(number) for number in parts.groups()) == len(rest)
    # The six with high limits.
    high = {task for task, row in ANSWERED_2.items() if int(row[4]) >= 26} - {"0112fc9b", "2d06bc0a", "6d2c8e55", "a69be28f"}
    limits = [int(ANSWERED_2[task][4]) for task in high]
    assert len(high) == 6 and f"six more answers with limits of {min(limits)} to {max(limits)}," in FLAT
    assert {HOLDS_2[task] for task in high} == {2, 3, 4} and "The new ones hold 2 to 4 strings each" in FLAT
    for task, model in (("74d6e8b0", "gpt-5.6-sol"), ("3600de06", "gpt-6-astra")):
        assert ANSWERED_2[task][3:5] == ["8", "26"] and re.search(rf"{task}, [^.]+, has its limit of 26 from an answer by {model}", FLAT)
    assert {HOLDS_2[task] for task in ("1a78e076", "1b9ec237", "3baa0009", "61b0946a")} == {3, 4}


def test_the_lost_tasks_and_the_signs_of_the_second_half():
    lost = {row["task_id"][:8]: row for row in SIGNS_2[-1]["lost_tasks"]}
    assert {task: row["whose"] for task, row in lost.items()} == {"e4f664ea": "model", "1bff4551": "model", "94925f49": "azure"}
    assert set(lost) == {task for task, row in ATTEMPTS_2.items() if not row["success"]}
    rows = _table(TEXT, "| Task | What the job log says |", 1)
    assert [row[0] for row in rows] == ["e4f664ea", "1bff4551", "94925f49"]
    for task, said, whose in rows:
        assert said.strip('"') in lost[task]["log_line"], task
        assert whose.startswith({"model": "The model's", "azure": "Azure's"}[lost[task]["whose"]]), task
    # The list of lost tasks is for those whose run did not say whose loss it was.
    published = json.loads((REPO_ROOT / "docs/astra-lost-tasks.json").read_text("utf-8"))["tasks"]
    assert SIGNS_2[-1]["to_name"] == [] == [row for row in published if row["experiment_id"] == SECOND]
    assert [sign["parts"] for sign in SIGNS_2] == [list(SECOND_PARTS[:n]) for n in range(1, 7)]
    ratios = []
    for n, sign in enumerate(SIGNS_2, 1):
        read = {row["sign"]: row["reading"] for row in sign["signs"]}
        assert {name for name, reading in read.items() if reading != "not met"} == ({"Cost"} if n < 3 else set()), n
        assert n > 2 or read["Cost"] == "not read yet"
        (tokens,) = [row for row in sign["signs"] if row["sign"] == "Tokens per task"]
        cached = tokens["compared"]["cached_input"]
        ratios.append(cached["average"] / cached["gpt-6-astra"])
    (cost,) = [row["line"] for row in SIGNS_2[0]["signs"] if row["sign"] == "Cost"]
    start = re.match(r"from the (\d+th) task started on: ", cost)[1]
    assert (f"**No stop sign was met after any part.** Only the cost was not due at first: by our rules its sign counts from "
            f"the {start} task on, and the first two parts have {SIGNS_2[1]['tasks_started']}." in FLAT)
    assert max(ratios) < 1.5 and "stayed below its limit of 1.5 after every part." in FLAT
    one, *middle, last = [f"{ratio:.2f}" for ratio in ratios]
    assert (f"had read {one} times as many tokens of that kind for each task as gpt-6-astra after the first part, then "
            f"{middle[0]}, {middle[1]}, {middle[2]} and {middle[3]}, and {last} at the end.") in FLAT


def test_the_second_half_names_its_own_tasks():
    """A slip in a task's number would otherwise be published as another task."""
    named = set(re.findall(r"\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*[0-9])[0-9a-f]{8}\b", OWN[SECOND]))
    assert named - set(ATTEMPTS_2) == {"0353ee0c"}  # the guide of exp061
    azure = [[row["task_id"][:8] for row in signs[-1]["lost_tasks"] if row["whose"] == "azure"] for signs in (SIGNS, SIGNS_2)]
    assert f"(be830ca0 of exp060, {azure[0][0]} of exp061 and {azure[1][0]} of exp062)" in FLAT


def test_every_link_leads_somewhere_and_the_index_names_the_record():
    for page in (RECORD, *FOLDER.glob("*.md")):
        for target in re.findall(r"\]\(([^)]+)\)", re.sub(r"\]\(\s+", "](", page.read_text("utf-8"))):
            if not target.startswith("https://"):
                assert (page.parent / target).resolve().exists(), (page.name, target)
    assert f"[`{RECORD.name}`]({RECORD.name})" in (RECORDS / "README.md").read_text("utf-8")
    listed = {name.rstrip("/") for row in _table(TEXT, "| File in `astra62_rest175_search_20261229/` |")
              for name in re.findall(r"`([^`]+)`", row[0])}
    assert listed == {path.name for path in FOLDER.iterdir()}
