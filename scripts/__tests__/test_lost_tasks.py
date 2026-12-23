"""A failure whose run recorded no cause is Azure's only when its job log says so.

Section 6 of docs/astra-preregistration.md: each such row (``turn_failed`` or
``execution_error``) is looked up in the job log. It is retried when the log
names a fault of Azure's; otherwise it stays the model's zero, and the stage
asks. ``docs/astra-lost-tasks.json`` holds each look-up with its line. These
tests follow one failure through the readout, the retry list and the composed
entry, on the made-up gpt-6-astra 220 of ``astra220_tree.py``, where one of
exp053's tasks ends on an error of its own.
"""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

import pytest

import astra220_tree as tree
from test_compose_full220 import ASTRA, builder, refusal

REPO_ROOT = Path(__file__).resolve().parents[2]
EXP052, EXP053 = "exp052_astra_rest88", "exp053_astra_rest87"
OWN_ERROR = "0112fc9b-c3b2-4084-8993-5a4abb1f54f1"
BUSY = "24d1e93f-9018-45d4-b522-ad89dfd78079"
LOST = {**tree.LOST, EXP053: {**tree.LOST[EXP053], "0112fc9b": ("execution_error", 95_000)}}
RETRIED = tree.retried_tasks(LOST)
#: What Codex 0.147.0 says when the conversation no longer fits, which its runner files as a failure without a cause.
FULL = "[sol-batch] 0112fc9b attempt 1: ✗ the Codex turn failed: Codex ran out of room in the model's context window."
NOT_AZURE = tree.looked_up(EXP053, OWN_ERROR, verdict="not_azure", log_line=FULL)


@pytest.fixture(scope="module")
def lost(tmp_path_factory) -> Path:
    """The made-up 220 with exp053's failure, which nobody has looked up and the retry run leaves out."""
    return tree.build(tmp_path_factory.mktemp("lost"), builder, lost=LOST, retried=RETRIED)


@pytest.fixture(autouse=True)
def registered(monkeypatch):
    tree.register(monkeypatch, builder, RETRIED)


@pytest.fixture
def root(lost, tmp_path) -> Path:
    copy = tmp_path / "tree"
    shutil.copytree(lost, copy, symlinks=True)
    return copy


def first_attempts(root: Path) -> dict:
    builder.write_readouts(builder.Composition(ASTRA.composed_id, ASTRA.first_attempt, None, ASTRA.record), root)
    return json.loads((root / tree.RECORD / "first_attempt.json").read_text("utf-8"))


def test_a_failure_nobody_looked_up_holds_the_retry_list_and_the_entry(root):
    row = next(task for task in first_attempts(root)["tasks"] if task["task_id"] == OWN_ERROR)
    assert (row["cause"], row["error_category"]) == ("unclassified_failure", "execution_error")
    listed = builder.retry_list(ASTRA, root)
    look_up = (f"LOOK UP {EXP053}'s {OWN_ERROR}: its run recorded no cause (execution_error). Find its line in the job "
               "log and add it to docs/astra-lost-tasks.json with a verdict")
    assert listed.splitlines()[-1] == f"# {look_up}"
    assert f'- "{OWN_ERROR}"' not in listed and f'- "{BUSY}"' in listed
    builder.write_readouts(ASTRA, root)
    assert refusal(root) == f"exp059_astra_full220 cannot be composed yet:\n{look_up}"


def test_a_failure_whose_log_names_no_azure_fault_stays_a_zero(root):
    tree.write_look_ups(root, tree.looked_up(EXP052, BUSY), NOT_AZURE)
    readout = first_attempts(root)
    # The record holds the line each resolution rests on, and the row's cause is still the shared table's.
    assert readout["summary"]["looked_up"] == [tree.looked_up(EXP052, BUSY), NOT_AZURE]
    assert readout["summary"]["zeros_by_cause"]["unclassified_failure"] == 2
    listed = builder.retry_list(ASTRA, root)
    assert OWN_ERROR not in listed and "LOOK UP" not in listed and f'- "{BUSY}"' in listed
    builder.write_readouts(ASTRA, root)
    payload = json.loads(builder.compose(ASTRA, root)[0])
    row = next(row for row in payload["task_results"] if row["task_id"] == OWN_ERROR)
    assert (row["part"], row["status"]) == (EXP053, "error")
    assert OWN_ERROR not in {entry["task_id"] for entry in payload["meta"]["composition"]["retry_replaces"]}


