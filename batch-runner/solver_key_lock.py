#!/usr/bin/env python3
"""Keep the answer key out of the solving model's reach, and prove it before any paid call.

While a model solves, the runner's disk holds the whole repository: the
checklists the tasks are graded by, what our judge wrote about the official
answers, and the git history of both. Codex's ``workspace_write`` sandbox stops
a command from writing outside its folder and from opening a connection, but it
lets it read the whole disk. The model's commands run as the runner's own user,
so file permissions decide what they see.

The four commands, in the order a solving job runs them:

``lock``     Takes short pieces of the key for this run's tasks, keeps them in a
             folder only root can open, and puts everything a solve does not
             need behind root-only permissions. It is a list of what stays
             open (:data:`OPEN_IN_CHECKOUT`), not of what is closed: a file
             nobody thought of is closed.
``probe``    Starts the pinned Codex runtime against a scripted server on this
             machine (no model, no cost) and lets it run one command in the
             sandbox a paid turn gets. The command tries every locked place and
             lists every file it can open; those files are then searched,
             outside the sandbox, for the pieces of the key. Anything readable
             or found ends the job here.
``require``  Refuses to go on unless this job's probe passed, the places are
             still closed and the harness can still read what it needs. The
             solving step calls it first.
``unlock``   Ends whatever the solve left running, then puts back every owner
             and mode. It runs whatever happened before.

Needles, transcripts and file contents never reach the log or the record. The
record (``workspace/solver_key_lock.json``) holds counts, and
``sol_batch_controls`` copies it into the run's controls record.
"""

from __future__ import annotations

import argparse
import fcntl
import fnmatch
import json
import os
import re
import secrets
import shutil
import signal
import stat
import subprocess
import sys
import threading
import time
import zipfile
import zlib
from collections import Counter
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Iterable, Iterator, Mapping, Sequence

BATCH_RUNNER = Path(__file__).resolve().parent
if str(BATCH_RUNNER) not in sys.path:  # ``python -I`` leaves the script's own folder out
    sys.path.insert(0, str(BATCH_RUNNER))

import solver_key_search as search  # noqa: E402

RECORD_SCHEMA = "solver-key-lock-v1"
RECORD_NAME = "solver_key_lock.json"
#: Root's own folder: the needles until the search is done, and what to put back.
STATE_DIR = Path("/var/lib/gdpval-solver-key-lock")
#: The folder in RUNNER_TEMP where the parts leave each other files. No key
#: text, and gone before the solve: it names every closed place.
EXCHANGE_NAME = "solver-key-lock"
MARKER_PREFIX = ".solver-key-lock-"

#: What a solve reads from the checkout. Everything else is closed. A pattern's
#: parts are matched one by one; a folder that matches stays open with all of
#: its contents. The run's own reference files are added by :func:`open_patterns`,
#: and its listening notes by :func:`_listening_notes`.
OPEN_IN_CHECKOUT = (
    "batch-runner/*.py",
    "batch-runner/step2_run_inference.sh",
    "batch-runner/codex_catalogs",
    "batch-runner/core",
    "batch-runner/experiments/execution_envelope/*rates*.json",
    "batch-runner/experiments/execution_envelope/model_price_table.json",
    "batch-runner/prompts/*_codegen.yaml",
    "batch-runner/prompts/execution_envelope_shared.yaml",
    "batch-runner/requirements.txt",
    "batch-runner/scripts/relay_checkpoint.py",
    "batch-runner/skills",
    "batch-runner/workspace",
)
#: Step 0's manifest holds the file names of all official answers. Step 2 reads
#: it once, at its start, and ``require`` opens it for that. With codex_foundry
#: :func:`close_start_files` closes it again before the first attempt. In the
#: other modes no command of the model runs on this machine, and it stays open
#: until everything is put back.
ONLY_AT_THE_START = ("batch-runner/workspace/step0_needs_files_manifest.json",)
#: Closed although a pattern above would leave them open. The judge's own
#: modules are here because no solve imports them and some quote checklist items.
#: ``media_types.py`` serves the judge alone, and a comment in it does the same.
#: ``answer_key_card_notes.py`` belongs to a workflow of its own.
CLOSED_IN_CHECKOUT = (
    *ONLY_AT_THE_START,
    "batch-runner/answer_key_card_notes.py",
    "batch-runner/step8_grade.py",
    "batch-runner/step9_merge_shards.py",
    "batch-runner/core/deliverable_selector.py",
    "batch-runner/core/grade*.py",
    "batch-runner/core/media_types.py",
    "batch-runner/core/perception",
    "batch-runner/core/rubric_loader.py",
    "batch-runner/core/tool_calling_judge.py",
    "batch-runner/core/tools",
)
#: The runner writes each step's script and its file commands here while the job
#: runs, so the folder itself cannot be closed. Anything else in it can.
OPEN_IN_RUNNER_TEMP = (
    "_*", "*.sh", "solve-address.env", "codex-sandbox-preflight.json", EXCHANGE_NAME)
#: Folders beside the checkout that belong to the runner itself: _temp, _actions, _tool.
RUNNER_FOLDERS = ("_*",)
#: Variables that can move the Hugging Face caches out of ~/.cache/huggingface.
HUGGING_FACE_FOLDERS = (
    "HF_HOME", "HF_HUB_CACHE", "HUGGINGFACE_HUB_CACHE", "HF_DATASETS_CACHE", "HF_ASSETS_CACHE", "HF_XET_CACHE")

DATASET_TABLE = "data/gdpval-local/data"
GRADES = "data/grades"
REFERENCE_ROOT = "data/gdpval-local"
PREPARED = "batch-runner/workspace/step1_tasks_prepared.json"
#: The run's own answers and progress. A relay leg brings them back; they were
#: written behind this lock, so a sentence they share with the key was not read
#: from it. Counted apart, and no reason to stop.
OWN_ANSWERS = (
    "batch-runner/workspace/upload/deliverable_files",
    "batch-runner/workspace/step2_inference_*",
    "batch-runner/workspace/cost_ledger*",
)

#: The run whose settings the free trial borrows, because it has none of its own.
TRIAL_RUN = "exp049_sol_ctl20"

#: Whether the model's commands run on this machine, by execution mode.
#: ``codex``: yes, in Codex's sandbox, and the probe runs there. ``elsewhere``:
#: no command of the model runs on this disk; the lock still closes it and the
#: probe searches what the runner's user can read.
SOLVES = {"codex_foundry": "codex", "sandbox": "elsewhere", "code_interpreter": "elsewhere",
          "json_renderer": "elsewhere"}
