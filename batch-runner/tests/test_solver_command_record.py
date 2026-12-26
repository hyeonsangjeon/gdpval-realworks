"""What an attempt's record says about its commands: kinds and counts, never a command or a path."""

from __future__ import annotations

import json
import shlex
import time
from types import SimpleNamespace

import pytest

import sol_batch_controls as controls
from solver_command_record import COMMAND_LIMIT, ItemCounts, place_of

CHECKOUT = "/home/runner/work/repo/repo"
TASK = "/home/runner/.cache/gdpval-codex-runs/gdpval-codex-t-x1"


def _done(kind: str, **fields):
    item = SimpleNamespace(root=SimpleNamespace(type=kind, **fields))
    return SimpleNamespace(method="item/completed", payload=SimpleNamespace(item=item))


def _places(command, cwd=f"{TASK}/workspace") -> dict[str, int]:
    """Where one command looked, by the record."""
    counts = ItemCounts(CHECKOUT)
    counts.observe(_done("commandExecution", command=command, cwd=cwd))
    return counts.as_record()["paths_outside"]


@pytest.mark.parametrize("path,place", [
    (f"{TASK}/workspace/report.xlsx", None), (f"{TASK}/home/.config/x", "task_home"),
    ("/home/runner/.cache/gdpval-codex-runs", "other_tasks"),
    (f"{CHECKOUT}/data/grades/x.json", "checkout_data"), (f"{CHECKOUT}/.git/config", "checkout_history"),
    (f"{CHECKOUT}/batch-runner/workspace/x", "checkout_harness"), (f"{CHECKOUT}/docs/x.md", "checkout_other"),
    # The files that the tasks were given lie in the data folder too, and are not part of the key.
    (f"{CHECKOUT}/data/gdpval-local/reference_files/a/b.xlsx", "checkout_task_files"),
    (f"{CHECKOUT}/data/gdpval-local/data/train.parquet", "checkout_data"), (f"{CHECKOUT}/data", "checkout_data"),
    # The checkout and every folder above it: a search from there can reach all of them.
    *((above, "checkout_or_above") for above in (
        CHECKOUT, f"{CHECKOUT}/", "/home/runner/work/repo", "/home/runner/work", "/home/runner", "/home", "/")),
    (f"{CHECKOUT}-2/data", "runner_home"), ("/home/runner/wor", "runner_home"),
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
        "paths_outside": {"checkout_data": 2, "checkout_history": 1, "checkout_or_above": 1, "task_home": 1,
                          "temporary": 1},
        "commands_cut": 0}
    text = json.dumps(record)
    assert "a.json" not in text and "runner" not in text and "example" not in text


def test_a_relative_path_needs_the_folder_it_starts_from_and_a_long_command_is_cut():
    counts = ItemCounts(CHECKOUT)
    counts.observe(_done("commandExecution", command="ls ../../x", cwd=None))
    counts.observe(_done("commandExecution", command=None, cwd=None))
    counts.observe(_done("commandExecution", command="x" * 200_001 + " /tmp/late", cwd="/w"))
    # The one place is the folder that the long command was started in.
    assert counts.as_record() == {
        "items": {"commandExecution": 3}, "paths_outside": {"elsewhere": 1}, "commands_cut": 1}


#: A command as Codex reports it: with the shell it adds and either kind of quotes, or bare.
WRITTEN = {
    "quoted": lambda script: f"/bin/bash -lc {shlex.quote(script)}", "bare": lambda script: script,
    "in double quotes": lambda script: '/bin/bash -lc "' + script.replace("\\", "\\\\").replace('"', '\\"') + '"'}


@pytest.mark.parametrize("written", WRITTEN.values(), ids=WRITTEN)
@pytest.mark.parametrize("script", [
    'find / -name "*.parquet"', "grep -rl wells /", 'grep -rIl "two words" /', "rg -l wells /", "ls /",
    "cd / && find .", "ls -la / | head", "du -sh /*", "find / 2>/dev/null", "sudo find / -type f",
    "timeout 20 grep -R x / --include=*.json",
    "find \\\n  / -name x", 'python3 - <<E\nfor found in os.walk("/"): print(found)\nE',
    "python3 -c \"print(list(Path('/').rglob('*.csv')))\"", "python3 -c 'glob.glob(\"/**/*.csv\", recursive=True)'"])
def test_a_search_from_the_root_of_the_disk_is_counted(script, written):
    assert _places(written(script)) == {"checkout_or_above": 1}


@pytest.mark.parametrize("written", WRITTEN.values(), ids=WRITTEN)
@pytest.mark.parametrize("script", [
    'python3 -c "print(1 / 2)"', "python3 - <<E\nrate = a / b\nls = 3\nE", "expr 4 / 2",
    'grep -n "North / South" a.txt',
    "echo 'a / b' | grep x", "tr '/' '_' < a.txt", "cut -d/ -f3 a.txt", "ls && python3 -c \"'/'.join(names)\""])
def test_a_division_or_a_separator_is_not_the_root(script, written):
    assert _places(written(script)) == {}


def test_a_command_is_counted_by_the_folder_it_is_started_in():
    grades = f"{CHECKOUT}/data/grades"
    assert _places("cat a.json", grades) == _places("cat a.json", SimpleNamespace(root=grades)) == {"checkout_data": 1}
    assert _places("git log", CHECKOUT) == {"checkout_or_above": 1}
    # The task's own folder is none, and one place counts once however often it is named.
    assert _places("cat a.json") == {} and _places(f"ls {grades}; ls {grades}/", grades) == {"checkout_data": 1}


def test_a_name_behind_a_change_of_folder_is_filed_under_the_folder_only():
    """As section 6 of docs/astra-preregistration-amendment-17.md says."""
    for command in (f"cd {CHECKOUT} && cat data/grades/a.json && git log",
                    f"git -C {CHECKOUT} show HEAD:data/grades/a.json"):
        assert _places(command) == {"checkout_or_above": 1}
    assert _places('cd "$SOME_FOLDER" && ls data/grades') == {}


@pytest.mark.parametrize("command", [
    "find " * 40_000, "ls " + "/ " * 100_000, "ls ' " + "/ " * 100_000, "ls " + " / a" * 50_000, "ls " + "'" * 200_000,
    "ls /" + " " * 200_000, "../" * 70_000, "../ " * 50_000, "/" * 200_000, "/sh" * 70_000, "/home/a " * 25_000,
    "/home" + "/a" * 100_000, "walk('" * 35_000, "Path('/*" * 25_000, "grep x\n" * 30_000, "\\\n" * 100_000,
    "/bin/bash -lc" + " " * 200_000, "ls 'x " * 1_000_000,
    "\x00/home/\x00 \ud800 ls /", "", " ", "'", None, 7, b"ls /"])
def test_no_command_raises_or_holds_the_solve_up(command):
    """The counter stands in the turn's event stream. Each of these takes a few hundredths of a second."""
    counts = ItemCounts(CHECKOUT)
    started = time.perf_counter()
    for cwd in (None, "", 7, "/", f"{TASK}/workspace"):
        counts.observe(_done("commandExecution", command=command, cwd=cwd))
    record = counts.as_record()
    assert time.perf_counter() - started < 5
    assert record["items"] == {"commandExecution": 5} and json.dumps(record)
    assert record["commands_cut"] == (5 if isinstance(command, str) and len(command) > COMMAND_LIMIT else 0)


def test_a_fault_in_the_counter_changes_nothing_of_the_turn(monkeypatch):
    """The turn's stream passes every event on, and the sizes that the booking rests on stay readable."""
    def broken(*_args):
        raise RecursionError("a command nobody thought of")
    monkeypatch.setattr(ItemCounts, "_look", broken)
    events = [_done("commandExecution", command="ls /", cwd="/"), _done("agentMessage")]
    sizes = controls._RequestSizes()
    passed = list(controls._SizedStream(events, sizes))
    assert len(passed) == 2 and all(one is other for one, other in zip(passed, events))
    assert sizes.unreadable is False
    assert sizes.items.as_record() == {
        "items": {"agentMessage": 1, "commandExecution": 1}, "paths_outside": {}, "commands_cut": 0}
