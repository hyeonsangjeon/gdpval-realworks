"""Workspace-only deliverable export for the live fixed-five task, with Foundry's rules.

Implements the outputs protocol of ghcp_ahp_live_client.LiveTaskClient:
``profile``, ``synthetic``, ``phase``, ``error``, ``collect_and_seal(transport,
sanitize)``, ``refuse(error)``, ``after_termination(host_terminated)`` and
``summary()``.

What is collected: Foundry's own ``CodexWorkspace.is_deliverable`` decides
every name (called, not copied), and the NTFS-safe rename uses its
``_NTFS_FORBIDDEN`` and ``_unused_deliverable_name`` (core/codex_runner.py).
The walk, the skip list and the limits are this module's own, mirroring
``collect_deliverables``:
- every regular file under the task workspace, subdirectories included;
- except names with a part that starts with a dot, ``__pycache__`` or
  ``node_modules`` parts, ``.pyc`` files, and the staged inputs, which are
  excluded by name even when the agent changed them;
- symbolic links are skipped, as Foundry skips them;
- names get Foundry's NTFS-safe, collision-free rewrite.

What differs from ghcp_ahp_output_collection.py, which refuses the whole task:
- a symlink, socket, FIFO, device, hardlinked or oversize file is skipped and
  listed, never fatal;
- TMPDIR is not exported; only its file count and bytes are recorded;
- the seal window is 30 s; files not reached in time are listed as skipped;
- a failed delete after the host stopped is a warning.

Writers must be held first: ``transport.hold_outputs`` must return exactly
{binding, writers_stopped: True, cleanup_held: True, synthetic}.
"""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import time
import uuid

from ghcp_ahp_probe import Refused

SCHEMA = "ghcp-ahp-live-outputs-v1"
PROFILE = "default_policy_unpatched"
SEAL_SECONDS = 30.0
HOLD_TIMEOUT_SECONDS = 5.0
MAX_FILE_BYTES = 64 * 1024 * 1024
MAX_TOTAL_BYTES = 256 * 1024 * 1024
MAX_FILES = 2048
MAX_ENTRIES = 20000
MAX_DEPTH = 64
CHUNK = 1024 * 1024
FILES_DIRECTORY = "deliverable_files"
MANIFEST = "deliverables.json"


def foundry_rules():
    """The Foundry collection helpers, from core/codex_runner.py (98-101, 436-451, 474-511)."""
    from core.codex_runner import _NTFS_FORBIDDEN, _unused_deliverable_name
    return _NTFS_FORBIDDEN, _unused_deliverable_name


def is_deliverable(relative, staged_names):
    """CodexWorkspace.is_deliverable itself, bound to the staged names (role paths and basenames)."""
    from types import SimpleNamespace
    from core.codex_runner import CodexWorkspace
    return CodexWorkspace.is_deliverable(SimpleNamespace(staged_reference_names=tuple(sorted(staged_names))),
                                         Path(relative))


def _digest(raw):
    return hashlib.sha256(raw).hexdigest()


def _private_directory(path):
    path = Path(path)
    if (not path.is_absolute() or ".." in path.parts or any(part.is_symlink() for part in (path, *path.parents))
            or not path.is_dir()):
        raise Refused("output_path_refused")
    return path


