"""LiveTaskClient with synthetic AHP streams: no host, network, model or credential."""

from collections import deque
import copy
import json
import socket
import subprocess

import pytest

import ghcp_ahp_live_client as live
import ghcp_ahp_live_served as served
import ghcp_ahp_token_ledger as ledger
from ghcp_ahp_probe import Refused

TASK = "3baa0009-5a60-4ae8-ae99-4955cb328ff3"
SESSION, CHAT, TURN = "ahp-session:/fixture", "ahp-chat:/fixture", "task-turn"
CANARY = "SYNTHETIC_LIVE_CLIENT_CREDENTIAL_0123456789"
SOL = "@provider=vscode-proxy:gpt-5.6-sol"
BUDGET = {"task_credits": "3000", "five_task_credits": "6000", "usage_timeout_seconds": 600}
LIVE_BUDGET = {**BUDGET, "usage_timeout_seconds": 1200}


@pytest.fixture(autouse=True)
def offline_only(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("live client fixture attempted a real process or network")
    monkeypatch.setattr(subprocess, "Popen", forbidden)
    monkeypatch.setattr(socket, "create_connection", forbidden)
    monkeypatch.setattr(socket.socket, "connect", forbidden)


class Clock:
    def __init__(self):
        self.value = 0.0

    def __call__(self):
        return self.value


class Port:
    def __init__(self, clock):
        self.clock, self.stream, self.sent, self.operations = clock, deque(), [], []

    def send(self, message, timeout):
        self.sent.append(copy.deepcopy(message))
        if message.get("method") == "disposeSession":
            self.operations.append("dispose")

    def receive(self, timeout):
        if self.stream:
            return self.stream.popleft()
        self.clock.value += timeout
        raise TimeoutError

    def hold_outputs(self, *, binding, timeout):
        self.operations.append("hold")
        return {"binding": binding, "writers_stopped": True, "cleanup_held": True, "synthetic": True}

    def terminate(self, timeout):
        self.operations.append("terminate")
        return True


class Outputs:
    profile, synthetic, phase, error = live.PROFILE, True, "bound", None

    def __init__(self):
        self.events = []

    def collect_and_seal(self, transport, sanitize):
        transport.hold_outputs(binding="a" * 64, timeout=1.0)
        self.events.append("sealed")
        self.phase = "sealed"

    def refuse(self, error):
        self.error = str(error)

    def after_termination(self, terminated):
        self.events.append("after_termination")
        return terminated is True

    def summary(self):
        return {"phase": self.phase, "events": list(self.events)}


class Reader:
    """Delivers the observer rows once the turn is running, as the real host would.

    ``sol_limit`` (set by setup) holds back each completed Sol response until
    the usage report of the one before it was priced: a host's observer sees a
    response complete just before codex reports its usage, never further ahead.
    """

    def __init__(self, rows=()):
        self.rows, self.skipped_lines, self.errors, self.read_bytes = list(rows), 0, [], 0
        self.gate = lambda: True
        self.sol_limit = lambda: None
        self.sol_delivered = 0

    def poll(self):
        if not self.gate():
            return []
        limit = self.sol_limit()
        rows, held = [], []
        for row in self.rows:
            if row.get("kind") == "capi_response" and row.get("event") == "response.completed":
                if held or (limit is not None and self.sol_delivered >= limit):
                    held.append(row)  # Later responses stay in order behind a held one.
                    continue
                self.sol_delivered += 1
            rows.append(row)
        self.rows = held
        return rows


def observer_rows(requests=30, *, response_model="gpt-5.6-sol-2026-03-05", request_effort="max", host_side=True):
    rows = [{"kind": "observer_installed", "process": "live-9.jsonl", "entrypoint": served.AGENT_ENTRY,
             "sha256_verified": True, "observer_sha256": "f" * 64}]
    for number in range(1, requests + 1):
        stream = f"http-{number}"
        rows += [{"kind": "capi_request", "process": "live-9.jsonl", "stream": stream, "route": "responses",
                  "model": "gpt-5.6-sol", "effort": request_effort, "body_sha256": "0" * 64, "body_bytes": 10},
                 {"kind": "capi_response", "process": "live-9.jsonl", "stream": stream, "event": "response.completed",
                  "status": "completed", "model": response_model, "effort": "max", "usage": {"input_tokens": 1},
                  "output_types": ["reasoning", "function_call"]}]
    if host_side:
        rows += [{"kind": "capi_request", "process": "live-9.jsonl", "stream": "http-99", "route": "chat_completions",
                  "model": "gpt-4o-mini", "effort": "not_reported"},
                 {"kind": "capi_response", "process": "live-9.jsonl", "stream": "http-99", "event": "http_json",
                  "status": "completed", "model": "gpt-4o-mini-2024-07-18", "effort": "not_reported"}]
    return rows


def setup(tmp_path, *, rows=None, limits=live.TaskLimits(), outputs=None, budget=None):
    clock = Clock()
    port = Port(clock)
    spool = tmp_path / "spool"
    spool.mkdir(mode=0o700)
    book = ledger.TokenLedger(tmp_path / "token-ledger.json", budget or BUDGET, [TASK],
                              profile=live.PROFILE, synthetic=True)
    reader = Reader(observer_rows() if rows is None else rows)
    settings = served.ServedSettings(reader)
    client = live.LiveTaskClient(port, SESSION, CHAT, authenticated=True, spool=spool,
                                 outputs=outputs or Outputs(), token_ledger=book, task_id=TASK, limits=limits,
                                 served=settings, clock=clock, credential=CANARY)
    reader.gate = lambda: bool(client.active or client.completed)
    reader.sol_limit = lambda: priced(book) + live.UNPRICED_RESPONSE_ALLOWANCE
    return client, port, book, clock


def priced(book):
    return sum(not row["pricing"]["duplicate"] for row in book.tasks[TASK]["usage_events"])


class Stream:
    def __init__(self):
        self.seq = 0
        self.frames = []

    def add(self, kind, **fields):
        self.seq += 1
        self.frames.append({"jsonrpc": "2.0", "method": "action", "params": {
            "channel": CHAT, "serverSeq": self.seq, "origin": None, "action": {"type": kind, **fields}}})
        return self

    def usage(self, number, *, context=1_000_000, inp=10_000, out=500, cache=8_000):
        meta = {"reasoningOutputTokens": 100, "turnTokenTotals": [{"model": SOL, "inputTokens": inp * number,
                "outputTokens": out * number, "cachedTokens": cache * number}]}
        if context is not None:
            meta["modelContextWindow"] = context
        return self.add("chat/usage", turnId=TURN, usage={"model": SOL, "inputTokens": inp, "outputTokens": out,
                                                        "cacheReadTokens": cache, "_meta": meta})


def thirty_request_turn(*, context=1_000_000):
    stream = Stream().add("chat/turnStarted", turnId=TURN, message={"text": "x"})
    stream.add("chat/responsePart", turnId=TURN, part={"kind": "markdown", "id": "commentary", "content": "I will "})
    stream.add("chat/delta", turnId=TURN, partId="commentary", content="start.")
    stream.add("chat/responsePart", turnId=TURN, part={"kind": "reasoning", "id": "think", "content": "SECRET PLAN"})
    for number in range(1, 31):
        tool = f"tool-{number}"
        stream.add("chat/toolCallStart", turnId=TURN, toolCallId=tool, toolName="shell", displayName="Shell")
        stream.add("chat/toolCallReady", turnId=TURN, toolCallId=tool, invocationMessage="python make.py",
                   toolInput="python make.py", confirmed="not-needed")
        stream.add("chat/toolCallComplete", turnId=TURN, toolCallId=tool,
                   result={"success": True, "content": [{"type": "text", "text": "ok"}]})
        stream.usage(number, context=context)
    stream.add("chat/responsePart", turnId=TURN, part={"kind": "markdown", "id": "final", "content": "Final "})
    stream.add("chat/delta", turnId=TURN, partId="final", content="answer.")
    stream.add("chat/turnComplete", turnId=TURN, duration=900_000)
    return stream


def run(client, port, stream):
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    port.stream.extend(stream.frames)
    client.run()


def test_thirty_request_tool_using_turn_completes_without_attestation(tmp_path):
    client, port, book, clock = setup(tmp_path)
    clock.value = 500.0  # Setup time before the turn does not count against the task limit.
    run(client, port, thirty_request_turn())
    assert client.status == "completed" and client.reason == "completed", client.reason
    assert len(client.tools) == 30 and client.denied == [] and client.answered_inputs == []
    assert client.final_answer() == "Final answer."
    assert [row["part_id"] for row in client.markdown_text()] == ["commentary", "final"]
    assert port.operations == ["hold", "dispose", "terminate"]
    work = [m for m in port.sent if m.get("params", {}).get("action", {}).get("type") == "chat/turnStarted"]
    assert len(work) == 1
    capture = client.capture(tmp_path / "capture.json")
    assert capture["status"] == "completed" and capture["final_answer"] == "Final answer."
    assert "SECRET PLAN" not in capture["final_answer"]
    report = capture["served_settings"]
    assert report["verified"] is True and report["sol_responses_checked"] == 30
    assert report["context_windows"] == [1_000_000] and len(report["host_side_calls"]) == 1
    receipt = capture["token_ledger"]
    assert receipt["stopped_reason"] == "completed" and len(receipt["usage_events"]) == 30
    assert ledger.verify_task_receipt(receipt) == receipt
    wire = (tmp_path / capture["transcript"]["wire_file"]).read_bytes()
    assert len(wire.splitlines()) == capture["counts"]["wire_frames"]
    assert CANARY not in wire.decode() and CANARY not in json.dumps(capture)
    assert capture["outputs"] == {"phase": "sealed", "events": ["sealed", "after_termination"]}


def test_task_limit_counts_from_turn_start_at_1800_seconds(tmp_path):
    client, port, _, clock = setup(tmp_path)
    clock.value = 1000.0
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    stream = Stream().add("chat/turnStarted", turnId=TURN)
    assert client.accept(stream.frames[0])
    # Usage every 500 s keeps the ledger's 600 s usage gap satisfied.
    for number, at in enumerate((1500.0, 2000.0, 2500.0), 1):
        clock.value = at
        assert client.accept(stream.usage(number).frames[-1])
    clock.value = 1000.0 + 1799.0
    assert client.tick()
    clock.value = 1000.0 + 1800.0
    assert not client.tick() and client.reason == "time_limit_reached"
    assert "time_limit_reached" in live.TASK_SPECIFIC_REASONS


def prompt_stream(*readies):
    stream = Stream().add("chat/turnStarted", turnId=TURN)
    for number, fields in enumerate(readies, 1):
        stream.add("chat/toolCallStart", turnId=TURN, toolCallId=f"t{number}", toolName="shell", displayName="Shell")
        stream.add("chat/toolCallReady", turnId=TURN, toolCallId=f"t{number}", invocationMessage="cmd", **fields)
    return stream


def denials(port):
    return [m["params"]["action"] for m in port.sent
            if m.get("params", {}).get("action", {}).get("type") == "chat/toolCallConfirmed"]


def test_only_confirmation_prompts_without_confirmed_are_denied(tmp_path):
    client, port, _, _ = setup(tmp_path)
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    stream = prompt_stream({"confirmed": "not-needed"}, {"confirmationTitle": "Run shell command"},
                           {"confirmationTitle": "Write file", "confirmed": "setting"}, {})
    for frame in stream.frames:
        assert client.accept(frame)
    assert denials(port) == [{"type": "chat/toolCallConfirmed", "turnId": TURN, "toolCallId": "t2",
                              "approved": False, "reason": "denied"}]
    assert client.denied == [{"turn_id": TURN, "tool_call_id": "t2", "confirmation_title": "Run shell command"}]


def test_a_1_148_0_command_prompt_with_terminal_meta_is_still_denied(tmp_path):
    # codexAgent.ts:4295-4316 at 661626d0: the same prompt plus display fields and `_meta`.
    client, port, _, _ = setup(tmp_path)
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    stream = prompt_stream({"confirmationTitle": "Run shell command", "toolInput": "cmd",
                            "workingDirectory": "file:///workspace", "environment": "remote-1",
                            "_meta": {"toolKind": "terminal", "vscode.terminalWorkingDirectory": "file:///workspace",
                                      "vscode.terminalEnvironment": "remote-1"}})
    for frame in stream.frames:
        assert client.accept(frame)
    assert denials(port) == [{"type": "chat/toolCallConfirmed", "turnId": TURN, "toolCallId": "t1",
                              "approved": False, "reason": "denied"}]
    assert client.denied == [{"turn_id": TURN, "tool_call_id": "t1", "confirmation_title": "Run shell command"}]


def test_ninth_confirmation_prompt_stops_the_task_without_answering(tmp_path):
    client, port, _, _ = setup(tmp_path)
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    stream = prompt_stream(*([{"confirmationTitle": "Run shell command"}] * 9))
    for frame in stream.frames:
        client.accept(frame)
    assert len(denials(port)) == 8
    assert client.status == "stopped" and client.reason == "approval_denial_limit"
    assert "approval_denial_limit" in live.TASK_SPECIFIC_REASONS


def test_input_requests_get_empty_completion_and_the_fourth_stops(tmp_path):
    client, port, _, _ = setup(tmp_path)
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    stream = Stream().add("chat/turnStarted", turnId=TURN)
    for number in range(4):
        stream.add("chat/inputRequested", request={"id": f"req-{number}", "questions": [{"id": "q", "title": "?"}]})
    for frame in stream.frames:
        client.accept(frame)
    answers = [m["params"]["action"] for m in port.sent
               if m.get("params", {}).get("action", {}).get("type") == "chat/inputCompleted"]
    assert answers == [{"type": "chat/inputCompleted", "requestId": f"req-{n}", "response": "accept", "answers": {}}
                       for n in range(3)]
    assert client.status == "stopped" and client.reason == "user_input_limit"


def test_served_mismatch_mid_turn_is_a_systemic_stop(tmp_path):
    client, port, _, _ = setup(tmp_path, rows=observer_rows(1, request_effort="medium"))
    run(client, port, thirty_request_turn())
    assert client.status == "stopped" and client.reason == served.STOP_REASON
    assert served.STOP_REASON not in live.TASK_SPECIFIC_REASONS
    assert port.operations == ["hold", "dispose", "terminate"]


def test_bundled_272k_context_stops_at_the_first_usage_report(tmp_path):
    client, port, _, _ = setup(tmp_path)
    run(client, port, thirty_request_turn(context=258_400))
    assert client.status == "stopped" and client.reason == served.STOP_REASON
    assert client.served.report()["reason_codes"][0] == "served_context_window_not_above_bundled"


def priced(book):
    return sum(not row["pricing"]["duplicate"] for row in book.tasks[TASK]["usage_events"])


def test_priced_usage_without_checked_sol_responses_stops_at_the_second_report(tmp_path):
    # Every request on another model (or unseen): no Sol response can be checked.
    client, port, book, _ = setup(tmp_path, rows=observer_rows(0))
    run(client, port, thirty_request_turn())
    assert client.status == "stopped" and client.reason == served.SOL_NOT_OBSERVED
    assert priced(book) == 2  # Not 30: the turn stops at the first report past the allowance of one.
    assert served.SOL_NOT_OBSERVED not in live.TASK_SPECIFIC_REASONS


def test_a_policy_change_at_turn_start_stops_the_turn_before_any_usage_is_priced(tmp_path):
    # The host restarts the thread at the first send (codexAgent.ts:6527-6534) or resends
    # the policy on every turn/start (:2028-2058): checked while the turn runs.
    rows = observer_rows() + [
        {"kind": "ipc_thread_start_result", "process": "live-9.jsonl", "stream": "ipc-1", "id": 9, "thread_id": "t2",
         "model_provider": "vscode-proxy", "approval": "never", "sandbox": {"type": "dangerFullAccess", "network": True},
         "permission_profile": ":danger-full-access", "error": False},
        {"kind": "ipc_turn_start", "process": "live-9.jsonl", "stream": "ipc-1", "id": 10, "approval": "never",
         "permissions": ":danger-full-access", "approvals_reviewer": "user"}]
    client, port, book, _ = setup(tmp_path, rows=rows)
    run(client, port, thirty_request_turn())
    assert client.status == "stopped" and client.reason == served.POLICY_MISMATCH
    assert priced(book) == 0


def test_an_auto_review_turn_start_is_a_policy_mismatch(tmp_path):
    rows = observer_rows() + [{"kind": "ipc_turn_start", "process": "live-9.jsonl", "stream": "ipc-1", "id": 10,
                               "approval": "on-request", "permissions": "vscode-workspace",
                               "approvals_reviewer": "auto_review"}]
    client, port, book, _ = setup(tmp_path, rows=rows)
    run(client, port, thirty_request_turn())
    assert client.reason == served.POLICY_MISMATCH and priced(book) == 0


@pytest.mark.parametrize("fault", [
    {"kind": "observer_error", "where": "sse_frame", "name": "SyntaxError"},
    {"kind": "observer_full"}, {"kind": "capi_stream_overflow", "stream": "http-1"},
    {"kind": "capi_request", "stream": "http-77", "route": "responses", "model": "not_reported", "effort": "not_reported"},
])
def test_a_blind_or_broken_observer_stops_the_turn_at_once(tmp_path, fault):
    rows = observer_rows() + [{"process": "live-9.jsonl", **fault}]
    client, port, book, _ = setup(tmp_path, rows=rows)
    run(client, port, thirty_request_turn())
    assert client.status == "stopped" and client.reason == served.UNREADABLE
    assert priced(book) == 0


def test_a_sol_request_that_ended_without_a_response_row_stops_the_turn(tmp_path):
    rows = observer_rows(1) + [
        {"kind": "capi_request", "process": "live-9.jsonl", "stream": "http-50", "route": "responses",
         "model": "gpt-5.6-sol", "effort": "max"},
        {"kind": "capi_headers", "process": "live-9.jsonl", "stream": "http-50", "status": 200},
        {"kind": "capi_end", "process": "live-9.jsonl", "stream": "http-50", "bytes": 900}]
    client, port, book, _ = setup(tmp_path, rows=rows)
    run(client, port, thirty_request_turn())
    assert client.reason == served.SOL_NOT_OBSERVED and priced(book) == 0


def test_more_than_32_host_side_calls_stop_the_turn(tmp_path):
    rows = observer_rows(host_side=False)
    for number in range(served.MAX_HOST_SIDE_CALLS + 1):
        rows.append({"kind": "capi_request", "process": "live-9.jsonl", "stream": f"http-h{number}",
                     "route": "chat_completions", "model": "gpt-4o-mini", "effort": "not_reported"})
    client, port, book, _ = setup(tmp_path, rows=rows)
    run(client, port, thirty_request_turn())
    assert client.reason == served.HOST_SIDE_LIMIT and priced(book) == 0


def test_a_lone_surrogate_in_a_delta_or_a_tool_preview_is_not_an_integrity_stop(tmp_path):
    # codexTerminalOutput.ts:22 cuts a long command output with String.slice, which can split a pair.
    client, port, book, _ = setup(tmp_path)
    stream = thirty_request_turn()
    for frame in stream.frames:
        action = frame["params"]["action"]
        if action["type"] == "chat/delta" and action["partId"] == "final":
            action["content"] = "answer.\ud83d"
        if action["type"] == "chat/toolCallComplete" and action["toolCallId"] == "tool-3":
            action["result"]["content"][0]["text"] = "preview \ud83d"
    run(client, port, stream)
    assert client.status == "completed" and client.reason == "completed", client.reason
    assert client.final_answer() == "Final answer.\ufffd" and client.surrogate_frames == 2
    capture = client.capture(tmp_path / "capture.json")
    assert capture["counts"]["frames_with_lone_surrogates"] == 2
    (tmp_path / capture["transcript"]["wire_file"]).read_bytes().decode("utf-8")
    assert live.encode_json({"text": "x\ud83d"}) == b'{"text": "x\\ud83d"}'
    assert live.text_safe("a\ud83d\U0001F600") == "a\ufffd\U0001F600"


def test_bindings_refuse_before_any_work(tmp_path):
    class Wrong(Outputs):
        profile = "choice1_job_tmpdir"

    class Missing:
        profile, synthetic = live.PROFILE, True
    for name, outputs in (("wrong", Wrong()), ("missing", Missing())):
        (tmp_path / name).mkdir()
        with pytest.raises(Refused, match="^token_ledger_binding_refused$"):
            setup(tmp_path / name, outputs=outputs)
    for change in ({"tool_calls": 257}, {"seconds": 1801}, {"denials": 9}, {"user_inputs": 4}, {"turns": 2}):
        with pytest.raises(Refused, match="^invalid_client_limits$"):
            live.TaskLimits(**change)
    assert live.TaskLimits() == live.TaskLimits(turns=1, tool_calls=256, seconds=1800, denials=8, user_inputs=3)


def test_one_event_over_32_mib_is_a_capture_limit(tmp_path):
    client, port, _, _ = setup(tmp_path)
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    big = Stream().add("chat/turnStarted", turnId=TURN)
    big.add("chat/delta", turnId=TURN, partId="final", content="x" * (live.MAX_EVENT_BYTES + 1))
    client.accept(big.frames[0])
    assert client.accept(big.frames[1]) is False
    assert client.reason == "capture_size_limit"


def test_a_twenty_mebibyte_event_is_streamed_to_disk(tmp_path):
    client, port, _, _ = setup(tmp_path)
    stream = Stream().add("chat/turnStarted", turnId=TURN)
    stream.add("chat/responsePart", turnId=TURN, part={"kind": "markdown", "id": "final", "content": ""})
    stream.add("chat/delta", turnId=TURN, partId="final", content="y" * (20 * 1024 * 1024))
    assert client.send_turn(TURN, "SYNTHETIC staged prompt")
    for frame in stream.frames:
        assert client.accept(frame)
    client.spool.flush()
    assert (tmp_path / "spool" / live.WIRE_SPOOL).stat().st_size > 20 * 1024 * 1024
    assert client.final_answer() == "y" * (20 * 1024 * 1024)


class PacedPort(Port):
    """One second of fake time per delivered frame, so every frame is followed by a served poll."""

    def receive(self, timeout):
        if self.stream:
            self.clock.value += 1.0
        return super().receive(timeout)


def test_a_last_sol_response_with_no_usage_report_stops_at_turn_completion(tmp_path):
    """The in-turn allowance of one unpriced response ends when the turn completes.

    Codex reports usage for each response before turn/completed, so a completed
    turn with one Sol response the ledger never priced is unknown spend, not a
    recorded task.
    """
    client, port, book, clock = setup(tmp_path, rows=observer_rows(3, host_side=False))
    stream = Stream().add("chat/turnStarted", turnId=TURN, message={"text": "x"})
    stream.usage(1).usage(2)
    stream.add("chat/responsePart", turnId=TURN, part={"kind": "markdown", "id": "final", "content": "Done."})
    stream.add("chat/turnComplete", turnId=TURN, duration=60_000)
    run(client, port, stream)
    assert client.status == "stopped" and client.reason == live.USAGE_MISSING, client.reason
    assert len(client.served.sol_responses) == 3 and priced(book) == 2
    receipt = book.task_receipt(TASK)
    assert live.USAGE_MISSING in receipt["issues"] and book.unknown is True


def test_a_completed_turn_with_every_sol_response_priced_is_recorded(tmp_path):
    client, port, book, clock = setup(tmp_path, rows=observer_rows(3, host_side=False))
    stream = Stream().add("chat/turnStarted", turnId=TURN, message={"text": "x"})
    stream.usage(1).usage(2).usage(3)
    stream.add("chat/responsePart", turnId=TURN, part={"kind": "markdown", "id": "final", "content": "Done."})
    stream.add("chat/turnComplete", turnId=TURN, duration=60_000)
    run(client, port, stream)
    assert client.status == "completed" and client.reason == "completed", client.reason
    assert len(client.served.sol_responses) == 3 and priced(book) == 3
    assert book.task_receipt(TASK)["issues"] == []


def test_sol_responses_the_ledger_never_priced_stop_the_turn_before_the_third(tmp_path):
    """The mirror of served_sol_response_not_observed: usage never reaches chat/usage."""
    client, _, book, clock = setup(tmp_path, rows=observer_rows(3, host_side=False))
    port = PacedPort(clock)
    client.transport = port
    client.served.reader.sol_limit = lambda: len(client.tools)  # Response n completes as tool n starts.
    stream = Stream().add("chat/turnStarted", turnId=TURN, message={"text": "x"})
    for number in range(1, 4):
        tool = f"tool-{number}"
        stream.add("chat/toolCallStart", turnId=TURN, toolCallId=tool, toolName="shell", displayName="Shell")
        stream.add("chat/toolCallReady", turnId=TURN, toolCallId=tool, invocationMessage="python make.py",
                   toolInput="python make.py", confirmed="not-needed")
        stream.add("chat/toolCallComplete", turnId=TURN, toolCallId=tool,
                   result={"success": True, "content": [{"type": "text", "text": "ok"}]})
    stream.add("chat/turnComplete", turnId=TURN, duration=60_000)
    run(client, port, stream)
    assert client.status == "stopped" and client.reason == live.USAGE_MISSING
    assert len(client.served.sol_responses) == 2 and priced(book) == 0 and len(client.tools) == 2
    receipt = book.task_receipt(TASK)
    assert live.USAGE_MISSING in receipt["issues"] and book.global_stop == live.USAGE_MISSING and book.unknown is True
    assert live.USAGE_MISSING not in live.TASK_SPECIFIC_REASONS
    # One response ahead of its usage report is the normal order, not a stop.
    assert live.UNPRICED_RESPONSE_ALLOWANCE == 1
