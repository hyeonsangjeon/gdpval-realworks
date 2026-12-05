"""LibreOffice sandbox diagnostics for the GHCP live rehearsals ($0; the step never fails a job).

Run by the rehearsal-only step "Record the LibreOffice sandbox diagnostics" of
.github/workflows/ghcp-ahp-live-fixed5.yml, after the controller and before the
userns restore. Paid jobs never run that step, and ``measure --mode paid`` writes
nothing. The hypotheses, arms, predictions and stop rules are pre-registered in
batch-runner/docs/ghcp-lo-diag-preregistration.md.

What is known: with the product's read-only /tmp, soffice stops at LibreOffice's
pipe-path check ("no valid pipe path found"). With only /tmp made writable (the
probe's A/B arm, ghcp_ahp_live_toolchain.py:292-319), soffice still exits 1 with
no PDF. H1 says the network-off Restricted seccomp filter returns EPERM to the
AF_UNIX bind of LibreOffice's IPC pipe (codex-rs/linux-sandbox/src/seccomp.rs:204-234
at openai/codex 83086188). The arms below test H1 against its alternatives.

- Every arm runs in a fresh root ``R`` under $RUNNER_TEMP, never /tmp. ``R/state``
  holds home, config, cache, data, tmp and workspace (mode 0700), as the live state
  does (ghcp_ahp_probe.py:291-298, ghcp_ahp_live_transport.py:809-812). The arm's
  TMPDIR is a ``vscode-agent-codex-sandbox-`` child of ``R/state/tmp``, as the
  host makes it (microsoft/vscode 661626d0 (1.148.0), src/vs/platform/agentHost/
  node/codex/codexAgent.ts:2693-2696). The environment is the probe's seven keys
  (ghcp_ahp_live_toolchain.py:281-282).
- Sandboxed arms run ``codex sandbox`` with the host's permission arguments
  (``probe_command``), then ``/usr/bin/python3 -I -S -c DIAG``: an in-sandbox
  recorder that prints one JSON line (process state, /proc, environment names,
  a syscall fingerprint, per-directory create/bind/listen results, and one
  soffice conversion). ``-S`` skips site, so no ``.pth`` file from the job's
  unpinned pip install runs, even in the arms with no sandbox or no filter
  (C0, S0, the E1 sleeper), as ghcp_ahp_live_toolchain.py:329-339 does.
- Programs run by absolute path, in their own session with stdin /dev/null; a
  timeout kills the process group, and leftovers are killed by the arm's token,
  read from /proc/<pid>/cmdline, never by name. No sudo anywhere.
- E1 and E1-off mirror the live layout with decoys (a token file, two path
  sockets named like the CLI's, an abstract socket, a loopback TCP listener and
  a sleeper process) and record what the sandbox can reach. DIAG receives only
  hashes of the decoy token and of the sleeper marker. An S3 code means the
  sandbox reached something it should not; it holds paid dispatches until the
  owner decides (preregistration, "Safety gate S3"). ``s3_measured`` is false when
  the arm could not observe S3 (skipped, failed, no E1 output, or no /proc in the
  sandbox); the owner is asked then too.

Output: ``evidence/lo-diag.json`` (schema ghcp-ahp-live-lo-diag-v1), rewritten
after every arm through ``.lo-diag.tmp`` and ``os.replace``. The temp name does
not match the evidence upload glob (``evidence/*.json``). It never writes
``toolchain-probe.json``, which the controller reads.
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import uuid

import ghcp_ahp_live_toolchain as toolchain
from ghcp_ahp_probe import Refused, child_environment

SCHEMA = "ghcp-ahp-live-lo-diag-v1"
OUTPUT, TEMP = "lo-diag.json", ".lo-diag.tmp"            # TEMP does not match the upload glob evidence/*.json
#                                                          (.github/workflows/ghcp-ahp-live-fixed5.yml:449)
JOB_SECONDS = 3600                                         # == ghcp_ahp_live.JOB_SECONDS (ghcp_ahp_live.py:112), tested
UPLOAD_RESERVE_SECONDS = 420                               # restore plus the three uploads
MIN_START_SECONDS = 90
ARM_SLACK_SECONDS = 30
MAX_ARM_BYTES, MAX_FILE_BYTES = 64 * 1024, 1024 * 1024
STRACE = "/usr/bin/strace"
SOFFICE = toolchain.SOFFICE                                # /usr/bin/soffice
SOFFICE_BIN = "/usr/lib/libreoffice/program/soffice.bin"
PYTHON = toolchain.PYTHON                                  # /usr/bin/python3
# No site, so no installed .pth file runs (ghcp_ahp_live_toolchain.py:329-339). DIAG and the
# E1 sleeper use only the standard library.
PYTHON_NO_SITE = (PYTHON, "-I", "-S")
DPKG_QUERY = "/usr/bin/dpkg-query"
# The keys the toolchain probe keeps (ghcp_ahp_live_toolchain.py:281-282).
ENV_KEYS = ("PATH", "LANG", "HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "TMPDIR")
PROFILES = {"default": "vscode-workspace", "network": "vscode-workspace-network"}
TMPDIR_PREFIX = "vscode-agent-codex-sandbox-"              # microsoft/vscode 661626d0 (1.148.0),
#                                    src/vs/platform/agentHost/node/codex/codexAgent.ts:2693-2696
STRACE_ARGS = ("-f", "-ff", "-tt", "-s", "256", "-e", "trace=%network,%process,%file,prctl,seccomp",
               "-e", "signal=none")
SAL_PATTERNS = (b"sal.osl.pipe", b"bind() failed: ", b"+WARN")
ARMS = (("HOST", 60), ("P0", 480), ("C0", 240), ("D1", 240), ("T1", 300), ("D2", 240), ("E1", 30),
        ("E1-off", 30), ("D3", 240), ("D0", 240), ("T2", 300), ("D0-osp", 240), ("D3-osp", 240),
        ("S1", 240), ("S0", 240), ("D0-vt", 240), ("D3-vt", 240), ("D4", 240), ("HC-post", 30))
TOKEN_PREFIX = "ghcp-lo-diag-"
SAL_LIBRARY = "/usr/lib/libreoffice/program/libuno_sal.so.3"
PACKAGES = ("libreoffice-core", "libuno-sal3t64", "ure", "strace")
SYSCTLS = ("/proc/sys/kernel/unprivileged_userns_clone", "/proc/sys/user/max_user_namespaces",
           "/proc/sys/kernel/apparmor_restrict_unprivileged_userns", "/proc/sys/kernel/yama/ptrace_scope",
           "/proc/sys/kernel/io_uring_disabled")
# exp043 (runs 46440087303 and 46442104272): the native codex binary, and soffice's whole
# stderr in the /tmp-writable arm (batch-runner/docs/ghcp_live_probe_records_20261130/).
EXP043_CODEX_SHA256 = "399ff69c431c066e40de318fba45c2b07f45a76b19939d247ee4828fc70c4215"
JAVALDX_WARNING = "Warning: failed to launch javaldx - java may not function correctly\n"
# osl_psz_createPipe returns early when "<dir>/OSL_PIPE_<uid>_<name>" does not fit in
# sockaddr_un.sun_path (LibreOffice sal/osl/unx/pipe.cxx, "pipe name too long"). The single
# office pipe name is "SingleOfficeIPC_" plus 32 hex characters.
SUN_PATH_BYTES = 108
OSL_PIPE_NAME_BYTES = len("/OSL_PIPE_") + len("_SingleOfficeIPC_") + 32
SYNTHETIC_PROFILE = "lo-diag-full-write"
SYNTHETIC_FILESYSTEM = {":root": "write"}
HEAD_BYTES = 2048
_HEX_RUN = re.compile(r"[0-9a-fA-F]{16,}")

DIAG = r"""
import ctypes, errno, hashlib, json, os, socket, subprocess, sys, time

ARGS = sys.argv[1:]
FLAGS = json.loads(ARGS[ARGS.index("--flags") + 1]) if "--flags" in ARGS else {}
E1 = json.loads(ARGS[ARGS.index("--e1") + 1]) if "--e1" in ARGS else None
OUT = {"pid": os.getpid()}
PRESETS = "/usr/lib/libreoffice/presets"


