"""Live controller end to end with a fake port: exit-code policy, rehearsal, export layout.

No host, network, model or real credential: the port, the observer rows, the
inputs and the credential are synthetic, and process/network entry points fail
the test if touched.
"""

import argparse
from collections import deque
from contextlib import contextmanager
import copy
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import time

import pytest

import ghcp_ahp_live as live
import ghcp_ahp_live_budget as budget
import ghcp_ahp_live_client as lc
import ghcp_ahp_live_host_pin as host_pin
import ghcp_ahp_live_preload as preload
import ghcp_ahp_live_served as served
import ghcp_ahp_live_toolchain as toolchain
import ghcp_sol_paid_gate as paid_gate
from ghcp_ahp_default_policy import EXPECTED
from ghcp_ahp_probe import digest

TASK = "3baa0009-5a60-4ae8-ae99-4955cb328ff3"
CANARY = "SYNTHETIC_LIVE_CONTROLLER_CREDENTIAL_0123456789"
SOL = "@provider=vscode-proxy:gpt-5.6-sol"
STAGED = "reference_files/fixture/input.txt"
INPUT = b"SYNTHETIC staged reference\n"
SESSION, CHAT = "ahp-session:/fixture", "ahp-chat:/fixture"
TOOLCHAIN_OK = {"python": "3.12.3", "imports": {name: "1" for name in toolchain.REQUIRED_IMPORTS},
                "optional_imports": {}, "soffice": {"returncode": 0, "pdf": True}}
PIN = host_pin.load_pin()["server"]
#: What the transport's check_handshake returns for the pinned server.
HOST_BUILD = {"server_version": PIN["version"], "build_commit": PIN["commit"], "build_quality": "stable",
              "root_host_build": {"commit": PIN["commit"], "version": PIN["version"], "quality": "stable"}}
NATIVE_SHA256 = "c" * 64
#: The probe's A/B arm as a rehearsal that ran it records it (ghcp_ahp_live_toolchain.run_probe).
AB_ARM = ({"slash_tmp": "write", "returncode": 1, "error": None, "soffice": {"returncode": 1, "pdf": False},
           "soffice_in_sandbox": "failed", "stderr_tail": ""},
          {"before": [], "after": ["lu123.tmp"], "added": ["lu123.tmp"], "removed": []})
#: (ab_slash_tmp_write, slash_tmp_entries) per probe mode; "ab" is a rehearsal whose A/B arm ran.
PROBE_ARMS = {"paid": ("skipped_paid", "skipped_paid"), "rehearsal": ("not_run", "not_run"), "ab": AB_ARM}


