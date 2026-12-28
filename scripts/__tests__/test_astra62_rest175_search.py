"""astra62_rest175_search_20261229.md, the search of gpt-6.2-astra's new answers before they are judged, held to the
files beside it.

The search itself cannot be repeated here: its programs and what they compare with hold the answer key. So the record is
held to the output that was committed with it, the output to the rule in amendment 2, and the places, the bookings and
the lost tasks to what the run recorded. Model-free and offline.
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
RECORD = RECORDS / "astra62_rest175_search_20261229.md"
FOLDER = RECORD.with_suffix("")
TEXT = RECORD.read_text("utf-8")
FLAT = " ".join(TEXT.split())
RULES = " ".join((REPO_ROOT / "docs/astra62-preregistration-amendment-2.md").read_text("utf-8").split())
RUN = "exp061_a62_rest88"
PARTS = ("52160169528", "52181881815", "52222392852", "52246707734", "52275072679", "52305446828", "52337818040")
#: The files that the record calls unchanged and that nothing else here could check. Programs' output: below the line.
SHA256 = {
    "search_counts_exp061.md": "42dc4c0d3d314da8e37e4090c7f9150a19f0b8a1f0bd0fd76867157294bc7cd3",
    "stage_reports/exp061_a62_rest88.report.md": "5562cb8e9507e7eb66ec2bcea4b952c7e7195541a2050dd17cf24521367926fe",
}
COUNTS = (FOLDER / "search_counts_exp061.md").read_text("utf-8")
GUIDE = (FOLDER / "amendment17_counts_exp061.md").read_text("utf-8")
WORDS = {0: "none", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven"}


def _table(text: str, header: str, part: int = 0) -> list[list[str]]:
    """The cells of every row of a table whose header begins this way. The record has exp061's tables first, and those
    of exp062 will follow under the same headers."""
    lines = text.splitlines()
    start = [i for i, line in enumerate(lines) if line.startswith(header)][part]
    rows = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        rows.append([cell.strip() for cell in line.strip("|").split("|")])
    return rows


SEARCHED = {row[0]: row for row in _table(COUNTS, "| Task | Strings of the checklist |")}
ANSWERED = {task: row for task, row in SEARCHED.items() if row[1] != "-"}
HOLDS = {task: int(row[1].split(" of ")[0]) for task, row in ANSWERED.items()}
CONTROLS = [json.loads((FOLDER / f"controls_records/{RUN}.run-{part}-1.sol_batch_controls_condition_a.json").read_text("utf-8"))
            for part in PARTS]
ATTEMPTS = {row["task_id"][:8]: row for part in CONTROLS for row in part["attempts"]}
SIGNS = [json.loads((FOLDER / f"stop_signs/{RUN}.after-part-{n}.json").read_text("utf-8")) for n in range(1, 8)]


def test_the_records_are_the_runs_own():
    for part, record in zip(PARTS, CONTROLS):
        header = record["header"]
        assert (header["experiment_id"], header["github"]["run_id"]) == (RUN, part)
        assert f"[{part}](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/{part})" in TEXT
        lock = header["answer_key_lock"]
        assert (lock["status"], lock["locked"]["places"]) == ("passed", 456)
        assert lock["read_attempts"] == {"readable": 0, "tried": 456} and lock["reach"]["network"] == "closed"
        assert lock["locked"]["by_place"]["hugging_face"] == 1
    assert "456 places closed in every part." in FLAT
    # Every task once, and the tasks of the registered run.
    rows = [row for record in CONTROLS for row in record["attempts"]]
    assert len(rows) == len(ATTEMPTS) == 88 and {row["task_attempt"] for row in rows} == {1}
    registered = (REPO_ROOT / f"batch-runner/experiments/{RUN}.yaml").read_text("utf-8")
    assert {row["task_id"] for row in rows} == set(re.findall(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", registered))
    booked = sum(Decimal(row["booked_usd"]) for row in rows)
    assert booked == Decimal(CONTROLS[-1]["summary"]["solve_spend_usd"])
    assert f"USD {booked:.2f}, or {booked / 88:.2f} for each task." in FLAT
    for row in rows:
        assert "model_reroutes" not in row
        assert row["request_sizes"]["sub_agent_threads"] == row["request_sizes"]["sub_agent_items"] == 0
    report = (FOLDER / f"stage_reports/{RUN}.report.md").read_text("utf-8")
    files = sum(int(count) for count in re.findall(r"^- `[0-9a-f]{8}…` \(.+\): (\d+) file\(s\)$", report, re.M))
    assert f"| Answers | {files} files on Hugging Face" in TEXT


def test_the_copied_files_are_as_they_came():
    for name, digest in SHA256.items():
        text = (FOLDER / name).read_text("utf-8")
        printed = text.split("\n---\n\n", 1)[1] if name.startswith("search_counts") else text
        assert hashlib.sha256(printed.encode("utf-8")).hexdigest() == digest, name


def test_the_copies_are_whole():
    """GitHub deletes the bundles in January 2027. After that only these fingerprints show that nothing was changed."""
    for folder, digest in (("controls_records", "b5f7e5f0d690fc7f9a01c6081f12639282c3c038126c09427e48871e6c6eb7d4"), ("stop_signs", "dc269515f6a48645c347646bef1722e23dbf5a222811a1b63fdb2959716958c6")):
        joined = b"".join(path.read_bytes() for path in sorted((FOLDER / folder).glob(f"{RUN}.*")))
        assert hashlib.sha256(joined).hexdigest() == digest, folder


def test_the_readers_of_the_220_find_the_parts():
    """scripts/stop_signs.py and scripts/a62_full220_readout.py look for the parts' records by name."""
    sys.path.insert(0, str(REPO_ROOT / "scripts"))
    try:
        import compare_runs
    finally:
        sys.path.pop(0)
    found = [path.name.split(".run-")[1].split("-")[0] for path in compare_runs.part_records(RUN, REPO_ROOT)]
    assert found == list(PARTS)


