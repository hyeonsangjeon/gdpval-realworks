"""Why host names do not resolve in the Codex sandbox with the network on. No model, no credential, $0.

exp044 and exp046 ran the GitHub Copilot agent host's network-enabled profile
(``vscode-workspace-network``). Host names never resolved there, while IP
addresses could be reached. In the one network-on session that looked (exp044,
02aa1805) no ``resolv.conf`` was readable. The working hypothesis was that
``/etc/resolv.conf`` is a symlink into ``/run``, which the sandbox does not
mount. Nobody had looked at the runner itself.

This script looks. On one GitHub-hosted ubuntu-24.04 runner it runs the same
observer (``OBSERVER``) once per arm:

| Arm | Where the observer runs |
|---|---|
| ``no_sandbox`` | on the runner, outside any sandbox |
| ``network_on`` | ``codex sandbox`` with the agent host's network-enabled profile, as shipped |
| ``network_off`` | ``codex sandbox`` with the agent host's default profile, as shipped |
| ``network_on_resolve_dir`` | as ``network_on``, plus read access to ``/run/systemd/resolve`` |
| ``network_on_stub_file`` | as ``network_on``, plus read access to that folder's ``stub-resolv.conf`` only |

The Codex binary is the pinned 0.163.0 archive the live runs used, and the
``-c`` values come from the same builder (``ghcp_ahp_live_toolchain``). The two
last arms add one filesystem entry each. They are not the product's policy.

``network_on`` also carries the control that changes no policy. If the link points
at nothing, the observer creates the missing file inside the sandbox
(``nameserver 127.0.0.53``), looks up again, deletes it and looks up once more
(``supplied_file``). The sandbox's root is a private temporary file system, so this
never touches the runner. No other arm does it.

How to read a machine, set down before the run that added ``supplied_file``:

- It counts only if ``no_sandbox`` resolves the name.
- The hypothesis holds there if the link ends under ``/run``, ``network_on`` cannot
  read ``/etc/resolv.conf`` and fails, 127.0.0.53 still answers a direct query and
  1.1.1.1 still accepts a connection, and the lookup works while the file is supplied
  and fails again without it.
- It is refuted there if ``network_on`` reads the file and still fails, or if a
  supplied or added file is readable and the lookup still fails.
- A machine whose ``/etc/resolv.conf`` is an ordinary file is not a test of the link.
  It shows what the shipped sandbox does when the file is there.
- ``network_off`` is descriptive only: every IP socket is refused there.
- An added-entry arm counts only if ``entry_visible`` is true. Codex skips a path it
  cannot mount without a message.
- ``EAI_AGAIN`` names no cause. The cause is read from ``paths`` and ``udp_dns``.

The observer reads file metadata, ``nameserver`` lines and lookup results. It
does not record a ``search`` or ``domain`` line, or any answer's addresses. The
result holds for the recorded runner image and Codex version.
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

SCHEMA = "ghcp-ahp-dns-check-v2"
HOST = "github.com"
ARM_SECONDS = 180
RESOLVE_DIR = "/run/systemd/resolve"
STUB_FILE = RESOLVE_DIR + "/stub-resolv.conf"
SUPPLY_ARM = "network_on"  # The only arm whose observer may create the missing file; never on the runner itself.
# Arm -> None (no sandbox) or (profile name in ghcp_ahp_live_lo_diag.PROFILES, extra filesystem entries).
ARMS = {
    "no_sandbox": None,
    "network_on": ("network", None),
    "network_off": ("default", None),
    "network_on_resolve_dir": ("network", {RESOLVE_DIR: "read"}),
    "network_on_stub_file": ("network", {STUB_FILE: "read"}),
}

OBSERVER = r'''
import errno, json, os, socket, stat, struct, subprocess, sys

HOST, SUPPLY = sys.argv[1], sys.argv[2] == "supply"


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
            row["link_end"] = os.path.realpath(path)
            row["link_end_exists"] = os.path.exists(path)
    except OSError as error:
        row["lstat"] = name(error)
    try:
        if os.path.isdir(path):
            names = sorted(os.listdir(path))
            row["entries"] = names if path == "/run/systemd/resolve" else len(names)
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
    packet += b"".join(bytes([len(part)]) + part.encode() for part in HOST.split("."))
    packet += b"\0" + struct.pack(">HH", 1, 1)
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


def lookups():
    return {"getaddrinfo": lookup(), "getent": command(["getent", "hosts", HOST], keep=()),
            "curl": command(["curl", "-sS", "-o", "/dev/null", "-m", "20", "-w", "%{http_code}\n", "https://" + HOST])}


def supplied_file():
    """Create the file the dangling link points to, look up, delete it, look up again."""
    link = "/etc/resolv.conf"
    end = os.path.realpath(link)
    if not os.path.islink(link) or os.path.exists(link) or not end.startswith("/run/"):
        return "not_applicable"
    row = {"path": end}
    try:
        os.makedirs(os.path.dirname(end), exist_ok=True)
        with open(end, "x") as stream:
            stream.write("nameserver 127.0.0.53\n")
        row["with_file"] = lookups()
        os.unlink(end)
        row["without_file"] = lookups()
    except OSError as error:
        row["error"] = name(error)
    return row


def first_line(path, prefix):
    try:
        with open(path) as stream:
            return next((" ".join(line.split()) for line in stream if line.startswith(prefix)), "no such line")
    except OSError as error:
        return name(error)


try:
    with open("/etc/hosts") as stream:
        listed = any(HOST in line.split("#")[0].split()[1:] for line in stream)
except OSError as error:
    listed = name(error)
try:
    with open("/etc/nsswitch.conf") as stream:
        nsswitch = next((" ".join(line.split()) for line in stream if line.startswith("hosts:")), "no hosts line")
except OSError as error:
    nsswitch = name(error)
record = {
    "paths": {path: path_row(path) for path in (
        "/etc/resolv.conf", "/etc/hosts", "/etc/nsswitch.conf", "/run", "/run/systemd/resolve",
        "/run/systemd/resolve/stub-resolv.conf", "/run/systemd/resolve/resolv.conf", "/var/run/nscd/socket")},
    "nsswitch_hosts": nsswitch, "host_listed_in_etc_hosts": listed,
    "network_namespace": os.readlink("/proc/self/ns/net"), "seccomp": first_line("/proc/self/status", "Seccomp:"),
    "lookups": lookups(),
    "udp_dns": {server: dns_query(server) for server in ("127.0.0.53", "127.0.0.1")},
    "tcp_1.1.1.1_443": tcp("1.1.1.1", 443),
    "commands": [
        command(["ls", "-l", "/etc/resolv.conf"]),
        command(["cat", "/etc/resolv.conf"], keep="nameserver"),
    ],
}
if SUPPLY:
    record["supplied_file"] = supplied_file()  # Last: every row above is the sandbox as it was.
print(json.dumps(record, sort_keys=True))
'''


def arm_command(name, binary):
    """The observer's argv for one arm; the sandbox arms use the host's own ``-c`` values."""
    observer = ["/usr/bin/python3", "-I", "-S", "-c", OBSERVER, HOST, "supply" if name == SUPPLY_ARM else "observe"]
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
    return {"returncode": done.returncode, "observed": observed, "stderr_tail": done.stderr[-1000:]}


def entry_visible(row, paths):
    """True when the arm itself could read every path its extra entries name."""
    observed = row.get("observed") or {}
    return all(observed.get("paths", {}).get(path, {}).get("read") == "ok" for path in paths)


@contextlib.contextmanager
def bwrap_userns(bwrap, root, record):
    """The live runs' AppArmor userns grant for Codex's bundled bwrap only; removed afterwards.

    ``record`` keeps both outcomes. A failed removal does not discard the arms: the runner is thrown away anyway.
    """
    identity = {"github_run_id": os.environ.get("GITHUB_RUN_ID", ""),
                "github_run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT", "")}
    path = root / "bwrap-userns.apparmor"
    path.write_text(userns.profile_text(bwrap, identity))
    parser = ["/usr/bin/sudo", "-n", "/usr/sbin/apparmor_parser"]
    subprocess.run([*parser, "--add", str(path)], check=True, timeout=60)
    record["apparmor_profile"] = {"added": True, "remove_returncode": "not_run"}
    try:
        yield
    finally:
        try:
            outcome = subprocess.run([*parser, "--remove", str(path)], check=False, timeout=60).returncode
        except (OSError, subprocess.TimeoutExpired) as error:
            outcome = type(error).__name__
        record["apparmor_profile"]["remove_returncode"] = outcome


def measure(root, save=lambda record: None):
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
                  "binary_sha256": binary_sha256, "bundled_bwrap_sha256": userns.BWRAP_SHA256,
                  "bwrap_on_path": shutil.which("bwrap", path="/usr/bin:/bin")},
        "arms": {},
    }
    arms = root / "arms"
    with bwrap_userns(bwrap, root, record):
        for name in ARMS:
            row = run_arm(name, binary, arms)
            requested = sorted((ARMS[name] or ("", None))[1] or {})
            if requested:
                row.update(requested_read=requested, entry_visible=entry_visible(row, requested))
            if ARMS[name] is not None:
                command = arm_command(name, binary)
                row["permission_overrides"] = [value.replace(str(root), "<root>")
                                               for flag, value in zip(command, command[1:]) if flag == "-c"][:5]
            record["arms"][name] = row
            save(record)  # A later failure keeps every arm that ran.
    save(record)
    return record


def complete(record):
    """Every arm's observer ran, and an added entry the runner can read was really mounted.

    A failed lookup is a result, not a failure.
    """
    arms = record["arms"]
    if not all(arms.get(name, {}).get("returncode") == 0 and isinstance(arms[name].get("observed"), dict)
               for name in ARMS):
        return False
    return all(row["entry_visible"] or not entry_visible(arms["no_sandbox"], row["requested_read"])
               for row in arms.values() if "requested_read" in row)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    args.output.parent.mkdir(parents=True, exist_ok=True)

    def save(record):
        args.output.write_text(json.dumps(record, indent=1, sort_keys=True) + "\n")

    root = Path(tempfile.mkdtemp(prefix="ghcp-dns-check-", dir=os.environ.get("RUNNER_TEMP")))
    try:
        record = measure(root, save)
    finally:
        shutil.rmtree(root, ignore_errors=True)
    print(args.output.read_text(), end="")
    return 0 if complete(record) else 1


if __name__ == "__main__":
    raise SystemExit(main())
