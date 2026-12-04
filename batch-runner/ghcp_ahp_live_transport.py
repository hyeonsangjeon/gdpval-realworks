"""Live AHP task port for one fixed-five task under the unpatched default policy.

This is the transport for the live solve path (option 3: unpatched host, no
policy override). It differs from the connection-only port in these ways:

- The agent host server is pinned to 1.148.0 (ghcp_ahp_live_host_pin.json),
  beside the pinned CLI 1.144.0: the host gets
  ``VSCODE_CLI_INITIAL_AH_VERSION``, ``host_pin.verify`` checks the preseeded
  server on disk before launch, and initialize refuses any other served build
  (``live_host_build_mismatch``) before ``authenticate``. VS Code citations
  below are at that server's commit, 661626d0.
- A quiet socket is idle, not lost: reads wait until the port deadline.
  The server pings every 10 s and closes a client that is silent for 20 s
  (protocolServerHandler.ts:153-154, :859-872); any inbound data resets that
  timer (:873-875). The client sends its own AHP ``ping`` every 15 s
  (answered at :896-902), and its METHOD_NOT_FOUND replies count as data too.
- One message may be up to 32 MiB; there is no total wire cap.
- Deadlines are split: startup 120 s, task 1,800 s from the turn, port 2,400 s.
- Host logs keep draining; only the last 256 KiB per stream is kept.
- Root-channel frames are counted, not stored, except that the latest
  root/agentsChanged catalog is kept so ``sol_advertised`` can check before
  the turn that CAPI offers DESIRED_MODEL to this token. The event queue
  holds 4,096. Under NATIVE_ARGS (model_provider vscode-proxy) the codex
  agent lists Sol twice with the same id: once from CAPI /models (group
  ``copilot``) and once from the native model/list (group ``vscode-proxy``,
  from the bundled or held catalog, whatever the token may use;
  codexAgent.ts:2303, :2372, :2392, :2437-2474). So the check
  (``sol_catalog_entry``) requires exactly one ``copilot`` entry with that id
  and requires it to be the first entry with that id, the one the host's
  ``.find`` uses (codexAgent.ts:1898-1913, :1977-1985); the native duplicate
  is ignored, and a native-only listing is refused.
- Host broadcast traffic never reaches the client: every top-level
  notification (``method`` other than ``action``, for example root/sessionAdded
  or root/sessionSummaryChanged, which protocolServerHandler.ts:4816-4834
  sends to every client through ``client.channels``) is counted per method
  with a small redacted sample.
  A server-to-client request (``method`` and ``id``) gets a JSON-RPC -32601
  error and is counted; it is never enqueued.
- initialize also checks the resolved session config with the zero-turn
  rule (ghcp_ahp_default_policy.validate_resolved): permissions preset
  ``default`` and the resolver defaults, refused at $0 otherwise (an
  ``auto-review`` preset has the same approval and sandbox but routes
  approvals to a model reviewer).
- ``network=True`` sends the one session setting ``codex.networkAccessEnabled``
  = true in resolveSessionConfig and createSession, in place of ``{}``. The
  resolved value must read back exactly true
  (``live_network_policy_readback_refused``); the rest of the resolved
  values still go through validate_resolved. With ``network=False`` both
  frames are the ones exp043 sent.
- The send allowlist is exact: one staged turn, denials only for prompts the
  host really asked for, empty answers only for real input requests, cancel,
  dispose, and the port's own pings. Rehearsal mode never sends a turn.
- hold_outputs SIGSTOPs every process in this job's PID namespace except
  PID 1; terminate SIGKILLs them all and reaps.

Nothing here reads a credential source. The caller passes the credential, and
it travels only in the ``authenticate`` RPC, never in the host environment.
"""

from __future__ import annotations

from contextlib import contextmanager
import copy
import errno
import json
import os
from pathlib import Path
import queue
import re
import secrets
import signal
import socket
import struct
import threading
import time
import uuid

from ghcp_ahp_connection_transport import ConnectionPort, RESOURCE, require_namespace
from ghcp_ahp_diagnostics import NOT_REPORTED, advertised_models
import ghcp_ahp_live_host_pin as host_pin
from ghcp_ahp_probe import (DESIRED_MODEL, ROOT_CHANNEL, CapturedProcess, Refused, WebSocket, child_environment,
                            encode_frame, load_manifest, require_runner, save_json, strict_json, verify_prepared)