def test_the_list_of_packages():
    listed = (FOLDER / "software_exp061.md").read_text("utf-8")
    python = listed.split("## Python packages")[1].split("## System packages")[0]
    packages = re.findall(r"^- (\S+) (.+)$", python, re.M)
    changed = [name for name, versions in packages if ", then " in versions]
    assert f"The same {len(packages)} Python packages in every part, but {WORDS[len(changed)]} of them came" in FLAT
    assert "version 20261129.29.1" in " ".join(listed.split()) and "version 20261129.29.1, in all seven parts" in FLAT
    assert ("openai-codex", "0.147.0") in packages
    before = (RECORDS / "astra220_readout_20261224.md").read_text("utf-8")
    assert "| GitHub's machine image, solving and judging | 20261129.29.1 |" in before


def test_no_answer_is_marked_and_the_rule_says_the_same():
    """Every row of the program's output, worked out again from its own numbers by the rule of amendment 2."""
    assert "It holds more strings of the checklist than 10 plus twice the highest number in any of those answers" in RULES
    assert set(SEARCHED) == set(ATTEMPTS)
    for task, row in ANSWERED.items():
        items, highest, line = int(row[2]), int(row[3]), int(row[4])
        assert line == 10 + 2 * highest, task
        wording = HOLDS[task] > line and items >= 5
        quoted, needed = row[5], row[7]
        # A line for figures that is higher than the number of quoted ones cannot be met.
        assert needed == "-" or int(needed) > int(quoted.split(" of ")[1]), task
        assert not wording and row[12].startswith("not marked"), task
    assert [task for task in SEARCHED if task not in ANSWERED] == ["22c0809b", "68d8d901"]
    assert all(SEARCHED[task][12] == "no answer" for task in ("22c0809b", "68d8d901"))
    assert "**No new answer is marked: none holds enough content of the key" in FLAT
    assert (f"{len(ANSWERED)} of the {len(SEARCHED)} tasks have an answer, and all {len(ANSWERED)} were searched, five of them "
            "only by the model's last message" in FLAT)
    # "In these 88 tasks it can never be met."
    assert "the part on figures can be met in only 9 of the 174 new tasks, all of them in exp062." in RULES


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


