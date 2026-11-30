"""Live task port: idle reads, frame caps, log drain, allowlist, hold and kill.

No host, network, credential or model. Sockets are local socketpairs or fakes;
/proc is a fake directory; the only real process is a local Python writer.
"""

import copy
import json
import os
from pathlib import Path
import queue
import signal
import socket
import struct
import sys
import threading

import pytest

import ghcp_ahp_live_preload as preload
import ghcp_ahp_live_transport as live
from ghcp_ahp_probe import DESIRED_MODEL, ROOT_CHANNEL, Refused

CANARY = "SYNTHETIC_LIVE_TRANSPORT_CREDENTIAL_0123456789"
CHAT = "ahp-chat:/fixture"
PROMPT = "SYNTHETIC staged prompt; never sent to a model."
TURN = "task-turn"


class Clock:
    def __init__(self, value=0.0):
        self.value = value

    def __call__(self):
        return self.value


def server_frame(payload, opcode=1):
    size = len(payload)
    header = bytes([0x80 | opcode])
    if size < 126:
        header += bytes([size])
    elif size < 65536:
        header += bytes([126]) + struct.pack("!H", size)
    else:
        header += bytes([127]) + struct.pack("!Q", size)
    return header + payload


class IdleSocket:
    """recv() times out `gaps` times (advancing the fake clock), then returns data."""

    def __init__(self, clock, gaps, data):
        self.clock, self.gaps, self.data = clock, gaps, bytearray(data)
        self.timeout = None

    def settimeout(self, value):
        self.timeout = value

    def recv(self, size):
        if self.gaps:
            self.gaps -= 1
            self.clock.value += self.timeout
            raise socket.timeout
        if not self.data:
            self.clock.value += self.timeout
            raise socket.timeout
        part = bytes(self.data[:size])
        del self.data[:size]
        return part

    def sendall(self, data):
        pass

    def close(self):
        pass


def test_sixty_second_silence_is_idle_not_a_lost_stream():
    clock = Clock()
    message = json.dumps({"jsonrpc": "2.0", "method": "action", "params": {"channel": CHAT}}).encode()
    wire = live.LiveWebSocket(0, 2400.0, clock=clock, sock=IdleSocket(clock, 60, server_frame(message)))
    assert wire.receive() == json.loads(message)
    assert wire.idle_timeouts == 60 and clock.value == pytest.approx(60.0)


def test_silence_past_the_port_deadline_is_refused():
    clock = Clock()
    wire = live.LiveWebSocket(0, 30.0, clock=clock, sock=IdleSocket(clock, 10_000, b""))
    with pytest.raises(Refused, match="^live_port_deadline_exceeded$"):
        wire.receive()


def test_twenty_mebibyte_message_is_received_whole_and_33_is_refused():
    left, right = socket.socketpair()
    try:
        text = "x" * (20 * 1024 * 1024)
        payload = json.dumps({"jsonrpc": "2.0", "id": 7, "result": {"text": text}}).encode()
        sender = threading.Thread(target=right.sendall, args=(server_frame(payload),), daemon=True)
        sender.start()
        wire = live.LiveWebSocket(0, float("inf"), sock=left)
        value = wire.receive()
        sender.join(timeout=10)
        assert len(value["result"]["text"]) == len(text)
        right.sendall(bytes([0x81, 127]) + struct.pack("!Q", 33 * 1024 * 1024))
        with pytest.raises(Refused, match="^websocket_frame_limit$"):
            wire.receive()
    finally:
        left.close()
        right.close()


def test_server_ping_is_answered_under_the_write_lock_and_skipped():
    left, right = socket.socketpair()
    try:
        message = json.dumps({"jsonrpc": "2.0", "id": 1, "result": {}}).encode()
        right.sendall(server_frame(b"hi", opcode=9) + server_frame(message))
        wire = live.LiveWebSocket(0, float("inf"), sock=left)
        assert wire.receive() == {"jsonrpc": "2.0", "id": 1, "result": {}}
        right.settimeout(2)
        pong = right.recv(64)
        assert pong[0] == 0x8A  # Final pong frame from the client (masked).
    finally:
        left.close()
        right.close()


