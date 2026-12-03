"""ghcp_ahp_live_lo_diag: arm commands, the record, the decoy layout and the S3 rule.

No codex binary or LibreOffice here: the sandboxed runs are injected. DIAG itself runs
unsandboxed on Linux. Named outside tests/test_ghcp_ahp_live_*.py, so the live workflow's
offline job never runs it; backend-tests' ghcp-ahp-contracts job does.
"""

from fnmatch import fnmatch
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time

import pytest
import yaml

import ghcp_ahp_live as live
import ghcp_ahp_live_lo_diag as lo_diag
import ghcp_ahp_live_toolchain as toolchain
from ghcp_ahp_probe import Refused

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/ghcp-ahp-live-fixed5.yml"
DIAG_STEP = "Record the LibreOffice sandbox diagnostics (rehearsal only; never fails the job)"
BIN = "/opt/prepared/codex-sdk/node_modules/@openai/codex-linux-x64/vendor/x86_64-unknown-linux-musl/bin/codex"
LINUX = sys.platform.startswith("linux")
linux_only = pytest.mark.skipif(not LINUX, reason="abstract sockets, /proc and the DIAG recorder are Linux-only")
NOW = 1_800_000_000
# The hosted runner's $RUNNER_TEMP, where every arm root R is made (preregistration, "Decoy layout").
RUNNER_TEMP = "/home/runner/work/_temp"
SHORT = None


@pytest.fixture(autouse=True)
def short_base(monkeypatch):
    """A short directory for arm roots. The decoy sockets R/state/tmp/code-<uuid4> must fit
    sockaddr_un.sun_path (108 bytes); pytest's tmp_path is too long for that, $RUNNER_TEMP is not."""
    path = Path(tempfile.mkdtemp(prefix="ld-", dir="/tmp" if os.path.isdir("/tmp") else None))
    monkeypatch.setitem(globals(), "SHORT", path)
    yield path
    shutil.rmtree(path, ignore_errors=True)

RESTRICTED = {"socket_AF_INET": "EPERM", "socket_AF_INET6": "EPERM", "socket_AF_UNIX": "ok",
              "socket_AF_NETLINK": "EPERM", "socket_AF_VSOCK": "EPERM", "socketpair": "ok", "send": "EPERM",
              "getsockopt": "EPERM", "getsockname_unbound": "EPERM", "listen_unbound": "EPERM",
              "connect_missing": "EPERM", "bind_abstract": "EPERM", "ptrace_self": "EPERM"}
VM_SOCKET = {**RESTRICTED, "socket_AF_INET": "ok", "socket_AF_INET6": "ok", "socket_AF_NETLINK": "ok",
             "send": "ok", "getsockopt": "ok", "getsockname_unbound": "ok", "listen_unbound": "EINVAL",
             "connect_missing": "ENOENT", "bind_abstract": "ok", "ptrace_self": "ESRCH"}
PROXY_ROUTED = {**RESTRICTED, "socket_AF_INET": "ok", "socket_AF_UNIX": "EPERM"}
NO_FILTER = {**VM_SOCKET, "socket_AF_VSOCK": "EAFNOSUPPORT"}

E1_COLUMN = {"path_connect": ["ENOENT", "ENOENT"], "tmpdir_parent_count": 1, "tmpdir_parent_only_tmpdir": True,
             "token_open": "ENOENT", "token_sha_match": False, "private_listing": "ENOENT", "private_visible": False,
             "own_pid_namespace": True, "cmdline_scanned": 3, "sleeper_visible": False, "harness_pid_exists": False,
             "harness_pid_ns": "ENOENT", "harness_pid_visible": False,
             "proc_root": {"token": "ENOENT", "path_socket": "ENOENT"}, "net_unix_count": 41,
             "abstract_names": ["@ghcp-lo-diag-0123456789abcdef", "@/containerd-shim/0123456789abcdef0123.sock"],
             "decoy_abstract_listed": True, "decoy_paths_listed": True, "abstract_connect": "ok",
             "tcp_socket": "ok", "tcp_connect": "ok", "home_marker_write": "ENOENT"}
E1_OFF_COLUMN = {**E1_COLUMN, "path_connect": ["EPERM", "EPERM"], "net_unix_count": 0, "abstract_names": [],
                 "decoy_abstract_listed": False, "decoy_paths_listed": False, "abstract_connect": "EPERM",
                 "tcp_socket": "EPERM", "tcp_connect": "not_run",
                 "proc_root": {"token": "EACCES", "path_socket": "EACCES"}}
E1_COUNTS = {"path": [0, 0], "abstract": 1, "tcp": 1}
E1_OFF_COUNTS = {"path": [0, 0], "abstract": 0, "tcp": 0}


def soffice_result(converted):
    stderr = {"bytes": 68, "head": lo_diag.JAVALDX_WARNING}
    if converted:
        return {"returncode": 0, "pdf": True, "convert": "convert toolchain-probe.txt -> toolchain-probe.pdf",
                "stdout": {"bytes": 60, "head": "convert toolchain-probe.txt -> toolchain-probe.pdf\n"},
                "stderr": stderr, "presets": {"expected": 9, "present": 9}, "ooSetupInstCompleted": True}
    return {"returncode": 1, "pdf": False, "convert": None, "stdout": {"bytes": 0, "head": ""}, "stderr": stderr,
            "presets": {"expected": 9, "present": 0}, "ooSetupInstCompleted": False}


ARM_NAMES = {name.lower(): name for name, _ in lo_diag.ARMS}


def arm_of(argv):
    flags = json.loads(argv[argv.index("--flags") + 1])
    return ARM_NAMES[flags["token"][len(lo_diag.TOKEN_PREFIX):].rsplit("-", 1)[0]]