@pytest.fixture(autouse=True)
def offline_only(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("controller fixture attempted a real process or network")
    monkeypatch.setattr(subprocess, "Popen", forbidden)
    monkeypatch.setattr(socket, "create_connection", forbidden)
    monkeypatch.setattr(socket.socket, "connect", forbidden)
    monkeypatch.setattr(paid_gate, "task_materials", fake_materials)


def fake_materials(bundle, task_id):
    return {"prompt": "SYNTHETIC developer\nSYNTHETIC task prompt", "references": {STAGED: INPUT},
            "identity": {"task_id": task_id, "plan_sha256": "1" * 64, "bundle_sha256": "2" * 64,
                         "prompt_sha256": "3" * 64, "developer_instructions_sha256": "4" * 64,
                         "prompt_delivery": "exact_developer_then_newline_then_exact_original_prompt",
                         "reference_sha256": {STAGED: hashlib.sha256(INPUT).hexdigest()}}}


def thread_start(**changes):
    row = {"kind": "ipc_thread_start", "stream": "ipc-1", "id": 1, "model": "gpt-5.6-sol",
           "model_provider": EXPECTED["model_provider"], "approval": EXPECTED["approval"],
           "approvals_reviewer": "user", "web_search": "disabled"}
    row.update(changes)
    return row


def turn_start(**changes):
    row = {"kind": "ipc_turn_start", "stream": "ipc-1", "id": 2, "model": "gpt-5.6-sol", "effort": "max",
           "approval": "on-request", "permissions": "vscode-workspace", "approvals_reviewer": "user"}
    row.update(changes)
    return row


def thread_result(**changes):
    row = {"kind": "ipc_thread_start_result", "stream": "ipc-1", "id": 1, "thread_id": "t1",
           "model": "gpt-5.6-sol", "model_provider": EXPECTED["model_provider"], "reasoning_effort": "max",
           "approval": EXPECTED["approval"], "sandbox": {"type": EXPECTED["sandbox"], "network": EXPECTED["network"]},
           "permission_profile": EXPECTED["permission_profile"], "error": False}
    row.update(changes)
    return row


OBSERVE = "__observe__"  # A FakePort stream marker: write these observer rows, then go on.


def sol_rows(number, model="gpt-5.6-sol-2026-03-05"):
    return [{"kind": "capi_request", "stream": f"http-{number}", "route": "responses",
             "model": "gpt-5.6-sol", "effort": "max", "body_sha256": "0" * 64, "body_bytes": 10},
            {"kind": "capi_response", "stream": f"http-{number}", "event": "response.completed",
             "status": "completed", "model": model, "effort": "max", "output_types": ["function_call"]}]


class Stream:
    def __init__(self, turn):
        self.turn, self.seq, self.frames = turn, 0, []

    def add(self, kind, **fields):
        self.seq += 1
        self.frames.append({"jsonrpc": "2.0", "method": "action", "params": {
            "channel": CHAT, "serverSeq": self.seq, "origin": None, "action": {"type": kind, **fields}}})
        return self

    def usage(self, number, context=1_000_000):
        meta = {"turnTokenTotals": [{"model": SOL, "inputTokens": 10_000 * number, "outputTokens": 500 * number,
                                     "cachedTokens": 8_000 * number}], "modelContextWindow": context}
        return self.add("chat/usage", turnId=self.turn, usage={"model": SOL, "inputTokens": 10_000, "outputTokens": 500,
                                                             "cacheReadTokens": 8_000, "_meta": meta})


def normal_turn(turn, *, requests=3, answer="Final answer.", prompts=0, prompts_first=True):
    stream = Stream(turn).add("chat/turnStarted", turnId=turn, message={"text": "x"})

    def ask():
        for number in range(1, prompts + 1):
            stream.add("chat/toolCallStart", turnId=turn, toolCallId=f"ask-{number}", toolName="shell", displayName="Shell")
            stream.add("chat/toolCallReady", turnId=turn, toolCallId=f"ask-{number}", invocationMessage="rm -rf x",
                       toolInput="rm -rf x", confirmationTitle="Run command?")
    if prompts_first:
        ask()
    for number in range(1, requests + 1):
        tool = f"tool-{number}"
        stream.add("chat/toolCallStart", turnId=turn, toolCallId=tool, toolName="shell", displayName="Shell")
        stream.add("chat/toolCallReady", turnId=turn, toolCallId=tool, invocationMessage="python make.py",
                   toolInput="python make.py", confirmed="not-needed")
        stream.add("chat/toolCallComplete", turnId=turn, toolCallId=tool,
                   result={"success": True, "content": [{"type": "text", "text": "ok"}]})
        stream.usage(number)
    if not prompts_first:
        ask()
    if answer:
        stream.add("chat/responsePart", turnId=turn, part={"kind": "markdown", "id": "final", "content": answer})
    stream.add("chat/turnComplete", turnId=turn, duration=60_000)
    return stream.frames


class FakePort:
    """What open_live_port yields, plus the observer and workspace effects of a host."""

    def __init__(self, state, mode, options, scenario):
        self.state, self.mode, self.options, self.scenario = state, mode, options, scenario
        self.session, self.chat, self.credential = SESSION, CHAT, scenario.get("credential_seen")
        self.sent, self.operations, self.turns_sent = [], [], 0
        self.stream = deque([{"jsonrpc": "2.0", "id": "initial", "result": {"snapshots": [
            {"resource": SESSION, "fromSeq": 0, "state": {"chats": [{"resource": CHAT}], "defaultChat": CHAT}},
            {"resource": CHAT, "fromSeq": 0, "state": {"turns": []}}]}}])
        self.observer = state / preload.DIRECTORY / "live-1.jsonl"
        rows = []
        if scenario.get("observer", True):
            rows.append({"kind": "observer_installed", "entrypoint": served.AGENT_ENTRY, "sha256_verified": True,
                         "observer_sha256": digest(preload.OBSERVER)})
        self.prewarm = scenario.get("thread_results", [thread_start(), thread_result()])
        if not scenario.get("prewarm_after_sleeps"):
            rows += self.prewarm
        self._observe(rows)
        self.host_build = copy.deepcopy(HOST_BUILD)

    def sol_advertised(self):
        return self.scenario.get("advertised", True)

    def _observe(self, rows):
        with self.observer.open("a") as stream:
            for row in rows:
                stream.write(json.dumps({"schema": preload.SCHEMA, **row}) + "\n")

    def send(self, message, timeout):
        self.sent.append(copy.deepcopy(message))
        action = message.get("params", {}).get("action", {})
        if message.get("method") == "disposeSession":
            self.operations.append("dispose")
        if action.get("type") == "chat/turnStarted":
            assert self.mode == "paid" and self.options.get("prompt") == action["message"]["text"]
            self.turns_sent += 1
            turn = action["turnId"]
            self._observe(list(self.scenario.get("at_turn_rows", [turn_start()])))
            requests = [sol_rows(number, self.scenario.get("response_model", "gpt-5.6-sol-2026-03-05"))
                        for number in range(1, self.scenario.get("requests", 3) + 1)]
            for relative, raw in self.scenario.get("files", {"report.pdf": b"%PDF-1.7 synthetic"}).items():
                target = self.state / "workspace" / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(raw)
            frames = list(self.scenario.get("frames", normal_turn)(turn))
            if not any(OBSERVE in frame for frame in frames):
                # Like a host: each Sol response is observed just before codex reports its usage.
                placed = []
                for frame in frames:
                    if requests and frame.get("params", {}).get("action", {}).get("type") == "chat/usage":
                        placed.append({OBSERVE: requests.pop(0)})
                    placed.append(frame)
                frames = placed + [{OBSERVE: rows} for rows in requests]
            self.stream.extend(frames)

    def receive(self, timeout):
        while self.stream and OBSERVE in self.stream[0]:
            self._observe(self.stream.popleft()[OBSERVE])
        if self.stream:
            return self.stream.popleft()
        time.sleep(min(timeout, 0.01))
        raise TimeoutError

    def hold_outputs(self, *, binding, timeout):
        self.operations.append("hold")
        return {"binding": binding, "writers_stopped": True, "cleanup_held": True, "synthetic": False}

    def terminate(self, timeout):
        self.operations.append("terminate")
        return True

    def handshake_capture(self):
        return {"schema_version": "ghcp-ahp-live-handshake-v1", "mode": self.mode, "client_turns_sent": self.turns_sent,
                "network": self.options.get("network"), "host_build": self.host_build}


def opener(scenario, opened):
    @contextmanager
    def open_port(prepared, evidence, state, credential, **options):
        assert credential == CANARY
        state.mkdir(mode=0o700)
        for name in ("workspace", "tmp", preload.DIRECTORY):
            (state / name).mkdir(mode=0o700)
        port = FakePort(state, options["mode"], options, scenario)
        opened.append(port)
        try:
            yield port
        finally:
            port.terminate(timeout=1)
    return open_port


def setup(tmp_path, mode="paid", *, task=TASK, order=None, probe=TOOLCHAIN_OK, env=None, receipts=None,
          network="disabled", profile=None, probe_mode=None):
    root = tmp_path / "run"
    root.mkdir(parents=True)
    probe_path = root / "toolchain-probe.json"
    # The receipt run_probe writes: the profile of the job's --network and the host's -c values for it.
    profile = toolchain.NETWORK_PROFILES.get(network, toolchain.PERMISSION_PROFILE) if profile is None else profile
    overrides = toolchain.host_permission_overrides(root / "prepared/codex-sdk/codex", profile=profile)
    # The probe step's --mode is the job's mode unless a test says otherwise.
    ab, entries = PROBE_ARMS["paid" if mode == "paid" else "rehearsal"] if probe_mode is None else PROBE_ARMS[probe_mode]
    probe_path.write_text(json.dumps({"schema": toolchain.SCHEMA, "kind": "probe", "passed": toolchain.verdict(probe) == [],
                                      "reason_codes": toolchain.verdict(probe), "native_binary_sha256": NATIVE_SHA256,
                                      "profile": profile, "permission_overrides": overrides, "observed": probe,
                                      "ab_slash_tmp_write": ab, "slash_tmp_entries": entries}))
    args = argparse.Namespace(mode=mode, task_id=task, run_order=json.dumps(order or [task]), catalog="bundled",
                              prepared=root / "prepared", evidence=root / "evidence", bundle=root / "bundle",
                              state=root / "state", private=root / "private", output=root / "export",
                              receipts=receipts or root / "receipts", toolchain_probe=probe_path, network=network)
    environ = {"GHCP_LIVE_MODE": mode, "GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_RUN_ATTEMPT": "1",
               "GITHUB_RUN_ID": "4242", "GITHUB_SHA": "a" * 40, "GITHUB_REF": "refs/heads/main",
               "GHCP_PAID_EXECUTION": "true" if mode == "paid" else "false",
               "GHCP_LIVE_JOB_STARTED": str(int(time.time()) - 400)}
    environ.update(env or {})
    return args, environ


def execute(tmp_path, monkeypatch, mode="paid", scenario=None, **kwargs):
    monkeypatch.setattr(paid_gate, "require_dispatch", lambda: None)
    args, environ = setup(tmp_path, mode, **{k: v for k, v in kwargs.items()
                                             if k in {"task", "order", "probe", "env", "receipts", "network", "profile",
                                                      "probe_mode"}})
    opened, reads = [], []
    codex = (scenario or {}).get("codex_rows", [])

    def codex_processes(proc_root=None, *, sdk_root, expected_sha256, limit=host_pin.MAX_PROCESSES):
        # No real /proc: the scenario's rows per call (a list), or a callable for each call.
        assert Path(sdk_root) == args.prepared / live.CODEX_SDK and expected_sha256 == NATIVE_SHA256
        return copy.deepcopy(codex(len(opened)) if callable(codex) else codex)
    monkeypatch.setattr(host_pin, "codex_processes", codex_processes)

    def credential():
        reads.append(1)
        return CANARY
    ticks = iter(range(10**6))
    scenario = scenario or {}
    sleeps = []

    def sleep(seconds):
        # The host prewarms the native thread in the background after createSession.
        sleeps.append(seconds)
        if opened and len(sleeps) == scenario.get("prewarm_after_sleeps"):
            opened[0]._observe(opened[0].prewarm)
    code, record = live.execute(args, open_port=opener(scenario, opened), environ=environ,
                                prctl=lambda *a: 0, credential_source=credential, host_checks=lambda: None,
                                sleep=sleep, monotonic=lambda: float(next(ticks)))
    return code, record, args, opened, reads


def exported_bytes(root):
    return b"".join(path.read_bytes() for path in sorted(Path(root).rglob("*")) if path.is_file())


def turn_messages(port):
    return [m for m in port.sent if m.get("params", {}).get("action", {}).get("type") == "chat/turnStarted"]


# --- success and layout -------------------------------------------------------
def test_a_completed_paid_task_exits_0_with_the_documented_layout(tmp_path, monkeypatch):
    code, record, args, opened, _ = execute(tmp_path, monkeypatch)
    assert code == live.EXIT_RECORDED, record["reason_codes"]
    assert record["status"] == "completed" and record["outcome"] == "task_recorded"
    task_dir = args.output / TASK
    assert {p.relative_to(task_dir).as_posix() for p in task_dir.rglob("*") if p.is_file()} == {
        "capture.json", "final.md", "transcript.json", "deliverable_files/report.pdf"}
    capture = json.loads((task_dir / "capture.json").read_text())
    for key in ("schema", "task_id", "status", "reason_codes", "served_settings", "usage_rows", "receipt",
                "budget", "toolchain", "deliverable_files", "final_answer", "transcript", "thread_policy", "run"):
        assert key in capture, key
    assert capture["schema"] == live.CAPTURE_SCHEMA and capture["served_settings"]["verified"] is True
    assert capture["receipt"]["cache_write_basis"] == "uncached_input" and len(capture["usage_rows"]) == 3
    assert (task_dir / "final.md").read_text() == "Final answer."
    assert (task_dir / "deliverable_files/report.pdf").read_bytes() == b"%PDF-1.7 synthetic"
    transcript = json.loads((task_dir / "transcript.json").read_text())
    assert transcript["schema"] == live.TRANSCRIPT_SCHEMA and len(transcript["wire"]) >= 10
    receipt = json.loads((args.output / "receipt" / budget.receipt_name(TASK)).read_text())
    assert budget.verify_receipt(receipt, TASK, record["run"])["completed"] is True
    assert CANARY.encode() not in exported_bytes(args.output)
    assert len(turn_messages(opened[0])) == 1
    assert opened[0].operations[:3] == ["hold", "dispose", "terminate"]


# --- rehearsal ------------------------------------------------------------------
def test_rehearsal_opens_one_session_and_never_sends_a_turn(tmp_path, monkeypatch):
    code, record, args, opened, reads = execute(tmp_path, monkeypatch, mode="rehearsal")
    assert code == live.EXIT_RECORDED and record["status"] == "rehearsed", record["reason_codes"]
    assert record["reason_codes"] == [live.REHEARSAL_REASON]
    port = opened[0]
    assert turn_messages(port) == [] and port.turns_sent == 0
    assert port.options == {"mode": "rehearsal", "catalog": None, "network": False}  # No prompt, no turn id.
    assert reads == [1] and port.operations[:3] == ["hold", "dispose", "terminate"]
    receipt = json.loads((args.output / "receipt" / budget.receipt_name(TASK)).read_text())
    assert receipt["turn_sent"] is False and receipt["token_ledger"]["admitted_turns"] == []


def test_the_rehearsal_client_refuses_send_turn_itself(tmp_path):
    cls = live.rehearsal_client_class()
    assert issubclass(cls, lc.LiveTaskClient) and cls.send_turn is live._RehearsalGuard.send_turn


def test_rehearsal_refuses_the_paid_flag_and_paid_refuses_a_branch(tmp_path, monkeypatch):
    code, record, *_ , reads = execute(tmp_path, monkeypatch, mode="rehearsal", env={"GHCP_PAID_EXECUTION": "true"})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_rehearsal_paid_flag_refused"] and not reads
    code, record, *_ , reads = execute(tmp_path / "b", monkeypatch, env={"GITHUB_REF": "refs/heads/feature"})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_paid_ref_refused"] and not reads
    code, record, *_ , reads = execute(tmp_path / "c", monkeypatch, env={"GITHUB_RUN_ATTEMPT": "2"})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_dispatch_required"] and not reads
    code, record, *_ , reads = execute(tmp_path / "d", monkeypatch, env={"GHCP_LIVE_MODE": "rehearsal"})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_mode_refused"] and not reads


# --- exit-code policy -------------------------------------------------------------
def test_a_task_specific_stop_is_recorded_with_exit_0(tmp_path, monkeypatch):
    scenario = {"frames": lambda turn: normal_turn(turn, prompts=9, prompts_first=False)}
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario=scenario)
    assert record["reason_codes"] == ["approval_denial_limit"] and code == live.EXIT_RECORDED
    assert record["outcome"] == "task_recorded" and record["status"] == "stopped"
    denials = [m for m in opened[0].sent if m.get("params", {}).get("action", {}).get("type") == "chat/toolCallConfirmed"]
    assert len(denials) == 8 and all(m["params"]["action"]["approved"] is False for m in denials)