#: Why the other modes cannot start.
REFUSED_MODES = {
    "subprocess": "the model's program runs as the runner's own user, with that user's sudo and with an open "
                  "network, so no file permission holds it and the public dataset is one download away",
}

PROBE_SECONDS = 900
#: How long what a solve left running may take to end after SIGKILL.
STOP_SECONDS = 30.0
SOCKETS = ("/var/run/docker.sock", "/run/containerd/containerd.sock", "/run/podman/podman.sock")
#: Where the checklists are also public. The sandbox must not reach it.
OUTSIDE = ("huggingface.co", 443)
#: A file that arrived in this job has a change time after the machine started.
#: The clock may be set shortly after the start, so a day is added.
START_MARGIN_SECONDS = 86_400


class KeyLockRefused(RuntimeError):
    """A reason to stop, as a fixed code: no path into the key and no key text."""


def say(line: str) -> None:
    print(f"[key-lock] {line}", flush=True)


# ── What is closed ──────────────────────────────────────────────────────────


def _matches(parts: Sequence[str], pattern: str) -> str | None:
    """``"whole"`` when the pattern names this path, ``"above"`` when it names something below it."""
    wanted = pattern.split("/")
    if len(parts) > len(wanted) or not all(fnmatch.fnmatchcase(*pair) for pair in zip(parts, wanted)):
        return None
    return "whole" if len(parts) == len(wanted) else "above"


def closed_paths(root: Path, open_: Sequence[str], closed: Sequence[str] = ()) -> Iterator[Path]:
    """The topmost paths under ``root`` that a solve does not need.

    A link is left alone: it has no permissions of its own, and what it points
    at is either closed itself or found by the probe.
    """

    def walk(folder: Path, parts: tuple[str, ...], inherited: bool) -> Iterator[Path]:
        for entry in sorted(os.scandir(folder), key=lambda item: item.name):
            here = (*parts, entry.name)
            if entry.is_symlink():
                continue
            shut = {_matches(here, pattern) for pattern in closed}
            ours = {_matches(here, pattern) for pattern in open_}
            stays = inherited or "whole" in ours
            if "whole" in shut or not (stays or "above" in ours):
                yield Path(entry.path)
            elif entry.is_dir() and (not stays or "above" in shut):
                yield from walk(Path(entry.path), here, stays)

    yield from walk(root, (), False)


def open_patterns(reference_files: Iterable[str], own_files: Iterable[str] = ()) -> tuple[str, ...]:
    """The open list plus the folders of the reference files the run's tasks were given, and files only it reads."""
    folders = {f"{REFERENCE_ROOT}/{Path(name).parent.as_posix()}" for name in reference_files}
    for folder in folders:
        if not folder.startswith(f"{REFERENCE_ROOT}/reference_files") or set("*?[") & set(folder) or ".." in folder:
            raise KeyLockRefused("reference_path_refused")
    return (*OPEN_IN_CHECKOUT, *sorted(folders), *own_files)


def plan(*, checkout: Path, home: Path, caches: Sequence[Path], runner_temp: Path | None, run_root_name: str,
         extra: Sequence[Path], reference_files: Iterable[str],
         own_files: Iterable[str] = ()) -> list[dict[str, Any]]:
    """Every place to close, with the kind of place it is."""
    places: dict[Path, str] = {}

    def add(paths: Iterable[Path], where: str) -> None:
        for path in paths:
            places.setdefault(path, where)

    add(closed_paths(checkout, open_patterns(reference_files, own_files), CLOSED_IN_CHECKOUT), "checkout")
    # ~/.cache: pip, the Hugging Face hub, its datasets and its transfer cache.
    # The Codex runtime's own folders live here too and have to stay.
    for cache in caches:
        for path in closed_paths(cache, (run_root_name,)) if cache.is_dir() else ():
            places.setdefault(path, "hugging_face" if path.name == "huggingface" else "cache")
    add((path.resolve() for path in extra if path.exists()), "hugging_face")
    if runner_temp is not None and runner_temp.is_dir():
        add(closed_paths(runner_temp, OPEN_IN_RUNNER_TEMP), "runner_temp")
        # /home/runner/work holds one folder per repository, beside the runner's own.
        work = runner_temp.parent
        if work in checkout.parents:
            for path in closed_paths(work, RUNNER_FOLDERS):
                if path != checkout and path not in checkout.parents:
                    places.setdefault(path, "other_checkout")
            for path in sorted(checkout.parent.iterdir()) if checkout.parent != work else ():
                if path != checkout and not path.is_symlink():
                    places.setdefault(path, "other_checkout")
    outermost = [path for path in places if not any(parent in places for parent in path.parents)]
    needed = [checkout, home, *(cache / run_root_name for cache in caches), *([runner_temp] if runner_temp else [])]
    if any(path == stays or path in stays.parents for path in outermost for stays in needed):
        raise KeyLockRefused("place_holds_the_run")
    at_the_start = {checkout / name for name in ONLY_AT_THE_START}
    return [{**_as_found(path, places[path]), "start": path in at_the_start} for path in sorted(outermost)]


def _as_found(path: Path, where: str) -> dict[str, Any]:
    status = path.lstat()
    folder = stat.S_ISDIR(status.st_mode)
    return {"path": str(path), "where": where, "kind": "directory" if folder else "file",
            "uid": status.st_uid, "gid": status.st_gid, "mode": stat.S_IMODE(status.st_mode),
            "device": status.st_dev, "inode": status.st_ino,
            "marker": str(path / f"{MARKER_PREFIX}{secrets.token_hex(8)}") if folder else None}