def test_host_logs_keep_draining_past_the_tail_and_the_host_exits_cleanly():
    script = ("import sys\n"
              "sys.stdout.buffer.write(b'o' * (3 * 1024 * 1024)); sys.stdout.flush()\n"
              "sys.stderr.write('e' * 300000); sys.stderr.flush()\n")
    process = live.TailProcess([sys.executable, "-c", script], {"PATH": os.environ.get("PATH", "/usr/bin:/bin")})
    record = process.finish(timeout=30)
    assert record["exit_code"] == 0  # No EPIPE: the pipe was never closed early.
    assert record["output_limit_exceeded"] is False
    assert len(process.buffers["stdout"]) == live.MAX_LOG_TAIL_BYTES
    assert process.read_bytes["stdout"] == 3 * 1024 * 1024
    assert process.dropped["stdout"] == 3 * 1024 * 1024 - live.MAX_LOG_TAIL_BYTES
    assert process.read_bytes["stderr"] == 300000 and process.dropped["stderr"] == 300000 - live.MAX_LOG_TAIL_BYTES


class FakeProcess:
    def __init__(self):
        self.process = type("Popen", (), {"pid": 4242, "returncode": None, "poll": lambda self: self.returncode})()
        self.stopped = 0

    def check(self):
        return None

    def stop(self):
        self.stopped += 1
        self.process.returncode = -9


class FakeWire:
    """In-memory AHP peer: scripted RPC replies plus pushed server frames."""

    def __init__(self, replies=None):
        self.sent, self.inbox = [], queue.Queue()
        self.replies = replies or {}
        self.closed = False
        self.deadline = None
        self.socket = self

    def shutdown(self, how):
        pass

    def send(self, value):
        self.sent.append(copy.deepcopy(value))
        if value.get("method") == "ping":
            self.inbox.put({"jsonrpc": "2.0", "id": value["id"], "result": None})
        elif type(value.get("id")) is int and "method" in value:
            reply = self.replies[value["method"]]
            reply = reply(value) if callable(reply) else reply
            self.inbox.put({"jsonrpc": "2.0", "id": value["id"], "result": reply})

    def receive(self):
        while not self.closed:
            try:
                return self.inbox.get(timeout=0.02)
            except queue.Empty:
                continue
        raise Refused("websocket_closed")

    def close(self):
        self.closed = True


def make_port(wire=None, *, mode="paid", clock=None, processes=None, ping_seconds=None):
    clock = clock or Clock()
    port = live.LivePort(wire or FakeWire(), FakeProcess(), CANARY, mode=mode, prompt=PROMPT, turn_id=TURN,
                         startup_deadline=120.0, port_deadline=2400.0, processes=processes, clock=clock,
                         ping_seconds=ping_seconds)
    return port, clock


def bound_port(**kwargs):
    port, clock = make_port(**kwargs)
    port.chat = CHAT
    return port, clock


def dispatch(action, seq=1, channel=CHAT):
    return {"jsonrpc": "2.0", "method": "dispatchAction", "params": {"channel": channel, "clientSeq": seq, "action": action}}


def turn(**changes):
    action = {"type": "chat/turnStarted", "turnId": TURN, "startedAt": "2026-11-29T00:00:00Z",
              "message": {"text": PROMPT, "origin": {"kind": "user"}, "model": copy.deepcopy(DESIRED_MODEL)}}
    action.update(changes)
    return dispatch(action)


def server(action, seq=5, channel=CHAT):
    return {"jsonrpc": "2.0", "method": "action", "params": {"channel": channel, "serverSeq": seq, "action": action}}


def snapshot_replies(mcp_disabled=True):
    root = {"resource": ROOT_CHANNEL, "state": {"agents": [{"provider": "codex",
            "protectedResources": [{"resource": "https://api.github.com"}]}],
            "config": {"values": {"githubMcpServerEnabled": False if mcp_disabled else True}}}}
    return {
        "initialize": {"protocolVersion": "1.1.0", "snapshots": [root]},
        "authenticate": {},
        "resolveSessionConfig": {"values": {"codex.permissionsPreset": "default"}},
        "createSession": {},
        "subscribe": lambda message: ({"snapshot": {"resource": message["params"]["channel"], "fromSeq": 0,
            "state": {"chats": [{"resource": CHAT}], "defaultChat": CHAT}}}
            if message["params"]["channel"].startswith("ahp-session:") else
            {"snapshot": {"resource": CHAT, "fromSeq": 0, "state": {"turns": []}}}),
    }


def test_handshake_sends_default_policy_and_no_model_or_tools(tmp_path):
    wire = FakeWire(snapshot_replies())
    port, _ = make_port(wire)
    port.initialize(tmp_path.as_uri())
    try:
        methods = [row["method"] for row in wire.sent]
        assert methods == ["initialize", "authenticate", "resolveSessionConfig", "createSession", "subscribe", "subscribe"]
        create = wire.sent[3]["params"]
        assert create["config"] == {} and wire.sent[2]["params"]["config"] == {}
        assert create["activeClient"]["tools"] == [] and create["activeClient"]["customizations"] == []
        assert wire.sent[0]["params"]["clientInfo"] == live.CLIENT_INFO
        assert port.chat == CHAT and port.deadline == 2400.0 and wire.deadline == 2400.0
        first = port.receive(timeout=1)
        assert first["id"] == "initial" and len(first["result"]["snapshots"]) == 2
        capture = json.dumps(port.handshake_capture())
        assert CANARY not in capture
    finally:
        port.terminate(timeout=1)