def test_a_task_specific_stop_before_any_usage_report_is_unknown_spend(tmp_path, monkeypatch):
    scenario = {"frames": lambda turn: normal_turn(turn, prompts=9)}
    code, record, *_ = execute(tmp_path, monkeypatch, scenario=scenario)
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"][:2] == ["approval_denial_limit", "token_ledger_usage_missing"]


def test_a_completed_turn_without_any_deliverable_is_a_task_specific_error_row(tmp_path, monkeypatch):
    scenario = {"files": {}, "frames": lambda turn: normal_turn(turn, answer="")}
    code, record, *_ = execute(tmp_path, monkeypatch, scenario=scenario)
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["deliverable_missing"]
    assert record["status"] == "stopped" and record["outcome"] == "task_recorded"


def test_a_lone_surrogate_in_the_answer_is_exported_not_an_integrity_stop(tmp_path, monkeypatch):
    code, record, args, *_ = execute(tmp_path, monkeypatch,
                                     scenario={"frames": lambda turn: normal_turn(turn, answer="Done \ud83d")})
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["completed"], record["reason_codes"]
    task_dir = args.output / TASK
    assert (task_dir / "final.md").read_text(encoding="utf-8") == "Done \ufffd"
    json.loads((task_dir / "transcript.json").read_bytes().decode("utf-8"))
    json.loads((task_dir / "capture.json").read_bytes().decode("utf-8"))


