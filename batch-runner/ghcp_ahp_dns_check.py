"""Why host names do not resolve in the Codex sandbox with the network on. No model, no credential, $0.

exp044 and exp046 ran the GitHub Copilot agent host's network-enabled profile
(``vscode-workspace-network``). Host names never resolved there, while IP
addresses could be reached. Inside the sandbox no ``resolv.conf`` was readable.
The working hypothesis was that ``/etc/resolv.conf`` is a symlink into ``/run``,
which the sandbox does not mount. Nobody had looked at the runner itself.

This script looks. On one GitHub-hosted ubuntu-24.04 runner it runs the same
observer (``OBSERVER``) once per arm:

| Arm | Where the observer runs |
|---|---|
| ``host`` | outside any sandbox |
| ``network_on`` | ``codex sandbox`` with the host's network-enabled profile, as shipped |
| ``network_off`` | ``codex sandbox`` with the host's default profile, as shipped |
| ``network_on_resolve_dir`` | as ``network_on``, plus read access to ``/run/systemd/resolve`` |
| ``network_on_stub_file`` | as ``network_on``, plus read access to that folder's ``stub-resolv.conf`` only |

The Codex binary is the pinned 0.163.0 archive the live runs used, and the
``-c`` values come from the same builder (``ghcp_ahp_live_toolchain``). The two
last arms add one filesystem entry each. They are not the product's policy.

The observer reads file metadata, ``nameserver`` lines and lookup results. It
does not record a ``search`` or ``domain`` line, or any answer's addresses.
"""

from __future__ import annotations

import argparse
import contextlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import tempfile

import ghcp_ahp_live_lo_diag as lo_diag
import ghcp_ahp_live_placement as placement
import ghcp_ahp_probe as probe
import ghcp_ahp_runner_userns as userns
import ghcp_ahp_wire_capture as wire
from ghcp_ahp_errors import Refused

SCHEMA = "ghcp-ahp-dns-check-v1"
HOST = "github.com"
ARM_SECONDS = 120
RESOLVE_DIR = "/run/systemd/resolve"
STUB_FILE = RESOLVE_DIR + "/stub-resolv.conf"
# Arm -> None (no sandbox) or (profile name in ghcp_ahp_live_lo_diag.PROFILES, extra filesystem entries).
ARMS = {
    "host": None,
    "network_on": ("network", None),
    "network_off": ("default", None),
    "network_on_resolve_dir": ("network", {RESOLVE_DIR: "read"}),
    "network_on_stub_file": ("network", {STUB_FILE: "read"}),
}

OBSERVER = r'''
import errno, json, os, socket, stat, struct, subprocess, sys

HOST = sys.argv[1]


def name(error):
    if isinstance(error, socket.gaierror):
        return next((key for key in dir(socket) if key.startswith("EAI_") and getattr(socket, key) == error.errno),
                    "gaierror")
    if isinstance(error, TimeoutError):
        return "timeout"
    return errno.errorcode.get(getattr(error, "errno", None), type(error).__name__)


def path_row(path):
    row = {}
    try:
        mode = os.lstat(path).st_mode
        row["lstat"] = ("symlink" if stat.S_ISLNK(mode) else "directory" if stat.S_ISDIR(mode)
                        else "file" if stat.S_ISREG(mode) else "other")
        if row["lstat"] == "symlink":
            row["target"] = os.readlink(path)
            row["resolved"] = os.path.realpath(path)
    except OSError as error:
        row["lstat"] = name(error)
    try:
        if os.path.isdir(path):
            os.listdir(path)
        else:
            with open(path, "rb") as stream:
                lines = stream.read(65536).decode("utf-8", "replace").splitlines()
            if path.endswith("resolv.conf"):
                row["nameservers"] = [line.split()[1] for line in lines
                                      if line.startswith("nameserver") and len(line.split()) > 1]
        row["read"] = "ok"
    except OSError as error:
        row["read"] = name(error)
    return row


def lookup():
    try:
        return {"result": "ok", "answers": len(socket.getaddrinfo(HOST, 443, type=socket.SOCK_STREAM))}
    except OSError as error:
        return {"result": name(error), "message": str(error)[:120]}


def dns_query(server):
    """One A query for HOST over UDP, sent straight to ``server``; no resolver file is involved."""
    packet = struct.pack(">HHHHHH", 0x5a17, 0x0100, 1, 0, 0, 0)
    packet += b"".join(bytes([len(part)]) + part.encode() for part in HOST.split(".")) + b"\0" + struct.pack(">HH", 1, 1)
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.settimeout(5)
            sock.connect((server, 53))
            sock.send(packet)
            reply = sock.recv(4096)
        flags, _, answers = struct.unpack(">HHH", reply[2:8])
        return {"result": "answered", "rcode": flags & 15, "answers": answers}
    except OSError as error:
        return {"result": name(error)}


def tcp(address, port):
    try:
        with socket.create_connection((address, port), timeout=10):
            return "ok"
    except OSError as error:
        return name(error)


def command(argv, keep=None):
    env = {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8"}
    try:
        done = subprocess.run(argv, capture_output=True, text=True, timeout=30, env=env)
    except (OSError, subprocess.TimeoutExpired) as error:
        return {"argv": argv, "error": type(error).__name__}
    lines = done.stdout.splitlines()
    return {"argv": argv, "returncode": done.returncode, "stdout_lines": len(lines),
            "stdout": [line[:200] for line in lines if keep is None or line.startswith(keep)][:10],
            "stderr": done.stderr.strip()[:300]}


try:
    with open("/etc/nsswitch.conf") as stream:
        nsswitch = next((" ".join(line.split()) for line in stream if line.startswith("hosts:")), "no hosts line")
except OSError as error:
    nsswitch = name(error)
getent = command(["getent", "hosts", HOST], keep=())
print(json.dumps({
    "paths": {path: path_row(path) for path in (
        "/etc/resolv.conf", "/etc/hosts", "/etc/nsswitch.conf", "/run", "/run/systemd/resolve",
        "/run/systemd/resolve/stub-resolv.conf", "/run/systemd/resolve/resolv.conf")},
    "nsswitch_hosts": nsswitch,
    "getaddrinfo": lookup(),
    "udp_dns": {server: dns_query(server) for server in ("127.0.0.53", "127.0.0.1")},
    "tcp_1.1.1.1_443": tcp("1.1.1.1", 443),
    "commands": [
        command(["ls", "-l", "/etc/resolv.conf"]),
        command(["cat", "/etc/resolv.conf"], keep="nameserver"),
        getent,
        command(["curl", "-sS", "-o", "/dev/null", "-m", "20", "-w", "%{http_code}\n", "https://" + HOST]),
    ],
}, sort_keys=True))
'''


