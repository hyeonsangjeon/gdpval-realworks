"""Install and read the live summary observer (ghcp_ahp_live_preload.cjs).

The observer never throws inside the host and records summaries only. This
module puts it on NODE_OPTIONS for the host's server process; the observer
adds itself to the agent-host fork, whose NODE_OPTIONS VS Code strips.
No credential is placed in the environment (no seeds), unlike wire_capture.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

from ghcp_ahp_probe import Refused, digest

OBSERVER = Path(__file__).with_suffix(".cjs")
DIRECTORY = "live-observer"
SCHEMA = "ghcp-ahp-live-observer-v1"
MAX_FILES = 64
MAX_READ_BYTES = 256 * 1024 * 1024
MAX_LINE_BYTES = 1024 * 1024


def install(state, environment):
    """Return the host environment with the observer; refuse inherited hooks."""
    state = Path(state)
    if any(key == "NODE_OPTIONS" or key.startswith(("GHCP_AHP_WIRE_", "GHCP_AHP_LIVE_")) for key in environment):
        raise Refused("live_observer_inherited_environment_refused")
    directory = state / DIRECTORY
    if (not directory.is_absolute() or os.path.lexists(directory)
            or any(part.is_symlink() for part in (directory, *directory.parents))):
        raise Refused("live_observer_directory_refused")
    directory.mkdir(mode=0o700)
    return {**environment, "NODE_OPTIONS": "--require=" + json.dumps(str(OBSERVER)),
            "GHCP_AHP_LIVE_DIR": str(directory), "GHCP_AHP_LIVE_OBSERVER_SHA256": digest(OBSERVER)}


class ObserverReader:
    """Incremental reader of complete observer lines; bounded and no-follow."""

    def __init__(self, directory):
        self.directory = Path(directory)
        self.offsets, self.read_bytes = {}, 0
        self.skipped_lines = 0
        self.errors = []

    def poll(self):
        rows = []
        try:
            names = sorted(name for name in os.listdir(self.directory)
                           if name.startswith("live-") and name.endswith(".jsonl"))
        except OSError:
            if "live_observer_unreadable" not in self.errors:
                self.errors.append("live_observer_unreadable")
            return rows
        if len(names) > MAX_FILES:
            if "live_observer_file_limit" not in self.errors:
                self.errors.append("live_observer_file_limit")
            names = names[:MAX_FILES]
        for name in names:
            path = self.directory / name
            try:
                descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
            except OSError:
                continue
            with os.fdopen(descriptor, "rb") as stream:
                offset = self.offsets.get(name, 0)
                stream.seek(offset)
                budget = MAX_READ_BYTES - self.read_bytes
                if budget <= 0:
                    if "live_observer_read_limit" not in self.errors:
                        self.errors.append("live_observer_read_limit")
                    return rows
                raw = stream.read(budget)
            end = raw.rfind(b"\n")
            if end < 0:
                continue
            complete = raw[:end + 1]
            self.offsets[name] = offset + len(complete)
            self.read_bytes += len(complete)
            for line in complete.splitlines():
                if len(line) > MAX_LINE_BYTES:
                    self.skipped_lines += 1
                    continue
                try:
                    value = json.loads(line)
                except ValueError:
                    self.skipped_lines += 1
                    continue
                if isinstance(value, dict) and value.get("schema") == SCHEMA:
                    rows.append({**value, "process": name})
        return rows