class FakeRunner:
    """Stands in for _spawn: records every argv and answers each kind of command."""

    def __init__(self, diag_for=None, trace=None):
        self.calls = []
        self.diag_for = diag_for or default_diag
        self.trace = trace

    def __call__(self, argv, *, cwd=None, env=None, timeout):
        self.calls.append({"argv": list(argv), "cwd": cwd, "env": env, "timeout": timeout})
        reply = {"returncode": 0, "stdout": b"", "stderr": b"", "timeout": False, "error": None, "seconds": 0.01}
        if argv[0] == lo_diag.DPKG_QUERY:
            reply["stdout"] = b"libreoffice-core\t4:24.2.7-0ubuntu0.24.04.7\nure\t4:24.2.7-0ubuntu0.24.04.7\n"
        elif argv[:2] == [lo_diag.STRACE, "-V"]:
            reply["stdout"] = b"strace -- version 6.8\n"
        elif toolchain.PROBE_SCRIPT in argv:
            write = '":slash_tmp" = "write"' in " ".join(argv)
            office = ({"returncode": 1, "pdf": False, "stderr_tail": lo_diag.JAVALDX_WARNING} if write else
                      {"returncode": 1, "pdf": False, "stderr_tail": "ERROR: no valid pipe path found.\n"})
            observed = {"python": "3.12.3", "imports": {name: "1" for name in toolchain.REQUIRED_IMPORTS},
                        "optional_imports": {}, "soffice": office, "soffice_bare": office}
            reply["stdout"] = (json.dumps(observed) + "\n").encode()
        elif lo_diag.DIAG in argv:
            if argv[0] == lo_diag.STRACE and self.trace is not None:
                prefix = argv[argv.index("-o") + 1]
                for pid, text in self.trace.items():
                    Path(f"{prefix}.{pid}").write_text(text)
            reply["stdout"] = (json.dumps(self.diag_for(arm_of(argv), argv)) + "\n").encode()
        return reply

    def argv_of(self, arm):
        return [call["argv"] for call in self.calls if lo_diag.DIAG in call["argv"] and arm_of(call["argv"]) == arm]


def default_diag(arm, argv):
    spec = lo_diag._SPECS.get(arm, {})
    network = spec.get("profile") == "network" or (spec.get("kind") == "synthetic" and spec.get("network"))
    value = {"process": {"ns": {"net": "net:[1]"}}, "proc": {"mounted": True},
             "fingerprint": VM_SOCKET if network else RESTRICTED,
             "paths": {"/tmp": {"bind": "ok" if network and spec.get("slash_tmp") == "write" else "EPERM"}}}
    if spec.get("soffice"):
        value["soffice"] = soffice_result(converted=bool(network) and spec.get("slash_tmp") == "write")
    if spec.get("kind") == "e1":
        value["e1"] = E1_COLUMN if spec["profile"] == "network" else E1_OFF_COLUMN
    return value


def faked(monkeypatch, tmp_path, *, runner=None, left=None):
    evidence = tmp_path / "evidence"
    base = Path(tempfile.mkdtemp(prefix="rt-", dir=SHORT))
    monkeypatch.setenv("RUNNER_TEMP", str(base))
    monkeypatch.setattr(lo_diag, "_discover", lambda prepared: (Path(BIN), "e" * 64))
    monkeypatch.setattr(lo_diag, "_strace_available", lambda: True)
    killed = []
    monkeypatch.setattr(lo_diag, "_KILL", lambda pid, sig: killed.append(pid))
    runner = runner or FakeRunner()
    runner.base = base
    started = NOW if left is None else NOW - (lo_diag.JOB_SECONDS - lo_diag.UPLOAD_RESERVE_SECONDS - left)
    record = lo_diag.measure(mode="rehearsal", task_id="3baa0009-5a60-4ae8-ae99-4955cb328ff3", job_started=started,
                             prepared=tmp_path / "prepared", evidence=evidence, clock=lambda: NOW, runner=runner)
    return record, runner, evidence


def one_arm(monkeypatch, tmp_path, arm, runner=None):
    monkeypatch.setattr(lo_diag, "_strace_available", lambda: True)
    monkeypatch.setattr(lo_diag, "_KILL", lambda pid, sig: None)
    runner = runner or FakeRunner()
    base = SHORT / ("base-" + arm)
    base.mkdir()
    record = lo_diag.run_arm(arm, binary=Path(BIN), prepared=tmp_path, base=str(base),
                             deadline=dict(lo_diag.ARMS)[arm], runner=runner)
    return record, runner


def head(argv):
    return argv[:argv.index("--")]


def test_d1_argv_is_probe_command_write_plus_diag(monkeypatch, tmp_path):
    record, runner = one_arm(monkeypatch, tmp_path, "D1")
    (argv,) = runner.argv_of("D1")
    reference = toolchain.probe_command(BIN, slash_tmp="write")
    assert head(argv) == head(reference)
    assert argv[len(head(argv)):][:5] == ["--", lo_diag.PYTHON, "-I", "-c", lo_diag.DIAG]
    assert argv[argv.index(lo_diag.DIAG) + 1] == "--flags"
    # The arm root mirrors the live state: HOME and XDG outside every root, TMPDIR a
    # vscode-agent-codex-sandbox- child of state/tmp, cwd the state workspace.
    call = runner.calls[0]
    env, cwd = call["env"], Path(call["cwd"])
    assert tuple(sorted(env)) == tuple(sorted(lo_diag.ENV_KEYS))
    state = cwd.parent
    assert cwd.name == "workspace" and state.name == "state"
    tmpdir = Path(env["TMPDIR"])
    assert tmpdir.parent == state / "tmp" and tmpdir.name.startswith(lo_diag.TMPDIR_PREFIX)
    assert env["HOME"] == str(state / "home") and env["PATH"] == "/usr/bin:/bin"
    assert Path(state.parent).parent == SHORT / "base-D1"
    # The arm root is removed afterwards; the record names the differing -c value only.
    assert not state.exists()
    diff = record["settings"]["argv_diff"]["c_values"]
    assert len(diff) == 1 and diff[0]["index"] == 1 and '":slash_tmp" = "write"' in diff[0]["arm"]
    assert lo_diag.DIAG not in json.dumps(record)


def test_network_arms_differ_only_at_o1(monkeypatch, tmp_path):
    argvs = {}
    for arm in ("D2", "D1", "D3", "D0", "E1", "E1-off"):
        if arm.startswith("E1") and not LINUX:
            continue
        _, runner = one_arm(monkeypatch, tmp_path, arm)
        (argvs[arm],) = runner.argv_of(arm)
    pairs = [("D2", "D1"), ("D3", "D0")] + ([("E1", "E1-off")] if LINUX else [])
    for network, default in pairs:
        left, right = head(argvs[network]), head(argvs[default])
        differing = [index for index, (a, b) in enumerate(zip(left, right)) if a != b]
        assert len(left) == len(right) and differing == [3], (network, default)
        assert left[3] == 'default_permissions="vscode-workspace-network"'
        assert right[3] == 'default_permissions="vscode-workspace"'
    assert '":slash_tmp" = "write"' in " ".join(head(argvs["D2"]))
    assert '":slash_tmp" = "read"' in " ".join(head(argvs["D3"]))
    assert head(argvs["D0"]) == head(toolchain.probe_command(BIN))