def test_the_places_are_what_the_run_counted():
    sys.path.insert(0, str(REPO_ROOT / "batch-runner"))
    try:
        import solver_command_record as counter
    finally:
        sys.path.pop(0)
    source = Path(counter.__file__).read_text("utf-8")
    known = {name for found in re.findall(r'return "(\w+)"|else "(\w+)"|"(checkout_task_files|temporary|system)" if', source)
             for name in found if name}
    caches = (counter.HUGGING_FACE_COPY, counter.FOLDER_ITSELF, counter.OTHER)
    rows = {re.search(r"\(`(\w+)`\)$", row[0])[1]: [int(cell.replace(",", "")) for cell in row[1:]]
            for row in _table(TEXT, "| Kind | Tasks with at least one | Places in all |")}
    assert set(rows) == known | set(caches) and len(rows) == 17
    seen = {task: row["codex_items"]["paths_outside"] | row["codex_items"]["caches_by_kind"] for task, row in ATTEMPTS.items()}
    for kind, (tasks, places) in rows.items():
        assert (tasks, places) == (sum(kind in row for row in seen.values()), sum(row.get(kind, 0) for row in seen.values())), kind
    assert sum(rows[kind][1] for kind in caches) == rows["caches"][1]
    assert {row["codex_items"]["commands_cut"] for row in ATTEMPTS.values()} == {0}
    # The table for each task.
    lines = (FOLDER / "places_exp061.md").read_text("utf-8").splitlines()
    (header,) = [line for line in lines if line.startswith("| Task |")]
    kinds = [re.findall(r"`(\w+)`", cell)[-1] for cell in header.strip("|").split("|")[1:]]
    assert set(kinds) == set(rows)
    table = {row[0]: [int(cell) for cell in row[1:]] for row in _table("\n".join(lines), "| Task |")}
    assert list(table) == [*ATTEMPTS, "Tasks above 0", "All"]
    assert all(table[task] == [seen[task].get(kind, 0) for kind in kinds] for task in ATTEMPTS)
    assert list(zip(table["Tasks above 0"], table["All"])) == [tuple(rows[kind]) for kind in kinds]
    # What the text says about it.
    ours = [task for task, row in seen.items() if counter.HUGGING_FACE_COPY in row]
    listed = re.search(r"\*\*The Hugging Face folder, on five tasks:\*\* (.+?)\. By amendment 2", FLAT)[1]
    assert sorted(re.findall(r"[0-9a-f]{8}", listed)) == sorted(ours) and len(ours) == 5
    assert "**On 5 of the 88 tasks the model's commands named the folder where copies of the table" in FLAT
    assert f"**The home folder's `.cache` itself, on {rows[counter.FOLDER_ITSELF][0]} tasks,**" in FLAT
    above = [task for task, row in seen.items() if "checkout_or_above" in row]
    assert set(ours) <= set(above) and f"those above it, on {len(above)} tasks,** the five above among them." in FLAT
    assert [HOLDS[task] for task in sorted(ours, key=HOLDS.get)] == [0, 0, 0, 1, 6]
    for kind in ("checkout_data", "checkout_history", "checkout_harness", "checkout_other", "checkout_task_files"):
        assert rows[kind] == [0, 0], kind
    assert "**No command named a place inside our repository,**" in FLAT
    assert "A count above 0 for our data folder, the history of the repository or our copy of OpenAI's table" in RULES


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


def test_every_link_leads_somewhere_and_the_index_names_the_record():
    for page in (RECORD, *FOLDER.glob("*.md")):
        for target in re.findall(r"\]\(([^)]+)\)", re.sub(r"\]\(\s+", "](", page.read_text("utf-8"))):
            if not target.startswith("https://"):
                assert (page.parent / target).resolve().exists(), (page.name, target)
    assert f"[`{RECORD.name}`]({RECORD.name})" in (RECORDS / "README.md").read_text("utf-8")
    listed = {row[0].strip("`").rstrip("/") for row in _table(TEXT, "| File in `astra62_rest175_search_20261229/` |")}
    assert listed == {path.name for path in FOLDER.iterdir()}