SCHEMA = "ghcp-ahp-live-transport-v1"
COPILOT_MODEL_GROUP = "copilot"  # codexAgent.ts:295 CODEX_COPILOT_MODEL_GROUP; agentModelSource.ts modelGroupId
MODES = ("paid", "rehearsal")
STARTUP_SECONDS = 120
TASK_SECONDS = 1800
PORT_SECONDS = 2400
MAX_MESSAGE_BYTES = 32 * 1024 * 1024
MAX_LOG_TAIL_BYTES = 256 * 1024
EVENT_QUEUE = 4096
PING_SECONDS = 15
RECV_SLICE_SECONDS = 1.0
QUEUE_PUT_SECONDS = 10.0
HOLD_SECONDS = 5.0
KILL_SECONDS = 5.0
# Default policy (choice 3): no preset, approval, sandbox, network or web key.
POLICY = {}
# The network profile: one session setting, no preset. The host maps workspace-write plus
# this key to its vscode-workspace-network sandbox profile (codexLaunchConfig.ts:56-64).
NETWORK_KEY = "codex.networkAccessEnabled"
NETWORK_POLICY = {NETWORK_KEY: True}
CLIENT_INFO = {"name": "ghcp-ahp-live-task", "version": "1"}
HOST_CONFIG = {"githubMcpServerEnabled": False, "artifactTools": False, "mcpServers": {}}
# Stopped (T/t), zombie (Z) and dead (X) processes cannot write any more.
HELD_STATES = frozenset("TtZX")
GONE_STATES = frozenset("ZX")
DENIAL_REASON = "denied"  # ToolCallCancellationReason.Denied
METHOD_NOT_FOUND = -32601
MAX_NOTIFICATION_SAMPLES = 16
EMPTY_INPUT_RESPONSE = "accept"  # ChatInputResponseKind.Accept, with no answers


def native_args(catalog=None):
    """NATIVE_ARGS from the zero-turn profile, plus the held catalog if chosen.

    ``model_catalog_json`` is read at app-server startup only (codex
    config_toml.rs@83086188:404-406). It is passed as a TOML string.
    """
    from ghcp_ahp_default_policy import NATIVE_ARGS
    args = list(NATIVE_ARGS)
    if catalog is not None:
        catalog = Path(catalog)
        if (not catalog.is_absolute() or ".." in catalog.parts or not catalog.is_file()
                or any(part.is_symlink() for part in (catalog, *catalog.parents))):
            raise Refused("live_catalog_path_refused")
        args += ["-c", "model_catalog_json=" + json.dumps(str(catalog))]
    return args


def live_environment(prepared, state, *, catalog=None):
    """child_environment, the native launch arguments and the pinned server; no credential seeds."""
    environment = child_environment(prepared, state)
    environment["VSCODE_AGENT_HOST_CODEX_APP_SERVER_ARGS"] = json.dumps(native_args(catalog))
    environment.update(host_pin.env())
    return environment


def write_host_config(state):
    """Turn off GitHub MCP and artifact tools in this fresh host's config.

    The zero-turn path proved the server-data location (probe.py:678-683);
    the connection path wrote the user-data one. Both are owned by this run.
    """
    for relative in ("server-data/data/User/globalStorage", "user-data/User/globalStorage"):
        save_json(state / relative / "agent-host-config.json", HOST_CONFIG)



def _group(model):
    meta = model.get("_meta")
    return meta.get("modelGroupId", NOT_REPORTED) if isinstance(meta, dict) else NOT_REPORTED


def sol_catalog_entry(models):
    """Which codex-agent entry with DESIRED_MODEL's id the host would use, and whether it came from CAPI.

    ``advertised`` only when exactly one entry with that id is in the
    ``copilot`` group (CAPI /models listed Sol for this token) and it is the
    first entry with that id. The schema offers (effort max, 1M context) are
    recorded, not required.
    """
    if not isinstance(models, list):
        return {"status": NOT_REPORTED, "entries": []}
    same = [(index, model) for index, model in enumerate(models)
            if isinstance(model, dict) and model.get("id") == DESIRED_MODEL["id"]]
    entries = [{"index": index, "group": _group(model)} for index, model in same]
    copilot = [(index, model) for index, model in same if _group(model) == COPILOT_MODEL_GROUP]
    if not copilot:
        status = "absent" if not same else "not_from_copilot"
    elif len(copilot) > 1:
        status = "ambiguous"
    elif copilot[0][0] != same[0][0]:
        status = "copilot_entry_not_first"
    else:
        status = "advertised"
    selected = copilot[0][1] if len(copilot) == 1 else {}
    schema = selected.get("configSchema") if isinstance(selected.get("configSchema"), dict) else {}
    properties = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
    effort = properties.get("thinkingLevel") if isinstance(properties.get("thinkingLevel"), dict) else {}
    context = properties.get("contextSize") if isinstance(properties.get("contextSize"), dict) else {}
    efforts = effort.get("enum") if isinstance(effort.get("enum"), list) else []
    sizes = context.get("enum") if isinstance(context.get("enum"), list) else []
    return {"status": status, "entries": entries, "group": COPILOT_MODEL_GROUP,
            "index": copilot[0][0] if len(copilot) == 1 else None,
            "offers_effort_max": DESIRED_MODEL["config"]["thinkingLevel"] in efforts,
            "offers_context_1m": DESIRED_MODEL["config"]["contextSize"] in sizes,
            "max_context_window": selected.get("maxContextWindow", NOT_REPORTED)}

