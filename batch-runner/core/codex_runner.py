"""Hand one GDPVal task to the real Codex runtime and collect what it made.

This is the execution half of the Codex run place; ``core/codex_runtime_config``
holds the settings half. The runtime here is not a stand-in: the pinned
``openai-codex`` SDK starts the Codex binary as ``codex app-server`` and speaks
JSON-RPC to it, so a turn run through this module is the agent harness doing
its own planning, its own tool calls and its own file edits. We give it a
directory and a prompt; what it does in between is its own.

That is also why the shape of this module differs from the other run places.
``core/subprocess_runner.py`` asks a model for a program and then runs the
program itself, so it knows exactly how many requests happened and exactly what
executed. Here we know neither. What we can control is the boundary — fresh
sessions by default, one task's directories, a wall-clock limit, and a sweep for
anything still running afterwards — and that boundary is what this module is
mostly made of.

Refusal instead of substitution
-------------------------------

Every failure path returns a result saying what went wrong. None of them falls
back to another runner. A comparison of run places is only worth reading if the
Codex column contains Codex results or an explicit reason it has none; a
silently substituted subprocess run would make the column a duplicate of a
neighbouring one while still being labelled Codex.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import threading
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Optional, Sequence

from core.codex_cost import (
    CodexTokenTotals,
    read_thread_totals,
    settle_codex_turn,
    turn_usage_delta,
)
from core.codex_runtime_config import (
    CodexProviderConfigurationError,
    CodexProviderLike,
    CodexRuntimeUnavailable,
    FORBIDDEN_STATIC_AZURE_CREDENTIAL_ENV,
    NEUTRALISED_ENV_NAMES,
    PINNED_CODEX_CLI_VERSION,
    PINNED_CODEX_SDK_VERSION,
    build_isolated_environment,
    require_pinned_runtime,
    resolve_run_root_base,
)
from core.cost_metering import CostRecorder
from core import runner_environment
from core.codex_task_deadline import (
    ATTEMPT_SECONDS, ATTEMPTS_EXHAUSTED, EXHAUSTED, STATE_REFUSED,
    CodexTaskDeadline, CodexTaskDeadlineStore,
    TaskDeadlineExhausted, TaskDeadlineRefused,
    _digest as _deadline_identity_digest,
    _native_workspace_layout, _require_native_workspace_removed,
)
from core.cost_receipts import STAGE_GENERATION, RETRY_NONE, make_call_id
from core.execution_envelope_observed import (
    API_FAMILY_RESPONSES,
    RecordsItsFirstRequest,
)
from core.execution_errors import classify_execution_error
from core.execution_environment_readiness import (
    ENVIRONMENT_CODEX_COMMAND_LINE_TOOL_FOUNDRY,
)
from core.experiment_config import PilotInputCapture
from core.reference_integrity import ReferenceIntegrityError, VerifiedReferencePath, copy_verified_reference

#: Wall-clock limit for one task's turn. Longer than the subprocess mode's
#: limit because an agent's turn covers planning, several model requests and
#: however many commands it decides to run, where the subprocess mode's covers
#: only the execution of a program already written.
CODEX_TURN_TIMEOUT = int(os.getenv("CODEX_TURN_TIMEOUT", "900"))

#: How long to wait for a turn to stop after we ask it to. Codex is told to
#: interrupt first; only when that produces nothing is the process torn down.
CODEX_INTERRUPT_GRACE_SECONDS = float(os.getenv("CODEX_INTERRUPT_GRACE", "20"))

#: Files the runtime keeps for its own purposes, which are not deliverables
#: and whose names do not begin with a dot. The four that did -- ``.codex``,
#: ``.git``, ``.pytest_cache``, ``.venv`` -- are covered by the rule in
#: :meth:`CodexWorkspace.collect_deliverables` that skips anything hidden, and
#: naming them here as well would suggest the others are collectable.
_NOT_A_DELIVERABLE = (
    "__pycache__",
    "node_modules",
)

#: Characters NTFS will not take in a name, replaced so a deliverable produced
#: on Linux can still be downloaded on Windows. ``\`` is on that list for the
#: same reason the rest are, and was the one member missing: a file named
#: ``q1\q2.md`` is one legal name here and a name ``_save_files`` refuses.
_NTFS_FORBIDDEN = re.compile(r'[\\:"<>|*?\r\n]')


def _unused_deliverable_name(name: str, taken: set[str]) -> str:
    """``name``, or the first free variation of it.

    Replacing forbidden characters can map two distinct files onto one name --
    ``q1?.md`` and ``q1_.md`` both become ``q1_.md``. ``_save_files`` refuses a
    repeat, and refusing costs the task every other file with it. Neither of
    the two is litter, so neither is dropped; the second is numbered, the way
    anything else that receives a name it already has does it.

    Returns ``name`` unchanged if nothing is free, leaving the saver to refuse
    it. That is the honest outcome for a hundred colliding names: better a
    refusal that says which file than a silent hundred-and-first guess.
    """
    if name not in taken:
        return name
    parent, separator, base = name.rpartition("/")
    stem, dot, extension = base.rpartition(".")
    # `rpartition` puts everything in the third value when there is no dot, and
    # the split is done on the base so `v1.0/README` is not read as an
    # extension of `v1`.
    head, tail = (stem, dot + extension) if dot else (base, "")
    for ordinal in range(2, 100):
        candidate = f"{parent}{separator}{head} ({ordinal}){tail}"
        if candidate not in taken:
            return candidate
    return name

#: How long the auth-command preflight waits. Generous next to the runtime's
#: own 30s auth timeout, because a first sign-in can be slower than a cached
#: one and a preflight that times out early would report the wrong fault.
_AUTH_PREFLIGHT_TIMEOUT = 60

#: A GUID is a tenant or subscription identifier. Not a secret, but not ours to
#: scatter through logs either, so the preflight's reason drops them.
_GUID = re.compile(
    r"\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-"
    r"[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b"
)

#: Belt and braces. ``core.codex_azure_token`` promises never to put a token in
#: its diagnostics, and the preflight never reads one from stdout — but the
#: reason string is the one thing here that gets written down, so anything
#: shaped like a JSON Web Token is removed from it before it can be.
_JWT_SHAPED = re.compile(r"\beyJ[A-Za-z0-9_\-\.]{10,}")


def _auth_failure_reason(stderr: str) -> str:
    """One short line saying why the auth command produced no token."""
    lines = [line.strip() for line in (stderr or "").splitlines()]
    lines = [line for line in lines if line]
    if not lines:
        return "the auth command failed without saying why"
    # The command's own message is the one written for this situation; the
    # SDK's chained credential report above it is long and mostly about
    # credentials that were never going to work here.
    chosen = next(
        (line for line in reversed(lines) if line.startswith("codex-azure-token:")),
        lines[-1],
    )
    chosen = _JWT_SHAPED.sub("<redacted>", _GUID.sub("<guid>", chosen))
    return chosen[:300]


class CodexRunError(RuntimeError):
    """A Codex run could not start or could not be trusted to have run."""


class CodexAuthCommandFailed(CodexRunError):
    """The provider's auth command could not produce a token where Codex runs it.

    Its own category, because the alternative is what this project actually
    lived through. Codex reads the token from the command's stdout; when the
    command fails it prints nothing, Codex forwards an empty bearer, and the
    gateway answers ``401 Access denied due to invalid subscription key or
    wrong API endpoint``. Every noun in that sentence points somewhere the
    fault is not, and several paid runs went looking there. Raising here, with
    the command's own reason attached, keeps a local sign-in problem local.
    """


#: What the auth-command preflight reports. Deliberately holds no token and no
#: token-derived value — only whether stdout carried one, and why not.
@dataclass(frozen=True)
class AuthCommandProbe:
    """Whether the auth command can mint where Codex will run it."""

    ran: bool
    exit_code: int | None
    produced_a_token: bool
    reason: str | None
    azure_config_dir: str | None

    @property
    def ok(self) -> bool:
        return self.ran and self.exit_code == 0 and self.produced_a_token

    def as_record(self) -> dict[str, Any]:
        return {
            "ran": self.ran,
            "exit_code": self.exit_code,
            "produced_a_token": self.produced_a_token,
            "reason": self.reason,
            "azure_config_dir": self.azure_config_dir,
            "ok": self.ok,
        }


# ── Orphan sweep ────────────────────────────────────────────────────────────
#
# ``CodexClient.close`` signals the app-server it started and nothing else. The
# agent, though, spawns commands of its own, and those are grandchildren of
# this process. If the app-server goes away without reaping them they keep
# running — holding the task's directory open, and in a batch run accumulating
# across tasks.
#
# So the boundary is drawn here instead: take the set of this process's
# descendants before the runtime starts, take it again after the runtime is
# closed, and stop whatever is new. Working from a before-and-after difference
# rather than from "everything under us" keeps a batch runner's other children
# out of range.


def _descendant_pids(root_pid: int) -> set[int]:
    """Every live descendant of ``root_pid``, read from ``/proc``.

    Returns an empty set where ``/proc`` is not available, which makes the
    sweep a no-op rather than an error on platforms that do not have it. A
    sweep that cannot see is reported as having found nothing, and
    :class:`CodexWorkspace` records that difference rather than claiming a
    clean result it did not observe.
    """
    proc = Path("/proc")
    if not proc.is_dir():
        return set()
    children: dict[int, list[int]] = {}
    for entry in proc.iterdir():
        if not entry.name.isdigit():
            continue
        try:
            status = (entry / "status").read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        parent = None
        for line in status.splitlines():
            if line.startswith("PPid:"):
                try:
                    parent = int(line.split(":", 1)[1].strip())
                except ValueError:
                    parent = None
                break
        if parent is None:
            continue
        children.setdefault(parent, []).append(int(entry.name))

    found: set[int] = set()
    frontier = [root_pid]
    while frontier:
        current = frontier.pop()
        for child in children.get(current, ()):
            if child in found:
                continue
            found.add(child)
            frontier.append(child)
    return found


def sweep_orphans(before: set[int], root_pid: int | None = None) -> tuple[int, ...]:
    """Stop descendants that appeared since ``before``; return what was stopped.

    ``SIGTERM`` first, then ``SIGKILL`` for anything still alive, because a
    command holding a half-written file should get its chance to finish the
    write. Processes that disappear between the two are the normal case and are
    not an error.
    """
    import signal
    import time

    root = os.getpid() if root_pid is None else root_pid
    survivors = sorted(_descendant_pids(root) - before)
    if not survivors:
        return ()

    for pid in survivors:
        try:
            os.kill(pid, signal.SIGTERM)
        except (ProcessLookupError, PermissionError):
            continue
    deadline = time.monotonic() + 5.0
    while time.monotonic() < deadline:
        still = [pid for pid in survivors if pid in _descendant_pids(root)]
        if not still:
            return tuple(survivors)
        time.sleep(0.1)
    for pid in survivors:
        if pid not in _descendant_pids(root):
            continue
        try:
            os.kill(pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            continue
    return tuple(survivors)


# ── Per-task workspace ──────────────────────────────────────────────────────


@dataclass
class CodexWorkspace:
    """One task's directories: where it works, and where its runtime lives.

    Four separate roots, because they answer to different owners:

    ``workspace``  what Codex may write in, and where deliverables are looked
                   for afterwards.
    ``codex_home`` ``CODEX_HOME`` — the runtime's config, sign-in state and
                   session files. Inside the task, so a run cannot read or
                   write the operator's own.
    ``home``       ``HOME`` and the XDG roots, so a tool that writes "to the
                   home directory" writes here.
    ``root``       the private parent that holds all three and is removed with
                   the task.

    ``root`` is deliberately **not** under ``/tmp``. Codex will not create its
    ``codex-linux-sandbox`` helper when ``CODEX_HOME`` is inside the temporary
    directory, and an agent that cannot reach that helper cannot execute
    anything — see the long note in ``core/codex_runtime_config.py``. It is
    still one directory per task, made with the same 0o700 permissions and
    removed by :meth:`cleanup`; only the parent moved.
    """

    root: Path
    workspace: Path
    codex_home: Path
    home: Path
    staged_reference_names: tuple[str, ...] = ()

    @classmethod
    def create(cls, *, task_id: str) -> "CodexWorkspace":
        safe = re.sub(r"[^A-Za-z0-9._-]", "_", task_id)[:48] or "task"
        base = resolve_run_root_base()
        base.mkdir(mode=0o700, parents=True, exist_ok=True)
        root = Path(tempfile.mkdtemp(prefix=f"gdpval-codex-{safe}-", dir=base))
        workspace = root / "workspace"
        codex_home = root / "codex_home"
        home = root / "home"
        for directory in (workspace, codex_home, home):
            directory.mkdir(parents=True, exist_ok=False)
        return cls(
            root=root, workspace=workspace, codex_home=codex_home, home=home
        )

    def stage_references(self, reference_files: Sequence[str] | None) -> None:
        """Copy the task's reference files in, verified, read-only.

        Uses the repository's own ``copy_verified_reference``, so the copy is
        checked against the source's digest and left at mode 0o400 exactly as
        it is for every other run place. Two tasks never share a directory, so
        one task's references cannot appear in another's — the isolation is the
        directory, not a filter.
        """
        if not reference_files:
            return
        names: list[str] = []
        for source in reference_files:
            copied = copy_verified_reference(source, self.workspace)
            names.append(Path(str(copied)).name)
        self.staged_reference_names = tuple(names)

    def continuation_binding(self) -> dict[str, Any]:
        """Identify retained directories without reading their private contents."""
        from core.hf_publication import _assert_no_symlink_ancestors

        try:
            root = _assert_no_symlink_ancestors(self.root)
            if root.parent != resolve_run_root_base().absolute():
                raise ValueError("different run root")
            directories = {}
            for role, path in (("root", root), ("workspace", self.workspace),
                               ("codex_home", self.codex_home), ("home", self.home)):
                path = _assert_no_symlink_ancestors(path)
                if role != "root" and path != root / role:
                    raise ValueError("different workspace layout")
                metadata = path.lstat()
                if (not stat.S_ISDIR(metadata.st_mode)
                        or stat.S_IMODE(metadata.st_mode) & 0o022
                        or (role == "root" and stat.S_IMODE(metadata.st_mode) != 0o700)):
                    raise ValueError("unsafe retained directory")
                directories[role] = {"device": metadata.st_dev, "inode": metadata.st_ino}
            return {"root": str(root), "directories": directories,
                    "staged_reference_names": list(self.staged_reference_names)}
        except (OSError, ValueError):
            raise TaskDeadlineRefused("retained native workspace is missing, linked or unsafe") from None

    @classmethod
    def _bound_layout(cls, binding: dict) -> "CodexWorkspace":
        """Parse host metadata without treating missing directories as usable."""
        return cls(*_native_workspace_layout(binding))

    @classmethod
    def restore(cls, binding: dict) -> "CodexWorkspace":
        """Adopt exactly the bound directories; never recreate or restage them."""
        try:
            workspace = cls._bound_layout(binding)
            if workspace.continuation_binding() != binding:
                raise ValueError("replaced retained directory")
            return workspace
        except (KeyError, TypeError, OSError, ValueError):
            raise TaskDeadlineRefused("retained native workspace binding differs from current directories") from None

    @classmethod
    def require_removed(cls, binding: dict) -> "CodexWorkspace":
        """Only a retired bundle may be absent; it must not reappear or be linked."""
        return cls(*_require_native_workspace_removed(binding))

    @classmethod
    def remove_owned_bundle(cls, binding: dict) -> None:
        """Remove only the verified root; never chmod/follow an external link."""
        workspace = cls.restore(binding)
        if not shutil.rmtree.avoids_symlink_attacks:
            raise TaskDeadlineRefused("fresh cleanup requires descriptor-safe directory removal")
        try:
            shutil.rmtree(workspace.root)
        except OSError:
            raise TaskDeadlineRefused("owned bundle cleanup was interrupted; retain host accounting") from None
        cls.require_removed(binding)

    def is_deliverable(self, relative: Path) -> bool:
        """Return whether a relative name is output rather than input or litter.

        Args:
            relative: A path relative to the task workspace.

        Returns:
            Whether the collection policy includes this name.
        """
        return (
            not any(part in _NOT_A_DELIVERABLE for part in relative.parts)
            and not any(part.startswith(".") for part in relative.parts)
            and relative.as_posix() not in self.staged_reference_names
            and relative.name not in self.staged_reference_names
            and relative.suffix != ".pyc"
        )

    @staticmethod
    def is_canonical_deliverable_name(relative: Path) -> bool:
        """Return whether a relative output name needs no collection rewrite.

        Args:
            relative: A path relative to the task workspace.

        Returns:
            Whether the name is canonical and can be saved unchanged.
        """
        name = relative.as_posix()
        return (
            not relative.is_absolute()
            and bool(relative.parts)
            and ".." not in relative.parts
            and not any(ord(char) < 32 or ord(char) == 127 for char in name)
            and len(relative.parts) <= 16
            and len(name.encode("utf-8")) <= 240
            and _unused_deliverable_name(_NTFS_FORBIDDEN.sub("_", name), set()) == name
        )

    def collect_deliverables(self) -> list[dict[str, Any]]:
        """Everything in the workspace that is not an input or runtime litter.

        Walks subdirectories, because an agent given a directory frequently
        makes one. The staged references are excluded by name: they came from
        the task, and returning them as output would credit the run with
        producing its own inputs.

        Every name returned is one ``_save_files`` will accept. That is not a
        courtesy. The saver refuses a batch, not a file, so one unsaveable
        name discards the whole task -- and on run 34485072751 one did, to a
        task the model had already answered.
        """
        collected: list[dict[str, Any]] = []
        taken: set[str] = set()
        for path in sorted(self.workspace.rglob("*")):
            if path.is_dir():
                continue
            try:
                relative = path.relative_to(self.workspace)
            except ValueError:  # pragma: no cover - rglob stays inside
                continue
            if not self.is_deliverable(relative):
                continue
            if path.is_symlink():
                # A link can point outside the task. The bytes it names were
                # not produced here, so it is not collected as a deliverable.
                continue
            try:
                content = path.read_bytes()
            except OSError:
                continue
            filename = _unused_deliverable_name(
                _NTFS_FORBIDDEN.sub("_", relative.as_posix()), taken
            )
            taken.add(filename)
            collected.append({"filename": filename, "content": content})
        return collected

    def cleanup(self) -> None:
        """Remove the task's directories, including the read-only copies."""

        def _force(func, path, _exc):  # pragma: no cover - platform dependent
            try:
                os.chmod(path, 0o700)
            except OSError:
                return
            func(path)

        shutil.rmtree(self.root, onerror=_force)


