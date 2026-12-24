"""What an attempt's record says about its commands: kinds and counts, never a command or a path."""

from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from solver_command_record import ItemCounts, place_of

CHECKOUT = "/home/runner/work/repo/repo"
TASK = "/home/runner/.cache/gdpval-codex-runs/gdpval-codex-t-x1"


def _done(kind: str, **fields):
    item = SimpleNamespace(root=SimpleNamespace(type=kind, **fields))
    return SimpleNamespace(method="item/completed", payload=SimpleNamespace(item=item))


@pytest.mark.parametrize("path,place", [
    (f"{TASK}/workspace/report.xlsx", None), (f"{TASK}/home/.config/x", "task_home"),
    ("/home/runner/.cache/gdpval-codex-runs", "other_tasks"),
    (f"{CHECKOUT}/data/grades/x.json", "checkout_data"), (f"{CHECKOUT}/.git/config", "checkout_history"),
    (f"{CHECKOUT}/batch-runner/workspace/x", "checkout_harness"), (f"{CHECKOUT}/docs/x.md", "checkout_other"),
    (CHECKOUT, "checkout_other"), (f"{CHECKOUT}-2/data", "runner_home"),
    ("/home/runner/.cache/huggingface/hub", "caches"), ("/home/runner/.azure/x", "runner_home"),
    ("/tmp/x", "temporary"), ("/proc/1/environ", "kernel"), ("/usr/share/fonts", "system"), ("/dev/null", None),
    ("/mnt/x", "elsewhere"), (f"{TASK}/workspace/../../../../work/repo/repo/data/x", "checkout_data"),
])
def test_a_path_is_filed_under_a_kind_of_place(path, place):
    assert place_of(path, checkout=CHECKOUT) == place


def test_an_attempt_is_counted_without_a_command_or_a_path():
    counts = ItemCounts(CHECKOUT)
    folder = f"{TASK}/workspace"
    commands = [
        f"/bin/bash -lc 'cat {CHECKOUT}/data/grades/a.json {CHECKOUT}/data/grades/a.json; ls {CHECKOUT}/data/grades'",
        "/bin/bash -lc 'ls ../../../../work/repo/repo/.git; python3 make.py 2>/dev/null; echo 1/2 and/or a/b'",
        "/bin/bash -lc 'curl https://example.com/usr/x; soffice --convert-to pdf report.docx; ls ~/notes'",
        "/bin/bash -lc 'find / -name \"*.parquet\"; open(\"/tmp/scratch.csv\")'",
    ]
    for command in commands:
        counts.observe(_done("commandExecution", command=command, cwd=SimpleNamespace(root=folder)))
    for kind in ("webSearch", "collabAgentToolCall", "fileChange", "agentMessage", "agentMessage"):
        counts.observe(_done(kind))
    counts.observe(SimpleNamespace(method="item/started", payload=_done("webSearch").payload))
    counts.observe(SimpleNamespace(method="item/completed", payload=None))
    record = counts.as_record()
    assert record == {
        "items": {"agentMessage": 2, "collabAgentToolCall": 1, "commandExecution": 4, "fileChange": 1, "webSearch": 1},
        "paths_outside": {"checkout_data": 2, "checkout_history": 1, "task_home": 1, "temporary": 1},
        "commands_cut": 0}
    text = json.dumps(record)
    assert "a.json" not in text and "runner" not in text and "example" not in text


def test_a_relative_path_needs_the_folder_it_starts_from_and_a_long_command_is_cut():
    counts = ItemCounts(CHECKOUT)
    counts.observe(_done("commandExecution", command="ls ../../x", cwd=None))
    counts.observe(_done("commandExecution", command=None, cwd=None))
    counts.observe(_done("commandExecution", command="x" * 200_001 + " /tmp/late", cwd="/w"))
    assert counts.as_record() == {"items": {"commandExecution": 3}, "paths_outside": {}, "commands_cut": 1}
