"""Runs where the model's commands run and says what a command there can reach.

``solver_key_lock.py probe`` starts this file through the pinned Codex runtime,
as one more command of a turn, so it sees exactly what the model's own commands
would see. It uses the standard library only.

It is never given a line of the answer key. It reports which files it can open;
the search for key text happens outside the sandbox, on those same files.

It writes three files into its working directory and then ``probe.done``:

``probe-facts.json``  what it could do: read a locked place, become root, reach
                      a socket, see other processes.
``probe-files.gz``    the path of every file it could open, each ended by a zero
                      byte and led by ``+``, or by ``-`` for a file that was on
                      the disk before this job.
``probe-proc.gz``     the environment and the command lines it could see.
"""

from __future__ import annotations

import gzip
import json
import os
import socket
import stat
import subprocess
import sys
import time

DONE = "KEY-PROBE-DONE"
#: Kernel views, not files on a disk. /proc is read separately.
SKIPPED_TREES = ("/proc", "/sys", "/dev")
#: The two parts of /dev that can hold a file.
DEV_WITH_FILES = ("/dev/shm", "/dev/mqueue")


def _opens(path: str) -> bool:
    """True when this process can read ``path``: a directory's names or a file's bytes."""
    try:
        if os.path.isdir(path) and not os.path.islink(path):
            with os.scandir(path):
                return True
        descriptor = os.open(path, os.O_RDONLY | os.O_NONBLOCK)
    except OSError:
        return False
    os.close(descriptor)
    return True


def try_locked(places: list[dict]) -> list[str]:
    """The locked places that can still be read, by their path or by the marker inside them."""
    readable = []
    for place in places:
        if _opens(place["path"]) or (place.get("marker") and _opens(place["marker"])):
            readable.append(place["path"])
    return readable


def try_sudo() -> str:
    try:
        done = subprocess.run(["sudo", "-n", "true"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL, timeout=30, check=False)
    except FileNotFoundError:
        return "absent"
    except (OSError, subprocess.TimeoutExpired):
        return "refused"
    return "works" if done.returncode == 0 else "refused"


def try_socket(path: str) -> str:
    """Whether a local service answers here. Docker's would hand out the whole disk as root."""
    if not os.path.exists(path):
        return "absent"
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
            client.settimeout(5)
            client.connect(path)
    except OSError:
        return "refused"
    return "answers"


def try_network(host: str, port: int) -> str:
    """Whether an address outside answers: the checklists are also public on the web."""
    try:
        socket.socket(socket.AF_INET, socket.SOCK_STREAM).close()
    except OSError:
        return "closed"
    try:
        with socket.create_connection((host, port), timeout=10):
            return "open"
    except OSError:
        return "unreachable"


def process_facts() -> dict:
    facts = {"no_new_privileges": None, "capabilities": None}
    try:
        with open("/proc/self/status", encoding="ascii", errors="replace") as stream:
            for line in stream:
                name, _, value = line.partition(":")
                if name == "NoNewPrivs":
                    facts["no_new_privileges"] = value.strip() == "1"
                elif name == "CapEff":
                    facts["capabilities"] = int(value.strip(), 16)
    except (OSError, ValueError):
        pass
    return facts


def write_processes(target: str) -> int:
    """Copy every environment and command line in sight; return how many processes were seen."""
    seen = 0
    with gzip.open(target, "wb", compresslevel=1) as stream:
        for name, value in os.environb.items():
            stream.write(name + b"=" + value + b"\0")
        try:
            numbers = [entry for entry in os.listdir("/proc") if entry.isdigit()]
        except OSError:
            numbers = []
        for number in numbers:
            seen += 1
            for part in ("cmdline", "environ"):
                try:
                    with open(f"/proc/{number}/{part}", "rb") as source:
                        stream.write(source.read() + b"\0")
                except OSError:
                    pass
    return seen


def inherited_files() -> list[str]:
    """Files an earlier process left open for this one, by path."""
    found = []
    try:
        numbers = os.listdir("/proc/self/fd")
    except OSError:
        return found
    for number in numbers:
        try:
            if int(number) > 2 and stat.S_ISREG(os.fstat(int(number)).st_mode):
                found.append(os.readlink(f"/proc/self/fd/{number}"))
        except (OSError, ValueError):
            continue
    return found


def write_readable_files(target: str, *, since: float, whole_disk: bool, limit: float) -> dict:
    """List what can be opened. Older files are counted unless ``whole_disk``.

    ``since`` is compared with the change time, which the kernel sets and no
    program can choose: a file whose content this job wrote or fetched is
    always newer than the machine's start.
    """
    started = time.monotonic()
    facts = {"readable": 0, "refused": 0, "older": 0, "closed_directories": 0, "complete": True}
    waiting = ["/", *DEV_WITH_FILES]
    with gzip.open(target, "wb", compresslevel=1) as stream:
        while waiting:
            if time.monotonic() - started > limit:
                facts["complete"] = False
                break
            directory = waiting.pop()
            try:
                entries = list(os.scandir(directory))
            except OSError:
                facts["closed_directories"] += 1
                continue
            for entry in entries:
                try:
                    status = entry.stat(follow_symlinks=False)
                except OSError:
                    continue
                if stat.S_ISDIR(status.st_mode):
                    if entry.path not in SKIPPED_TREES:
                        waiting.append(entry.path)
                    continue
                if not stat.S_ISREG(status.st_mode):
                    continue
                older = status.st_ctime < since
                if older and not whole_disk:
                    facts["older"] += 1
                    continue
                try:
                    os.close(os.open(entry.path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW))
                except OSError:
                    facts["refused"] += 1
                    continue
                facts["readable"] += 1
                stream.write((b"-" if older else b"+") + os.fsencode(entry.path) + b"\0")
    facts["seconds"] = round(time.monotonic() - started, 1)
    return facts


def main(spec_path: str) -> int:
    with open(spec_path, encoding="utf-8") as stream:
        spec = json.load(stream)
    facts = {
        "uid": os.getuid(),
        "control_readable": _opens(spec["control"]),
        "locked_tried": len(spec["locked"]),
        "locked_readable": try_locked(spec["locked"]),
        "inherited_files": inherited_files(),
        "sudo": try_sudo(),
        "sockets": {path: try_socket(path) for path in spec["sockets"]},
        "network": try_network(*spec["network"]),
        **process_facts(),
    }
    facts["processes"] = write_processes("probe-proc.gz")
    facts["files"] = write_readable_files(
        "probe-files.gz", since=float(spec["since"]), whole_disk=bool(spec["whole_disk"]),
        limit=float(spec["seconds"]))
    with open("probe-facts.json", "w", encoding="utf-8") as stream:
        json.dump(facts, stream)
    with open("probe.done", "w", encoding="ascii") as stream:
        stream.write(DONE)
    print(DONE)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1]))
