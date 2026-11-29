"""The live workflow's bwrap userns wrapper: its own identity check around the unchanged gate module.

No privileged command runs: probe.require_runner, Runner and prepare/restore are faked.
"""

import json
import socket
import subprocess

import pytest

import ghcp_ahp_live_userns as wrapper
import ghcp_ahp_prewarm_zero_turn as prewarm
import ghcp_ahp_probe as probe
import ghcp_ahp_runner_userns as userns
from ghcp_ahp_errors import Refused

SHA = "c" * 40
LIVE_REF = wrapper.REPOSITORY + "/" + wrapper.WORKFLOW + "@refs/heads/main"
GATE_REF = wrapper.REPOSITORY + "/" + prewarm.WORKFLOW + "@refs/heads/main"


@pytest.fixture(autouse=True)
def offline_only(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("userns wrapper fixture attempted a real process or network")
    monkeypatch.setattr(subprocess, "Popen", forbidden)
    monkeypatch.setattr(subprocess, "run", forbidden)
    monkeypatch.setattr(socket, "create_connection", forbidden)


def fake_host(monkeypatch, *, ref=LIVE_REF):
    """Hosted-runner identity and this workflow's dispatch environment; prepare/restore record their call."""
    monkeypatch.setattr(probe, "require_runner", lambda: {"github_run_id": "4242", "github_run_attempt": "1",
                                                           "github_sha": SHA, "eligible_for_execution": True})
    for key in wrapper.CREDENTIAL_KEYS:
        monkeypatch.delenv(key, raising=False)
    for key, value in {"GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_REPOSITORY": wrapper.REPOSITORY,
                       "GITHUB_REF": "refs/heads/main", "GITHUB_WORKFLOW_REF": ref, "GITHUB_WORKFLOW_SHA": SHA,
                       "GITHUB_RUN_ATTEMPT": "1"}.items():
        monkeypatch.setenv(key, value)
    seen = []

    def prepare(prepared, evidence, identity, runner):
        # What every Runner method checks at call time inside the real prepare.
        seen.append({"mode": "prepare", "identity": identity, "inner": userns.prewarm.context(),
                     "runner": type(runner).__name__})
        return {"status": "ready"}

    def restore(evidence, identity, runner):
        seen.append({"mode": "restore", "identity": identity, "inner": userns.prewarm.context()})
        return {"status": "restored"}
    monkeypatch.setattr(userns, "prepare", prepare)
    monkeypatch.setattr(userns, "restore", restore)
    return seen


def test_the_gate_module_alone_refuses_this_workflow(monkeypatch, tmp_path, capsys):
    fake_host(monkeypatch)
    assert userns.main(["prepare", "--prepared", str(tmp_path / "p"), "--evidence", str(tmp_path / "e")]) == 2
    assert json.loads(capsys.readouterr().out)["reason"] == "prewarm_zero_turn_dispatch_identity_refused"


@pytest.mark.parametrize("mode,status", [("prepare", "ready"), ("restore", "restored")])
def test_the_wrapper_accepts_this_workflow_and_runs_the_unchanged_module(monkeypatch, tmp_path, capsys, mode, status):
    seen = fake_host(monkeypatch)
    assert wrapper.main([mode, "--prepared", str(tmp_path / "p"), "--evidence", str(tmp_path / "e")]) == 0
    assert json.loads(capsys.readouterr().out) == {"status": status, "model_calls": 0}
    identity = {"github_run_id": "4242", "github_run_attempt": "1", "github_sha": SHA}
    assert seen[0]["identity"] == seen[0]["inner"] == identity
    assert userns.prewarm is prewarm  # Restored after the call; the gate's path is unchanged.


def test_a_real_runner_checks_this_identity_inside_the_wrapper_only(monkeypatch):
    fake_host(monkeypatch)
    with wrapper.live_identity():
        userns.Runner()  # __init__ runs the identity check it looks up at call time.
    with pytest.raises(Refused, match="prewarm_zero_turn_dispatch_identity_refused"):
        userns.Runner()


@pytest.mark.parametrize("change", [
    {"GITHUB_WORKFLOW_REF": GATE_REF},
    {"GITHUB_WORKFLOW_REF": LIVE_REF.replace("@refs/heads/main", "@refs/heads/feature")},
    {"GITHUB_REF": "refs/heads/feature"},
    {"GITHUB_EVENT_NAME": "push"},
    {"GITHUB_RUN_ATTEMPT": "2"},
    {"GITHUB_WORKFLOW_SHA": "d" * 40},
    {"GITHUB_REPOSITORY": "someone/fork"},
])
def test_the_wrapper_refuses_any_other_identity(monkeypatch, tmp_path, capsys, change):
    seen = fake_host(monkeypatch)
    for key, value in change.items():
        monkeypatch.setenv(key, value)
    assert wrapper.main(["prepare", "--prepared", str(tmp_path / "p"), "--evidence", str(tmp_path / "e")]) == 2
    assert json.loads(capsys.readouterr().out)["reason"] == wrapper.REFUSAL and seen == []
    assert userns.prewarm is prewarm


@pytest.mark.parametrize("key", wrapper.CREDENTIAL_KEYS)
def test_a_credential_in_the_environment_is_refused(monkeypatch, tmp_path, capsys, key):
    seen = fake_host(monkeypatch)
    monkeypatch.setenv(key, "SYNTHETIC_USERNS_CANARY_0123456789")
    assert wrapper.main(["prepare", "--prepared", str(tmp_path / "p"), "--evidence", str(tmp_path / "e")]) == 2
    out = capsys.readouterr().out
    assert json.loads(out)["reason"] == "runner_userns_credential_environment_refused" and seen == []
    assert "SYNTHETIC_USERNS_CANARY" not in out