def test_a_text_only_answer_is_a_deliverable(tmp_path, monkeypatch):
    code, record, *_ = execute(tmp_path, monkeypatch, scenario={"files": {}})
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["completed"]


def test_a_served_settings_mismatch_is_systemic(tmp_path, monkeypatch):
    code, record, *_ = execute(tmp_path, monkeypatch, scenario={"response_model": "gpt-5.6-sol-fast"})
    assert code == live.EXIT_SYSTEMIC and served.STOP_REASON in record["reason_codes"]
    assert record["outcome"] == "systemic_stop"


def test_a_reported_context_at_the_bundled_window_is_systemic(tmp_path, monkeypatch):
    def frames(turn):
        stream = normal_turn(turn, requests=1)
        for frame in stream:
            action = frame["params"]["action"]
            if action["type"] == "chat/usage":
                action["usage"]["_meta"]["modelContextWindow"] = 258_400
        return stream
    code, record, *_ = execute(tmp_path, monkeypatch, scenario={"frames": frames, "requests": 1})
    assert code == live.EXIT_SYSTEMIC and served.STOP_REASON in record["reason_codes"]


@pytest.mark.parametrize("rows", [
    [thread_start(), thread_result(approval="never")],
    [thread_start(approvals_reviewer="auto_review"), thread_result()],
    [thread_start(web_search="live"), thread_result()],
])
def test_a_thread_policy_mismatch_stops_before_the_turn_at_no_cost(tmp_path, monkeypatch, rows):
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"thread_results": rows})
    assert code == live.EXIT_SYSTEMIC and "live_thread_policy_mismatch" in record["reason_codes"]
    assert turn_messages(opened[0]) == []


def test_the_controller_waits_for_the_background_prewarm_before_the_turn(tmp_path, monkeypatch):
    # createSession replies before thread/start (codexAgent.ts:6285-6294 is fire-and-forget).
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"prewarm_after_sleeps": 3})
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["completed"], record["reason_codes"]
    assert record["thread_policy"]["results_observed"] == 1 and record["thread_policy"]["turn_starts_observed"] == 1


def test_no_observed_thread_start_refuses_the_turn_at_no_cost(tmp_path, monkeypatch):
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"thread_results": []})
    assert code == live.EXIT_SYSTEMIC and "live_thread_policy_not_observed" in record["reason_codes"]
    assert turn_messages(opened[0]) == [] and record["usage_rows"] == []


def test_a_policy_restart_after_the_turn_starts_is_stopped_before_any_usage_is_priced(tmp_path, monkeypatch):
    # The prewarmed thread matches; the first send restarts it with full access (codexAgent.ts:6527-6534).
    restart = [thread_start(id=7), thread_result(id=7, approval="never",
               sandbox={"type": "dangerFullAccess", "network": True}, permission_profile=":danger-full-access"),
               turn_start(approval="never", permissions=":danger-full-access")]
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"at_turn_rows": restart})
    assert code == live.EXIT_SYSTEMIC and "live_thread_policy_mismatch" in record["reason_codes"]
    assert len(turn_messages(opened[0])) == 1 and record["usage_rows"] == []


def test_a_rehearsal_without_an_observed_thread_start_is_not_clean(tmp_path, monkeypatch):
    code, record, *_ = execute(tmp_path, monkeypatch, mode="rehearsal", scenario={"thread_results": []})
    assert code == live.EXIT_SYSTEMIC and "live_thread_policy_not_observed" in record["reason_codes"]


@pytest.mark.parametrize("mode", ["paid", "rehearsal"])
def test_an_unreadable_observer_before_the_turn_refuses_at_no_cost(tmp_path, monkeypatch, mode):
    rows = [thread_start(), thread_result(), {"kind": "observer_error", "where": "fetch_request", "name": "TypeError"}]
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, mode=mode, scenario={"thread_results": rows})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"][0] == served.UNREADABLE
    assert turn_messages(opened[0]) == []


@pytest.mark.parametrize("mode", ["paid", "rehearsal"])
def test_sol_not_advertised_refuses_at_no_cost(tmp_path, monkeypatch, mode):
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, mode=mode, scenario={"advertised": False})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"][0] == "live_sol_not_advertised"
    assert turn_messages(opened[0]) == []