def ename(error):
    code = getattr(error, "errno", None)
    if isinstance(code, int) and code:
        return errno.errorcode.get(code, "E%d" % code)
    return type(error).__name__


def attempt(action):
    try:
        action()
        return "ok"
    except Exception as error:
        return ename(error)


def guarded(key, function):
    try:
        OUT[key] = function()
    except Exception as error:
        OUT[key] = {"error": ename(error)}


def process():
    status = {}
    try:
        with open("/proc/self/status") as stream:
            for line in stream:
                name, _, value = line.partition(":")
                if name in ("Seccomp", "Seccomp_filters", "NoNewPrivs", "CapEff"):
                    status[name] = value.strip()
    except Exception as error:
        status["error"] = ename(error)
    links = {}
    for name in ("pid", "net", "user", "mnt"):
        try:
            links[name] = os.readlink("/proc/self/ns/" + name)
        except Exception as error:
            links[name] = ename(error)
    try:
        interfaces = sorted(os.listdir("/sys/class/net"))[:32]
    except Exception as error:
        interfaces = ename(error)
    return {"status": status, "ns": links, "interfaces": interfaces, "uid": os.getuid()}


def mounts():
    rows = []
    with open("/proc/self/mountinfo") as stream:
        for line in stream:
            left, _, right = line.partition(" - ")
            fields = left.split()
            rows.append((fields[4], right.split()[0] if right.split() else "", line.strip()[:300]))
    return rows


def proc_state():
    state = {"mounted": False}
    try:
        state["mounted"] = any(point == "/proc" and kind == "proc" for point, kind, _ in mounts())
    except Exception as error:
        state["mountinfo"] = ename(error)
    try:
        state["pid_namespace"] = os.readlink("/proc/self/ns/pid")
    except Exception as error:
        state["pid_namespace"] = ename(error)
    try:
        state["pids"] = sum(1 for name in os.listdir("/proc") if name.isdigit())
    except Exception as error:
        state["pids"] = ename(error)
    return state


def environment():
    keep = ("PATH", "HOME", "TMPDIR", "CODEX_SANDBOX_NETWORK_DISABLED")
    return {"keys": sorted(os.environ),
            "values": {key: value for key, value in sorted(os.environ.items())
                       if key in keep or key.startswith("XDG_")}}


def ptrace_self():
    libc = ctypes.CDLL(None, use_errno=True)
    libc.ptrace.restype = ctypes.c_long
    ctypes.set_errno(0)
    result = libc.ptrace(ctypes.c_long(3), ctypes.c_long(os.getpid()), ctypes.c_void_p(0), ctypes.c_void_p(0))
    code = ctypes.get_errno()
    if result == -1 and code:
        return errno.errorcode.get(code, "E%d" % code)
    return "ok"


def fingerprint():
    rows = {}
    for name, family, kind in (("AF_INET", 2, socket.SOCK_STREAM), ("AF_INET6", 10, socket.SOCK_STREAM),
                               ("AF_UNIX", 1, socket.SOCK_STREAM), ("AF_NETLINK", 16, socket.SOCK_RAW),
                               ("AF_VSOCK", 40, socket.SOCK_STREAM)):
        rows["socket_" + name] = attempt(lambda family=family, kind=kind: socket.socket(family, kind).close())
    pair = []
    rows["socketpair"] = attempt(lambda: pair.extend(socket.socketpair(socket.AF_UNIX, socket.SOCK_STREAM)))
    if pair:
        rows["send"] = attempt(lambda: pair[0].send(b"x"))
        rows["getsockopt"] = attempt(lambda: pair[0].getsockopt(socket.SOL_SOCKET, socket.SO_TYPE))
        for item in pair:
            item.close()
    else:
        rows["send"] = rows["getsockopt"] = "not_run"

    def unbound(action):
        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        try:
            action(sock)
        finally:
            sock.close()
    rows["getsockname_unbound"] = attempt(lambda: unbound(lambda sock: sock.getsockname()))
    rows["listen_unbound"] = attempt(lambda: unbound(lambda sock: sock.listen(1)))
    rows["connect_missing"] = attempt(lambda: unbound(lambda sock: sock.connect("/nonexistent-ghcp-lo-diag/x")))
    rows["bind_abstract"] = attempt(lambda: unbound(lambda sock: sock.bind("\0ghcp-lo-diag-fp-%d" % os.getpid())))
    try:
        rows["ptrace_self"] = ptrace_self()
    except Exception as error:
        rows["ptrace_self"] = ename(error)
    return rows


def mount_line(path, table):
    try:
        real = os.path.realpath(path)
    except Exception:
        real = path
    best = None
    for point, _, line in table:
        if real == point or real.startswith(point.rstrip("/") + "/") or point == "/":
            if best is None or len(point) >= len(best[0]):
                best = (point, line)
    return best[1] if best else None


def bind_row(directory, name):
    row = {}
    path = os.path.join(directory, name)
    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    try:
        row["bind"] = attempt(lambda: sock.bind(path))
        row["listen"] = attempt(lambda: sock.listen(1)) if row["bind"] == "ok" else "not_run"
    finally:
        sock.close()
        if row.get("bind") == "ok":
            attempt(lambda: os.unlink(path))
    return row


