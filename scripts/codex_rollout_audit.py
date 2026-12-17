#!/usr/bin/env python3
"""Audit Codex 0.147.0 rollout files for models and sub-agent use, record-only.

A rollout (``CODEX_HOME/sessions/**/rollout-*.jsonl``) is the one place a
batch or diagnostic process can read what a Codex thread did after the fact.
This script reads its structured fields only and answers two questions:

* did any structured field name a model other than ``--model``; and
* did the thread use sub-agents, tool search or compaction.

The vocabulary below was enumerated from every real rollout of the S3
loopback (Codex 0.147.0, 2026-12-17): seven top-level line types, the
response items and the event messages listed in ``RESPONSE_ITEMS`` and
``EVENTS``. ``reasoning`` (and the ``agent_reasoning`` event a reasoning
summary writes, seen when the real binary replays one in the gated native
loopback) is in the protocol and appears in real paid runs;
``turn_aborted`` is known but reported as a finding. Anything else is an
unknown type, and an unknown type fails the audit, because a line this script
cannot read could carry a model it would then miss.

Where a model can appear (structured fields only; free text is never read):

* ``turn_context.payload.model`` and ``.collaboration_mode.settings.model``;
* ``world_state.payload.state.model``, ``.collaboration_mode.model`` and
  ``.personality.model``;
* the ``model`` key of the JSON arguments of a ``collaboration.*`` or
  ``multi_agent_v1.*`` function call (spawn_agent's requested model).

A refusal such as "Unknown model `gpt-5.6-sol` for spawn_agent" is tool
output text, not a use of that model, and is not read. A spawn that *asks*
for another model still fails the audit: the request is in a structured
field.

Findings (counted, never failing on their own): every ``collaboration.*`` and
``multi_agent_v1.*`` call, a child thread (``session_meta.payload.source``
names ``subagent``), ``sub_agent_activity`` events,
``inter_agent_communication_metadata`` lines, compaction (``compacted`` lines
and ``context_compacted`` events), tool search and aborted turns.

Exit codes: 0 when at least one line was read, only ``--model`` is seen and
every line is known; 1 for another model in any structured field, an unknown
type, or a call without its output (or the reverse); 2 for unreadable input
(a file, a line, a type, payload type or namespace that is present but is
not a string, or a ``payload``, ``state``, ``collaboration_mode``,
``settings`` or ``personality`` that is present but is not an object or
null), for no file at all (``no_rollout_files``) and for files that hold no
line (``no_lines_read``), since an audit of nothing proves nothing. The
output holds counts, type names and allowlisted model slugs only, never
rollout text. A finding key is ``<namespace>.<tool>`` only for a
tool name of ``[a-z0-9_]{1,48}``; any other name is counted as
``<namespace>.other_call``, so every key matches ``[a-z0-9_.]{1,64}``, which
is what the diagnostic workflow's leak check admits.

Stdlib only, so it can be loaded by file path from batch-runner.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any, Iterable

SCHEMA = "codex-rollout-audit-v2"
DEFAULT_MODEL = "gpt-6-astra"
TOP_LEVEL = frozenset({
    "session_meta", "turn_context", "world_state", "response_item", "event_msg",
    "inter_agent_communication_metadata", "compacted",
})
RESPONSE_ITEMS = frozenset({
    "message", "function_call", "function_call_output", "custom_tool_call", "custom_tool_call_output",
    "tool_search_call", "tool_search_output", "agent_message", "reasoning",
})
EVENTS = frozenset({
    "task_started", "task_complete", "user_message", "agent_message", "token_count", "patch_apply_end",
    "sub_agent_activity", "context_compacted", "turn_aborted", "agent_reasoning",
})
#: Function-call namespaces that drive sub-agents (v2 and v1).
COLLABORATION_NAMESPACES = frozenset({"collaboration", "multi_agent_v1"})
#: Model slugs the output may name; any other value is only counted.
SLUGS = ("gpt-6-astra", "gpt-5.6-sol", "gpt-5.5", "gpt-5.4", "gpt-5.4-mini", "codex-auto-review")
#: call kind -> output kind, paired by call_id within one file.
_PAIRS = {"function_call": "function_call_output", "custom_tool_call": "custom_tool_call_output",
          "tool_search_call": "tool_search_output"}
_OUTPUTS = {output: call for call, output in _PAIRS.items()}
_NAME = re.compile(r"[A-Za-z0-9_.:-]{1,64}\Z")
#: A collaboration tool name a finding key may carry (see the exit codes).
_TOOL_NAME = re.compile(r"[a-z0-9_]{1,48}\Z")


class Unreadable(ValueError):
    """A file or line this audit cannot read; exit 2."""


def _name(value: Any) -> str:
    """A type or tool name safe to print, or a placeholder."""
    return value if isinstance(value, str) and _NAME.fullmatch(value) else "<unnamed>"


def _tool_name(value: Any) -> str:
    """A collaboration tool name for a finding key, or ``other_call``."""
    return value if isinstance(value, str) and _TOOL_NAME.fullmatch(value) else "other_call"


def _kind(value: Any) -> str | None:
    """A type or namespace field: a string, or absent; anything else is unreadable."""
    if value is None or isinstance(value, str):
        return value
    raise Unreadable("a type or namespace field is not a string")


def _mapping(value: Any) -> dict:
    """A field that may be a string by design (``session_meta.payload.source``)."""
    return value if isinstance(value, dict) else {}


def _object(value: Any) -> dict:
    """A payload or a field that carries a model: an object, or absent.

    JSON null counts as absent (it carries nothing); any other value is
    unreadable, because a model inside it would never be checked.
    """
    if value is None:
        return {}
    if isinstance(value, dict):
        return value
    raise Unreadable("a payload or model-bearing field is not an object")


class _Audit:
    def __init__(self, model: str) -> None:
        self.model = model
        self.files = 0
        self.lines = 0
        self.types: Counter[str] = Counter()
        self.payload_types: Counter[str] = Counter()
        self.unknown: Counter[str] = Counter()
        self.findings: Counter[str] = Counter()
        self.seen: Counter[str] = Counter()
        self.unrecognised = 0
        self.other_model_fields = 0
        self.unpaired = 0
        self.unreadable_arguments = 0

    def model_field(self, value: Any) -> None:
        if value is None:
            return
        if isinstance(value, str) and value in SLUGS:
            self.seen[value] += 1
        else:
            self.unrecognised += 1
        if value != self.model:
            self.other_model_fields += 1

    def file(self, data: bytes) -> None:
        self.files += 1
        open_calls: dict[tuple[str, str], int] = {}
        # Split on b"\n" only: a JSON string may hold U+2028 and friends,
        # which str.splitlines() would treat as line ends.
        for raw in data.split(b"\n"):
            if not raw.strip():
                continue
            try:
                line = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, ValueError, RecursionError):
                raise Unreadable("a line is not JSON") from None
            if not isinstance(line, dict):
                raise Unreadable("a line is not a JSON object")
            self.lines += 1
            self.line(line, open_calls)
        self.unpaired += sum(open_calls.values())

    def line(self, line: dict, open_calls: dict[tuple[str, str], int]) -> None:
        kind = _kind(line.get("type"))
        if kind not in TOP_LEVEL:
            self.unknown[_name(kind)] += 1
            return
        self.types[kind] += 1
        payload = _object(line.get("payload"))
        if kind == "session_meta":
            if "subagent" in _mapping(payload.get("source")):
                self.findings["child_thread"] += 1
        elif kind == "turn_context":
            self.model_field(payload.get("model"))
            self.model_field(_object(_object(payload.get("collaboration_mode")).get("settings")).get("model"))
        elif kind == "world_state":
            state = _object(payload.get("state"))
            self.model_field(state.get("model"))
            self.model_field(_object(state.get("collaboration_mode")).get("model"))
            self.model_field(_object(state.get("personality")).get("model"))
        elif kind == "inter_agent_communication_metadata":
            self.findings["inter_agent_communication"] += 1
        elif kind == "compacted":
            self.findings["compaction"] += 1
        elif kind == "response_item":
            self.response_item(payload, open_calls)
        elif kind == "event_msg":
            self.event(payload)

    def response_item(self, payload: dict, open_calls: dict[tuple[str, str], int]) -> None:
        item = _kind(payload.get("type"))
        if item not in RESPONSE_ITEMS:
            self.unknown["response_item." + _name(item)] += 1
            return
        self.payload_types["response_item." + item] += 1
        call_id = payload.get("call_id")
        if item in _PAIRS:
            key = (item, call_id if isinstance(call_id, str) else "")
            open_calls[key] = open_calls.get(key, 0) + 1
        elif item in _OUTPUTS:
            key = (_OUTPUTS[item], call_id if isinstance(call_id, str) else "")
            if open_calls.get(key):
                open_calls[key] -= 1
            else:
                self.unpaired += 1
        if item == "tool_search_call":
            self.findings["tool_search"] += 1
        namespace = _kind(payload.get("namespace")) if item == "function_call" else None
        if namespace in COLLABORATION_NAMESPACES:
            self.findings[f"{namespace}.{_tool_name(payload.get('name'))}"] += 1
            try:
                arguments = json.loads(payload.get("arguments"))
            except (TypeError, ValueError, RecursionError):
                self.unreadable_arguments += 1
                return
            if not isinstance(arguments, dict):
                self.unreadable_arguments += 1
                return
            self.model_field(arguments.get("model"))

    def event(self, payload: dict) -> None:
        event = _kind(payload.get("type"))
        if event not in EVENTS:
            self.unknown["event_msg." + _name(event)] += 1
            return
        self.payload_types["event_msg." + event] += 1
        if event == "sub_agent_activity":
            self.findings["sub_agent_activity"] += 1
        elif event == "context_compacted":
            self.findings["compaction"] += 1
        elif event == "turn_aborted":
            self.findings["turn_aborted"] += 1

    def result(self, *, unreadable: bool = False) -> dict[str, Any]:
        reasons = []
        if unreadable:
            reasons.append("unreadable_input")
        elif not self.files:
            reasons.append("no_rollout_files")
        elif not self.lines:
            reasons.append("no_lines_read")
        if self.other_model_fields:
            reasons.append("other_model")
        if self.unknown:
            reasons.append("unknown_type")
        if self.unpaired:
            reasons.append("unpaired_call")
        if self.unreadable_arguments:
            reasons.append("unreadable_collaboration_arguments")
        exit_code = 2 if unreadable or not self.files or not self.lines else (1 if reasons else 0)
        return {
            "schema": SCHEMA,
            "model": self.model if self.model in SLUGS else "<unlisted>",
            "exit": exit_code,
            "reasons": reasons,
            "files": self.files,
            "lines": self.lines,
            "types": dict(sorted(self.types.items())),
            "payload_types": dict(sorted(self.payload_types.items())),
            "unknown_types": dict(sorted(self.unknown.items())),
            "models": {"seen": dict(sorted(self.seen.items())), "unrecognised": self.unrecognised},
            "other_model_fields": self.other_model_fields,
            "unpaired_calls": self.unpaired,
            "findings": dict(sorted(self.findings.items())),
        }


def audit(paths: Iterable[Path | str], *, model: str = DEFAULT_MODEL) -> dict[str, Any]:
    """Audit rollout files; the result's ``exit`` is the CLI's exit code."""
    state = _Audit(model)
    try:
        for path in paths:
            try:
                data = Path(path).read_bytes()
            except OSError:
                raise Unreadable("a file cannot be read") from None
            state.file(data)
    except Unreadable:
        return state.result(unreadable=True)
    return state.result()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Audit Codex rollout files (record-only).")
    parser.add_argument("--model", default=DEFAULT_MODEL, help="the only model the rollouts may name")
    parser.add_argument("files", nargs="+", metavar="FILE", help="rollout-*.jsonl files")
    args = parser.parse_args(argv)
    result = audit(args.files, model=args.model)
    print(json.dumps(result, sort_keys=True, indent=2))
    return result["exit"]


if __name__ == "__main__":  # pragma: no cover - entry point
    sys.exit(main())