class TailProcess(CapturedProcess):
    """Keep draining host output; retain only the last 256 KiB per stream.

    The base reader stops and closes the pipe at the cap (probe.py:340-349),
    which can give the host EPIPE. This one never closes early.
    """

    def __init__(self, command, environment, cwd=None):
        self.dropped = {"stdout": 0, "stderr": 0}
        self.read_bytes = {"stdout": 0, "stderr": 0}
        super().__init__(command, environment, cwd=cwd)

    def _read(self, name, stream):
        reader = getattr(stream, "read1", stream.read)
        try:
            while part := reader(65536):
                buffer = self.buffers[name]
                buffer.extend(part)
                self.read_bytes[name] += len(part)
                excess = len(buffer) - MAX_LOG_TAIL_BYTES
                if excess > 0:
                    del buffer[:excess]
                    self.dropped[name] += excess
        except (OSError, ValueError):
            pass
        finally:
            stream.close()

    def check(self):
        return None  # Output volume never stops the host.

    def record(self):
        value = super().record()
        value.update(output_limit_exceeded=False, tail_bytes=MAX_LOG_TAIL_BYTES,
                     dropped_bytes=dict(self.dropped), read_bytes=dict(self.read_bytes))
        return value


class ProcessTable:
    """Signals for every process of THIS job's PID namespace, never PID 1.

    Production requires PID 1 and a /proc mounted for this namespace, so a
    PID read from /proc is the same PID that kill() reaches. Tests inject a
    fake /proc root and fake kill/waitpid with ``require_init=False``.
    """

    def __init__(self, *, proc_root="/proc", kill=os.kill, waitpid=os.waitpid, own_pid=os.getpid,
                 clock=time.monotonic, sleep=time.sleep, require_init=True):
        self.proc_root, self.kill, self.waitpid = Path(proc_root), kill, waitpid
        self.own_pid, self.clock, self.sleep = own_pid, clock, sleep
        self.require_init = require_init
        self.reaped = {}

    def _require(self):
        if self.require_init:
            try:
                own = os.readlink(self.proc_root / "self")
            except OSError:
                own = ""
            if self.own_pid() != 1 or own != "1":
                raise Refused("live_process_table_requires_pid_namespace")

    def pids(self):
        self._require()
        own = self.own_pid()
        try:
            names = os.listdir(self.proc_root)
        except OSError:
            raise Refused("live_process_table_unreadable") from None
        return sorted(int(name) for name in names if name.isdigit() and int(name) not in {1, own})

    def state(self, pid):
        try:
            text = (self.proc_root / str(pid) / "stat").read_text()
        except (FileNotFoundError, ProcessLookupError):
            return "gone"
        except OSError:
            return "unknown"
        tail = text.rpartition(")")[2].split()
        return tail[0] if tail else "unknown"

    def reap(self):
        reaped = []
        while True:
            try:
                pid, status = self.waitpid(-1, os.WNOHANG)
            except ChildProcessError:
                break
            except OSError as error:
                if error.errno == errno.EINTR:
                    continue
                break
            if pid == 0:
                break
            self.reaped[pid] = status
            reaped.append(pid)
        return reaped

    def _signal(self, pid, number):
        try:
            self.kill(pid, number)
            return "sent"
        except ProcessLookupError:
            return "esrch"
        except PermissionError:
            return "eperm"

    def hold(self, timeout=HOLD_SECONDS):
        """SIGSTOP all but PID 1 until every process is stopped, a zombie or gone."""
        deadline = self.clock() + timeout
        signalled, results, stable = set(), {}, 0
        while True:
            self.reap()
            states = {pid: self.state(pid) for pid in self.pids()}
            pending = [pid for pid, value in states.items() if value not in HELD_STATES and value != "gone"]
            if not pending:
                stable += 1
                if stable >= 2:
                    return {"held_processes": len(states), "signalled": len(signalled),
                            "states": {str(pid): value for pid, value in sorted(states.items())},
                            "signal_results": dict(sorted(results.items())), "reaped": len(self.reaped)}
            else:
                stable = 0
                for pid in pending:
                    results[str(pid)] = self._signal(pid, signal.SIGSTOP)
                    signalled.add(pid)
            if self.clock() >= deadline:
                raise Refused("live_hold_unconfirmed")
            self.sleep(0.01)

    def kill_all(self, timeout=KILL_SECONDS):
        """SIGKILL all but PID 1 and reap; True only when none is left."""
        deadline = self.clock() + timeout
        while True:
            self.reap()
            states = {pid: self.state(pid) for pid in self.pids()}
            left = [pid for pid, value in states.items() if value != "gone"]
            if not left:
                return True
            # A zombie whose parent is still alive is reaped once that parent
            # dies and the zombie is re-parented to this PID 1.
            for pid in left:
                if states[pid] not in GONE_STATES:
                    self._signal(pid, signal.SIGKILL)
            if self.clock() >= deadline:
                return False
            self.sleep(0.01)


