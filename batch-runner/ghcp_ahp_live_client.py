"""Live fixed-five task client: BudgetedSessionClient without the first-turn attestation.

What changes against BudgetedSessionClient:
- The first-turn attestation is a no-op. It refuses any multi-request or
  tool-using turn, a dated model and any context but exactly 1M
  (ghcp_ahp_first_turn.py), so a real task could never pass it. The
  served-settings check (ghcp_ahp_live_served.py) replaces it, on every
  completed Sol response.
- TaskLimits: one turn, 1,800 s from the turn start, 256 tool calls, at most 8
  denied approvals and 3 answered input requests.
- Capture: 32 MiB per event and 512 MiB in all, streamed to a private spool
  file instead of held in memory.
- VS Code citations are at 661626d0, the agent host server 1.148.0 the live
  job pins (ghcp_ahp_live_host_pin.json).
- Approvals: deny only a chat/toolCallReady that carries confirmationTitle
  and no ``confirmed`` (codexAgent.ts:4295-4316; 1.148.0 also sends ``_meta``
  and working-directory and environment display fields, which the check
  ignores). Auto-run tools carry ``confirmed: 'not-needed'`` and are left
  alone. A denial is terminal for that tool call
  (agentSideEffects.ts:1914-1928).
- chat/inputRequested is answered with an empty chat/inputCompleted
  (agentSideEffects.ts:1950-1956; 1.148.0 passes the chat channel and the
  response's ``_meta`` along, and still calls ``respondToUserInputRequest``).
- The ledger binding accepts the live outputs object (duck-typed, below).
- The final answer is markdown response parts only, never reasoning.
- The served check also runs while the turn runs: every poll stops on a
  served mismatch, a native thread or turn policy mismatch, an unreadable
  observer, or a Sol request the observer did not see; and each chat/usage
  stops the turn when more than one priced usage report has no checked Sol
  response behind it (``served_sol_response_not_observed``). The mirror check
  runs on every poll and every chat/usage: more than one checked Sol response
  without a priced usage report behind it is unknown spend, so the ledger
  records ``token_ledger_usage_missing`` and the turn stops at once (codex
  reports usage per response only through thread/tokenUsage/updated, and the
  host drops it for an inactive thread or with no current turn), instead of
  waiting for the ledger's usage gap.
- Frames are encoded surrogate-safely: a lone UTF-16 surrogate (the host cuts
  long command output with String.slice) is kept as a JSON escape, never an
  encoding error.

Outputs protocol (implemented by the controller's outputs module):
attributes ``profile`` ("default_policy_unpatched"), ``synthetic`` (bool),
``phase`` and ``error``; methods ``collect_and_seal(transport, sanitize)``,
``refuse(error)``, ``after_termination(host_terminated) -> bool`` and,
optionally, ``summary() -> dict`` for the capture.
"""

from __future__ import annotations

import base64
from dataclasses import asdict, dataclass
import hashlib
import json
import os
from pathlib import Path
import time

from ghcp_ahp_client import BudgetedSessionClient, Limits, NOT_REPORTED, OVERSHOOT, _identifier
from ghcp_ahp_probe import DESIRED_MODEL, Refused, save_json
from ghcp_ahp_live_served import SOL_NOT_OBSERVED, ServedSettings
from ghcp_ahp_live_transport import DENIAL_REASON, EMPTY_INPUT_RESPONSE

SCHEMA = "ghcp-ahp-live-capture-v1"
PROFILE = "default_policy_unpatched"
MAX_EVENT_BYTES = 32 * 1024 * 1024
MAX_CAPTURE_BYTES = 512 * 1024 * 1024
SERVED_POLL_SECONDS = 1.0
OUTPUT_METHODS = ("collect_and_seal", "refuse", "after_termination")
WIRE_SPOOL = "wire-spool.jsonl"
# Reasons that end THIS task only; the controller treats every other stop
# reason (transport, integrity, ledger usage, served settings, ...) as systemic.
TASK_SPECIFIC_REASONS = frozenset({
    "time_limit_reached", "tool_limit_reached", "turn_limit_reached", "approval_denial_limit",
    "user_input_limit", "autonomous_work_refused", "additional_chat_refused", "token_ledger_task_limit"})
# Priced usage reports allowed ahead of the checked Sol responses: the report
# can arrive before the observer file is polled, never two of them.
UNCHECKED_USAGE_ALLOWANCE = 1
# Checked Sol responses allowed ahead of the priced usage reports: the observer
# sees response.completed before codex reports its usage, never two of them.
UNPRICED_RESPONSE_ALLOWANCE = 1
USAGE_MISSING = "token_ledger_usage_missing"