def test_handshake_refuses_when_github_mcp_is_not_reported_off(tmp_path):
    port, _ = make_port(FakeWire(snapshot_replies(mcp_disabled=False)))
    with pytest.raises(Refused, match="^live_mcp_not_disabled$"):
        port.initialize(tmp_path.as_uri())
    assert port.turns_sent == 0


def test_root_frames_are_counted_not_stored_and_pings_are_swallowed(tmp_path):
    wire = FakeWire(snapshot_replies())
    port, _ = make_port(wire, ping_seconds=1)
    port.initialize(tmp_path.as_uri())
    try:
        port.receive(timeout=1)  # initial snapshots
        for number in range(3):
            wire.inbox.put(server({"type": "root/agentsChanged", "agents": []}, seq=number, channel=ROOT_CHANNEL))
        wire.inbox.put(server({"type": "chat/delta", "turnId": TURN, "content": "x"}, seq=9))
        value = port.receive(timeout=3)
        assert value["params"]["action"]["type"] == "chat/delta"
        deadline = threading.Event()
        for _ in range(60):
            if port.counts["ping_replies"]:
                break
            deadline.wait(0.05)
        assert port.counts["root_frames"] == 3 and port.counts["pings_sent"] >= 1 and port.counts["ping_replies"] >= 1
        pings = [row for row in wire.sent if row.get("method") == "ping"]
        assert pings[0]["params"] == {"channel": ROOT_CHANNEL} and pings[0]["id"].startswith("live-ping-")
        with pytest.raises(TimeoutError):
            port.receive(timeout=0.05)  # No ping reply ever reaches the client.
    finally:
        port.terminate(timeout=1)


def test_idle_port_times_out_quietly_until_the_port_deadline():
    port, clock = bound_port()
    clock.value = 2399.0
    with pytest.raises(TimeoutError):
        port.receive(timeout=0.01)
    clock.value = 2400.0
    with pytest.raises(Refused, match="^live_port_deadline_exceeded$"):
        port.receive(timeout=0.01)


def test_exactly_one_staged_turn_is_allowed_and_sets_the_task_deadline():
    port, clock = bound_port()
    clock.value = 10.0
    port.send(turn(), timeout=1)
    assert port.turns_sent == 1 and port.task_deadline == 10.0 + live.TASK_SECONDS
    with pytest.raises(Refused, match="^connection_prompt_refused$"):
        port.send(turn(), timeout=1)


@pytest.mark.parametrize("change", [
    {"turnId": "other"},
    {"message": {"text": "different", "origin": {"kind": "user"}, "model": DESIRED_MODEL}},
    {"message": {"text": PROMPT, "origin": {"kind": "user"}, "model": {"id": DESIRED_MODEL["id"], "config": {}}}},
    {"extra": True},
])
def test_turn_must_match_the_staged_prompt_and_model_exactly(change):
    port, _ = bound_port()
    with pytest.raises(Refused, match="^connection_prompt_refused$"):
        port.send(turn(**change), timeout=1)
    assert port.turns_sent == 0


def test_rehearsal_mode_never_sends_a_turn():
    port, _ = bound_port(mode="rehearsal")
    with pytest.raises(Refused, match="^live_rehearsal_turn_refused$"):
        port.send(turn(), timeout=1)
    assert port.turns_sent == 0 and port.wire.sent == []


def denial(tool="tool-1", **changes):
    action = {"type": "chat/toolCallConfirmed", "turnId": TURN, "toolCallId": tool, "approved": False, "reason": "denied"}
    action.update(changes)
    return dispatch(action, seq=2)


def test_denial_only_for_a_real_pending_confirmation_and_only_once():
    port, _ = bound_port()
    port.send(turn(), timeout=1)
    with pytest.raises(Refused, match="^live_confirmation_refused$"):
        port.send(denial(), timeout=1)
    port._track(server({"type": "chat/toolCallReady", "turnId": TURN, "toolCallId": "auto", "invocationMessage": "ls",
                        "confirmed": "not-needed"}))
    with pytest.raises(Refused, match="^live_confirmation_refused$"):
        port.send(denial("auto"), timeout=1)
    port._track(server({"type": "chat/toolCallReady", "turnId": TURN, "toolCallId": "tool-1",
                        "invocationMessage": "rm -rf x", "confirmationTitle": "Run shell command"}))
    with pytest.raises(Refused, match="^live_confirmation_refused$"):
        port.send(denial(approved=True), timeout=1)
    port.send(denial(), timeout=1)
    assert port.counts["denials_sent"] == 1
    with pytest.raises(Refused, match="^live_confirmation_refused$"):
        port.send(denial(), timeout=1)