def arm_command(name, binary):
    """The observer's argv for one arm; the sandbox arms use the host's own ``-c`` values."""
    observer = ["/usr/bin/python3", "-I", "-S", "-c", OBSERVER, HOST]
    if ARMS[name] is None:
        return observer
    profile, extra = ARMS[name]
    argv = lo_diag.codex_argv(binary, profile=profile, slash_tmp="read", extra_filesystem=extra)
    return argv[:argv.index("--") + 1] + observer


def run_arm(name, binary, root, run=subprocess.run):
    base = root / name
    work, state = base / "workspace", base / "state"
    work.mkdir(parents=True)
    state.mkdir()
    env = {key: value for key, value in probe.child_environment(base, state).items()
           if key in ("PATH", "LANG", "HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "TMPDIR")}
    try:
        done = run(arm_command(name, binary), cwd=work, env=env, capture_output=True, text=True, timeout=ARM_SECONDS)
    except (OSError, subprocess.TimeoutExpired) as error:
        return {"returncode": None, "error": type(error).__name__, "observed": None}
    try:
        observed = json.loads(done.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        observed = None
    row = {"returncode": done.returncode, "observed": observed}
    if done.returncode != 0 or observed is None:
        row["stderr_tail"] = done.stderr[-1000:]
    return row


@contextlib.contextmanager
def bwrap_userns(bwrap, root):
    """The live runs' AppArmor userns grant for Codex's bundled bwrap only; removed afterwards."""
    identity = {"github_run_id": os.environ.get("GITHUB_RUN_ID", ""),
                "github_run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT", "")}
    path = root / "bwrap-userns.apparmor"
    path.write_text(userns.profile_text(bwrap, identity))
    parser = ["/usr/bin/sudo", "-n", "/usr/sbin/apparmor_parser"]
    subprocess.run([*parser, "--add", str(path)], check=True, timeout=60)
    try:
        yield
    finally:
        subprocess.run([*parser, "--remove", str(path)], check=False, timeout=60)


def measure(root):
    probe.require_runner()  # A GitHub-hosted x64 runner only, before any download.
    manifest = probe.load_manifest()
    # The layout ghcp_ahp_probe.prepare() makes, for the one archive this check needs.
    prepared = root / "prepared"
    archive = prepared / "downloads/codex_sdk.tgz"
    archive.parent.mkdir(parents=True)
    download = probe.download(manifest["artifacts"]["codex_sdk"], archive)
    (prepared / "codex-sdk").mkdir()
    probe.extract_archive(archive, prepared / "codex-sdk")
    binary, binary_sha256, _ = wire.discover_native_binary(prepared, manifest)
    bwrap = binary.parent.parent / "codex-resources/bwrap"
    if probe.digest(bwrap) != userns.BWRAP_SHA256:
        raise Refused("dns_check_bwrap_drift")
    record = {
        "schema": SCHEMA, "model_calls": 0,
        "run": {key.lower(): os.environ.get(key, "not_reported") for key in (
            "GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT", "GITHUB_SHA", "GITHUB_WORKFLOW_REF", "ImageOS", "ImageVersion")},
        "kernel": platform.release(), "placement": placement.read_placement(),
        "codex": {"version": manifest["codex_sdk_version"], "archive_sha256": download["sha256"],
                  "binary_sha256": binary_sha256, "bwrap_sha256": userns.BWRAP_SHA256},
        "arms": {},
    }
    arms = root / "arms"
    with bwrap_userns(bwrap, root):
        for name in ARMS:
            record["arms"][name] = {"added_read": sorted((ARMS[name] or ("", None))[1] or {}),
                                    **run_arm(name, binary, arms)}
    return record


def complete(record):
    """Every arm's observer ran and printed its record. A failed lookup is a result, not a failure."""
    return all(record["arms"].get(name, {}).get("returncode") == 0
               and isinstance(record["arms"][name].get("observed"), dict) for name in ARMS)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    root = Path(tempfile.mkdtemp(prefix="ghcp-dns-check-", dir=os.environ.get("RUNNER_TEMP")))
    try:
        record = measure(root)
    finally:
        shutil.rmtree(root, ignore_errors=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(record, indent=1, sort_keys=True) + "\n"
    args.output.write_text(text)
    print(text, end="")
    return 0 if complete(record) else 1


if __name__ == "__main__":
    raise SystemExit(main())