# ── The runner ──────────────────────────────────────────────────────────────


def _turn_failure_category(
    failure: Any, *, http_status_code: int | None = None
) -> str:
    """Why a turn failed, when the failure says so.

    ``turn_failed`` is true of every failed turn and useful about none of
    them. On run ``34485072751`` three of the five tasks ended with

        stream disconnected before completion: Your requests to <deployment>
        ... have exceeded rate limit.

    and were recorded under the same word as a turn that failed for any other
    reason -- so the run could not say, from its own record, that it had been
    refused for rate rather than defeated by the task.

    The status code, when the SDK reports one, is asked first. It is the
    provider's own answer rather than our reading of an English sentence, and
    it does not depend on the wording surviving a version of the runtime or a
    change of region. Reading a bare ``429`` out of prose is the mistake
    :mod:`core.execution_errors` is careful not to make -- a traceback names
    lines -- but a status code *field* holding 429 means exactly one thing.

    :func:`classify_execution_error` already keeps that vocabulary for the
    rest. Its fallback, ``execution_error``, says less than ``turn_failed``
    does, so the fallback is not taken; only an answer more specific than
    "the turn failed" replaces it.
    """
    if http_status_code == 429:
        return "rate_limited"
    category = classify_execution_error(str(failure))
    if not category or category == "execution_error":
        return "turn_failed"
    return category


#: What the provider says when it refused for the tokens a turn reserved, and
#: what it says when it refused for how often turns arrived. Azure returns the
#: same ``429`` for both and separates them in one word of prose -- yet they
#: have opposite fixes. A token refusal is answered by asking for less in a
#: turn; a call refusal by asking less often. Acting on the wrong one costs a
#: run and changes nothing.
#:
#: Kept apart from :data:`core.execution_errors._RATE_LIMIT_MARKERS`, which
#: matches the bare substring ``rate limit`` and so folds both into
#: ``rate_limited``. That fold is right about *what to do* -- both are retried
#: the same way -- and says nothing about *what to change*.
#:
#: Not yet confirmed against this project's own logs: ``exp034``'s eight
#: failures were recorded through :func:`core.public_error.public_task_error`,
#: which is documented to return a message-free error identity, so the
#: sentences that would settle these strings did not survive to the artifact.
#: That is why an unmatched refusal is reported as ``unattributed`` rather than
#: as nothing -- see :func:`_rate_limit_kind`.
_TOKEN_RATE_MARKERS = (
    "token rate limit",
    "tokens per min",
    "tokens per minute",
)
_REQUEST_RATE_MARKERS = (
    "call rate limit",
    "requests per min",
    "requests per minute",
)

#: The only words :func:`_rate_limit_kind` may publish. A closed set, because
#: the sentence these are read out of names the deployment, and the whole point
#: of ``public_task_error`` is that such a sentence does not reach an artifact.
#: One word from a fixed vocabulary carries the distinction without carrying
#: the endpoint.
RATE_LIMIT_KINDS = ("token", "request", "unattributed")