def test_unknown_usage_behind_a_task_specific_stop_is_systemic(tmp_path, monkeypatch):
    # chat/turnStarted, then a sub-agent spawn before any chat/usage: the client's reason is
    # task-specific, but the ledger records token_ledger_usage_missing.
    def frames(turn):
        stream = Stream(turn).add("chat/turnStarted", turnId=turn, message={"text": "x"})
        return stream.frames + [{"jsonrpc": "2.0", "method": "action", "params": {
            "channel": SESSION, "serverSeq": 2, "origin": None,
            "action": {"type": "session/chatAdded", "summary": {"resource": "ahp-chat:/sub-agent"}}}}]
    code, record, args, *_ = execute(tmp_path, monkeypatch, scenario={"frames": frames, "files": {}})
    assert code == live.EXIT_SYSTEMIC and record["outcome"] == "systemic_stop"
    assert "autonomous_work_refused" in record["reason_codes"]
    assert "token_ledger_usage_missing" in record["reason_codes"]
    receipt = json.loads((args.output / "receipt" / budget.receipt_name(TASK)).read_text())
    assert receipt["outcome"] == "systemic_stop"
    with pytest.raises(Exception, match="live_budget_earlier_systemic_stop"):
        budget.verify_receipt(receipt, TASK, record["run"])


def test_sol_responses_without_any_usage_report_stop_before_the_third_as_unknown_spend(tmp_path, monkeypatch):
    # The observer sees each Sol response complete; codex's usage never reaches chat/usage
    # (the host drops it for an inactive thread or with no current turn).
    def frames(turn):
        stream = Stream(turn).add("chat/turnStarted", turnId=turn, message={"text": "x"})
        out = list(stream.frames)
        for number in range(1, 4):
            out.append({OBSERVE: sol_rows(number)})
            tool = f"tool-{number}"
            stream.frames = []
            stream.add("chat/toolCallStart", turnId=turn, toolCallId=tool, toolName="shell", displayName="Shell")
            stream.add("chat/toolCallReady", turnId=turn, toolCallId=tool, invocationMessage="python make.py",
                       toolInput="python make.py", confirmed="not-needed")
            stream.add("chat/toolCallComplete", turnId=turn, toolCallId=tool,
                       result={"success": True, "content": [{"type": "text", "text": "ok"}]})
            out += stream.frames
        stream.frames = []
        stream.add("chat/responsePart", turnId=turn, part={"kind": "markdown", "id": "final", "content": "Done."})
        stream.add("chat/turnComplete", turnId=turn, duration=60_000)
        return out + stream.frames
    monkeypatch.setattr(lc, "SERVED_POLL_SECONDS", 0.0)  # Poll after every frame, as a slow host would allow.
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"frames": frames})
    assert code == live.EXIT_SYSTEMIC and record["outcome"] == "systemic_stop"
    assert record["reason_codes"][0] == "token_ledger_usage_missing", record["reason_codes"]
    assert record["client"]["counts"]["observed_tool_calls"] == 2  # Stopped as the second response completed.
    assert record["usage_rows"] == [] and record["served_settings"]["sol_responses_checked"] == 2
    assert "token_ledger_usage_missing" in record["receipt"]["issues"]
    receipt = json.loads((args.output / "receipt" / budget.receipt_name(TASK)).read_text())
    with pytest.raises(Exception, match="live_budget_(earlier_systemic_stop|unknown_spend)"):
        budget.verify_receipt(receipt, TASK, record["run"])


def test_a_last_sol_response_with_no_usage_report_is_systemic_at_turn_end(tmp_path, monkeypatch):
    # Three Sol responses complete; codex reports usage for the first two only, then the turn completes.
    def frames(turn):
        stream = Stream(turn).add("chat/turnStarted", turnId=turn, message={"text": "x"})
        out = list(stream.frames)
        for number in (1, 2):
            out.append({OBSERVE: sol_rows(number)})
            stream.frames = []
            stream.usage(number)
            out += stream.frames
        out.append({OBSERVE: sol_rows(3)})
        stream.frames = []
        stream.add("chat/responsePart", turnId=turn, part={"kind": "markdown", "id": "final", "content": "Done."})
        stream.add("chat/turnComplete", turnId=turn, duration=60_000)
        return out + stream.frames
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"frames": frames})
    assert code == live.EXIT_SYSTEMIC and record["outcome"] == "systemic_stop"
    assert "token_ledger_usage_missing" in record["reason_codes"], record["reason_codes"]
    assert record["served_settings"]["sol_responses_checked"] == 3 and len(record["usage_rows"]) == 2
    assert "token_ledger_usage_missing" in record["receipt"]["issues"]
    receipt = json.loads((args.output / "receipt" / budget.receipt_name(TASK)).read_text())
    with pytest.raises(Exception, match="live_budget_(earlier_systemic_stop|unknown_spend)"):
        budget.verify_receipt(receipt, TASK, record["run"])


@pytest.mark.parametrize("mode", ["paid", "rehearsal"])
def test_a_model_request_before_any_turn_refuses_at_no_cost(tmp_path, monkeypatch, mode):
    # Two completed Sol requests observed before any turn: the ledger cannot see them.
    rows = [thread_start(), thread_result()] + sol_rows(1) + sol_rows(2)
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, mode=mode, scenario={"thread_results": rows})
    assert code == live.EXIT_SYSTEMIC and record["outcome"] == "systemic_stop"
    assert live.EARLY_REQUEST_REASON in record["reason_codes"], record["reason_codes"]
    assert record["status"] != "rehearsed" and turn_messages(opened[0]) == []
    assert record["served_settings"]["request_count"] == 2


def test_a_model_request_during_a_rehearsal_is_not_a_clean_rehearsal(tmp_path, monkeypatch):
    original = live._drain_initial

    def drain(client, port):
        port._observe(sol_rows(1))  # The host calls the model while the rehearsal session is open.
        original(client, port)
    monkeypatch.setattr(live, "_drain_initial", drain)
    code, record, *_ = execute(tmp_path, monkeypatch, mode="rehearsal")
    assert code == live.EXIT_SYSTEMIC and live.EARLY_REQUEST_REASON in record["reason_codes"]
    assert record["status"] != "rehearsed"


