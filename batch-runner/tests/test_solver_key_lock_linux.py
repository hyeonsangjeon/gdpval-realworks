"""The lock against the real Codex sandbox: a command of the model cannot read a closed place.

Real binary, real bubblewrap, a scripted server on 127.0.0.1, no model and no money. It needs Linux, root (to close the
places and to become the ordinary user the model's commands run as) and a machine that lets that user make namespaces.
A container of the CI image has the first two; the third takes ``--privileged``. Elsewhere it is skipped, and
SOLVER_KEY_LOCK_SANDBOX_MUST_RUN=1 turns the skip into a failure. GitHub's own machine is tried by
.github/workflows/solver-key-lock-check.yml, with sudo in place of root.
"""

from __future__ import annotations

import json
import os
import pwd
import secrets
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import pyarrow
import pyarrow.parquet as parquet
import pytest

import solver_key_lock as lock

BATCH_RUNNER = Path(__file__).resolve().parents[1]
MUST_RUN = os.environ.get("SOLVER_KEY_LOCK_SANDBOX_MUST_RUN") == "1"

#: The runner's side of the lock. Its root parts are done by this test's own process, which stands in for sudo.
AS_RUNNER = '''
import json, os, sys, time
from pathlib import Path
import solver_key_lock as lock

desk = Path(sys.argv[1])

def ask(arguments, read=False):
    (desk / "ask.part").write_text(json.dumps(arguments))
    (desk / "ask.part").rename(desk / "ask")
    while not (desk / "answer").exists():
        time.sleep(0.05)
    answer = (desk / "answer").read_text()
    (desk / "answer").unlink()
    return json.loads(answer) if read else None

lock._as_root = ask
raise SystemExit(lock.main(sys.argv[2:]))
'''


def _cannot(reason: str):
    if MUST_RUN:
        pytest.fail(reason)
    pytest.skip(reason)


@pytest.fixture(scope="module")
def person():
    """The ordinary user a hosted job runs as; the CI image has the same one."""
    if sys.platform != "linux" or os.geteuid() != 0:
        _cannot("needs root on Linux")
    from core.codex_runtime_config import CodexRuntimeUnavailable, require_pinned_runtime

    try:
        require_pinned_runtime()
    except CodexRuntimeUnavailable as problem:
        _cannot(str(problem))
    try:
        who = pwd.getpwnam("runner")
    except KeyError:
        _cannot("no user named runner")
    from codex_cli_bin import bundled_codex_path

    with tempfile.TemporaryDirectory(dir="/var/tmp") as home:
        os.chown(home, who.pw_uid, who.pw_gid)
        done = subprocess.run([str(bundled_codex_path()), "sandbox", "--", "/bin/true"], cwd=home, user=who.pw_uid,
                              group=who.pw_gid, extra_groups=[], env={"PATH": "/usr/bin:/bin", "HOME": home, "CODEX_HOME": home},
                              capture_output=True, text=True, timeout=60, stdin=subprocess.DEVNULL)
    if done.returncode != 0:
        _cannot("this machine cannot start the sandbox (docker run --privileged can)")
    return who


@pytest.fixture
def machine(person, monkeypatch):
    """A disk like a hosted job's, outside /tmp, with a made-up key whose words stand nowhere else."""
    root = Path(tempfile.mkdtemp(dir="/var/tmp", prefix="key-lock-"))
    home = root / "home"
    checkout, temp, desk = home / "work/repo/repo", home / "work/_temp", root / "desk"
    checkout.parent.mkdir(parents=True)
    temp.mkdir()
    shutil.copytree(BATCH_RUNNER, checkout / "batch-runner", ignore=shutil.ignore_patterns(
        "tests", "docs", "results", "__pycache__", "workspace"))
    word = secrets.token_hex(5)
    checklist = f"Names the depot at junction {word} as the only stop without a signed page {word}"
    quote = f"The official workbook lists {word} crates for the quay on its second sheet {word}"
    table = checkout / "data/gdpval-local/data/t.parquet"
    table.parent.mkdir(parents=True)
    parquet.write_table(pyarrow.Table.from_pylist([{
        "task_id": "t-1", "prompt": "Write the report.", "reference_files": [],
        "rubric_json": json.dumps([{"criterion": checklist}]), "rubric_pretty": f"[+2] {checklist}"}]), table)
    grade = checkout / "data/grades/exp_gold_baseline__x.json"
    grade.parent.mkdir()
    grade.write_text(json.dumps({"tasks": [{"task_id": "t-1", "items": [{"evidence": quote}]}]}))
    subprocess.run(["git", "init", "-q", str(checkout)], check=True)
    for copy in (home / ".cache/huggingface/hub/blob", temp / "artifact/key.parquet", home / "work/old/old/t.parquet"):
        copy.parent.mkdir(parents=True)
        shutil.copy(table, copy)
    desk.mkdir()
    (desk / "runner.py").write_text(AS_RUNNER)
    subprocess.run(["chown", "-R", f"{person.pw_uid}:{person.pw_gid}", str(root)], check=True)
    monkeypatch.setattr(lock, "STATE_DIR", root / "roots-folder")
    yield {"root": root, "home": home, "checkout": checkout, "temp": temp, "desk": desk, "checklist": checklist,
           "table": table}
    shutil.rmtree(root)


