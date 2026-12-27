"""scripts/stop_signs.py: the signs of docs/astra62-preregistration.md, section 7, on both sides of each line.

The runs are made up (``astra62_run.py``), except where December's committed
records are read. Each sign is met just past its line and not met on it, and a
sign that something is missing for is "cannot be read", never "not met". The
lines are the document's, and the job log's lines are held to the code that
prints them. Model-free and offline.
"""
from __future__ import annotations

import importlib.util
import json
import re
import sys
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest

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
    (made.HTTP_403, "permission_error", "setup", "setup_refusal", "our_setup", "setup_refusal"),
    # A 400 that is about the prompt is not about our settings, so the owner is asked.
    (made.HTTP_400_PROMPT, "turn_failed", "model", "no_cause", "not_azure", "no_cause"),
    (made.NO_ROOM, "turn_failed", "model", "no_cause", "not_azure", "no_cause"),
    ("the Codex turn failed: the sandbox timed out", "timeout", "model", "no_cause", "not_azure", "no_cause"),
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
