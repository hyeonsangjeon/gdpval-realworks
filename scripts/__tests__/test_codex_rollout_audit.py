"""scripts/codex_rollout_audit.py against real Codex 0.147.0 rollouts.

The fixtures are unmodified rollouts of the S3 loopback (real binary, a
scripted Responses server, no model, $0), leak-checked when copied and pinned
by fixtures/codex_rollouts/SHA256SUMS.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT = REPO_ROOT / "scripts" / "codex_rollout_audit.py"
FIXTURES = Path(__file__).resolve().parent / "fixtures" / "codex_rollouts"
SHA256SUMS_SHA256 = "e65f966168c2c3ee1eba90569634c78639d573c5f1282bd758375ee6667262fd"

spec = importlib.util.spec_from_file_location("codex_rollout_audit", SCRIPT)
audit_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit_module)


def _files(case: str) -> list[Path]:
    return sorted((FIXTURES / case).glob("*.jsonl"))


def test_the_fixtures_are_the_pinned_bytes():
    manifest = (FIXTURES / "SHA256SUMS").read_bytes()
    assert hashlib.sha256(manifest).hexdigest() == SHA256SUMS_SHA256
    listed = {}
    for line in manifest.decode().splitlines():
        digest, name = line.split("  ", 1)
        listed[name] = digest
    present = {str(path.relative_to(FIXTURES)) for path in FIXTURES.glob("*/*.jsonl")}
    assert present == set(listed)
    for name, digest in listed.items():
        assert hashlib.sha256((FIXTURES / name).read_bytes()).hexdigest() == digest, name
    assert sum((FIXTURES / name).stat().st_size for name in listed) == 329_055


@pytest.mark.parametrize("case, files, exit_code, findings, seen", [
    ("V-single-tools", 1, 0, {}, {"gpt-6-astra": 5}),
    ("V-single-spawn-c-astra", 2, 0,
     {"child_thread": 1, "collaboration.spawn_agent": 1, "collaboration.wait_agent": 1,
      "inter_agent_communication": 2, "sub_agent_activity": 1}, {"gpt-6-astra": 11}),
    # The single-slug catalog refused the spawn: no child thread, but the
    # structured spawn argument still names gpt-5.6-sol.
    ("V-single-spawn-c-sol", 1, 1,
     {"collaboration.spawn_agent": 1, "collaboration.wait_agent": 1}, {"gpt-5.6-sol": 1, "gpt-6-astra": 5}),
    # The as-is catalog let it through: the child's turn_context and
    # world_state are gpt-5.6-sol.
    ("spawn-astra-c-sol", 2, 1,
     {"child_thread": 1, "collaboration.spawn_agent": 1, "collaboration.wait_agent": 1,
      "inter_agent_communication": 2, "sub_agent_activity": 1}, {"gpt-5.6-sol": 5, "gpt-6-astra": 5}),
    ("compact-astra", 1, 0, {"compaction": 2}, {"gpt-6-astra": 10}),
])
def test_each_real_rollout_gets_its_expected_verdict(case, files, exit_code, findings, seen):
    paths = _files(case)
    assert len(paths) == files
    result = audit_module.audit(paths)
    assert result["schema"] == "codex-rollout-audit-v2"
    assert result["exit"] == exit_code
    assert result["reasons"] == ([] if exit_code == 0 else ["other_model"])
    assert result["findings"] == findings
    assert result["models"] == {"seen": seen, "unrecognised": 0}
    assert result["unknown_types"] == {} and result["unpaired_calls"] == 0
    assert result["files"] == files


def test_a_sol_audit_of_an_astra_rollout_fails():
    assert audit_module.audit(_files("V-single-tools"), model="gpt-5.6-sol")["exit"] == 1


def _lines(case: str) -> list[dict]:
    (path,) = _files(case)
    return [json.loads(line) for line in path.read_bytes().split(b"\n") if line.strip()]


def _write(tmp_path: Path, lines: list[dict]) -> Path:
    path = tmp_path / "rollout.jsonl"
    path.write_bytes(b"".join(json.dumps(line).encode() + b"\n" for line in lines))
    return path


def test_an_unknown_top_level_type_fails(tmp_path):
    lines = _lines("V-single-tools") + [{"timestamp": "x", "type": "brand_new_line", "payload": {}}]
    result = audit_module.audit([_write(tmp_path, lines)])
    assert result["exit"] == 1 and result["unknown_types"] == {"brand_new_line": 1}


def test_an_unknown_payload_type_fails(tmp_path):
    lines = _lines("V-single-tools") + [{"type": "response_item", "payload": {"type": "web_search_call"}},
                                        {"type": "event_msg", "payload": {"type": "new_event"}}]
    result = audit_module.audit([_write(tmp_path, lines)])
    assert result["exit"] == 1
    assert result["unknown_types"] == {"event_msg.new_event": 1, "response_item.web_search_call": 1}


def test_a_reasoning_item_and_its_summary_event_are_known(tmp_path):
    # The real binary writes both when a response carries a reasoning summary
    # (the gated Astra native loopback in tests/test_sol_native_loopback.py).
    lines = _lines("V-single-tools") + [
        {"type": "event_msg", "payload": {"type": "agent_reasoning", "text": "plan"}},
        {"type": "response_item", "payload": {"type": "reasoning", "summary": [], "encrypted_content": "opaque"}}]
    result = audit_module.audit([_write(tmp_path, lines)])
    assert result["exit"] == 0 and result["payload_types"]["response_item.reasoning"] == 1
    assert result["payload_types"]["event_msg.agent_reasoning"] == 1


def test_a_truncated_line_is_unreadable(tmp_path):
    path = tmp_path / "rollout.jsonl"
    data = (FIXTURES / "V-single-tools").glob("*.jsonl").__next__().read_bytes()
    path.write_bytes(data[:-200])
    result = audit_module.audit([path])
    assert result["exit"] == 2 and result["reasons"] == ["unreadable_input"]
    assert audit_module.audit([tmp_path / "missing.jsonl"])["exit"] == 2
    path.write_bytes(b"[1, 2]\n")
    assert audit_module.audit([path])["exit"] == 2


def test_a_call_without_its_output_fails(tmp_path):
    lines = [line for line in _lines("V-single-tools")
             if line["payload"].get("type") != "custom_tool_call_output"]
    result = audit_module.audit([_write(tmp_path, lines)])
    assert result["exit"] == 1 and result["reasons"] == ["unpaired_call"] and result["unpaired_calls"] == 2


def test_a_v1_spawn_is_a_finding(tmp_path):
    lines = _lines("V-single-tools") + [
        {"type": "response_item", "payload": {"type": "function_call", "namespace": "multi_agent_v1",
                                              "name": "spawn_agent", "call_id": "c1",
                                              "arguments": json.dumps({"message": "x"})}},
        {"type": "response_item", "payload": {"type": "function_call_output", "call_id": "c1", "output": "ok"}},
    ]
    result = audit_module.audit([_write(tmp_path, lines)])
    assert result["exit"] == 0 and result["findings"] == {"multi_agent_v1.spawn_agent": 1}
    lines[-2]["payload"]["arguments"] = json.dumps({"model": "zz-other-model"})
    result = audit_module.audit([_write(tmp_path, lines)])
    assert result["exit"] == 1 and result["models"]["unrecognised"] == 1


def test_the_output_never_echoes_rollout_text(tmp_path):
    marker = "zz-private-marker-text"
    lines = _lines("V-single-spawn-c-sol")
    for line in lines:
        if line["type"] == "turn_context":
            line["payload"]["model"] = marker
            line["payload"]["cwd"] = marker
    # A type that is not a plain identifier is counted under a placeholder.
    lines.append({"type": marker + " with spaces", "payload": {"type": marker}})
    result = audit_module.audit([_write(tmp_path, lines)])
    text = json.dumps(result)
    assert marker not in text and "Unknown model" not in text and "Reply with the word" not in text
    assert result["exit"] == 1 and result["models"]["unrecognised"] == 1
    assert result["unknown_types"] == {"<unnamed>": 1}
    # A plain identifier is a type name, and names the unknown type (that is
    # how agent_reasoning was found); it is never a model slug or free text.
    lines[-1] = {"type": "zz_new_line_type", "payload": {}}
    assert audit_module.audit([_write(tmp_path, lines)])["unknown_types"] == {"zz_new_line_type": 1}


def test_the_cli_exit_codes(tmp_path):
    def run(*args):
        return subprocess.run([sys.executable, "-I", str(SCRIPT), *map(str, args)],
                              capture_output=True, text=True, check=False)
    clean = run(*_files("V-single-tools"))
    assert clean.returncode == 0 and json.loads(clean.stdout)["exit"] == 0
    dirty = run("--model", "gpt-6-astra", *_files("V-single-spawn-c-sol"))
    assert dirty.returncode == 1 and json.loads(dirty.stdout)["reasons"] == ["other_model"]
    assert run("--model", "gpt-5.6-sol", *_files("V-single-tools")).returncode == 1
    broken = tmp_path / "broken.jsonl"
    broken.write_bytes(b"{not json\n")
    assert run(broken).returncode == 2


def test_no_rollout_file_at_all_is_not_a_clean_audit(tmp_path):
    # Nothing audited proves nothing: exit 2, never the 0 that means "only
    # --model seen, every line known".
    result = audit_module.audit([])
    assert result["exit"] == 2 and result["reasons"] == ["no_rollout_files"] and result["files"] == 0
    assert audit_module.audit(iter(()))["exit"] == 2
    # One readable file is enough to leave this reason out.
    assert audit_module.audit(_files("V-single-tools"))["reasons"] == []


def _collaboration_call(name, namespace="collaboration"):
    return [
        {"type": "response_item", "payload": {"type": "function_call", "namespace": namespace,
                                              "name": name, "call_id": "c9",
                                              "arguments": json.dumps({"message": "x"})}},
        {"type": "response_item", "payload": {"type": "function_call_output", "call_id": "c9", "output": "ok"}},
    ]


@pytest.mark.parametrize("name, key", [
    ("spawn_agent", "collaboration.spawn_agent"),
    ("a" * 48, "collaboration." + "a" * 48),
    ("spawnAgent", "collaboration.other_call"),
    ("close-agent", "collaboration.other_call"),
    ("ns:spawn", "collaboration.other_call"),
    ("a" * 49, "collaboration.other_call"),
    ("a" * 60, "collaboration.other_call"),
    ("two words", "collaboration.other_call"),
    ("", "collaboration.other_call"),
    (None, "collaboration.other_call"),
    (["spawn_agent"], "collaboration.other_call"),
])
def test_every_collaboration_finding_key_is_one_the_workflow_leak_check_admits(tmp_path, name, key):
    import re

    for namespace in ("collaboration", "multi_agent_v1"):
        lines = _lines("V-single-tools") + _collaboration_call(name, namespace)
        result = audit_module.audit([_write(tmp_path, lines)])
        expected = key.replace("collaboration.", namespace + ".", 1)
        assert result["exit"] == 0 and result["findings"] == {expected: 1}
        # The predicate codex-foundry-connection-diagnostic.yml applies to every key.
        assert all(re.fullmatch(r"[a-z0-9_.]{1,64}", finding) for finding in result["findings"])


@pytest.mark.parametrize("line", [
    {"type": ["x"], "payload": {}},
    {"type": {"k": 1}, "payload": {}},
    {"type": "response_item", "payload": {"type": {"k": 1}}},
    {"type": "response_item", "payload": {"type": ["function_call"]}},
    {"type": "event_msg", "payload": {"type": ["task_started"]}},
    {"type": "response_item", "payload": {"type": "function_call", "namespace": ["collaboration"],
                                          "name": "spawn_agent", "call_id": "c1", "arguments": "{}"}},
    {"type": "response_item", "payload": {"type": "function_call", "namespace": {"k": "v"},
                                          "name": "spawn_agent", "call_id": "c1", "arguments": "{}"}},
])
def test_a_type_or_namespace_that_is_not_a_string_is_unreadable_not_a_crash(tmp_path, line):
    path = _write(tmp_path, _lines("V-single-tools") + [line])
    result = audit_module.audit([path])
    assert result["exit"] == 2 and result["reasons"] == ["unreadable_input"]
    cli = subprocess.run([sys.executable, "-I", str(SCRIPT), str(path)], capture_output=True, text=True,
                         check=False)
    assert cli.returncode == 2 and "Traceback" not in cli.stderr
    assert json.loads(cli.stdout)["reasons"] == ["unreadable_input"]


def _with(case: str, kind: str, mutate) -> list[dict]:
    """The real rollout with ``mutate`` applied to its first line of ``kind``."""
    lines = _lines(case)
    line = next(line for line in lines if line["type"] == kind)
    mutate(line)
    return lines


@pytest.mark.parametrize("kind, mutate", [
    ("turn_context", lambda line: line.__setitem__("payload", "gpt-5.6-sol")),
    ("world_state", lambda line: line.__setitem__("payload", ["gpt-5.6-sol"])),
    ("session_meta", lambda line: line.__setitem__("payload", 1)),
    ("turn_context", lambda line: line["payload"].__setitem__("collaboration_mode", "gpt-5.6-sol")),
    ("turn_context", lambda line: line["payload"]["collaboration_mode"].__setitem__("settings", ["gpt-5.6-sol"])),
    ("world_state", lambda line: line["payload"].__setitem__("state", "gpt-5.6-sol")),
    ("world_state", lambda line: line["payload"]["state"].__setitem__("collaboration_mode", ["gpt-5.6-sol"])),
    ("world_state", lambda line: line["payload"]["state"].__setitem__("personality", "gpt-5.6-sol")),
])
def test_a_model_bearing_field_that_is_not_an_object_is_unreadable(tmp_path, kind, mutate):
    # Folded into {} it would hide whatever model it carries; it is exit 2.
    path = _write(tmp_path, _with("V-single-tools", kind, mutate))
    result = audit_module.audit([path])
    assert result["exit"] == 2 and result["reasons"] == ["unreadable_input"]
    cli = subprocess.run([sys.executable, "-I", str(SCRIPT), str(path)], capture_output=True, text=True,
                         check=False)
    assert cli.returncode == 2 and "Traceback" not in cli.stderr


@pytest.mark.parametrize("mutate", [
    lambda line: line["payload"]["state"].__setitem__("personality", None),
    lambda line: line["payload"]["state"].pop("collaboration_mode", None),
    lambda line: line["payload"]["state"].__setitem__("collaboration_mode", None),
])
def test_an_absent_or_null_model_bearing_field_carries_nothing(tmp_path, mutate):
    path = _write(tmp_path, _with("V-single-tools", "world_state", mutate))
    assert audit_module.audit([path])["exit"] == 0


@pytest.mark.parametrize("contents", [b"", b"\n", b"\n  \n\n"])
def test_files_that_hold_no_line_are_not_a_clean_audit(tmp_path, contents):
    path = tmp_path / "rollout.jsonl"
    path.write_bytes(contents)
    result = audit_module.audit([path])
    assert result["exit"] == 2 and result["reasons"] == ["no_lines_read"]
    assert result["files"] == 1 and result["lines"] == 0
    assert audit_module.audit([path, path])["reasons"] == ["no_lines_read"]
    cli = subprocess.run([sys.executable, "-I", str(SCRIPT), str(path)], capture_output=True, text=True,
                         check=False)
    assert cli.returncode == 2 and json.loads(cli.stdout)["reasons"] == ["no_lines_read"]
    # Zero files keeps its own reason, and one read line beside an empty file is enough.
    assert audit_module.audit([])["reasons"] == ["no_rollout_files"]
    assert audit_module.audit([path, *_files("V-single-tools")])["exit"] == 0


def test_every_real_fixture_keeps_its_exit_code():
    expected = {"V-single-tools": 0, "V-single-spawn-c-astra": 0, "V-single-spawn-c-sol": 1,
                "spawn-astra-c-sol": 1, "compact-astra": 0}
    assert {path.name for path in FIXTURES.iterdir() if path.is_dir()} == set(expected)
    for case, exit_code in expected.items():
        assert audit_module.audit(_files(case))["exit"] == exit_code, case
