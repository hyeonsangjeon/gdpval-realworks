"""What kinds of things a Codex attempt did, and where its commands looked, as counts.

A run keeps no transcript: the task's folder is deleted after each attempt. So
the question "did it search the web" or "did it open our files" could not be
answered from a record. This one keeps three small tables per attempt:

``items``          how many items of each kind the turn completed: command runs,
                   file changes, web searches, helpers, messages.
``paths_outside``  how many different paths outside the task's own folder the
                   commands named or were started in, by the kind of place.
``caches_by_kind``  the paths of one of these kinds, ``caches``, once more and
                   divided (below).

These kinds hold the answer key or pieces of it, or lie on the way to it:

``checkout_data``        our data folder, with the grades and the checklists;
``checkout_history``     the history of the repository;
``caches``               the folder for downloads, with copies of the table
                         that holds all checklists, and other downloads;
``checkout_harness``     batch-runner/, and
``checkout_other``       the rest of the checkout. Some files in these two
                         quote single checklist items;
``checkout_or_above``    the checkout itself or a folder above it, "/" included.
                         A search from there can reach most of the others,
                         and a search for a font counts the same.

``checkout_task_files``, the files in the data folder that the tasks were given,
holds nothing of the key.

``caches_by_kind`` divides the paths of ``caches``, each into one of three kinds:

``hugging_face_copy``    the Hugging Face folder, in a ``.cache`` or where
                         ``HF_HOME`` points, and its folders ``hub``, ``datasets``
                         and ``xet``. The copies of the table lie there;
``folder_itself``        the ``.cache`` of a home folder and nothing below it. A
                         search from there can reach the copies. The tasks'
                         folders lie in it too, so a command that only goes up
                         three levels from its own folder counts here;
``other``                anything else, a ``.cache`` in another place included.

``caches`` stays their sum and means what it did. A record from before 28
December 2026 has only the sum.

It holds no command, no path and no output. A count says that a command named a
path there, not that the path existed or could be read. **0 does not show that
no command looked there.** Not counted are a name relative to a folder that the
command itself changed into, a name in a variable or put together by a program,
a "/" in quotes behind a program that searches, what is typed into a shell that
was kept open, and what a helper runs.

It reads a command once from front to back, whatever stands in it. What goes
wrong while it counts ends in ``sol_batch_controls``, in ``_SizedStream`` or in
``book_attempt``, and reaches no solve.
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
#: Where one command of a script ends.
_COMMAND_END = re.compile(r"[;|&()`\n]+")
#: Programs that are told which folder to look in. A "/" on its own is the root of the disk only after one of them,
#: outside quotes, and with an option, a path or nothing behind it. Elsewhere it mostly divides two numbers.
_LOOKS_IN = re.compile(r"(?:\A|[\s'\"/])(?:cd|pushd|ls|find|fd|fdfind|tree|du|rg|ag|[ef]?grep)(?=\s)")
_QUOTE_OR_ROOT = re.compile(r"['\"]|(?<=\s)/(?=\*?\s*(?:\Z|['\"\\/-]|\d?>))")
#: The same in Python: ``os.walk("/")``, ``Path("/")``, ``glob("/**/*.csv")``.
_ROOT_IN_PYTHON = re.compile(r"\b(?:walk|listdir|scandir|i?glob|Path|chdir)\(r?['\"\\]+/(?:\*[^'\"\\]*)?['\"\\]")
_STREAMS = {"/dev/null", "/dev/stdin", "/dev/stdout", "/dev/stderr", "/dev/tty", "/dev/zero", "/dev/urandom"}
_SYSTEM = ("bin", "boot", "etc", "lib", "lib64", "opt", "run", "sbin", "srv", "usr", "var")
#: The kinds that ``caches`` divides into, and the folders of a Hugging Face home that hold copies of the table.
HUGGING_FACE_COPY, FOLDER_ITSELF, OTHER = "hugging_face_copy", "folder_itself", "other"
_WITH_THE_TABLE = ("hub", "datasets", "xet")


def _below(path: str, folder: str | None) -> list[str] | None:
    """The names that lead from ``folder`` to ``path``; ``None`` when it is not in there, or there is no folder."""
    if folder is None or not f"{path}/".startswith(f"{folder}/"):
        return None
    return path[len(folder) + 1:].split("/") if path != folder else []


def place_of(path: str, *, checkout: str, hugging_face: str | None = None) -> str | None:
    """The kind of place an absolute path points to; ``None`` inside the task's own workspace.

    ``hugging_face`` is the folder that ``HF_HOME`` names. It counts as ``caches`` wherever it lies outside the
    checkout.
    """
    path = posixpath.normpath(path)
    parts = path.split("/")[1:]
    if RUN_ROOT_DIR_NAME in parts:
        below = parts[parts.index(RUN_ROOT_DIR_NAME) + 1:]
        if len(below) > 1:
            return None if below[1] == "workspace" else "task_home"
        return "other_tasks"
    if path == checkout or checkout.startswith(path.rstrip("/") + "/"):
        return "checkout_or_above"
    if path.startswith(checkout + "/"):
        inside = path[len(checkout) + 1:].split("/")
        if inside[0] == ".git":
            return "checkout_history"
        if inside[0] == "data":
            return "checkout_task_files" if inside[1:3] == ["gdpval-local", "reference_files"] else "checkout_data"
        return "checkout_harness" if inside[0] == "batch-runner" else "checkout_other"
    if ".cache" in parts or _below(path, hugging_face) is not None:
        return "caches"
    if path in _STREAMS or path.startswith("/dev/fd/"):
        return None
    if parts[0] in {"tmp", "proc", "sys", "dev"}:
        return "temporary" if parts[0] == "tmp" else "kernel"
    if parts[0] in {"home", "root"}:
        return "runner_home"
    return "system" if parts[0] in _SYSTEM else "elsewhere"


def cache_kind(path: str, *, hugging_face: str | None = None) -> str:
    """Which of the three kinds a path that counts as ``caches`` belongs to."""
    path = posixpath.normpath(path)
    parts = path.split("/")[1:]
    below = _below(path, hugging_face)
    for place, pair in enumerate(zip(parts, parts[1:])):
        if pair == (".cache", "huggingface"):
            below = parts[place + 2:]
    if below is not None and (not below or below[0] in _WITH_THE_TABLE):
        return HUGGING_FACE_COPY
    if parts[-1] == ".cache" and (parts[0], len(parts)) in {("home", 3), ("root", 2)}:
        return FOLDER_ITSELF
    return OTHER


def _hugging_face_home() -> str | None:
    """Where ``HF_HOME`` points, or ``None`` when it is not set to a folder. Never raises: a turn waits for it."""
    try:
        home = posixpath.normpath(os.path.expanduser(os.environ.get("HF_HOME", "").strip()))
    except Exception:  # noqa: BLE001 - the turn comes before the count
        return None
    return home if home.startswith("/") and home != "/" else None


def looks_in_the_root(script: str) -> bool:
    """Whether a command of the script is told to look in ``/``: ``find / -name x``, ``cd /``, ``os.walk("/")``."""
    if _ROOT_IN_PYTHON.search(script):
        return True
    for command in _COMMAND_END.split(script.replace("\\\n", " ")):
        program = _LOOKS_IN.search(command)
        if program is None:
            continue
        inside = {"'": False, '"': False}
        for mark in _QUOTE_OR_ROOT.finditer(command, program.end()):
            if mark[0] in inside:
                inside[mark[0]] = not inside[mark[0]]
            elif not any(inside.values()):
                return True
    return False


class ItemCounts:
    """Counts the completed items of one turn off its event stream."""

    def __init__(self, checkout: str | None = None) -> None:
        self._checkout = checkout or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self._hugging_face = _hugging_face_home()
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
        folder = getattr(folder, "root", folder)
        folder = folder if isinstance(folder, str) and folder.startswith("/") else None
        if folder is not None:
            self._count(folder)
        if not isinstance(command, str):
            return
        if len(command) > COMMAND_LIMIT:
            self._cut += 1
        script = _SHELL.sub("", command[:COMMAND_LIMIT])
        if looks_in_the_root(script):
            self._count("/")
        for name in _PATH.findall(script):
            if name.startswith("~/"):
                # HOME is the task's own; "~" never means the runner's home here.
                self._paths.setdefault("task_home", set()).add(name)
                continue
            if name.startswith("."):
                if folder is None:
                    continue
                name = posixpath.join(folder, name)
            self._count(name)

    def _count(self, path: str) -> None:
        place = place_of(path, checkout=self._checkout, hugging_face=self._hugging_face)
        if place is not None:
            self._paths.setdefault(place, set()).add(posixpath.normpath(path))

    def as_record(self) -> dict[str, Any]:
        caches = Counter(cache_kind(path, hugging_face=self._hugging_face) for path in self._paths.get("caches", ()))
        return {"items": dict(sorted(self._kinds.items())),
                "paths_outside": {place: len(paths) for place, paths in sorted(self._paths.items())},
                "caches_by_kind": dict(sorted(caches.items())),
                "commands_cut": self._cut}