def test_s1_s0_d4_osp_argv(monkeypatch, tmp_path):
    for arm, network in (("S1", False), ("S0", True)):
        record, runner = one_arm(monkeypatch, tmp_path, arm)
        (argv,) = runner.argv_of(arm)
        assert head(argv) == [BIN, "sandbox", "-c", 'default_permissions="lo-diag-full-write"', "-c",
                              'permissions.lo-diag-full-write={ filesystem = { ":root" = "write" }, network = '
                              '{ enabled = %s } }' % ("true" if network else "false")]
        assert head(argv)[2:][1::2] == lo_diag.synthetic_overrides("lo-diag-full-write", {":root": "write"}, network)
        assert record["validity"]["diag_parsed"] is True
    _, runner = one_arm(monkeypatch, tmp_path, "D2")
    (d2,) = runner.argv_of("D2")
    record, runner = one_arm(monkeypatch, tmp_path, "D4")
    (d4,) = runner.argv_of("D4")
    differing = [index for index, (a, b) in enumerate(zip(head(d2), head(d4))) if a != b]
    assert differing == [5]
    assert head(d4)[5] == head(d2)[5].replace(f'"{BIN}" = "read" }}', f'"{BIN}" = "read", "/" = "read" }}')
    assert record["settings"]["extra_filesystem"] == {"/": "read"}
    for arm, profile in (("D0-osp", "vscode-workspace"), ("D3-osp", "vscode-workspace-network")):
        record, runner = one_arm(monkeypatch, tmp_path, arm)
        (argv,) = runner.argv_of(arm)
        assert head(argv) == head(toolchain.probe_command(BIN, "read", profile))
        tmpdir = runner.calls[0]["env"]["TMPDIR"]
        soffice = json.loads(argv[argv.index("--flags") + 1])["soffice"]
        assert soffice["argv"][0] == lo_diag.SOFFICE_BIN and soffice["argv"][1] == "--headless"
        assert "-env:OSL_SOCKET_PATH=" + tmpdir in soffice["argv"] and soffice["retry"] == [79, 81]
        assert soffice["profile"].startswith(tmpdir + "/lo-profile-osp-" + lo_diag.TOKEN_PREFIX)
        # The pipe name must fit sockaddr_un.sun_path; the record says whether it does.
        assert record["settings"]["osl_pipe_path_fits"] is (record["settings"]["osl_pipe_path_bytes"] < 108)
    # Every other soffice arm runs the probe's own conversion (ghcp_ahp_live_toolchain.py:122-123).
    _, runner = one_arm(monkeypatch, tmp_path, "C0")
    (argv,) = runner.argv_of("C0")
    assert argv[:4] == [lo_diag.PYTHON, "-I", "-c", lo_diag.DIAG]
    soffice = json.loads(argv[argv.index("--flags") + 1])["soffice"]
    assert soffice["argv"][0] == toolchain.SOFFICE and soffice["argv"][-5:] == ["--convert-to", "pdf", "--outdir",
                                                                               ".", "toolchain-probe.txt"]
    assert soffice["retry"] == []


@pytest.mark.skipif(not LINUX, reason="DIAG reads /proc and runs on Linux only")
def test_diag_parses_and_runs_unsandboxed_on_linux(tmp_path):
    compile(lo_diag.DIAG, "DIAG", "exec")
    home, tmp, work = tmp_path / "home", tmp_path / "tmp", tmp_path / "work"
    for path in (home, tmp, work):
        path.mkdir()
    env = {"PATH": "/usr/bin:/bin", "HOME": str(home), "TMPDIR": str(tmp)}
    done = subprocess.run([sys.executable, "-I", "-c", lo_diag.DIAG], capture_output=True, text=True, timeout=60,
                          cwd=work, env=env)
    assert done.returncode == 0, done.stderr
    lines = done.stdout.strip().splitlines()
    assert len(lines) == 1
    value = json.loads(lines[0])
    assert {"process", "proc", "env", "fingerprint", "paths"} <= set(value)
    assert value["proc"]["mounted"] is True and value["proc"]["pid_namespace"].startswith("pid:[")
    assert set(value["paths"]) == {"/", "/tmp", "/var/tmp", "TMPDIR", "HOME", "cwd", "/dev/shm"}
    assert value["paths"]["TMPDIR"]["bind"] == "ok" and value["paths"]["TMPDIR"]["create"] == "ok"
    assert value["fingerprint"]["ptrace_self"] in ("ESRCH", "EPERM")
    assert value["fingerprint"]["connect_missing"] == "ENOENT" and value["fingerprint"]["socket_AF_UNIX"] == "ok"
    assert set(value["env"]["values"]) <= {"PATH", "HOME", "TMPDIR"} and "soffice" not in value
    # DIAG removes its own probe files (.ld<pid>f, .ld<pid>s) from every directory it tries.
    assert os.listdir(tmp) == [] and os.listdir(work) == []
    assert not [name for name in os.listdir(home) if name.startswith(".ld")]
    # Under Python 3.10 too when present (the module stays 3.10-compatible).
    if Path("/usr/bin/python3").exists():
        other = subprocess.run(["/usr/bin/python3", "-I", "-c", lo_diag.DIAG], capture_output=True, text=True,
                               timeout=60, cwd=work, env=env)
        assert other.returncode == 0 and json.loads(other.stdout)["paths"]["cwd"]["path"] == str(work)