def answer(request="req-1", **changes):
    action = {"type": "chat/inputCompleted", "requestId": request, "response": "accept", "answers": {}}
    action.update(changes)
    return dispatch(action, seq=3)


def test_input_answer_only_empty_and_only_for_a_real_request():
    port, _ = bound_port()
    with pytest.raises(Refused, match="^live_input_answer_refused$"):
        port.send(answer(), timeout=1)
    port._track(server({"type": "chat/inputRequested", "request": {"id": "req-1", "questions": [{"id": "q"}]}}))
    with pytest.raises(Refused, match="^live_input_answer_refused$"):
        port.send(answer(answers={"q": {"state": "submitted"}}), timeout=1)
    with pytest.raises(Refused, match="^live_input_answer_refused$"):
        port.send(answer(response="decline"), timeout=1)
    port.send(answer(), timeout=1)
    assert port.counts["input_answers_sent"] == 1


@pytest.mark.parametrize("kind", ["chat/pendingMessageSet", "chat/turnResume", "chat/toolCallComplete",
                                  "chat/inputAnswerChanged", "session/configChanged"])
def test_any_other_work_action_is_refused(kind):
    port, _ = bound_port()
    with pytest.raises(Refused, match="^connection_work_not_allowed$"):
        port.send(dispatch({"type": kind, "turnId": TURN}), timeout=1)


def test_cancel_and_dispose_shapes_are_exact():
    port, _ = bound_port()
    cancel = dispatch({"type": "chat/turnCancelled", "turnId": TURN, "duration": 5})
    with pytest.raises(Refused, match="^connection_cancel_refused$"):
        port.send(cancel, timeout=1)  # No turn yet.
    port.send(turn(), timeout=1)
    port.send(cancel, timeout=1)
    with pytest.raises(Refused, match="^connection_dispose_refused$"):
        port.send({"jsonrpc": "2.0", "id": "dispose", "method": "disposeSession", "params": {"channel": CHAT}}, timeout=1)
    port.send({"jsonrpc": "2.0", "id": "dispose", "method": "disposeSession", "params": {"channel": port.session}}, timeout=1)
    with pytest.raises(Refused, match="^connection_work_not_allowed$"):
        port.send(dispatch({"type": "chat/turnCancelled", "turnId": TURN, "duration": 5}, channel="ahp-chat:/other"), timeout=1)


class FakeProc:
    """A fake /proc of one PID namespace; kill() and waitpid() edit it."""

    def __init__(self, root, states, *, children=(), vanish=()):
        self.root = Path(root)
        self.children, self.vanish = set(children), set(vanish)
        self.signals = []
        for pid, state in states.items():
            self.set(pid, state)

    def set(self, pid, state):
        folder = self.root / str(pid)
        folder.mkdir(exist_ok=True)
        (folder / "stat").write_text(f"{pid} (worker (x)) {state} 1 1 1\n")

    def state(self, pid):
        path = self.root / str(pid) / "stat"
        return path.read_text().rpartition(")")[2].split()[0] if path.exists() else "gone"

    def remove(self, pid):
        folder = self.root / str(pid)
        if folder.exists():
            (folder / "stat").unlink()
            folder.rmdir()

    def kill(self, pid, number):
        self.signals.append((pid, number))
        if pid in self.vanish or self.state(pid) == "gone":
            self.remove(pid)
            raise ProcessLookupError
        if number == signal.SIGSTOP and self.state(pid) not in {"Z", "X"}:
            self.set(pid, "T")
        if number == signal.SIGKILL and self.state(pid) not in {"Z", "X"}:
            self.set(pid, "Z")
            self.children.add(pid)

    def waitpid(self, pid, flags):
        assert pid == -1 and flags == os.WNOHANG
        for child in sorted(self.children):
            if self.state(child) == "Z":
                self.children.discard(child)
                self.remove(child)
                return child, 9
        if not self.children:
            raise ChildProcessError
        return 0, 0

    def table(self, **kwargs):
        return live.ProcessTable(proc_root=self.root, kill=self.kill, waitpid=self.waitpid,
                                 own_pid=lambda: 1, sleep=lambda seconds: None, require_init=False, **kwargs)