class LiveWebSocket(WebSocket):
    """Idle-tolerant client socket: a quiet read waits until the deadline.

    Reuses the probe's upgrade. Per message 32 MiB, no total cap. Pass
    ``sock`` to wrap an already upgraded socket (tests).
    """

    def __init__(self, port, deadline, *, connection_token=None, clock=time.monotonic,
                 recv_slice=RECV_SLICE_SECONDS, sock=None):
        self.clock, self.recv_slice = clock, recv_slice
        self.write_lock = threading.Lock()
        self.idle_timeouts = 0
        self.closed = False
        if sock is None:
            super().__init__(port, deadline, connection_token=connection_token)
        else:
            self.deadline, self.buffer, self.total, self.socket = deadline, bytearray(), 0, sock

    def _receive(self):
        while True:
            if self.closed:
                raise Refused("websocket_closed")
            remaining = self.deadline - self.clock()
            if remaining <= 0:
                raise Refused("live_port_deadline_exceeded")
            self.socket.settimeout(min(self.recv_slice, remaining))
            try:
                part = self.socket.recv(1024 * 1024)
            except socket.timeout:
                self.idle_timeouts += 1
                continue
            if not part:
                raise Refused("websocket_closed")
            self.total += len(part)
            self.buffer.extend(part)
            return

    def send(self, value):
        payload = json.dumps(value, allow_nan=False).encode()
        if len(payload) > 1024 * 1024:
            raise Refused("live_client_message_limit")
        with self.write_lock:
            self.socket.sendall(encode_frame(payload))

    def receive(self):
        fragments = bytearray()
        while True:
            first, second = self._take(2)
            if first & 0x70 or second & 0x80:
                raise Refused("unsupported_websocket_frame")
            final, opcode = bool(first & 0x80), first & 0x0F
            size = second & 0x7F
            if size == 126:
                size = struct.unpack("!H", self._take(2))[0]
            elif size == 127:
                size = struct.unpack("!Q", self._take(8))[0]
            if size > MAX_MESSAGE_BYTES or len(fragments) + size > MAX_MESSAGE_BYTES:
                raise Refused("websocket_frame_limit")
            payload = self._take(size)
            if opcode == 8:
                raise Refused("websocket_closed")
            if opcode in (9, 10):
                if not final or size > 125:
                    raise Refused("invalid_websocket_control")
                if opcode == 9:
                    with self.write_lock:
                        self.socket.sendall(encode_frame(payload, opcode=10))
                continue
            if opcode not in (0, 1) or (opcode == 0 and not fragments) or (opcode == 1 and fragments):
                raise Refused("unexpected_websocket_opcode")
            fragments.extend(payload)
            if final:
                return strict_json(fragments.decode())

    def close(self):
        self.closed = True
        super().close()


def _action(message):
    params = message.get("params") if isinstance(message, dict) else None
    action = params.get("action") if isinstance(params, dict) else None
    return params if isinstance(params, dict) else {}, action if isinstance(action, dict) else {}