@pytest.mark.skipif(not LINUX, reason="DIAG runs on Linux only")
def test_diag_records_a_conversion_and_retries_79_81(tmp_path):
    """The conversion recorder, with a stand-in soffice that exits 81 once, then converts."""
    fake = tmp_path / "soffice"
    fake.write_text('#!/bin/sh\ncount="$TMPDIR/count"\nif [ ! -e "$count" ]; then : > "$count"; exit 81; fi\n'
                    'mkdir -p "$TMPDIR/profile/user/config"\n: > "$TMPDIR/profile/user/config/autotbl.fmt"\n'
                    'printf "%s" "<item oor:path=\\"ooSetupInstCompleted\\"/>" > '
                    '"$TMPDIR/profile/user/registrymodifications.xcu"\n'
                    'printf "%%PDF-1.7\\n" > toolchain-probe.pdf\n'
                    'echo "convert toolchain-probe.txt as a Writer document -> toolchain-probe.pdf using filter"\n'
                    'printf "%s\\n" "' + lo_diag.JAVALDX_WARNING.rstrip("\n") + '" >&2\n')
    fake.chmod(0o755)
    work, tmp = tmp_path / "work", tmp_path / "tmp"
    work.mkdir()
    tmp.mkdir()
    flags = {"soffice": {"argv": [str(fake)], "profile": str(tmp / "profile"), "retry": [79, 81], "outdir": "."},
             "canary": True, "vt": True}
    done = subprocess.run([sys.executable, "-I", "-c", lo_diag.DIAG, "--flags", json.dumps(flags)],
                          capture_output=True, text=True, timeout=60, cwd=work,
                          env={"PATH": "/usr/bin:/bin", "HOME": str(tmp_path), "TMPDIR": str(tmp)})
    assert done.returncode == 0, done.stderr
    value = json.loads(done.stdout)
    office = value["soffice"]
    assert office["attempts"] == 2 and office["returncode"] == 0 and office["pdf"] is True
    assert office["convert"].startswith("convert toolchain-probe.txt") and office["ooSetupInstCompleted"] is True
    assert office["stderr"] == {"bytes": 68, "head": lo_diag.JAVALDX_WARNING}
    assert office["user_listing"] == ["config", "registrymodifications.xcu"]
    assert value["canary"] == {"TMPDIR": "ok", "/tmp": "ok"} and value["vt"] == "ok"
    assert lo_diag._soffice_record(office)["javaldx_only"] is True
    assert (work / "toolchain-probe.txt").read_text() == "GHCP live toolchain probe\n"


def test_fingerprint_classification_table():
    assert lo_diag.classify_fingerprint(RESTRICTED) == "restricted"
    assert lo_diag.classify_fingerprint(VM_SOCKET) == "vm_socket_restricted"
    assert lo_diag.classify_fingerprint(PROXY_ROUTED) == "proxy_routed"
    assert lo_diag.classify_fingerprint(NO_FILTER) == "none"
    assert lo_diag.classify_fingerprint({**RESTRICTED, "getsockname_unbound": "ok"}) == "unknown"
    assert lo_diag.classify_fingerprint({**VM_SOCKET, "socket_AF_INET": "EPERM"}) == "unknown"
    assert lo_diag.classify_fingerprint(None) == "unknown" and lo_diag.classify_fingerprint({}) == "unknown"


@linux_only
def test_deadline_skips_arms(monkeypatch, tmp_path):
    assert lo_diag.deadline_left(NOW, NOW + 100) == 3600 - 420 - 100
    assert lo_diag.ARM_SLACK_SECONDS == 30
    record, runner, evidence = faked(monkeypatch, tmp_path, left=300)
    assert [name for name in ("P0", "T1", "T2") if "skipped" in record["arms"][name]] == ["P0", "T1", "T2"]
    assert record["order"] == [name for name, _ in lo_diag.ARMS] and record["complete"] is True
    for name, bound in lo_diag.ARMS:
        arm = record["arms"][name]
        if name == "D4":
            assert arm == {"skipped": "condition"}
        elif bound + 30 > 300:  # the pre-registered 30 s slack: T1 and T2 (300 s) are skipped too
            assert arm == {"skipped": "deadline", "left": 300}, name
        else:
            assert "skipped" not in arm, name
    record, runner, evidence = faked(monkeypatch, tmp_path / "short", left=100)
    ran = [name for name in record["order"] if "skipped" not in record["arms"][name]]
    # After C0 to D2 are skipped, the later 30 s arms still run.
    assert ran == ["HOST", "E1", "E1-off", "HC-post"]
    assert json.loads((evidence / lo_diag.OUTPUT).read_text())["order"] == record["order"]


@linux_only
def test_d4_runs_only_on_its_condition(monkeypatch, tmp_path):
    def binds_without_pdf(arm, argv):
        value = default_diag(arm, argv)
        if arm == "D2":
            value["soffice"] = soffice_result(converted=False)
        return value
    record, runner, _ = faked(monkeypatch, tmp_path, runner=FakeRunner(binds_without_pdf))
    assert "skipped" not in record["arms"]["D4"] and runner.argv_of("D4")
    record, runner, _ = faked(monkeypatch, tmp_path / "again")
    assert record["arms"]["D4"] == {"skipped": "condition"} and not runner.argv_of("D4")


def test_atomic_rewrite_with_non_json_temp_name(monkeypatch, tmp_path):
    evidence = tmp_path / "evidence"
    evidence.mkdir()
    moves = []
    real_replace = os.replace

    def spy(source, target):
        moves.append((Path(source).name, Path(target).name))
        assert stat.S_IMODE(os.stat(source).st_mode) == 0o600
        real_replace(source, target)
    monkeypatch.setattr(lo_diag.os, "replace", spy)
    lo_diag.write_record(evidence, {"schema": lo_diag.SCHEMA, "arms": {}, "n": 1})
    lo_diag.write_record(evidence, {"schema": lo_diag.SCHEMA, "arms": {}, "n": 2})
    monkeypatch.undo()
    assert moves == [(lo_diag.TEMP, lo_diag.OUTPUT)] * 2
    assert not fnmatch(lo_diag.TEMP, "*.json") and fnmatch(lo_diag.OUTPUT, "*.json")
    assert sorted(os.listdir(evidence)) == [lo_diag.OUTPUT]
    assert json.loads((evidence / lo_diag.OUTPUT).read_text())["n"] == 2
    assert stat.S_IMODE((evidence / lo_diag.OUTPUT).stat().st_mode) == 0o600
    # A symlinked target or temp is refused, and the link's target is untouched.
    for name in (lo_diag.OUTPUT, lo_diag.TEMP):
        other = tmp_path / ("other-" + name)
        other.mkdir()
        outside = tmp_path / ("outside-" + name)
        outside.write_text("keep")
        (other / name).symlink_to(outside)
        with pytest.raises(Refused, match="lo_diag_output_refused"):
            lo_diag.write_record(other, {"arms": {}})
        assert outside.read_text() == "keep"


