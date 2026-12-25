"""docs/run_records/audio_runs_readout_20261226: its numbers are those of the published grades. Offline.

The rules came first (amendments 10 to 12), so the script is also held to the one column that amendment 12 printed
before the runs were graded: scripts/read_audio_runs.py has to give the same numbers for the same grades.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from decimal import Decimal
from pathlib import Path

import pytest

BATCH_RUNNER = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BATCH_RUNNER / "scripts"))

import read_audio_runs as reader  # noqa: E402

RECORD = BATCH_RUNNER / "docs/run_records/audio_runs_readout_20261226.md"
TEXT = RECORD.read_text(encoding="utf-8")
PROSE = " ".join(TEXT.split())
READOUT = json.loads(reader.READOUT.read_text(encoding="utf-8"))
NOTES = BATCH_RUNNER / "experiments/listening_notes_20261222"
#: The controls records as they lay in the runs' bundles, which GitHub deletes in January 2027.
CONTROLS = {
    "exp054_astra_audio4": ("50975833136", "79bbbd4a489e71fe9f73f23bf0cdc399066e783e4ed680145edaf1e740cdf040"),
    "exp057_astra_notes3": ("51242374047", "dab80d3480c42e2b14d1eb1bdf58d4f96803c88ae9965bf8c944dde45e87943d"),
    "exp058_sol_notes3": ("51256012230", "fd7da4ec0622dc2dee6b8f1bd66a30e0a56c54712748ff2a3085ebcb902d2224"),
}


def _row(*starts: str) -> list[str]:
    """The cells of the one table row that begins with these."""
    rows = [[cell.strip() for cell in line.strip("|").split("|")] for line in TEXT.splitlines() if line.startswith("|")]
    (row,) = [row for row in rows if row[: len(starts)] == list(starts)]
    return row


def _controls(run: str) -> dict:
    run_id, digest = CONTROLS[run]
    path = RECORD.with_suffix("") / "controls_records" / f"{run}.run-{run_id}-1.sol_batch_controls_condition_a.json"
    data = path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    return json.loads(data)


def _signed(value: float) -> str:
    return "0.00" if value == 0 else f"{value:+.2f}"


def test_the_committed_readout_is_what_the_grades_give():
    assert reader.read() == READOUT


@pytest.mark.parametrize(("task", "runs", "column"), [
    ("38889c3b", ["exp037_sol_first25"], [87.45]),
    ("4b894ae3", ["exp039_sol_next98", "exp051_sol_ctl25", "exp050_astra_ext25"], [76.56, 76.56, 76.50]),
    ("75401f7c", ["exp039_sol_next98"], [80.19]),
])
def test_the_second_reading_gives_the_column_that_amendment_12_printed(task, runs, column):
    grades = {run: reader.grade(run)[task] for run in runs}
    second = reader.second_reading(grades)
    assert [round(second["scores"][run], 2) for run in runs] == column
    now = READOUT["notes"][task]
    printed = ", ".join(f"{score:.2f} ({run.split('_')[0]})" for run, score in zip(runs, column))
    changed = ", ".join(f"{now['scores'][run]['second']:.2f}" for run in runs)
    items = f"{now['items_left']} of {len(grades[runs[0]]['items'])}"
    assert _row(task, items) == [task, items, str(now["points_left"]), printed, changed]


def test_the_table_of_the_notes_says_what_the_readout_says():
    seen = 0
    for task, entry in READOUT["notes"].items():
        for model, result in entry["differences"].items():
            assert result["worth_a_second_run"] is False
            for row in result["rows"]:
                base = f"{entry['scores'][row['minus']]['first']:.2f} ({row['minus'].split('_')[0]})"
                score = f"{entry['scores'][result['run']]['first']:.2f}"
                assert _row(task, model, score, base)[4:] == [_signed(row["first"]), _signed(row["second"])]
                seen += 1
    assert seen == 8 == sum(line.startswith(tuple(f"| {task} | gpt-" for task in READOUT["notes"]))
                            for line in TEXT.splitlines()) - 1  # the row without a score
    judged = [(task, model) for task, entry in READOUT["notes"].items()
              for model, result in entry["differences"].items() if result["rows"]]
    assert judged == [("38889c3b", "gpt-5.6-sol"), ("38889c3b", "gpt-6-astra"), ("4b894ae3", "gpt-5.6-sol"),
                      ("4b894ae3", "gpt-6-astra"), ("75401f7c", "gpt-5.6-sol")]
    assert 'So the four results of 38889c3b and 4b894ae3 are "no effect shown".' in PROSE
    assert "gpt-5.6-sol's 75401f7c is a fifth, but its score cannot be read" in PROSE
    largest = max(abs(row["first"]) for entry in READOUT["notes"].values()
                  for result in entry["differences"].values() for row in result["rows"])
    assert f"The largest here is {largest}." in PROSE and largest < reader.LINE
    assert READOUT["notes"]["75401f7c"]["differences"]["gpt-6-astra"]["rows"] == []


def test_the_table_of_exp054_says_what_the_readout_says():
    for task, entry in READOUT["audio"].items():
        difference = entry["difference"]
        score = f"{entry['scores']['exp054_astra_audio4']['first']:.2f}"
        base = f"{entry['scores'][difference['minus']]['first']:.2f} ({difference['minus'].split('_')[0]})"
        assert _row(task, score, base)[3:5] == [_signed(difference["first"]), _signed(difference["second"])]
    sax = READOUT["audio"]["ff85ee58"]
    assert (sax["items_left"], sax["points_left"]) == (12, 21)
    assert {round(score["second"] * 21 / 100, 2) for score in sax["scores"].values()} == {20.0}
    assert "On the 12 items that the judge decided without gpt-audio-1.5 in both grades, both answers got the same " \
           "20 of 21 points." in PROSE


def test_the_one_item_behind_each_named_difference():
    def points(run: str, task: str, start: str) -> float:
        (item,) = [i for i in reader.grade(run)[task]["items"] if i["rubric_item_id"].startswith(start)]
        return item["awarded_score"]

    clean = {run: points(run, "4b894ae3", "eec14662") for run in READOUT["notes"]["4b894ae3"]["scores"]}
    assert {run for run, got in clean.items() if got == 2} == {"exp057_astra_notes3", "exp058_sol_notes3"}
    assert sorted(set(clean.values())) == [1.18, 2.0] and len(clean) == 6

    def peak(run: str) -> bool:
        (item,) = [i for i in reader.grade(run)["4b894ae3"]["items"] if i["rubric_item_id"].startswith("eec14662")]
        return '"peak_amplitude_normalized": 0.9502162933349609' in item["evidence"]

    assert {run for run in clean if peak(run)} == {
        "exp050_astra_ext25", "exp051_sol_ctl25", "exp054_astra_audio4", "exp057_astra_notes3"}
    assert "All of it comes from one item, eec14662," in PROSE
    assert "Both answers with notes got its 2 points, and all four without got 1.18." in PROSE
    assert "the same peak, 0.9502, in one with notes and in three without." in PROSE
    runs = ("exp052_astra_rest88", "exp054_astra_audio4")
    clipping = [points(run, "ff85ee58", "e0484b24") for run in runs]
    assert clipping == [-10, 0]
    tasks = [reader.grade(run)["ff85ee58"] for run in runs]
    assert [points(run, "ff85ee58", "e93383cb") for run in runs] == [5, 0]
    assert [len(task["selected_deliverables"]["primary_targets"]) for task in tasks] == [3, 1]
    assert "The largest is e0484b24, which takes 10 of the checklist's points off" in PROSE
    assert f"{100 * 10 / tasks[0]['total_max']:.1f} points of the score here." in PROSE
    assert "It took them from exp052's answer only." in PROSE
    (sax,) = [i for i in tasks[1]["items"] if i["rubric_item_id"].startswith("e93383cb")]
    assert "exp054 lost the 5 points for the saxophone being in the mix. The reason given: " \
           f'"{sax["evidence"]}"' in PROSE
    assert "three for exp052 and one for exp054." in PROSE
    without = [f"{100 * (task['total_awarded'] - took) / task['total_max']:.2f}" for task, took in zip(tasks, clipping)]
    assert f"Without that item the two stand at {without[0]} (exp052) and {without[1]}." in PROSE


def test_75401f7c_is_named_as_our_graders_fault_and_not_as_a_zero():
    refused, over = (reader.grade(run)["75401f7c"] for run in ("exp057_astra_notes3", "exp058_sol_notes3"))
    assert (refused["selection_status"], refused["pct"], refused["total_max"]) == ("selection_error", 0.0, 0)
    left = refused["selected_deliverables"]["support_artifacts"]
    assert "Goodsin_Studios_Showreel_2025.mp4" in left and f"among {len(left)} files" in PROSE
    base = READOUT["notes"]["75401f7c"]["scores"]["exp052_astra_rest88"]["first"]
    assert _row("75401f7c", "gpt-6-astra", "no score")[3:] == [f"{base:.2f} (exp052)", "-", "-"]
    assert "The published grade shows 0.0, with 0 of 0 points." in PROSE
    targets = [target["paths"][0] for target in over["selected_deliverables"]["primary_targets"]]
    assert len(targets) == 15 and sum(path.startswith("reel footage/") for path in targets) == 13
    assert f"left {len(targets) + len(over['selected_deliverables']['support_artifacts'])} files" in PROSE
    reasons = [item["evidence"] for item in over["items"] if item["verdict"] == "judge_error"]
    capped = [reason for reason in reasons if reason.startswith("required_visual_file_cap_exceeded:planned=15,cap=10")]
    assert (len(capped), len(reasons)) == (18, 21)
    assert (over["total_max"], over["total_max"] + over["score_excluded_max"]) == (28, 59)
    assert "took 15 films for answers: the film, a preview and the 13 source clips. " \
           "That is more than the 10 that" in PROSE
    assert "so 18 items got no verdict, and 3 more failed in the listening. " \
           f"The {over['pct']} stands on 28 of the task's 59 points." in PROSE


def test_the_spread_without_audio_is_the_readouts():
    spread = READOUT["without_audio_twice"]
    sol, unmarked = spread["gpt-5.6-sol"], spread["gpt-5.6-sol without the two marked answers"]
    assert f"{sol['tasks']} tasks. Half differ by {sol['median']:.1f} points or less, " \
           f"{sol['within_10']} by 10 or less, and one by {sol['largest']}." in PROSE
    assert f"{unmarked['within_10']} of {unmarked['tasks']} differ by 10 or less, " \
           f"and the largest gap is {unmarked['largest']}." in PROSE
    astra = sorted(abs(row["difference"]) for row in spread["gpt-6-astra"])
    assert "{}, {}, {} and {} points on the four tasks".format(*astra) in PROSE
    moved = sorted(abs(READOUT["audio"][task]["difference"]["first"]) for task in ("38889c3b", "4b894ae3"))
    assert "moved more: {} and {}.".format(*moved) in PROSE


@pytest.mark.parametrize(("run", "cap"), [
    ("exp054_astra_audio4", "305"), ("exp057_astra_notes3", "150"), ("exp058_sol_notes3", "80"),
])
def test_the_money_is_that_of_the_combined_journals(run, cap):
    (journal,) = (reader.GRADES / "_combined_usd" / run).glob("run-*.combined_usd.jsonl")
    committed = float(json.loads(journal.read_text(encoding="utf-8").splitlines()[-1])["committed_usd"])
    solve, grade, together = map(float, _row(run, cap)[2:])
    allowance = json.loads(journal.read_text(encoding="utf-8").splitlines()[0])["narrative_allowance_usd"]
    assert f"The grade column also holds {float(allowance):.2f} for each run" in PROSE
    assert together == round(committed, 2) == round(solve + grade, 2)
    assert f"{float(_controls(run)['summary']['solve_spend_usd']):.2f}" == f"{solve:.2f}"


def test_the_controls_records_are_the_runs_own_and_every_task_took_one_attempt():
    folder = RECORD.with_suffix("") / "controls_records"
    assert {path.name for path in folder.iterdir()} == {
        f"{run}.run-{number}-1.sol_batch_controls_condition_a.json" for run, (number, _) in CONTROLS.items()}
    reports = (folder.parent / "stage_reports").iterdir()
    assert {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in reports} == {
        "exp054_astra_audio4.report.md": "700c43a3aaf0a97afa95c14b5f8006d960e04ec99906eaa9247936bc7fa978e7",
        "exp057_astra_notes3.report.md": "afecbba03161419aaf60f317e418e802df09c3606942d3ab86ae131c3c82f24e",
        "exp058_sol_notes3.report.md": "3b03ce8ba23e23507d8459058dd07f0a573095c0c225ff8f6643631b5f92eee3"}
    revision = json.loads(next(reader.GRADES.glob("exp054_astra_audio4__judge_gpt-5_6-sol__*__v2.2.json"))
                          .read_text("utf-8"))["source_inference_revision"]
    assert f"datasets/HyeonSang/exp054_astra_audio4/blob/{revision}/self_report.json" in TEXT
    for run, (run_id, _) in CONTROLS.items():
        record = _controls(run)
        assert (record["header"]["experiment_id"], record["header"]["github"]["run_id"]) == (run, run_id)
        (journal,) = (reader.GRADES / "_combined_usd" / run).glob("run-*.combined_usd.jsonl")
        assert _row(run, record["header"]["requested"]["model"], str(len(record["attempts"])))[4:] == [
            f"[{number}](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/{number})"
            for number in (run_id, journal.name.split("-")[1])]
        assert [(row["task_attempt"], row["success"]) for row in record["attempts"]] \
            == [(1, True)] * record["header"]["registered_run"]["task_count"]
        assert {row["task_id"][:8] for row in record["attempts"]} == set(reader.grade(run))
    assert "Every task was solved at the first attempt." in PROSE


def test_the_record_holds_no_address():
    for path in [RECORD, *RECORD.with_suffix("").rglob("*")]:
        if path.is_file():
            assert not re.search(r"\.azure\.com|/Users/|[\w.+-]+@[\w-]+\.\w+", path.read_text("utf-8")), path.name


def test_what_was_heard_in_exp054_is_what_its_controls_record_says():
    record = _controls("exp054_astra_audio4")
    entries = {row["task_id"][:8]: row for row in record["audio_heard"]}
    assert len(entries) == len(record["audio_heard"]) == 4
    for task, entry in entries.items():
        (row,) = [line for line in TEXT.splitlines() if line.startswith(f"| {task} | {entry['analyses_heard']} of ")]
        assert row.startswith(f"| {task} | {entry['analyses_heard']} of {entry['analyses_expected']},")
        assert (entry["analysis_sha256"] is None) is (entry["analyses_heard"] == 0)
    calls = record["preprocessing"]
    assert len(calls) == sum(entry["analyses_expected"] for entry in entries.values()) == 7
    assert [call["task_id"][:8] for call in calls if call["basis"] == "preprocessing_bound"] \
        == ["38889c3b", "4b894ae3", "4b894ae3"]
    booked = sum(Decimal(call["booked_usd"]) for call in calls)
    refused = sum(Decimal(call["booked_usd"]) for call in calls if call["basis"] == "preprocessing_bound")
    assert f"{booked:.2f} of exp054's solve is the most that its seven calls" in PROSE
    assert f"{refused:.2f} of it is for the three refused ones." in PROSE
    # Amendment 10, section 6: the answer in the prompt and the entry in the controls record have one fingerprint. The
    # page prints what the published self_report.json says: the repository keeps such files only for composed reports.
    printed = dict(re.findall(r"^\| (\w{8}) \| [\d,]+ \| `([0-9a-f]{64})` \|$", TEXT, re.MULTILINE))
    assert printed == {task: entry["analysis_sha256"] for task, entry in entries.items() if entry["analysis_sha256"]}
    assert sorted(printed) == ["75401f7c", "ff85ee58"]


@pytest.mark.parametrize("run", ["exp057_astra_notes3", "exp058_sol_notes3"])
def test_the_notes_that_reached_the_solver_are_the_registered_ones(run):
    record = _controls(run)
    assert "audio_heard" not in record and "preprocessing" not in record
    sizes = []
    for row in record["attempts"]:
        note = (NOTES / f"{row['task_id']}.txt").read_bytes()
        assert row["listening_note_sha256"] == hashlib.sha256(note).hexdigest()
        assert row["listening_note_characters"] == len(note.decode("utf-8"))
        sizes.append(f"{row['listening_note_characters']:,}")
    assert "{} characters for 38889c3b, {} for 4b894ae3 and {} for 75401f7c".format(*sizes) in PROSE