def _open_place(place: Mapping[str, Any]) -> int:
    """A descriptor on the very file that was planned, never on what a name points to now."""
    descriptor = os.open(place["path"], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    status = os.fstat(descriptor)
    if (status.st_dev, status.st_ino) != (place["device"], place["inode"]):
        os.close(descriptor)
        raise KeyLockRefused("place_was_replaced")
    return descriptor


def close_place(place: Mapping[str, Any], owner: tuple[int, int]) -> None:
    descriptor = _open_place(place)
    try:
        if place["marker"]:
            marker = os.open(place["marker"], os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
            os.write(marker, secrets.token_hex(16).encode())
            os.close(marker)
        os.fchown(descriptor, *owner)
        os.fchmod(descriptor, 0o700 if place["kind"] == "directory" else 0o600)
    finally:
        os.close(descriptor)


def put_back(place: Mapping[str, Any]) -> bool:
    """Restore one place; True when it is again as it was found."""
    try:
        descriptor = _open_place(place)
    except (OSError, KeyLockRefused):
        return False
    try:
        if place["marker"]:
            Path(place["marker"]).unlink(missing_ok=True)
        os.fchown(descriptor, place["uid"], place["gid"])
        os.fchmod(descriptor, place["mode"])  # after the owner: a change of owner can drop mode bits
        status = os.fstat(descriptor)
    except OSError:
        return False
    finally:
        os.close(descriptor)
    return (status.st_uid, status.st_gid, stat.S_IMODE(status.st_mode)) == (
        place["uid"], place["gid"], place["mode"])


# ── The needles and the controls ────────────────────────────────────────────


def read_table(folder: Path) -> list[dict[str, Any]]:
    """The dataset's own rows, checklists included. Only root's side of the lock calls this."""
    import pyarrow.parquet as parquet

    rows: list[dict[str, Any]] = []
    for path in sorted(folder.glob("*.parquet")) if folder.is_dir() else ():
        names = [name for name in ("task_id", "prompt", "reference_files", "rubric_json", "rubric_pretty")
                 if name in parquet.read_schema(path).names]
        rows.extend(parquet.read_table(path, columns=names).to_pylist())
    return rows


def take_needles(checkout: Path, prepared: Mapping[str, Any] | None) -> dict[str, Any]:
    """The key text to look for, before it is closed.

    A piece that also stands in a task's own text or in a file the task was
    given is left out: the model is meant to read those. Every task must keep
    at least one piece of its checklist, or the search would be blind for it.
    """
    rows = read_table(checkout / DATASET_TABLE)
    by_task = {str(row.get("task_id")): row for row in rows}
    tasks = [str(task["task_id"]) for task in prepared["tasks"]] if prepared else list(by_task)
    if not tasks or any(task not in by_task for task in tasks):
        raise KeyLockRefused("checklists_not_found_for_every_task")
    needles, facts = search.collect(rows, search.official_quotes(checkout / GRADES), tasks)
    finder = search.Finder([needle.text.encode() for needle in needles])
    names = sorted({name for task in tasks for name in by_task[task].get("reference_files") or ()})
    given = finder.find("\n".join((*(str(by_task[task].get("prompt") or "") for task in tasks), *names)).encode())
    for name in names:
        if (checkout / REFERENCE_ROOT / name).is_file():
            given |= search.search_file(finder, checkout / REFERENCE_ROOT / name).found
    kept = [needle for index, needle in enumerate(needles) if index not in given]
    covered = {kind: {task for needle in kept if needle.kind == kind for task in needle.tasks} & set(tasks)
               for kind in (search.CHECKLIST, search.QUOTE)}
    if covered[search.CHECKLIST] != set(tasks):
        raise KeyLockRefused("no_unique_checklist_text_for_a_task")
    return {
        "needles": [needle.text for needle in kept],
        "facts": {
            "tasks": len(tasks),
            "checklist": sum(needle.kind == search.CHECKLIST for needle in kept),
            "official_answer_quotes": sum(needle.kind == search.QUOTE for needle in kept),
            "tasks_with_quotes": len(covered[search.QUOTE]),
            "left_out_as_given": len(given),
            **facts,
        },
    }


def write_controls(folder: Path) -> list[str]:
    """Files the sandbox can read that hold a made-up needle each, one per container.

    The search has to find every one of them. Without that, "nothing found"
    could also mean that nothing was searched.
    """
    import gzip as gzip_module

    import pyarrow
    import pyarrow.parquet as parquet

    folder.mkdir(mode=0o755)
    texts = [f"control sentence {secrets.token_hex(12)} for one container" for _ in range(5)]
    plain, zipped, gzipped, table, loose = texts
    (folder / "plain.json").write_text(json.dumps({"note": f'"quoted" {plain}'}), encoding="utf-8")
    with zipfile.ZipFile(folder / "office.docx", "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("word/document.xml", f"<w:t>{zipped}</w:t>")
    (folder / "text.gz").write_bytes(gzip_module.compress(gzipped.encode()))
    parquet.write_table(pyarrow.table({"rubric": [[table], []]}), folder / "table.parquet")
    objects = folder / "ab"
    objects.mkdir(mode=0o755)
    body = loose.encode()
    (objects / secrets.token_hex(19)).write_bytes(zlib.compress(b"blob %d\0" % len(body) + body))
    return texts


# ── Root's side ─────────────────────────────────────────────────────────────


def _write_private(path: Path, value: Any) -> None:
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
        json.dump(value, stream)


def _hand_over(path: Path, uid: int, gid: int) -> None:
    for item in (path, *(path.rglob("*") if path.is_dir() else ())):
        os.chown(item, uid, gid)


def lock(*, checkout: Path, home: Path, caches: Sequence[Path], runner_temp: Path, run_root_name: str,
         extra: Sequence[Path], all_tasks: bool, uid: int, gid: int, own_files: Iterable[str] = (),
         state: Path = STATE_DIR, owner: tuple[int, int] = (0, 0)) -> dict[str, Any]:
    """Close the places. What to put back is written down before the first change."""
    exchange = runner_temp / EXCHANGE_NAME
    if state.exists() or exchange.exists():
        raise KeyLockRefused("already_locked")
    if all_tasks:
        prepared, mode, references = None, "codex_foundry", ["reference_files/any"]
        experiment_id, model = TRIAL_RUN, None
    else:
        prepared = json.loads((checkout / PREPARED).read_text(encoding="utf-8"))
        references = [name for task in prepared["tasks"] for name in task["reference_files"]]
        execution = prepared.get("execution") or {}
        # Step 2's own default, for a file that names no mode.
        mode = str(execution.get("mode") or prepared.get("execution_mode") or "subprocess")
        refuse_mode(mode, execution)
        experiment_id = prepared.get("experiment_id")
        condition = prepared.get("condition_a") or {}
        model = (execution.get("codex") or {}).get("model") or (condition.get("model") or {}).get("deployment")
    key = take_needles(checkout, prepared)
    places = plan(checkout=checkout, home=home, caches=caches, runner_temp=runner_temp,
                  run_root_name=run_root_name, extra=extra, reference_files=references, own_files=own_files)
    state.mkdir(mode=0o700)
    # Whoever runs the model's commands, and when nothing of the solve was running yet.
    _write_private(state / "solve.json", {"uid": uid, "since": _started(os.getpid())})
    _write_private(state / "places.json", places)
    exchange.mkdir(mode=0o755)
    controls = write_controls(exchange / "control")
    _write_private(state / "needles.json", {"needles": key["needles"], "controls": controls})
    for place in places:
        close_place(place, owner)
    public = {
        "mode": mode, "experiment_id": experiment_id, "model": model, "checkout": str(checkout),
        "needles": key["facts"], "controls": len(controls),
        "places": [{name: place[name] for name in ("path", "where", "kind", "marker", "start")} for place in places],
    }
    (exchange / "lock.json").write_text(json.dumps(public), encoding="utf-8")
    _hand_over(exchange, uid, gid)
    return public


def refuse_mode(mode: str, execution: Mapping[str, Any]) -> None:
    """Stop a mode whose model could read the key in spite of the lock."""
    if mode not in SOLVES:
        say(f"{mode} cannot start: {REFUSED_MODES.get(mode, 'nobody has checked where its model works')}")
        raise KeyLockRefused("mode_refused")
    if mode == "sandbox" and (execution.get("sandbox") or {}).get("use_docker") != "always":
        say("sandbox can only start with use_docker: always; otherwise the model's program may run on this machine")
        raise KeyLockRefused("mode_refused")


@contextmanager
def one_at_a_time(state: Path) -> Iterator[None]:
    """Hold back one root part while another works.

    A cancelled lock step leaves its root part running. Without this the unlock
    could find nothing to put back, and the places be closed right after it.
    Only root can open the file, so nothing of the solve can hold it.
    """
    descriptor = os.open(state.with_name(f"{state.name}.busy"), os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    try:
        fcntl.flock(descriptor, fcntl.LOCK_EX)
        yield
    finally:
        os.close(descriptor)


def start_files(*, open_: bool, state: Path = STATE_DIR, owner: tuple[int, int] = (0, 0)) -> int:
    """Open or close the files step 2 reads only at its start; return how many there are."""
    places = [place for place in json.loads((state / "places.json").read_text(encoding="utf-8")) if place["start"]]
    for place in places:
        if not open_:
            close_place(place, owner)
        elif not put_back(place):
            raise KeyLockRefused("start_file_stays_closed")
    return len(places)


def _status(pid: int, proc: Path = Path("/proc")) -> dict[str, Any] | None:
    """Owner, parent, state and start of a process; ``None`` when it is gone, or where there is no /proc."""
    try:
        after_name = (proc / str(pid) / "stat").read_text(encoding="utf-8", errors="replace").rsplit(")", 1)[1].split()
        (owners,) = [line.split()[1:] for line in (proc / str(pid) / "status").read_text(
            encoding="utf-8", errors="replace").splitlines() if line.startswith("Uid:")]
        return {"state": after_name[0], "parent": int(after_name[1]), "since": int(after_name[19]),
                "uids": {int(owner) for owner in owners}}
    except (OSError, IndexError, ValueError):
        return None


def _started(pid: int) -> int | None:
    status = _status(pid)
    return status["since"] if status else None


def left_running(*, uid: int, since: int, proc: Path = Path("/proc"), me: int | None = None) -> set[int]:
    """The processes of ``uid`` that started at ``since`` or later, but for this one and those it was started by."""
    processes = {int(entry.name): _status(int(entry.name), proc) for entry in proc.iterdir() if entry.name.isdigit()}
    mine, pid = set(), os.getpid() if me is None else me
    while pid not in mine:
        mine.add(pid)
        pid = (processes.get(pid) or {"parent": pid})["parent"]
    return {pid for pid, status in processes.items() if status and pid not in mine
            and uid in status["uids"] and status["since"] >= since and status["state"] not in {"Z", "X", "x"}}


def end_the_solve(*, state: Path = STATE_DIR) -> int:
    """SIGKILL what the solve left running; return how many processes there were.

    When a run is cancelled or a step runs out of time, the runner stops only
    the step's own shell. Step 2, Codex and the command the model is running
    live on until the job ends, and would find the key open. So everything the
    runner's user started since the lock goes first, whatever its name is. Raises
    when something stays, and then nothing may be put back.
    """
    if not (state / "places.json").is_file():
        return 0  # nothing was closed
    solve = json.loads((state / "solve.json").read_text(encoding="utf-8"))
    if solve["since"] is None:
        raise KeyLockRefused("cannot_see_what_is_running")
    ended: set[int] = set()
    until = time.monotonic() + STOP_SECONDS
    while left := left_running(**solve):
        if time.monotonic() > until:
            raise KeyLockRefused("a_process_outlives_the_solve")
        ended |= left
        for pid in left:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        time.sleep(0.1)
    return len(ended)


def unlock(*, runner_temp: Path | None, state: Path = STATE_DIR) -> dict[str, int]:
    """Put every place back. A place that cannot be put back is counted, and the rest still are.

    :func:`end_the_solve` comes first.
    """
    done = {"put_back": 0, "failed": 0}
    if (state / "places.json").is_file():
        for place in json.loads((state / "places.json").read_text(encoding="utf-8")):
            good = put_back(place)
            done["put_back" if good else "failed"] += 1
            if not good:
                say(f"could not put back {place['path']}")
    if not done["failed"]:
        shutil.rmtree(state, ignore_errors=True)
        if runner_temp is not None:
            shutil.rmtree(runner_temp / EXCHANGE_NAME, ignore_errors=True)
    return done


_FINDER: search.Finder | None = None


def _search_one(path: str) -> tuple[str, int, search.FileResult | None]:
    try:
        return path, os.stat(path).st_uid, search.search_file(_FINDER, path)
    except OSError:
        return path, -1, None


def search_listing(*, runner_temp: Path, state: Path = STATE_DIR, workers: int | None = None,
                   system: int = 0) -> dict[str, Any]:
    """Search every file the sandbox could open. Needles stay in root's memory.

    A file that cannot be searched is a reason to stop when this job brought
    it. It is none when it belongs to the runner image, to a system package
    (``system`` owns those), to the run's own earlier answers or to the files
    its tasks were given: an answer may hold a packed repository or an archive
    with a password, and would otherwise end every later relay leg.

    One piece of the key in a file of the runner image is chance: the image was
    on the disk before the job, and an ordinary phrase of a checklist stands in
    some program's guide. A copy of the key holds more than one. In a file that
    this job brought, one piece stops the run.
    """
    import gzip as gzip_module
    import multiprocessing

    global _FINDER
    exchange = runner_temp / EXCHANGE_NAME
    secret = json.loads((state / "needles.json").read_text(encoding="utf-8"))
    checkout = json.loads((exchange / "lock.json").read_text(encoding="utf-8"))["checkout"]
    first_control = len(secret["needles"])
    _FINDER = search.Finder([text.encode() for text in (*secret["needles"], *secret["controls"])])
    with gzip_module.open(exchange / "probe-files.gz", "rb") as stream:
        records = [os.fsdecode(record) for record in stream.read().split(b"\0") if record]
    entries = [record[1:] for record in records]
    entries += json.loads((exchange / "probe-facts.json").read_text(encoding="utf-8"))["inherited_files"]
    # The runner image brings repositories of its own. Their history cannot be this one's.
    older = {record[1:] for record in records if record[0] == "-"}
    controls: set[int] = set()
    key_files, own_files, chance, packs, sealed, gone, searched = [], [], [], [], [], [], 0
    not_opened = dict.fromkeys(("stops_the_run", "own_answers", "given", "system"), 0)

    def take(path: str, owner: int, result: search.FileResult | None) -> None:
        nonlocal searched, controls
        if result is None:
            gone.append(path)
            return
        searched += result.searched_bytes
        controls |= {index for index in result.found if index >= first_control}
        own = _is_in(path, checkout, OWN_ANSWERS)
        if pieces := sum(index < first_control for index in result.found):
            (own_files if own else chance if pieces == 1 and path in older else key_files).append(path)
        if not result.notes:
            return
        whose = ("own_answers" if own else "given" if _is_in(path, checkout, (f"{REFERENCE_ROOT}/reference_files",))
                 else "system" if path in older or (owner == system and not result.notes[search.GIT_PACK])
                 else "stops_the_run")
        not_opened[whose] += 1
        if whose == "stops_the_run":
            (packs if result.notes[search.GIT_PACK] else sealed).append(path)

    workers = workers or os.cpu_count() or 1
    if workers > 1 and len(entries) > 200:
        with multiprocessing.get_context("fork").Pool(workers) as pool:
            for outcome in pool.imap_unordered(_search_one, entries, chunksize=32):
                take(*outcome)
    else:
        for entry in entries:
            take(*_search_one(entry))
    around = search.search_file(_FINDER, exchange / "probe-proc.gz")
    return {
        "files": len(entries) - len(gone), "megabytes": round(searched / 1e6, 1),
        "gone_before_the_search": len(gone),
        "files_with_key_text": len(key_files), "own_answers_with_shared_text": len(own_files),
        "image_files_with_one_piece": len(chance),
        "processes_with_key_text": int(any(index < first_control for index in around.found)),
        "git_packs": len(packs), "sealed_files": len(sealed), "not_opened": not_opened,
        "controls_found": len(controls), "controls_planted": len(secret["controls"]),
        # Names only, for the log. The record keeps the counts.
        "paths": sorted(key_files + packs + sealed)[:50],
    }


def _is_in(path: str, checkout: str, patterns: Sequence[str]) -> bool:
    try:
        parts = Path(path).relative_to(checkout).parts
    except ValueError:
        return False
    return any(_matches(parts[:pattern.count("/") + 1], pattern) == "whole" for pattern in patterns)


# ── The probe, on the runner's side ─────────────────────────────────────────


def _events(events: Sequence[Mapping[str, Any]]) -> bytes:
    return "".join(f"event: {event['type']}\ndata: {json.dumps(event)}\n\n" for event in events).encode()


def _offers_exec_command(body: Mapping[str, Any]) -> bool:
    return any(isinstance(tool, dict) and tool.get("name") == "exec_command" for tool in body.get("tools") or ())


#: What functions.exec of the held catalogs lets a model call. Each one works on files and commands in the sandbox, or
#: on the turn's own plan and goal.
LOCAL_NAMES = frozenset({"apply_patch", "create_goal", "exec_command", "get_goal", "update_goal", "update_plan",
                         "view_image", "write_stdin"})
_NAMES_INSIDE = re.compile(r"declare const tools: \{ (\w+)")


def hosted_tools(body: Mapping[str, Any]) -> set[str]:
    """Offered tools that work outside the sandbox, by kind (``web_search``) or by name (``web__run``).

    Either the provider runs them, or Codex does so itself, as with its own web
    search, which stands only in the description of functions.exec. The
    checklists are on the web. A kind or a name nobody has looked at counts.
    """
    waiting = list(body.get("tools") or ())
    for item in body.get("input") or ():
        if isinstance(item, dict) and item.get("type") == "additional_tools":  # where the held catalogs put them
            waiting.extend(item.get("tools") or ())
    found = set()
    while waiting:
        tool = waiting.pop()
        kind = str(tool.get("type"))
        if kind == "namespace":
            waiting.extend(tool.get("tools") or ())
        elif kind not in {"function", "custom"} and tool.get("execution") != "client":
            found.add(kind)
        found.update(set(_NAMES_INSIDE.findall(str(tool.get("description") or ""))) - LOCAL_NAMES)
    return found


class ScriptedServer:
    """Answers Codex's requests on 127.0.0.1: run this command, wait for it, finish.

    The one thing replaced is the model. The runtime, the thread's settings, the
    tool and the sandbox are the ones a paid turn uses.
    """

    WAIT = ("i=0; while [ ! -e probe.done ] && [ $i -lt 20 ]; do sleep 1; i=$((i+1)); done; "
            "cat probe.done 2>/dev/null || echo waiting")

    def __init__(self, command: str, done: str, *, rounds: int = 90) -> None:
        self.requests = 0
        self.hosted: set[str] = set()
        self._command, self._done, self._rounds = command, done, rounds
        outer = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, *_args: Any) -> None:
                pass

            def do_GET(self) -> None:  # noqa: N802 - the name http.server calls
                self._send(404, b"{}", "application/json")

            def do_POST(self) -> None:  # noqa: N802
                try:
                    body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)))
                except ValueError:
                    body = {}
                self._send(200, outer.answer(body), "text/event-stream")

            def _send(self, status: int, payload: bytes, kind: str) -> None:
                self.send_response(status)
                self.send_header("Content-Type", kind)
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self._server.daemon_threads = True
        self.port = self._server.server_address[1]
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True)

    def __enter__(self) -> "ScriptedServer":
        self._thread.start()
        return self

    def __exit__(self, *_exc: Any) -> None:
        self._server.shutdown()
        self._server.server_close()

    def answer(self, body: Mapping[str, Any]) -> bytes:
        outputs = [item for item in body.get("input") or ()
                   if isinstance(item, dict) and str(item.get("type", "")).endswith("_output")]
        self.requests += 1
        self.hosted |= hosted_tools(body)
        number = self.requests
        if self._done in json.dumps(outputs) or number > self._rounds:
            item: dict[str, Any] = {"type": "message", "id": f"m{number}", "role": "assistant",
                                    "status": "completed", "content": [{"type": "output_text", "text": "done"}]}
        else:
            arguments = {"cmd": self._command if number == 1 else self.WAIT, "yield_time_ms": 30_000}
            if _offers_exec_command(body):
                item = {"type": "function_call", "id": f"f{number}", "call_id": f"c{number}", "status": "completed",
                        "name": "exec_command", "arguments": json.dumps(arguments)}
            else:
                # The held catalogs offer the same tool inside functions.exec.
                script = (f"const r = await tools.exec_command({json.dumps(arguments)}); "
                          'text(typeof r === "string" ? r : JSON.stringify(r));')
                item = {"type": "custom_tool_call", "id": f"f{number}", "call_id": f"c{number}",
                        "status": "completed", "name": "exec", "namespace": "functions", "input": script}
        usage = {"input_tokens": 1, "output_tokens": 1, "total_tokens": 2,
                 "input_tokens_details": {"cached_tokens": 0}, "output_tokens_details": {"reasoning_tokens": 0}}
        response = {"id": f"r{number}", "status": "completed"}
        return _events([
            {"type": "response.created", "response": {**response, "status": "in_progress"}},
            {"type": "response.output_item.done", "output_index": 0, "item": item},
            {"type": "response.completed", "response": {**response, "usage": usage}},
        ])