def test_the_retry_takes_what_the_log_gives_to_azure_and_nothing_else(tmp_path, root, monkeypatch):
    # Azure's by the log, and left out of the retry round.
    tree.write_look_ups(root, tree.looked_up(EXP052, BUSY), tree.looked_up(EXP053, OWN_ERROR))
    builder.write_readouts(ASTRA, root)
    assert refusal(root) == (f"exp056_astra_retry does not retry 1 of the 5 tasks it should: {OWN_ERROR} ({EXP053}, "
                             "unclassified_failure)")
    # Not Azure's by the log, and retried all the same.
    tasks = tree.retried_tasks(LOST, also=("0112fc9b",))
    root = tree.build(tmp_path / "taken", builder, lost=LOST, retried=tasks)
    tree.register(monkeypatch, builder, tasks)
    tree.write_look_ups(root, tree.looked_up(EXP052, BUSY), NOT_AZURE)
    builder.write_readouts(ASTRA, root)
    assert refusal(root) == (f"exp056_astra_retry retries {OWN_ERROR}, and docs/astra-lost-tasks.json says that the job "
                             "log names no fault of Azure's: it stays a zero")


def test_a_look_up_newer_than_the_readouts_is_refused(root):
    tree.write_look_ups(root, tree.looked_up(EXP052, BUSY), NOT_AZURE)
    builder.write_readouts(ASTRA, root)
    tree.write_look_ups(root, tree.looked_up(EXP052, BUSY))
    assert refusal(root) == ("docs/astra-lost-tasks.json and first_attempt.json do not hold the same look-ups: "
                             "--readouts writes the readouts again")


@pytest.mark.parametrize("entry, message", [
    (tree.looked_up(EXP053, OWN_ERROR, log_line=FULL), "its log line names no fault that section 6"),
    (tree.looked_up(EXP053, OWN_ERROR, verdict="azure"),
     "its verdict is azure, not azure_fault, azure_timeout, our_setup or not_azure"),
    # gpt-6.2-astra's pre-registration has that rule, and gpt-6-astra's has not.
    (tree.looked_up(EXP053, OWN_ERROR, verdict="our_setup", log_line="[sol-batch] 0112fc9b attempt 1: ✗ the Codex "
                    "turn failed: unexpected status 401 Unauthorized: Access denied"),
     "our_setup is docs/astra62-preregistration.md's rule for gpt-6.2-astra, and exp053_astra_rest87 is not a run of "
     "it"),
    (tree.looked_up(EXP053, OWN_ERROR, log_line=tree.looked_up(EXP052, BUSY)["log_line"]),
     f"its log line is not {OWN_ERROR}'s failure"),
    (tree.looked_up(EXP053, OWN_ERROR, log_line="[sol-batch] 0112fc9b attempt 1: high demand, then it went on"),
     f"its log line is not {OWN_ERROR}'s failure"),
    ({**NOT_AZURE, "log_line": f"{FULL} url: https://example.test/responses"}, "holds an address"),
    ({**NOT_AZURE, "log_line": ""}, "needs experiment_id, task_id, verdict, run_id, logged_at and log_line"),
    ({key: value for key, value in NOT_AZURE.items() if key != "run_id"}, "needs experiment_id, task_id, verdict"),
    ({**NOT_AZURE, "run_id": "1"}, f"{OWN_ERROR} in run 1, and its row is run 53000000001's"),
    (tree.looked_up(EXP052, OWN_ERROR), "which is not one of that stage's tasks"),
    # Its run recorded these two: the content filter, and a broken connection.
    (tree.looked_up(EXP053, "74d6e8b0-f334-4e7e-af55-c095d5d4d1a6"),
     "as azure_fault, and its row is content_filter, not unclassified_failure"),
    (tree.looked_up(EXP052, "99ac6944-4ec6-4848-959c-a460ac705c6f", verdict="not_azure"),
     "as not_azure, and its row is infrastructure, not turn_timeout or unclassified_failure"),
])
def test_a_wrong_look_up_is_refused(root, entry, message):
    tree.write_look_ups(root, entry)
    with pytest.raises(SystemExit, match=re.escape(message)):
        first_attempts(root)


def test_a_double_look_up_and_another_list_are_refused(root):
    tree.write_look_ups(root, NOT_AZURE, NOT_AZURE)
    with pytest.raises(SystemExit, match=f"names {EXP053}'s {OWN_ERROR} twice"):
        first_attempts(root)
    tree.write_look_ups(root, NOT_AZURE, schema_version="astra-lost-tasks-v2")
    with pytest.raises(SystemExit, match="is not an astra-lost-tasks-v1 list"):
        first_attempts(root)


def test_the_published_list_holds_tasks_of_registered_runs():
    listed = builder._readout_tool().lost_tasks(REPO_ROOT)
    for run, tasks in listed.items():
        assert set(tasks) <= set(tree.tasks_of(run)), run  # its experiment file is there, and lists them
    # The four that section 6 already covers: a stream that went silent, and three refusals for load.
    assert {task[:8] for tasks in listed.values() for task, entry in tasks.items()
            if entry["verdict"] == "azure_fault"} >= {"dfb4e0cd", "c94452e4", "e996036e", "6d2c8e55"}