def test_hold_stops_every_writer_and_accepts_zombies_and_vanished_processes(tmp_path):
    proc = FakeProc(tmp_path, {1: "S", 20: "R", 21: "S", 22: "Z", 23: "D", 24: "X"}, children={22}, vanish={23})
    table = proc.table()
    report = table.hold(timeout=1)
    assert all(pid != 1 for pid, _ in proc.signals)  # PID 1 (this controller) is never signalled.
    assert {pid for pid, number in proc.signals if number == signal.SIGSTOP} == {20, 21, 23}
    assert proc.state(20) == proc.state(21) == "T" and proc.state(23) == "gone"
    assert proc.state(22) == "gone" and table.reaped[22] == 9  # Our zombie child was reaped.
    assert report["signal_results"]["23"] == "esrch" and report["states"]["24"] == "X"


def test_hold_refuses_when_a_process_cannot_be_stopped(tmp_path):
    proc = FakeProc(tmp_path, {1: "S", 30: "R"})
    clock = Clock()

    def kill(pid, number):
        proc.signals.append((pid, number))
        clock.value += 1  # Ignored signal; the state stays R.
    table = live.ProcessTable(proc_root=tmp_path, kill=kill, waitpid=proc.waitpid, own_pid=lambda: 1,
                              clock=clock, sleep=lambda seconds: None, require_init=False)
    with pytest.raises(Refused, match="^live_hold_unconfirmed$"):
        table.hold(timeout=3)


def test_kill_all_sigkills_everything_but_pid_one_and_reaps(tmp_path):
    proc = FakeProc(tmp_path, {1: "S", 40: "T", 41: "R", 42: "Z"}, children={42})
    table = proc.table()
    assert table.kill_all(timeout=1) is True
    assert sorted(os.listdir(tmp_path)) == ["1"]
    assert {pid for pid, number in proc.signals if number == signal.SIGKILL} == {40, 41}


def test_process_table_refuses_outside_its_own_pid_namespace(tmp_path):
    (tmp_path / "7").mkdir()
    with pytest.raises(Refused, match="^live_process_table_requires_pid_namespace$"):
        live.ProcessTable(proc_root=tmp_path, own_pid=lambda: 4242).pids()
    os.symlink("4242", tmp_path / "self")
    with pytest.raises(Refused, match="^live_process_table_requires_pid_namespace$"):
        live.ProcessTable(proc_root=tmp_path, own_pid=lambda: 1).pids()  # /proc of another namespace.


def test_hold_outputs_returns_the_collection_contract_and_stops_pings(tmp_path):
    proc = FakeProc(tmp_path, {1: "S", 50: "R"})
    port, _ = bound_port(processes=proc.table())
    result = port.hold_outputs(binding="b" * 64, timeout=1.0)
    assert result == {"binding": "b" * 64, "writers_stopped": True, "cleanup_held": True, "synthetic": False}
    assert port.held is True and port.hold_report["states"] == {"50": "T"}
    unbound, _ = bound_port()
    with pytest.raises(Refused, match="^live_hold_unavailable$"):
        unbound.hold_outputs(binding="b" * 64, timeout=1.0)


def test_terminate_kills_all_and_records_the_reaped_host_status(tmp_path):
    proc = FakeProc(tmp_path, {1: "S", 4242: "T", 60: "S"})
    port, _ = bound_port(processes=proc.table())
    assert port.terminate(timeout=1) is True
    assert port.process.process.returncode == os.waitstatus_to_exitcode(9) and port.kill_report is True
    assert port.closed and port.process.stopped == 1


def test_environment_adds_native_args_and_optional_catalog_without_any_credential(tmp_path):
    from ghcp_ahp_default_policy import NATIVE_ARGS
    state = tmp_path / "state"
    state.mkdir()
    environment = live.live_environment(tmp_path / "prepared", state)
    assert json.loads(environment["VSCODE_AGENT_HOST_CODEX_APP_SERVER_ARGS"]) == NATIVE_ARGS
    catalog = Path(live.__file__).with_name("codex_catalogs") / "codex-0.163.0-models-gpt56-sol-1m.json"
    other = tmp_path / "other"
    other.mkdir()
    held = live.live_environment(tmp_path / "prepared", other, catalog=catalog.resolve())
    args = json.loads(held["VSCODE_AGENT_HOST_CODEX_APP_SERVER_ARGS"])
    assert args[:len(NATIVE_ARGS)] == NATIVE_ARGS
    assert args[len(NATIVE_ARGS):] == ["-c", "model_catalog_json=" + json.dumps(str(catalog.resolve()))]
    with pytest.raises(Refused, match="^live_catalog_path_refused$"):
        live.native_args("relative.json")
    observed = preload.install(state, environment)
    assert observed["NODE_OPTIONS"] == "--require=" + json.dumps(str(preload.OBSERVER))
    assert observed["GHCP_AHP_LIVE_DIR"] == str(state / "live-observer")
    text = json.dumps(observed)
    assert CANARY not in text and "COPILOT_GITHUB_TOKEN" not in text and "GHCP_AHP_WIRE_SEEDS" not in text
    for inherited in ({"NODE_OPTIONS": "--require=x"}, {"GHCP_AHP_WIRE_SEEDS": "[]"}):
        fresh = tmp_path / ("fresh-" + str(len(inherited)) + next(iter(inherited)).lower())
        fresh.mkdir()
        with pytest.raises(Refused, match="^live_observer_inherited_environment_refused$"):
            preload.install(fresh, {**environment, **inherited})