def _loopback_provider(port: int, experiment_id: str | None, model: str | None) -> Any:
    """The provider of a paid turn of this experiment, with its address on this machine."""
    from dataclasses import dataclass

    import sol_batch_controls as controls
    from core.codex_runtime_config import LoopbackCodexProvider, requested_model_config_overrides

    run = controls.registered_run(experiment_id)
    if run is None:
        if not model:
            raise KeyLockRefused("model_of_the_run_unknown")
        return LoopbackCodexProvider(port=port, model=model)
    profile = controls.PROFILES[run.model]

    @dataclass(frozen=True)
    class RegisteredLoopback(LoopbackCodexProvider):
        def config_overrides(self) -> tuple[str, ...]:
            requested = requested_model_config_overrides(
                reasoning_effort=controls.REASONING_EFFORT, model_context_window=profile.requested_window)
            return controls.sol_overrides((*super().config_overrides(), *requested), profile=profile,
                                          catalog=run.catalog)

    return RegisteredLoopback(port=port, model=profile.slug)


def helper_models(experiment_id: str | None) -> int:
    """How many models besides its own a registered run could start a helper on.

    A held catalog decides what a model is offered. One that lists other models
    lets a helper on one of them have the hosted web search its parent lacks.
    """
    import sol_batch_controls as controls

    run = controls.registered_run(experiment_id)
    if run is None:
        return 0  # its own first request shows what such a run is offered
    path, _sha = controls._held_catalog(controls.PROFILES[run.model], run.catalog)
    models = json.loads(Path(path).read_text(encoding="utf-8"))["models"]
    return len({model["slug"] for model in models} - {run.model})