class LivePort(ConnectionPort):
    """One authenticated session and chat; reader, pinger and exact allowlist.

    Reuses ConnectionPort.rpc for the six handshake RPCs (initialize,
    authenticate, resolveSessionConfig, createSession, subscribe x2).
    """

    def __init__(self, wire, process, credential, *, mode, prompt, turn_id, startup_deadline, port_deadline,
                 observer_state=None, processes=None, clock=time.monotonic, ping_seconds=PING_SECONDS,
                 network=False):
        if mode not in MODES:
            raise Refused("live_mode_refused")
        if type(network) is not bool:
            raise Refused("live_network_refused")
        if mode == "paid" and (not isinstance(prompt, str) or not prompt
                               or not isinstance(turn_id, str) or not re.fullmatch(r"[A-Za-z0-9._:-]{1,160}", turn_id)):
            raise Refused("live_turn_binding_refused")
        if ping_seconds is not None and (type(ping_seconds) not in (int, float) or not 1 <= ping_seconds <= 60):
            raise Refused("live_ping_interval_refused")
        super().__init__(wire, process, startup_deadline, credential, observer_state=observer_state)
        self.mode, self.prompt, self.turn_id = mode, prompt, turn_id
        self.startup_deadline, self.port_deadline = startup_deadline, port_deadline
        self.task_deadline = None
        self.clock = clock
        self.ping_seconds = ping_seconds
        self.processes = processes
        self.events = queue.Queue(maxsize=EVENT_QUEUE)
        self.counts = {"root_frames": 0, "events": 0, "max_queue_depth": 0, "pings_sent": 0,
                       "ping_replies": 0, "ping_errors": 0, "denials_sent": 0, "input_answers_sent": 0,
                       "host_notifications": 0, "reverse_requests": 0, "reverse_request_errors": 0}
        self.notification_methods = {}
        self.notification_samples = []
        self.latest_agents_frame = None
        self.pending_confirmations = set()
        self.pending_inputs = set()
        self.answered = set()
        self.held = False
        self.hold_report = None
        self.kill_report = None
        self.pinger = None
        self.stop_event = threading.Event()
        self.network = network
        self.requested_policy = NETWORK_POLICY if network else POLICY
        # The pinned server (ghcp_ahp_live_host_pin): set by initialize and open_live_port.
        self.host_build = self.observed_build = self.host_cache = self.host_pin_sha256 = None
        self.override_logged = None

    def _remaining(self):
        remaining = self.deadline - self.clock()
        if remaining <= 0:
            raise Refused("live_startup_deadline_exceeded" if self.chat is None else "live_port_deadline_exceeded")
        return remaining

    def initialize(self, workspace):
        """The connection handshake: the pinned build, the requested policy and an MCP-off check."""
        self.workspace_uri = workspace
        client_id = str(uuid.uuid4())
        initialized = self.rpc("initialize", {"channel": ROOT_CHANNEL, "protocolVersions": ["1.1.0"],
            "clientId": client_id, "clientInfo": dict(CLIENT_INFO),
            "initialSubscriptions": [ROOT_CHANNEL], "locale": "en-US"})
        self.initialize_response = self._safe(initialized)
        if initialized.get("protocolVersion") != "1.1.0":
            raise Refused("connection_protocol_refused")
        # The served build, from the raw result, before anything else is checked or sent.
        self.observed_build = host_pin.observed_build(initialized)
        self.host_build = host_pin.check_handshake(initialized)
        roots = [s for s in initialized.get("snapshots", []) if s.get("resource") == ROOT_CHANNEL]
        agents = [a for s in roots for a in s.get("state", {}).get("agents", []) if a.get("provider") == "codex"]
        if len(agents) != 1 or RESOURCE not in {r.get("resource") for r in agents[0].get("protectedResources", [])}:
            raise Refused("connection_auth_resource_refused")
        # Same evidence the zero-turn path requires (thread_policy.py:80-83).
        if (len(roots) != 1 or roots[0].get("state", {}).get("config", {}).get("values", {})
                .get("githubMcpServerEnabled") is not False):
            raise Refused("live_mcp_not_disabled")
        self.rpc("authenticate", {"channel": ROOT_CHANNEL, "resource": RESOURCE, "token": self.credential})
        resolved = self.rpc("resolveSessionConfig", {"channel": ROOT_CHANNEL, "provider": "codex",
                            "workingDirectory": workspace, "config": copy.deepcopy(self.requested_policy)})
        self.resolved_session_config = self._safe(resolved)
        # No preset is requested, but the resolved preset must still be the
        # zero-turn default (ghcp_ahp_default_policy.py:78-83), before createSession.
        from ghcp_ahp_default_policy import validate_resolved
        values = resolved.get("values") if isinstance(resolved, dict) else None
        if self.network:
            # The one requested key must read back exactly true; the rest is the zero-turn default.
            values = dict(values) if isinstance(values, dict) else {}
            if values.pop(NETWORK_KEY, None) is not True:
                raise Refused("live_network_policy_readback_refused")
        validate_resolved(values)
        self.policy_verified = True
        self.rpc("createSession", {"channel": self.session, "provider": "codex", "workingDirectories": [workspace],
            "config": copy.deepcopy(self.requested_policy),
            "activeClient": {"clientId": client_id, "tools": [], "customizations": []}})
        subscribed = self.rpc("subscribe", {"channel": self.session})
        snapshot = subscribed.get("snapshot", {})
        state = snapshot.get("state", {})
        chats = state.get("chats", [])
        chat = state.get("defaultChat")
        if (snapshot.get("resource") != self.session or len(chats) != 1
                or chats[0].get("resource") != chat or not isinstance(chat, str)
                or not re.fullmatch(r"ahp-chat:/[A-Za-z0-9-]+", chat)):
            raise Refused("connection_fresh_chat_refused")
        self.chat = chat
        initial = self.rpc("subscribe", {"channel": chat}).get("snapshot", {})
        chat_state = initial.get("state", {})
        if (initial.get("resource") != chat or chat_state.get("turns") or chat_state.get("activeTurn")
                or chat_state.get("turnsNextCursor") or chat_state.get("queuedMessages")):
            raise Refused("connection_fresh_chat_refused")
        self.deadline = self.port_deadline
        self.wire.deadline = self.port_deadline
        self._enqueue({"jsonrpc": "2.0", "id": "initial", "result": {"snapshots": [snapshot, initial]}})
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()
        if self.ping_seconds is not None:
            self.pinger = threading.Thread(target=self._ping, daemon=True)
            self.pinger.start()

    def _enqueue(self, value):
        self.events.put(value, timeout=QUEUE_PUT_SECONDS)
        self.counts["events"] += 1
        self.counts["max_queue_depth"] = max(self.counts["max_queue_depth"], self.events.qsize())

    def _track(self, value):
        params, action = _action(value)
        if value.get("method") != "action" or params.get("channel") != self.chat:
            return
        kind = action.get("type")
        if kind == "chat/toolCallReady":
            # A real prompt carries confirmationTitle and no `confirmed`
            # (codexAgent.ts:4295-4316; 1.148.0 adds `_meta` and working-directory
            # and environment display fields, which this check ignores); auto-run
            # tools carry confirmed: 'not-needed' (codexMapAppServerEvents.ts:678-686).
            if "confirmationTitle" in action and "confirmed" not in action:
                key = (action.get("turnId"), action.get("toolCallId"))
                if key not in self.answered:
                    self.pending_confirmations.add(key)
        elif kind == "chat/inputRequested":
            request = action.get("request")
            identifier = request.get("id") if isinstance(request, dict) else None
            if isinstance(identifier, str) and identifier not in self.answered:
                self.pending_inputs.add(identifier)

    def _read(self):
        try:
            while not self.closed:
                value = self.wire.receive()
                if not isinstance(value, dict):
                    raise Refused("connection_rpc_invalid")
                identifier = value.get("id")
                if isinstance(identifier, str) and identifier.startswith("live-ping-") and "method" not in value:
                    self.counts["ping_errors" if "error" in value else "ping_replies"] += 1
                    continue
                method = value.get("method")
                if method is not None and method != "action":
                    self._host_traffic(value)
                    continue
                params, action = _action(value)
                if method == "action" and params.get("channel") == ROOT_CHANNEL:
                    self.counts["root_frames"] += 1
                    if action.get("type") == "root/agentsChanged" and isinstance(action.get("agents"), list):
                        with self.capture_lock:
                            self.latest_agents_frame = {"direction": "server", "message": self._safe(value)}
                    continue
                with self.send_lock:
                    self._track(value)
                self._enqueue(value)
        except queue.Full:
            if not self.closed:
                self.failure = "live_event_queue_overflow"
        except Exception as error:
            if not self.closed:
                self.failure = (str(error) if isinstance(error, Refused) and str(error) in {
                    "live_port_deadline_exceeded", "websocket_frame_limit"} else "connection_event_stream_lost")

    def _host_traffic(self, value):
        """A top-level notification or a server-to-client request: never the client's."""
        method = value.get("method")
        name = method if isinstance(method, str) and re.fullmatch(r"[A-Za-z0-9_./:-]{1,80}", method) else "invalid"
        params = value.get("params")
        with self.capture_lock:
            self.notification_methods[name] = self.notification_methods.get(name, 0) + 1
            if len(self.notification_samples) < MAX_NOTIFICATION_SAMPLES:
                self.notification_samples.append({"method": name, "has_id": "id" in value,
                    "param_keys": sorted(str(key)[:80] for key in params)[:32] if isinstance(params, dict) else []})
        if "id" not in value:
            self.counts["host_notifications"] += 1
            return
        self.counts["reverse_requests"] += 1
        identifier = value.get("id")
        if type(identifier) not in (int, str) or (type(identifier) is str and len(identifier) > 160):
            return
        try:
            with self.send_lock:
                if not self.closed:
                    self.wire.send({"jsonrpc": "2.0", "id": identifier,
                                    "error": {"code": METHOD_NOT_FOUND, "message": "Method not found"}})
        except Exception:
            self.counts["reverse_request_errors"] += 1

    def _catalog_frames(self):
        with self.capture_lock:
            return list(self.handshake) + ([self.latest_agents_frame] if self.latest_agents_frame else [])

    def sol_advertised(self):
        """Whether CAPI lists DESIRED_MODEL for this token as the entry the host uses (root frames only)."""
        return sol_catalog_entry(advertised_models(self._catalog_frames())["models"])["status"] == "advertised"

    def _ping(self):
        number = 0
        while not self.stop_event.wait(self.ping_seconds):
            if self.closed or self.held:
                return
            number += 1
            try:
                with self.send_lock:
                    if self.closed or self.held:
                        return
                    self.wire.send({"jsonrpc": "2.0", "id": "live-ping-" + str(number), "method": "ping",
                                    "params": {"channel": ROOT_CHANNEL}})
                self.counts["pings_sent"] += 1
            except Exception:
                self.counts["ping_errors"] += 1
                return

    def task_remaining(self):
        return NOT_REPORTED if self.task_deadline is None else max(0.0, self.task_deadline - self.clock())

    def _allowed(self, message):
        if not isinstance(message, dict) or message.get("jsonrpc") != "2.0":
            raise Refused("connection_work_not_allowed")
        if message.get("method") == "disposeSession":
            if set(message) != {"jsonrpc", "id", "method", "params"} or message.get("params") != {"channel": self.session}:
                raise Refused("connection_dispose_refused")
            return
        params, action = _action(message)
        if (message.get("method") != "dispatchAction" or set(message) != {"jsonrpc", "method", "params"}
                or set(params) != {"channel", "clientSeq", "action"} or type(params.get("clientSeq")) is not int
                or params.get("channel") != self.chat or self.chat is None):
            raise Refused("connection_work_not_allowed")
        kind = action.get("type")
        if kind == "chat/turnStarted":
            if self.mode != "paid":
                raise Refused("live_rehearsal_turn_refused")
            expected = {"text": self.prompt, "origin": {"kind": "user"}, "model": DESIRED_MODEL}
            if (self.turns_sent or set(action) != {"type", "turnId", "startedAt", "message"}
                    or action.get("turnId") != self.turn_id or not isinstance(action.get("startedAt"), str)
                    or json.dumps(action.get("message"), sort_keys=True) != json.dumps(expected, sort_keys=True)):
                raise Refused("connection_prompt_refused")
            self.turns_sent = 1  # Reserve even when the send subsequently fails.
            self.task_deadline = self.clock() + TASK_SECONDS
        elif kind == "chat/turnCancelled":
            if (set(action) != {"type", "turnId", "duration"} or action.get("turnId") != self.turn_id
                    or type(action.get("duration")) is not int or not self.turns_sent):
                raise Refused("connection_cancel_refused")
        elif kind == "chat/toolCallConfirmed":
            key = (action.get("turnId"), action.get("toolCallId"))
            if (set(action) != {"type", "turnId", "toolCallId", "approved", "reason"} or action.get("approved") is not False
                    or action.get("reason") != DENIAL_REASON or key not in self.pending_confirmations):
                raise Refused("live_confirmation_refused")
            self.pending_confirmations.discard(key)
            self.answered.add(key)
            self.counts["denials_sent"] += 1
        elif kind == "chat/inputCompleted":
            identifier = action.get("requestId")
            if (set(action) != {"type", "requestId", "response", "answers"} or action.get("response") != EMPTY_INPUT_RESPONSE
                    or action.get("answers") != {} or identifier not in self.pending_inputs):
                raise Refused("live_input_answer_refused")
            self.pending_inputs.discard(identifier)
            self.answered.add(identifier)
            self.counts["input_answers_sent"] += 1
        else:
            raise Refused("connection_work_not_allowed")

    def send(self, message, timeout):
        with self.send_lock:
            if self.closed:
                raise Refused("connection_closed")
            self._allowed(message)
            self.wire.send(message)

    def receive(self, timeout):
        self.process.check()
        try:
            return self.events.get(timeout=timeout)
        except queue.Empty:
            pass
        if self.failure:
            raise Refused(self.failure)
        if self.clock() >= self.port_deadline:
            raise Refused("live_port_deadline_exceeded")
        if self.process.process.poll() is not None:
            self.failure = "live_host_exited"
            raise Refused(self.failure)
        raise TimeoutError

    def first_turn_evidence(self):
        raise Refused("first_turn_capture_unavailable")  # The live client does not attest.

    def hold_outputs(self, *, binding, timeout):
        """Stop every writer before outputs are read; dispose comes after."""
        self.held = True
        self.stop_event.set()
        if self.processes is None:
            raise Refused("live_hold_unavailable")
        self.hold_report = self.processes.hold(timeout=max(timeout, HOLD_SECONDS))
        return {"binding": binding, "writers_stopped": True, "cleanup_held": True, "synthetic": False}

    def _record_reaped(self):
        status = (self.processes.reaped if self.processes is not None else {}).get(self.process.process.pid)
        if status is not None and self.process.process.returncode is None:
            self.process.process.returncode = os.waitstatus_to_exitcode(status)

    def terminate(self, timeout):
        with self.stop_lock:
            if not self.closed:
                self.closed = True
                self.stop_event.set()
                try:
                    self.wire.socket.shutdown(socket.SHUT_RDWR)
                except OSError:
                    pass
                self.wire.close()
                if self.processes is not None:
                    try:
                        self.kill_report = self.processes.kill_all(timeout=max(timeout, KILL_SECONDS))
                    except Refused:
                        self.kill_report = False
                    self._record_reaped()
                self.process.stop()
            stopped = self.process.process.poll() is not None
            return stopped and (self.processes is None or self.kill_report is True)

    def handshake_capture(self):
        with self.capture_lock:
            return self._safe({"schema_version": "ghcp-ahp-live-handshake-v1", "frames": self.handshake,
                "initialize_response": self.initialize_response,
                "resolved_session_config": self.resolved_session_config,
                "advertised": advertised_models(self.handshake + ([self.latest_agents_frame]
                                                                   if self.latest_agents_frame else [])),
                "sol_catalog_entry": sol_catalog_entry(advertised_models(
                    self.handshake + ([self.latest_agents_frame] if self.latest_agents_frame else []))["models"]),
                "requested_session_policy": self.requested_policy, "network": self.network,
                "host_build": self.host_build, "observed_build": self.observed_build,
                "host_cache": self.host_cache, "host_pin_sha256": self.host_pin_sha256,
                "override_logged": self.override_logged,
                "host_notification_methods": dict(sorted(self.notification_methods.items())),
                "host_notification_samples": list(self.notification_samples),
                "mode": self.mode, "client_turns_sent": self.turns_sent,
                "session_create_requests": self.session_create_requests,
                "counts": dict(self.counts), "idle_read_timeouts": getattr(self.wire, "idle_timeouts", NOT_REPORTED),
                "hold": self.hold_report, "kill_all_confirmed": self.kill_report,
                "pending_confirmations": len(self.pending_confirmations), "pending_inputs": len(self.pending_inputs),
                "limits": {"startup_seconds": STARTUP_SECONDS, "task_seconds": TASK_SECONDS,
                           "port_seconds": PORT_SECONDS, "message_bytes": MAX_MESSAGE_BYTES,
                           "event_queue": EVENT_QUEUE, "host_log_tail_bytes": MAX_LOG_TAIL_BYTES,
                           "ping_seconds": self.ping_seconds}})


