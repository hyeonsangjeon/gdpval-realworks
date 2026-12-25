"""What kinds of things a Codex attempt did, and where its commands looked, as counts.

A run keeps no transcript: the task's folder is deleted after each attempt. So
the question "did it search the web" or "did it open our files" could not be
answered from a record. This one keeps two small tables per attempt:

``items``          how many items of each kind the turn completed: command runs,
                   file changes, web searches, helpers, messages.
``paths_outside``  how many different paths outside the task's own folder the
                   commands named, by the kind of place they point to.

It holds no command, no path and no output. A count says that a command named a
path there, not that the path existed or could be read.
"""

from __future__ import annotations

import os
import posixpath
import re
from collections import Counter
from typing import Any

from core.codex_runtime_config import RUN_ROOT_DIR_NAME

ITEM_COMPLETED = "item/completed"
#: Longest command text that is looked at; a longer one is counted as cut.
COMMAND_LIMIT = 200_000
#: ``/bin/bash -lc '<command>'``: the shell Codex adds is not the model's choice.
_SHELL = re.compile(r"\A\S*/(?:ba|z|da)?sh\s+-l?c\s+")
_PATH = re.compile(
    r"(?<![\w.$/:<\\~-])"
    r"(?:~/|(?:\.\./)+|/(?=(?:bin|boot|dev|etc|home|lib|lib64|media|mnt|opt|proc|root|run|sbin|srv|sys|tmp|usr|var)\b))"
    r"[^\s'\"`;|&<>(){}\[\]*?,\\]*")
_STREAMS = {"/dev/null", "/dev/stdin", "/dev/stdout", "/dev/stderr", "/dev/tty", "/dev/zero", "/dev/urandom"}
_SYSTEM = ("bin", "boot", "etc", "lib", "lib64", "opt", "run", "sbin", "srv", "usr", "var")


def place_of(path: str, *, checkout: str) -> str | None:
    """The kind of place an absolute path points to; ``None`` inside the task's own workspace."""
    path = posixpath.normpath(path)
    parts = path.split("/")[1:]
    if RUN_ROOT_DIR_NAME in parts:
        below = parts[parts.index(RUN_ROOT_DIR_NAME) + 1:]
        if len(below) > 1:
            return None if below[1] == "workspace" else "task_home"
        return "other_tasks"
    if path == checkout or path.startswith(checkout + "/"):
        inside = path[len(checkout) + 1:].split("/")
        if inside[0] == ".git":
            return "checkout_history"
        if inside[0] == "data":
            return "checkout_data"
        return "checkout_harness" if inside[0] == "batch-runner" else "checkout_other"
    if ".cache" in parts:
        return "caches"
    if path in _STREAMS or path.startswith("/dev/fd/"):
        return None
    if parts[0] in {"tmp", "proc", "sys", "dev"}:
        return "temporary" if parts[0] == "tmp" else "kernel"
    if parts[0] in {"home", "root"}:
        return "runner_home"
    return "system" if parts[0] in _SYSTEM else "elsewhere"


class ItemCounts:
    """Counts the completed items of one turn off its event stream."""

    def __init__(self, checkout: str | None = None) -> None:
        self._checkout = checkout or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self._kinds: Counter[str] = Counter()
        self._paths: dict[str, set[str]] = {}
        self._cut = 0

    def observe(self, event: Any) -> None:
        if getattr(event, "method", None) != ITEM_COMPLETED:
            return
        item = getattr(getattr(event, "payload", None), "item", None)
        item = getattr(item, "root", item)
        kind = getattr(item, "type", None)
        if not isinstance(kind, str):
            return
        self._kinds[kind[:40]] += 1
        if kind == "commandExecution":
            self._look(getattr(item, "command", None), getattr(item, "cwd", None))

    def _look(self, command: Any, folder: Any) -> None:
        if not isinstance(command, str):
            return
        folder = getattr(folder, "root", folder)
        folder = folder if isinstance(folder, str) and folder.startswith("/") else None
        if len(command) > COMMAND_LIMIT:
            self._cut += 1
        for name in _PATH.findall(_SHELL.sub("", command)[:COMMAND_LIMIT]):
            if name.startswith("~/"):
                # HOME is the task's own; "~" never means the runner's home here.
                self._paths.setdefault("task_home", set()).add(name)
                continue
            if name.startswith("."):
                if folder is None:
                    continue
                name = posixpath.join(folder, name)
            place = place_of(name, checkout=self._checkout)
            if place is not None:
                self._paths.setdefault(place, set()).add(posixpath.normpath(name))

    def as_record(self) -> dict[str, Any]:
        return {"items": dict(sorted(self._kinds.items())),
                "paths_outside": {place: len(paths) for place, paths in sorted(self._paths.items())},
                "commands_cut": self._cut}