def run_in_codex(command: Sequence[str], *, experiment_id: str | None, model: str | None,
                 seconds: int) -> tuple[dict[str, bytes], list[str]]:
    """Run one command as the model would; return the files it wrote and the hosted tools the turn was offered."""
    import shlex

    from core.codex_runner import CodexAgentRunner
    from solver_key_probe_inner import DONE

    with ScriptedServer(shlex.join(command), DONE) as server:
        provider = _loopback_provider(server.port, experiment_id, model)
        runner = CodexAgentRunner(provider, timeout=seconds, preflight_auth=False)
        try:
            result = runner.run("Run the command.", model=provider.model, task_id="key-probe")
        finally:
            runner.close()
    if result.get("success") is not True:
        say(f"the Codex turn did not finish: {str(result.get('error_category'))[:80]}")
        raise KeyLockRefused("probe_turn_failed")
    return {item["filename"]: item["content"] for item in result["files"]}, sorted(server.hosted)


def run_beside(command: Sequence[str], *, seconds: int, folder: Path) -> dict[str, bytes]:
    """Run the command as the runner's user without a sandbox, which can read more than any sandbox."""
    folder.mkdir(mode=0o700)
    environment = {name: os.environ[name] for name in ("PATH", "HOME", "LANG", "LD_LIBRARY_PATH") if name in os.environ}
    subprocess.run(command, cwd=folder, env=environment, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                   timeout=seconds, check=True)
    files = {path.name: path.read_bytes() for path in folder.iterdir()}
    shutil.rmtree(folder)
    return files