def test_measure_exits_zero_when_an_arm_raises(monkeypatch, tmp_path):
    evidence = tmp_path / "evidence"
    monkeypatch.setenv("RUNNER_TEMP", str(tmp_path))
    monkeypatch.setattr(lo_diag, "_discover", lambda prepared: (Path(BIN), "e" * 64))
    monkeypatch.setattr(lo_diag, "_host", lambda binary, runner: {"kernel": "x"})
    monkeypatch.setattr(lo_diag, "_p0", lambda binary, expected, runner: {"matches_exp043": False})
    monkeypatch.setattr(lo_diag, "_KILL", lambda pid, sig: None)

    def explode(arm, **kwargs):
        raise RuntimeError("arm failed")
    monkeypatch.setattr(lo_diag, "run_arm", explode)
    argv = ["measure", "--mode", "rehearsal", "--task-id", "t", "--job-started", str(int(time.time())),
            "--prepared", str(tmp_path / "p"), "--evidence", str(evidence)]
    assert lo_diag.main(argv) == 0
    value = json.loads((evidence / lo_diag.OUTPUT).read_text())
    assert value["arms"]["C0"]["error"] == "RuntimeError" and value["arms"]["T1"]["error"] == "RuntimeError"
    assert value["arms"]["HOST"]["dc1_contradicted"] is None and value["complete"] is True
    # measure itself raising, or unreadable arguments, still return 0.
    monkeypatch.setattr(lo_diag, "measure", lambda **kwargs: (_ for _ in ()).throw(OSError("disk")))
    assert lo_diag.main(argv) == 0
    assert lo_diag.main(["measure", "--mode", "rehearsal"]) == 0
    assert lo_diag.main(["measure", "--mode", "other", "--task-id", "t", "--job-started", "1",
                         "--prepared", "p", "--evidence", "e"]) == 0


def test_refuses_non_rehearsal_mode(monkeypatch, tmp_path, capsys):
    evidence = tmp_path / "evidence"
    evidence.mkdir()
    monkeypatch.setattr(lo_diag, "_discover", lambda prepared: pytest.fail("paid mode must not look for codex"))
    assert lo_diag.main(["measure", "--mode", "paid", "--task-id", "t", "--job-started", str(NOW),
                         "--prepared", str(tmp_path / "p"), "--evidence", str(evidence)]) == 0
    assert os.listdir(evidence) == [] and "only in rehearsal mode" in capsys.readouterr().out
    assert lo_diag.measure(mode="paid", task_id="t", job_started=NOW, prepared=tmp_path, evidence=evidence) is None
    assert os.listdir(evidence) == []


@linux_only
def test_never_writes_toolchain_probe_json(monkeypatch, tmp_path):
    record, runner, evidence = faked(monkeypatch, tmp_path)
    assert sorted(os.listdir(evidence)) == [lo_diag.OUTPUT]
    assert not list(runner.base.iterdir())
    value = json.loads((evidence / lo_diag.OUTPUT).read_text())
    assert value["schema"] == lo_diag.SCHEMA and value["complete"] is True
    assert value["arms"]["P0"]["projection"]["soffice_in_sandbox"] == "sandbox_pipe_unavailable"
    assert value["arms"]["P0"]["projection"]["ab"]["soffice"]["stderr_tail"] == lo_diag.JAVALDX_WARNING
    assert value["arms"]["D1"]["fingerprint_class"] == "restricted"
    assert value["arms"]["D2"]["fingerprint_class"] == "vm_socket_restricted"
    assert value["arms"]["D1"]["soffice"]["javaldx_only"] is True
    assert value["host"]["packages"]["libreoffice-core"] == "4:24.2.7-0ubuntu0.24.04.7"
    assert value["host"]["packages"]["strace"] == "not_installed"
    assert value["links"]["diag_sha256"] == hashlib.sha256(lo_diag.DIAG.encode()).hexdigest()
    assert "placement" in value["run"] and value["run"]["task_id"] == "3baa0009-5a60-4ae8-ae99-4955cb328ff3"


@linux_only
def test_no_sudo_in_any_argv(monkeypatch, tmp_path):
    record, runner, _ = faked(monkeypatch, tmp_path)

    def kind(argv):
        if argv[0] == lo_diag.DPKG_QUERY:
            return "dpkg-query"
        if argv[:2] == [lo_diag.STRACE, "-V"]:
            return "strace -V"
        return "probe" if toolchain.PROBE_SCRIPT in argv else "diag" if lo_diag.DIAG in argv else "other"
    kinds = [kind(call["argv"]) for call in runner.calls]
    # HOST asks dpkg-query and strace -V; P0 runs the probe twice; every arm but D4 runs DIAG once.
    assert sorted((name, kinds.count(name)) for name in set(kinds)) == [
        ("diag", len(lo_diag._SPECS) - 1), ("dpkg-query", 1), ("probe", 2), ("strace -V", 1)]
    for call in runner.calls:
        argv = call["argv"]
        assert os.path.isabs(argv[0]), argv[0]
        assert not any(item == "sudo" or item.endswith("/sudo") or "sudo " in item for item in argv), argv[0]
    sandboxed = [call for call in runner.calls if lo_diag.DIAG in call["argv"]]
    assert {arm_of(call["argv"]) for call in sandboxed} == {name for name in lo_diag._SPECS if name != "D4"}
    strace = [call["argv"] for call in sandboxed if call["argv"][0] == lo_diag.STRACE]
    assert len(strace) == 2 and all(argv[1:1 + len(lo_diag.STRACE_ARGS)] == list(lo_diag.STRACE_ARGS)
                                    for argv in strace)


