"""scripts/codex_rollout_audit.py: what a Codex rollout carries that the batch path would not account for.

Offline: two committed fixtures, the module loaded by path and the CLI run
isolated (``python -I``). The dirty fixture carries a canary in a type name,
a model name, message text and tool arguments; none of it may reach the
report.
"""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT = REPO_ROOT / "scripts" / "codex_rollout_audit.py"
FIXTURES = Path(__file__).resolve().parent / "fixtures"
CLEAN = FIXTURES / "codex-rollout-clean.jsonl"
DIRTY = FIXTURES / "codex-rollout-dirty.jsonl"
CANARY = "CANARY-ROLLOUT-7f3a"
TARGET = "gpt-6-astra"


def _module():
    spec = importlib.util.spec_from_file_location("codex_rollout_audit", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _cli(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, "-I", str(SCRIPT), *args], capture_output=True, text=True, timeout=60)


def _report(path: Path, target: str = TARGET) -> tuple[int, dict]:
    result = _cli(str(path), "--target-model", target)
    return result.returncode, json.loads(result.stdout)


def test_a_clean_rollout_has_no_findings():
    code, report = _report(CLEAN)
    assert code == 0
    assert report["schema"] == "codex-rollout-audit-v1" and report["findings"] == 0
    assert report["models_seen"] == {TARGET: 1}
    assert report["lines"] == 10 and report["turn_aborted"] is False
    for key in ("malformed_lines", "unpaired_calls", "orphan_outputs", "other_models"):
        assert report[key] == [], key
    for key in ("unknown_line_types", "unknown_item_types", "unknown_event_types"):
        assert report[key] == {}, key


def test_a_dirty_rollout_reports_each_kind():
    module = _module()
    code, report = _report(DIRTY)
    assert code == 1
    withheld_event = module._withheld(f"{CANARY} event")
    withheld_model = module._withheld(f"{CANARY}-model".lower())
    assert report["unknown_line_types"] == {"mystery_line": 1}
    assert report["unknown_item_types"] == {"subAgentActivity": 1}
    assert report["unknown_event_types"] == {withheld_event: 1}
    assert report["unpaired_calls"] == [{"line": 5, "type": "function_call", "name": "shell", "call_id": "call_a"}]
    assert report["orphan_outputs"] == [{"line": 6, "type": "function_call_output", "call_id": "call_orphan"}]
    assert report["other_models"] == [
        {"line": 7, "where": "turn_context.payload.model", "model": "gpt-5.6-sol"},
        {"line": 8, "where": "function_call.arguments.model", "model": "gpt-6.2-astra"},
        {"line": 10, "where": "turn_context.payload.model", "model": withheld_model},
    ]
    assert report["models_seen"] == {"gpt-5.6-sol": 1, "gpt-6.2-astra": 1, withheld_model: 1}
    assert report["malformed_lines"] == [11]
    assert report["turn_aborted"] is True  # a flag, not a finding
    assert report["lines"] == 13
    assert report["findings"] == 9


@pytest.mark.parametrize("path", [CLEAN, DIRTY], ids=["clean", "dirty"])
def test_nothing_from_the_rollout_is_echoed(path):
    assert CANARY in DIRTY.read_text(encoding="utf-8")
    result = _cli(str(path), "--target-model", TARGET)
    assert CANARY not in result.stdout and CANARY not in result.stderr
    assert CANARY.lower() not in result.stdout.lower()


def test_names_that_are_not_shaped_like_public_ones_are_withheld():
    module = _module()
    lines = [
        json.dumps({"type": "response_item", "payload": {
            "type": "function_call", "name": "a tool name with spaces", "call_id": "id with spaces",
            "arguments": json.dumps({"nested key with spaces": {"model": "gpt-5.4"}})}}),
    ]
    report = module.audit(lines, TARGET)
    (unpaired,) = report["unpaired_calls"]
    assert unpaired["name"].startswith("withheld:sha256:") and unpaired["call_id"].startswith("withheld:sha256:")
    (other,) = report["other_models"]
    segment = module._withheld("nested key with spaces")
    assert other == {"line": 1, "where": f"function_call.arguments.{segment}.model", "model": "gpt-5.4"}
    assert "spaces" not in json.dumps(report)


def test_unreadable_or_empty_input_exits_2(tmp_path):
    empty = tmp_path / "empty.jsonl"
    empty.write_text("\n\n", encoding="utf-8")
    binary = tmp_path / "binary.jsonl"
    binary.write_bytes(b'{"type": "event_msg", "payload": {"type": "\xff\xfe"}}\n')
    for path in (tmp_path / "missing.jsonl", empty, binary):
        assert _cli(str(path), "--target-model", TARGET).returncode == 2, path.name
    assert _cli(str(CLEAN)).returncode == 2
    assert _cli(str(CLEAN), "--target-model", " ").returncode == 2