def _rate_limit_kind(
    failure: Any, *, http_status_code: int | None = None
) -> str | None:
    """Which of the provider's two rate refusals this was, in one word.

    ``None`` means this failure was not a rate refusal at all. It is not a
    quieter way of saying "a rate refusal we could not read" -- that is
    ``unattributed``, and the difference is the whole value of the field. A run
    that reports ``unattributed`` eight times has been refused eight times in
    wording these markers do not cover, which is a finding about the markers.
    A run that reports ``None`` eight times was not refused for rate.

    Whether it was a rate refusal is not decided again here:
    :func:`_turn_failure_category` already answers that, and a second rule for
    the same question is a second rule to disagree with the first.

    Matching both kinds is reported as ``unattributed``. Two contradictory
    names are no more attributable than none, and picking the first would make
    the answer depend on the order of a tuple.
    """
    if _turn_failure_category(failure, http_status_code=http_status_code) != (
        "rate_limited"
    ):
        return None
    text = str(failure).lower()
    token = any(marker in text for marker in _TOKEN_RATE_MARKERS)
    request = any(marker in text for marker in _REQUEST_RATE_MARKERS)
    if token and not request:
        return "token"
    if request and not token:
        return "request"
    return "unattributed"


#: Notification methods the turn stream is read for. Matched as strings
#: because this module does not import the SDK -- see :func:`read_breakdown`.
_NOTIFY_TOKEN_USAGE = "thread/tokenUsage/updated"
_NOTIFY_ITEM_COMPLETED = "item/completed"
_NOTIFY_TURN_COMPLETED = "turn/completed"

#: Fields of a ``CodexErrorInfo`` variant that carry an HTTP status. Named
#: rather than derived, because this module does not import the SDK at module
#: scope; ``test_every_status_carrying_variant_is_named`` asks the SDK whether
#: this list is still complete, so a variant added by a version bump is a
#: failing test rather than a status silently going unread.
_ERROR_INFO_WITH_STATUS = (
    "http_connection_failed",
    "response_stream_disconnected",
    "response_stream_connection_failed",
    "response_too_many_failed_attempts",
)


def _http_status_from_turn_error(error: Any) -> int | None:
    """The status code a ``TurnError`` reports, if it reports one.

    ``TurnError.codex_error_info`` is a tagged union whose relevant variants
    each hold a single object with an ``http_status_code``. Reached by
    attribute, so a variant we have not seen simply yields ``None`` instead of
    raising.
    """
    info = getattr(error, "codex_error_info", None)
    if info is None:
        return None
    root = getattr(info, "root", info)
    for name in _ERROR_INFO_WITH_STATUS:
        detail = getattr(root, name, None)
        if detail is None:
            continue
        code = getattr(detail, "http_status_code", None)
        if isinstance(code, int):
            return code
    return None


@dataclass
class TurnObservation:
    """What the turn's own event stream said, whether or not it completed.

    ``TurnHandle.run`` collects the running token usage, the thread items and
    the completed turn, and *then* raises if the turn failed -- so everything
    it had collected leaves with the exception. That is why seven of the nine
    ledger rows on run ``34500590783`` carry no token count: those turns were
    refused part-way through, after the stream had been reporting a running
    total for a minute, and the total went out with the error.

    Reading the same stream on the way past keeps it. A refused turn can then
    settle for what it is measured to have spent instead of staying an open
    reservation that says only "a cost may exist here".
    """

    result: Any = None
    timed_out: bool = False
    failure: str | None = None
    usage: Any = None
    items_seen: int = 0
    turn: Any = None

    @property
    def http_status_code(self) -> int | None:
        return _http_status_from_turn_error(getattr(self.turn, "error", None))


def _recording_stream(events: Any, observed: TurnObservation) -> Any:
    """Yield ``events`` unchanged, remembering the three that matter."""
    for event in events:
        method = getattr(event, "method", "") or ""
        payload = getattr(event, "payload", None)
        if method == _NOTIFY_TOKEN_USAGE:
            usage = getattr(payload, "token_usage", None)
            if usage is not None:
                observed.usage = usage
        elif method == _NOTIFY_ITEM_COMPLETED:
            observed.items_seen += 1
        elif method == _NOTIFY_TURN_COMPLETED:
            observed.turn = getattr(payload, "turn", None)
        yield event


def _load_turn_collector() -> Any:
    """The SDK's own stream-to-result collector, or ``None``.

    Borrowed rather than reimplemented: it decides which agent message is the
    final answer, and that answer is the deliverable text step 4 fills into
    the parquet. A local copy of that rule is a way to lose a deliverable to a
    detail of message phases. The runtime is pinned to an exact version, so a
    symbol moving is a pin failure rather than a silent one; ``None`` here
    falls back to ``TurnHandle.run`` and to observing nothing, which is what
    this runner did before.
    """
    try:  # pragma: no cover - exercised only where the SDK is installed
        from openai_codex._run import _collect_turn_result
    except Exception:  # noqa: BLE001
        return None
    return _collect_turn_result


@dataclass
class CodexRunOutcome:
    """What one turn produced, before it is flattened to the runner's dict."""

    success: bool
    text: str
    files: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None
    error_category: str | None = None
    usage_delta: CodexTokenTotals = field(default_factory=CodexTokenTotals)
    items_seen: int = 0
    http_status_code: int | None = None
    #: One of :data:`RATE_LIMIT_KINDS`, or ``None`` when this was not a rate
    #: refusal. Read here, where the provider's sentence still exists.
    rate_limit_kind: str | None = None
    thread_id: str | None = None
    turn_id: str | None = None
    swept_pids: tuple[int, ...] = ()