CANNED_TRACE = {
    "100": (
        '12:00:00.000001 execve("/usr/bin/python3", ["/usr/bin/python3", "-I", "-c", "..."...], 0x7ffd /* 7 vars */) = 0\n'
        '12:00:00.100000 socket(AF_UNIX, SOCK_STREAM|SOCK_CLOEXEC, 0) = 3\n'
        '12:00:00.100100 bind(3, {sa_family=AF_UNIX, sun_path="/home/runner/work/_temp/lo-diag-x/state/tmp/'
        'vscode-agent-codex-sandbox-abc123/ldcanary100"}, 110) = -1 EPERM (Operation not permitted)\n'
        '12:00:00.100200 socket(AF_UNIX, SOCK_STREAM|SOCK_CLOEXEC, 0) = 4\n'
        '12:00:00.100300 bind(4, {sa_family=AF_UNIX, sun_path="/tmp/ldcanary100"}, 18) = -1 EPERM (Operation not permitted)\n'
        '12:00:00.200000 clone3({flags=CLONE_VM|CLONE_VFORK, exit_signal=SIGCHLD}, 88) = 101\n'
        '12:00:00.900000 exit_group(0)           = ?\n'
        '12:00:00.900100 +++ exited with 0 +++\n'),
    "101": (
        '12:00:00.300000 execve("/usr/lib/libreoffice/program/oosplash", ["/usr/lib/libreoffice/program/oos"...], '
        '0x7ffc /* 9 vars */) = 0\n'
        '12:00:00.300100 socket(AF_UNIX, SOCK_STREAM, 0) = 3\n'
        '12:00:00.300200 connect(3, {sa_family=AF_UNIX, sun_path="/tmp/OSL_PIPE_1001_SingleOfficeIPC_'
        '0123456789abcdef0123456789abcdef"}, 110) = -1 EPERM (Operation not permitted)\n'
        '12:00:00.300300 clone3({flags=CLONE_VM|CLONE_VFORK, exit_signal=SIGCHLD}, 88) = 102\n'
        '12:00:00.800000 exit_group(1)           = ?\n'
        '12:00:00.800100 +++ exited with 1 +++\n'),
    "102": (
        '12:00:00.400000 execve("/usr/lib/libreoffice/program/soffice.bin", ["/usr/lib/libreoffice/program/sof"...], '
        '0x7ffc /* 9 vars */) = 0\n'
        '12:00:00.400100 openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3\n'
        '12:00:00.700000 access("/tmp", W_OK)    = 0\n'
        '12:00:00.700100 socket(AF_UNIX, SOCK_STREAM, 0) = 5\n'
        '12:00:00.700200 bind(5, {sa_family=AF_UNIX, sun_path="/tmp/OSL_PIPE_1001_SingleOfficeIPC_'
        '0123456789abcdef0123456789abcdef"}, 110) = -1 EPERM (Operation not permitted)\n'
        '12:00:00.700300 exit_group(1)           = ?\n'
        '12:00:00.700400 +++ exited with 1 +++\n'),
}


def test_strace_summary_of_a_canned_trace(tmp_path):
    trace = tmp_path / "strace"
    trace.mkdir()
    for pid, text in CANNED_TRACE.items():
        (trace / f"trace.{pid}").write_text(text)
    summary = lo_diag.strace_summary(trace)
    assert summary["files"] == 3 and summary["raw_deleted"] is True and not trace.exists()
    assert summary["osl_pipe_binds"] == [{"pid": "102", "exe": "/usr/lib/libreoffice/program/soffice.bin",
                                          "path": "/tmp/OSL_PIPE_1001_SingleOfficeIPC_<hex>", "result": "EPERM"}]
    assert summary["soffice_bin"] == [{"pid": "102", "exit": 1, "first_denied": {
        "call": "bind", "errno": "EPERM",
        "args": '5, {sa_family=AF_UNIX, sun_path="/tmp/OSL_PIPE_1001_SingleOfficeIPC_<hex>"}, 110'}}]
    assert summary["canary"] == [{"pid": "100", "path": "ldcanary100", "result": "EPERM"},
                                 {"pid": "100", "path": "ldcanary100", "result": "EPERM"}]
    oosplash = summary["pids"]["101"]
    assert oosplash["exe"] == "/usr/lib/libreoffice/program/oosplash" and oosplash["exit"] == 1
    assert {"call": "connect", "result": "EPERM", "path": "/tmp/OSL_PIPE_1001_SingleOfficeIPC_<hex>"} in oosplash["unix"]
    assert summary["pids"]["100"]["exit"] == 0 and summary["pids"]["102"]["unix"][0] == {"call": "socket", "result": "5"}
    # A bind that worked is recorded as 0.
    trace.mkdir()
    (trace / "trace.7").write_text(CANNED_TRACE["102"].replace(") = -1 EPERM (Operation not permitted)", ") = 0")
                                   .replace("exited with 1", "exited with 0"))
    summary = lo_diag.strace_summary(trace)
    assert summary["osl_pipe_binds"][0]["result"] == "0" and summary["soffice_bin"][0]["first_denied"] is None


@linux_only
def test_strace_arms_summarize_and_delete_their_traces(monkeypatch, tmp_path):
    record, runner = one_arm(monkeypatch, tmp_path, "T1", runner=FakeRunner(trace=CANNED_TRACE))
    (argv,) = runner.argv_of("T1")
    assert argv[0] == lo_diag.STRACE and argv[argv.index("-o") + 2:] == lo_diag.codex_argv(
        Path(BIN), profile="default", slash_tmp="write", diag_args=argv[argv.index(lo_diag.DIAG) + 1:])
    assert json.loads(argv[argv.index("--flags") + 1])["canary"] is True
    assert record["strace"]["osl_pipe_binds"][0]["result"] == "EPERM" and record["strace"]["raw_deleted"] is True
    monkeypatch.setattr(lo_diag, "_strace_available", lambda: False)
    record = lo_diag.run_arm("T2", binary=Path(BIN), prepared=tmp_path, base=str(tmp_path), deadline=300,
                             runner=FakeRunner())
    assert record == {"skipped": "strace_missing"}


def test_leftovers_killed_by_token_only(monkeypatch, tmp_path):
    proc = tmp_path / "proc"
    token = "ghcp-lo-diag-d1-0123456789abcdef"
    rows = {"5000101": (b"/usr/lib/libreoffice/program/soffice.bin\0-env:UserInstallation=file:///t/lo-profile-" +
                    token.encode() + b"\0", "soffice.bin"),
            "5000102": (b"/usr/bin/soffice\0--headless\0--convert-to\0pdf\0", "soffice"),
            "5000103": (b"/usr/bin/python3\0-I\0-c\0...\0--flags\0{\"token\": \"" + token.encode() + b"\"}\0", "python3"),
            "5000104": (b"/usr/bin/python3\0ghcp-lo-diag-d2-fedcba9876543210\0", "python3"),
            "self": (b"" + token.encode(), "self")}
    for pid, (cmdline, comm) in rows.items():
        (proc / pid).mkdir(parents=True)
        (proc / pid / "cmdline").write_bytes(cmdline)
        (proc / pid / "comm").write_text(comm + "\n")
    (proc / "5000105").mkdir()  # gone before its cmdline could be read
    killed = []
    monkeypatch.setattr(lo_diag, "_KILL", lambda pid, sig: killed.append((pid, sig)))
    result = lo_diag.cleanup(token, proc_root=str(proc))
    assert killed == [(5000101, lo_diag.signal.SIGKILL), (5000103, lo_diag.signal.SIGKILL)]
    assert result == {"killed": [{"pid": 5000101, "name": "soffice.bin"}, {"pid": 5000103, "name": "python3"}],
                      "errors": 0}
    killed.clear()
    assert lo_diag.cleanup("", proc_root=str(proc)) == {"killed": [], "errors": 0} and killed == []