@contextmanager
def open_live_port(prepared, evidence, state, credential, *, mode, prompt=None, turn_id=None, catalog=None,
                   ping_seconds=PING_SECONDS, network=False):
    """Protected hosted entry: one host, one session, one chat; killed on exit.

    Paid mode requires the paid dispatch; rehearsal still authenticates and
    creates the session but its port refuses every turn. The pinned server is
    verified on disk before launch; after the port closes, the cache is
    recorded again (record-only), also in a refused handshake's capture.
    """
    if type(network) is not bool:
        raise Refused("live_network_refused")
    from ghcp_ahp_live_preload import install as install_observer
    if mode not in MODES:
        raise Refused("live_mode_refused")
    if mode == "paid":
        from ghcp_sol_paid_gate import require_dispatch
        require_dispatch()
    identity = require_runner()
    require_namespace()
    manifest = load_manifest()
    # Element 0 is the prepared.json dict (ghcp_ahp_probe.verify_prepared returns a tuple).
    prepared_record, _ = verify_prepared(manifest, prepared, evidence, identity)
    host_cache = {"before": host_pin.verify(prepared, evidence)}
    if (not state.is_absolute() or state.exists() or ".." in state.parts
            or any(p.is_symlink() for p in (state, *state.parents))):
        raise Refused("connection_state_refused")
    state.mkdir(mode=0o700)
    environment = live_environment(prepared, state, catalog=catalog)
    workspace = state / "workspace"
    workspace.mkdir(mode=0o700)
    write_host_config(state)
    environment = install_observer(state, environment)
    local_token = secrets.token_hex(32)
    token_file = state / "local-transport-token"
    with os.fdopen(os.open(token_file, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as stream:
        stream.write(local_token)
    opened = time.monotonic()
    startup_deadline, port_deadline = opened + STARTUP_SECONDS, opened + PORT_SECONDS
    processes = ProcessTable()
    processes.pids()  # Refuse before launch unless /proc is this namespace's.
    process = wire = port = refused = None
    try:
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            number = reservation.getsockname()[1]
        command = [str(prepared / "cli/code"), "agent", "host", "--foreground", "--new-instance",
                   "--connection-token-file", str(token_file), "--host", "127.0.0.1", "--port", str(number),
                   "--server-data-dir", str(state / "server-data"), "--user-data-dir", str(state / "user-data"),
                   "--disable-telemetry"]
        process = TailProcess(command, environment, cwd=workspace)
        while time.monotonic() < startup_deadline:
            if process.process.poll() is not None:
                raise Refused("connection_host_exited")
            try:
                wire = LiveWebSocket(number, startup_deadline, connection_token=local_token)
                break
            except OSError as error:
                if error.errno not in (errno.ECONNREFUSED, errno.ECONNRESET):
                    raise
                time.sleep(0.05)
        if wire is None:
            raise Refused("connection_startup_deadline")
        port = LivePort(wire, process, credential, mode=mode, prompt=prompt, turn_id=turn_id,
                        startup_deadline=startup_deadline, port_deadline=port_deadline,
                        observer_state=state, processes=processes, ping_seconds=ping_seconds, network=network)
        port.host_cache = host_cache
        port.host_pin_sha256 = host_pin.pin_sha256()
        try:
            port.initialize(workspace.as_uri())
        except Exception as error:
            from ghcp_ahp_connection_transport import HandshakeRefused
            code = str(error) if isinstance(error, Refused) else "connection_execution_refused"
            # Record-only, as on success below. The capture is a copy, so the finally adds host_cache.after to it.
            port.override_logged = host_pin.override_logged(process.buffers)
            refused = HandshakeRefused(code, port.handshake_capture())
            raise refused from None
        # Record-only: copies each log tail and never raises.
        port.override_logged = host_pin.override_logged(process.buffers)
        yield port
    finally:
        if port is not None:
            port.terminate(timeout=KILL_SECONDS)
        else:
            if wire is not None:
                wire.close()
            try:
                processes.kill_all()
            except Refused:
                pass
            if process is not None:
                process.stop()
        if port is not None:
            try:
                port.host_cache["after"] = host_pin.after(prepared, prepared_record)
                if refused is not None:
                    # The refusal still propagates; its capture now holds the cache after the host stopped.
                    refused.handshake["host_cache"] = port._safe(port.host_cache)
            except Exception:  # noqa: BLE001 - record-only; never hides the port's own outcome
                pass