def test_a_resumed_thread_with_another_policy_stops_the_paid_turn(tmp_path, monkeypatch):
    resume = {"kind": "ipc_thread_resume", "stream": "ipc-1", "id": 9, "thread_id": "t1", "model": "gpt-5.6-sol",
              "model_provider": "vscode-proxy", "approval": "on-request", "approvals_reviewer": "user",
              "permissions": "vscode-workspace"}
    rows = [resume, thread_result(id=9, method="thread/resume", permission_profile=":danger-full-access"), turn_start()]
    code, record, *_ = execute(tmp_path, monkeypatch, scenario={"at_turn_rows": rows})
    assert code == live.EXIT_SYSTEMIC and "live_thread_policy_mismatch" in record["reason_codes"]
    assert record["usage_rows"] == []
    code, record, *_ = execute(tmp_path / "ok", monkeypatch,
                               scenario={"at_turn_rows": [resume, thread_result(id=9, method="thread/resume"), turn_start()]})
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["completed"], record["reason_codes"]


def test_a_missing_observer_stops_before_the_turn_at_no_cost(tmp_path, monkeypatch):
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"observer": False})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_observer_not_ready"]
    assert turn_messages(opened[0]) == []




def test_a_failed_toolchain_probe_refuses_before_the_credential(tmp_path, monkeypatch):
    bad = {**TOOLCHAIN_OK, "soffice": {"returncode": 1, "pdf": False}}
    code, record, args, opened, reads = execute(tmp_path, monkeypatch, probe=bad)
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_toolchain_probe_failed"]
    assert reads == [] and opened == []
    assert (args.output / TASK / "capture.json").is_file()
    receipt = json.loads((args.output / "receipt" / budget.receipt_name(TASK)).read_text())
    assert receipt["turn_sent"] is False and receipt["token_ledger"] is None


def test_the_start_guard_refuses_a_late_task_before_the_credential(tmp_path, monkeypatch):
    late = str(int(time.time()) - (live.JOB_SECONDS - live.START_GUARD_SECONDS) - 60)
    code, record, args, opened, reads = execute(tmp_path, monkeypatch, env={"GHCP_LIVE_JOB_STARTED": late})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_start_guard_refused"]
    assert reads == [] and opened == []


def test_unknown_earlier_spend_refuses_before_the_credential(tmp_path, monkeypatch):
    order = ["0112fc9b-c3b2-4084-8993-5a4abb1f54f1", TASK]
    code, record, args, opened, reads = execute(tmp_path, monkeypatch, order=order)
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_budget_receipt_missing"]
    assert reads == [] and opened == []


def test_a_credential_in_a_deliverable_is_never_exported(tmp_path, monkeypatch):
    scenario = {"files": {"leak.txt": b"token=" + CANARY.encode()}}
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario=scenario)
    assert code == live.EXIT_SYSTEMIC and "authentication_secret_exposure_refused" in record["reason_codes"]
    assert CANARY.encode() not in exported_bytes(args.output)
    assert not (args.output / TASK / "deliverable_files/leak.txt").exists()


def test_the_task_specific_list_covers_the_client_list_and_no_systemic_reason():
    assert lc.TASK_SPECIFIC_REASONS <= live.TASK_SPECIFIC_REASONS
    assert live.TASK_SPECIFIC_REASONS - lc.TASK_SPECIFIC_REASONS == {"deliverable_missing"}
    for reason in live.SYSTEMIC_EXAMPLES + (served.STOP_REASON, "token_ledger_task_limit_x", "live_observer_not_ready"):
        assert not live.is_task_specific(reason), reason
    assert live.is_task_specific("token_ledger_task_limit")


# --- the network setting and the pinned host ------------------------------------------
#: The network sequence on one thread: the prewarm already on the network tuple, then the turn.
NETWORK_PROFILE = "vscode-workspace-network"
NETWORK_SCENARIO = {
    "thread_results": [thread_start(permissions=NETWORK_PROFILE),
                       thread_result(method="thread/start", sandbox={"type": EXPECTED["sandbox"], "network": True},
                                     permission_profile=NETWORK_PROFILE)],
    "at_turn_rows": [turn_start(permissions=NETWORK_PROFILE)]}


def run_argv(tmp_path, *extra):
    argv = ["run", "--mode", "rehearsal", "--task-id", TASK, "--run-order", json.dumps([TASK]), "--catalog", "bundled"]
    for name in ("prepared", "evidence", "bundle", "state", "private", "output", "receipts", "toolchain-probe"):
        argv += ["--" + name, str(tmp_path / name)]
    return argv + list(extra)


def test_network_is_required_with_two_choices(tmp_path, monkeypatch, capsys):
    assert live.NETWORKS == ("disabled", "enabled")
    monkeypatch.setattr(live, "execute", lambda args, **kwargs: pytest.fail("execute reached"))
    for extra in ((), ("--network", "on"), ("--network", "")):
        with pytest.raises(SystemExit) as raised:
            live.main(run_argv(tmp_path, *extra))
        assert raised.value.code == 2
    assert "live_controller_arguments_refused" in capsys.readouterr().err
    seen = []
    monkeypatch.setattr(live, "execute", lambda args, **kwargs: (seen.append(args.network), (0, {}))[1])
    for value in live.NETWORKS:
        assert live.main(run_argv(tmp_path, "--network", value)) == 0
    assert seen == list(live.NETWORKS)


def test_enabled_reaches_open_port_served_settings_probe_check_and_record(tmp_path, monkeypatch):
    profiles, built = [], []
    verify = toolchain.verify_probe
    monkeypatch.setattr(toolchain, "verify_probe", lambda path, **kwargs: (profiles.append(kwargs), verify(path, **kwargs))[1])

    class Settings(served.ServedSettings):
        def __init__(self, *args, **kwargs):
            built.append(kwargs)
            super().__init__(*args, **kwargs)
    monkeypatch.setattr(served, "ServedSettings", Settings)
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, network="enabled", scenario=NETWORK_SCENARIO)
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["completed"], record["reason_codes"]
    assert opened[0].options["network"] is True and opened[0].options["mode"] == "paid"
    assert built == [{"network": True}] and profiles == [{"profile": NETWORK_PROFILE, "mode": "paid"}]
    assert record["network"] == "enabled" and record["thread_policy"]["reasons"] == []
    capture = json.loads((args.output / TASK / "capture.json").read_text())
    assert capture["network"] == "enabled" and capture["handshake"]["network"] is True