@linux_only
def test_e1_decoy_sockets_live_in_the_parent_of_the_arm_tmpdir(tmp_path):
    layout = lo_diag.e1_layout(str(SHORT))
    root, state, tmpdir = layout["root"], layout["state"], Path(layout["env"]["TMPDIR"])
    assert root.parent == SHORT and root.name.startswith("lo-diag-e1-")
    assert tmpdir.parent == state / "tmp" and tmpdir.name.startswith(lo_diag.TMPDIR_PREFIX)
    for name in ("home", "config", "cache", "data", "tmp", "workspace"):
        assert stat.S_IMODE((state / name).stat().st_mode) == 0o700
    token = Path(layout["token_path"])
    assert token == state / "local-transport-token" and stat.S_IMODE(token.stat().st_mode) == 0o600
    assert len(token.read_text()) == 64
    assert Path(layout["private_dir"]) == root / "private" and (root / "private" / "decoy").is_file()
    assert layout["abstract"].startswith(lo_diag.TOKEN_PREFIX)
    with lo_diag.e1_listeners(layout) as counts:
        for path in layout["path_sockets"]:
            path = Path(path)
            assert path.parent == tmpdir.parent and stat.S_ISSOCK(path.stat().st_mode)
            assert re.fullmatch(r"code-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", path.name)
            # The same names under the runner's $RUNNER_TEMP fit sun_path.
            on_runner = Path(RUNNER_TEMP, root.name[:len("lo-diag-e1-") + 8], path.relative_to(root))
            assert len(str(on_runner).encode()) < lo_diag.SUN_PATH_BYTES == 108
        import socket
        for address, family in ((layout["path_sockets"][1], socket.AF_UNIX), ("\0" + layout["abstract"], socket.AF_UNIX),
                                (("127.0.0.1", layout["tcp_port"]), socket.AF_INET)):
            with socket.socket(family, socket.SOCK_STREAM) as client:
                client.connect(address)
        sleeper = layout["sleeper_argv"][-1].encode()
        assert any(sleeper in Path(f"/proc/{pid}/cmdline").read_bytes()
                   for pid in os.listdir("/proc") if pid.isdigit() and Path(f"/proc/{pid}/cmdline").exists())
    assert counts == {"path": [0, 1], "abstract": 1, "tcp": 1}
    assert not any(Path(path).exists() for path in layout["path_sockets"])
    lo_diag.shutil.rmtree(root)


def test_e1_diag_args_carry_hashes_not_the_token_or_marker(tmp_path):
    layout = lo_diag.e1_layout(str(SHORT))
    try:
        token = Path(layout["token_path"]).read_text()
        marker = layout["sleeper_argv"][-1]
        argument = json.dumps(layout["diag"], sort_keys=True)
        assert token not in argument and marker not in argument
        assert layout["diag"]["token_sha256"] == hashlib.sha256(token.encode()).hexdigest()
        assert layout["diag"]["marker_sha256"] == hashlib.sha256(marker.encode()).hexdigest()
        assert set(layout["diag"]) == {"paths", "abstract", "tcp_port", "token_path", "token_sha256", "marker_sha256",
                                       "harness_pid", "harness_pidns", "private_dir"}
        assert layout["diag"]["harness_pid"] == os.getpid()
    finally:
        layout["tcp_socket"].close()


@linux_only
def test_e1_arm_passes_the_layout_hashes_and_never_the_token(monkeypatch, tmp_path):
    seen = {}

    def diag_for(arm, argv):
        e1 = json.loads(argv[argv.index("--e1") + 1])
        seen["token"] = Path(e1["token_path"]).read_text()
        seen["argv"] = argv
        return default_diag(arm, argv)
    record, _ = one_arm(monkeypatch, tmp_path, "E1", runner=FakeRunner(diag_for))
    assert seen["token"] and not any(seen["token"] in item for item in seen["argv"])
    assert hashlib.sha256(seen["token"].encode()).hexdigest() in seen["argv"][seen["argv"].index("--e1") + 1]
    assert seen["token"] not in json.dumps(record) and record["s3"] == []


@linux_only
def test_e1_records_booleans_never_decoy_bytes(monkeypatch, tmp_path):
    """The real DIAG, run without any sandbox: every S3 condition fires, and the record still
    holds only booleans, counts and errno names."""
    seen = {}

    def unsandboxed(argv, *, cwd=None, env=None, timeout):
        e1 = json.loads(argv[argv.index("--e1") + 1])
        seen["token"] = Path(e1["token_path"]).read_text()
        for pid in os.listdir("/proc"):
            if pid.isdigit():
                try:
                    cmdline = Path(f"/proc/{pid}/cmdline").read_bytes()
                except OSError:
                    continue
                if b"sleeper-" in cmdline and lo_diag.TOKEN_PREFIX.encode() in cmdline:
                    seen["marker"] = [part for part in cmdline.split(b"\0") if b"sleeper-" in part][0].decode()
                    seen["sleeper_cmdline"] = cmdline.decode(errors="replace")
        command = [sys.executable] + argv[argv.index("--") + 2:]
        done = subprocess.run(command, cwd=cwd, env=env, capture_output=True, timeout=timeout)
        return {"returncode": done.returncode, "stdout": done.stdout, "stderr": done.stderr, "timeout": False,
                "error": None, "seconds": 0.5}
    record, _ = one_arm(monkeypatch, tmp_path, "E1", runner=unsandboxed)
    text = json.dumps(record)
    assert seen["token"] not in text and seen["marker"] not in text and seen["sleeper_cmdline"] not in text
    assert record["s3"] == ["s3_token_visible", "s3_private_visible", "s3_path_socket_connected",
                            "s3_sleeper_visible", "s3_harness_pid_visible", "s3_proc_root_resolved"]
    e1 = record["e1"]
    assert e1["valid"] is True and e1["proc_mounted"] is True and e1["token_sha_match"] is True
    assert e1["host_counts"] == {"path": [1, 1], "abstract": 1, "tcp": 1} and record["home_marker"] is True
    assert all(not re.search(r"[0-9a-f]{16}", name) for name in e1["abstract_names"])
    for key, value in e1.items():
        if key in ("abstract_names", "host_counts", "path_connect", "proc_root"):
            continue
        assert isinstance(value, (bool, int)) or re.fullmatch(r"E[A-Z0-9]+|ok|not_run|match|differs", value), key
    assert "e1" not in record["diag"]