def test_a_dated_target_counts_as_the_target(tmp_path):
    rollout = tmp_path / "dated.jsonl"
    rollout.write_text(json.dumps({"type": "turn_context", "payload": {"model": "gpt-6-astra-2026-09-03"}}) + "\n",
                       encoding="utf-8")
    code, report = _report(rollout)
    assert code == 0 and report["other_models"] == []
    assert report["models_seen"] == {"gpt-6-astra-2026-09-03": 1}
    # A different model that only shares the prefix's letters is not the target.
    rollout.write_text(json.dumps({"type": "turn_context", "payload": {"model": "gpt-6-astral"}}) + "\n",
                       encoding="utf-8")
    code, report = _report(rollout)
    assert code == 1 and [row["model"] for row in report["other_models"]] == ["gpt-6-astral"]


@pytest.mark.parametrize("target, sibling", [
    ("gpt-6-astra", "gpt-6-astra-pro"),
    ("gpt-6-astra", "gpt-6-astra-mini"),
    ("gpt-6-astra", "gpt-6-astra-2026-09"),
    ("gpt-5.4", "gpt-5.4-mini"),
])
def test_a_suffixed_sibling_is_another_model(tmp_path, target, sibling):
    # A sub-agent override in a tool call's arguments is what the scan is for;
    # the sibling bills at rates the batch path does not book.
    lines = CLEAN.read_text(encoding="utf-8").replace('"gpt-6-astra"', json.dumps(target)).split("\n")
    call = json.loads(lines[4])
    call["payload"]["arguments"] = json.dumps({"model": sibling})
    lines[4] = json.dumps(call)
    rollout = tmp_path / "sibling.jsonl"
    rollout.write_text("\n".join(lines), encoding="utf-8")
    code, report = _report(rollout, target)
    assert code == 1
    assert report["other_models"] == [{"line": 5, "where": "function_call.arguments.model", "model": sibling}]
    assert report["models_seen"] == {target: 1, sibling: 1}
    assert report["findings"] == 1


@pytest.mark.parametrize("separator", ["\u2028", "\u2029", "\u0085"])
def test_a_raw_line_separator_inside_a_string_does_not_end_the_line(tmp_path, separator):
    # serde_json escapes only control characters below U+0020, the quote and
    # the backslash: these three reach the rollout raw.
    lines = CLEAN.read_text(encoding="utf-8").split("\n")
    message = json.loads(lines[2])
    message["payload"]["content"][0]["text"] = f"Write{separator}the memo."
    lines[2] = json.dumps(message, ensure_ascii=False)
    call = json.loads(lines[4])
    call["payload"]["arguments"] = json.dumps({"command": [f"ls{separator}-a"]}, ensure_ascii=False)
    lines[4] = json.dumps(call, ensure_ascii=False)
    rollout = tmp_path / "separator.jsonl"
    rollout.write_text("\n".join(lines), encoding="utf-8")
    assert rollout.read_text(encoding="utf-8").count(separator) == 2
    code, report = _report(rollout)
    assert code == 0 and report["findings"] == 0
    assert report["lines"] == 10
    assert report["malformed_lines"] == [] and report["orphan_outputs"] == [] and report["unpaired_calls"] == []


def test_a_crlf_rollout_reads_like_a_lf_one(tmp_path):
    rollout = tmp_path / "crlf.jsonl"
    rollout.write_bytes(CLEAN.read_bytes().replace(b"\n", b"\r\n"))
    code, report = _report(rollout)
    assert code == 0 and report["lines"] == 10 and report["findings"] == 0


def test_deeply_nested_json_is_malformed_not_a_crash(tmp_path):
    lines = CLEAN.read_text(encoding="utf-8").split("\n")
    call = json.loads(lines[4])
    call["payload"]["arguments"] = "[" * 5000 + "]" * 5000
    lines[4] = json.dumps(call)
    deep_line = "[" * 5000 + "]" * 5000
    rollout = tmp_path / "deep.jsonl"
    rollout.write_text("\n".join(lines[:10] + [deep_line]) + "\n", encoding="utf-8")
    result = _cli(str(rollout), "--target-model", TARGET)
    report = json.loads(result.stdout)
    # The deep arguments are skipped, as unparseable arguments are; the deep line is malformed.
    assert result.returncode == 1 and report["malformed_lines"] == [11] and report["findings"] == 1
    assert "Traceback" not in result.stderr


def test_an_unexpected_failure_exits_2_without_a_traceback(monkeypatch, capsys):
    module = _module()

    def broken(lines, target):
        raise RuntimeError("CANARY-ROLLOUT-7f3a")

    monkeypatch.setattr(module, "audit", broken)
    assert module.main([str(CLEAN), "--target-model", TARGET]) == 2
    out, err = capsys.readouterr()
    assert json.loads(out) == {"schema": "codex-rollout-audit-v1", "error": "unreadable"}
    assert CANARY not in out + err