def test_disabled_keeps_the_default_profile_everywhere(tmp_path, monkeypatch):
    profiles = []
    verify = toolchain.verify_probe
    monkeypatch.setattr(toolchain, "verify_probe", lambda path, **kwargs: (profiles.append(kwargs), verify(path, **kwargs))[1])
    code, record, args, opened, _ = execute(tmp_path, monkeypatch)
    assert code == live.EXIT_RECORDED and record["network"] == "disabled"
    assert opened[0].options["network"] is False and profiles == [{"profile": "vscode-workspace", "mode": "paid"}]
    # The network sequence is a mismatch when the job asked for the default sandbox.
    code, record, *_ = execute(tmp_path / "net-rows", monkeypatch, scenario=NETWORK_SCENARIO)
    assert code == live.EXIT_SYSTEMIC and "live_thread_policy_mismatch" in record["reason_codes"]


def test_an_unknown_network_value_stops_before_the_credential(tmp_path, monkeypatch):
    code, record, args, opened, reads = execute(tmp_path, monkeypatch, network="on")
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_network_refused"]
    assert reads == [] and opened == []


def test_classify_passes_the_network_flag(tmp_path, monkeypatch):
    calls = []
    wrapper = live.policy_reasons

    def spy(report, **kwargs):
        calls.append(kwargs)
        return wrapper(report, **kwargs)
    monkeypatch.setattr(live, "policy_reasons", spy)
    code, record, *_ = execute(tmp_path, monkeypatch, network="enabled", scenario=NETWORK_SCENARIO)
    assert code == live.EXIT_RECORDED, record["reason_codes"]
    assert calls == [{"require_observed": True, "network": True}]
    seen = []
    monkeypatch.setattr(served, "policy_reasons", lambda report, **kwargs: (seen.append(kwargs), [])[1])
    assert live.policy_reasons({}, require_observed=True, network=True) == []
    assert seen == [{"require_observed": True, "network": True}]


def test_capture_records_network_and_host_build(tmp_path, monkeypatch):
    for mode in ("paid", "rehearsal"):
        code, record, args, opened, _ = execute(tmp_path / mode, monkeypatch, mode=mode)
        capture = json.loads((args.output / TASK / "capture.json").read_text())
        assert capture["network"] == "disabled" and capture["host_build"] == HOST_BUILD
        assert capture["handshake"]["host_build"] == HOST_BUILD and capture["handshake"]["network"] is False
        assert set(capture["codex_binary"]) == {"pre_turn", "post_turn"}


def test_probe_profile_mismatch_refused_at_zero(tmp_path, monkeypatch):
    code, record, args, opened, reads = execute(tmp_path, monkeypatch, network="enabled", profile="vscode-workspace")
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_toolchain_probe_profile_mismatch"]
    assert reads == [] and opened == []
    code, record, args, opened, reads = execute(tmp_path / "other", monkeypatch, profile=NETWORK_PROFILE)
    assert record["reason_codes"] == ["live_toolchain_probe_profile_mismatch"] and reads == [] and opened == []


def test_a_paid_task_needs_a_probe_receipt_whose_ab_arm_was_skipped(tmp_path, monkeypatch):
    code, record, args, opened, reads = execute(tmp_path, monkeypatch)
    assert code == live.EXIT_RECORDED and record["toolchain"]["ab_slash_tmp_write"] == "skipped_paid"
    capture = json.loads((args.output / TASK / "capture.json").read_text())
    assert capture["toolchain"]["ab_slash_tmp_write"] == "skipped_paid"
    # A receipt from the rehearsal probe, with or without its A/B arm, stops the paid task before the credential.
    for probe_mode in ("ab", "rehearsal"):
        code, record, args, opened, reads = execute(tmp_path / probe_mode, monkeypatch, probe_mode=probe_mode)
        assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_toolchain_probe_mode_mismatch"]
        assert reads == [] and opened == [] and "handshake" not in record
    assert not live.is_task_specific("live_toolchain_probe_mode_mismatch")


def test_a_rehearsal_accepts_its_ab_arm_and_refuses_a_paid_receipt(tmp_path, monkeypatch):
    code, record, args, opened, reads = execute(tmp_path, monkeypatch, mode="rehearsal", probe_mode="ab")
    assert code == live.EXIT_RECORDED and record["reason_codes"] == [live.REHEARSAL_REASON]
    assert record["toolchain"]["ab_slash_tmp_write"] == AB_ARM[0]
    code, record, args, opened, reads = execute(tmp_path / "paid", monkeypatch, mode="rehearsal", probe_mode="paid")
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_toolchain_probe_mode_mismatch"]
    assert reads == [] and opened == []


def codex_row(sha256, matches):
    return {"kind": "codex", "pid": 77, "comm": "codex", "argv0": "/x/codex", "exe": "/x/codex", "source": "exe",
            "sha256": sha256, "matches": matches}


def test_codex_binary_positive_mismatch_stops_paid_before_the_turn(tmp_path, monkeypatch):
    rows = [codex_row(NATIVE_SHA256, True), codex_row("d" * 64, False)]
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"codex_rows": rows})
    assert code == live.EXIT_SYSTEMIC and record["reason_codes"] == ["live_codex_binary_mismatch"]
    assert turn_messages(opened[0]) == [] and opened[0].turns_sent == 0 and record["usage_rows"] == []
    assert record["codex_binary"]["pre_turn"] == {"rows": rows, "reasons": ["live_codex_binary_mismatch"]}
    assert record["codex_binary"]["post_turn"]["reasons"] == ["live_codex_binary_mismatch"]


def test_codex_binary_unobserved_never_stops(tmp_path, monkeypatch):
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"codex_rows": []})
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["completed"], record["reason_codes"]
    assert len(turn_messages(opened[0])) == 1
    assert record["codex_binary"]["pre_turn"] == {"rows": [], "reasons": ["live_codex_binary_unobserved"]}
    code, record, *_ = execute(tmp_path / "match", monkeypatch, scenario={"codex_rows": [codex_row(NATIVE_SHA256, True)]})
    assert code == live.EXIT_RECORDED and record["codex_binary"]["pre_turn"]["reasons"] == []


def test_rehearsal_records_codex_binary_and_never_stops(tmp_path, monkeypatch):
    rows = [codex_row("d" * 64, False)]
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, mode="rehearsal", scenario={"codex_rows": rows})
    assert code == live.EXIT_RECORDED and record["reason_codes"] == [live.REHEARSAL_REASON]
    assert record["codex_binary"]["pre_turn"]["reasons"] == ["live_codex_binary_mismatch"]
    assert record["codex_binary"]["post_turn"]["reasons"] == ["live_codex_binary_mismatch"]


