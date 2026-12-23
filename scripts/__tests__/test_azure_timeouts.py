"""Amendment 13: a request to Azure that timed out before our own limit may be solved once more; our own limit may not.

Step 2 files "request timed out" on a request to Azure and the run's own limit
under one category, ``timeout``, and HTTP 408 as a failure without a cause.
``docs/astra-lost-tasks.json`` gives each of them to Azure one by one, with the
verdict ``azure_timeout``. These tests follow one of each kind through the
readout, the retry list, the composed entry and the dashboard's aggregator, on
the made-up gpt-6-astra 220 of ``astra220_tree.py``, and hold the list and the
amendment to the same facts. What any look-up must hold is in
``test_lost_tasks.py``.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

import astra220_tree as tree
from test_compose_full220 import ASTRA, builder, refusal

REPO_ROOT = Path(__file__).resolve().parents[2]
LIST = "docs/astra-lost-tasks.json"
AMENDMENT = (REPO_ROOT / "docs/astra-preregistration-amendment-13.md").read_text("utf-8")
EXP052 = "exp052_astra_rest88"
CUT = "9a8c8e28-ce76-408b-83c3-488422892e58"
HTTP_408 = "24d1e93f-9018-45d4-b522-ad89dfd78079"
OWN_LIMIT = "d025a41c-c439-4ee1-bc79-dd5c94b27a2d"
#: exp052 as it went: 9a8c8e28 cut after 1,212 s, 24d1e93f answered with HTTP 408, d025a41c at our own limit.
LOST = {**tree.LOST, EXP052: {**tree.LOST[EXP052], "9a8c8e28": ("timeout", 1_212_000)}}
RETRIED = tree.retried_tasks(LOST, also=("9a8c8e28",))
SAYS = {CUT: "request timed out", HTTP_408: "unexpected status 408 Request Timeout: The operation was timeout."}


def azures(task: str, says: str | None = None, **changes: str) -> dict[str, str]:
    """The look-up that gives ``task`` to Azure as a timeout, with what its log line says."""
    return tree.looked_up(EXP052, task, **{"verdict": "azure_timeout", "log_line": (
        f"[sol-batch] {task[:8]} attempt 1: booked 1.00 ✗ the Codex turn failed: {says or SAYS[task]}"), **changes})


@pytest.fixture(scope="module")
def built(tmp_path_factory) -> Path:
    """The made-up 220 whose retry run takes 9a8c8e28 too."""
    return tree.build(tmp_path_factory.mktemp("cut"), builder, lost=LOST, retried=RETRIED)


@pytest.fixture(autouse=True)
def registered(monkeypatch):
    tree.register(monkeypatch, builder, RETRIED)


@pytest.fixture
def root(built, tmp_path) -> Path:
    copy = tmp_path / "tree"
    shutil.copytree(built, copy, symlinks=True)
    tree.write_look_ups(copy, azures(HTTP_408), azures(CUT))
    return copy


def first_attempts(root: Path) -> dict:
    builder.write_readouts(builder.Composition(ASTRA.composed_id, ASTRA.first_attempt, None, ASTRA.record), root)
    return json.loads((root / tree.RECORD / "first_attempt.json").read_text("utf-8"))


# -- a timeout the list gives to Azure ---------------------------------------------


def test_both_kinds_are_azures_loss_and_the_retry_takes_them(root):
    readout = first_attempts(root)
    rows = {task["task_id"]: (task["cause"], task["error_category"], task["pct"]) for task in readout["tasks"]}
    assert rows[CUT] == ("azure_timeout", "timeout", 0.0)
    assert rows[HTTP_408] == ("azure_timeout", "turn_failed", 0.0)
    summary = readout["summary"]
    # The turn that reached our own limit stays what it was.
    assert (summary["zeros_by_cause"]["azure_timeout"], summary["zeros_by_cause"]["turn_timeout"]) == (2, 1)
    assert summary["looked_up"] == [azures(HTTP_408), azures(CUT)]
    classes = summary["measures"]["outcome_classes"]
    # The three broken connections and these two are Azure's; our own limit is the model's.
    assert (classes["azure_side"], classes["unclassified"], classes["timeout"]) == (5, 0, 1)
    listed = builder.retry_list(ASTRA, root)
    assert f'- "{CUT}"  # {EXP052}: azure_timeout (timeout)' in listed
    assert f'- "{HTTP_408}"  # {EXP052}: azure_timeout (turn_failed)' in listed
    assert OWN_LIMIT not in listed and "LOOK UP" not in listed

    builder.write_readouts(ASTRA, root)
    payload, spec = (json.loads(part) for part in builder.compose(ASTRA, root))
    composition = payload["meta"]["composition"]
    # The page counts and names the tasks that rest on amendment 13 by this cause: both kinds, not one.
    assert composition["retry_replaces"] == spec["retry_replaces"]
    assert {entry["task_id"] for entry in spec["retry_replaces"] if entry["replaced_cause"] == "azure_timeout"} == {
        CUT, HTTP_408}
    assert composition["overlay"].endswith(f"unclassified_failure zero, or a timeout {LIST} gives to Azure")
    assert "exp056's retry of the 5 Azure-side failures" in payload["meta"]["experiment_name"]
    assert {row["part"] for row in payload["task_results"] if row["task_id"] in (CUT, HTTP_408)} == {tree.RETRY}


def test_an_attempt_that_is_azures_leaves_the_measured_timeouts():
    readout = builder._readout_tool()
    record = {"stage": EXP052, "booking_basis": "astra_list_20261216", "model": "gpt-6-astra",
              "looked_up": [azures(CUT)]}
    attempts = {EXP052: [{"task_id": task, "error_category": "timeout"} for task in (CUT, OWN_LIMIT)]}
    # The retry's row stands where the lost one was, so the record is what remembers it.
    assert readout.stage_measures([], [record], attempts, 170)["timeouts"] == {
        "attempts": 2, "timeouts": 1, "share": 0.5}


# -- every other timeout -----------------------------------------------------------


def test_a_timeout_nobody_looked_up_holds_the_retry_list_and_the_entry(tmp_path, root, monkeypatch):
    tree.write_look_ups(root, azures(HTTP_408))
    first_attempts(root)
    look_up = (f"LOOK UP {EXP052}'s {CUT}: a timeout after 1212 s, before our own limit of 1800 s. Find its line in the "
               f"job log and add it to {LIST} with a verdict")
    listed = builder.retry_list(ASTRA, root).splitlines()
    assert listed[-1] == f"# {look_up}" and not any(f'"{CUT}"' in line for line in listed)
    # A retry may not take it as it stands,
    with pytest.raises(SystemExit, match=f"or a timeout {LIST} gives to Azure, and {EXP052}'s {CUT} is turn_timeout$"):
        builder.write_readouts(ASTRA, root)
    # and without it the entry would print it as the model's zero and say nothing.
    without = tree.retried_tasks(LOST)
    root = tree.build(tmp_path / "without", builder, lost=LOST, retried=without)
    tree.register(monkeypatch, builder, without)
    builder.write_readouts(ASTRA, root)
    assert refusal(root) == f"exp059_astra_full220 cannot be composed yet:\n{look_up}"
    # Looked up, and its line holds neither message: a zero, and the entry composes.
    tree.write_look_ups(root, tree.looked_up(EXP052, HTTP_408),
                        azures(CUT, "the sandbox timed out", verdict="not_azure"))
    builder.write_readouts(ASTRA, root)
    payload = json.loads(builder.compose(ASTRA, root)[0])
    assert next(row for row in payload["task_results"] if row["task_id"] == CUT)["part"] == EXP052


def test_the_retry_list_refuses_readouts_older_than_the_look_ups(root):
    # Looked up after the readout was made: the row still says turn_timeout there, and would drop off the list unseen.
    tree.write_look_ups(root, azures(HTTP_408))
    first_attempts(root)
    tree.write_look_ups(root, azures(HTTP_408), azures(CUT))
    with pytest.raises(SystemExit, match="do not hold the same look-ups: --readouts writes the readouts again"):
        builder.retry_list(ASTRA, root)
    first_attempts(root)
    assert f'- "{CUT}"' in builder.retry_list(ASTRA, root)


def test_our_own_limit_stays_a_zero_whatever_the_list_says(root):
    tree.write_look_ups(root, azures(HTTP_408), azures(CUT), azures(OWN_LIMIT, "request timed out"))
    with pytest.raises(SystemExit, match=re.escape(f"names {EXP052}'s {OWN_LIMIT}, and its turn ran 1800.9 s: only one "
                                                   "that ended before the run's own limit of 1800 s is Azure's")):
        first_attempts(root)


@pytest.mark.parametrize("entry, message", [
    (azures(CUT, "the Codex turn exceeded 1800 seconds and was interrupted"),
     'its log line does not end on "request timed out" or HTTP 408'),
    (azures(HTTP_408, "unexpected status 418"), 'its log line does not end on "request timed out" or HTTP 408'),
    # Each message belongs to one kind of row: a line of the other kind is another task's, or was misread.
    (azures(CUT, SAYS[HTTP_408]), "as azure_timeout, and its row is turn_timeout, not unclassified_failure"),
    (azures(HTTP_408, SAYS[CUT]), "as azure_timeout, and its row is unclassified_failure, not turn_timeout"),
    # Section 6 names no timeout among Azure's faults, so its verdict cannot stand on this row either.
    (tree.looked_up(EXP052, CUT), "as azure_fault, and its row is turn_timeout, not unclassified_failure"),
    (azures(CUT, run_id="50854748317"), f"{CUT} in run 50854748317, and its row is run 50818404897's"),
    (azures("99ac6944-4ec6-4848-959c-a460ac705c6f", "request timed out"), "and its row is infrastructure, not"),
    (azures("be830ca0-b352-4658-a5bd-57139d6780ba", "request timed out"), "which is not one of that stage's tasks"),
])
def test_a_wrong_name_is_refused(root, entry, message):
    tree.write_look_ups(root, entry)
    with pytest.raises(SystemExit, match=re.escape(message)):
        first_attempts(root)


# -- the dashboard -----------------------------------------------------------------


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not installed")
def test_the_aggregator_reads_the_same_list():
    script = ("import { readAzureTimeouts } from './scripts/aggregate-grades.mjs';"
              "console.log(JSON.stringify([...await readAzureTimeouts()].sort()));")
    done = subprocess.run(["node", "--input-type=module", "-e", script], cwd=REPO_ROOT, capture_output=True,
                          text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    listed = builder._readout_tool().lost_tasks(REPO_ROOT)
    assert json.loads(done.stdout) == sorted(f"{run} {task}" for run, tasks in listed.items()
                                             for task, entry in tasks.items() if entry["verdict"] == "azure_timeout")


# -- the list and the amendment ----------------------------------------------------


def test_the_amendment_holds_the_same_four_losses_as_the_list():
    listed = builder._readout_tool().lost_tasks(REPO_ROOT)[EXP052]
    for task, run_id, logged, seconds, says in (
            (CUT, "50818404897", "2026-12-21 16:40:19", "1,212", "request timed out"),
            ("a941b6d8-4289-4500-b45a-f8e4fc94a724", "50854748317", "2026-12-21 18:56:58", "1,351", "request timed out"),
            (HTTP_408, "50756267197", "2026-12-21 10:46:44", "641", "unexpected status 408 Request Timeout"),
            ("a45bc83b-22f9-4def-8d89-9c5661b2b86f", "50785610103", "2026-12-21 12:59:49", "1,262",
             "unexpected status 408 Request Timeout")):
        entry = listed[task]
        assert entry["verdict"] == "azure_timeout" and says in entry["log_line"]
        assert (entry["run_id"], entry["logged_at"][:19].replace("T", " ")) == (run_id, logged)
        assert f"| {task} | {run_id} | {logged} | {seconds} | {says} |" in AMENDMENT
    # Four tasks of 220, and the two the owner was asked about.
    assert round(100 * 4 / 220, 2) == 1.82 and "at most 1.82 points (4 of 220)" in AMENDMENT
    assert round(100 * 2 / 220, 2) == 0.91 and "at most 0.91" in AMENDMENT


def test_the_amendment_says_what_was_asked_and_what_was_known():
    text = " ".join(AMENDMENT.split())
    assert "WAITING FOR THE OWNER" not in text.upper()
    for piece in ("애저에서 끄는 거니까", "2026-12-22 at about 17:10 UTC", "**The owner was not asked about HTTP 408.**",
                  "written after the losses were known",
                  "the 45 tasks of exp048 and exp050 and the first 41 of exp052's 88 were already graded and public",
                  "stays a zero", LIST):
        assert piece in text, piece
    # The job log's HTTP 408 lines hold the address of the resource. The public file quotes them without it.
    assert "://" not in AMENDMENT and "azure.com" not in AMENDMENT