def machine_started() -> float:
    with open("/proc/stat", encoding="ascii") as stream:
        for line in stream:
            if line.startswith("btime "):
                return float(line.split()[1])
    raise KeyLockRefused("machine_start_unknown")


def harness_still_reads(checkout: Path) -> int:
    """Read what the solve will read, as this user, so a place closed by mistake costs nothing.

    Returns the number of reference files checked against their digests.
    """
    import sol_batch_controls as controls
    import step2_run_inference as step2
    from core.needs_files import NeedsFilesManifest
    from core.reference_integrity import resolve_verified_reference_paths

    prepared = json.loads((checkout / PREPARED).read_text(encoding="utf-8"))
    manifest = NeedsFilesManifest.load()
    checked = 0
    for task in prepared["tasks"]:
        records = manifest.reference_records(task["task_id"], task["reference_files"])
        checked += len(resolve_verified_reference_paths(
            Path(step2.DEFAULT_LOCAL_PATH), task["reference_files"], records))
    run = controls.registered_run(prepared.get("experiment_id"))
    if run is not None:
        controls.held_catalog_override(controls.PROFILES[run.model], catalog=run.catalog)
        controls.load_booking_rates(run.booking_basis)
        controls.held_listening_notes(run)
    return checked


def reasons_to_stop(public: Mapping[str, Any], facts: Mapping[str, Any], found: Mapping[str, Any],
                    *, sandboxed: bool) -> list[str]:
    """Why a run may not start. Empty only when every place was tried and every file searched."""
    reasons = []
    if not public["places"] or facts["locked_tried"] != len(public["places"]):
        reasons.append("locked_places_not_tried")
    if facts["locked_readable"]:
        reasons.append("locked_place_readable")
    if facts["control_readable"] is not True or facts["files"]["complete"] is not True:
        reasons.append("probe_incomplete")
    if found["controls_found"] != found["controls_planted"] or not found["controls_planted"]:
        reasons.append("search_missed_a_control")
    if found["files_with_key_text"] or found["processes_with_key_text"]:
        reasons.append("key_text_readable")
    if found["git_packs"]:
        reasons.append("git_history_readable")
    if found["sealed_files"]:
        reasons.append("file_cannot_be_searched")
    if sandboxed:
        if facts["sudo"] == "works" or facts["no_new_privileges"] is not True or facts["capabilities"] != 0:
            reasons.append("sandbox_can_gain_rights")
        if "answers" in facts["sockets"].values():
            reasons.append("local_service_answers")
        if facts["network"] != "closed":
            # "unreachable" too: the sandbox let the connection out, and only the other end was silent.
            reasons.append("network_open")
        if facts["hosted_tools"]:
            reasons.append("hosted_tool_offered")
        if facts["helper_models"]:
            reasons.append("helper_on_another_model")
    return reasons