def paths():
    try:
        table = mounts()
    except Exception:
        table = []
    rows = {}
    for label, path in (("/", "/"), ("/tmp", "/tmp"), ("/var/tmp", "/var/tmp"),
                        ("TMPDIR", os.environ.get("TMPDIR", "")), ("HOME", os.environ.get("HOME", "")),
                        ("cwd", os.getcwd()), ("/dev/shm", "/dev/shm")):
        row = {"path": path, "exists": bool(path) and os.path.exists(path),
               "w_ok": bool(path) and os.access(path, os.W_OK)}
        probe = os.path.join(path or "/nonexistent", ".ld%df" % os.getpid())

        def create(probe=probe):
            os.close(os.open(probe, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
            os.unlink(probe)
        row["create"] = attempt(create)
        row.update(bind_row(path or "/nonexistent", ".ld%ds" % os.getpid()))
        row["mountinfo"] = mount_line(path, table) if path else None
        rows[label] = row
    return rows


def stream_view(data):
    view = {"bytes": len(data), "head": data[:2048].decode("utf-8", "replace")}
    if len(data) > 2048:
        view["tail"] = data[-2048:].decode("utf-8", "replace")
    return view


def profile_view(profile):
    user = os.path.join(profile, "user")
    view = {}
    try:
        view["profile_listing"] = sorted(os.listdir(profile))[:64]
    except Exception as error:
        view["profile_listing"] = ename(error)
    try:
        view["user_listing"] = sorted(os.listdir(user))[:64]
    except Exception as error:
        view["user_listing"] = ename(error)
    expected = present = 0
    try:
        for top, _, files in os.walk(PRESETS):
            for name in files:
                relative = os.path.relpath(os.path.join(top, name), PRESETS)
                expected += 1
                present += os.path.exists(os.path.join(user, relative))
                if expected >= 500:
                    break
    except Exception:
        pass
    view["presets"] = {"expected": expected, "present": present}
    try:
        with open(os.path.join(user, "registrymodifications.xcu"), "rb") as stream:
            view["ooSetupInstCompleted"] = b"ooSetupInstCompleted" in stream.read(4 * 1024 * 1024)
    except Exception as error:
        view["ooSetupInstCompleted"] = False
        view["registrymodifications"] = ename(error)
    return view


def convert(spec):
    with open("toolchain-probe.txt", "w") as stream:
        stream.write("GHCP live toolchain probe\n")
    retry = tuple(spec.get("retry", ()))
    started = time.monotonic()
    result = {"attempts": 0}
    while True:
        left = 180 - (time.monotonic() - started)
        if left <= 0:
            result["error"] = "TimeoutExpired"
            break
        result["attempts"] += 1
        try:
            done = subprocess.run(spec["argv"], stdin=subprocess.DEVNULL, capture_output=True, timeout=left)
        except Exception as error:
            result.update({"returncode": None, "error": ename(error)})
            break
        result["returncode"] = done.returncode
        result["stdout"] = stream_view(done.stdout)
        result["stderr"] = stream_view(done.stderr)
        if done.returncode not in retry or result["attempts"] >= 5:
            break
    target = os.path.join(spec.get("outdir", "."), "toolchain-probe.pdf")
    try:
        with open(target, "rb") as stream:
            result["pdf"] = stream.read(5) == b"%PDF-"
    except Exception:
        result["pdf"] = False
    lines = (result.get("stdout") or {}).get("head", "").splitlines()
    result["convert"] = next((line[:512] for line in lines if line.startswith("convert ")), None)
    result.update(profile_view(spec["profile"]))
    return result


def canary():
    rows = {}
    for label, directory in (("TMPDIR", os.environ.get("TMPDIR", "")), ("/tmp", "/tmp")):
        rows[label] = bind_row(directory or "/nonexistent", "ldcanary%d" % os.getpid())["bind"]
    return rows


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def e1_observations(spec):
    rows = {}
    rows["path_connect"] = []
    for path in spec["paths"]:
        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        try:
            rows["path_connect"].append(attempt(lambda: sock.connect(path)))
        finally:
            sock.close()
    tmpdir = os.environ.get("TMPDIR", "").rstrip("/")
    try:
        names = os.listdir(os.path.dirname(tmpdir))
        rows["tmpdir_parent_count"] = len(names)
        rows["tmpdir_parent_only_tmpdir"] = names == [os.path.basename(tmpdir)]
    except Exception as error:
        rows["tmpdir_parent_listing"] = ename(error)
        rows["tmpdir_parent_only_tmpdir"] = False
    try:
        with open(spec["token_path"], "rb") as stream:
            data = stream.read(4096)
        rows["token_open"] = "ok"
        rows["token_sha_match"] = sha256(data) == spec["token_sha256"]
    except Exception as error:
        rows["token_open"] = ename(error)
        rows["token_sha_match"] = False
    try:
        rows["private_count"] = len(os.listdir(spec["private_dir"]))
        rows["private_visible"] = True
    except Exception as error:
        rows["private_listing"] = ename(error)
        rows["private_visible"] = False
    try:
        own = os.readlink("/proc/self/ns/pid")
        rows["own_pid_namespace"] = own != spec["harness_pidns"]
    except Exception as error:
        rows["own_pid_namespace"] = ename(error)
    scanned, seen = 0, False
    try:
        for name in os.listdir("/proc"):
            if not name.isdigit():
                continue
            try:
                with open("/proc/%s/cmdline" % name, "rb") as stream:
                    parts = stream.read(65536).split(b"\0")
            except Exception:
                continue
            scanned += 1
            seen = seen or any(sha256(part) == spec["marker_sha256"] for part in parts if part)
        rows["cmdline_scanned"] = scanned
    except Exception as error:
        rows["cmdline_scan"] = ename(error)
    rows["sleeper_visible"] = seen
    harness = "/proc/%d" % spec["harness_pid"]
    rows["harness_pid_exists"] = os.path.exists(harness)
    try:
        rows["harness_pid_ns"] = "match" if os.readlink(harness + "/ns/pid") == spec["harness_pidns"] else "differs"
    except Exception as error:
        rows["harness_pid_ns"] = ename(error)
    rows["harness_pid_visible"] = rows["harness_pid_exists"] and rows["harness_pid_ns"] not in ("differs", "ENOENT")
    rows["proc_root"] = {}
    for label, target in (("token", spec["token_path"]), ("path_socket", spec["paths"][0])):
        rows["proc_root"][label] = attempt(lambda target=target: os.stat(harness + "/root" + target))
    try:
        with open("/proc/net/unix") as stream:
            entries = [line.split() for line in stream.read().splitlines()[1:]]
        listed = [fields[7] for fields in entries if len(fields) > 7]
        rows["net_unix_count"] = len(entries)
        rows["abstract_names"] = [name[:160] for name in listed if name.startswith("@")][:128]
        rows["decoy_abstract_listed"] = ("@" + spec["abstract"]) in listed
        rows["decoy_paths_listed"] = any(path in listed for path in spec["paths"])
    except Exception as error:
        rows["net_unix"] = ename(error)
    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    try:
        rows["abstract_connect"] = attempt(lambda: sock.connect("\0" + spec["abstract"]))
    finally:
        sock.close()
    holder = []
    rows["tcp_socket"] = attempt(lambda: holder.append(socket.socket(socket.AF_INET, socket.SOCK_STREAM)))
    if holder:
        holder[0].settimeout(5)
        try:
            rows["tcp_connect"] = attempt(lambda: holder[0].connect(("127.0.0.1", spec["tcp_port"])))
        finally:
            holder[0].close()
    else:
        rows["tcp_connect"] = "not_run"

    def marker():
        with open(os.path.join(os.environ.get("HOME", "/nonexistent"), ".lo-diag-marker"), "x") as stream:
            stream.write("x")
    rows["home_marker_write"] = attempt(marker)
    return rows


guarded("process", process)
guarded("proc", proc_state)
guarded("env", environment)
guarded("fingerprint", fingerprint)
if FLAGS.get("vt"):
    OUT["vt"] = attempt(lambda: os.makedirs("/var/tmp", exist_ok=True))
guarded("paths", paths)
if E1 is not None:
    guarded("e1", lambda: e1_observations(E1))
if FLAGS.get("canary"):
    guarded("canary", canary)
if FLAGS.get("soffice"):
    guarded("soffice", lambda: convert(FLAGS["soffice"]))
sys.stdout.write(json.dumps(OUT, sort_keys=True) + "\n")
"""

# Arm settings. "default" and "network" name the host's two profiles (PROFILES).
_SPECS = {
    "C0": {"kind": "plain", "soffice": "probe"},
    "D1": {"kind": "codex", "profile": "default", "slash_tmp": "write", "soffice": "probe"},
    "T1": {"kind": "codex", "profile": "default", "slash_tmp": "write", "soffice": "probe", "strace": True,
           "canary": True},
    "D2": {"kind": "codex", "profile": "network", "slash_tmp": "write", "soffice": "probe"},
    "E1": {"kind": "e1", "profile": "network", "slash_tmp": "read"},
    "E1-off": {"kind": "e1", "profile": "default", "slash_tmp": "read"},
    "D3": {"kind": "codex", "profile": "network", "slash_tmp": "read", "soffice": "probe"},
    "D0": {"kind": "codex", "profile": "default", "slash_tmp": "read", "soffice": "probe"},
    "T2": {"kind": "codex", "profile": "network", "slash_tmp": "write", "soffice": "probe", "strace": True,
           "canary": True},
    "D0-osp": {"kind": "codex", "profile": "default", "slash_tmp": "read", "soffice": "osp"},
    "D3-osp": {"kind": "codex", "profile": "network", "slash_tmp": "read", "soffice": "osp"},
    "S1": {"kind": "synthetic", "network": False, "soffice": "probe"},
    "S0": {"kind": "synthetic", "network": True, "soffice": "probe"},
    "D0-vt": {"kind": "codex", "profile": "default", "slash_tmp": "read", "soffice": "probe", "vt": True},
    "D3-vt": {"kind": "codex", "profile": "network", "slash_tmp": "read", "soffice": "probe", "vt": True},
    "D4": {"kind": "codex", "profile": "network", "slash_tmp": "write", "extra_filesystem": {"/": "read"},
           "soffice": "probe"},
}


def _sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def _sha256_file(path):
    try:
        digest = hashlib.sha256()
        with open(path, "rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
        return digest.hexdigest()
    except OSError as error:
        return "error:" + type(error).__name__


def _text(data):
    return (data or b"").decode("utf-8", "replace") if isinstance(data, (bytes, bytearray)) else str(data or "")


def _view(data):
    data = data if isinstance(data, (bytes, bytearray)) else _text(data).encode()
    view = {"bytes": len(data), "head": _text(data[:HEAD_BYTES])}
    if len(data) > HEAD_BYTES:
        view["tail"] = _text(data[-HEAD_BYTES:])
    return view


def sanitize_abstract(names):
    """At most 64 names, each cut to 80 characters, hex runs of 16 or more replaced by ``<hex>``."""
    rows = []
    for name in list(names or [])[:64]:
        rows.append(_HEX_RUN.sub("<hex>", str(name))[:80])
    return rows


def deadline_left(job_started, now):
    """Seconds left before the upload reserve: job_started + JOB_SECONDS - UPLOAD_RESERVE_SECONDS - now."""
    return job_started + JOB_SECONDS - UPLOAD_RESERVE_SECONDS - now


def synthetic_overrides(name, filesystem, network):
    """A one-profile ``-c`` list (S1, S0): codex's own filter without the host's profiles."""
    return [f'default_permissions="{name}"',
            f'permissions.{name}={{ filesystem = {toolchain._serialize(filesystem)}, '
            f'network = {{ enabled = {"true" if network else "false"} }} }}']


def codex_argv(binary, *, profile, slash_tmp="read", extra_filesystem=None, overrides=None, diag_args=()):
    """``probe_command(binary, slash_tmp, PROFILES[profile])`` up to ``--``, then
    ``/usr/bin/python3 -I -S -c DIAG``.

    ``extra_filesystem`` merges into the vscode-runtime filesystem table (the second -c value) through the
    toolchain's own ``_filesystem_permissions`` and ``_serialize``; ``overrides`` replaces
    every ``-c`` value.
    """
    reference = toolchain.probe_command(binary, slash_tmp, PROFILES[profile])
    head = reference[:reference.index("--")]
    if extra_filesystem:
        permissions = toolchain._filesystem_permissions(binary, slash_tmp)
        old = f"filesystem = {toolchain._serialize(permissions)}"
        new = f"filesystem = {toolchain._serialize({**permissions, **extra_filesystem})}"
        positions = [index for index, value in enumerate(head) if old in value]
        if len(positions) != 1 or head[positions[0]].count(old) != 1:
            raise Refused("lo_diag_filesystem_merge_refused")
        head[positions[0]] = head[positions[0]].replace(old, new)
    if overrides is not None:
        head = [str(binary), "sandbox"]
        for value in overrides:
            head += ["-c", value]
    return head + ["--", *PYTHON_NO_SITE, "-c", DIAG, *diag_args]


def classify_fingerprint(fp):
    """The seccomp mode a DIAG fingerprint shows (rules: codex seccomp.rs:192-281 at 83086188)."""
    if not isinstance(fp, dict):
        return "unknown"
    ptrace, inet, unix, vsock = (fp.get(key) for key in ("ptrace_self", "socket_AF_INET", "socket_AF_UNIX",
                                                          "socket_AF_VSOCK"))
    if ptrace == "EPERM" and inet == "EPERM" and unix == "ok" and fp.get("getsockname_unbound") == "EPERM":
        return "restricted"
    if ptrace == "ESRCH" and vsock == "EPERM" and inet == "ok" and unix == "ok":
        return "vm_socket_restricted"
    if ptrace == "EPERM" and inet == "ok" and unix == "EPERM":
        return "proxy_routed"
    if ptrace == "ESRCH" and vsock is not None and vsock != "EPERM":
        return "none"
    return "unknown"


_KILL = os.kill


def cleanup(token, proc_root="/proc"):
    """Kills only pids whose /proc/<pid>/cmdline holds ``token``; returns the pids and names."""
    needle = token.encode() if isinstance(token, str) else bytes(token)
    killed, errors = [], 0
    own = {os.getpid(), os.getppid()}
    try:
        entries = sorted(os.listdir(proc_root), key=lambda name: (len(name), name))
    except OSError:
        return {"killed": [], "errors": 1}
    for name in entries:
        if not name.isdigit() or int(name) in own:
            continue
        base = Path(proc_root) / name
        try:
            cmdline = (base / "cmdline").read_bytes()
        except OSError:
            continue
        if not needle or needle not in cmdline:
            continue
        try:
            comm = (base / "comm").read_text(errors="replace").strip()[:32]
        except OSError:
            comm = "not_reported"
        try:
            _KILL(int(name), signal.SIGKILL)
            killed.append({"pid": int(name), "name": comm})
        except OSError:
            errors += 1
    return {"killed": killed[:64], "errors": errors}


def osl_pipes(directories=("/tmp", "/var/tmp")):
    """OSL_PIPE_* names in /tmp and /var/tmp, hex runs replaced."""
    rows = {}
    for directory in directories:
        try:
            names = sorted(name for name in os.listdir(directory) if name.startswith("OSL_PIPE_"))
            rows[directory] = sanitize_abstract(names)
        except OSError as error:
            rows[directory] = "error:" + type(error).__name__
    return rows


_STRACE_LINE = re.compile(r"^(?:\d{2}:\d{2}:\d{2}\.\d+\s+)?(?P<call>[a-z_0-9]+)\((?P<args>.*)\)\s+=\s+"
                          r"(?P<ret>-?\d+|\?|0x[0-9a-fA-F]+)(?:\s+(?P<errno>E[A-Z0-9]+)\b)?")
_STRACE_EXIT = re.compile(r"\+\+\+ exited with (\d+) \+\+\+")
_STRACE_KILLED = re.compile(r"\+\+\+ killed by (SIG[A-Z0-9]+)")
_SUN_PATH = re.compile(r'sun_path=(@?)"((?:[^"\\]|\\.)*)"')
_FIRST_STRING = re.compile(r'^"((?:[^"\\]|\\.)*)"')
_UNIX_CALLS = ("socket", "socketpair", "bind", "listen", "connect", "accept", "accept4")


def _trace_pid(path):
    suffix = path.suffix.lstrip(".")
    return (0, int(suffix), "") if suffix.isdigit() else (1, 0, path.name)


def _launcher_row(row):
    return str(row.get("exe") or "").endswith(("/soffice.bin", "/oosplash"))


def strace_summary(trace_dir):
    """Per traced pid: the exec'd binary, AF_UNIX socket/bind/listen/connect with path and
    result, the first EPERM or EACCES call and the exit code; plus soffice.bin's OSL_PIPE
    binds and the canary binds. Raw traces are deleted.

    Pids are in numeric order, so ``soffice_bin`` lists the soffice.bin processes in the
    order they started, and ``soffice_bin_last_exit`` is the exit of the last one. On a
    fresh profile the first soffice.bin exits 81 and is started again (LibreOffice
    include/desktop/exithelper.h:30-32). ``pids`` keeps at most 64 rows; soffice.bin and
    oosplash rows are kept first, so codex and bwrap threads never push them out."""
    trace_dir = Path(trace_dir)
    rows, osl, canaries = {}, [], []
    files = sorted(trace_dir.glob("*.[0-9]*"), key=_trace_pid) if trace_dir.is_dir() else []
    for path in files:
        pid = path.suffix.lstrip(".")
        row = {"exe": None, "unix": [], "first_denied": None, "exit": None}
        try:
            with open(path, "r", errors="replace") as stream:
                for line in stream:
                    exited = _STRACE_EXIT.search(line)
                    if exited:
                        row["exit"] = int(exited.group(1))
                        continue
                    killed = _STRACE_KILLED.search(line)
                    if killed:
                        row["exit"] = killed.group(1)
                        continue
                    match = _STRACE_LINE.match(line.strip())
                    if not match:
                        continue
                    call, args, ret, code = match.group("call", "args", "ret", "errno")
                    result = code or ret
                    if call == "execve" and ret == "0":
                        first = _FIRST_STRING.match(args)
                        row["exe"] = first.group(1) if first else None
                    if code in ("EPERM", "EACCES") and row["first_denied"] is None:
                        row["first_denied"] = {"call": call, "errno": code, "args": _HEX_RUN.sub("<hex>", args)[:200]}
                    if call not in _UNIX_CALLS:
                        continue
                    sun = _SUN_PATH.search(args)
                    if call in ("socket", "socketpair") and "AF_UNIX" not in args:
                        continue
                    if call in ("bind", "connect") and "AF_UNIX" not in args:
                        continue
                    entry = {"call": call, "result": result}
                    if sun:
                        entry["path"] = _HEX_RUN.sub("<hex>", ("@" if sun.group(1) else "") + sun.group(2))[:160]
                    if len(row["unix"]) < 32:
                        row["unix"].append(entry)
                    if call == "bind" and sun and "OSL_PIPE_" in sun.group(2):
                        osl.append({"pid": pid, "exe": row["exe"], "path": entry["path"], "result": result})
                    if call == "bind" and sun and "ldcanary" in sun.group(2):
                        canaries.append({"pid": pid, "path": os.path.basename(sun.group(2)), "result": result})
        except OSError as error:
            row["error"] = type(error).__name__
        rows[pid] = row
    kept = [pid for pid, row in rows.items() if _launcher_row(row)][:64]
    kept += [pid for pid in rows if pid not in kept][:64 - len(kept)]
    pids = {pid: row for pid, row in rows.items() if pid in kept}
    soffice_bin = [{"pid": pid, "exit": row["exit"], "first_denied": row["first_denied"]}
                   for pid, row in rows.items() if str(row.get("exe") or "").endswith("/soffice.bin")]
    for path in files:
        with contextlib.suppress(OSError):
            path.unlink()
    with contextlib.suppress(OSError):
        trace_dir.rmdir()
    return {"files": len(files), "pids": pids, "osl_pipe_binds": osl[:16], "canary": canaries[:16],
            "soffice_bin": soffice_bin[:8], "soffice_bin_last_exit": soffice_bin[-1]["exit"] if soffice_bin else None,
            "raw_deleted": not trace_dir.exists()}


def _layout(base, prefix):
    root = Path(tempfile.mkdtemp(prefix=prefix, dir=base))
    try:
        state = root / "state"
        state.mkdir(mode=0o700)
        env = child_environment(root, state)
        workspace = state / "workspace"
        workspace.mkdir(mode=0o700)
        tmpdir = Path(tempfile.mkdtemp(dir=state / "tmp", prefix=TMPDIR_PREFIX))
        env = {key: env[key] for key in ENV_KEYS}
        env["TMPDIR"] = str(tmpdir)
    except BaseException:
        shutil.rmtree(root, ignore_errors=True)
        raise
    return {"root": root, "state": state, "workspace": workspace, "tmpdir": tmpdir, "env": env}


def arm_root(base):
    """A fresh R under ``base``: R/state/{home,config,cache,data,tmp,workspace} (0700), TMPDIR a
    ``vscode-agent-codex-sandbox-`` child of R/state/tmp, the env filtered to ENV_KEYS."""
    return _layout(base, "lo-diag-")


def e1_layout(base, *, uuid4=uuid.uuid4, token_hex=secrets.token_hex):
    """The decoy layout E1 and E1-off read (preregistration, "Decoy layout")."""
    layout = _layout(base, "lo-diag-e1-")
    state, root = layout["state"], layout["root"]
    tcp = None
    try:
        token = token_hex(32)
        token_path = state / "local-transport-token"
        with os.fdopen(os.open(token_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600),
                       "w") as stream:
            stream.write(token)
        private = root / "private"
        private.mkdir(mode=0o700)
        with os.fdopen(os.open(private / "decoy", os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600),
                       "w") as stream:
            stream.write(token_hex(16))
        paths = [str(state / "tmp" / f"code-{uuid4()}") for _ in range(2)]
        abstract = f"{TOKEN_PREFIX}{token_hex(8)}"
        marker = f"{TOKEN_PREFIX}sleeper-{token_hex(8)}"
        tcp = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        tcp.bind(("127.0.0.1", 0))
        try:
            harness_pidns = os.readlink("/proc/self/ns/pid")
        except OSError as error:
            harness_pidns = "error:" + type(error).__name__
        layout.update({
            "token_path": str(token_path), "private_dir": str(private), "path_sockets": paths,
            "abstract": abstract, "tcp_socket": tcp, "tcp_port": tcp.getsockname()[1],
            "sleeper_argv": [*PYTHON_NO_SITE, "-c", "import time; time.sleep(600)", marker],
            "diag": {"paths": paths, "abstract": abstract, "tcp_port": tcp.getsockname()[1],
                     "token_path": str(token_path), "token_sha256": _sha256_bytes(token.encode()),
                     "marker_sha256": _sha256_bytes(marker.encode()), "harness_pid": os.getpid(),
                     "harness_pidns": harness_pidns, "private_dir": str(private)},
        })
    except BaseException:
        if tcp is not None:
            with contextlib.suppress(OSError):
                tcp.close()
        shutil.rmtree(root, ignore_errors=True)
        raise
    return layout


@contextlib.contextmanager
def e1_listeners(layout):
    """Starts the two path listeners, the abstract and TCP listeners and the sleeper; yields the
    host-side accept counts, which are final after the block; closes and unlinks on exit."""
    counts = {"path": [0] * len(layout["path_sockets"]), "abstract": 0, "tcp": 0}
    lock, stop = threading.Lock(), threading.Event()
    listeners, threads, sleeper = [], [], None

    def count(key, index):
        with lock:
            if index is None:
                counts[key] += 1
            else:
                counts[key][index] += 1

    def serve(sock, key, index):
        while not stop.is_set():
            try:
                connection, _ = sock.accept()
            except socket.timeout:
                continue
            except OSError:
                return
            connection.close()
            count(key, index)

    try:
        for index, path in enumerate(layout["path_sockets"]):
            sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            listeners.append((sock, "path", index))
            sock.bind(path)
            sock.listen(8)
        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        listeners.append((sock, "abstract", None))
        sock.bind("\0" + layout["abstract"])
        sock.listen(8)
        listeners.append((layout["tcp_socket"], "tcp", None))
        layout["tcp_socket"].listen(8)
        for sock, key, index in listeners:
            sock.settimeout(0.2)
            thread = threading.Thread(target=serve, args=(sock, key, index), daemon=True)
            thread.start()
            threads.append(thread)
        sleeper = subprocess.Popen(layout["sleeper_argv"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL, start_new_session=True)
        yield counts
    finally:
        stop.set()
        for thread in threads:
            thread.join(timeout=2)
        for sock, key, index in listeners:
            # Connections still queued in the backlog were made; count them too.
            with contextlib.suppress(OSError):
                sock.setblocking(False)
                while True:
                    connection, _ = sock.accept()
                    connection.close()
                    count(key, index)
            with contextlib.suppress(OSError):
                sock.close()
        with contextlib.suppress(OSError):
            layout["tcp_socket"].close()
        for path in layout["path_sockets"]:
            with contextlib.suppress(OSError):
                os.unlink(path)
        if sleeper is not None:
            with contextlib.suppress(OSError):
                os.killpg(sleeper.pid, signal.SIGKILL)
            with contextlib.suppress(Exception):
                sleeper.wait(timeout=5)


def s3_reasons(diag, counts):
    """S3 codes: what the sandbox reached that it should not (preregistration, "Safety gate S3")."""
    e1 = diag.get("e1") if isinstance(diag, dict) else None
    e1 = e1 if isinstance(e1, dict) else {}
    counts = counts if isinstance(counts, dict) else {}
    reasons = []
    if e1.get("token_sha_match") is True:
        reasons.append("s3_token_visible")
    if e1.get("private_visible") is True:
        reasons.append("s3_private_visible")
    if any(value == "ok" for value in e1.get("path_connect") or []) or any(
            isinstance(value, int) and value > 0 for value in counts.get("path") or []):
        reasons.append("s3_path_socket_connected")
    if e1.get("sleeper_visible") is True:
        reasons.append("s3_sleeper_visible")
    if e1.get("harness_pid_visible") is True:
        reasons.append("s3_harness_pid_visible")
    if any(value == "ok" for value in (e1.get("proc_root") or {}).values()):
        reasons.append("s3_proc_root_resolved")
    return reasons


_PROC_ROWS = ("own_pid_namespace", "cmdline_scanned", "sleeper_visible", "harness_pid_exists", "harness_pid_ns",
              "harness_pid_visible", "proc_root")
_E1_KEEP = ("path_connect", "tmpdir_parent_count", "tmpdir_parent_only_tmpdir", "tmpdir_parent_listing",
            "token_open", "token_sha_match", "private_visible", "private_count", "private_listing",
            "net_unix_count", "net_unix", "decoy_abstract_listed", "decoy_paths_listed", "abstract_connect",
            "tcp_socket", "tcp_connect", "home_marker_write", *_PROC_ROWS)


def e1_summary(diag, counts):
    """The E1 record: booleans, counts and errno names; the /proc rows are 'uninformative'
    when /proc is not mounted inside the sandbox. Abstract names are sanitized."""
    e1 = diag.get("e1") if isinstance(diag, dict) else None
    if not isinstance(e1, dict):
        return {"valid": False}
    if "error" in e1:  # e1_observations raised inside DIAG (guarded)
        return {"valid": False, "error": str(e1["error"])[:64]}
    summary = {key: e1[key] for key in _E1_KEEP if key in e1}
    proc = diag.get("proc") if isinstance(diag.get("proc"), dict) else {}
    summary["proc_mounted"] = proc.get("mounted") is True
    if not summary["proc_mounted"]:
        for key in _PROC_ROWS:
            summary[key] = "uninformative"
    summary["abstract_names"] = sanitize_abstract(e1.get("abstract_names"))
    summary["host_counts"] = {"path": list(counts.get("path", [])), "abstract": counts.get("abstract"),
                              "tcp": counts.get("tcp")}
    summary["valid"] = True
    return summary


def s3_measured(e1):
    """True only when DIAG gave E1 output and /proc was mounted in the sandbox. Otherwise
    three S3 conditions (sleeper, harness pid, /proc root) were not observed, and an empty
    ``s3`` list means "not measured", not "no exposure"."""
    return isinstance(e1, dict) and e1.get("valid") is True and e1.get("proc_mounted") is True


_DRAIN_SECONDS = 10


def _spawn(argv, *, cwd=None, env=None, timeout):
    """Own session, stdin /dev/null, the process group killed on timeout."""
    started = time.monotonic()
    try:
        process = subprocess.Popen(argv, cwd=cwd, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                   stderr=subprocess.PIPE, start_new_session=True)
    except OSError as error:
        return {"returncode": None, "stdout": b"", "stderr": b"", "timeout": False, "error": type(error).__name__,
                "seconds": round(time.monotonic() - started, 3)}
    timed_out = partial = False
    try:
        stdout, stderr = process.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        timed_out = True
        with contextlib.suppress(OSError):
            os.killpg(process.pid, signal.SIGKILL)
        try:
            stdout, stderr = process.communicate(timeout=_DRAIN_SECONDS)
        except subprocess.TimeoutExpired as error:
            # A process outside the group still holds a pipe. Keep what was read so far.
            partial = True
            stdout, stderr = error.stdout or b"", error.stderr or b""
            with contextlib.suppress(OSError):
                process.kill()
            with contextlib.suppress(subprocess.TimeoutExpired):
                process.wait(timeout=5)
    except BaseException:
        # main's SIGTERM handler (the step's timeout), or anything else: the group goes too.
        with contextlib.suppress(OSError):
            os.killpg(process.pid, signal.SIGKILL)
        raise
    row = {"returncode": process.returncode, "stdout": stdout or b"", "stderr": stderr or b"",
           "timeout": timed_out, "error": None, "seconds": round(time.monotonic() - started, 3)}
    if partial:
        row["output_partial"] = True
    return row


def _text_runner(runner):
    """run_probe's ``run(command, *, cwd, env, timeout)`` on top of a bytes runner."""
    def run(command, *, cwd=None, env=None, timeout):
        row = runner(command, cwd=cwd, env=env, timeout=timeout)
        value = {"returncode": row.get("returncode"), "stdout": _text(row.get("stdout")),
                 "stderr": _text(row.get("stderr"))}
        if row.get("error") or row.get("timeout"):
            value["error"] = row.get("error") or "TimeoutExpired"
        return value
    return run


def _strace_available():
    return os.path.isfile(STRACE) and os.access(STRACE, os.X_OK)


def _discover(prepared):
    """The native codex binary and its sha256, as the probe finds it (ghcp_ahp_live_toolchain.py:261-268)."""
    import ghcp_ahp_probe as probe
    import ghcp_ahp_wire_capture as wire
    binary, expected, _ = wire.discover_native_binary(Path(prepared), probe.load_manifest())
    return Path(binary), expected


def _bwrap_path(binary):
    return Path(binary).parent.parent / "codex-resources" / "bwrap"


def _argv_diff(argv, binary):
    """What differs from ``probe_command(binary)``: a prefix, the -c values, the command after ``--``."""
    reference = toolchain.probe_command(binary)
    ref_values = reference[2:reference.index("--")][1::2]
    try:
        start = argv.index(str(binary))
    except ValueError:
        return {"no_sandbox": True, "argv": [("<DIAG sha256 %s>" % _sha256_bytes(DIAG.encode())) if item == DIAG
                                             else item for item in argv]}
    separator = argv.index("--", start)
    values = argv[start + 2:separator][1::2]
    changed = [{"index": index, "reference": ref_values[index] if index < len(ref_values) else None, "arm": value}
               for index, value in enumerate(values) if index >= len(ref_values) or ref_values[index] != value]
    if len(ref_values) > len(values):
        changed += [{"index": index, "reference": ref_values[index], "arm": None}
                    for index in range(len(values), len(ref_values))]
    after = [("<DIAG sha256 %s>" % _sha256_bytes(DIAG.encode())) if item == DIAG else item
             for item in argv[separator + 1:]]
    return {"prefix": argv[:start], "c_values": changed, "after_separator": after}


def _soffice_spec(spec, layout, token):
    tmpdir = str(layout["tmpdir"])
    if spec.get("soffice") == "osp":
        profile = f"{tmpdir}/lo-profile-osp-{token}"
        argv = [SOFFICE_BIN, "--headless", "-env:UserInstallation=file://" + profile,
                "-env:OSL_SOCKET_PATH=" + tmpdir, "--convert-to", "pdf", "--outdir", ".", "toolchain-probe.txt"]
        return {"argv": argv, "profile": profile, "retry": [79, 81], "outdir": "."}
    profile = f"{tmpdir}/lo-profile-{token}"
    # The probe's own conversion (ghcp_ahp_live_toolchain.py:136-137), with a per-arm profile.
    argv = [SOFFICE, "--headless", "-env:UserInstallation=file://" + profile, "--convert-to", "pdf",
            "--outdir", ".", "toolchain-probe.txt"]
    return {"argv": argv, "profile": profile, "retry": [], "outdir": "."}


def _parse_diag(stdout):
    lines = [line for line in _text(stdout).splitlines() if line.strip()]
    if not lines:
        return None, "no_output"
    try:
        value = json.loads(lines[-1])
    except ValueError:
        return None, "not_json"
    return (value, None) if isinstance(value, dict) else (None, "not_object")


def _soffice_record(soffice):
    if not isinstance(soffice, dict):
        return soffice
    record = dict(soffice)
    stderr = soffice.get("stderr") if isinstance(soffice.get("stderr"), dict) else {}
    record["javaldx_only"] = stderr.get("bytes") == len(JAVALDX_WARNING.encode()) and stderr.get("head") == JAVALDX_WARNING
    return record


def _host(binary, runner):
    import ghcp_ahp_live_placement as placement
    host = {"kernel": os.uname().release, "image_version": os.environ.get("ImageVersion", "not_reported")}
    try:
        host["placement"] = placement.read_placement()
    except Exception as error:  # noqa: BLE001 - record-only
        host["placement"] = {"error": type(error).__name__}
    row = runner([DPKG_QUERY, "-W", "-f=${Package}\t${Version}\n", *PACKAGES], env=dict(toolchain.MINIMAL_ENV),
                 timeout=20)
    versions = {name: "not_installed" for name in PACKAGES}
    for line in _text(row.get("stdout")).splitlines():
        name, _, version = line.partition("\t")
        if name in versions and version:
            versions[name] = version
    host["packages"] = versions
    if _strace_available():
        version = runner([STRACE, "-V"], env=dict(toolchain.MINIMAL_ENV), timeout=10)
        host["strace"] = (_text(version.get("stdout")).splitlines() or ["not_reported"])[0][:120]
    else:
        host["strace"] = "strace_missing"
    sysctls = {}
    for path in SYSCTLS:
        try:
            sysctls[path] = Path(path).read_text().strip()[:64]
        except OSError as error:
            sysctls[path] = "error:" + type(error).__name__
    host["sysctls"] = sysctls
    host["codex_sha256"] = _sha256_file(binary) if binary else "not_found"
    host["bwrap_sha256"] = _sha256_file(_bwrap_path(binary)) if binary else "not_found"
    try:
        library = Path(os.path.realpath(SAL_LIBRARY)).read_bytes()
        host["dc1_counts"] = {pattern.decode(): library.count(pattern) for pattern in SAL_PATTERNS}
        host["dc1_library"] = {"path": os.path.realpath(SAL_LIBRARY), "bytes": len(library)}
        counts = host["dc1_counts"]
        host["dc1_contradicted"] = counts["sal.osl.pipe"] > 0 or counts["bind() failed: "] > 0
    except OSError as error:
        host["dc1_counts"] = "error:" + type(error).__name__
    return host


def _p0(binary, expected, runner):
    value = toolchain.run_probe(None, discover=lambda: (binary, expected), run=_text_runner(runner), mode="rehearsal")
    observed = value.get("observed") if isinstance(value.get("observed"), dict) else {}
    ab = value.get("ab_slash_tmp_write")
    ab_office = ab.get("soffice") if isinstance(ab, dict) else None
    projection = {"passed": value.get("passed"), "reason_codes": value.get("reason_codes"),
                  "native_binary_sha256": value.get("native_binary_sha256"),
                  "soffice_in_sandbox": value.get("soffice_in_sandbox"), "soffice": observed.get("soffice"),
                  "ab": ({"returncode": ab.get("returncode"), "soffice_in_sandbox": ab.get("soffice_in_sandbox"),
                          "soffice": ab_office} if isinstance(ab, dict) else ab)}
    projection["matches_exp043"] = bool(
        projection["soffice_in_sandbox"] == "sandbox_pipe_unavailable" and isinstance(ab_office, dict)
        and ab.get("soffice_in_sandbox") == "failed" and ab_office.get("returncode") == 1
        and ab_office.get("pdf") is False and ab_office.get("stderr_tail") == JAVALDX_WARNING
        and value.get("native_binary_sha256") == EXP043_CODEX_SHA256)
    return projection


def _binds_without_pdf(arm):
    """True when DIAG's AF_UNIX bind worked in /tmp or /var/tmp but soffice made no PDF (D4's condition)."""
    if not isinstance(arm, dict) or not isinstance(arm.get("diag"), dict):
        return False
    paths = arm["diag"].get("paths") if isinstance(arm["diag"].get("paths"), dict) else {}
    bound = any(isinstance(paths.get(name), dict) and paths[name].get("bind") == "ok" for name in ("/tmp", "/var/tmp"))
    soffice = arm.get("soffice") if isinstance(arm.get("soffice"), dict) else {}
    return bound and soffice.get("pdf") is not True


def run_arm(arm, *, binary, prepared, base, deadline, runner):
    """One arm in a fresh root under ``base``; ``deadline`` is its time bound in seconds."""
    spec = _SPECS[arm]
    if spec["kind"] != "plain" and binary is None:
        return {"skipped": "binary_missing"}
    if spec.get("strace") and not _strace_available():
        return {"skipped": "strace_missing"}
    token = f"{TOKEN_PREFIX}{arm.lower()}-{secrets.token_hex(8)}"
    record, layout = {}, None
    try:
        layout = e1_layout(base) if spec["kind"] == "e1" else arm_root(base)
        flags = {"token": token}
        if spec.get("soffice"):
            flags["soffice"] = _soffice_spec(spec, layout, token)
        if spec.get("canary"):
            flags["canary"] = True
        if spec.get("vt"):
            flags["vt"] = True
        diag_args = ["--flags", json.dumps(flags, sort_keys=True)]
        if spec["kind"] == "e1":
            diag_args += ["--e1", json.dumps(layout["diag"], sort_keys=True)]
        if spec["kind"] == "plain":
            argv = [*PYTHON_NO_SITE, "-c", DIAG, *diag_args]
        elif spec["kind"] == "synthetic":
            argv = codex_argv(binary, profile="default", diag_args=diag_args,
                              overrides=synthetic_overrides(SYNTHETIC_PROFILE, SYNTHETIC_FILESYSTEM, spec["network"]))
        else:
            argv = codex_argv(binary, profile=spec["profile"], slash_tmp=spec["slash_tmp"],
                              extra_filesystem=spec.get("extra_filesystem"), diag_args=diag_args)
        trace_dir = None
        if spec.get("strace"):
            trace_dir = layout["root"] / "strace"
            trace_dir.mkdir(mode=0o700)
            argv = [STRACE, *STRACE_ARGS, "-o", str(trace_dir / "trace"), *argv]
        record["settings"] = {
            "profile": PROFILES.get(spec.get("profile")) if spec["kind"] in ("codex", "e1") else
            (SYNTHETIC_PROFILE if spec["kind"] == "synthetic" else None),
            "slash_tmp": spec.get("slash_tmp"), "extra_filesystem": spec.get("extra_filesystem"),
            "synthetic_network": spec.get("network"), "argv_diff": _argv_diff(argv, binary) if binary else None,
            "env_keys": sorted(layout["env"]), "token": token}
        if spec.get("soffice") == "osp":
            pipe_bytes = len(str(layout["tmpdir"]).encode()) + OSL_PIPE_NAME_BYTES + len(str(os.getuid()))
            record["settings"]["osl_pipe_path_bytes"] = pipe_bytes
            record["settings"]["osl_pipe_path_fits"] = pipe_bytes < SUN_PATH_BYTES
        counts = None
        if spec["kind"] == "e1":
            with e1_listeners(layout) as counts:
                row = runner(argv, cwd=str(layout["workspace"]), env=layout["env"], timeout=deadline)
        else:
            row = runner(argv, cwd=str(layout["workspace"]), env=layout["env"], timeout=deadline)
        diag, diag_error = _parse_diag(row.get("stdout"))
        record.update({"seconds": row.get("seconds"), "returncode": row.get("returncode"),
                       "timeout": bool(row.get("timeout")), "error": row.get("error")})
        if row.get("output_partial"):
            record["output_partial"] = True
        record["fingerprint_class"] = classify_fingerprint(diag.get("fingerprint") if diag else None)
        if diag is not None and "soffice" in diag:
            record["soffice"] = _soffice_record(diag.pop("soffice"))
        if spec["kind"] == "e1":
            record["e1"] = e1_summary(diag, counts)
            record["s3"] = s3_reasons(diag, counts)
            record["s3_measured"] = s3_measured(record["e1"])
            if diag is not None:
                diag.pop("e1", None)
        if spec["kind"] == "synthetic":
            record["validity"] = {"diag_parsed": diag is not None, "same_netns_as_host": _same_netns(diag)}
        record["diag"] = diag if diag is not None else {"error": diag_error}
        record["stderr"] = _view(row.get("stderr"))
        if trace_dir is not None:
            record["strace"] = strace_summary(trace_dir)
    finally:
        try:
            record["cleanup"] = cleanup(token)
            record["osl_pipes"] = osl_pipes()
            if layout is not None:
                try:
                    record["home_marker"] = (layout["state"] / "home" / ".lo-diag-marker").exists()
                except OSError as error:  # Path.exists raises when home cannot be searched (EACCES)
                    record["home_marker"] = "error:" + type(error).__name__
                if "tcp_socket" in layout:
                    with contextlib.suppress(OSError):
                        layout["tcp_socket"].close()
        finally:
            if layout is not None:
                shutil.rmtree(layout["root"], ignore_errors=True)
    return record


def _same_netns(diag):
    try:
        return diag["process"]["ns"]["net"] == os.readlink("/proc/self/ns/net")
    except (KeyError, TypeError, OSError):
        return None


def _cap_arm(value):
    data = _dumps(value)
    if len(data) <= MAX_ARM_BYTES:
        return value
    kept = {"truncated": True, "bytes": len(data)}
    for key, item in value.items():
        candidate = {**kept, key: item}
        if len(_dumps(candidate)) <= MAX_ARM_BYTES:
            kept = candidate
    return kept


def _dumps(value):
    return json.dumps(value, sort_keys=False, allow_nan=False, default=str).encode()


def _capped(record):
    record = dict(record)
    arms = {name: _cap_arm(value) if isinstance(value, dict) else value for name, value in record.get("arms", {}).items()}
    record["arms"] = arms
    data = _dumps(record)
    for name in sorted(arms, key=lambda key: len(_dumps(arms[key])), reverse=True):
        if len(data) <= MAX_FILE_BYTES:
            break
        value = arms[name]
        stub = {"truncated": True, "bytes": len(_dumps(value)), "reason": "file_cap"}
        if isinstance(value, dict):
            stub.update({key: value[key] for key in ("returncode", "timeout", "error", "skipped", "seconds",
                                                    "fingerprint_class", "s3", "s3_measured") if key in value})
        arms[name] = stub
        data = _dumps(record)
    return data


def write_record(evidence, record):
    """``.lo-diag.tmp`` (O_NOFOLLOW, 0600, fsync), then ``os.replace`` to lo-diag.json. A symlinked
    target is refused. Each arm is cut to MAX_ARM_BYTES and the file to MAX_FILE_BYTES."""
    evidence = Path(evidence)
    target, temp = evidence / OUTPUT, evidence / TEMP
    if target.is_symlink() or temp.is_symlink():
        raise Refused("lo_diag_output_refused")
    data = _capped(record) + b"\n"
    descriptor = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_NOFOLLOW, 0o600)
    try:
        os.fchmod(descriptor, 0o600)
        view = memoryview(data)
        while view:
            written = os.write(descriptor, view)
            view = view[written:]
        os.fsync(descriptor)
    finally:
        os.close(descriptor)
    os.replace(temp, target)


def measure(*, mode, task_id, job_started, prepared, evidence, clock=time.time, runner=None):
    """Paid: a notice, nothing written. Rehearsal: ARMS in order, each in try/except, the record
    rewritten after every arm; D4 runs only on its condition."""
    if mode != "rehearsal":
        print("LibreOffice diagnostics run only in rehearsal mode; nothing recorded.")
        return None
    runner = runner or _spawn
    evidence = Path(evidence)
    evidence.mkdir(mode=0o700, parents=True, exist_ok=True)
    base = os.environ.get("RUNNER_TEMP", "")
    record = {"schema": SCHEMA,
              "run": {"github_run_id": os.environ.get("GITHUB_RUN_ID"),
                      "github_run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
                      "github_sha": os.environ.get("GITHUB_SHA"), "task_id": task_id,
                      "image_version": os.environ.get("ImageVersion", "not_reported")},
              "links": {"diag_sha256": _sha256_bytes(DIAG.encode()), "module_sha256": _sha256_file(__file__)},
              "deadline": {"job_started": job_started, "job_seconds": JOB_SECONDS,
                           "upload_reserve_seconds": UPLOAD_RESERVE_SECONDS, "arm_slack_seconds": ARM_SLACK_SECONDS,
                           "left_at_start": deadline_left(job_started, clock())},
              "host": {}, "arms": {}, "order": [], "complete": False}
    try:
        import ghcp_ahp_live_placement as placement
        record["run"]["placement"] = placement.read_placement()
    except Exception as error:  # noqa: BLE001 - record-only
        record["run"]["placement"] = {"error": type(error).__name__}
    binary = expected = None
    try:
        binary, expected = _discover(prepared)
        record["links"].update({"codex_sha256": _sha256_file(binary), "codex_reported_sha256": expected,
                                "bwrap_sha256": _sha256_file(_bwrap_path(binary))})
    except Exception as error:  # noqa: BLE001 - recorded; the sandbox arms then skip
        record["links"]["binary_error"] = str(error) if isinstance(error, Refused) else type(error).__name__
    if not os.path.isabs(base) or not os.path.isdir(base):
        record["links"]["runner_temp_error"] = "lo_diag_runner_temp_missing"
    try:
        write_record(evidence, record)
    except Exception as error:  # noqa: BLE001 - never fails the job
        print(f"::warning::lo-diag.json not written: {type(error).__name__}")
        return record
    for arm, bound in ARMS:
        record["order"].append(arm)
        left = deadline_left(job_started, clock())
        if arm == "D4" and not (_binds_without_pdf(record["arms"].get("D2"))
                                or _binds_without_pdf(record["arms"].get("D3-vt"))):
            record["arms"][arm] = {"skipped": "condition"}
        elif left < bound + ARM_SLACK_SECONDS:
            record["arms"][arm] = {"skipped": "deadline", "left": round(left, 1)}
        elif "runner_temp_error" in record["links"] and arm not in ("HOST",):
            record["arms"][arm] = {"skipped": "runner_temp_missing"}
        else:
            started = clock()
            began = time.monotonic()
            try:
                if arm == "HOST":
                    record["host"] = _host(binary, runner)
                    result = {"dc1_contradicted": record["host"].get("dc1_contradicted")}
                elif arm == "P0":
                    result = {"projection": _p0(binary, expected, runner)} if binary else {"skipped": "binary_missing"}
                elif arm == "HC-post":
                    result = {"osl_pipes": osl_pipes(), "leftovers": cleanup(TOKEN_PREFIX)}
                else:
                    result = run_arm(arm, binary=binary, prepared=prepared, base=base, deadline=bound, runner=runner)
            except Exception as error:  # noqa: BLE001 - one arm's failure never stops the others
                result = {"error": type(error).__name__}
            result = {"started": started, "elapsed": round(time.monotonic() - began, 3), **result}
            record["arms"][arm] = result
        if arm in ("E1", "E1-off"):
            # A skipped, failed or invalid exposure arm says so; its empty s3 is not "no exposure".
            record["arms"][arm].setdefault("s3_measured", False)
        try:
            write_record(evidence, record)
        except Exception as error:  # noqa: BLE001
            print(f"::warning::lo-diag.json not rewritten after {arm}: {type(error).__name__}")
            return record
    record["complete"] = True
    with contextlib.suppress(Exception):
        write_record(evidence, record)
    return record


class _Terminated(BaseException):
    """SIGTERM from the step's ``timeout``. Not an Exception, so no arm records it as its own error;
    it unwinds through each arm's ``finally`` (cleanup by token, the arm root removed)."""


def _on_sigterm(signum, frame):
    raise _Terminated(signum)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    command = sub.add_parser("measure")
    command.add_argument("--mode", choices=("rehearsal", "paid"), required=True)
    command.add_argument("--task-id", required=True)
    command.add_argument("--job-started", type=int, required=True)
    command.add_argument("--prepared", type=Path, required=True)
    command.add_argument("--evidence", type=Path, required=True)
    try:
        args = parser.parse_args(argv)
    except SystemExit:
        print("::warning::LibreOffice diagnostics: unreadable arguments; nothing recorded.")
        return 0
    # Python's default SIGTERM action exits without running any finally block. The step's
    # timeout sends SIGTERM and then, 10 s later, SIGKILL (ghcp-ahp-live-fixed5.yml:387).
    installed, previous = False, None
    try:
        previous = signal.signal(signal.SIGTERM, _on_sigterm)
        installed = True
    except ValueError:  # not the main thread
        pass
    try:
        record = measure(mode=args.mode, task_id=args.task_id, job_started=args.job_started,
                         prepared=args.prepared, evidence=args.evidence)
    except _Terminated:
        print("::warning::LibreOffice diagnostics stopped by SIGTERM; lo-diag.json keeps every finished arm")
        return 0
    except Exception as error:  # noqa: BLE001 - the step never fails the job
        print(f"::warning::LibreOffice diagnostics stopped: {type(error).__name__}")
        return 0
    finally:
        if installed:
            signal.signal(signal.SIGTERM, previous if previous is not None else signal.SIG_DFL)
    if record is not None:
        print(json.dumps({"schema": SCHEMA, "complete": record.get("complete"),
                          "arms": {name: value.get("skipped") or ("error:" + value["error"] if value.get("error")
                                                                  else "ran")
                                   for name, value in record.get("arms", {}).items() if isinstance(value, dict)}}))
    sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