def test_post_turn_codex_record_never_raises(tmp_path, monkeypatch):
    calls = []

    def rows(_):
        calls.append(1)
        if len(calls) > 1:
            raise RuntimeError("proc vanished")
        return [codex_row(NATIVE_SHA256, True)]
    code, record, args, opened, _ = execute(tmp_path, monkeypatch, scenario={"codex_rows": rows})
    assert code == live.EXIT_RECORDED and record["reason_codes"] == ["completed"], record["reason_codes"]
    assert record["codex_binary"]["pre_turn"]["reasons"] == []
    assert record["codex_binary"]["post_turn"] == "error:RuntimeError" and len(calls) == 2


# --- inputs ---------------------------------------------------------------------
def test_rehearsal_input_preparation_matches_the_paid_preparation(tmp_path, monkeypatch):
    """Same URLs, digests and reviewed plan hash as paid_gate.prepare_inputs, without the paid flag."""
    import ghcp_vm_input_bundle as inputs
    calls = {}

    def record(name):
        def download(url, destination, digest):
            calls.setdefault(name, []).append((url, destination.name, digest))
        return download

    def materialize(plan, *, reviewed_plan_sha256, dataset_parquet, reference_root, destination):
        calls.setdefault("materialize", []).append(reviewed_plan_sha256)
    monkeypatch.setattr(inputs, "materialize_ghcp_input_bundle", materialize)
    monkeypatch.setattr(paid_gate, "require_dispatch", lambda: None)
    environ = {"GHCP_LIVE_MODE": "rehearsal", "GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_RUN_ATTEMPT": "1",
               "GHCP_PAID_EXECUTION": "false"}
    monkeypatch.setattr(paid_gate, "_download", record("rehearsal"))
    (tmp_path / "a").mkdir()
    (tmp_path / "b").mkdir()
    live.prepare_inputs(tmp_path / "a" / "inputs", "rehearsal", environ)
    monkeypatch.setattr(paid_gate, "_download", record("paid"))
    paid_gate.prepare_inputs(tmp_path / "b" / "inputs")
    assert calls["rehearsal"] and calls["rehearsal"] == calls["paid"]
    assert all(url.startswith("https://huggingface.co/datasets/") for url, _, _ in calls["rehearsal"])
    assert calls["materialize"][0] == calls["materialize"][1] == paid_gate._plan()[1]["plan_sha256"]


def test_prepare_inputs_command_exit_codes(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(live, "prepare_inputs", lambda output, mode, environ: None)
    assert live.main(["prepare-inputs", "--mode", "rehearsal", "--output", str(tmp_path / "x")]) == 0
    assert json.loads(capsys.readouterr().out) == {"input_bundle_verified": True, "model_calls": 0}

    def refuse(output, mode, environ):
        raise live.Stop("live_mode_refused")
    monkeypatch.setattr(live, "prepare_inputs", refuse)
    assert live.main(["prepare-inputs", "--mode", "rehearsal", "--output", str(tmp_path / "y")]) == live.EXIT_SYSTEMIC
    assert json.loads(capsys.readouterr().out) == {"reason_codes": ["live_mode_refused"]}
    with pytest.raises(SystemExit) as raised:
        live.main(["prepare-inputs", "--mode", "free", "--output", str(tmp_path / "z")])
    assert raised.value.code == 2


def test_rehearsal_input_preparation_refuses_the_paid_flag_and_a_wrong_mode(tmp_path):
    base = {"GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_RUN_ATTEMPT": "1"}
    (tmp_path / "i").parent.mkdir(exist_ok=True)
    with pytest.raises(live.Stop, match="live_rehearsal_paid_flag_refused"):
        live.prepare_inputs(tmp_path / "i", "rehearsal", {**base, "GHCP_LIVE_MODE": "rehearsal", "GHCP_PAID_EXECUTION": "true"})
    with pytest.raises(live.Stop, match="live_mode_refused"):
        live.prepare_inputs(tmp_path / "j", "rehearsal", {**base, "GHCP_LIVE_MODE": "paid"})
    assert not (tmp_path / "i").exists() and not (tmp_path / "j").exists()


# --- plan -----------------------------------------------------------------------
def test_the_plan_orders_the_chosen_tasks_with_02aa1805_last():
    everything = ",".join(live.gate.TASK_IDS)
    order = live.plan_order(everything)
    assert sorted(order) == sorted(live.gate.TASK_IDS) and order[-1] == live.LAST_TASK
    assert order[:-1] == [task for task in live.gate.TASK_IDS if task != live.LAST_TASK]
    assert live.plan_order(TASK) == [TASK]
    for bad in ("", "nope", f"{TASK},{TASK}", TASK + ",02aa1805"):
        with pytest.raises(live.Stop, match="live_task_ids_refused"):
            live.plan_order(bad)
    assert live.check_run_order(json.dumps(order), TASK)[1] == order[:order.index(TASK)]
    with pytest.raises(live.Stop, match="live_run_order_refused"):
        live.check_run_order(json.dumps(list(reversed(order))), TASK)


def test_the_plan_command_prints_a_matrix(capsys):
    assert live.main(["plan", "--task-ids", TASK, "--mode", "paid", "--catalog", "held-1m"]) == 0
    value = json.loads(capsys.readouterr().out)
    assert value["matrix"] == {"task_id": [TASK]} and value["order"] == [TASK]
    assert live.main(["plan", "--task-ids", "bogus", "--mode", "paid", "--catalog", "held-1m"]) == 2


def test_the_held_catalog_is_pinned_and_bundled_passes_none():
    assert live.catalog_path("bundled") is None
    path = live.catalog_path("held-1m")
    assert hashlib.sha256(path.read_bytes()).hexdigest() == live.CATALOG_SHA256
    with pytest.raises(live.Stop, match="live_catalog_refused"):
        live.catalog_path("1m")


def test_prctl_must_make_the_controller_non_dumpable():
    calls = []

    def prctl(option, *args):
        calls.append(option)
        return 0 if option == live.PR_SET_DUMPABLE else 1
    with pytest.raises(live.Stop, match="live_nondumpable_refused"):
        live.set_nondumpable(prctl)
    assert calls == [live.PR_SET_DUMPABLE, live.PR_GET_DUMPABLE]
