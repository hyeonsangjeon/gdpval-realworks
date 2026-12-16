#!/usr/bin/env python3
"""Offline audit of one Codex rollout JSONL: what the batch path would not account for.

Usage: python3 scripts/codex_rollout_audit.py ROLLOUT.jsonl --target-model MODEL

Prints one JSON report (schema codex-rollout-audit-v1) and reports, without
echoing any prompt, output, argument or tool text:

  * line, response-item and event types outside the known sets;
  * tool calls with no output and outputs with no call, paired by call_id;
  * any "model" value, anywhere in a payload or inside a tool call's
    arguments JSON, other than the target model or a dated form of it
    (target-YYYY-MM-DD); a suffixed sibling such as target-pro or
    target-mini is another model;
  * lines that are not one JSON object.

A ``turn_aborted`` event is a flag, not a finding. The known sets are a floor
taken from today's rollout format: app-server types such as
subAgentActivity or collabAgentToolCall are findings on purpose until a
recorded loopback rollout shows what they carry.

Nothing from the rollout reaches the report verbatim unless it is shaped like
a public name: a model not shaped like gpt-<version>, and a type, tool name,
call id or key outside [A-Za-z0-9_.:/-]{1,64}, appear only as
``withheld:sha256:<16 hex>``.

Lines are split on "\n" only: a JSON writer that does not force ASCII leaves
U+2028, U+2029 and U+0085 raw inside strings, and they do not end a line.

Exit 0: no findings. 1: findings. 2: unreadable, empty or non-UTF-8 input,
input the audit cannot finish on, or a usage error. Standard library only; no
network and no subprocess.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any, Iterable

SCHEMA = "codex-rollout-audit-v1"
KNOWN_LINE_TYPES = frozenset({"session_meta", "response_item", "event_msg", "turn_context", "compacted"})
KNOWN_ITEM_TYPES = frozenset({
    "message", "reasoning", "function_call", "function_call_output", "custom_tool_call",
    "custom_tool_call_output", "local_shell_call", "web_search_call",
})
KNOWN_EVENT_TYPES = frozenset({
    "task_started", "task_complete", "token_count", "user_message", "agent_message", "agent_reasoning",
    "agent_reasoning_raw_content", "turn_aborted", "context_compacted", "entered_review_mode",
    "exited_review_mode", "error", "stream_error",
})
#: A call item type -> the output item type that answers it, by call_id.
OUTPUT_FOR = {
    "function_call": "function_call_output",
    "local_shell_call": "function_call_output",
    "custom_tool_call": "custom_tool_call_output",
}
OUTPUT_TYPES = frozenset(OUTPUT_FOR.values())
PUBLIC_MODEL = re.compile(r"gpt-[0-9][0-9a-z.-]*")
PUBLIC_NAME = re.compile(r"[A-Za-z0-9_.:/-]{1,64}")
FINDING_KEYS = ("malformed_lines", "unknown_line_types", "unknown_item_types", "unknown_event_types",
                "unpaired_calls", "orphan_outputs", "other_models")


def _withheld(text: str) -> str:
    return "withheld:sha256:" + hashlib.sha256(text.encode("utf-8", "surrogatepass")).hexdigest()[:16]


def _name(value: Any) -> str:
    """A type, tool name, call id or key, or its withheld digest."""
    if not isinstance(value, str):
        return f"non-string:{type(value).__name__}"
    return value if PUBLIC_NAME.fullmatch(value) else _withheld(value)


def _model(value: str) -> str:
    return value if PUBLIC_MODEL.fullmatch(value) else _withheld(value)


def _models(node: Any, where: str, found: list[tuple[str, str]]) -> None:
    """Every string under a ``model`` key, with its key path."""
    if isinstance(node, dict):
        for key, value in node.items():
            path = f"{where}.{_name(key)}"
            if key == "model" and isinstance(value, str):
                found.append((path, value))
            else:
                _models(value, path, found)
    elif isinstance(node, list):
        for index, value in enumerate(node):
            _models(value, f"{where}[{index}]", found)


def _is_target(model: str, target: str) -> bool:
    """The target model itself or a dated form of it; never a suffixed sibling."""
    return re.fullmatch(re.escape(target) + r"(-\d{4}-\d{2}-\d{2})?", model) is not None


def audit(lines: Iterable[str], target: str) -> dict[str, Any]:
    """The report for one rollout's lines."""
    target = target.strip().lower()
    report: dict[str, Any] = {
        "schema": SCHEMA, "target_model": _model(target), "lines": 0, "malformed_lines": [],
        "unknown_line_types": Counter(), "unknown_item_types": Counter(), "unknown_event_types": Counter(),
        "unpaired_calls": [], "orphan_outputs": [], "other_models": [], "models_seen": Counter(),
        "turn_aborted": False,
    }
    calls: dict[str, tuple[str, Any, int]] = {}
    outputs: dict[str, tuple[str, int]] = {}
    for number, raw in enumerate(lines, 1):
        if not raw.strip():
            continue
        report["lines"] += 1
        try:
            line = json.loads(raw)
        except (ValueError, RecursionError):
            line = None
        if not isinstance(line, dict):
            report["malformed_lines"].append(number)
            continue
        kind = line.get("type")
        if kind not in KNOWN_LINE_TYPES:
            report["unknown_line_types"][_name(kind)] += 1
            continue
        payload = line.get("payload")
        payload = payload if isinstance(payload, dict) else {}
        found: list[tuple[str, str]] = []
        _models(payload, f"{kind}.payload", found)
        if kind == "response_item":
            item = payload.get("type")
            if item not in KNOWN_ITEM_TYPES:
                report["unknown_item_types"][_name(item)] += 1
            call_id = payload.get("call_id")
            if item in OUTPUT_FOR and isinstance(call_id, str):
                calls[call_id] = (item, payload.get("name"), number)
                arguments = payload.get("arguments")
                if isinstance(arguments, str):
                    try:
                        _models(json.loads(arguments), f"{item}.arguments", found)
                    except (ValueError, RecursionError):
                        pass
            elif item in OUTPUT_TYPES and isinstance(call_id, str):
                outputs[call_id] = (item, number)
        elif kind == "event_msg":
            event = payload.get("type")
            if event not in KNOWN_EVENT_TYPES:
                report["unknown_event_types"][_name(event)] += 1
            if event == "turn_aborted":
                report["turn_aborted"] = True
        for where, model in found:
            normalized = model.strip().lower()
            report["models_seen"][_model(normalized)] += 1
            if not _is_target(normalized, target):
                report["other_models"].append({"line": number, "where": where, "model": _model(normalized)})
    for call_id, (item, name, number) in calls.items():
        answered = outputs.get(call_id)
        if answered is None or answered[0] != OUTPUT_FOR[item]:
            report["unpaired_calls"].append({"line": number, "type": item,
                                             "name": _name(name) if isinstance(name, str) else None,
                                             "call_id": _name(call_id)})
    for call_id, (item, number) in outputs.items():
        if call_id not in calls:
            report["orphan_outputs"].append({"line": number, "type": item, "call_id": _name(call_id)})
    for key in ("unknown_line_types", "unknown_item_types", "unknown_event_types", "models_seen"):
        report[key] = dict(sorted(report[key].items()))
    report["findings"] = sum(len(report[key]) for key in FINDING_KEYS)
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Audit one Codex rollout JSONL offline.")
    parser.add_argument("rollout", type=Path)
    parser.add_argument("--target-model", required=True)
    args = parser.parse_args(argv)
    if not args.target_model.strip():
        parser.error("--target-model is empty")
    try:
        # Not splitlines(): that also ends a line at U+2028, U+2029 and U+0085.
        lines = args.rollout.read_bytes().decode("utf-8").split("\n")
    except (OSError, UnicodeDecodeError):
        print(json.dumps({"schema": SCHEMA, "error": "unreadable"}, sort_keys=True))
        return 2
    if not any(line.strip() for line in lines):
        print(json.dumps({"schema": SCHEMA, "error": "empty"}, sort_keys=True))
        return 2
    try:
        report = audit(lines, args.target_model)
    except Exception:  # noqa: BLE001 - no traceback: it could quote the rollout
        print(json.dumps({"schema": SCHEMA, "error": "unreadable"}, sort_keys=True))
        return 2
    print(json.dumps(report, sort_keys=True, indent=2))
    return 1 if report["findings"] else 0


if __name__ == "__main__":
    sys.exit(main())