class CodexAgentRunner(RecordsItsFirstRequest):
    """Run a GDPVal task; opted-in B/C cells can retain their native session."""

    #: Codex opens its own requests inside a turn and does not report how many.
    #: ``True`` describes the boundary we do control — a new session, and one
    #: turn, per task — and the count inside it is exactly what the cost
    #: adapter marks ``call_reachability_unknown``.
    SENDS_A_FRESH_REQUEST_PER_TURN = True

    #: What we put in front of the agent about its reference files: the
    #: directory listing and the names. Not previews — the agent reads the
    #: files itself with its own tools, which is the reason to use it at all.
    #: Claiming a preview section we do not build would misreport the
    #: comparison's one-first-request check.
    REFERENCE_FILE_PROMPT_SECTIONS = ("file_structure", "available_files")

    FIRST_REQUEST_EXTRA_SECTIONS: tuple[str, ...] = ()

    OBSERVED_RUN_PLACE = ENVIRONMENT_CODEX_COMMAND_LINE_TOOL_FOUNDRY

    #: Codex speaks the Responses contract to its provider — that is what
    #: ``wire_api = "responses"`` in the provider table selects, and the only
    #: family ``core.codex_runtime_config.SUPPORTED_WIRE_API`` allows. Recorded
    #: rather than left at the inherited chat-completions default, because the
    #: comparison tells the two families apart and a wrong label here would
    #: hide a run place having changed products.
    OBSERVED_API_FAMILY = API_FAMILY_RESPONSES

    def __init__(
        self,
        provider: CodexProviderLike,
        *,
        timeout: int | None = None,
        cost_ledger: Any | None = None,
        run_id: str | None = None,
        condition_name: str | None = None,
        codex_bin: str | None = None,
        verify_runtime: bool = True,
        preflight_auth: bool = True,
        pilot_wire_receipts: Any | None = None,
        task_deadline_store: CodexTaskDeadlineStore | None = None,
        observation_control=None,
    ) -> None:
        """
        Args:
            provider: which deployment to call and how to describe it. Either
                a :class:`~core.codex_runtime_config.CodexProviderSettings`
                naming a real Foundry deployment, or a
                :class:`~core.codex_runtime_config.LoopbackCodexProvider`,
                which can only name a server on this machine and is how the
                end-to-end check runs the real runtime without paying for it.
            timeout: wall-clock seconds for one turn.
            cost_ledger: a ``CostReceiptLedger``. Optional, because a
                structure check has no ledger; when absent no cost is recorded
                and nothing is invented to stand in for it.
            codex_bin: path to the Codex binary. Left ``None``, the SDK finds
                the one the pinned distribution installed, which is what any
                real run uses.
            verify_runtime: check the pinned versions on construction.
            preflight_auth: run the provider's auth command once, in the
                isolated environment, before starting a runtime, and refuse to
                start when it produces no token. Off only for the connection
                diagnostic, which sometimes needs the failing request itself.
            pilot_wire_receipts: owned observation session for the registered
                pilot. Absent/null leaves other runs unchanged; this records
                app-server traffic, not Foundry HTTP or served identity.
            task_deadline_store: opt-in, host-owned cumulative cell clocks.
                Omitted leaves the legacy per-turn timeout and cleanup intact.
        """
        if run_id == PilotInputCapture.RUN_ID or pilot_wire_receipts is not None:
            from gpt56_pilot_wire_receipt import (
                PilotWireReceiptRefused,
                PilotWireReceiptSession,
            )

            if (run_id != PilotInputCapture.RUN_ID
                    or type(pilot_wire_receipts) is not PilotWireReceiptSession):
                raise PilotWireReceiptRefused() from None
            from gpt56_pilot_native_result_host import native_result_host_for

            native_result_host_for(pilot_wire_receipts)
        if not isinstance(provider, CodexProviderLike):
            raise CodexProviderConfigurationError(
                "the Codex run place needs a provider description; refusing "
                "to guess an endpoint or a deployment"
            )
        self.provider = provider
        self.timeout = int(timeout) if timeout else CODEX_TURN_TIMEOUT
        if task_deadline_store is not None and (
            type(task_deadline_store) is not CodexTaskDeadlineStore
            or type(timeout) is not int or timeout != ATTEMPT_SECONDS
            or pilot_wire_receipts is not None
            or run_id != task_deadline_store.identity["run_id"]
            or condition_name != task_deadline_store.identity["condition_key"]
        ):
            raise TaskDeadlineRefused("Codex runner differs from its deadline identity/controls")
        self.task_deadline_store = task_deadline_store
        if observation_control is not None:
            from core.time_budget_observation_deadline import (
                ObservationDeadlineRefused, TimeBudgetObservation,
            )

            if (type(observation_control) is not TimeBudgetObservation
                    or task_deadline_store is not None or pilot_wire_receipts is not None
                    or run_id != observation_control.identity.run_id
                    or condition_name != "codex"):
                raise ObservationDeadlineRefused("time_budget_observation_identity_refused")
            observation_control.require_unclaimed()
        self.observation_control = observation_control
        self.last_observation_deadline = None
        self.cost_ledger = cost_ledger
        self.run_id = run_id
        self.condition_name = condition_name
        self.pilot_wire_receipts = pilot_wire_receipts
        self.codex_bin = codex_bin
        self.preflight_auth = bool(preflight_auth)
        self._auth_probe: AuthCommandProbe | None = None
        self.shared_first_request = False
        self.last_run_diagnostics: dict[str, Any] | None = None
        self._turns_per_task: dict[str, int] = {}

        if verify_runtime:
            # Raised, not swallowed. A missing runtime must stop the run place,
            # not quietly downgrade it to something else that does work.
            require_pinned_runtime()

    # -- SDK access ---------------------------------------------------------

    def _build_environment(self, workspace: CodexWorkspace) -> dict[str, str]:
        """The isolated environment, plus whatever the provider needs in it.

        The provider's additions are checked against the names the isolation
        blanks and the names the repository forbids outright, so this cannot
        become a route back in for a static Azure credential — which is the
        one thing the auth-command design exists to prevent.
        """
        environment = build_isolated_environment(
            codex_home=workspace.codex_home, task_home=workspace.home
        )
        extra = dict(self.provider.extra_environment())
        if extra:
            blanked = set(NEUTRALISED_ENV_NAMES) | set(
                FORBIDDEN_STATIC_AZURE_CREDENTIAL_ENV
            )
            offending = sorted(set(extra) & blanked)
            if offending:
                raise CodexProviderConfigurationError(
                    "a provider asked to set "
                    + ", ".join(offending)
                    + " in the Codex environment; those names are blanked or "
                    "forbidden here"
                )
            environment.update(extra)
        return environment

    def preflight_auth_command(
        self, workspace: CodexWorkspace
    ) -> AuthCommandProbe:
        """Run the provider's auth command where Codex will run it.

        Same argv, same isolated environment, same working directory. The point
        is not to obtain a token — the token is read, checked for emptiness and
        dropped without being stored, logged or returned — but to find out
        whether one *can* be obtained from inside the isolation, before a turn
        turns that question into a gateway error about something else.

        Providers that authenticate by environment variable have no command to
        run; for those this reports ``ran=False`` and nothing is claimed.
        """
        build = getattr(self.provider, "auth_command", None)
        if not callable(build):
            return AuthCommandProbe(
                ran=False,
                exit_code=None,
                produced_a_token=False,
                reason="this provider authenticates by environment variable",
                azure_config_dir=None,
            )
        argv = list(build())
        config_dir = None
        if "--azure-config-dir" in argv:
            config_dir = argv[argv.index("--azure-config-dir") + 1]
        # The overlay merged onto this process's environment, because that is
        # what the child actually gets: the pinned SDK does
        # ``env = os.environ.copy(); env.update(self.config.env)`` before
        # ``Popen``. Handing the overlay alone would give the auth command a
        # smaller environment than a real turn does, and a preflight that
        # tests a stricter world than production can fail on things production
        # would not — which is its own kind of wrong answer.
        environment = {**os.environ, **self._build_environment(workspace)}
        try:
            completed = subprocess.run(
                argv,
                cwd=str(workspace.workspace),
                env=environment,
                capture_output=True,
                text=True,
                timeout=_AUTH_PREFLIGHT_TIMEOUT,
            )
        except subprocess.TimeoutExpired:
            return AuthCommandProbe(
                ran=True,
                exit_code=None,
                produced_a_token=False,
                reason=(
                    f"the auth command did not finish within "
                    f"{_AUTH_PREFLIGHT_TIMEOUT}s"
                ),
                azure_config_dir=config_dir,
            )
        except OSError as exc:
            return AuthCommandProbe(
                ran=False,
                exit_code=None,
                produced_a_token=False,
                reason=f"the auth command could not be started ({exc.strerror})",
                azure_config_dir=config_dir,
            )
        # Truthiness only. The value is not kept, not returned and not logged;
        # what is recorded is that stdout was or was not empty.
        produced = bool(completed.stdout.strip())
        return AuthCommandProbe(
            ran=True,
            exit_code=completed.returncode,
            produced_a_token=produced,
            reason=None if produced and completed.returncode == 0
            else _auth_failure_reason(completed.stderr),
            azure_config_dir=config_dir,
        )

    def require_a_usable_auth_command(
        self, workspace: CodexWorkspace
    ) -> AuthCommandProbe:
        """Check the sign-in once per runner, and refuse to start without it.

        Cached on the runner rather than repeated per task: the answer is a
        property of the environment, not of the task, and a batch of 220 would
        otherwise pay for 220 sign-ins to learn the same thing.

        A provider with no auth command, or a runner built with
        ``preflight_auth=False``, passes through untouched — the first because
        there is nothing to check, the second because the connection diagnostic
        sometimes needs to send the request that fails and see what comes back.
        """
        if not self.preflight_auth:
            return AuthCommandProbe(
                ran=False,
                exit_code=None,
                produced_a_token=False,
                reason="the auth-command preflight was turned off for this run",
                azure_config_dir=None,
            )
        if self._auth_probe is None:
            self._auth_probe = self.preflight_auth_command(workspace)
        probe = self._auth_probe
        if probe.ran and not probe.ok:
            where = (
                f" (sign-in read from {probe.azure_config_dir})"
                if probe.azure_config_dir
                else " (this machine has no Azure CLI sign-in to point at)"
            )
            raise CodexAuthCommandFailed(
                "the provider's auth command produced no token inside the "
                f"isolated environment{where}: {probe.reason}. Codex would "
                "send an empty bearer and the gateway would answer 401 about "
                "an invalid subscription key, which would be about the wrong "
                "thing."
            )
        return probe

    def open_runtime(
        self, workspace: CodexWorkspace, *, pilot_wire_observer: Any | None = None,
        native_response_observer: Any | None = None,
    ) -> Any:
        """Start the Codex client a run uses, against this provider.

        Public, and paired with :meth:`start_thread`, because the connection
        diagnostic drives the runtime for a different purpose — it consumes the
        turn stream itself, to keep the structured error the SDK's own
        collector discards — and a second construction that merely *resembled*
        this one would let the two drift. The one that would then be wrong is
        the diagnostic, whose entire value is being about the configuration a
        real run uses.

        The two steps stay separate rather than becoming one ``open_session``
        because their failures are different findings: a runtime that will not
        start and a session that will not open are reported under different
        categories, and merging them would lose that distinction at the only
        moment it matters.

        Before either, the auth command is run once per runner in the same
        isolated environment. A runtime that starts with a sign-in that cannot
        mint will reach the deployment and be refused there, and the refusal
        will describe the endpoint rather than the sign-in.
        """
        self._runner_environment = runner_environment.require_execution(
            getattr(self, "_runner_environment", None))
        pilot_session = getattr(self, "pilot_wire_receipts", None)
        if (getattr(self, "run_id", None) == PilotInputCapture.RUN_ID
                or pilot_session is not None or pilot_wire_observer is not None):
            from gpt56_pilot_wire_receipt import (
                PilotWireReceiptRefused,
                PilotWireReceiptSession,
                install_runtime_observer,
            )

            if (getattr(self, "run_id", None) != PilotInputCapture.RUN_ID
                    or type(pilot_session) is not PilotWireReceiptSession
                    or pilot_wire_observer is None):
                raise PilotWireReceiptRefused() from None
            from gpt56_pilot_native_result_host import native_result_host_for

            native_result_host_for(pilot_session)
            if (pilot_wire_observer.native_budget is not pilot_session.native_budget
                    or pilot_session.active.get(pilot_wire_observer.native_budget_task) is not pilot_wire_observer):
                raise PilotWireReceiptRefused() from None
            pilot_wire_observer.require_startup_supervision()
        if native_response_observer is not None:
            from gpt56_pilot_wire_receipt import _TransportObservation, PilotWireReceiptRefused
            from gpt56_native_response_capture import NativeResponseArtifacts

            if (pilot_wire_observer is not None or pilot_session is not None
                    or getattr(self, "run_id", None) == PilotInputCapture.RUN_ID
                    or type(native_response_observer) is not _TransportObservation
                    or type(native_response_observer.response_artifacts) is not NativeResponseArtifacts
                    or native_response_observer.native_budget is not None
                    or self.provider.model != native_response_observer.response_artifacts.expected_model
                    or native_response_observer.requested["deployment"] != self.provider.model):
                raise PilotWireReceiptRefused() from None
            native_response_observer.response_artifacts.verify()
            native_response_observer.require_startup_supervision()
        # Both routes use the same owned HTTP observer and startup deadline.
        # A diagnostic cannot use this parameter to impersonate a pilot session.
        http_observer = pilot_wire_observer or native_response_observer
        self.require_a_usable_auth_command(workspace)
        environment = self._build_environment(workspace)
        overrides = self.provider.config_overrides()
        if native_response_observer is not None:
            # The fixed CONNECTED diagnostic asks for no tools. The pinned
            # runtime otherwise advertises remote web_search, whose opaque
            # context cannot pass the unchanged token precheck. Remove only
            # that tool through Codex 0.147.0's documented native setting;
            # pilot/default runtime configuration and all HTTP guards stay put.
            if any(item.startswith("web_search=") for item in overrides):
                raise PilotWireReceiptRefused() from None
            overrides = (*overrides, 'web_search="disabled"')
        try:
            from openai_codex import Codex
            from openai_codex.client import CodexConfig
        except ImportError as exc:
            raise CodexRuntimeUnavailable(
                f"the pinned Codex SDK could not be imported ({exc})"
            ) from None
        if http_observer is not None:
            overrides = http_observer.configure_provider_observer(
                self.provider, overrides, timeout=self.timeout,
            )
        config = CodexConfig(
            codex_bin=self.codex_bin,
            config_overrides=tuple(overrides),
            env=environment,
            cwd=str(workspace.workspace),
        )
        codex = None
        try:
            if http_observer is None:
                codex = Codex(config)
            else:
                # Hold the same pinned SDK instance even when __init__ raises.
                # No copied initializer, SDK-global patch, or worker survives.
                codex = Codex.__new__(Codex)
                with http_observer.supervise_provider_startup(codex):
                    Codex.__init__(codex, config)
        except BaseException:
            # The SDK closes itself when initialization raises. If its return
            # raced the deadline, the caller now owns the returned instance.
            try:
                if codex is not None and getattr(codex, "_client", None) is not None:
                    codex.close()
            finally:
                if http_observer is not None:
                    try:
                        http_observer.close_startup_process()
                    finally:
                        http_observer.close_provider_observer()
            raise
        if pilot_wire_observer is not None:
            try:
                # Codex has already initialized. Only subsequent app-server
                # traffic belongs to this task's observation interval.
                install_runtime_observer(codex, pilot_wire_observer)
                pilot_wire_observer.bind_provider_runtime(codex)
            except Exception:
                try:
                    codex.close()
                except Exception:
                    pass
                pilot_wire_observer.close_provider_observer()
                raise PilotWireReceiptRefused() from None
        if native_response_observer is not None:
            try:
                native_response_observer.bind_connection_runtime(codex)
            except Exception:
                try:
                    codex.close()
                finally:
                    native_response_observer.close_provider_observer()
                raise PilotWireReceiptRefused() from None
        return codex

    def start_thread(
        self,
        codex: Any,
        workspace: CodexWorkspace,
        *,
        developer_instructions: str | None = None,
    ) -> Any:
        """Open one thread on ``codex``, with the settings a run opens it with.

        The sandbox preset and the approval mode are read from this object's
        own methods rather than passed in, so there is no argument by which a
        caller can ask for a weaker isolation than a run gets.
        """
        return codex.thread_start(
            model=self.provider.model,
            model_provider=self.provider.provider_id,
            cwd=str(workspace.workspace),
            sandbox=self._sandbox_preset(),
            approval_mode=self._approval_mode(),
            developer_instructions=developer_instructions,
        )

    def resume_thread(
        self, codex: Any, workspace: CodexWorkspace, thread_id: str, *,
        developer_instructions: str | None = None,
    ) -> Any:
        """Use openai-codex 0.147.0's real ID-based resume, never fork/start."""
        return codex.thread_resume(
            thread_id,
            model=self.provider.model,
            model_provider=self.provider.provider_id,
            cwd=str(workspace.workspace),
            sandbox=self._sandbox_preset(),
            approval_mode=self._approval_mode(),
            developer_instructions=developer_instructions,
        )

    def _continuation_identity(
        self, deadline: CodexTaskDeadline, *, task_prompt: str,
        reference_files: Sequence[str] | None, occupation: str,
        experiment_prompt: dict | None, perception_text: str | None,
    ) -> str:
        """Hash declared settings/input identity, not credentials or transcripts."""
        if self.codex_bin is not None:
            raise TaskDeadlineRefused("native continuation requires the pinned companion, not a binary override")
        if deadline.store.control.retention_bundle is not None and any(
            not isinstance(path, VerifiedReferencePath) for path in reference_files or ()
        ):
            raise TaskDeadlineRefused("retention bundles require the same verified reference inputs")
        try:
            payload = {
                "cell": deadline.store.identity, "task_id": deadline.task_id,
                "sdk_version": PINNED_CODEX_SDK_VERSION,
                "cli_version": PINNED_CODEX_CLI_VERSION,
                "python": sys.executable,
                "provider_type": type(self.provider).__module__ + "." + type(self.provider).__qualname__,
                # config_overrides() can discover an auth-store location.
                # The declared dataclass covers target/settings without that I/O.
                "provider": asdict(self.provider), "timeout": self.timeout,
                "sandbox": "workspace_write", "approval_mode": "deny_all",
                "task_prompt": task_prompt, "occupation": occupation,
                "experiment_prompt": experiment_prompt, "perception_text": perception_text,
                # Private staging locations change per invocation; the declared
                # input role/order and verified bytes must not change on resume.
                "references": [{"path": getattr(path, "declared_path", str(path)),
                                "sha256": getattr(path, "sha256", None),
                                "size": getattr(path, "size", None)} for path in reference_files or ()],
                "ledger": (None if self.cost_ledger is None else {
                    "path": str(self.cost_ledger.path.absolute()), "run_id": self.cost_ledger.run_id,
                }),
            }
            return _deadline_identity_digest(payload)
        except (TypeError, ValueError, AttributeError):
            raise TaskDeadlineRefused("native continuation requires an exact declared request/runtime identity") from None

    def _settle_continuation_observations(self, deadline: CodexTaskDeadline, binding: dict) -> None:
        """Replay a write-ahead observation through the ledger's equality guard."""
        try:
            if self.cost_ledger is not None:
                receipt_ids = {row["call_id"] for row in self.cost_ledger.calls_for(deadline.task_id)}
                if any(turn["call_id"] not in receipt_ids for turn in binding["turns"]):
                    raise TaskDeadlineRefused("native continuation receipt is missing")
            for turn in binding["turns"]:
                if turn["phase"] not in {"observed", "settled", "unmetered"}:
                    continue
                delta = turn_usage_delta(CodexTokenTotals(**turn["before"]),
                                         CodexTokenTotals(**turn["after"]))
                self._settle_call(turn["call_id"], delta)
                if turn["phase"] == "observed":
                    deadline.acknowledge_usage(turn["attempt_index"])
        except (ValueError, RuntimeError):
            raise TaskDeadlineRefused("native continuation usage/receipt reconciliation refused") from None

    def reconcile_task_accounting(
        self, task_prompt: str, model: str | None = None,
        reference_files: Sequence[str] | None = None, occupation: str = "professional",
        experiment_prompt: dict | None = None, perception_text: str | None = None,
        run_id: str | None = None, condition_name: str | None = None,
        task_id: str | None = None,
    ) -> None:
        """Settle validated host observations, even when native work is forbidden.

        No workspace is created/staged, attempt admitted, runtime opened or
        result reconstructed here. Terminal reasons and the original expiry
        are unchanged; only an observed receipt may advance to acknowledged.
        """
        store = getattr(self, "task_deadline_store", None)
        if (store is None or (model or self.provider.model).strip() != self.provider.model
                or (run_id is not None and run_id != self.run_id)
                or (condition_name is not None and condition_name != self.condition_name)):
            raise TaskDeadlineRefused("accounting request differs from its declared Codex cell")
        deadline = store.for_task(task_id)
        identity = self._continuation_identity(
            deadline, task_prompt=task_prompt, reference_files=reference_files,
            occupation=occupation, experiment_prompt=experiment_prompt,
            perception_text=perception_text,
        ) if deadline.binds_native_state else None
        if deadline.fresh_bundle:
            for retired in deadline.retired_continuations(identity):
                workspace = CodexWorkspace.require_removed(retired["workspace"])
                task_text = self.build_task_text(
                    task_prompt, workspace, occupation=occupation, perception_text=perception_text,
                )
                self._validate_continuation_inputs(retired, task_text, experiment_prompt)
                self._settle_continuation_observations(deadline, retired)
        binding = deadline.accounting_continuation(identity)
        if binding is None:
            return
        workspace = CodexWorkspace.restore(binding["workspace"])
        task_text = self.build_task_text(
            task_prompt, workspace, occupation=occupation, perception_text=perception_text,
        )
        self._validate_continuation_inputs(binding, task_text, experiment_prompt)
        self._settle_continuation_observations(deadline, binding)

    @staticmethod
    def _continuation_request_digest(task_text: str, experiment_prompt: dict | None) -> str:
        """Bind the actual native turn input as well as its prepared arguments."""
        system = (experiment_prompt or {}).get("system")
        return _deadline_identity_digest({
            "task_text": task_text,
            "developer_instructions": system.strip() if isinstance(system, str) and system.strip() else None,
        })

    @staticmethod
    def _native_turn_input(task_text: str, recovery_context: dict | None) -> str:
        """Keep the base task intact; only C's validated host context is appended."""
        if recovery_context is None:
            return task_text
        return (
            task_text + "\n\n[HOST RECOVERY CONTEXT]\n"
            + json.dumps(recovery_context, sort_keys=True, separators=(",", ":"), allow_nan=False)
            + "\nUse the retained work and native thread to continue the original task. "
            "Choose your next task-solving strategy using this observed failure. "
            "The task, model/tools, fixed retry waits and external limits are unchanged; "
            "you cannot change them. Remaining time is the host's snapshot at this "
            "attempt's admission and continues to decrease."
        )

    def _validate_continuation_inputs(
        self, binding: dict, task_text: str, experiment_prompt: dict | None,
    ) -> None:
        """Check both the immutable task and every bound per-turn input before replay.

        The deadline store validates each context against its own preceding
        observation/admission. This check additionally binds what was actually
        submitted, including developer instructions, without saving prompt text.
        """
        if binding["request_sha256"] != self._continuation_request_digest(task_text, experiment_prompt):
            raise TaskDeadlineRefused("native continuation rendered request differs from its binding")
        for turn in binding["turns"]:
            expected = self._native_turn_input(task_text, turn["recovery_context"])
            if turn["input_sha256"] != self._continuation_request_digest(expected, experiment_prompt):
                raise TaskDeadlineRefused("native continuation submitted input differs from its binding")

    def _sandbox_preset(self) -> Any:
        """The filesystem policy for the agent: write inside its workspace.

        Read-only would stop it producing a deliverable at all; full access
        would let it out of the task directory, which is the isolation this run
        place is built on. There is no argument that turns this off, including
        for the mock check — a check that ran the agent unsandboxed would be
        checking a configuration nothing else uses.
        """
        from openai_codex import Sandbox

        return Sandbox.workspace_write

    def _approval_mode(self) -> Any:
        """Never stop to ask. A batch run has nobody to answer."""
        from openai_codex import ApprovalMode

        return ApprovalMode.deny_all

    # -- prompt -------------------------------------------------------------

    def build_task_text(
        self,
        task_prompt: str,
        workspace: CodexWorkspace,
        *,
        occupation: str = "professional",
        perception_text: str | None = None,
    ) -> str:
        """The one message the agent gets, plus what is on disk beside it."""
        parts = [
            f"You are working as a {occupation}.",
            "",
            task_prompt.strip(),
        ]
        if perception_text:
            parts.extend(["", perception_text.strip()])
        parts.extend(
            [
                "",
                "Working directory: this is your workspace. Write every "
                "deliverable here as a real file. Anything you leave outside "
                "it will not be collected.",
            ]
        )
        if workspace.staged_reference_names:
            listing = "\n".join(
                f"- {name}" for name in workspace.staged_reference_names
            )
            parts.extend(
                [
                    "",
                    "Reference files already in the working directory "
                    "(read-only):",
                    listing,
                ]
            )
        else:
            parts.extend(["", "This task has no reference files."])
        return "\n".join(parts)

    # -- run ----------------------------------------------------------------

    def run(
        self, task_prompt: str, model: str | None = None,
        reference_files: Optional[list] = None, occupation: str = "professional",
        experiment_prompt: Optional[dict] = None, perception_text: Optional[str] = None,
        run_id: Optional[str] = None, condition_name: Optional[str] = None,
        task_id: Optional[str] = None,
    ) -> dict:
        try:
            self._runner_environment = runner_environment.require_execution()
        except runner_environment.ExecutionEnvironmentRefused as error:
            result = self._failure(error.code, category=error.code)
            result["runner_evidence"] = runner_environment.receipt("inference", error.observation)
            return result
        observation = getattr(self, "observation_control", None)
        arguments = dict(task_prompt=task_prompt, model=model, reference_files=reference_files,
                         occupation=occupation, experiment_prompt=experiment_prompt,
                         perception_text=perception_text, run_id=run_id,
                         condition_name=condition_name, task_id=task_id)
        if observation is None:
            result = self._run(**arguments)
            # Registered results are already sealed with this field. Never
            # mutate a private-result hash after its owner has accepted it.
            evidence = runner_environment.receipt("inference", self._runner_environment)
            if "runner_evidence" not in result:
                result["runner_evidence"] = evidence
            elif result["runner_evidence"] != evidence:
                raise runner_environment.ExecutionEnvironmentRefused(
                    runner_environment.CHANGED, runner_environment.observe())
            return result
        from core.time_budget_observation_deadline import CLEANUP_UNCONFIRMED, TIMEOUT

        observation.claim(run_id=self.run_id if run_id is None else run_id,
                          condition=self.condition_name if condition_name is None else condition_name,
                          task_id=task_id)
        result = None
        try:
            result = self._run(**arguments)
            return result
        finally:
            observation.terminal("completed" if result and result.get("success") else "failed")
            observation.stop_owned_processes()
            observation.finish_cleanup(True)
            self.last_observation_deadline = observation.as_record()
            if result is not None:
                result["runner_evidence"] = runner_environment.receipt("inference", self._runner_environment)
                result["time_budget_observation"] = self.last_observation_deadline
                if observation.terminal_reason == TIMEOUT:
                    result.update(success=False, error=TIMEOUT, error_category=TIMEOUT)
                elif not observation.cleanup_complete:
                    result.update(success=False, error=CLEANUP_UNCONFIRMED,
                                  error_category=CLEANUP_UNCONFIRMED)

    def _run(
        self,
        task_prompt: str,
        model: str | None = None,
        reference_files: Optional[list] = None,
        occupation: str = "professional",
        experiment_prompt: Optional[dict] = None,
        perception_text: Optional[str] = None,
        run_id: Optional[str] = None,
        condition_name: Optional[str] = None,
        task_id: Optional[str] = None,
    ) -> dict:
        """Run one task with its identity-bound native bundle policy.

        ``model`` is accepted for signature compatibility with the other run
        places, but it must match the deployment the provider was configured
        with. Letting a caller name a different deployment here would let an
        experiment's recorded model and the model actually called drift apart
        without anything noticing.
        """
        pilot_session = getattr(self, "pilot_wire_receipts", None)
        runner_run_id = getattr(self, "run_id", None)
        pilot_observer = None
        pilot_linkage = None
        pilot_host = None
        pilot_host_witness = None
        if (runner_run_id == PilotInputCapture.RUN_ID
                or run_id == PilotInputCapture.RUN_ID or pilot_session is not None):
            from gpt56_pilot_wire_receipt import (
                PilotWireReceiptRefused,
                PilotWireReceiptSession,
            )

            if (runner_run_id != PilotInputCapture.RUN_ID
                    or type(pilot_session) is not PilotWireReceiptSession):
                raise PilotWireReceiptRefused() from None
            from gpt56_pilot_native_result_host import (
                PilotNativeResultHostRefused,
                native_result_host_for,
            )

            pilot_host = native_result_host_for(pilot_session)
            try:
                pilot_observer = pilot_session.begin_task(
                    task_id=task_id,
                    run_id=runner_run_id if run_id is None else run_id,
                    condition_name=(getattr(self, "condition_name", None)
                                    if condition_name is None else condition_name),
                    task_prompt=task_prompt,
                    occupation=occupation,
                    experiment_prompt=experiment_prompt,
                    perception_text=perception_text,
                    reference_files=reference_files,
                    provider=self.provider,
                )
            except Exception:
                raise PilotWireReceiptRefused() from None
        requested = (model or self.provider.model).strip()
        if requested != self.provider.model:
            if pilot_session is not None:
                raise PilotWireReceiptRefused() from None
            return self._failure(
                f"this Codex run place is configured for deployment "
                f"{self.provider.model!r} and was asked for {requested!r}; "
                "refusing rather than calling a different model than the one "
                "the run will be recorded against",
                category="model_mismatch",
            )

        deadline = None
        store = getattr(self, "task_deadline_store", None)
        if store is not None:
            try:
                if ((run_id is not None and run_id != self.run_id)
                        or (condition_name is not None and condition_name != self.condition_name)):
                    raise TaskDeadlineRefused("Codex call differs from its declared cell")
                deadline = store.for_task(task_id)
                self.reconcile_task_accounting(
                    task_prompt=task_prompt, model=model, reference_files=reference_files,
                    occupation=occupation, experiment_prompt=experiment_prompt,
                    perception_text=perception_text, run_id=run_id,
                    condition_name=condition_name, task_id=task_id,
                )
                deadline.require_resumable()
                deadline.bound_timeout(self.timeout)
                if not deadline.attempts_remaining():
                    raise TaskDeadlineExhausted(ATTEMPTS_EXHAUSTED)
            except TaskDeadlineExhausted as exc:
                result = self._failure(str(exc), category=str(exc))
                result["task_deadline"] = deadline.as_record()
                return result
            except TaskDeadlineRefused as exc:
                return self._failure(str(exc), category=STATE_REFUSED)

        workspace: CodexWorkspace | None = None
        continuation = None
        continuation_identity = None
        try:
            if deadline is not None and deadline.binds_native_state:
                continuation_identity = self._continuation_identity(
                    deadline, task_prompt=task_prompt, reference_files=reference_files,
                    occupation=occupation, experiment_prompt=experiment_prompt,
                    perception_text=perception_text,
                )
                continuation = deadline.continuation(continuation_identity)
                if continuation is not None and deadline.fresh_bundle:
                    deadline.require_fresh_retirement(continuation)
                if deadline.fresh_bundle:
                    deadline.clear_fresh_outputs()
                if continuation is not None and deadline.fresh_bundle:
                    # Reconciliation preserved observations and unknown receipts.
                    # No prior cumulative total or owned state enters the next
                    # fresh binding. Interrupted cleanup fails closed on restore.
                    CodexWorkspace.remove_owned_bundle(continuation["workspace"])
                    deadline.retire_fresh_bundle(continuation)
                    continuation = None
            workspace = (CodexWorkspace.restore(continuation["workspace"]) if continuation is not None
                         else CodexWorkspace.create(task_id=task_id or "task"))
        except TaskDeadlineRefused as exc:
            return self._failure(str(exc), category=STATE_REFUSED)
        except OSError as exc:
            if pilot_session is not None:
                raise PilotWireReceiptRefused() from None
            return self._failure(
                f"could not create the task workspace: {exc}",
                category="workspace_error",
            )

        try:
            attempt_index = None
            if deadline is not None:
                try:
                    attempt_index = deadline.admit_attempt(workspace.root)
                except TaskDeadlineExhausted as exc:
                    result = self._failure(str(exc), category=str(exc))
                    result["task_deadline"] = deadline.as_record()
                    return result
                except TaskDeadlineRefused:
                    return self._failure(STATE_REFUSED, category=STATE_REFUSED)
            try:
                if continuation is None:
                    workspace.stage_references(reference_files)
            except TaskDeadlineRefused as exc:
                return self._failure(str(exc), category=STATE_REFUSED)
            except (ReferenceIntegrityError, OSError) as exc:
                if pilot_session is not None:
                    raise PilotWireReceiptRefused() from None
                return self._failure(
                    f"could not stage the task's reference files: {exc}",
                    category="reference_error",
                )

            try:
                if pilot_host is not None:
                    pilot_host_witness = pilot_host.begin_task(pilot_observer, workspace)
                task_text = self.build_task_text(
                    task_prompt,
                    workspace,
                    occupation=occupation,
                    perception_text=perception_text,
                )
                if continuation_identity is not None and continuation is None:
                    deadline.bind_workspace(
                        continuation_identity, self._continuation_request_digest(task_text, experiment_prompt),
                        workspace.continuation_binding(),
                    )
                pilot_options = {}
                if pilot_observer is not None:
                    pilot_observer.bind_task_text(task_text)
                    pilot_options["pilot_wire_observer"] = pilot_observer
                    pilot_options["pilot_host_witness"] = pilot_host_witness
                if deadline is not None:
                    pilot_options["task_deadline"] = deadline
                    pilot_options["attempt_index"] = attempt_index
                outcome = self._run_one_turn(
                    workspace=workspace,
                    task_text=task_text,
                    experiment_prompt=experiment_prompt,
                    task_id=task_id,
                    **pilot_options,
                )
                if pilot_session is not None:
                    pilot_linkage = pilot_session.finish_task(
                        pilot_observer,
                        success=outcome.success,
                        thread_id=outcome.thread_id,
                        turn_id=outcome.turn_id,
                    )
                result: dict[str, Any] = {
                    "runner_evidence": runner_environment.receipt("inference", self._runner_environment),
                    "success": outcome.success,
                    "text": outcome.text,
                    "files": outcome.files,
                    # The same two numbers, on the way out rather than on the runner.
                    # `last_run_diagnostics` is an attribute no caller reads, so until
                    # now how far a turn got and what refused it were measured and then
                    # left behind here. What the turn spent is deliberately not
                    # repeated: the cost ledger already carries it under this task id,
                    # and a second copy is a second thing to disagree with the first.
                    #
                    # `rate_limit_kind` is here for the opposite reason: the sentence
                    # it is read from is deliberately not carried anywhere, so one word
                    # from a closed set is the only form in which the distinction can
                    # reach an artifact at all.
                    "codex_diagnostics": {
                        "items_seen": outcome.items_seen,
                        "http_status_code": outcome.http_status_code,
                        "rate_limit_kind": outcome.rate_limit_kind,
                    },
                }
                if outcome.error:
                    result["error"] = "pilot_task_failed" if pilot_session is not None else outcome.error
                if outcome.error_category:
                    result["error_category"] = outcome.error_category
                if deadline is not None:
                    try:
                        result["task_deadline"] = deadline.as_record()
                    except TaskDeadlineRefused:
                        result.update(success=False, error=STATE_REFUSED, error_category=STATE_REFUSED)
                if pilot_session is not None:
                    result["pilot_wire_receipt"] = pilot_linkage
                    result["codex_diagnostics"]["provider_observation"] = pilot_observer.provider_observation()
                    pilot_host.finish_task(pilot_host_witness, result=result)
            except TaskDeadlineRefused as exc:
                return self._failure(str(exc), category=STATE_REFUSED)
            except Exception as exc:
                if pilot_session is not None:
                    if isinstance(exc, PilotNativeResultHostRefused):
                        raise PilotNativeResultHostRefused() from None
                    raise PilotWireReceiptRefused() from None
                raise
        finally:
            if workspace is not None and deadline is None:
                observation = getattr(self, "observation_control", None)
                if observation is not None:
                    observation.cleanup(workspace.cleanup)
                else:
                    try:
                        workspace.cleanup()
                    except OSError:
                        pass

        self.last_run_diagnostics = {
            "thread_id": outcome.thread_id,
            "turn_id": outcome.turn_id,
            "swept_orphan_pids": list(outcome.swept_pids),
            # How far into the turn it got, and what the provider answered
            # with. A turn refused after forty items is a different fact from
            # one refused after two, and only the first is evidence that the
            # limit is reached by what one turn spends rather than by how fast
            # turns arrive.
            "items_seen": outcome.items_seen,
            "http_status_code": outcome.http_status_code,
            "rate_limit_kind": outcome.rate_limit_kind,
            "usage_delta": {
                "input_tokens": outcome.usage_delta.input_tokens,
                "cached_input_tokens": outcome.usage_delta.cached_input_tokens,
                "cache_write_input_tokens": (
                    outcome.usage_delta.cache_write_input_tokens
                ),
                "output_tokens": outcome.usage_delta.output_tokens,
                "reasoning_output_tokens": (
                    outcome.usage_delta.reasoning_output_tokens
                ),
            },
        }
        return result

    def _run_one_turn(
        self,
        *,
        workspace: CodexWorkspace,
        task_text: str,
        experiment_prompt: Optional[dict],
        task_id: Optional[str],
        pilot_wire_observer: Any | None = None,
        pilot_host_witness: Any | None = None,
        task_deadline: CodexTaskDeadline | None = None,
        attempt_index: int | None = None,
    ) -> CodexRunOutcome:
        pilot_session = getattr(self, "pilot_wire_receipts", None)
        pilot_host = None
        if pilot_session is not None or pilot_host_witness is not None:
            from gpt56_pilot_native_result_host import (
                PilotNativeResultHostRefused,
                native_result_host_for,
            )

            pilot_host = native_result_host_for(pilot_session)
            if pilot_wire_observer is None or pilot_host_witness is None:
                raise PilotNativeResultHostRefused() from None
        before_pids = _descendant_pids(os.getpid())
        observation = getattr(self, "observation_control", None)
        if observation is not None and (not observation._claimed or task_id != observation.identity.task_id):
            from core.time_budget_observation_deadline import ObservationDeadlineRefused

            raise ObservationDeadlineRefused("time_budget_observation_admission_refused")
        call_id: str | None = None
        codex: Any = None
        observation_runtime_closed = False

        def close_observation_runtime():
            nonlocal observation_runtime_closed
            if observation_runtime_closed:
                return
            observation_runtime_closed = True
            process = getattr(getattr(codex, "_client", None), "_proc", None)
            observation.stop_owned_processes(process)
            if codex is not None:
                observation.cleanup(codex.close, step_seconds=2.0)

        def collect_files():
            if observation is None:
                return (workspace.collect_deliverables() if pilot_host is None else
                        pilot_host.collect_deliverables(pilot_host_witness, workspace))
            close_observation_runtime()
            files = []
            observation.cleanup(lambda: files.extend(workspace.collect_deliverables()))
            return files

        def stopped_pilot_start(thread=None):
            # A local stop can interrupt thread/start or turn/start before its
            # response supplies an ID. Preserve the reason and unknown ledger
            # reservation; a lost acknowledgement cannot refund native work.
            pilot_wire_observer.close_provider_observer()
            pilot_wire_observer.close_provider_runtime()
            reason = pilot_wire_observer.cap_stop_reason
            return CodexRunOutcome(
                success=False, text="", files=collect_files(), error=reason,
                error_category=reason, thread_id=getattr(thread, "id", None),
            )

        binds_native_state = task_deadline is not None and task_deadline.binds_native_state
        try:
            continuation = task_deadline.continuation() if binds_native_state else None
            if continuation is not None:
                self._validate_continuation_inputs(continuation, task_text, experiment_prompt)
            if task_deadline is not None:
                task_deadline.bound_timeout(self.timeout)
            try:
                if pilot_wire_observer is None:
                    codex = self.open_runtime(workspace)
                else:
                    codex = self.open_runtime(
                        workspace, pilot_wire_observer=pilot_wire_observer,
                    )
            except runner_environment.ExecutionEnvironmentRefused as exc:
                return CodexRunOutcome(success=False, text="", error=exc.code, error_category=exc.code)
            except (CodexRuntimeUnavailable, CodexProviderConfigurationError) as exc:
                return CodexRunOutcome(
                    success=False,
                    text="",
                    error=str(exc),
                    error_category="runtime_unavailable",
                )
            except Exception as exc:  # noqa: BLE001
                if pilot_wire_observer is not None and pilot_wire_observer.startup_timed_out:
                    reason = pilot_wire_observer.cap_stop_reason
                    return CodexRunOutcome(
                        success=False, text="", error=reason, error_category=reason,
                    )
                return CodexRunOutcome(
                    success=False,
                    text="",
                    error=f"the Codex runtime would not start: {exc}",
                    error_category="runtime_start_failed",
                )

            developer_instructions = None
            if task_deadline is not None:
                task_deadline.bound_timeout(self.timeout)
            if isinstance(experiment_prompt, dict):
                system = experiment_prompt.get("system")
                if isinstance(system, str) and system.strip():
                    developer_instructions = system.strip()

            if pilot_wire_observer is not None:
                pilot_wire_observer.bind_runtime(
                    workspace=workspace.workspace,
                    developer_instructions=developer_instructions,
                )
            try:
                resumed = continuation is not None and continuation["phase"] == "bound"
                if resumed and not task_deadline.retains_thread:
                    raise TaskDeadlineRefused("fresh bundle cannot resume a prior native thread")
                if resumed:
                    thread = self.resume_thread(
                        codex, workspace, continuation["thread_id"],
                        developer_instructions=developer_instructions,
                    )
                else:
                    if binds_native_state:
                        task_deadline.thread_starting()
                    thread = self.start_thread(
                        codex, workspace, developer_instructions=developer_instructions,
                    )
                if binds_native_state:
                    task_deadline.bind_thread(getattr(thread, "id", None), resumed=resumed)
            except TaskDeadlineRefused:
                raise
            except Exception as exc:  # noqa: BLE001
                if pilot_wire_observer is not None and pilot_wire_observer.cap_stop_reason is not None:
                    return stopped_pilot_start()
                if binds_native_state:
                    raise TaskDeadlineRefused(
                        "native resume refused; retained binding was not replaced" if resumed else
                        "native thread start was not confirmed; retain the uncertain binding"
                    ) from None
                return CodexRunOutcome(
                    success=False,
                    text="",
                    error=f"the Codex session would not open: {exc}",
                    error_category="session_start_failed",
                )

            before_totals = CodexTokenTotals.zero()
            if task_deadline is not None:
                task_deadline.bound_timeout(self.timeout)
            call_id = (self._reserve_call(task_id) if task_deadline is None else
                       self._reserve_call(task_id, attempt_index=attempt_index))

            if task_deadline is not None:
                try:
                    task_deadline.bound_timeout(self.timeout)
                except (TaskDeadlineExhausted, TaskDeadlineRefused):
                    self._abandon_call(call_id, "deadline refused before the turn started")
                    call_id = None
                    raise
            turn_input = task_text
            if binds_native_state:
                recovery_context = task_deadline.recovery_context(attempt_index)
                turn_input = self._native_turn_input(task_text, recovery_context)
                before_totals = CodexTokenTotals(**task_deadline.begin_turn(
                    attempt_index, call_id, recovery_context=recovery_context,
                    input_sha256=self._continuation_request_digest(turn_input, experiment_prompt),
                ))
                task_deadline.bound_timeout(self.timeout)
            try:
                if observation is None:
                    turn_handle = thread.turn(turn_input)
                else:
                    turn_handle, observed = self._observation_turn(thread, turn_input, observation)
            except Exception as exc:  # noqa: BLE001
                if pilot_wire_observer is not None and pilot_wire_observer.cap_stop_reason is not None:
                    return stopped_pilot_start(thread)
                category = "turn_start_failed"
                if task_deadline is not None:
                    # A lost response does not prove the native request never
                    # reached the runtime. Keep the reservation and unknown gap.
                    if _turn_failure_category(exc) == "content_filtered":
                        category = "content_filtered"
                        task_deadline.stop_content_filter()
                    elif binds_native_state:
                        task_deadline.observe_turn_start_failure(attempt_index)
                elif observation is None:
                    # Preserve the legacy pre-turn accounting boundary.
                    self._abandon_call(call_id, "the turn never started")
                call_id = None
                return CodexRunOutcome(
                    success=False,
                    text="",
                    error=f"the Codex turn would not start: {exc}",
                    error_category=category,
                    thread_id=getattr(thread, "id", None),
                )

            if observation is None:
                observed = (
                    self._await_turn(turn_handle, **({"pilot_wire_observer": pilot_wire_observer}
                                                     if pilot_wire_observer is not None else {}))
                    if task_deadline is None else
                    self._await_turn(turn_handle, task_deadline=task_deadline)
                )
            else:
                close_observation_runtime()
            result, timed_out, failure = (
                observed.result, observed.timed_out, observed.failure
            )

            def _settle_what_was_measured() -> CodexTokenTotals:
                """Bill the ended turn for the tokens the stream reported.

                A turn that was refused or interrupted part-way still sent
                requests and still ran up a total, and the stream had been
                saying so all along. Settling for that figure is not a claim
                that it is the whole bill -- the reservation was opened with
                ``call_reachability_unknown``, so the receipt stays ``partial``
                either way. It is the difference between a receipt that says
                "a cost may exist here" and one that says "at least this much
                was spent, and there may be more".

                When the stream reported nothing, the reservation is left
                open, which is the older and still-correct answer.
                """
                nonlocal call_id
                after = read_thread_totals(observed.usage)
                terminal = ("content_filter" if _turn_failure_category(
                    observed.failure, http_status_code=observed.http_status_code,
                ) == "content_filtered" else None)
                if task_deadline is not None and terminal is not None:
                    task_deadline.stop_content_filter()
                if binds_native_state:
                    # Only host-classified fields enter C's feedback. The pinned
                    # SDK has no typed retry guidance; do not parse instructions
                    # or Retry-After values out of its free-form error strings.
                    failure_observation = None
                    if (not timed_out and not deadline_expired and _turn_failure_category(
                        failure, http_status_code=observed.http_status_code,
                    ) == "rate_limited"):
                        status = observed.http_status_code
                        failure_observation = {
                            "category": "rate_limited",
                            "http_status_code": status if type(status) is int and 100 <= status <= 599 else None,
                            "retry_guidance": None,
                        }
                    task_deadline.observe_turn(
                        attempt_index, asdict(after), terminal_reason=terminal,
                        failure_observation=failure_observation,
                    )
                measured = turn_usage_delta(before_totals, after)
                if measured.is_empty and not binds_native_state:
                    return measured
                self._settle_call(call_id, measured)
                if binds_native_state:
                    task_deadline.acknowledge_usage(attempt_index)
                call_id = None
                return measured

            deadline_expired = task_deadline is not None and task_deadline.remaining_seconds() <= 0
            if pilot_wire_observer is not None and pilot_wire_observer.cap_stop_reason is not None:
                # A native admission, usage or deadline gate stopped this attempt.
                # Join the process closure before collecting any partial files,
                # even if the SDK races the local stop with a completed turn.
                pilot_wire_observer.close_provider_observer()
                pilot_wire_observer.close_provider_runtime()
                measured = _settle_what_was_measured()
                return CodexRunOutcome(
                    success=False, text="", files=collect_files(),
                    error=pilot_wire_observer.cap_stop_reason,
                    error_category=pilot_wire_observer.cap_stop_reason,
                    usage_delta=measured, items_seen=observed.items_seen,
                    thread_id=getattr(thread, "id", None),
                    turn_id=getattr(turn_handle, "id", None),
                )
            if timed_out or deadline_expired:
                # The turn was sent and the model may well have answered, so
                # the reservation is never abandoned. What the stream managed
                # to report before the interrupt is settled; what it did not
                # stays an open reservation.
                measured = _settle_what_was_measured()
                files = collect_files()
                return CodexRunOutcome(
                    success=False,
                    text="",
                    files=files,
                    error=("time_budget_observation_deadline_exhausted" if observation is not None else
                           EXHAUSTED if deadline_expired else (
                        f"the Codex turn exceeded {self.timeout} seconds and "
                        "was interrupted"
                    )),
                    error_category=("time_budget_observation_deadline_exhausted" if observation is not None else
                                    EXHAUSTED if deadline_expired else "timeout"),
                    usage_delta=measured,
                    items_seen=observed.items_seen,
                    thread_id=getattr(thread, "id", None),
                    turn_id=getattr(turn_handle, "id", None),
                )

            if failure is not None:
                status_code = observed.http_status_code
                measured = _settle_what_was_measured()
                files = collect_files()
                return CodexRunOutcome(
                    success=False,
                    text="",
                    files=files,
                    error=f"the Codex turn failed: {failure}",
                    error_category=_turn_failure_category(
                        failure, http_status_code=status_code
                    ),
                    usage_delta=measured,
                    items_seen=observed.items_seen,
                    http_status_code=status_code,
                    rate_limit_kind=_rate_limit_kind(
                        failure, http_status_code=status_code
                    ),
                    thread_id=getattr(thread, "id", None),
                    turn_id=getattr(turn_handle, "id", None),
                )

            after_totals = read_thread_totals(getattr(result, "usage", None))
            if binds_native_state:
                task_deadline.observe_turn(attempt_index, asdict(after_totals), terminal_reason="completed")
            delta = turn_usage_delta(before_totals, after_totals)
            self._settle_call(call_id, delta)
            if binds_native_state:
                task_deadline.acknowledge_usage(attempt_index)
            call_id = None

            files = collect_files()
            text = getattr(result, "final_response", None) or ""
            return CodexRunOutcome(
                success=True,
                text=text,
                files=files,
                usage_delta=delta,
                items_seen=observed.items_seen,
                thread_id=getattr(thread, "id", None),
                turn_id=getattr(result, "id", None),
            )
        except TaskDeadlineExhausted:
            return CodexRunOutcome(
                success=False, text="", files=workspace.collect_deliverables(),
                error=EXHAUSTED, error_category=EXHAUSTED,
            )
        except TaskDeadlineRefused as exc:
            return CodexRunOutcome(
                success=False, text="", files=workspace.collect_deliverables(),
                error=str(exc), error_category=STATE_REFUSED,
            )
        finally:
            if observation is not None:
                observation.terminal("failed")
                close_observation_runtime()
            elif codex is not None:
                try:
                    if pilot_wire_observer is None:
                        codex.close()
                    else:
                        pilot_wire_observer.close_provider_runtime()
                except Exception:  # noqa: BLE001 - closing must not mask a result
                    pass
            if pilot_wire_observer is not None:
                pilot_wire_observer.close_provider_observer()
            swept = () if observation is not None else sweep_orphans(before_pids)
            if swept:
                self.last_swept_pids = swept

    def _observation_turn(self, thread, turn_input, observation):
        """Supervise creation AND every native wait under the first start."""
        from core.time_budget_observation_deadline import (
            ObservationCleanupExpired, ObservationTimedOut, TIMEOUT,
        )

        turn_handle = None
        observed = TurnObservation()
        try:
            with observation.supervise():
                observation.start()
                turn_handle = thread.turn(turn_input)
                observation.check_generation()
                self._await_turn(turn_handle, observation_control=observation, observed=observed)
        except (ObservationTimedOut, ObservationCleanupExpired):
            observed.timed_out = observation.terminal_reason == TIMEOUT
            observed.result = None
        except Exception as error:
            observed.failure = str(error)
            observation.terminal("failed")
        if observation.terminal_reason == TIMEOUT:
            observed.timed_out = True
            observed.result = None
            if turn_handle is not None:
                def interrupt():
                    response = turn_handle.interrupt()
                    from openai_codex.generated.v2_all import TurnInterruptResponse

                    return isinstance(response, TurnInterruptResponse)

                observation.cleanup(interrupt, interruption=True, step_seconds=0.5)
        return turn_handle, observed

    def _await_turn(
        self, turn_handle: Any, *, task_deadline: CodexTaskDeadline | None = None,
        observation_control=None, observed=None, pilot_wire_observer=None,
    ) -> TurnObservation:
        """Consume a turn under a wall clock; interrupt it if it overruns.

        The SDK exposes no timeout of its own -- ``Thread.run`` blocks until the
        turn completes -- so the limit is enforced here, by consuming the turn on
        a worker thread and asking Codex to interrupt when the clock runs out.
        Interrupting first, rather than killing the process, gives the agent the
        chance to finish writing whatever file it had open.

        The stream is read on the way past rather than only at the end, so a
        turn that is refused or interrupted still reports what it had spent.
        The observation is written by the worker and read by this thread after
        it stops; on the timeout path the worker may still be running, and the
        reading is then a moment stale rather than torn -- every field is a
        single assignment or a count only that thread increments.
        """
        if observation_control is not None:
            from core.time_budget_observation_deadline import ObservationTimedOut

            observed = TurnObservation() if observed is None else observed
            collector = _load_turn_collector()
            stream = None
            try:
                if collector is None:
                    observed.result = turn_handle.run()
                else:
                    stream = turn_handle.stream()
                    observed.result = collector(_recording_stream(stream, observed), turn_id=turn_handle.id)
                observation_control.check_generation()
                observation_control.terminal("completed")
            except ObservationTimedOut:
                observed.timed_out = True
                observed.result = None
            except Exception as error:
                observed.failure = str(error)
                observation_control.terminal("failed")
            finally:
                if stream is not None:
                    observation_control.cleanup(stream.close, step_seconds=0.5)
            return observed

        observed = TurnObservation()
        try:
            timeout = self.timeout if task_deadline is None else task_deadline.bound_timeout(self.timeout)
        except TaskDeadlineExhausted:
            try:
                turn_handle.interrupt()
            except Exception:  # noqa: BLE001
                pass
            return TurnObservation(timed_out=True)
        collector = _load_turn_collector()
        capture = pilot_wire_observer.provider_capture if pilot_wire_observer is not None else None
        if capture is not None:
            # Use the remaining attempt deadline, never a fresh per-turn clock.
            timeout = max(0, min(timeout, capture.deadline - time.monotonic()))
        completed = threading.Event()

        def _consume() -> None:
            try:
                if collector is None:
                    observed.result = turn_handle.run()
                    return
                stream = turn_handle.stream()
                try:
                    observed.result = collector(
                        _recording_stream(stream, observed),
                        turn_id=turn_handle.id,
                    )
                finally:
                    stream.close()
            except BaseException as exc:  # noqa: BLE001
                observed.failure = str(exc)
            finally:
                completed.set()
                if capture is not None:
                    capture.wakeup.set()

        worker = threading.Thread(
            target=_consume, name="codex-turn", daemon=True
        )
        worker.start()
        if capture is not None:
            capture.wakeup.wait(timeout)
            if (not completed.is_set() or time.monotonic() >= capture.deadline) and pilot_wire_observer.cap_stop_reason is None:
                from gpt56_pilot_wire_receipt import NATIVE_DEADLINE_EXCEEDED

                capture.request_stop(NATIVE_DEADLINE_EXCEEDED)
            if pilot_wire_observer.cap_stop_reason is not None:
                pilot_wire_observer.close_provider_observer()
                pilot_wire_observer.close_provider_runtime()
                worker.join(timeout=1)
                observed.result = None
            return observed
        worker.join(timeout)

        if worker.is_alive():
            try:
                turn_handle.interrupt()
            except Exception:  # noqa: BLE001
                pass
            grace = CODEX_INTERRUPT_GRACE_SECONDS
            if task_deadline is not None:
                grace = min(grace, task_deadline.remaining_seconds())
            worker.join(grace)
            observed.result = None
            observed.failure = None
            observed.timed_out = True
        return observed

    # -- cost ---------------------------------------------------------------

    def _reserve_call(self, task_id: str | None, *, attempt_index: int | None = None) -> str | None:
        """Open a receipt for the turn we are about to send.

        One receipt per turn, not per model request. Codex opens however many
        requests it needs inside a turn and reports only a running thread
        total, so a per-request receipt would be a row we invented. What the
        ledger gets instead is one row for the boundary we do control, carrying
        ``call_reachability_unknown`` — the repository's existing word for
        "this covers calls we could not enumerate".

        The identifier is built the same way ``core.cost_metering`` builds its
        own, so a Codex row merges with the rest of a run's rows instead of
        sitting under a naming scheme of its own. ``attempt_index`` counts this
        runner's turns per task: re-running a task must open a second receipt,
        not settle a second result onto the first one's row.

        ``retry_kind`` comes from whatever attribution scope the caller has
        open. It used to be ``RETRY_NONE``, written here as a literal, which
        meant the infrastructure retries added in #502 reached the ledger
        labelled as first attempts: all nine rows of run ``34500590783`` say
        ``none`` although four of them were retries. The scope is entered on
        this thread, immediately around the call, so reading it here is
        reading the caller's own answer rather than guessing at one.
        """
        if self.cost_ledger is None:
            return None
        task = task_id or "unknown-task"
        attempt = self._turns_per_task.get(task, 0) if attempt_index is None else attempt_index
        self._turns_per_task[task] = attempt + 1
        attribution = CostRecorder.current()
        retry_kind = (
            attribution.retry_kind if attribution is not None else RETRY_NONE
        )
        receipt_run_id = self.run_id or getattr(self.cost_ledger, "run_id", "codex")
        store = getattr(self, "task_deadline_store", None)
        if store is not None:
            receipt_run_id += f":{store.control.condition}:r{store.control.repetition}"
        call_id = make_call_id(
            run_id=receipt_run_id,
            task_id=task,
            stage=STAGE_GENERATION,
            retry_kind=retry_kind,
            attempt_index=attempt,
            sequence=0,
        )
        self.cost_ledger.reserve(
            call_id=call_id,
            task_id=task,
            stage=STAGE_GENERATION,
            retry_kind=retry_kind,
            provider="azure",
            requested_model=self.provider.model,
            deployment=self.provider.model,
            api_version="v1",
            note="one Codex turn; the model requests inside it are not "
            "individually reported",
        )
        return call_id

    def _settle_call(self, call_id: str | None, delta: CodexTokenTotals) -> None:
        if self.cost_ledger is None or call_id is None:
            return
        settle_codex_turn(
            self.cost_ledger,
            call_id,
            totals=delta,
            resolved_model=self.provider.model,
        )

    def _abandon_call(self, call_id: str | None, note: str) -> None:
        if self.cost_ledger is None or call_id is None:
            return
        try:
            self.cost_ledger.abandon(call_id, note=note)
        except Exception:  # noqa: BLE001 - a ledger fault must not hide the run's
            pass

    # -- helpers ------------------------------------------------------------

    @staticmethod
    def _failure(message: str, *, category: str) -> dict:
        return {
            "success": False,
            "text": "",
            "files": [],
            "error": message,
            "error_category": category,
        }

    def close(self) -> None:
        """Nothing outlives a task here; each run closes its own runtime."""
        return None