def test_host_config_turns_off_mcp_and_artifact_tools_in_both_locations(tmp_path):
    live.write_host_config(tmp_path)
    for relative in ("server-data/data/User/globalStorage", "user-data/User/globalStorage"):
        assert json.loads((tmp_path / relative / "agent-host-config.json").read_text()) == live.HOST_CONFIG


def test_invalid_mode_and_binding_refuse():
    with pytest.raises(Refused, match="^live_mode_refused$"):
        make_port(mode="connection")
    with pytest.raises(Refused, match="^live_turn_binding_refused$"):
        live.LivePort(FakeWire(), FakeProcess(), CANARY, mode="paid", prompt="", turn_id=TURN,
                      startup_deadline=1.0, port_deadline=2.0)


def test_client_and_port_together_deny_a_real_prompt_and_answer_input_through_the_allowlist(tmp_path):
    import ghcp_ahp_live_client as client_module
    import ghcp_ahp_live_served as served
    import ghcp_ahp_token_ledger as ledger
    from .test_ghcp_ahp_live_client import BUDGET, TASK, Outputs, Reader, observer_rows
    wire = FakeWire(snapshot_replies())
    port, clock = make_port(wire)
    port.initialize(tmp_path.as_uri())
    spool = tmp_path / "spool"
    spool.mkdir(mode=0o700)
    book = ledger.TokenLedger(tmp_path / "token-ledger.json", BUDGET, [TASK], profile=client_module.PROFILE, synthetic=True)
    reader = Reader(observer_rows(1))
    task = client_module.LiveTaskClient(port, port.session, port.chat, authenticated=True, spool=spool, outputs=Outputs(),
                                        token_ledger=book, task_id=TASK, served=served.ServedSettings(reader),
                                        clock=clock, credential=CANARY)
    try:
        assert task.accept(port.receive(timeout=1))  # Fresh session and chat snapshots.
        assert task.send_turn(TURN, PROMPT)
        assert port.turns_sent == 1
        for seq, action in enumerate((
                {"type": "chat/turnStarted", "turnId": TURN},
                {"type": "chat/toolCallStart", "turnId": TURN, "toolCallId": "p1", "toolName": "shell", "displayName": "Shell"},
                {"type": "chat/toolCallReady", "turnId": TURN, "toolCallId": "p1", "invocationMessage": "sudo x",
                 "confirmationTitle": "Run shell command"},
                {"type": "chat/inputRequested", "request": {"id": "r1", "questions": [{"id": "q"}]}}), 10):
            wire.inbox.put(server(action, seq=seq))
        for _ in range(4):
            for _ in range(100):
                try:
                    frame = port.receive(timeout=0.05)
                    break
                except TimeoutError:
                    continue
            assert task.accept(frame), task.reason
        kinds = [row["params"]["action"]["type"] for row in wire.sent if row.get("method") == "dispatchAction"]
        assert kinds == ["chat/turnStarted", "chat/toolCallConfirmed", "chat/inputCompleted"]
        assert port.counts["denials_sent"] == 1 and port.counts["input_answers_sent"] == 1
    finally:
        port.terminate(timeout=1)


# --- host broadcast traffic, preset check, advertised Sol ---------------------------
def broadcast(method, **params):
    return {"jsonrpc": "2.0", "method": method, "params": params}


def receive_next(port, attempts=200):
    for _ in range(attempts):
        try:
            return port.receive(timeout=0.05)
        except TimeoutError:
            continue
    raise AssertionError("no frame reached the client")