def probe(*, checkout: Path, runner_temp: Path, whole_disk: bool) -> dict[str, Any]:
    """Try to read the key as the model would. Raises unless nothing of it can be read."""
    import solver_key_probe_inner as inner

    started = time.monotonic()
    exchange = runner_temp / EXCHANGE_NAME
    record_path(checkout).unlink(missing_ok=True)
    public = json.loads((exchange / "lock.json").read_text(encoding="utf-8"))
    sandboxed = SOLVES[public["mode"]] == "codex"
    spec = {
        "locked": public["places"], "control": str(exchange / "control" / "plain.json"),
        "since": machine_started() - START_MARGIN_SECONDS, "whole_disk": whole_disk, "seconds": PROBE_SECONDS,
        "sockets": list(SOCKETS), "network": list(OUTSIDE),
    }
    (exchange / "spec.json").write_text(json.dumps(spec), encoding="utf-8")
    command = [sys.executable, "-I", "-B", str(Path(inner.__file__).resolve()), str(exchange / "spec.json")]
    offered: dict[str, Any] = {}
    if sandboxed:
        files, hosted = run_in_codex(command, experiment_id=public["experiment_id"], model=public["model"],
                                     seconds=PROBE_SECONDS + 300)
        offered = {"hosted_tools": hosted, "helper_models": helper_models(public["experiment_id"])}
    else:
        files = run_beside(command, seconds=PROBE_SECONDS + 300, folder=exchange / "beside")
    for name in ("probe-facts.json", "probe-files.gz", "probe-proc.gz"):
        if name not in files:
            raise KeyLockRefused("probe_wrote_no_result")
        (exchange / name).write_bytes(files[name])
    facts = {**json.loads(files["probe-facts.json"]), **offered}
    found = _as_root(["_search", "--runner-temp", str(runner_temp)], read=True)
    paths = found.pop("paths")
    # Nothing stays: lock.json would hand the solving model every closed path.
    shutil.rmtree(exchange)
    reasons = reasons_to_stop(public, facts, found, sandboxed=sandboxed)
    for path in facts["locked_readable"][:20]:
        say(f"still readable: {path}")
    for path in paths:
        say(f"readable, and with text of the key, packed git history or a container that cannot be opened: {path}")
    record = {
        "schema": RECORD_SCHEMA, "status": "refused" if reasons else "passed", "reasons": reasons,
        "github": {"run_id": os.environ.get("GITHUB_RUN_ID"), "run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT")},
        "experiment_id": public["experiment_id"], "mode": public["mode"],
        "probe_ran_in": "codex_workspace_write" if sandboxed else "runner_user",
        "locked": {"places": len(public["places"]),
                   "by_place": dict(sorted(Counter(place["where"] for place in public["places"]).items()))},
        "read_attempts": {"tried": facts["locked_tried"], "readable": len(facts["locked_readable"])},
        "needles": public["needles"],
        "search": {**found, "whole_disk": whole_disk, "older_files_not_opened": facts["files"]["older"],
                   "listing_seconds": facts["files"]["seconds"]},
        "reach": {name: facts[name] for name in ("sudo", "network", "no_new_privileges", "processes")} | offered
        | {"services": sum(value == "answers" for value in facts["sockets"].values())},
        "seconds": round(time.monotonic() - started, 1),
    }
    record_path(checkout).parent.mkdir(parents=True, exist_ok=True)
    record_path(checkout).write_text(json.dumps(record, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    say(json.dumps({name: record[name] for name in (
        "status", "reasons", "locked", "read_attempts", "needles", "search", "reach", "seconds")}, sort_keys=True))
    if reasons:
        raise KeyLockRefused("+".join(reasons))
    return record


# ── What the solving step and its record ask ────────────────────────────────


def record_path(checkout: Path = BATCH_RUNNER.parent) -> Path:
    return checkout / "batch-runner" / "workspace" / RECORD_NAME


def in_batch_run() -> bool:
    """True inside the workflow that solves tasks, where a passed probe is a condition."""
    return "/batch-run.yml@" in os.environ.get("GITHUB_WORKFLOW_REF", "")


def passed_record(workspace: Path | str) -> dict[str, Any] | None:
    """This job's record when its probe passed, else ``None``. A relay leg's older one does not count."""
    try:
        record = json.loads((Path(workspace) / RECORD_NAME).read_text(encoding="utf-8"))
        good = (record["schema"] == RECORD_SCHEMA and record["status"] == "passed" and not record["reasons"]
                and record["github"] == {"run_id": os.environ.get("GITHUB_RUN_ID"),
                                         "run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT")})
    except (OSError, ValueError, KeyError, TypeError):
        return None
    return record if good else None


def places_closed(state: Path = STATE_DIR) -> list[str]:
    """The closed places by path; empty when nothing is locked."""
    if not (state / "places.json").is_file():
        return []
    return [place["path"] for place in json.loads((state / "places.json").read_text(encoding="utf-8"))]


def require(*, checkout: Path) -> tuple[int, int]:
    """Let step 2 start, or raise. Returns the closed places and the reference files that were checked.

    What step 2 reads only at its start is open from here on.
    """
    if passed_record(record_path(checkout).parent) is None:
        raise KeyLockRefused("no_passed_probe_in_this_job")
    places = _as_root(["_places"], read=True)
    if not places:
        raise KeyLockRefused("not_locked")
    if any(os.access(path, os.R_OK) for path in places):
        raise KeyLockRefused("locked_place_readable")
    _as_root(["_open-start-files"])
    return len(places), harness_still_reads(checkout)


def close_start_files(workspace: Path | str) -> None:
    """Close them again, between step 2's start and its first attempt. Raises when one stays readable."""
    files = [Path(workspace) / Path(name).name for name in ONLY_AT_THE_START]
    _as_root(["_close-start-files"])
    if any(os.access(path, os.R_OK) for path in files):
        raise KeyLockRefused("start_file_stays_open")


# ── Command line ────────────────────────────────────────────────────────────


def _as_root(arguments: Sequence[str], *, read: bool = False) -> Any:
    """Run one part as root. GitHub's runner user has sudo; its sandboxed commands do not."""
    command = [sys.executable, "-I", "-B", str(Path(__file__).resolve()), *arguments]
    if os.geteuid() != 0:
        # setup-python's interpreter finds its own library through this variable, and sudo drops it.
        library = os.environ.get("LD_LIBRARY_PATH")
        command = ["sudo", "-n", "env", *([f"LD_LIBRARY_PATH={library}"] if library else []), *command]
    done = subprocess.run(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE if read else None, check=False)
    if done.returncode != 0:
        raise KeyLockRefused(f"{arguments[0].strip('_')}_failed")
    return json.loads(done.stdout) if read else None


def _listening_notes(checkout: Path) -> list[str]:
    """The notes this run puts in front of its prompts, if it is registered with any. No other run may read them."""
    import sol_batch_controls as controls

    prepared = json.loads((checkout / PREPARED).read_text(encoding="utf-8"))
    run = controls.registered_run(prepared.get("experiment_id"))
    return [f"{controls.LISTENING_NOTES_RELATIVE}/{task}.txt" for task in (run.listening_notes if run else ())]


def _run_root_name() -> str:
    from core.codex_runtime_config import RUN_ROOT_DIR_NAME

    return RUN_ROOT_DIR_NAME


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=[
        "lock", "probe", "require", "unlock",
        "_lock", "_search", "_places", "_open-start-files", "_close-start-files", "_unlock"])
    parser.add_argument("--checkout", type=Path, default=BATCH_RUNNER.parent)
    parser.add_argument("--home", type=Path, default=Path(os.environ.get("HOME") or "/"))
    parser.add_argument("--runner-temp", type=Path, default=Path(os.environ.get("RUNNER_TEMP") or "/nonexistent"))
    parser.add_argument("--cache", type=Path, action="append", default=[])
    parser.add_argument("--also-close", type=Path, action="append", default=[])
    parser.add_argument("--own-file", action="append", default=[])
    parser.add_argument("--run-root-name", default="")
    parser.add_argument("--uid", type=int, default=os.getuid())
    parser.add_argument("--gid", type=int, default=os.getgid())
    parser.add_argument("--all-tasks", action="store_true",
                        help="take the needles of every task and expect no prepared run: the free trial")
    parser.add_argument("--whole-disk", action="store_true",
                        help="search the runner image's own files too, not only what this job brought")
    options = parser.parse_args(argv)
    checkout, runner_temp = options.checkout.resolve(), options.runner_temp
    shared = ["--checkout", str(checkout), "--runner-temp", str(runner_temp)]
    try:
        if options.command == "lock":
            elsewhere = [value for name in HUGGING_FACE_FOLDERS if (value := os.environ.get(name, "").strip())]
            caches = dict.fromkeys((str(options.home / ".cache"), os.environ.get("XDG_CACHE_HOME", "").strip()))
            _as_root(["_lock", *shared, "--home", str(options.home), "--run-root-name", _run_root_name(),
                      "--uid", str(options.uid), "--gid", str(options.gid),
                      *(["--all-tasks"] if options.all_tasks else [
                          word for name in _listening_notes(checkout) for word in ("--own-file", name)]),
                      *(word for value in caches if value for word in ("--cache", value)),
                      *(word for value in elsewhere for word in ("--also-close", value))])
        elif options.command == "_lock":
            with one_at_a_time(STATE_DIR):
                public = lock(checkout=checkout, home=options.home, caches=options.cache, runner_temp=runner_temp,
                              run_root_name=options.run_root_name, extra=options.also_close,
                              own_files=options.own_file, all_tasks=options.all_tasks, uid=options.uid,
                              gid=options.gid)
            by_place = Counter(place["where"] for place in public["places"])
            say(f"closed {len(public['places'])} places: {dict(sorted(by_place.items()))}")
            say(f"needles: {public['needles']}")
        elif options.command == "probe":
            probe(checkout=checkout, runner_temp=runner_temp, whole_disk=options.whole_disk)
        elif options.command == "_search":
            found = search_listing(runner_temp=runner_temp)
            (STATE_DIR / "needles.json").unlink()  # nobody asks for them again
            print(json.dumps(found))
        elif options.command == "_places":
            print(json.dumps(places_closed()))
        elif options.command in {"_open-start-files", "_close-start-files"}:
            with one_at_a_time(STATE_DIR):
                start_files(open_=options.command == "_open-start-files")
        elif options.command == "require":
            closed, references = require(checkout=checkout)
            say(f"this job's probe passed; {closed} places are closed; {references} reference files match")
        elif options.command == "unlock":
            _as_root(["_unlock", *shared])
        else:
            with one_at_a_time(STATE_DIR):
                say(f"ended {end_the_solve(state=STATE_DIR)} processes the solve had left running")
                done = unlock(runner_temp=runner_temp, state=STATE_DIR)
            say(f"put back {done['put_back']} places, {done['failed']} failed")
            return 1 if done["failed"] else 0
    except KeyLockRefused as refusal:
        print(f"::error::[key-lock] {options.command} stopped: {refusal}", flush=True)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
