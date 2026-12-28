"""scripts/stop_signs.py: the signs of docs/astra62-preregistration.md, section 7, on both sides of each line.

The runs are made up (``astra62_run.py``), except where December's committed
records are read. Each sign is met just past its line and not met on it, and a
sign that something is missing for is "cannot be read", never "not met". The
lines are the document's, and the job log's lines are held to the code that
prints them. The runs of the other 175 tasks have lines of their own and a
section of their own below, and so has the one retry round. Model-free and
offline.
"""
from __future__ import annotations

import dataclasses
import importlib.util
import json
import random
import re
import sys
from decimal import Decimal
from fractions import Fraction
from math import ceil, floor
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest
import yaml

import astra62_run as made
from astra62_run import ORDER, PARTS, RUN, Made, Try, fails, look_up, not_saved, not_started, refused_for_rate

REPO_ROOT = Path(__file__).resolve().parents[2]
DOC = (REPO_ROOT / "docs/astra62-preregistration.md").read_text("utf-8")
COST, TOKENS, TIME, LIMIT, MODELS, NO_CAUSE, AZURE, FILTER, OTHER, AGENT, NONE, GATE = range(12)


def _load():
    spec = importlib.util.spec_from_file_location("stop_signs", REPO_ROOT / "scripts/stop_signs.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


SIGNS = _load()
MET, NOT_MET, UNREADABLE = SIGNS.MET, SIGNS.NOT_MET, SIGNS.UNREADABLE


@pytest.fixture
def root(tmp_path) -> Path:
    return made.tree(tmp_path / "tree")


def read(root: Path, parts: list[list[Try]], *, logs: bool = True, records: bool = True, saved: bool = True,
         edit=None) -> dict:
    """The document over a made-up run, from all three inputs unless one is left out; ``edit`` changes them first."""
    run = Made(parts)
    texts = [run.log(number) for number in range(len(parts))]
    documents = [run.record(number) for number in range(len(parts))]
    progress = run.progress(len(parts))
    if edit is not None:
        edit(SimpleNamespace(logs=texts, records=documents, progress=progress))
    folder = root.parent / "inputs"
    log_files = [(PARTS[n], made.write(folder / f"{n}.log", text)) for n, text in enumerate(texts)]
    record_files = [made.write(folder / f"{n}.record.json", record) for n, record in enumerate(documents)]
    saved_files = [made.write(folder / "progress.json", progress)]
    return SIGNS.build(SIGNS.so_far(RUN, log_files if logs else [], record_files if records else [],
                                    saved_files if saved else [], root))


def readings(document: dict) -> list[str]:
    return [entry["reading"] for entry in document["signs"]]


def answered(count: int, **changes) -> list[Try]:
    return [Try(place, **changes) for place in range(count)]


# -- the document's lines -----------------------------------------------------------


def test_the_lines_are_the_documents():
    table = DOC.split("| Sign | Stop and ask when | Why there |", 1)[1].split("\n\n", 1)[0].splitlines()[2:]
    cells = [[cell.strip() for cell in row.strip("|").split("|")] for row in table]
    assert [name for name, _line, _why in cells] == list(SIGNS.LINES)
    said = [line for _name, line, _why in cells]
    low = {name: f"{bounds[0]:,} to {bounds[1]:,}" for name, bounds in SIGNS.TOKENS_OUTSIDE.items()}
    assert said == [
        f"More than {float(SIGNS.COST_ABOVE)} booked dollars per task started",
        f"New input outside {low['new_input']}, cached input outside {low['cached_input']}, or output outside "
        f"{low['output']}",
        f"More than {SIGNS.MINUTES_ABOVE} minutes per attempt on average",
        f"More than {int(SIGNS.SHARE_ABOVE * 100)}% of the attempts reach it",
        f"More than {int(SIGNS.SHARE_ABOVE * 100)}% of the attempts", "Any case",
        f"{SIGNS.AZURE_IN_TEN_MINUTES} within {SIGNS.P2.AZURE_CLUSTER_SECONDS // 60} minutes of each other, or "
        f"{SIGNS.AZURE_IN_ALL} in all",
        f"{SIGNS.FILTERED} in any {SIGNS.FILTER_WINDOW} tasks in a row", *["Any case"] * 4]


def test_the_lines_of_the_other_175_are_the_documents():
    text = (REPO_ROOT / SIGNS.REST_RULES).read_text(encoding="utf-8")
    table = text.split("| Sign | Stop and ask when |", 1)[1].split("\n\n", 1)[0].splitlines()[2:]
    said = dict([cell.strip() for cell in row.strip("|").split("|")] for row in table)
    most = {run: SIGNS.RUNS.controls().registered_run(run).admit_while_at_most_usd for run in SIGNS.SAME_TASKS}
    lines = [SIGNS.P2.two_dp(Fraction(usd) / len(SIGNS._registered_order(run, REPO_ROOT))) for run, usd in most.items()]
    share = f"More than {int(SIGNS.SHARE_ABOVE_IN_A_REST_RUN * 100)}% of the attempts, and at least {SIGNS.LEAST_LOST}"
    assert said.pop("Cost").startswith(
        f"From the {SIGNS.COST_FROM}th task started on: more than {lines[0]} (exp061) or {lines[1]} (exp062) booked "
        "dollars per task started. ")
    times = {meter: f"{float(value):g}" for meter, value in SIGNS.EXPECTED.items()}
    assert times == {"new_input": "0.7", "cached_input": "1", "output": "1"}
    assert said.pop("Tokens") == (
        f"gpt-6.2-astra's average is more than {float(SIGNS.TIMES_OFF)} times above or below what we expect, for new "
        "input, cached input or output. We expect gpt-6-astra's average on the same tasks, x 0.7 for new input and as "
        "it is for the two others")
    assert said == {
        "Time": f"More than {float(SIGNS.TIMES_OFF)} times gpt-6-astra's minutes per attempt on the same tasks",
        "Our 30-minute limit": share, "All of the model's losses": share,
        "Azure's losses, our setup's with them":
            f"{SIGNS.AZURE_IN_TEN_MINUTES} within {SIGNS.P2.AZURE_CLUSTER_SECONDS // 60} minutes of each other, or "
            f"{SIGNS.AZURE_IN_A_REST_RUN} in a run",
        "Attempts that reported no tokens": f"More than {SIGNS.WITHOUT_TOKENS} in a run",
        "Content filter": f"{SIGNS.FILTERED} in any {SIGNS.FILTER_WINDOW} tasks in a row",
        "A failure without a named cause, another model, a sub-agent, a task refused by our cost check": "Any case"}
    assert (SIGNS.LEAST_TASKS, "at least five" in text) == (5, True)


def test_a_quiet_run_meets_no_sign_from_the_records_from_the_logs_and_from_both(root):
    parts = [answered(16), [Try(place) for place in range(16, 31)]]
    whole = read(root, parts)
    assert readings(whole) == [NOT_MET] * 12 and (whole["met"], whole["cannot_be_read"]) == ([], [])
    assert (whole["parts"], whole["tasks_started"], whole["attempts"]) == (list(PARTS[:2]), 31, 31)
    assert [entry["value"] for entry in whole["signs"]][:5] == [
        "3.00 (93.00 for 31 tasks)", "new input 81,000, cached input 1,143,000, output 40,000", "10.00 minutes",
        "0 of 31 attempts (0.0%)", "0 of 31 attempts (0.0%)"]
    assert readings(read(root, parts, logs=False)) == [NOT_MET] * 12
    # Without the parts' own records nobody can see another model.
    from_logs = read(root, parts, records=False)
    assert readings(from_logs) == [UNREADABLE if n == OTHER else NOT_MET for n in range(12)]
    assert from_logs["signs"][OTHER]["why"].startswith("the record of 2 of the 2 parts was not given")


# -- each sign, on its line and past it -----------------------------------------------


@pytest.mark.parametrize("dollars, reading", [("11.42000000", NOT_MET), ("11.42000001", MET)])
def test_cost(root, dollars, reading):
    document = read(root, [[Try(0, usd="0"), Try(1, usd=dollars)]])      # 5.71 per task, and a hair more
    assert document["signs"][COST]["reading"] == reading


@pytest.mark.parametrize("meter", range(3))
def test_tokens_per_task(root, meter):
    lowest, highest = list(SIGNS.TOKENS_OUTSIDE.values())[meter]
    for count, reading in ((lowest - 1, MET), (lowest, NOT_MET), (highest, NOT_MET), (highest + 1, MET)):
        tokens = [81_000, 1_143_000, 40_000]
        tokens[meter] = count
        for records in (True, False):                                    # from the record, and from the saved work
            document = read(root, [answered(2, tokens=tuple(tokens))], records=records)
            assert document["signs"][TOKENS]["reading"] == reading, (count, records)


def test_an_average_with_a_task_missing_is_only_a_lower_bound(root):
    silent = fails(2, made.BUSY, "turn_failed", basis="usage_unreported", tokens=None, usd="48.00000000")
    document = read(root, [[*answered(2), silent]])
    entry = document["signs"][TOKENS]
    assert entry["reading"] == UNREADABLE and entry["value"].endswith("(at least)")
    assert entry["why"] == f"{ORDER[2][:8]}: an attempt reported no tokens"
    # From the log and the saved work it reads the same. An attempt that never began has no tokens to report.
    assert read(root, [[*answered(2), silent]], records=False)["signs"][TOKENS] == entry
    idle = fails(2, "the Codex turn would not start: no", "turn_start_failed", basis="abandoned", tokens=None, usd="0")
    for records in (True, False):
        entry = read(root, [[*answered(2), idle]], records=records)["signs"][TOKENS]
        assert entry["reading"] == MET and entry["value"].startswith("new input 54,000, ")      # below 54,035
    # Above the band it is met whatever the third task used.
    high = (81_000, 1_143_000, 100_000)
    assert read(root, [[*answered(2, tokens=high), silent]])["signs"][TOKENS]["reading"] == MET
    # A sub-agent's tokens reach no record, so the count is a lower bound too.
    assert read(root, [[Try(0), Try(1, sub_agents=1)]])["signs"][TOKENS]["reading"] == UNREADABLE


@pytest.mark.parametrize("seconds, reading", [(1020.0, NOT_MET), (1020.1, MET)])
def test_time(root, seconds, reading):
    assert read(root, [answered(3, seconds=seconds)])["signs"][TIME]["reading"] == reading


def test_the_time_of_an_attempt_nobody_kept_lies_between_0_and_our_limit(root):
    # Step 2 keeps the time of a task's last attempt. Here one of ten attempts is an earlier one.
    def after_a_refusal(seconds: float) -> list[Try]:
        return [refused_for_rate(0, again=True), *answered(9, seconds=seconds)]

    for seconds, reading in ((900.0, NOT_MET), (1000.0, UNREADABLE), (1200.0, MET)):
        entry = read(root, [after_a_refusal(seconds)])["signs"][TIME]
        assert entry["reading"] == reading and entry["value"].endswith("over 9 of 10 attempts")


@pytest.mark.parametrize("attempts, reading", [(10, NOT_MET), (9, MET)])
@pytest.mark.parametrize("loss, signs", [
    (fails(0, made.OWN_LIMIT, "timeout", seconds=1800.9), (LIMIT, MODELS)),
    (fails(0, made.FILTERED, "content_filtered"), (MODELS,)),
    (Try(0, says=made.NO_FILE, files=0), (MODELS,)),
    (Try(0, files=0), (MODELS,)),                                        # step 2 calls it a success, with no file
])
def test_our_own_limit_and_all_of_the_models_losses(root, attempts, reading, loss, signs):
    parts = [[loss, *(Try(place) for place in range(1, attempts))]]
    for logs in (True, False):
        found = readings(read(root, parts, logs=logs))
        assert [found[number] for number in (LIMIT, MODELS)] == [
            reading if number in signs else NOT_MET for number in (LIMIT, MODELS)]


def test_a_failure_without_a_cause(root):
    assert readings(read(root, [answered(20)]))[NO_CAUSE] == NOT_MET
    room = [fails(0, made.NO_ROOM, "turn_failed"), *(Try(place) for place in range(1, 20))]
    document = read(root, [room])
    assert document["signs"][NO_CAUSE]["reading"] == MET
    assert document["to_name"] == [{
        **look_up(0, "not_azure", made.NO_ROOM), "logged_at": "2027-01-05T01:10:00.1234567Z",
        "log_line": document["lost_tasks"][0]["log_line"]}]
    # Without the log nobody can tell, and it counts as the model's.
    document = read(root, [room], logs=False)
    assert document["signs"][NO_CAUSE]["reading"] == UNREADABLE and document["to_look_up"] == [ORDER[0]]
    assert (document["lost_tasks"][0]["whose"], document["lost_tasks"][0]["how"]) == ("model", "not_looked_up")


@pytest.mark.parametrize("minutes, reading", [
    ((0, 5, 10), MET), ((0, 5, 10.02), NOT_MET),
    ((0, 30, 60, 90, 120, 150, 180), NOT_MET), ((0, 30, 60, 90, 120, 150, 180, 210), MET)])
def test_azures_losses(root, minutes, reading):
    # Our setup's failures are counted with Azure's (section 5).
    kinds = [(made.BROKEN, "transport_error"), ("the Codex runtime would not start: no memory", "runtime_start_failed")]
    lost = [fails(place, *kinds[place % 2], minute=minute) for place, minute in enumerate(minutes)]
    parts = [[*lost, *(Try(place, minute=300 + place) for place in range(len(lost), 45))]]
    for logs in (True, False):
        assert readings(read(root, parts, logs=logs))[AZURE] == reading


@pytest.mark.parametrize("minutes, reading", [
    (((0, 20), (21, 24), (25, 29)), MET),                                # the last attempts are 9 minutes apart
    (((0, 3), (4, 7), (8, 25)), NOT_MET),                                # and here only the first ones are
])
def test_a_loss_of_azures_counts_at_its_last_attempt(root, minutes, reading):
    lost = [step for place, (first, last) in enumerate(minutes)
            for step in (refused_for_rate(place, again=True, minute=first), refused_for_rate(place, minute=last))]
    parts = [[*lost, *(Try(place, minute=60 + place) for place in range(3, 20))]]
    for records in (True, False):
        assert readings(read(root, parts, records=records))[AZURE] == reading


def test_a_refusal_for_rate_that_only_its_status_code_shows(root):
    # The code is not in the log. The record and the saved work have the category that rests on it.
    parts = [[fails(0, made.BUSY, "rate_limited"), *(Try(place) for place in range(1, 12))]]
    for records in (True, False):
        (lost,) = read(root, parts, records=records)["lost_tasks"]
        assert (lost["whose"], lost["how"]) == ("azure", "azure")


def test_a_task_that_step_2_stops_trying_is_azures(root):
    def give_up(files) -> None:
        # Its wait for retries is spent: step 2 says so on a line of its own, and the ending follows there.
        files.logs[0] = files.logs[0].replace(" ✗ the Codex turn failed: exceeded", (
            " \nbatch-run\tStep 2a\t2027-01-05T01:00:00.1234567Z       ⏱️  rate_limited — not retried: this task's "
            "retry wait budget (600s) is spent ✗ the Codex turn failed: exceeded"))
        assert "⏱️" in files.logs[0]
    parts = [[refused_for_rate(0, again=True), refused_for_rate(0), *(Try(place) for place in range(1, 5))]]
    for records in (True, False):
        (lost,) = read(root, parts, records=records, edit=give_up)["lost_tasks"]
        assert (lost["whose"], lost["how"]) == ("azure", "azure")


def test_an_attempt_that_was_tried_again_and_answered_is_no_loss(root):
    refused = [*[refused_for_rate(0, again=True)] * 3, Try(0)]
    document = read(root, [[*refused, *(Try(place) for place in range(1, 30))]])
    assert (document["attempts"], document["tasks_started"], document["lost_tasks"]) == (33, 30, [])
    assert readings(document)[AZURE] == NOT_MET
    # They booked 48 each, though, and reported no tokens.
    assert (readings(document)[COST], readings(document)[NONE]) == (MET, MET)


@pytest.mark.parametrize("places, reading", [((0, 12, 24), MET), ((0, 12, 25), NOT_MET), ((3, 4), NOT_MET)])
def test_the_content_filter(root, places, reading):
    parts = [[fails(place, made.FILTERED, "content_filtered") if place in places else Try(place)
              for place in range(45)]]
    for records in (True, False):
        assert readings(read(root, parts, records=records))[FILTER] == reading


@pytest.mark.parametrize("name, dated, reading", [
    ("gpt-6.2-astra-2026-11-17", True, NOT_MET), ("gpt-6-astra", False, MET)])
def test_another_model(root, name, dated, reading):
    document = read(root, [[Try(0, reroute=(name, dated)), Try(1)]])
    assert readings(document)[OTHER] == reading
    assert document["signs"][OTHER]["cases"] == ([ORDER[0]] if reading == MET else [])


def test_a_report_of_a_model_that_cannot_be_read_is_not_a_no(root):
    def unreadable(files) -> None:
        files.records[0]["attempts"][0]["model_reroutes"] = {"count": 0, "unreadable": 1, "pairs": []}
    assert readings(read(root, [answered(2)], edit=unreadable))[OTHER] == UNREADABLE


def test_a_sub_agent(root):
    for logs, records in ((True, True), (True, False), (False, True)):
        assert readings(read(root, [answered(2)], logs=logs, records=records))[AGENT] == NOT_MET
        assert readings(read(root, [[Try(0), Try(1, sub_agents=1)]], logs=logs, records=records))[AGENT] == MET

    def blind(files) -> None:
        files.records[0]["attempts"][0]["request_sizes"] = None
    assert readings(read(root, [answered(2)], edit=blind))[AGENT] == UNREADABLE
    # Another attempt on the same task does not hide it.
    twice = [refused_for_rate(0, again=True, sub_agents=1), Try(0), Try(1)]
    assert read(root, [twice])["signs"][AGENT]["cases"] == [ORDER[0]]


def test_an_attempt_whose_booking_failed_cannot_say_whether_a_sub_agent_started(root):
    def failed(files) -> None:
        attempts = files.records[0]["attempts"]
        attempts[0] = {**{key: attempts[0][key] for key in ("task_id", "task_attempt", "at_utc", "admitted")},
                       "booking_error": "ValueError"}
        printed = "attempt 1: booking failed (ValueError); the next admission reads the ledger again"
        files.logs[0] = re.sub(r"attempt 1: booked .*? solve spend \S+", printed, files.logs[0], count=1)
    for records in (True, False):
        document = read(root, [answered(3)], records=records, edit=failed)
        assert (readings(document)[AGENT], readings(document)[NONE]) == (UNREADABLE, MET)
        assert document["signs"][AGENT]["why"].startswith(
            f"what was given does not say it for 1 of the attempts, {ORDER[0]} among them")

    # What that attempt booked is only in the part's total. The others still cannot add up to more than it.
    def too_much(files) -> None:
        failed(files)
        files.records[0]["attempts"][1]["booked_usd"] = "9.00000000"
    with pytest.raises(SystemExit, match="with 9.00000000 booked dollars, and its attempts add up to 12.00000000"):
        read(root, [answered(3)], logs=False, edit=too_much)


@pytest.mark.parametrize("basis, reading", [
    ("settled", NOT_MET), ("settled_partial", NOT_MET), ("abandoned", NOT_MET),
    ("usage_unreported", MET), ("settled_without_usage", MET), ("rate_limited_first_request", MET)])
def test_an_attempt_without_tokens(root, basis, reading):
    # An attempt that never began has none to report and books nothing.
    tokens = (81_000, 1_143_000, 40_000) if basis.startswith("settled") and reading == NOT_MET else None
    attempt = fails(0, made.BUSY, "turn_failed", basis=basis, tokens=tokens)
    for records in (True, False):
        assert readings(read(root, [[attempt, Try(1)]], records=records))[NONE] == reading


@pytest.mark.parametrize("code", ["usd_ceiling_reached", "sol_batch_context_window_mismatch"])
def test_our_cost_check(root, code):
    for records in (True, False):
        parts = [[*answered(40), *(not_started(place, code) for place in range(40, 45))]]
        document = read(root, parts, records=records)
        assert readings(document)[GATE] == MET and len(document["signs"][GATE]["cases"]) == 5
        assert {task["whose"] for task in document["lost_tasks"]} == {"nobody"}
        assert (document["tasks_started"], document["attempts"], readings(document)[COST]) == (40, 40, NOT_MET)


def test_a_task_that_azure_refused_and_our_cost_check_then_stopped_is_azures_loss(root):
    parts = [[*answered(10), refused_for_rate(10, again=True), not_started(10)]]
    (lost,) = read(root, parts)["lost_tasks"]
    assert (lost["whose"], lost["how"]) == ("azure", "cut_by_cost_check")


@pytest.mark.parametrize("last", [True, False])
def test_another_window_stops_the_run_although_no_sign_is_met(root, capsys, last):
    # Codex reports it on the last attempt of a part, so our check has refused no task yet.
    run = Made([answered(3), [Try(3)]])
    part = int(last)
    logs, records = [run.log(n) for n in range(2)], [run.record(n) for n in range(2)]
    logs[part] = logs[part].replace("window mismatch: no", "window mismatch: yes")
    records[part]["summary"]["window_mismatch"] = True
    argv = [RUN, "--repo-root", str(root), "--saved", str(made.write(root / "p.json", run.progress(2)))]
    for n in range(2):
        argv += ["--log", PARTS[n], str(made.write(root / f"{n}.log", logs[n])),
                 "--part-record", str(made.write(root / f"{n}.json", records[n]))]
    assert SIGNS.main(argv) == 3
    out = capsys.readouterr().out
    assert out.count(" | not met | ") == 12 and "Every sign was read" not in out
    assert "STOP AND ASK THE OWNER: Codex reported another context window" in out


# -- time-outs, and what only the log says ----------------------------------------------


def test_a_time_out_is_the_models_until_it_is_named(root):
    cut = fails(3, made.TIMED_OUT, "timeout", seconds=1212.0)
    parts = [[*answered(3), cut, *(Try(place) for place in range(4, 20))]]
    document = read(root, parts)
    assert (document["lost_tasks"][0]["whose"], document["lost_tasks"][0]["how"]) == ("model", "unnamed_timeout")
    assert readings(document)[MODELS] == readings(document)[LIMIT] == NOT_MET     # 1 of 20; and it is not our own limit
    (entry,) = document["to_name"]
    assert (entry["verdict"], entry["run_id"], entry["task_id"]) == ("azure_timeout", PARTS[0], ORDER[3])
    made.write_list(root, entry)
    document = read(root, parts)
    assert (document["lost_tasks"][0]["whose"], document["to_name"]) == ("azure", [])


def test_a_time_out_nobody_named_leaves_azures_sign_open_when_it_would_decide_it(root):
    lost = [fails(0, made.BROKEN, "transport_error", minute=0), fails(1, made.BROKEN, "transport_error", minute=4),
            fails(2, made.TIMED_OUT, "timeout", minute=8, seconds=240.0)]
    parts = [[*lost, *(Try(place, minute=60 + place) for place in range(3, 40))]]
    document = read(root, parts)
    assert readings(document)[AZURE] == UNREADABLE and "name them" in document["signs"][AZURE]["why"]
    made.write_list(root, *document["to_name"])
    assert readings(read(root, parts))[AZURE] == MET


def test_our_own_limit_is_not_a_time_out_of_azures(root):
    parts = [[fails(0, made.OWN_LIMIT, "timeout", seconds=1800.9), *(Try(place) for place in range(1, 20))]]
    assert read(root, parts)["to_name"] == []
    made.write_list(root, look_up(0, "azure_timeout", made.TIMED_OUT))
    with pytest.raises(SystemExit, match="only one that ended before the run's own limit of 1800 s is Azure's"):
        read(root, parts)
    # From the record alone a time-out may be either, and the sign says so.
    made.write_list(root)
    found = readings(read(root, [[parts[0][0], Try(1)]], logs=False, saved=False))
    assert (found[LIMIT], found[TIME]) == (UNREADABLE, UNREADABLE)


@pytest.mark.parametrize("says, how", [(made.TIMED_OUT, "timeout"), (made.HTTP_408, "turn_failed"),
                                       (made.HTTP_408_TIMED_OUT, "timeout")])
def test_a_request_that_timed_out_after_our_limit_is_the_models(root, says, how):
    parts = [[fails(0, says, how, seconds=1800.0), *(Try(place) for place in range(1, 20))]]
    document = read(root, parts)
    assert (document["lost_tasks"][0]["how"], document["to_name"], document["to_look_up"]) == ("own_limit", [], [])
    assert document["no_entry"] == {ORDER[0]: "it ran 1800 s, and section 5 counts a time-out that reached our own "
                                              "limit of 1800 s as the model's"}
    made.write_list(root, look_up(0, "azure_timeout", says))
    with pytest.raises(SystemExit, match="only one that ended before the run's own limit of 1800 s is Azure's"):
        read(root, parts)


@pytest.mark.parametrize("says, category, whose, how, verdict, named", [
    (made.BUSY, "turn_failed", "azure", "azure", "azure_fault", "azure"),
    (made.AT_CAPACITY, "turn_failed", "azure", "azure", "azure_fault", "azure"),
    # The word in the record is the one for our own limit. An HTTP 5xx is Azure's whenever it came.
    (made.HTTP_504, "timeout", "azure", "azure", "azure_fault", "azure"),
    (made.HTTP_504.replace("The request timed out.", "Permission denied."), "permission_error", "azure", "azure",
     "azure_fault", "azure"),
    (made.TIMED_OUT, "timeout", "model", "unnamed_timeout", "azure_timeout", "azure_timeout"),
    (made.HTTP_408, "turn_failed", "model", "unnamed_timeout", "azure_timeout", "azure_timeout"),
    (made.HTTP_408_TIMED_OUT, "timeout", "model", "unnamed_timeout", "azure_timeout", "azure_timeout"),
    (made.HTTP_400, "turn_failed", "setup", "setup_refusal", "our_setup", "setup_refusal"),
    (made.HTTP_401, "turn_failed", "setup", "setup_refusal", "our_setup", "setup_refusal"),
    # A refusal of a setting that only has the name of the output limit in it.
    (made.HTTP_400.replace("max is not supported", "Unsupported parameter: 'max_output_tokens'"), "turn_failed",
     "setup", "setup_refusal", "our_setup", "setup_refusal"),
    (made.HTTP_403, "permission_error", "setup", "setup_refusal", "our_setup", "setup_refusal"),
    # A 400 that is about the prompt is not about our settings, so the owner is asked.
    (made.HTTP_400_PROMPT, "turn_failed", "model", "no_cause", "not_azure", "no_cause"),
    (made.NO_ROOM, "turn_failed", "model", "no_cause", "not_azure", "no_cause"),
    ("the Codex turn failed: the sandbox timed out", "timeout", "model", "no_cause", "not_azure", "no_cause"),
    # A reply that reached the model's own output limit. The words of a broken connection stand before it.
    ("the Codex turn failed: stream disconnected before completion: Incomplete response returned, reason: "
     "max_output_tokens", "turn_failed", "model", "no_cause", "not_azure", "no_cause"),
    ("the Codex turn failed: Permission denied (os error 13)", "permission_error", "model", "no_cause", "not_azure",
     "no_cause"),
    (made.RUNNER_ERROR, None, "model", "no_cause", "not_azure", "no_cause"),
    # Our own code can use Azure's words. Only the words of a failed turn are read as Azure's.
    ("Executor error (codex_foundry): Transport error: broken pipe", None, "model", "no_cause", "not_azure",
     "no_cause"),
])
def test_what_the_log_says_of_a_failure_without_a_cause(root, says, category, whose, how, verdict, named):
    parts = [[fails(0, says, category), *(Try(place) for place in range(1, 12))]]
    for records in (True, False):
        document = read(root, parts, records=records)
        (lost,) = document["lost_tasks"]
        assert (lost["whose"], lost["how"]) == (whose, how)
        (entry,) = document["to_name"]
        assert entry["verdict"] == verdict and "://" not in entry["log_line"] and "\n" not in entry["log_line"]
        assert entry["log_line"].startswith(f"[sol-batch] {ORDER[0][:8]} attempt 1: booked 7.00000000 (settled_part")
        assert entry["log_line"].endswith(", mem=210MB")
        assert readings(document)[NO_CAUSE] == (MET if how == "no_cause" else NOT_MET)
    # The reader of the list takes every entry as it was printed, and the loss is then named.
    made.write_list(root, entry)
    for logs, records in ((True, True), (True, False), (False, True)):
        document = read(root, parts, logs=logs, records=records)
        assert (document["lost_tasks"][0]["how"], document["to_name"]) == (named, []), (logs, records)


def test_the_published_list_says_what_this_script_reads_in_its_lines():
    for entry in json.loads((REPO_ROOT / "docs/astra-lost-tasks.json").read_text("utf-8"))["tasks"]:
        said = SIGNS._MEMORY.sub("", entry["log_line"].split("✗ ", 1)[1]).strip()
        assert SIGNS.verdict_of(said) == entry["verdict"], entry["task_id"]
        assert SIGNS.public(entry["log_line"]) == entry["log_line"], entry["task_id"]


def test_an_entry_that_the_reader_of_the_list_would_refuse_is_not_printed(root):
    # Our setup's verdict is for gpt-6.2-astra's runs only, and exp050 is gpt-6-astra's.
    row = {"task_id": ORDER[20], "task_attempt": 1, "admitted": True, "at_utc": "2026-12-20T00:00:00Z",
           "success": False, "error_category": "turn_failed", "said": made.HTTP_401, "log_at": "2026-12-20T00:00:00Z",
           "log_line": SIGNS.public(f"[sol-batch] {ORDER[20][:8]} attempt 1: booked 7.0 ✗ {made.HTTP_401}")}
    ended = SIGNS.how_it_ended("exp050_astra_ext25", "1", [row], None, None, 1800)
    assert ended.add is None and "our_setup is docs/astra62-preregistration.md's rule" in ended.no_entry


# Which inputs were given -> the sign and the loss, for each way in which an attempt leaves no category.
WITH_LOG = [(True, True, True), (True, False, True), (True, True, False), (True, False, False)]


@pytest.mark.parametrize("attempt, record_and_saved, record_only", [
    (fails(0, made.RUNNER_ERROR, None), (UNREADABLE, "not_looked_up"), (UNREADABLE, "not_looked_up")),
    (not_saved(0), (UNREADABLE, "not_looked_up"), (UNREADABLE, None)),
    (Try(0, says=made.NO_FILE, files=0), (NOT_MET, "no_file"), (UNREADABLE, None)),
    (Try(0, files=0), (NOT_MET, "no_file"), (UNREADABLE, None)),
], ids=["the runner raised", "step 2 failed on the answer", "no file, an error", "no file, a success"])
def test_a_failure_without_a_category_is_not_an_answer_without_files(root, attempt, record_and_saved, record_only):
    parts = [[attempt, *(Try(place) for place in range(1, 20))]]
    failed = attempt.says not in (None, made.NO_FILE)
    expected = {**dict.fromkeys(WITH_LOG, (MET, "no_cause") if failed else (NOT_MET, "no_file")),
                (False, True, True): record_and_saved, (False, True, False): record_only}
    for (logs, records, saved), (reading, how) in expected.items():
        document = read(root, parts, logs=logs, records=records, saved=saved)
        given = (logs, records, saved)
        assert readings(document)[NO_CAUSE] == reading, given
        assert [task["how"] for task in document["lost_tasks"]] == ([] if how is None else [how]), given
        # What the log says goes on the list, and without the log somebody has to look.
        assert [entry["verdict"] for entry in document["to_name"]] == ["not_azure"] * (logs and failed), given
        assert document["to_look_up"] == [ORDER[0]] * (how == "not_looked_up"), given


def test_the_entry_leaves_out_ids_and_addresses():
    said = ("the principal 0f1e2d3c-0000-4000-8000-123456789abc may not, see https://a-resource.example.test/x "
            "now, url: https://a-resource.example.test/y, mem=1MB")
    assert SIGNS.public(said) == "the principal <id> may not, see <address> now, mem=1MB"


# -- missing inputs, and inputs that do not fit ---------------------------------------


def test_what_is_missing_cannot_be_read(root):
    parts = [[*answered(10), fails(10, made.BUSY, "turn_failed")]]
    only_log = readings(read(root, parts, records=False, saved=False))
    assert [n for n, reading in enumerate(only_log) if reading == UNREADABLE] == [TOKENS, TIME, OTHER]
    only_record = readings(read(root, parts, logs=False, saved=False))
    # No files, no times and no words: the shares and the causes stay open. Dollars and tokens are there.
    assert [n for n, reading in enumerate(only_record) if reading == UNREADABLE] == [TIME, MODELS, NO_CAUSE]
    assert MET not in only_log + only_record


def test_a_record_that_is_not_there_yet_leaves_only_its_signs_open(root):
    run = Made([answered(3), [Try(3), Try(4)]])
    logs = [(PARTS[n], made.write(root / f"{n}.log", run.log(n))) for n in range(2)]
    record = made.write(root / "0.json", run.record(0))
    saved = made.write(root / "progress.json", run.progress(2))
    document = SIGNS.build(SIGNS.so_far(RUN, logs, [record], [saved], root))
    assert (document["cannot_be_read"], document["parts_with_their_own_record"]) == (["Another model answered"], 1)


# What is lost from a log or a record leaves no trace of its own, only in what the part counted when it closed.
BOOKED = ("booked {} (settled_partial); app-server window 1000000; last request input tokens 62670; tier short at "
          "62670; solve spend 14.0")
LOSSES_OF_AZURE = [*(fails(place, made.BROKEN, "transport_error", minute=40 + 2 * place) for place in range(3)),
                   *(Try(place, minute=60 + place) for place in range(3, 16)), not_started(16)]


def _in_the_log(old: str, new: str):
    def change(files) -> None:
        assert files.logs[0].count(old) == 1
        files.logs[0] = files.logs[0].replace(old, new)
    return change


@pytest.mark.parametrize("from_log, change, message", [
    (True, _in_the_log(f"{ORDER[1][:8]} attempt 1: booked", f"{ORDER[1][:8]} attempt 1: \nbooked"),
     "closed with 16 attempts admitted, 1 refused and 60.00000000 booked dollars, and 15 admitted and 1 refused are"),
    (True, _in_the_log("; nothing was started", ""), "and 16 admitted and 0 refused are in it"),
    (True, _in_the_log(BOOKED.format("7.00000000"), BOOKED.format("6.00000000")),
     "closed with 60.00000000 booked dollars, and its attempts add up to 59.00000000"),
    (False, lambda f: f.records[0]["attempts"].pop(1), "and 15 admitted and 1 refused are in it"),
    (False, lambda f: f.records[0]["attempts"].pop(), "and 16 admitted and 0 refused are in it"),
    (False, lambda f: f.records[0]["attempts"].insert(1, f.records[0]["attempts"][1]), "and 17 admitted and 1 refused"),
    (False, lambda f: f.records[0]["attempts"][1].update(booked_usd="8.00000000"), "add up to 61.00000000"),
    (False, lambda f: f.records[0]["summary"].pop("attempts_admitted"), "closed with None attempts admitted"),
    (False, lambda f: f.records[0]["summary"].pop("this_leg_spend_usd"), "and None booked dollars"),
])
def test_a_log_or_a_record_that_is_not_whole_is_refused(root, from_log, change, message):
    given = {"logs": from_log, "records": not from_log}
    whole = readings(read(root, [LOSSES_OF_AZURE], saved=False, **given))
    assert (whole[AZURE], whole[GATE]) == (MET, MET)
    for saved in (True, False):
        with pytest.raises(SystemExit, match="is not whole: it .*" + re.escape(message)):
            read(root, [LOSSES_OF_AZURE], saved=saved, edit=change, **given)


def test_after_the_last_part_the_answers_and_the_last_saved_work_hold_every_token_count(root):
    run = Made([answered(20), [Try(place) for place in range(20, 45)]])
    logs = [(PARTS[n], made.write(root / f"{n}.log", run.log(n))) for n in range(2)]
    report = made.write(root / "self_report.json", run.self_report())
    saved = made.write(root / "progress.json", run.progress(1))
    alone = SIGNS.build(SIGNS.so_far(RUN, logs, [], [report], root))["signs"][TOKENS]
    assert alone["reading"] == UNREADABLE and "20 tasks have no tokens" in alone["why"]
    assert SIGNS.build(SIGNS.so_far(RUN, logs, [], [saved, report], root))["signs"][TOKENS]["reading"] == NOT_MET


@pytest.mark.parametrize("change, message", [
    (lambda f: f.logs.__setitem__(0, f.logs[0].replace(RUN, "exp050_astra_ext25")),
     "is not a solve of exp060_a62_head45"),
    (lambda f: f.logs.__setitem__(1, f.logs[1].split("leg closed")[0]), 'has no "leg closed" line'),
    (lambda f: f.logs.pop(0) and f.records.clear(), "starts after 9.00000000 booked dollars"),
    (lambda f: f.logs.__setitem__(0, re.sub(r"\t2027\S+ ", "\t", f.logs[0])), "has no time on"),
    (lambda f: f.logs.__setitem__(1, f.logs[1].replace(ORDER[3][:8], "ffffffff")), "which is not one of"),
    (lambda f: f.logs.__setitem__(1, f.logs[1].replace("booked 3.00000000", "booked 2.00000000")), "is not whole"),
    (lambda f: f.logs.__setitem__(1, f.logs[1].replace(ORDER[3][:8], ORDER[5][:8])), "do not show the same attempts"),
    (lambda f: f.records[1]["summary"].update(solve_spend_usd="16.00000000"), "do not show the same attempts"),
    (lambda f: f.records.pop(0), "starts after earlier relay legs"),
    (lambda f: f.records[1].update(summary=None), "was never closed"),
    (lambda f: f.records[1]["header"]["catalog"].update(sha256="0" * 64), "catalog.sha256"),
    (lambda f: f.records[1]["header"]["requested"].update(reasoning_effort="high"), "requested.reasoning_effort"),
    (lambda f: f.progress.update(experiment_id="exp061_a62_rest88"), "is not exp060_a62_head45's saved work"),
    (lambda f: f.progress["results"].reverse(), "is not exp060_a62_head45's saved work"),
    (lambda f: f.progress["results"].__setitem__(9, {**f.progress["results"][0], "task_id": ORDER[9]}),
     "no log or record given shows an attempt on it"),
    (lambda f: f.progress["results"][0]["observability"].update(error_category="timeout"), None),
    (lambda f: f.progress["results"][0]["observability"]["runner_evidence"]["observation"].update(run_id="1"),
     "does not show the attempt"),
])
def test_inputs_that_do_not_fit_are_refused(root, change, message):
    parts = [answered(3), [Try(3), Try(4)]]
    if message is None:                                                  # the attempt itself recorded no failure
        assert readings(read(root, parts, edit=change)) == [NOT_MET] * 12
        return
    with pytest.raises(SystemExit, match=re.escape(message)):
        read(root, parts, edit=change)


def test_a_task_on_the_list_that_handed_in_files_is_refused(root):
    made.write_list(root, look_up(1, "azure_fault", made.BUSY))
    with pytest.raises(SystemExit, match=f"names {ORDER[1]}, and it handed in files"):
        read(root, [answered(3)])
    assert readings(read(root, [answered(1)])) == [NOT_MET] * 12         # it is on the list, and still to come


def test_a_run_needs_its_name_and_its_inputs(root):
    with pytest.raises(SystemExit, match="give each part's job log"):
        SIGNS.so_far(RUN, [], [], [], root)
    with pytest.raises(SystemExit, match="exp999_nothing is not registered"):
        SIGNS.so_far("exp999_nothing", [], [], [], root)


# -- the command, December's runs, and the code that prints the log --------------------------


def test_the_command(root, capsys, tmp_path):
    run = Made([answered(3)])
    argv = [RUN, "--repo-root", str(root), "--log", PARTS[0], str(made.write(root / "a.log", run.log(0, gh=False))),
            "--part-record", str(made.write(root / "a.json", run.record(0))),
            "--saved", str(made.write(root / "p.json", run.progress(1))), "--json", str(tmp_path / "out.json")]
    assert SIGNS.main(argv) == 0
    out = capsys.readouterr().out
    assert "Every sign was read and none is met." in out and out.count(" | not met | ") == 12
    assert json.loads((tmp_path / "out.json").read_text("utf-8"))["schema_version"] == "stop-signs-v1"
    assert SIGNS.main(argv[:3] + argv[3:6]) == 3
    assert "NOT CLEAR, cannot be read: Tokens per task, Time, Another model answered" in capsys.readouterr().out


def test_decembers_committed_records_give_its_published_figures(capsys):
    assert SIGNS.main(["exp050_astra_ext25"]) == 0
    out = capsys.readouterr().out
    # docs/astra-preregistration-amendment-8.md: mean 4.73, 11.63 minutes, 1,140,469 cached input, 61f546a8 lost.
    for piece in ("4.73 (118.14 for 25 tasks)", "11.63 minutes", "cached input 1,140,469",
                  "61f546a8-c374-467f-95cc-d0d9b5656eb6",
                  "The lines were set for exp060_a62_head45, not for exp050_astra_ext25."):
        assert piece in out


def test_the_log_lines_are_the_ones_the_code_prints(capsys, tmp_path):
    controls = made._registry()
    row = {"run_id": "r", "call_id": "c", "state": controls.STATE_SETTLED, "input_tokens": 1_224_000,
           "cached_input_tokens": 1_143_000, "output_tokens": 40_000, "reasoning_tokens": 0}
    calls: dict[str, list] = {}
    ledger = SimpleNamespace(run_id="r", task_ids=lambda: list(calls), calls_for=lambda task: calls.get(task, []))
    run = controls.RUNS[RUN]
    session = controls.SolBatchSession(
        run=run, ledger=ledger, rates=controls.load_booking_rates(run.booking_basis), record_path=tmp_path / "r.json",
        seed_usd=Decimal(0), prior_legs_usd=Decimal(0), window_mismatch=False, header={})
    calls[ORDER[0]] = [row]
    session.book_attempt(task_id=ORDER[0], before=frozenset(), decision={}, result={"success": True}, usage=None)
    session.record_refusal(ORDER[1], "usd_ceiling_reached", {})
    session.finish()
    printed = f"2027-01-05T01:00:00.1234567Z    [sol-batch] controls on for {RUN} (owner)\n" + "".join(
        f"2027-01-05T01:00:0{n}.1234567Z {line}\n" for n, line in enumerate(capsys.readouterr().out.split("\n")))
    part = SIGNS.read_log(RUN, "1", printed, {task[:8]: task for task in ORDER})
    booked = Decimal(session.attempts[0]["booked_usd"])
    assert [(entry["task_id"], entry["admitted"], entry["refusal"], entry["basis"]) for entry in part["rows"]] == [
        (ORDER[0], True, None, "settled"), (ORDER[1], False, "usd_ceiling_reached", "")]
    assert (part["spent"], Decimal(part["rows"][0]["booked_usd"]), part["before"]) == (booked, booked, 0)
    # What step 2 and the runner add to those lines.
    step2 = (REPO_ROOT / "batch-runner/step2_run_inference.py").read_text("utf-8")
    for piece in ('print(f"✓ ({latency:.0f}ms, {file_count} files',
                  "print(f\"✗ {result.get('error', 'Unknown')}{mem_str}\")",
                  'mem_str = f", mem={mem_mb:.0f}MB"', 'print(f"\\n      ⏳ {category} — attempt {infra_attempt + 1}"',
                  f'"error": "{SIGNS.NO_FILE}"'):
        assert piece in step2, piece
    runner = (REPO_ROOT / "batch-runner/core/codex_runner.py").read_text("utf-8")
    for words in (*SIGNS.ENDINGS, SIGNS.FAILED_TURN):
        assert f'f"{words}{{' in runner, words


# -- exp060's lines stay exp060's -------------------------------------------------------------


def test_exp060s_published_readings_stay_as_they_are(capsys):
    assert SIGNS.main([RUN]) == 0
    out = capsys.readouterr().out
    read = SIGNS.build(SIGNS.so_far(RUN, [], [], []))
    # batch-runner/docs/run_records/astra62_head45_readout_20261224: after the last part none was met.
    assert [(entry["value"], entry["line"], entry["reading"]) for entry in read["signs"]] == [
        ("2.93 (131.71 for 45 tasks)", "more than 5.71 booked dollars per task started", NOT_MET),
        ("new input 54,455, cached input 1,001,089, output 38,911",
         "outside new input 54,035 to 121,579, cached input 762,210 to 1,714,973, output 26,901 to 60,527", NOT_MET),
        ("11.21 minutes", "more than 17 minutes per attempt on average", NOT_MET),
        ("0 of 45 attempts (0.0%)", "more than 10% of the attempts", NOT_MET),
        ("1 of 45 attempts (2.2%)", "more than 10% of the attempts", NOT_MET),
        ("none", "any case", NOT_MET),
        ("1 in all, no 3 within 10 minutes", "3 within 10 minutes of each other, or 8 in all", NOT_MET),
        ("1 in all, at most 1 in 25 tasks in a row", "3 in any 25 tasks in a row", NOT_MET),
        *[("none", "any case", NOT_MET)] * 4]
    assert set(read) == {
        "schema_version", "rules", "run", "parts", "parts_with_their_own_record", "tasks_started", "tasks_listed",
        "attempts", "signs", "another_window", "met", "cannot_be_read", "lost_tasks", "to_name", "to_look_up",
        "no_entry", "notes"}
    assert "== Signs of docs/astra62-preregistration.md, section 7\n" in out and "gpt-6-astra" not in out
    assert out.endswith("\nEvery sign was read and none is met.\n")


def test_exp060s_first_part_still_meets_the_sign_that_amendment_1_is_about():
    first = SIGNS.RUNS.part_records(RUN, REPO_ROOT)[0]
    read = SIGNS.build(SIGNS.so_far(RUN, [], [first], []))
    assert (read["tasks_started"], read["met"]) == (14, ["Tokens per task"])
    assert read["signs"][TOKENS]["value"] == "new input 53,505, cached input 908,672, output 42,018"


# -- the other 175 tasks ----------------------------------------------------------------------

FIRST, SECOND = "exp061_a62_rest88", "exp062_a62_rest87"
#: Each run's ceiling and what is kept of it for the judging, by the plan. Both solve budgets are 515.
MONEY = {FIRST: ("755", "240"), SECOND: ("745", "230")}


class Rest:
    """A made-up solve of one of the two runs, registered for a test, beside the real figures of gpt-6-astra."""

    def __init__(self, run: str, root: Path, monkeypatch) -> None:
        self.run, self.root = run, root
        astra = SIGNS.SAME_TASKS[run]
        experiments = root / "batch-runner/experiments"
        experiments.unlink()
        experiments.mkdir()
        for path in (REPO_ROOT / "batch-runner/experiments").glob("*.yaml"):
            if path.name != f"{run}.yaml":
                (experiments / path.name).symlink_to(path)
        self.order = yaml.safe_load((experiments / f"{astra}.yaml").read_text("utf-8"))["data"]["filter"]["task_ids"]
        self.list_tasks(self.order)
        self.controls = made._registry()
        self.monkeypatch = monkeypatch
        ceiling, grading = map(Decimal, MONEY[run])
        self.register(dataclasses.replace(
            self.controls.RUNS[RUN], experiment_id=run, task_count=len(self.order), ceiling_usd=ceiling,
            ordered_task_ids_sha256=self.controls.RUNS[astra].ordered_task_ids_sha256, grading_reserve_usd=grading))
        # astra62_run.py makes up exp060. A copy of it makes up this run.
        spec = importlib.util.spec_from_file_location(f"astra62_run_{run}", made.__file__)
        self.made = importlib.util.module_from_spec(spec)
        monkeypatch.setitem(sys.modules, spec.name, self.made)
        spec.loader.exec_module(self.made)
        self.made.RUN, self.made.ORDER = run, self.order
        self.beside = SIGNS.beside(run, self.order, root)
        #: The places of the tasks that gpt-6-astra finished with whole counts, and of the others.
        self.finished = [place for place, task in enumerate(self.order) if task in self.beside.tokens]
        self.lost = [place for place, task in enumerate(self.order) if task not in self.beside.tokens]

    def register(self, entry) -> None:
        self.entry = entry
        self.monkeypatch.setattr(self.controls, "RUNS", MappingProxyType({**self.controls.RUNS, self.run: entry}))

    def list_tasks(self, order: list[str]) -> None:
        (self.root / "batch-runner/experiments" / f"{self.run}.yaml").write_text(
            yaml.safe_dump({"data": {"filter": {"task_ids": order}}, "execution": {"timeout": 1800}}), "utf-8")

    def a_try(self, place: int, **changes):
        """An answer that used what we expect, and took as long as gpt-6-astra's."""
        theirs = self.beside.tokens.get(self.order[place])
        expected = (56_000, 900_000, 38_000) if theirs is None else tuple(
            round(theirs[meter] * times) for meter, times in SIGNS.EXPECTED.items())
        seconds = float(self.beside.minutes[self.order[place]] * 60)
        return self.made.Try(place, **{"tokens": expected, "seconds": seconds, **changes})

    def tries(self, places, **changes) -> list:
        return [self.a_try(place, **changes) for place in places]

    def fails(self, place: int, says: str, category: str | None, **changes):
        return self.made.fails(place, says, category, **changes)

    def inputs(self, parts: list[list]) -> list[str]:
        """The script's arguments for all parts, with every input."""
        run, folder = self.made.Made(parts), self.root.parent / "inputs"
        argv = [self.run, "--repo-root", str(self.root)]
        for number in range(len(parts)):
            record = run.record(number)
            if self.entry.ceiling_usd is not None:
                record["header"]["usd"]["ceiling"] = f"{self.entry.ceiling_usd:.8f}"
            argv += ["--log", PARTS[number], str(made.write(folder / f"{number}.log", run.log(number, run=self.run))),
                     "--part-record", str(made.write(folder / f"{number}.record.json", record))]
        return [*argv, "--saved", str(made.write(folder / "progress.json", run.progress(len(parts))))]

    def read(self, parts: list[list], *, without: str = "", lost_tasks: Path | None = None) -> dict:
        """The document over ``parts``; ``without`` names the inputs to leave out: logs, records or saved."""
        argv = self.inputs(parts)
        given = {flag: [argv[n + 1:n + 3] for n, word in enumerate(argv) if word == flag]
                 for flag in ("--log", "--part-record", "--saved")}
        return SIGNS.build(SIGNS.so_far(
            self.run, [] if "logs" in without else [(part, Path(path)) for part, path in given["--log"]],
            [] if "records" in without else [Path(path) for path, *_ in given["--part-record"]],
            [] if "saved" in without else [Path(path) for path, *_ in given["--saved"]], self.root, lost_tasks))


@pytest.fixture
def rest(root, monkeypatch):
    return lambda run=FIRST: Rest(run, root, monkeypatch)


def test_what_gpt_6_astra_used_on_the_same_tasks():
    # Its 220 are committed. Three tasks of the first run and four of the second have no whole count: it reached our
    # own limit on them, or the content filter stopped it. The two runs are registered with its lists.
    for run, whole, lost, averages, took in (
            (FIRST, 85, ["d025a41c", "3a4c347c", "5e2b6aab"], (71_944, 902_633, 37_708), "13.22"),
            (SECOND, 83, ["ef8719da", "e4f664ea", "1bff4551", "0e386e32"], (68_144, 819_632, 35_682), "10.37")):
        order = SIGNS._registered_order(run, REPO_ROOT)
        theirs = SIGNS.beside(run, order, REPO_ROOT)
        assert (len(theirs.tokens), [task[:8] for task in order if task not in theirs.tokens]) == (whole, lost)
        assert tuple(round(sum(task[meter] for task in theirs.tokens.values()) / whole)
                     for meter in SIGNS.EXPECTED) == averages
        assert SIGNS.P2.two_dp(sum(theirs.minutes.values()) / len(order)) == took


def test_a_task_that_azure_cut_off_stands_with_its_retry_run(rest):
    these = rest()
    folder = REPO_ROOT / SIGNS.RUNS.RECORDS / SIGNS.ASTRA_RECORD
    (retry,) = (folder / "controls_records").glob("exp056_astra_retry.*")
    again = {row["task_id"]: row for row in json.loads(retry.read_text("utf-8"))["attempts"]}
    rows = {row["task_id"]: row for row in json.loads((folder / "with_retry.json").read_text("utf-8"))["tasks"]}
    cut_off = [task for task in these.order if task in again]
    assert len(cut_off) == 9 and these.beside.again == set(cut_off)
    for task in cut_off:
        assert these.beside.tokens[task] == {
            "new_input": again[task]["input_tokens"] - again[task]["cached_input_tokens"],
            "cached_input": again[task]["cached_input_tokens"], "output": again[task]["output_tokens"]}
        assert rows[task]["stage"] == "exp056_astra_retry"
        assert these.beside.minutes[task] == Fraction(repr(rows[task]["solve_seconds"])) / 60


def test_a_run_with_other_tasks_than_gpt_6_astras_is_refused(rest):
    these = rest()
    other = [*these.order[1:], these.order[0]]
    these.list_tasks(other)
    these.register(dataclasses.replace(
        these.entry, ordered_task_ids_sha256=these.controls.ordered_task_ids_sha256(other)))
    these.made.ORDER = other
    with pytest.raises(SystemExit, match="does not have the tasks of exp052_astra_rest88 in their order"):
        these.read([[these.made.Try(place) for place in range(14)]])


def test_a_record_of_gpt_6_astra_that_lacks_the_time_of_a_task_is_refused(rest):
    these = rest()
    folder = these.root / SIGNS.RUNS.RECORDS / SIGNS.ASTRA_RECORD
    real = folder.resolve()
    folder.unlink()
    folder.mkdir()
    (folder / "controls_records").symlink_to(real / "controls_records")
    times = json.loads((real / "with_retry.json").read_text("utf-8"))
    times["tasks"] = [row for row in times["tasks"] if row["task_id"] != these.order[3]]
    made.write(folder / "with_retry.json", times)
    with pytest.raises(SystemExit, match=f"no time of exp052_astra_rest88 or exp056_astra_retry for {these.order[3]}"):
        SIGNS.beside(FIRST, these.order, these.root)


@pytest.mark.parametrize("run", [FIRST, SECOND])
def test_a_quiet_part_of_the_other_175_and_what_it_was_compared_with(rest, capsys, run):
    these = rest(run)
    argv = these.inputs([these.tries(range(14))])
    assert SIGNS.main(argv) == 0
    out = capsys.readouterr().out
    assert out.count(" | not met ") == 11 and out.count(" | not read yet | ") == 1
    assert "Every sign that is due was read and none is met. Not read yet: Cost\n" in out
    assert ("== Signs of docs/astra62-preregistration.md, section 7, with the lines of "
            "docs/astra62-preregistration-amendment-2.md\n") in out
    assert "The lines were set for" not in out
    document = these.read([these.tries(range(14))])
    assert readings(document) == [SIGNS.NOT_YET] + [NOT_MET] * 11
    # How many tasks, both averages and the line.
    whole = [these.order[place] for place in these.finished if place < 14]
    new = sum(these.beside.tokens[task]["new_input"] for task in whole) / len(whole)
    # Azure cut off two of the 14 in exp052 and one in exp053. They stand here with the retry run.
    astra = f"{SIGNS.SAME_TASKS[run]} ({2 if run == FIRST else 1} of them with its retry run, exp056_astra_retry)"
    assert (f"- Tokens per task compares {len(whole)} of the 14 tasks started, which both finished with whole counts, "
            f"with {astra}.\n    new input: {new * 0.7:,.0f}, beside gpt-6-astra's {new:,.0f}. We expect "
            f"{new * 0.7:,.0f} (x 0.7). The lines are {new * 0.7 / 1.5:,.0f} and {new * 0.7 * 1.5:,.0f}\n") in out
    took = float(sum(these.beside.minutes[task] for task in these.order[:14]) / 14)
    assert (f"- Time compares every attempt on the 14 tasks started, with {astra}.\n    {took:.2f} minutes, beside "
            f"gpt-6-astra's {took:.2f}. The line is 1.5 times that: {took * 1.5:.2f}\n") in out
    assert document["signs"][TOKENS]["compared"]["tasks"] == len(whole)


@pytest.mark.parametrize("run, dollars", [(FIRST, "233.50000000"), (SECOND, "236.18390804")])
def test_cost_is_read_from_half_way_on(rest, run, dollars):
    # (515 - 48) / 88 x 44 = 233.5, and (515 - 48) / 87 x 44 = 236.18390804597...
    these = rest(run)
    more = str(Decimal(dollars) + Decimal("0.00000001"))
    for tasks, usd, reading in ((43, "400", SIGNS.NOT_YET), (44, dollars, NOT_MET), (44, more, MET),
                                (45, more, NOT_MET)):
        document = these.read([[*these.tries(range(1), usd=usd), *these.tries(range(1, tasks), usd="0")]])
        entry = document["signs"][COST]
        assert (entry["reading"], SIGNS.clear(document)) == (reading, reading != MET), tasks
        assert document["not_read_yet"] == (["Cost"] if tasks == 43 else [])
    assert entry["line"] == (f"from the 44th task started on: more than {'5.31' if run == FIRST else '5.37'} booked "
                             f"dollars per task started (467.00 for {len(these.order)})")


def test_the_cost_of_the_other_175_is_per_task_and_not_per_attempt(rest):
    # Azure refused the first one and answered then: 212 booked dollars for 44 tasks and 45 attempts, and 48 once. The
    # line is (467 - 48) / 88 = 4.76, and 212 / 45 would be 4.71.
    these = rest()
    steps = [these.made.refused_for_rate(0, again=True), these.a_try(0, usd="212"), *these.tries(range(1, 44), usd="0")]
    entry = these.read([steps])["signs"][COST]
    assert (entry["reading"], entry["value"]) == (
        MET, "4.82 (212.00 for 44 tasks), and 48.00 once for 1 attempt without tokens")


@pytest.mark.parametrize("run, line", [(FIRST, "3.67"), (SECOND, "3.71")])
def test_a_booking_without_tokens_counts_once_and_not_in_the_pace(rest, run, line):
    # Azure refused three first requests, at 48 each: (467 - 144) / 88 x 44 = 161.5, and (467 - 144) / 87 x 44 = 163.35...
    these = rest(run)
    left = Fraction(467 - 144, len(these.order)) * 44
    below = Decimal(floor(left * 10**8)) / 10**8
    refusals = [dataclasses.replace(step, minute=60 * number)
                for number, step in enumerate(refused_as_busy(these, (0, 1, 2)))]
    for usd, reading in ((below + Decimal("0.00000001"), MET), (below, NOT_MET)):
        steps = [*refusals, these.a_try(3, usd=f"{usd:.8f}", minute=600), *these.tries(range(4, 44), usd="0", minute=601)]
        for without in ("", "records", "logs"):
            entry = these.read([steps], without=without)["signs"][COST]
            assert entry["reading"] == reading, (usd, without)
    assert entry["value"] == (f"{line} ({SIGNS.P2.two_dp(usd)} for 44 tasks), and 144.00 once for 3 attempts without "
                              "tokens")
    assert entry["line"] == (f"from the 44th task started on: more than {line} booked dollars per task started (467.00 "
                             f"less 144.00 for {len(these.order)})")


def test_a_booking_that_failed_does_not_break_the_reading(rest):
    # Such a row has no figure of its own in the record. What it was booked at is only in the part's total.
    these = rest()
    argv = these.inputs([these.tries(range(44), usd="5.00000000")])
    log, record = (Path(argv[argv.index(flag) + place]) for flag, place in (("--log", 2), ("--part-record", 1)))
    document = json.loads(record.read_text("utf-8"))
    first = document["attempts"][0]
    document["attempts"][0] = {**{key: first[key] for key in ("task_id", "task_attempt", "at_utc", "admitted")},
                               "booking_error": "ValueError"}
    made.write(record, document)
    printed = "attempt 1: booking failed (ValueError); the next admission reads the ledger again"
    made.write(log, re.sub(r"attempt 1: booked .*? solve spend \S+", printed, log.read_text("utf-8"), count=1))
    read = SIGNS.build(SIGNS.so_far(these.run, [(PARTS[0], log)], [record], [Path(argv[-1])], these.root))
    assert (read["signs"][COST]["reading"], read["signs"][COST]["value"]) == (NOT_MET, "5.00 (220.00 for 44 tasks)")
    assert (read["signs"][NONE]["value"], read["cannot_be_read"]) == ("1 case", ["A sub-agent started"])


def test_what_an_earlier_start_had_booked_counts_once(rest):
    # A fresh start carries it in prior_lineage_spend_usd. (467 - 134) / 88 = 3.784 is left for each task.
    these = rest()
    these.register(dataclasses.replace(these.entry, prior_lineage_spend_usd=Decimal(134)))
    for usd, reading in (("3.78000000", NOT_MET), ("3.79000000", MET)):
        argv = these.inputs([these.tries(range(44), usd=usd)])
        log = Path(argv[argv.index("--log") + 2])
        text = re.sub(r"(?<=solve spend )[\d.]+", lambda spent: f"{Decimal(spent.group()) + 134:.8f}",
                      log.read_text("utf-8"))
        made.write(log, text.replace("prior lineages 0.00000000", "prior lineages 134.00000000"))
        read = SIGNS.build(SIGNS.so_far(these.run, [(PARTS[0], log)], [], [Path(argv[-1])], these.root))
        assert read["signs"][COST]["reading"] == reading
    assert read["signs"][COST]["value"] == "3.79 (166.76 for 44 tasks), and 134.00 once for an earlier start"


def test_the_cost_line_moves_with_the_registered_money(rest):
    these = rest()
    parts = [these.tries(range(44), usd="4.00000000")]
    assert these.read(parts)["signs"][COST]["reading"] == NOT_MET
    these.register(dataclasses.replace(these.entry, ceiling_usd=Decimal("600")))
    entry = these.read(parts)["signs"][COST]
    assert (entry["reading"], "more than 3.55 booked dollars" in entry["line"]) == (MET, True)
    these.register(dataclasses.replace(these.entry, ceiling_usd=None, grading_reserve_usd=None))
    entry = these.read(parts, without="records")["signs"][COST]
    assert (entry["reading"], entry["why"]) == (UNREADABLE, f"no money is registered for {FIRST}")


@pytest.mark.parametrize("run", [FIRST, SECOND])
@pytest.mark.parametrize("meter, times", [("new_input", "0.7"), ("cached_input", "1"), ("output", "1")])
def test_tokens_beside_gpt_6_astras_on_the_same_tasks(rest, run, meter, times):
    these = rest(run)
    places = these.finished[:9]
    index = list(SIGNS.EXPECTED).index(meter)
    theirs = [these.beside.tokens[these.order[place]][meter] for place in places]
    expected = sum(theirs) * Fraction(times)

    def using(total: int) -> list:
        """The nine answers with ``total`` tokens of this meter between them, each its share."""
        counts = [int(Fraction(total * count, sum(theirs))) for count in theirs]
        counts[-1] += total - sum(counts)
        tries = these.tries(places)
        return [dataclasses.replace(step, tokens=(*step.tokens[:index], count, *step.tokens[index + 1:]))
                for step, count in zip(tries, counts)]

    lowest, highest = ceil(expected / Fraction("1.5")), floor(expected * Fraction("1.5"))
    for total, reading in ((lowest - 1, MET), (lowest, NOT_MET), (highest, NOT_MET), (highest + 1, MET)):
        for without in ("", "records", "saved"):         # from the records, and from the saved work
            entry = these.read([using(total)], without=without)["signs"][TOKENS]
            assert entry["reading"] == reading, (total, without)
            assert entry["compared"][meter]["average"] == pytest.approx(total / 9)
            assert entry["compared"][meter]["gpt-6-astra"] == pytest.approx(sum(theirs) / 9)


def test_only_tasks_that_both_finished_with_whole_counts_are_compared(rest):
    these = rest()
    four, wild = these.finished[:4], (1, 9_000_000, 1)
    cut, resumed, stopped, silent, busy, helped, lost = *these.finished[4:10], these.lost[0]
    others = [
        these.fails(cut, made.BROKEN, "transport_error", tokens=wild),
        # An attempt that is cut off leaves an open request that no count has, also when a later one answers.
        these.fails(resumed, made.RATE, "rate_limited", tokens=wild, again=True), these.a_try(resumed),
        # This one has every count, and no answer.
        these.fails(stopped, made.NO_ROOM, "turn_failed", tokens=wild, basis="settled"),
        these.fails(silent, made.BUSY, "turn_failed", basis="usage_unreported", tokens=None),
        # The first attempt of the one and the sub-agent of the other are in no count.
        these.made.refused_for_rate(busy, again=True), these.a_try(busy, tokens=wild),
        these.a_try(helped, tokens=wild, sub_agents=1),
        # gpt-6-astra did not finish this one.
        these.a_try(lost, tokens=wild)]
    for without in ("", "records"):
        entry = these.read([[*these.tries(four), *others]], without=without)["signs"][TOKENS]
        assert (entry["reading"], entry["value"]) == (UNREADABLE, "4 tasks to compare")
        assert entry["why"] == ("it compares 4 of the 11 tasks started, which both finished with whole counts, and "
                                "needs at least 5")
        # With a fifth task it is read, and the others still do not count.
        entry = these.read([[*these.tries(four), *others, these.a_try(these.finished[10])]], without=without)[
            "signs"][TOKENS]
        assert (entry["reading"], entry["compared"]["tasks"]) == (NOT_MET, 5)


def test_an_attempt_that_never_began_does_not_keep_a_task_out(rest):
    these = rest()
    idle = these.fails(these.finished[0], "the Codex turn would not start: no", "turn_start_failed", basis="abandoned",
                       tokens=None, usd="0", again=True)
    for without in ("", "records", "saved"):
        entry = these.read([[idle, *these.tries(these.finished[:5])]], without=without)["signs"][TOKENS]
        assert (entry["reading"], entry["compared"]["tasks"]) == (NOT_MET, 5), without


def test_tokens_of_the_other_175_that_nobody_gave_cannot_be_read(rest):
    these = rest()
    entry = these.read([these.tries(these.finished[:9])], without="records saved")["signs"][TOKENS]
    assert (entry["reading"], entry["value"]) == (UNREADABLE, "known for 0 of 9 tasks")
    assert entry["why"].startswith("9 of the tasks to compare have no tokens in what was given: needs ")
    # One task without them is enough: an average over the others would say nothing about it.
    steps = [*these.tries(these.finished[:8]), these.a_try(these.finished[8], tokens=None)]
    entry = these.read([steps])["signs"][TOKENS]
    assert (entry["reading"], entry["value"]) == (UNREADABLE, "known for 8 of 9 tasks")


@pytest.mark.parametrize("run", [FIRST, SECOND])
def test_time_beside_gpt_6_astras_on_the_same_tasks(rest, run):
    these = rest(run)
    line = sum(these.beside.minutes[task] for task in these.order[:10]) * 60 / 10 * Fraction("1.5")
    below, above = floor(line * 1000) / 1000, floor(line * 1000 + 1) / 1000
    for seconds, reading in ((below, NOT_MET), (above, MET)):
        assert these.read([these.tries(range(10), seconds=seconds)])["signs"][TIME]["reading"] == reading
    # An attempt whose time nobody kept took between 0 and our own limit, as before.
    again = [these.made.refused_for_rate(0, again=True), *these.tries(range(10), seconds=below)]
    entry = these.read([again])["signs"][TIME]
    assert (entry["reading"], entry["value"].endswith("over 10 of 11 attempts")) == (UNREADABLE, True)


# How many of how many attempts are lost, and in which of the parts so far they are -> met or not.
SHARES = [(run, parts, *case) for run, parts in ((FIRST, 1), (FIRST, 2), (FIRST, 3), (SECOND, 1), (SECOND, 2))
          for case in ((2, 9, NOT_MET), (3, 20, NOT_MET), (3, 19, MET), (4, 27, NOT_MET), (4, 26, MET))]


@pytest.mark.parametrize("run, parts, lost, attempts, reading", SHARES)
def test_the_two_shares_of_the_other_175(rest, run, parts, lost, attempts, reading):
    these = rest(run)
    for loss, signs in ((("the limit", made.OWN_LIMIT, "timeout", 1800.9), (LIMIT, MODELS)),
                        (("the filter", made.FILTERED, "content_filtered", 60.0), (MODELS,))):
        _name, says, category, seconds = loss
        steps = [*(these.fails(place, says, category, seconds=seconds) for place in range(lost)),
                 *these.tries(range(lost, attempts))]
        split = [steps[:-parts + 1] if parts > 1 else steps, *([step] for step in steps[len(steps) - parts + 1:])]
        assert len(split) == parts and sum(map(len, split)) == attempts
        document = these.read(split)
        assert [readings(document)[number] for number in (LIMIT, MODELS)] == [
            reading if number in signs else NOT_MET for number in (LIMIT, MODELS)]
        line = "more than 15% of the attempts, and at least 3 cases"
        assert [document["signs"][number]["line"] for number in (LIMIT, MODELS)] == [line] * 2


def test_time_outs_that_may_be_our_own_limit_need_three_as_well(rest):
    these = rest(SECOND)
    for lost, reading in ((2, NOT_MET), (3, UNREADABLE)):
        steps = [*(these.fails(place, made.OWN_LIMIT, "timeout", seconds=1800.9) for place in range(lost)),
                 *these.tries(range(lost, 14))]
        assert readings(these.read([steps], without="logs saved"))[LIMIT] == reading


@pytest.mark.parametrize("run", [FIRST, SECOND])
def test_azures_losses_of_the_other_175(rest, run):
    these = rest(run)
    for lost, apart, reading in ((12, 30, NOT_MET), (13, 30, MET), (3, 5, MET), (3, 5.02, NOT_MET)):
        steps = [*(these.fails(place, made.BROKEN, "transport_error", minute=apart * place) for place in range(lost)),
                 *these.tries(range(lost, 60), minute=1000)]
        entry = these.read([steps])["signs"][AZURE]
        assert (entry["reading"], entry["line"]) == (reading, "3 within 10 minutes of each other, or 13 in all"), lost


@pytest.mark.parametrize("run, parts, silent, reading", [
    (FIRST, 1, 0, NOT_MET), (FIRST, 1, 3, NOT_MET), (FIRST, 1, 4, MET), (FIRST, 2, 3, NOT_MET), (FIRST, 2, 4, MET),
    (SECOND, 1, 3, NOT_MET), (SECOND, 1, 4, MET)])
def test_attempts_without_tokens_of_the_other_175(rest, run, parts, silent, reading):
    these = rest(run)
    steps = [step for place in range(silent) for step in (these.made.refused_for_rate(place, again=True),
                                                          these.a_try(place))]
    split = [[*steps, *these.tries(range(silent, 20))], these.tries(range(20, 24))][:parts]
    for without in ("", "records"):
        entry = these.read(split, without=without)["signs"][NONE]
        assert (entry["reading"], len(entry["cases"])) == (reading, silent)
        assert entry["line"] == "more than 3 in the run"


def refused_as_busy(these: Rest, places) -> list:
    """As Azure did to three tasks on 24 November 2026: it refuses the first request, which books the whole reserve."""
    return [these.fails(place, made.BUSY, "turn_failed", basis="usage_unreported", tokens=None, usd="48.00000000",
                        seconds=2.4) for place in places]


@pytest.mark.parametrize("run, parts", [(FIRST, 1), (FIRST, 2), (SECOND, 1)])
def test_three_refusals_in_a_row(rest, run, parts):
    these = rest(run)
    steps = [*these.tries(range(14)), *refused_as_busy(these, range(14, 17)), *these.tries(range(17, 24))]
    document = these.read([steps] if parts == 1 else [steps[:14], steps[14:]])
    assert (document["met"], document["cannot_be_read"]) == (["Azure's losses"], [])
    assert document["signs"][AZURE]["value"] == "3 in all, 3 within 10 minutes"
    assert document["signs"][NONE]["value"] == "3 cases"


def test_a_first_part_in_which_azure_refuses_everything(rest):
    # Ten attempts book 480, and our cost check then refuses the other 78 tasks.
    these = rest()
    steps = [*refused_as_busy(these, range(10)), *(these.made.not_started(place) for place in range(10, 88))]
    document = these.read([steps])
    assert document["met"] == ["Azure's losses", "An attempt reported no tokens", "Our cost check refused a task"]
    assert (document["cannot_be_read"], document["not_read_yet"]) == (["Tokens per task"], ["Cost"])
    assert document["signs"][TOKENS]["value"] == "0 tasks to compare"
    assert (document["tasks_started"], len(document["signs"][GATE]["cases"])) == (10, 78)


@pytest.mark.parametrize("parts", [1, 2])
def test_the_other_signs_of_the_other_175_are_as_published(rest, parts):
    these = rest()
    for loss, number in ((these.fails(0, made.NO_ROOM, "turn_failed"), NO_CAUSE),
                         (these.a_try(0, sub_agents=1), AGENT), (these.a_try(0, reroute=("gpt-6-astra", False)), OTHER),
                         (these.made.not_started(29), GATE)):
        steps = [loss, *these.tries(range(1, 29))] if loss.refusal is None else [*these.tries(range(29)), loss]
        document = these.read([steps] if parts == 1 else [steps[:20], steps[20:]])
        assert document["met"] == [list(SIGNS.LINES)[number]], number
        assert document["signs"][number]["line"] == "any case"
    for places, reading in (((0, 12, 24), MET), ((0, 12, 25), NOT_MET)):
        steps = [these.fails(place, made.FILTERED, "content_filtered") if place in places else these.a_try(place)
                 for place in range(40)]
        assert readings(these.read([steps] if parts == 1 else [steps[:20], steps[20:]]))[FILTER] == reading


@pytest.mark.parametrize("name, reading", [("gpt-6.2-astra-2026-11-17", NOT_MET), ("gpt-6.2-astra-2026-12-20", MET)])
def test_another_version_is_another_model(rest, name, reading):
    # Section 10 of amendment 2: another version than the one of 23 December waits for the owner.
    these = rest()
    document = these.read([[these.made.Try(0, reroute=(name, True)), *(these.made.Try(place) for place in range(1, 14))]])
    assert readings(document)[OTHER] == reading


# -- naming the time-outs of a run that goes on -----------------------------------------------


def test_time_outs_are_named_in_a_copy_of_the_list_before_the_signs_are_read(rest, tmp_path, capsys):
    # As in exp052, where four of six hand-overs would have stopped on Azure's time-outs.
    these = rest()
    committed = these.root / "docs/astra-lost-tasks.json"
    before = committed.read_text("utf-8")
    lost = [these.fails(place, made.TIMED_OUT, "timeout", seconds=900.0, minute=40 * place) for place in range(5)]
    parts = [[*lost, *these.tries(range(5, 14), minute=300)], these.tries(range(14, 28), minute=400)]
    argv = these.inputs(parts)
    assert SIGNS.main(argv) == 3
    out = capsys.readouterr().out
    # The sign is met, and it is not a case for the owner before they are named.
    assert "All of the model's losses                      | met " in out and "STOP AND ASK THE OWNER" not in out
    assert ("NAME THE LOST TASKS FIRST, then read the signs again: \"All of the model's losses\" is met only because "
            "lost tasks without a name count as the model's (5 of them).\n") in out
    assert "add them to a copy of it and read the signs again with --lost-tasks <copy>." in out
    entries = these.read(parts)["to_name"]
    assert [entry["verdict"] for entry in entries] == ["azure_timeout"] * 5
    # The entries as they were printed, in a copy of the list.
    copy = made.write(tmp_path / "with names.json", {**json.loads(before), "tasks": entries})
    assert SIGNS.main([*argv, "--lost-tasks", str(copy)]) == 0
    out = capsys.readouterr().out
    # Only its name: the folder is private, and what is printed here may go into a public record.
    assert "The lost tasks are named by with names.json, with 5 of the run's tasks.\n" in out and str(copy) not in out
    document = these.read(parts, lost_tasks=copy)
    assert (document["met"], document["to_name"]) == ([], [])
    assert [task["how"] for task in document["lost_tasks"]] == ["azure_timeout"] * 5
    assert document["signs"][AZURE]["value"] == "5 in all, no 3 within 10 minutes"
    assert committed.read_text("utf-8") == before


@pytest.mark.parametrize("filtered, stop", [(2, False), (3, True)])
def test_a_time_out_without_a_name_does_not_hold_back_the_question(rest, capsys, filtered, stop):
    # 17 attempts, one time-out and two or three answers that the content filter stopped, 25 tasks apart or more.
    these = rest()
    lost = {0: (made.TIMED_OUT, "timeout"),
            **dict.fromkeys([1, 26, 60][:filtered], (made.FILTERED, "content_filtered"))}
    places = [*range(15), 26, 60]
    steps = [these.fails(place, *lost[place]) if place in lost else these.a_try(place) for place in places]
    assert SIGNS.main(these.inputs([steps[:14], steps[14:]])) == 3
    out = capsys.readouterr().out
    assert ("STOP AND ASK THE OWNER: All of the model's losses\n" in out, "NAME THE LOST TASKS FIRST" in out) == (
        stop, not stop)
    assert ("count as the model's (1 of them)." in out) == (not stop)


def test_one_unnamed_time_out_leaves_azures_sign_open_until_it_is_named(rest, tmp_path):
    these = rest(SECOND)
    lost = [these.fails(place, made.BROKEN, "transport_error", minute=30 * place) for place in range(12)]
    cut = these.fails(12, made.HTTP_408, "turn_failed", seconds=900.0, minute=390)
    parts = [[*lost, cut, *these.tries(range(13, 60), minute=1000)]]
    document = these.read(parts)
    assert readings(document)[AZURE] == UNREADABLE and "name them" in document["signs"][AZURE]["why"]
    copy = made.write(tmp_path / "copy.json", {"schema_version": "astra-lost-tasks-v1", "tasks": document["to_name"]})
    assert readings(these.read(parts, lost_tasks=copy))[AZURE] == MET


def test_a_copy_of_the_list_is_checked_like_the_list(rest, tmp_path):
    these = rest()
    parts = [[these.fails(0, made.TIMED_OUT, "timeout", seconds=900.0), *these.tries(range(1, 14))]]
    (entry,) = these.read(parts)["to_name"]

    def given(*entries: dict, **changes) -> Path:
        return made.write(tmp_path / "copy.json", {"schema_version": "astra-lost-tasks-v1", "tasks": list(entries),
                                                   **changes})
    copy = tmp_path / "copy.json"
    for tasks, message in (
            ([{**entry, "verdict": "azure_fault"}], f"{copy} entry 1: its log line names no fault"),
            ([{**entry, "log_line": entry["log_line"] + " https://a-resource.example.test"}],
             f"{copy} entry 1: its log line holds an address"),
            ([entry, entry], f"{copy} names {FIRST}'s {these.order[0]} twice"),
            ([{**entry, "run_id": "1"}],
             f"{copy} names {FIRST}'s {these.order[0]} in run 1, and its row is run 60000000001's"),
            ([{**entry, "task_id": these.order[5], "log_line": entry["log_line"].replace(
                these.order[0][:8], these.order[5][:8])}], f"{copy} names {these.order[5]}, and it handed in files")):
        with pytest.raises(SystemExit, match=re.escape(message)):
            these.read(parts, lost_tasks=given(*tasks))
    with pytest.raises(SystemExit, match="is not an astra-lost-tasks-v1 list"):
        these.read(parts, lost_tasks=given(entry, schema_version="another"))
    copy.write_text('{"schema_version": "astra-lost-tasks-v1", "tasks": [', "utf-8")
    with pytest.raises(SystemExit, match="copy.json is not JSON"):
        these.read(parts, lost_tasks=copy)
    with pytest.raises(SystemExit, match="there is no list of lost tasks at .*nothing.json"):
        these.read(parts, lost_tasks=tmp_path / "nothing.json")
    # It is read in place of the committed list and not beside it.
    made.write_list(these.root, entry)
    assert [task["how"] for task in these.read(parts)["lost_tasks"]] == ["azure_timeout"]
    assert [task["how"] for task in these.read(parts, lost_tasks=given())["lost_tasks"]] == ["unnamed_timeout"]


def test_exp060_says_stop_as_before_when_nobody_named_its_time_outs(root, capsys):
    run = Made([[*(fails(place, made.TIMED_OUT, "timeout", seconds=900.0) for place in range(2)),
                 *(Try(place) for place in range(2, 14))]])
    log, record = made.write(root / "a.log", run.log(0)), made.write(root / "a.json", run.record(0))
    argv = [RUN, "--repo-root", str(root), "--log", PARTS[0], str(log), "--part-record", str(record)]
    assert SIGNS.main([*argv, "--saved", str(made.write(root / "p.json", run.progress(1)))]) == 3
    out = capsys.readouterr().out
    assert "\nSTOP AND ASK THE OWNER: All of the model's losses\n" in out and "NAME THE LOST TASKS" not in out


def test_a_copy_of_the_list_serves_exp060_too(root, tmp_path):
    parts = [[fails(3, made.TIMED_OUT, "timeout", seconds=1212.0), *(Try(place) for place in range(4, 20))]]
    (entry,) = read(root, parts)["to_name"]
    copy = made.write(tmp_path / "copy.json", {"schema_version": "astra-lost-tasks-v1", "tasks": [entry]})
    run = Made(parts)
    log, record = made.write(tmp_path / "a.log", run.log(0)), made.write(tmp_path / "a.json", run.record(0))
    found = SIGNS.build(SIGNS.so_far(RUN, [(PARTS[0], log)], [record], [], root, copy))
    assert [task["how"] for task in found["lost_tasks"]] == ["azure_timeout"]


# -- December's real runs by the new lines ------------------------------------------------------


@pytest.mark.parametrize("run, compared, nameless", [
    # Counted by hand from the committed records: the tasks that gpt-6-astra finished, after each part. And the parts
    # after which the sign for the model's losses is met as long as nobody has named what only a job log explains: 7 of
    # exp052's losses and 1 of exp053's.
    (FIRST, [12, 23, 31, 39, 54, 71, 76], range(3, 6)), (SECOND, [11, 27, 46, 67, 80, 82], [])])
def test_decembers_runs_on_these_tasks_meet_no_sign_once_they_are_named(rest, tmp_path, run, compared, nameless):
    these, astra = rest(run), SIGNS.SAME_TASKS[run]
    folder = REPO_ROOT / SIGNS.RUNS.RECORDS / SIGNS.ASTRA_RECORD
    (path,) = folder.glob(f"self_reports/{astra}.self_report.json")
    report = json.loads(path.read_text("utf-8"))
    report["meta"]["experiment_id"] = run
    to_come = {row["task_id"]: row for row in report["task_results"]}
    status = {task: row["status"] for task, row in to_come.items()}
    for row in to_come.values():
        row["status"] = "pending"
    listed = json.loads((REPO_ROOT / "docs/astra-lost-tasks.json").read_text("utf-8"))["tasks"]
    names = made.write(tmp_path / "names.json", {"schema_version": "astra-lost-tasks-v1", "tasks": [
        {**entry, "experiment_id": run} for entry in listed if entry["experiment_id"] == astra]})
    records = []
    for number, part in enumerate(SIGNS.RUNS.part_records(astra, REPO_ROOT, folder), start=1):
        record = json.loads(part.read_text("utf-8"))
        # The same attempts under the new run's name. Dollars, tokens, times and endings stay gpt-6-astra's.
        header = record["header"]
        header.update(experiment_id=run, requested={**header["requested"], "model": made.MODEL},
                      catalog={**header["catalog"], "sha256": these.controls.ASTRA62_CATALOG_SHA256},
                      usd={**header["usd"], "ceiling": MONEY[run][0], "booking_basis": these.entry.booking_basis})
        records.append(made.write(tmp_path / f"{number}.json", record))
        for row in record["attempts"]:
            to_come[row["task_id"]]["status"] = status[row["task_id"]]
        saved = made.write(tmp_path / "saved.json", report)
        document = SIGNS.build(SIGNS.so_far(run, [], records, [saved], these.root, names))
        assert (document["met"], document["cannot_be_read"]) == ([], []), number
        assert document["signs"][TOKENS]["compared"]["tasks"] == compared[number - 1]
        without = SIGNS.build(SIGNS.so_far(run, [], records, [saved], these.root))["signs"][MODELS]
        assert [without["reading"] == MET, "met_by_nameless" in without] == [number in nameless] * 2, number
    assert len(records) == len(compared)


# -- the one retry round --------------------------------------------------------------------------

RETRY = SIGNS.RETRY
AVERAGES = ["Cost", "Tokens per task", "Time"]


class Again(Rest):
    """A made-up solve of the retry round: the registered list, or ``count`` tasks in its place."""

    def __init__(self, root: Path, monkeypatch, count: int | None = None) -> None:
        self.run, self.root, self.controls, self.monkeypatch = RETRY, root, made._registry(), monkeypatch
        self.order = SIGNS._registered_order(RETRY, REPO_ROOT)
        if count is not None:
            experiments = root / "batch-runner/experiments"
            experiments.unlink()
            experiments.mkdir()
            self.order = ORDER[:count]
            self.list_tasks(self.order)
        # The run has no money while it is a draft, and no record of a run without money can exist.
        self.register(dataclasses.replace(
            self.controls.RUNS[RETRY], approval="a test's stand-in", ceiling_usd=Decimal("475"),
            task_count=len(self.order), ordered_task_ids_sha256=self.controls.ordered_task_ids_sha256(self.order)))
        spec = importlib.util.spec_from_file_location(f"astra62_run_{RETRY}", made.__file__)
        self.made = importlib.util.module_from_spec(spec)
        monkeypatch.setitem(sys.modules, spec.name, self.made)
        spec.loader.exec_module(self.made)
        self.made.RUN, self.made.ORDER = RETRY, self.order

    def a_try(self, place: int, **changes):
        return self.made.Try(place, **changes)


@pytest.fixture
def again(root, monkeypatch):
    return lambda count=None: Again(root, monkeypatch, count)


def _sign(document: dict, name: str) -> dict:
    (entry,) = [entry for entry in document["signs"] if entry["sign"] == name]
    return entry


def test_the_lines_of_the_retry_round_are_the_notes():
    text = (REPO_ROOT / SIGNS.RETRY_RULES).read_text(encoding="utf-8")
    table = text.split("| Sign | In the retry round |", 1)[1].split("\n\n", 1)[0].splitlines()[2:]
    said = dict([cell.strip() for cell in row.strip("|").split("|")] for row in table)
    assert (SIGNS.LEAST_LOST_AGAIN, SIGNS.SHARE_LOST_AGAIN) == (2, Fraction(1, 2))
    assert said == {
        "Cost, tokens, time": "These averages stop nothing. The figures are read and published",
        "**New:** tasks lost again, whoever's loss it is":
            f"Stop and ask at {SIGNS.LEAST_LOST_AGAIN} or more, if that is at least half of the tasks started",
        "**New:** an answer with little work in it":
            f"Stop and ask at any answer made with fewer than {SIGNS.LEAST_OUTPUT:,} output tokens",
        "Every other sign of amendment 2": "As it is there"}
    # The averages are rows of amendment 2, by these names.
    rest = (REPO_ROOT / SIGNS.REST_RULES).read_text(encoding="utf-8")
    assert all(f"\n| {name} |" in rest for name in ("Cost", "Tokens", "Time"))


def test_the_registered_retry_round_is_read_by_its_own_lines(again, capsys):
    these = again()
    # One answer that read ten times as much as the other: no line for that. Under exp060's lines it would stop.
    places = range(len(these.order))
    parts = [[these.a_try(place, usd="8.00000000", seconds=1700.0, tokens=(
        (10_000, 9_000_000, 90_000) if place else (12_000, 200_000, 9_000))) for place in places]]
    assert SIGNS.main(these.inputs(parts)) == 0
    out = capsys.readouterr().out
    assert ("== Signs of docs/astra62-preregistration.md, section 7, with the lines of "
            "docs/astra62-preregistration-amendment-3.md\n") in out
    assert "Every sign was read and none is met.\n" in out and "The lines were set for" not in out
    document = these.read(parts)
    assert [entry["sign"] for entry in document["signs"]] == [
        *AVERAGES, "Tasks lost again", "An answer with little work in it",
        *[name for name in SIGNS.LINES if name not in AVERAGES]]
    assert readings(document) == [SIGNS.NO_LINE] * 3 + [NOT_MET] * 11
    # The figures are shown all the same.
    assert _sign(document, "Cost")["value"].startswith("8.00 (") and _sign(document, "Time")["value"] == "28.33 minutes"
    assert (document["lines_of"], document["not_read_yet"]) == (SIGNS.RETRY_RULES, [])
    # Every task lost again: the owner is asked.
    lost = these.read([[these.fails(place, made.BUSY, "turn_failed", minute=20.0 * place) for place in places]])
    assert lost["met"] == ["Tasks lost again"] and len(_sign(lost, "Tasks lost again")["cases"]) == len(these.order)


@pytest.mark.parametrize("tasks, lost, reading", [
    (1, 1, NOT_MET), (2, 1, NOT_MET), (2, 2, MET), (3, 1, NOT_MET), (3, 2, MET), (4, 2, MET), (5, 2, NOT_MET),
    (5, 3, MET), (7, 3, NOT_MET), (8, 4, MET)])
def test_tasks_lost_again_count_whoevers_loss_they_are(again, tasks, lost, reading):
    these = again(tasks)
    ends = [(made.BUSY, "turn_failed"), (made.FILTERED, "content_filtered"), (made.OWN_LIMIT, "timeout"),
            (made.HTTP_401, "turn_failed")]
    # Half an hour apart, so that no three of Azure's are close to each other.
    document = these.read([[these.fails(place, *ends[place], minute=30.0 * place) if place < lost else
                            these.a_try(place, minute=30.0 * place) for place in range(tasks)]])
    entry = _sign(document, "Tasks lost again")
    assert (entry["reading"], entry["value"]) == (reading, f"{lost} of the {tasks} tasks started")
    assert document["met"] == (["Tasks lost again"] if reading == MET else [])


def test_a_longer_list_keeps_amendment_2s_signs_for_the_models_losses(again):
    """3 of 7 are not half, and they are more than 15%. So the new sign loosens nothing if the list grows."""
    these = again(7)
    document = these.read([[these.fails(place, made.OWN_LIMIT, "timeout", seconds=1800.0) if place < 3 else
                            these.a_try(place) for place in range(7)]])
    assert document["met"] == ["Our 30-minute limit", "All of the model's losses"]


@pytest.mark.parametrize("output, reading", [(SIGNS.LEAST_OUTPUT - 1, MET), (SIGNS.LEAST_OUTPUT, NOT_MET)])
def test_an_answer_with_little_work_in_it(again, output, reading):
    these, name = again(2), "An answer with little work in it"
    # Cut off, Azure's loss: that attempt has few tokens too, and it is no answer.
    parts = [[these.a_try(0, tokens=(12_000, 200_000, output)),
              these.fails(1, made.BUSY, "turn_failed", tokens=(9_000, 0, 40))]]
    document = these.read(parts)
    assert _sign(document, name)["reading"] == reading
    assert document["met"] == ([name] if reading == MET else [])
    assert _sign(document, name)["cases"] == (
        [f"{these.order[0]}: {output:,} output tokens"] if reading == MET else [])
    # The saved work has the count as well. The job log alone does not.
    assert _sign(these.read(parts, without="records"), name)["reading"] == reading
    alone = _sign(these.read(parts, without="records saved"), name)
    assert alone["reading"] == UNREADABLE and alone["why"].startswith("the output tokens of 1 answers are not in")


def test_no_answer_of_the_two_astra_models_had_so_little_work_in_it():
    """The note's figures: the fewest output tokens of any answer, in the committed records."""
    def answers(runs: tuple[str, ...], record: Path | None = None) -> dict[str, int]:
        rows = [row for run in runs for path in SIGNS.RUNS.part_records(run, REPO_ROOT, record)
                for row in json.loads(path.read_text(encoding="utf-8"))["attempts"]]
        return {row["task_id"]: row["output_tokens"] for row in rows if row["admitted"] and row.get("success")}

    mine = answers((RUN, FIRST))
    theirs = answers(("exp048_astra_head20", "exp050_astra_ext25", "exp052_astra_rest88", "exp053_astra_rest87",
                      SIGNS.ASTRA_RETRY), REPO_ROOT / SIGNS.RUNS.RECORDS / SIGNS.ASTRA_RECORD)
    text = " ".join((REPO_ROOT / SIGNS.RETRY_RULES).read_text(encoding="utf-8").split())
    assert (f"Of the {len(mine)} answers of exp060 and exp061 none was made with fewer than {min(mine.values()):,} "
            f"output tokens, and of gpt-6-astra's {len(theirs)} none with fewer than {min(theirs.values()):,}.") in text


def test_an_answer_whose_files_nobody_gave_leaves_the_sign_open(again):
    these = again(2)
    parts = [[these.a_try(0), these.a_try(1)]]
    entry = _sign(these.read(parts, without="logs saved"), "Tasks lost again")
    assert entry["reading"] == UNREADABLE and entry["why"].startswith("whether an answer holds files is not known")
    assert _sign(these.read(parts, without="saved"), "Tasks lost again")["reading"] == NOT_MET


@pytest.mark.parametrize("name, attempts, reading", [
    ("A failure for which the job log names no cause", lambda these: [
        these.fails(0, made.NO_ROOM, "turn_failed")], MET),
    ("Another model answered", lambda these: [these.a_try(0, reroute=("gpt-6.2-astra-2026-12-20", True))], MET),
    ("Another model answered", lambda these: [these.a_try(0, reroute=(SIGNS.VERSION, True))], NOT_MET),
    ("A sub-agent started", lambda these: [these.a_try(0, sub_agents=1)], MET),
    ("Our cost check refused a task", lambda these: [these.made.not_started(0)], MET),
    ("Azure's losses", lambda these: [these.fails(place, made.BUSY, "turn_failed", minute=place) for place in range(3)],
     MET),
    ("Content filter", lambda these: [
        these.fails(place, made.FILTERED, "content_filtered") for place in range(3)], MET),
    # One task that Azure refuses at all four attempts, and at three.
    ("An attempt reported no tokens", lambda these: [
        these.made.refused_for_rate(0, again=number < 3) for number in range(4)], MET),
    ("An attempt reported no tokens", lambda these: [
        *(these.made.refused_for_rate(0, again=True) for _number in range(3)), these.a_try(0)], NOT_MET),
])
def test_every_other_sign_of_amendment_2_holds_for_the_retry_round(again, name, attempts, reading):
    these, count = again(8), 8
    given = attempts(these)
    done = {step.place for step in given}
    document = these.read([[*given, *(these.a_try(place) for place in range(count) if place not in done)]])
    assert _sign(document, name)["reading"] == reading
    # Three stops by the content filter are three of the model's losses as well.
    also = ["All of the model's losses"] if name == "Content filter" else []
    assert document["met"] == ([*also, name] if reading == MET else [])


def test_a_handful_of_sound_answers_often_lies_outside_the_limits_for_tokens():
    """Why they stop nothing here: random draws from the answers of exp061, read as amendment 2 reads a run."""
    run = SIGNS.so_far(FIRST, [], SIGNS.RUNS.part_records(FIRST, REPO_ROOT), [], REPO_ROOT)
    whole, mine = SIGNS.finished_whole(run.attempts), SIGNS.RUNS.tokens_of(run.attempts)[0]
    both = [task for task in run.order if task in whole and task in run.beside.tokens]

    def outside(tasks: list[str]) -> bool:
        def average(side: dict, meter: str) -> float:
            return sum(side[task][meter] for task in tasks) / len(tasks)
        return any(not 1 / 1.5 <= average(mine, meter) / (average(run.beside.tokens, meter) * float(times)) <= 1.5
                   for meter, times in SIGNS.EXPECTED.items())

    draw = random.Random(1)
    share = sum(outside(draw.sample(both, SIGNS.LEAST_TASKS)) for _ in range(4_000)) / 4_000
    assert 0.32 < share < 0.38 and not outside(both)
    text = " ".join((REPO_ROOT / SIGNS.RETRY_RULES).read_text(encoding="utf-8").split())
    assert ("We drew five tasks at random, many times, from those of exp061 that gpt-6-astra has answered too. In "
            "about 35 of 100 draws the tokens were outside the limits of amendment 2.") in text
    # exp061 itself was outside after two of its seven parts, by its cached input alone.
    outside_after = []
    for path in SIGNS.RUNS.find_record(f"stop_signs/{FIRST}.after-part-*.json", REPO_ROOT):
        (entry,) = [one for one in json.loads(path.read_text(encoding="utf-8"))["signs"] if one["sign"] == AVERAGES[1]]
        if entry["reading"] == MET:
            outside_after.append((path.name[-6], [meter for meter in SIGNS.EXPECTED if not entry["compared"][meter][
                "low"] <= entry["compared"][meter]["average"] <= entry["compared"][meter]["high"]]))
    assert sorted(outside_after) == [("2", ["cached_input"]), ("3", ["cached_input"])]
    assert "exp061 itself was outside after its second and third part, because of cached input" in text
    assert "and ended inside" in text
