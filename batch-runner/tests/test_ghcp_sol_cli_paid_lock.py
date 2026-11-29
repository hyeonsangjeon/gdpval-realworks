"""The copilot-cli paid route is closed at the only production entry point.

The gate workflow runs ``ghcp_sol_paid_gate.py --task-id ... --adapter ...``
in its paid task step. That route has no enforced cost cap, so the CLI refuses
``--adapter copilot-cli`` with a task before any authentication or task state.
Fake values only; nothing here reads a credential or starts a process.
"""

import json
import shlex
from pathlib import Path

import pytest
import yaml

import ghcp_sol_actions_gate as gate
import ghcp_sol_execution_adapter as adapter
import ghcp_sol_paid_gate as paid

ROOT = Path(__file__).resolve().parents[2]
CANARY = "FAKE_CLI_LOCK_CANARY_24680_NOT_A_CREDENTIAL"
REFUSAL = {"reason_codes": ["copilot_cli_paid_disabled"]}


def _armed(monkeypatch):
    # Every switch a real paid dispatch would set, so only the lock can stop it.
    monkeypatch.setenv("GITHUB_EVENT_NAME", "workflow_dispatch")
    monkeypatch.setenv("GHCP_PAID_EXECUTION", "true")
    monkeypatch.setenv("GITHUB_RUN_ATTEMPT", "1")
    monkeypatch.setenv("COPILOT_GITHUB_TOKEN", CANARY)
    calls = []

    def refuse(*args, **kwargs):
        calls.append((args, kwargs))
        raise AssertionError("the locked route reached task execution")

    monkeypatch.setattr(paid, "execute_task", refuse)
    monkeypatch.setattr(adapter, "_selected_auth_environment", refuse)
    return calls


def _args(tmp_path, *extra):
    return ["--task-id", gate.TASK_IDS[0], "--copilot-bin", str(tmp_path / "copilot"),
            "--bundle", str(tmp_path / "bundle"), "--state-root", str(tmp_path / "state"),
            "--output", str(tmp_path / "out"), *extra]


def test_copilot_cli_task_is_refused_before_authentication(tmp_path, monkeypatch, capsys):
    calls = _armed(monkeypatch)
    assert paid.main(_args(tmp_path, "--adapter", "copilot-cli")) == 2
    printed = capsys.readouterr()
    assert json.loads(printed.out) == REFUSAL
    assert CANARY not in printed.out + printed.err
    assert calls == []
    # No task state, capture directory or output is created on refusal.
    assert sorted(tmp_path.iterdir()) == []


@pytest.mark.parametrize("task_id", gate.TASK_IDS)
def test_every_fixed_task_is_locked(tmp_path, monkeypatch, capsys, task_id):
    calls = _armed(monkeypatch)
    argv = _args(tmp_path, "--adapter", "copilot-cli")
    argv[1] = task_id
    assert paid.main(argv) == 2
    assert json.loads(capsys.readouterr().out) == REFUSAL
    assert calls == []


def test_lock_holds_even_with_missing_arguments(tmp_path, monkeypatch, capsys):
    calls = _armed(monkeypatch)
    assert paid.main(["--task-id", gate.TASK_IDS[0], "--adapter", "copilot-cli"]) == 2
    assert json.loads(capsys.readouterr().out) == REFUSAL
    assert calls == []


def test_default_adapter_is_ahp_draft(tmp_path, monkeypatch, capsys):
    seen = []

    def record(*args, **kwargs):
        seen.append(kwargs)
        return {"ready_for_contract": False, "reason_codes": ["fake_stop"]}

    monkeypatch.setattr(paid, "execute_task", record)
    assert paid.main(_args(tmp_path)) == 2
    assert [item["execution_adapter"] for item in seen] == ["ahp-draft"]
    assert json.loads(capsys.readouterr().out)["reason_codes"] == ["fake_stop"]


def test_input_preparation_is_not_affected(tmp_path, monkeypatch, capsys):
    prepared = []
    monkeypatch.setattr(paid, "prepare_inputs", prepared.append)
    target = tmp_path / "inputs"
    assert paid.main(["--prepare-inputs", str(target)]) == 0
    assert prepared == [target]
    assert json.loads(capsys.readouterr().out) == {"input_bundle_verified": True, "model_calls": 0}


def _paid_invocations():
    found = []
    for path in sorted((ROOT / ".github/workflows").glob("*.y*ml")):
        document = yaml.load(path.read_text(), Loader=yaml.BaseLoader)
        for job_name, job in (document.get("jobs") or {}).items():
            for step in job.get("steps") or []:
                command = step.get("run", "").replace("\\\n", " ")
                if "ghcp_sol_paid_gate.py" in command and "--task-id" in command:
                    found.append((path.name, job_name, step, job))
    return found


def test_the_gate_step_is_the_only_paid_task_entry_and_passes_the_adapter():
    found = _paid_invocations()
    assert [(name, job) for name, job, _, _ in found] == [("agentic-v2-ghcp-sol-gate.yml", "paid-task")]
    _, _, step, job = found[0]
    words = shlex.split(step["run"].replace("\\\n", " "))
    assert words[words.index("--adapter") + 1] == "$GHCP_EXECUTION_ADAPTER"
    # The step's adapter value reaches the CLI, so a copilot-cli dispatch hits the lock.
    assert job["env"]["GHCP_EXECUTION_ADAPTER"] == "${{ inputs.execution_adapter || 'copilot-cli' }}"