def test_host_notifications_and_reverse_requests_never_reach_the_client(tmp_path):
    # protocolServerHandler.ts:4113-4131 broadcasts these to every client, unsubscribed or not.
    wire = FakeWire(snapshot_replies())
    port, _ = make_port(wire)
    port.initialize(tmp_path.as_uri())
    try:
        port.receive(timeout=1)
        wire.inbox.put(broadcast("root/sessionAdded", summary={"resource": "ahp-session:/x", "title": "PRIVATE"}))
        wire.inbox.put(broadcast("root/sessionSummaryChanged", session="ahp-session:/x", changes={"status": 2}))
        wire.inbox.put({"jsonrpc": "2.0", "id": 77, "method": "resourceRead", "params": {"uri": "file:///x"}})
        wire.inbox.put(server({"type": "chat/delta", "turnId": TURN, "content": "x"}, seq=9))
        value = receive_next(port)
        assert value["params"]["action"]["type"] == "chat/delta"
        with pytest.raises(TimeoutError):
            port.receive(timeout=0.05)
        assert port.counts["host_notifications"] == 2 and port.counts["reverse_requests"] == 1
        errors = [row for row in wire.sent if "error" in row]
        assert errors == [{"jsonrpc": "2.0", "id": 77, "error": {"code": live.METHOD_NOT_FOUND, "message": "Method not found"}}]
        capture = port.handshake_capture()
        assert capture["host_notification_methods"] == {"resourceRead": 1, "root/sessionAdded": 1,
                                                        "root/sessionSummaryChanged": 1}
        assert "PRIVATE" not in json.dumps(capture)
    finally:
        port.terminate(timeout=1)


def test_a_thirty_request_turn_completes_through_the_port_with_broadcasts_mid_turn(tmp_path):
    import ghcp_ahp_live_client as client_module
    import ghcp_ahp_live_served as served
    import ghcp_ahp_token_ledger as ledger
    from .test_ghcp_ahp_live_client import BUDGET, TASK, Outputs, Reader, observer_rows, priced, thirty_request_turn
    class Table:
        reaped = {}

        def hold(self, timeout):
            return {"held_processes": 0}

        def kill_all(self, timeout):
            return True
    wire = FakeWire(snapshot_replies())
    port, clock = make_port(wire, processes=Table())
    port.initialize(tmp_path.as_uri())
    spool = tmp_path / "spool"
    spool.mkdir(mode=0o700)
    book = ledger.TokenLedger(tmp_path / "token-ledger.json", BUDGET, [TASK], profile=client_module.PROFILE, synthetic=True)
    reader = Reader(observer_rows())
    reader.sol_limit = lambda: priced(book) + client_module.UNPRICED_RESPONSE_ALLOWANCE
    task = client_module.LiveTaskClient(port, port.session, port.chat, authenticated=True, spool=spool, outputs=Outputs(),
                                        token_ledger=book, task_id=TASK, served=served.ServedSettings(reader),
                                        clock=clock, credential=CANARY)
    try:
        assert task.accept(port.receive(timeout=1))
        assert task.send_turn(TURN, PROMPT)
        injected = 0
        for number, frame in enumerate(thirty_request_turn().frames):
            frame["params"]["channel"] = CHAT
            wire.inbox.put(frame)
            if number % 10 == 1:
                injected += 1
                wire.inbox.put(broadcast("root/sessionSummaryChanged", session=port.session, changes={"status": 2}))
                wire.inbox.put(broadcast("root/sessionAdded", summary={"resource": port.session}))
                wire.inbox.put({"jsonrpc": "2.0", "id": "reverse-" + str(number), "method": "x/unknown", "params": {}})
        while task.status == "open":
            task.accept(receive_next(port))
            if task.completed and not task.active:
                task.finish()
        assert task.status == "completed" and task.reason == "completed", task.reason
        assert injected >= 10 and len(task.tools) == 30
        assert port.counts["host_notifications"] == 2 * injected and port.counts["reverse_requests"] == injected
    finally:
        port.terminate(timeout=1)


def test_a_resolved_auto_review_preset_is_refused_before_create_session(tmp_path):
    replies = snapshot_replies()
    replies["resolveSessionConfig"] = {"values": {"codex.permissionsPreset": "auto-review",
                                                  "codex.approvalPolicy": "on-request"}}
    wire = FakeWire(replies)
    port, _ = make_port(wire)
    with pytest.raises(Refused, match="^management_default_policy_readback_refused$"):
        port.initialize(tmp_path.as_uri())
    assert [row["method"] for row in wire.sent] == ["initialize", "authenticate", "resolveSessionConfig"]
    replies["resolveSessionConfig"] = {"values": {"codex.permissionsPreset": "default", "codex.webSearchMode": "live"}}
    port, _ = make_port(FakeWire(replies))
    with pytest.raises(Refused, match="^management_default_policy_readback_refused$"):
        port.initialize(tmp_path.as_uri())