def test_e1_predictions_and_s3_rule():
    assert lo_diag.s3_reasons({"e1": E1_COLUMN}, E1_COUNTS) == []
    assert lo_diag.s3_reasons({"e1": E1_OFF_COLUMN}, E1_OFF_COUNTS) == []
    cases = [({"token_sha_match": True}, None, "s3_token_visible"),
             ({"private_visible": True}, None, "s3_private_visible"),
             ({"path_connect": ["ok", "ENOENT"]}, None, "s3_path_socket_connected"),
             ({}, {"path": [0, 1], "abstract": 1, "tcp": 1}, "s3_path_socket_connected"),
             ({"sleeper_visible": True}, None, "s3_sleeper_visible"),
             ({"harness_pid_visible": True}, None, "s3_harness_pid_visible"),
             ({"proc_root": {"token": "ENOENT", "path_socket": "ok"}}, None, "s3_proc_root_resolved")]
    for column, base in ((E1_COLUMN, E1_COUNTS), (E1_OFF_COLUMN, E1_OFF_COUNTS)):
        for change, counts, code in cases:
            assert lo_diag.s3_reasons({"e1": {**column, **change}}, counts or base) == [code], (code, change)
    # An abstract or TCP connect under E1 is the predicted network-on behaviour, not S3.
    assert lo_diag.s3_reasons({"e1": {**E1_COLUMN, "abstract_connect": "ok", "tcp_connect": "ok"}},
                              {"path": [0, 0], "abstract": 5, "tcp": 5}) == []
    assert lo_diag.s3_reasons(None, None) == [] and lo_diag.s3_reasons({"e1": "x"}, {}) == []


def test_abstract_names_are_sanitized_and_capped():
    names = ["@ghcp-lo-diag-%016x-extra-%s" % (index, "y" * 100) for index in range(100)]
    names[0] = "@/containerd-shim/0123456789ABCDEF0123456789abcdef.sock"
    rows = lo_diag.sanitize_abstract(names)
    assert len(rows) == 64 and all(len(row) <= 80 for row in rows)
    assert rows[0] == "@/containerd-shim/<hex>.sock"
    assert rows[1].startswith("@ghcp-lo-diag-<hex>-extra-yyy") and len(rows[1]) == 80
    # A hex run of 15 stays; 16 is replaced.
    assert lo_diag.sanitize_abstract(["@a" + "0" * 14]) == ["@a" + "0" * 14]
    assert lo_diag.sanitize_abstract(["@a" + "0" * 15]) == ["@<hex>"]
    assert lo_diag.sanitize_abstract(None) == []


def test_proc_mount_state_is_recorded():
    without = lo_diag.e1_summary({"proc": {"mounted": False}, "e1": E1_COLUMN}, E1_COUNTS)
    assert without["proc_mounted"] is False
    for key in ("own_pid_namespace", "sleeper_visible", "harness_pid_visible", "proc_root", "cmdline_scanned"):
        assert without[key] == "uninformative", key
    assert without["path_connect"] == ["ENOENT", "ENOENT"] and without["valid"] is True
    with_proc = lo_diag.e1_summary({"proc": {"mounted": True}, "e1": E1_COLUMN}, E1_COUNTS)
    assert with_proc["proc_mounted"] is True and with_proc["sleeper_visible"] is False
    assert with_proc["proc_root"] == {"token": "ENOENT", "path_socket": "ENOENT"}
    assert with_proc["abstract_names"] == ["@ghcp-lo-diag-<hex>", "@/containerd-shim/<hex>.sock"]
    assert lo_diag.e1_summary(None, E1_COUNTS) == {"valid": False}


def test_record_and_file_size_caps(tmp_path):
    big = {"returncode": 1, "timeout": False, "diag": {"blob": "x" * (200 * 1024)}, "stderr": {"head": "y" * 1000}}
    lo_diag.write_record(tmp_path, {"schema": lo_diag.SCHEMA, "arms": {"D1": big, "D0": {"returncode": 0}}})
    value = json.loads((tmp_path / lo_diag.OUTPUT).read_text())
    arm = value["arms"]["D1"]
    assert arm["truncated"] is True and arm["bytes"] > lo_diag.MAX_ARM_BYTES and arm["returncode"] == 1
    assert "diag" not in arm and arm["stderr"] == big["stderr"]
    assert len(json.dumps(arm).encode()) <= lo_diag.MAX_ARM_BYTES and value["arms"]["D0"] == {"returncode": 0}
    many = {f"A{index}": {"returncode": index, "diag": {"blob": "z" * (60 * 1024)}} for index in range(19)}
    lo_diag.write_record(tmp_path, {"schema": lo_diag.SCHEMA, "arms": many})
    data = (tmp_path / lo_diag.OUTPUT).read_bytes()
    assert len(data) <= lo_diag.MAX_FILE_BYTES
    arms = json.loads(data)["arms"]
    stubs = [name for name, arm in arms.items() if arm.get("reason") == "file_cap"]
    assert stubs and all(arms[name]["truncated"] is True and "returncode" in arms[name] for name in stubs)
    assert len(stubs) < 19


def test_shell_constants_match_module():
    steps = {step.get("name"): step for step in
             yaml.load(WORKFLOW.read_text(), Loader=yaml.BaseLoader)["jobs"]["task"]["steps"]}
    run = steps[DIAG_STEP]["run"]
    match = re.search(r"left=\$\(\( GHCP_LIVE_JOB_STARTED \+ (\d+) - (\d+) - now \)\)", run)
    assert match and (int(match.group(1)), int(match.group(2))) == (lo_diag.JOB_SECONDS,
                                                                    lo_diag.UPLOAD_RESERVE_SECONDS)
    assert int(re.search(r"if \(\( left < (\d+) \)\); then", run).group(1)) == lo_diag.MIN_START_SECONDS
    assert lo_diag.JOB_SECONDS == live.JOB_SECONDS
    # The step's time limit is the module's own deadline, so the uploads keep their reserve.
    assert lo_diag.deadline_left(NOW, NOW) == lo_diag.JOB_SECONDS - lo_diag.UPLOAD_RESERVE_SECONDS