def encode_json(value, **options):
    """UTF-8 JSON; a lone surrogate falls back to an ASCII escape instead of failing."""
    options.setdefault("allow_nan", False)
    try:
        return json.dumps(value, ensure_ascii=False, **options).encode()
    except UnicodeEncodeError:
        return json.dumps(value, ensure_ascii=True, **options).encode()


def _encoded(value):
    return encode_json(value, separators=(",", ":"))


def text_safe(text):
    """Text for a UTF-8 file: lone surrogates become U+FFFD; valid text is unchanged."""
    return text.encode("utf-16", "surrogatepass").decode("utf-16", "replace")


def without_lone_surrogates(value):
    """The same JSON value with every lone surrogate in a string replaced by U+FFFD."""
    if isinstance(value, str):
        return text_safe(value)
    if isinstance(value, list):
        return [without_lone_surrogates(item) for item in value]
    if isinstance(value, dict):
        return {without_lone_surrogates(key): without_lone_surrogates(item) for key, item in value.items()}
    return value


@dataclass(frozen=True)
class TaskLimits:
    turns: int = 1
    tool_calls: int = 256
    seconds: int = 1800
    denials: int = 8
    user_inputs: int = 3

    def __post_init__(self):
        # Tests may tighten these limits, never relax the plan's values.
        if any(type(value) is not int or not minimum <= value <= maximum for value, minimum, maximum in
               ((self.turns, 1, 1), (self.tool_calls, 1, 256), (self.seconds, 1, 1800),
                (self.denials, 0, 8), (self.user_inputs, 0, 3))):
            raise Refused("invalid_client_limits")