class LiveOutputs:
    """One task workspace; one copy of its deliverables into a private spool."""

    profile = PROFILE

    def __init__(self, state, spool, staged, *, synthetic=False, clock=time.monotonic, seal_seconds=SEAL_SECONDS):
        if type(synthetic) is not bool or type(seal_seconds) not in (int, float) or not 0 < seal_seconds <= SEAL_SECONDS:
            raise Refused("output_profile_refused")
        self.state = _private_directory(state)
        self.workspace = _private_directory(self.state / "workspace")
        self.tmpdir = self.state / "tmp"
        self.spool = Path(spool)
        if (not self.spool.is_absolute() or os.path.lexists(self.spool) or self.spool.is_relative_to(self.state)
                or self.state.is_relative_to(self.spool)):
            raise Refused("output_binding_refused")
        _private_directory(self.spool.parent)
        if (type(staged) is not dict or not all(type(name) is str and name and type(value) is str
                                                 and re.fullmatch(r"[0-9a-f]{64}", value) for name, value in staged.items())):
            raise Refused("output_binding_refused")
        self.staged = dict(staged)
        self.staged_names = set(staged) | {PurePosixPath(name).name for name in staged}
        self.synthetic, self.clock, self.seal_seconds = synthetic, clock, seal_seconds
        self.binding = _digest(json.dumps({"profile": PROFILE, "workspace": str(self.workspace),
                                           "nonce": uuid.uuid4().hex}).encode())
        self.phase, self.error = "bound", None
        self.files, self.skipped, self.warnings = [], [], []
        self.inputs = {"unchanged": [], "modified": [], "missing": []}
        self.tmpdir_counts = {"files": 0, "bytes": 0, "other_entries": 0, "complete": True}
        self.manifest_sha256 = None
        self.deleted = []
        self.started = None

    # --- protocol -----------------------------------------------------------
    def refuse(self, error):
        code = str(error) if isinstance(error, Refused) else "output_collection_failed"
        self.error = self.error or (code if re.fullmatch(r"output_[a-z_]+", code) else "output_collection_failed")
        self.phase = "refused"

    def collect_and_seal(self, transport, sanitize):
        if self.phase != "bound":
            raise Refused("output_phase_refused")
        hold = getattr(transport, "hold_outputs", None)
        if not callable(hold):
            raise Refused("output_hold_unavailable")
        expected = {"binding": self.binding, "writers_stopped": True, "cleanup_held": True, "synthetic": self.synthetic}
        returned = hold(binding=self.binding, timeout=HOLD_TIMEOUT_SECONDS)
        if type(returned) is not dict or returned != expected:
            raise Refused("output_hold_refused")
        self.started = self.clock()
        self.spool.mkdir(mode=0o700)
        (self.spool / FILES_DIRECTORY).mkdir(mode=0o700)
        self._collect(sanitize)
        self._count_tmpdir()
        self._write_manifest()
        self.phase = "sealed"

    def after_termination(self, terminated):
        if self.phase != "sealed" or self.error:
            self.error = self.error or "output_not_sealed"
            return False
        if terminated is not True:
            self.error = "output_runtime_not_stopped"
            self.phase = "refused"
            return False
        for name, path in (("workspace", self.workspace), ("tmpdir", self.tmpdir)):
            try:
                if os.path.lexists(path):
                    shutil.rmtree(path)
                self.deleted.append(name)
            except OSError:
                self.warnings.append("output_delete_failed:" + name)
        self.phase = "complete"
        return True

    def summary(self):
        return {"schema": SCHEMA, "profile": PROFILE, "phase": self.phase, "error": self.error,
                "synthetic": self.synthetic, "manifest_sha256": self.manifest_sha256,
                "files": len(self.files), "bytes": sum(row["bytes"] for row in self.files),
                "skipped": len(self.skipped), "warnings": list(self.warnings), "inputs": self.inputs,
                "tmpdir": dict(self.tmpdir_counts), "deleted": list(self.deleted)}

    # --- collection ---------------------------------------------------------
    def _expired(self):
        return self.clock() - self.started >= self.seal_seconds

    def _skip(self, relative, reason, size=None):
        self.skipped.append({"path": relative, "reason": reason, **({"bytes": size} if size is not None else {})})

    def _entries(self):
        """Every name under the workspace, without following any link; bounded."""
        result, stack, seen = [], [("", 0)], 0
        while stack:
            prefix, depth = stack.pop()
            directory = self.workspace / prefix if prefix else self.workspace
            try:
                names = sorted(os.listdir(directory))
            except OSError:
                self._skip(prefix or ".", "unreadable_directory")
                continue
            for name in names:
                seen += 1
                relative = f"{prefix}/{name}" if prefix else name
                if seen > MAX_ENTRIES:
                    self._skip(relative, "entry_limit")
                    return result
                try:
                    info = os.lstat(directory / name)
                except OSError:
                    self._skip(relative, "unreadable")
                    continue
                if stat.S_ISDIR(info.st_mode):
                    if depth + 1 > MAX_DEPTH:
                        self._skip(relative, "depth_limit")
                    else:
                        stack.append((relative, depth + 1))
                else:
                    result.append((relative, info))
        return sorted(result, key=lambda row: row[0])

    def _collect(self, sanitize):
        forbidden, unused = foundry_rules()
        taken, total = set(), 0
        for relative, info in self._entries():
            if relative in self.staged:
                self._check_input(relative, info)
                continue
            if not is_deliverable(relative, self.staged_names):
                continue  # Foundry's rule: not a deliverable, not listed either.
            if stat.S_ISLNK(info.st_mode):
                self._skip(relative, "symlink")
                continue
            if not stat.S_ISREG(info.st_mode):
                self._skip(relative, "special_file")
                continue
            if info.st_nlink != 1:
                self._skip(relative, "hardlink", info.st_size)
                continue
            if info.st_size > MAX_FILE_BYTES:
                self._skip(relative, "file_too_large", info.st_size)
                continue
            if len(self.files) >= MAX_FILES or total + info.st_size > MAX_TOTAL_BYTES:
                self._skip(relative, "total_limit", info.st_size)
                continue
            if self._expired():
                self._skip(relative, "seal_window_exceeded", info.st_size)
                continue
            if sanitize(relative) != relative:
                self._skip(relative, "name_redaction")
                continue
            name = unused(forbidden.sub("_", relative), taken)
            if name in taken:
                self._skip(relative, "name_collision", info.st_size)
                continue
            row = self._copy(relative, info, name)
            if row is not None:
                taken.add(name)
                total += row["bytes"]
                self.files.append(row)
        for relative in sorted(set(self.staged) - set(self.inputs["unchanged"]) - set(self.inputs["modified"])):
            self.inputs["missing"].append(relative)

    def _check_input(self, relative, info):
        raw = None
        if stat.S_ISREG(info.st_mode) and info.st_size <= MAX_FILE_BYTES:
            try:
                with os.fdopen(os.open(self.workspace / relative, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as stream:
                    raw = stream.read(MAX_FILE_BYTES + 1)
            except OSError:
                raw = None
        changed = raw is None or _digest(raw) != self.staged[relative]
        # Excluded by name either way (Foundry); a change is only recorded.
        self.inputs["modified" if changed else "unchanged"].append(relative)

    def _copy(self, relative, info, name):
        source = self.workspace / relative
        target = self.spool / FILES_DIRECTORY / name
        try:
            descriptor = os.open(source, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        except OSError:
            self._skip(relative, "unreadable", info.st_size)
            return None
        digest, size = hashlib.sha256(), 0
        try:
            with os.fdopen(descriptor, "rb") as stream:
                before = os.fstat(stream.fileno())
                if not stat.S_ISREG(before.st_mode) or (before.st_dev, before.st_ino) != (info.st_dev, info.st_ino):
                    self._skip(relative, "changed_during_copy")
                    return None
                target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                with os.fdopen(os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as out:
                    while block := stream.read(CHUNK):
                        size += len(block)
                        if size > MAX_FILE_BYTES:
                            break
                        digest.update(block)
                        out.write(block)
                    out.flush()
                    os.fsync(out.fileno())
                after = os.fstat(stream.fileno())
        except OSError:
            self._skip(relative, "copy_failed", info.st_size)
            self._discard(target)
            return None
        identity = lambda value: (value.st_size, value.st_mtime_ns, value.st_ctime_ns)
        if size != before.st_size or identity(before) != identity(after):
            self._skip(relative, "changed_during_copy", info.st_size)
            self._discard(target)
            return None
        return {"path": name, "source_path": relative, "sha256": digest.hexdigest(), "bytes": size,
                "renamed": name != relative}

    @staticmethod
    def _discard(target):
        try:
            os.unlink(target)
        except OSError:
            pass

    def _count_tmpdir(self):
        """TMPDIR is never exported; record how much was left there."""
        counts = self.tmpdir_counts
        if not os.path.lexists(self.tmpdir):
            return
        for directory, dirs, names in os.walk(self.tmpdir, followlinks=False):
            for name in names:
                try:
                    info = os.lstat(os.path.join(directory, name))
                except OSError:
                    counts["other_entries"] += 1
                    continue
                if stat.S_ISREG(info.st_mode):
                    counts["files"] += 1
                    counts["bytes"] += info.st_size
                else:
                    counts["other_entries"] += 1
            if counts["files"] + counts["other_entries"] > MAX_ENTRIES:
                counts["complete"] = False
                return

    def _write_manifest(self):
        value = {"schema": SCHEMA, "profile": PROFILE, "binding": self.binding, "synthetic": self.synthetic,
                 "rules": ("core/codex_runner.py CodexWorkspace.is_deliverable (called) with _NTFS_FORBIDDEN and "
                           "_unused_deliverable_name; staged inputs excluded by name"),
                 "seal_seconds": self.seal_seconds, "files": self.files, "skipped": self.skipped,
                 "inputs": self.inputs, "tmpdir": self.tmpdir_counts, "limits": {
                     "file_bytes": MAX_FILE_BYTES, "total_bytes": MAX_TOTAL_BYTES, "files": MAX_FILES}}
        try:
            raw = (json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False) + "\n").encode()
        except UnicodeEncodeError:  # An undecodable file name: keep it as a JSON escape.
            raw = (json.dumps(value, sort_keys=True, ensure_ascii=True, allow_nan=False) + "\n").encode()
        with os.fdopen(os.open(self.spool / MANIFEST, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600),
                       "wb") as stream:
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        self.manifest_sha256 = _digest(raw)

    def manifest(self):
        if self.phase not in {"sealed", "complete"}:
            raise Refused(self.error or "output_not_sealed")
        raw = (self.spool / MANIFEST).read_bytes()
        if _digest(raw) != self.manifest_sha256:
            raise Refused("output_manifest_changed")
        return json.loads(raw)