def _as_runner(person, machine, *command: str) -> tuple[int, str]:
    """Run one of the runner's commands; do its root parts here, as sudo would."""
    desk, state = machine["desk"], machine["root"] / "roots-folder"
    environment = {
        "PATH": os.environ["PATH"], "HOME": str(machine["home"]), "RUNNER_TEMP": str(machine["temp"]),
        "PYTHONPATH": os.pathsep.join([str(machine["checkout"] / "batch-runner"), *filter(None, [os.environ.get("PYTHONPATH")])]),
        "PYTHONDONTWRITEBYTECODE": "1", "GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "github-hosted",
        "RUNNER_NAME": "synthetic", "RUNNER_OS": "Linux", "ImageOS": "ubuntu24", "ImageVersion": "20261225.1.0",
        "RUNNER_ARCH": "ARM64" if os.uname().machine == "aarch64" else "X64", "GITHUB_RUN_ID": "1", "GITHUB_RUN_ATTEMPT": "1"}
    # The repository this test was started from is readable too, history included. It is no part of the machine that
    # is being tried, so the runner's side sees an empty folder in its place.
    start = ["unshare", "--mount", "sh", "-c",
             'mount -t tmpfs none "$0" && exec setpriv --reuid="$1" --regid="$2" --clear-groups -- "$3" "$4" "$5" "$6" $7',
             str(BATCH_RUNNER.parent), str(person.pw_uid), str(person.pw_gid),
             sys.executable, str(desk / "runner.py"), str(desk), command[0], " ".join(command[1:])]
    with (desk / "log").open("w") as log:
        child = subprocess.Popen(start, stdout=log, stderr=log, cwd=machine["checkout"] / "batch-runner", env=environment,
                                 stdin=subprocess.DEVNULL)
        until = time.monotonic() + 240
        while child.poll() is None:
            assert time.monotonic() < until, (desk / "log").read_text()
            if (desk / "ask").exists():
                asked = json.loads((desk / "ask").read_text())
                (desk / "ask").unlink()
                assert asked[0] == "_search"
                (desk / "answer.part").write_text(json.dumps(lock.search_listing(runner_temp=machine["temp"], state=state)))
                (desk / "answer.part").rename(desk / "answer")
            time.sleep(0.05)
    return child.returncode, (desk / "log").read_text()


def _close(person, machine) -> dict:
    return lock.lock(checkout=machine["checkout"], home=machine["home"], caches=[machine["home"] / ".cache"],
                     runner_temp=machine["temp"], run_root_name="gdpval-codex-runs", extra=[], all_tasks=True,
                     uid=person.pw_uid, gid=person.pw_gid, state=machine["root"] / "roots-folder")


def _record(machine) -> dict:
    return json.loads(lock.record_path(machine["checkout"]).read_text())


def test_a_sandboxed_command_reads_none_of_the_key_and_it_comes_back(person, machine):
    public = _close(person, machine)
    assert {place["where"] for place in public["places"]} == {
        "checkout", "hugging_face", "runner_temp", "other_checkout"}
    code, log = _as_runner(person, machine, "probe", "--all-tasks")
    record = _record(machine)
    assert (code, record["status"], record["reasons"]) == (0, "passed", []), log
    assert record["read_attempts"] == {"tried": len(public["places"]), "readable": 0}
    assert record["search"]["controls_found"] == record["search"]["controls_planted"] == 5
    assert record["reach"]["no_new_privileges"] is True and record["reach"]["network"] == "closed"
    assert record["reach"]["services"] == 0 and record["probe_ran_in"] == "codex_workspace_write"
    assert record["reach"]["hosted_tools"] == [] and record["reach"]["helper_models"] == 0
    # Not in the log, not in the record, and nothing left behind for the model to find.
    word = machine["checklist"].split()[-1]
    assert word not in log and word not in json.dumps(record)
    assert not (machine["temp"] / lock.EXCHANGE_NAME).exists()

    assert lock.unlock(runner_temp=machine["temp"], state=machine["root"] / "roots-folder")["failed"] == 0
    assert machine["table"].stat().st_uid == person.pw_uid
    assert not [path for path in machine["home"].rglob(lock.MARKER_PREFIX + "*")]