class LiveTaskClient(BudgetedSessionClient):
    def __init__(self, transport, session, chat, *, authenticated, spool, outputs, token_ledger, task_id,
                 limits=TaskLimits(), served=None, clock=time.monotonic, credential=None):
        if type(limits) is not TaskLimits:
            raise Refused("invalid_client_limits")
        spool = Path(spool)
        if (not spool.is_absolute() or not spool.is_dir() or ".." in spool.parts
                or any(part.is_symlink() for part in (spool, *spool.parents))):
            raise Refused("live_capture_spool_refused")
        # The base binding check accepts only its own OutputCollection type;
        # bind the live outputs after it (see _ledger below).
        super().__init__(transport, session, chat, authenticated=authenticated, limits=Limits(),
                         clock=clock, credential=credential, finish_admitted_turn=True,
                         token_ledger=token_ledger, task_id=task_id)
        self.limits = limits
        self.output_collection = outputs
        self.served = served if served is not None else ServedSettings()
        if not isinstance(self.served, ServedSettings):
            raise Refused("live_served_binding_refused")
        self._ledger()  # Fail before any work (or file) when the binding is wrong.
        self.spool_path = spool / WIRE_SPOOL
        self.spool = os.fdopen(os.open(self.spool_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb")
        self.frames = 0
        self.markdown_parts = []
        self.denied, self.answered_inputs = [], []
        self.served_polled = None
        self.surrogate_frames = 0

    # --- bindings -----------------------------------------------------------
    def _ledger(self):
        from ghcp_ahp_token_ledger import TokenLedger
        if self.token_ledger is None:
            raise Refused("token_budget_required")
        outputs = self.output_collection
        if (type(self.token_ledger) is not TokenLedger or self.task_id not in self.token_ledger.tasks
                or self.token_ledger.profile != PROFILE or outputs is None
                or getattr(outputs, "profile", None) != self.token_ledger.profile
                or getattr(outputs, "synthetic", None) is not self.token_ledger.synthetic
                or not all(callable(getattr(outputs, name, None)) for name in OUTPUT_METHODS)):
            raise Refused("token_ledger_binding_refused")
        return self.token_ledger

    def _attest_first_turn(self):
        # Replaced by the served-settings check; see the module docstring.
        return None

    # --- capture ------------------------------------------------------------
    def _record(self, direction, message):
        raw = _encoded(message)
        if len(raw) > MAX_EVENT_BYTES or self.bytes + len(raw) > MAX_CAPTURE_BYTES:
            raise Refused("capture_size_limit")
        self.bytes += len(raw)
        self.frames += 1
        head = _encoded({"direction": direction, "after_stop": self.status != "open",
                         "elapsed_seconds": self.clock() - self.started})
        line = head[:-1] + b',"message":' + raw + b"}\n"  # Encode a large message once.
        try:
            self.spool.write(line)
        except (OSError, ValueError):
            raise Refused("capture_spool_refused") from None

    def accept(self, message):
        """The base accept, after making the frame encodable.

        The base client encodes every action envelope as strict UTF-8 for its
        replay check (ghcp_ahp_client._encoded), so a lone surrogate would be
        an integrity stop. Replace it with U+FFFD first, the same way for a
        replay, and count the frame.
        """
        try:
            json.dumps(message, ensure_ascii=False).encode()
        except UnicodeEncodeError:
            message = without_lone_surrogates(message)
            self.surrogate_frames += 1
        except (TypeError, ValueError):
            pass  # The base accept refuses it.
        return super().accept(message)

    # --- limits and checks --------------------------------------------------
    def send_turn(self, turn_id, text):
        with self.lock:
            # TaskLimits.seconds counts from the turn, not from client creation.
            if self.status == "open" and not self.turns:
                self.started = self.clock()
            return super().send_turn(turn_id, text)

    def _check(self):
        if not super()._check():
            return False
        now = self.clock()
        if self.served_polled is None or now - self.served_polled >= SERVED_POLL_SECONDS:
            self.served_polled = now
            try:
                reason = self.served.poll()
            except Exception:
                reason = "served_settings_unreadable"
            if not reason:
                reason = self._unpriced_responses()
            if reason:
                self._stop(reason)
        return self.status == "open"

    def finish(self):
        with self.lock:
            if self._check():
                complete = bool(self.completed) and not self.active and not self.history_pending
                if complete:
                    try:
                        reasons = self.served.final_reasons()
                    except Exception:
                        reasons = ["served_settings_unreadable"]
                    if reasons:
                        self._stop(ServedSettings.stop_code(reasons))
                        return
                    # By turn completion codex has reported usage for every response
                    # (thread/tokenUsage/updated comes before turn/completed), so the
                    # in-turn allowance of one unpriced response no longer applies.
                    if len(self.served.sol_responses) > self._priced():
                        try:
                            self.token_ledger.fail(self.task_id, USAGE_MISSING)
                        except (Refused, OSError):
                            pass  # The stop path then records the ledger persistence failure.
                        self._stop(USAGE_MISSING)
                        return
                self._stop("completed" if complete else "incomplete_transcript", completed=complete)

    # --- events -------------------------------------------------------------
    def _respond(self, action):
        message = self._dispatch(action)
        self._record("client_response", message)
        try:
            self.transport.send(message, timeout=1.0)
        except Exception:
            raise Refused("client_send_refused") from None

    def _action(self, channel, action):
        kind = action.get("type", "")
        super()._action(channel, action)
        if self.status != "open" or channel != self.chat:
            return
        if kind == "chat/turnStarted":
            # Poll at the next check, not a second later: the host may restart the
            # native thread at the first send (codexAgent.ts:6552-6559).
            self.served_polled = None
        elif kind == "chat/usage":
            self.served.observe_usage(action.get("usage"))
            reason = self.served.poll() or self._unchecked_usage() or self._unpriced_responses()
            if reason:
                self._stop(reason)
        elif kind == "chat/responsePart":
            part = action.get("part", {})
            if part.get("kind") == "markdown":
                key = (_identifier(action["turnId"]), _identifier(part["id"]))
                if key not in self.markdown_parts:
                    self.markdown_parts.append(key)
        elif kind == "chat/toolCallReady" and "confirmationTitle" in action and "confirmed" not in action:
            if len(self.denied) >= self.limits.denials:
                self._stop("approval_denial_limit")
                return
            self.denied.append({"turn_id": action["turnId"], "tool_call_id": action["toolCallId"],
                                "confirmation_title": action["confirmationTitle"]})
            self._respond({"type": "chat/toolCallConfirmed", "turnId": action["turnId"],
                           "toolCallId": action["toolCallId"], "approved": False, "reason": DENIAL_REASON})
        elif kind == "chat/inputRequested":
            request = action.get("request")
            identifier = request.get("id") if isinstance(request, dict) else None
            if not isinstance(identifier, str) or not identifier:
                raise Refused("live_input_request_invalid")
            if len(self.answered_inputs) >= self.limits.user_inputs:
                self._stop("user_input_limit")
                return
            self.answered_inputs.append({"request_id": identifier,
                                         "questions": len(request.get("questions") or [])})
            self._respond({"type": "chat/inputCompleted", "requestId": identifier,
                           "response": EMPTY_INPUT_RESPONSE, "answers": {}})

    def _priced(self):
        rows = self.token_ledger.tasks[self.task_id]["usage_events"]
        return sum(not row["pricing"]["duplicate"] for row in rows)

    def _unchecked_usage(self):
        """Stop when priced usage runs ahead of the Sol responses the observer checked."""
        if self._priced() > len(self.served.sol_responses) + UNCHECKED_USAGE_ALLOWANCE:
            return SOL_NOT_OBSERVED
        return None

    def _unpriced_responses(self):
        """The mirror check: Sol responses the observer saw complete but the ledger never priced."""
        if len(self.served.sol_responses) > self._priced() + UNPRICED_RESPONSE_ALLOWANCE:
            try:
                self.token_ledger.fail(self.task_id, USAGE_MISSING)
            except (Refused, OSError):
                pass  # The stop path then records the ledger persistence failure.
            return USAGE_MISSING
        return None

    # --- results ------------------------------------------------------------
    def markdown_text(self):
        return [{"turn_id": turn, "part_id": part, "text": self.text.get((turn, part), "")}
                for turn, part in self.markdown_parts]

    def final_answer(self):
        """The last markdown part of the turn; reasoning is never included."""
        parts = self.markdown_text()
        return parts[-1]["text"] if parts else ""

    def capture(self, path, *, workspace=None, baseline=None):
        """Redacted summary JSON plus a redacted wire JSONL next to it."""
        with self.lock:
            if self.status == "open" or self.cleanup["host_terminated"] is not True:
                raise Refused("capture_host_not_stopped")
            if workspace is not None or baseline is not None:
                raise Refused("output_legacy_fallback_refused")
            path = Path(path)
            wire_path = path.with_name(path.stem + "-wire.jsonl")
            self.spool.flush()
            os.fsync(self.spool.fileno())
            self.spool.close()
            # Split deltas can spell a secret only when joined; then blank
            # every stream string in the affected frames (as the base does).
            unsafe = any(self._safe(text) != text for text in self.text.values())
            total = hashlib.sha256()
            size = 0
            with open(self.spool_path, "rb") as source, os.fdopen(
                    os.open(wire_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as target:
                for line in source:
                    frame = json.loads(line)
                    if unsafe:
                        _blank_stream(frame["message"].get("params", {}).get("action", {}))
                    out = encode_json(self._safe(frame), separators=(",", ":")) + b"\n"
                    total.update(out)
                    size += len(out)
                    target.write(out)
                target.flush()
                os.fsync(target.fileno())
            text = [{"turn_id": key[0], "part_id": key[1], "text": "[REDACTED_STREAM]" if unsafe else value}
                    for key, value in self.text.items()]
            answer = self.final_answer()
            outputs = getattr(self.output_collection, "summary", None)
            result = self._safe({"schema_version": SCHEMA, "status": self.status, "reason_codes": [self.reason],
                "task_id": self.task_id, "gate_ready": False, "limits": asdict(self.limits),
                "elapsed_seconds": self.clock() - self.started, "overshoot_boundary": dict(OVERSHOOT),
                "counts": {"admitted_or_observed_turns": len(self.turns), "observed_turns": len(self.observed_turns),
                           "observed_tool_calls": len(self.tools), "denied_approvals": len(self.denied),
                           "answered_inputs": len(self.answered_inputs), "wire_frames": self.frames,
                           "frames_with_lone_surrogates": self.surrogate_frames,
                           "wire_bytes_unredacted": self.bytes, "model_requests": NOT_REPORTED},
                "requested_model": DESIRED_MODEL, "reported": self.reported, "reported_settings": self.settings,
                "first_turn_attestation": "replaced_by_served_settings_check",
                "served_settings": self.served.report(),
                "approvals_denied": self.denied, "inputs_answered": self.answered_inputs,
                "final_answer": "[REDACTED_STREAM]" if unsafe else text_safe(answer),
                "markdown_parts": [{**row, "text": "[REDACTED_STREAM]"} if unsafe else row for row in self.markdown_text()],
                "transcript": {"wire_file": wire_path.name, "wire_sha256": total.hexdigest(), "wire_bytes": size,
                               "snapshots": self.snapshots, "history": self.history, "text": text},
                "tool_calls": self.tool_events, "commands": self.commands,
                "reported_file_edits": self.files_reported, "cleanup": self.cleanup,
                "outputs": outputs() if callable(outputs) else NOT_REPORTED,
                "capture_boundary": "all_delivered_frames_not_unseen_server_work",
                **self._usage_capture()})
            save_json(path, result)
            return result


def _blank_stream(action):
    kind = action.get("type")
    if kind in {"chat/delta", "chat/reasoning", "chat/toolCallDelta"} and "content" in action:
        action["content"] = "[REDACTED_STREAM]"
    elif kind == "terminal/data":
        action["data"] = "[REDACTED_STREAM]"
    elif kind == "chat/responsePart" and action.get("part", {}).get("kind") in {"markdown", "reasoning"}:
        action["part"]["content"] = "[REDACTED_STREAM]"