def capi_entry(slug):
    """codexAgent.ts:2357-2392 (_refreshCopilotModels): CAPI /models, group 'copilot'."""
    return {"id": "@provider=vscode-proxy:" + slug, "provider": "codex", "name": slug.upper(),
            "maxContextWindow": 1_050_000, "configSchema": {"type": "object", "properties": {
                "thinkingLevel": {"type": "string", "enum": ["low", "medium", "high", "xhigh", "max"]},
                "contextSize": {"type": "number", "enum": [272_000, 1_000_000]}}},
            "_meta": {"modelGroupId": "copilot"}}


def native_entry(slug):
    """codexAgent.ts:2402-2471 (_refreshCodexModels): model/list under model_provider vscode-proxy."""
    return {"id": "@provider=vscode-proxy:" + slug, "provider": "codex", "name": slug,
            "configSchema": {"type": "object", "properties": {
                "thinkingLevel": {"type": "string", "enum": ["low", "medium", "high", "xhigh", "max"]}}},
            "_meta": {"modelGroupId": "vscode-proxy"}}


NATIVE_SLUGS = ["gpt-6-astra", "gpt-6-sol", "gpt-5.6-sol", "gpt-5.6-terra", "gpt-5.5"]


def advertised_after(tmp_path, models):
    """The real LivePort, with one root/agentsChanged carrying the codex agent's models."""
    wire = FakeWire(snapshot_replies())
    port, _ = make_port(wire)
    port.initialize(tmp_path.as_uri())
    try:
        wire.inbox.put(server({"type": "root/agentsChanged", "agents": [{"provider": "codex", "models": models}]},
                              seq=3, channel=ROOT_CHANNEL))
        for _ in range(200):
            if port.latest_agents_frame is not None:
                break
            threading.Event().wait(0.01)
        return port.sol_advertised(), port.handshake_capture()["sol_catalog_entry"]
    finally:
        port.terminate(timeout=1)


def test_an_entitled_token_with_the_native_duplicate_is_advertised(tmp_path):
    # Copilot list first, then the native list (codexAgent.ts:2295); both carry the same Sol id.
    models = [capi_entry("gpt-5.6-sol"), capi_entry("gpt-5.5")] + [native_entry(slug) for slug in NATIVE_SLUGS]
    advertised, entry = advertised_after(tmp_path, models)
    assert advertised is True and entry["status"] == "advertised" and entry["index"] == 0
    assert entry["entries"] == [{"index": 0, "group": "copilot"}, {"index": 4, "group": "vscode-proxy"}]
    assert entry["offers_effort_max"] is True and entry["offers_context_1m"] is True


@pytest.mark.parametrize("models, status", [
    # CAPI does not list Sol for this token: only the bundled or held catalog does.
    ([capi_entry("gpt-5.5")] + [native_entry(slug) for slug in NATIVE_SLUGS], "not_from_copilot"),
    ([capi_entry("gpt-5.6-sol"), capi_entry("gpt-5.6-sol")], "ambiguous"),
    # The host's .find would take the native entry first.
    ([native_entry("gpt-5.6-sol"), capi_entry("gpt-5.6-sol")], "copilot_entry_not_first"),
    ([capi_entry("gpt-5.5")], "absent"),
])
def test_sol_from_anything_but_one_first_copilot_entry_is_refused(tmp_path, models, status):
    advertised, entry = advertised_after(tmp_path, models)
    assert advertised is False and entry["status"] == status


def test_sol_is_advertised_only_from_the_latest_codex_catalog(tmp_path):
    wire = FakeWire(snapshot_replies())
    port, _ = make_port(wire)
    port.initialize(tmp_path.as_uri())
    try:
        assert port.sol_advertised() is False  # The initialize snapshot carries no models yet.
        agent = {"provider": "codex", "models": [capi_entry("gpt-5.6-sol"), capi_entry("gpt-5.6")]}
        wire.inbox.put(server({"type": "root/agentsChanged", "agents": [agent]}, seq=3, channel=ROOT_CHANNEL))
        for _ in range(200):
            if port.sol_advertised():
                break
            threading.Event().wait(0.01)
        assert port.sol_advertised() is True
        agent["models"] = [capi_entry("gpt-5.6")]
        wire.inbox.put(server({"type": "root/agentsChanged", "agents": [agent]}, seq=4, channel=ROOT_CHANNEL))
        for _ in range(200):
            if not port.sol_advertised():
                break
            threading.Event().wait(0.01)
        assert port.sol_advertised() is False
        assert port.handshake_capture()["advertised"]["model_status"] == "absent"
    finally:
        port.terminate(timeout=1)