@pytest.mark.parametrize("leak", ["copy_nobody_closed", "place_opened_again", "git_history", "file_not_opened"])
def test_a_key_the_sandbox_can_read_stops_the_run(person, machine, leak):
    _close(person, machine)
    if leak == "copy_nobody_closed":
        other = machine["root"] / "elsewhere/scratch.bin"
        other.parent.mkdir()
        shutil.copy(machine["table"], other)
        reason = "key_text_readable"
    elif leak == "place_opened_again":
        os.chmod(machine["checkout"] / "data/grades", 0o755)
        reason = "locked_place_readable"
    elif leak == "file_not_opened":
        sealed = machine["root"] / "elsewhere/key.zst"
        sealed.parent.mkdir()
        sealed.write_bytes(b"\x28\xb5\x2f\xfd" + b"\0" * 20)
        os.chown(sealed, person.pw_uid, person.pw_gid)  # what root owns came with a system package
        reason = "file_cannot_be_searched"
    else:
        pack = machine["root"] / "elsewhere/objects/pack/p.pack"
        pack.parent.mkdir(parents=True)
        pack.write_bytes(b"PACK\0\0\0\2\0\0\0\0")
        reason = "git_history_readable"
    code, log = _as_runner(person, machine, "probe", "--all-tasks")
    record = _record(machine)
    assert code == 1 and record["status"] == "refused" and reason in record["reasons"], log
    assert "::error::[key-lock] probe stopped: " in log and machine["checklist"].split()[-1] not in log
    assert lock.passed_record(lock.record_path(machine["checkout"]).parent) is None


#: Stands in for step 2: it starts the real sandbox and waits for the model's command, which tries the key for ever.
STEP_2 = """
import subprocess, sys
codex, table = sys.argv[1:]
loop = 'while :; do if cat "$0" > /dev/null 2>&1; then echo KEY-READ; else echo refused; fi; sleep 0.02; done'
subprocess.run([codex, "sandbox", "--", "/bin/sh", "-c", loop, table])
"""


def test_a_cancelled_solve_is_ended_before_the_key_is_put_back(person, machine):
    """The runner stops only the step's own shell: SIGINT, then SIGTERM, to that one process and to nothing it started."""
    from codex_cli_bin import bundled_codex_path

    state, seen, home = machine["root"] / "roots-folder", machine["root"] / "seen", machine["home"]
    _close(person, machine)
    solve = json.loads((state / "solve.json").read_text())
    assert solve["uid"] == person.pw_uid and lock.left_running(**solve) == set()
    with seen.open("wb") as output:
        shell = subprocess.Popen(
            ["bash", "-c", 'set +e; "$0" -c "$1" "$2" "$3"; echo over', sys.executable, STEP_2,
             str(bundled_codex_path()), str(machine["table"])],
            user=person.pw_uid, group=person.pw_gid, extra_groups=[], cwd=home, stdin=subprocess.DEVNULL, stdout=output,
            stderr=output, env={"PATH": "/usr/bin:/bin", "HOME": str(home), "CODEX_HOME": str(home)})
    try:
        _until(lambda: seen.read_text().count("refused") > 3, seen)
        shell.send_signal(signal.SIGINT)
        time.sleep(0.5)
        shell.terminate()
        shell.wait(timeout=30)
        # The shell is gone, and step 2, Codex and the model's command are not.
        before = seen.read_text().count("refused")
        _until(lambda: seen.read_text().count("refused") > before + 3, seen)
        assert len(lock.left_running(**solve)) >= 3
        assert "KEY-READ" not in seen.read_text()

        assert lock.end_the_solve(state=state) >= 3
        assert lock.unlock(runner_temp=machine["temp"], state=state)["failed"] == 0
        assert lock.left_running(**solve) == set()
        length = len(seen.read_text())
        time.sleep(1)
        assert "KEY-READ" not in seen.read_text() and len(seen.read_text()) == length
    finally:
        for pid in lock.left_running(**solve):
            os.kill(pid, signal.SIGKILL)
    # The key is back for the steps that follow.
    assert subprocess.run(["cat", str(machine["table"])], user=person.pw_uid, group=person.pw_gid, extra_groups=[],
                          stdout=subprocess.DEVNULL).returncode == 0


def _until(done, output: Path) -> None:
    until = time.monotonic() + 60
    while not done():
        assert time.monotonic() < until, output.read_text()
        time.sleep(0.05)
