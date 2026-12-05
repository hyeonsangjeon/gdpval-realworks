"""Live fixed-five controller: one task, one agent host, one turn (modes rehearsal|paid).

Run by .github/workflows/ghcp-ahp-live-fixed5.yml, one job per task, as PID 1
of its own PID namespace (``unshare --pid`` + ``setpriv``, no capabilities).

Order of work (plan Step 3 item i):
 1. prctl(PR_SET_DUMPABLE, 0); mode checks: workflow_dispatch on run attempt
    1, GHCP_LIVE_MODE equal to --mode; paid also needs refs/heads/main and
    ghcp_sol_paid_gate.require_dispatch(); rehearsal refuses the paid flag.
 2. require_runner() and require_namespace(); the start guard (at least
    2,100 s left in the 60-minute job); the toolchain probe receipt, which
    must name the permission profile of ``--network`` and, for a paid task,
    show its A/B arm skipped (``skipped_paid``); the carry-over budget
    from this run's earlier receipts. All before the credential is read, so
    each refusal costs $0.
 3. Inputs: ghcp_sol_paid_gate.task_materials() and stage_task() (the frozen
    bundle; prompt = developer + "\\n" + original).
 4. One host (ghcp_ahp_live_transport.open_live_port), then, all at $0
    before any turn: the observer check; the native thread policy, waited
    for up to POLICY_READY_SECONDS until the prewarmed thread/start result
    is observed and matches (codexAgent.ts:5250-5252 and :6299-6319 start
    the thread in the background after createSession has replied); the
    codex agent advertising DESIRED_MODEL from CAPI; a readable,
    mismatch-free observer; no model request observed yet
    (``live_model_request_before_turn``); the running Codex binary against
    the probe's ``native_binary_sha256`` (a positive mismatch stops a paid
    task, ``live_codex_binary_mismatch``; rehearsal only records it); the
    start guard again. Then one turn, during which the client keeps checking
    the policy and the served settings, then collect, seal, kill
    (LiveTaskClient.run and its stop path), and the Codex binary record once
    more (record-only).
 5. Export with CredentialGuard on every byte, then the receipt.

A rehearsal runs the same $0 checks (observer, observed thread policy, Sol
advertised, no model request) and is a clean rehearsal only when all of them
pass, and when the observer still saw no model request after the rehearsal
stopped.

Rehearsal cannot send a turn, by three separate means: the controller never
calls send_turn in rehearsal; the client is RehearsalClient, whose send_turn
refuses; and the port is opened in rehearsal mode with no prompt, so its send
allowlist refuses any chat/turnStarted.

Exit codes: 0 = the task is recorded (completed, or a task-specific error row:
``TASK_SPECIFIC_REASONS``; or a clean rehearsal). 3 = a systemic stop: every
other reason, including auth, transport or integrity errors, any token_ledger
issue or stop except the task cap (also when the client's own stop reason was
task-specific), a served-settings or thread-policy mismatch, host
exit, chat/error, a toolchain probe failure, a controller exception and any
credential exposure. The workflow's ``fail-fast: true`` then cancels the rest.

CAPTURE ARTIFACT LAYOUT (the publisher depends on it; one directory per task):

  <output>/<task_id>/
    capture.json         schema "ghcp-ahp-live-task-capture-v1": task_id, mode,
                         status ("completed" | "stopped" | "refused" |
                         "rehearsed"), outcome ("task_recorded" |
                         "systemic_stop"), reason_codes, run {run_id,
                         run_attempt, github_sha}, catalog, network
                         ("disabled" | "enabled"), host_build (the served
                         build the transport checked), codex_binary
                         {pre_turn, post_turn}, input_identity,
                         served_settings (ghcp_ahp_live_served report),
                         thread_policy, usage_rows (priced ledger rows),
                         receipt (the TokenLedger task receipt), budget
                         (carry-over), toolchain, outputs (summary),
                         deliverable_files [{path, source_path, sha256, bytes,
                         renamed}], skipped_files, final_answer {file, sha256,
                         bytes}, transcript {file, sha256, bytes}, handshake
                         (redacted), client (counts, limits, cleanup, denials,
                         answered inputs, reported settings), timing.
    final.md             the last markdown part of the turn (reasoning never),
                         redacted; empty when there is none.
    deliverable_files/** the collected workspace files (Foundry rules),
                         byte-identical to the workspace copies.
    transcript.json      {"schema": "ghcp-ahp-live-transcript-v1", "capture":
                         <redacted client capture>, "wire": [<redacted frames>]}.
  <output>/receipt/receipt-<task_id>.json
                         schema "ghcp-ahp-live-receipt-v1" (ghcp_ahp_live_budget),
                         read by the next task's carry-over.

A refusal before the host starts writes capture.json (no transcript or
deliverables) and the receipt. On a credential exposure the offending file is
never written; capture.json then carries only the reason.
"""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import time

import ghcp_sol_actions_gate as gate

SCHEMA = "ghcp-ahp-live-task-v1"
CAPTURE_SCHEMA = "ghcp-ahp-live-task-capture-v1"
TRANSCRIPT_SCHEMA = "ghcp-ahp-live-transcript-v1"
MODES = ("rehearsal", "paid")
CATALOGS = ("held-1m", "bundled")
# disabled: the host's default sandbox; enabled: codex.networkAccessEnabled (vscode-workspace-network).
NETWORKS = ("disabled", "enabled")
CODEX_SDK = "codex-sdk"
CODEX_BINARY_MISMATCH = "live_codex_binary_mismatch"
CATALOG_FILE = "codex_catalogs/codex-0.163.0-models-gpt56-sol-1m.json"
CATALOG_SHA256 = "c48c24152c7aade98eab4b0d038e95f7fc9683ecb0c049b47e2aa9fc3a910d41"
LAST_TASK = "02aa1805-c658-4069-8a6a-02dec146063a"
JOB_SECONDS = 3600
START_GUARD_SECONDS = 2100
OBSERVER_READY_SECONDS = 30.0
POLICY_READY_SECONDS = 60.0
SOL_ADVERTISED_SECONDS = 30.0
INITIAL_FRAME_SECONDS = 10.0
EXIT_RECORDED, EXIT_SYSTEMIC = 0, 3
REHEARSAL_REASON = "rehearsal_no_turn"
# Any model request the observer saw before the turn: the ledger cannot price it
# (the host drops usage with no current turn, codexAgent.ts:3932-3934).
EARLY_REQUEST_REASON = "live_model_request_before_turn"
PR_SET_DUMPABLE, PR_GET_DUMPABLE = 4, 3
POLICY_FIELDS = ("model_provider", "approval", "sandbox", "network", "permission_profile",
                 "thread_start.approvals_reviewer", "thread_start.web_search", "turn_start.approval",
                 "turn_start.permissions", "turn_start.sandbox_policy", "turn_start.approvals_reviewer")
LEDGER_TASK_CAP = "token_ledger_task_limit"
# Task-specific: the task is recorded and the dispatch goes on. Everything
# else is systemic. Kept in step with ghcp_ahp_live_client.TASK_SPECIFIC_REASONS.
TASK_SPECIFIC_REASONS = frozenset({
    "time_limit_reached", "tool_limit_reached", "turn_limit_reached", "approval_denial_limit",
    "user_input_limit", "autonomous_work_refused", "additional_chat_refused", "token_ledger_task_limit",
    "deliverable_missing"})
SYSTEMIC_EXAMPLES = ("authentication_required", "event_stream_lost", "client_send_refused", "capture_size_limit",
                     "token_ledger_usage_missing", "token_ledger_five_task_limit", "served_settings_mismatch",
                     "live_thread_policy_mismatch", "live_thread_policy_not_observed", "live_sol_not_advertised",
                     "served_settings_unreadable", "served_sol_response_not_observed", "served_host_side_call_limit",
                     "live_host_exited", "server_turn_error", "live_model_request_before_turn",
                     "live_toolchain_probe_failed", "live_controller_exception", "authentication_secret_exposure_refused")


class Stop(Exception):
    """A controller refusal with a fixed reason code (never child output)."""

    def __init__(self, code):
        super().__init__(code)
        self.code = code


def _code(error, default="live_controller_exception"):
    code = getattr(error, "code", None) or (str(error) if type(error).__name__ in {"Refused", "HandshakeRefused"} else None)
    return code if isinstance(code, str) and re.fullmatch(r"[a-z0-9_:.-]{1,120}", code) else default


def is_task_specific(reason):
    return reason in TASK_SPECIFIC_REASONS


# --- plan -----------------------------------------------------------------
def plan_order(text):
    """Validated run order: a subset of TASK_IDS in TASK_IDS order, 02aa1805 last."""
    if not isinstance(text, str):
        raise Stop("live_task_ids_refused")
    chosen = [item for item in re.split(r"[\s,]+", text.strip()) if item]
    if not chosen or len(set(chosen)) != len(chosen) or not set(chosen) <= set(gate.TASK_IDS):
        raise Stop("live_task_ids_refused")
    order = [task for task in gate.TASK_IDS if task in chosen and task != LAST_TASK]
    return order + ([LAST_TASK] if LAST_TASK in chosen else [])


def check_run_order(value, task_id):
    try:
        order = json.loads(value) if isinstance(value, str) else value
    except ValueError:
        raise Stop("live_run_order_refused") from None
    if (type(order) is not list or not order or order != plan_order(",".join(order) if all(
            isinstance(item, str) for item in order) else "") or task_id not in order):
        raise Stop("live_run_order_refused")
    return order, order[:order.index(task_id)]


# --- checks ---------------------------------------------------------------
def set_nondumpable(prctl=None):
    """prctl(PR_SET_DUMPABLE, 0): no core dump or same-uid ptrace of this process."""
    if prctl is None:
        import ctypes
        libc = ctypes.CDLL(None, use_errno=True)
        prctl = libc.prctl
    if prctl(PR_SET_DUMPABLE, 0, 0, 0, 0) != 0 or prctl(PR_GET_DUMPABLE, 0, 0, 0, 0) != 0:
        raise Stop("live_nondumpable_refused")


def require_mode(mode, environ):
    if mode not in MODES or environ.get("GHCP_LIVE_MODE") != mode:
        raise Stop("live_mode_refused")
    if environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch" or environ.get("GITHUB_RUN_ATTEMPT") != "1":
        raise Stop("live_dispatch_required")
    if mode == "paid":
        if environ.get("GITHUB_REF") != "refs/heads/main":
            raise Stop("live_paid_ref_refused")
        from ghcp_sol_paid_gate import require_dispatch
        try:
            require_dispatch()
        except Exception as error:
            raise Stop(_code(error, "paid_dispatch_required")) from None
    elif environ.get("GHCP_PAID_EXECUTION") == "true":
        raise Stop("live_rehearsal_paid_flag_refused")


def start_guard(environ, now):
    """At least START_GUARD_SECONDS must remain in the 60-minute job."""
    value = environ.get("GHCP_LIVE_JOB_STARTED", "")
    if not re.fullmatch(r"[1-9][0-9]{8,11}", value) or int(value) > now + 5:
        raise Stop("live_job_start_unknown")
    remaining = JOB_SECONDS - (now - int(value))
    if remaining < START_GUARD_SECONDS:
        raise Stop("live_start_guard_refused")
    return remaining


def catalog_path(choice):
    if choice not in CATALOGS:
        raise Stop("live_catalog_refused")
    if choice == "bundled":
        return None
    path = Path(__file__).resolve().parent / CATALOG_FILE
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != CATALOG_SHA256:
        raise Stop("live_catalog_identity_refused")
    return path


def policy_reasons(report, *, require_observed, network=False):
    """Native thread and turn policy against the default-policy EXPECTED (ghcp_ahp_live_served)."""
    from ghcp_ahp_live_served import policy_reasons as served_policy_reasons
    return served_policy_reasons(report, require_observed=require_observed, network=network)


def _codex_binary_check(record, prepared, mode, phase):
    """record["codex_binary"][phase] = {"rows", "reasons"}; never raises.

    Returns live_codex_binary_mismatch only in paid mode on a positive mismatch
    (a selected Codex process hashed to another value than the probe's
    native_binary_sha256). "Unobserved" never stops a task; an error is recorded
    as a string.
    """
    try:
        import ghcp_ahp_live_host_pin as host_pin
        expected = (record.get("toolchain") or {}).get("native_binary_sha256")
        rows = host_pin.codex_processes(sdk_root=Path(prepared) / CODEX_SDK, expected_sha256=expected)
        reasons = host_pin.codex_binary_reasons(rows)
        record.setdefault("codex_binary", {})[phase] = {"rows": rows, "reasons": reasons}
    except Exception as error:  # noqa: BLE001 - record-only
        try:
            record.setdefault("codex_binary", {})[phase] = "error:" + type(error).__name__
        except Exception:  # noqa: BLE001
            pass
        return None
    return CODEX_BINARY_MISMATCH if mode == "paid" and CODEX_BINARY_MISMATCH in reasons else None


def run_identity(environ):
    run = {key: environ.get(name, "") for key, name in (
        ("run_id", "GITHUB_RUN_ID"), ("run_attempt", "GITHUB_RUN_ATTEMPT"), ("github_sha", "GITHUB_SHA"))}
    if not all(run.values()):
        raise Stop("runner_run_identity_missing")
    return run


def _fresh(path, code):
    path = Path(path)
    if (not path.is_absolute() or os.path.lexists(path) or ".." in path.parts
            or any(part.is_symlink() for part in path.parents)):
        raise Stop(code)
    return path


# --- inputs ---------------------------------------------------------------
def prepare_inputs(root, mode, environ):
    """Fetch and verify the frozen bundle; rehearsal does it without the paid flag."""
    import ghcp_sol_paid_gate as paid_gate
    if mode not in MODES or environ.get("GHCP_LIVE_MODE") != mode:
        raise Stop("live_mode_refused")
    if environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch" or environ.get("GITHUB_RUN_ATTEMPT") != "1":
        raise Stop("live_dispatch_required")
    if mode == "paid":
        paid_gate.prepare_inputs(Path(root))
        return
    if environ.get("GHCP_PAID_EXECUTION") == "true":
        raise Stop("live_rehearsal_paid_flag_refused")
    # paid_gate.prepare_inputs without require_dispatch: same plan, same hashes.
    import urllib.parse
    import ghcp_vm_input_bundle as inputs
    root = _fresh(root, "paid_input_destination_refused")
    plan, report = paid_gate._plan()
    root.mkdir(mode=0o700)
    source = root / "source"
    source.mkdir(mode=0o700)
    dataset = plan["dataset"]
    base = f"https://huggingface.co/datasets/{dataset['repo_id']}/resolve/{dataset['revision']}/"
    versions = dict(report["input_file_versions"])
    versions.pop(dataset["repo_id"] + "@" + dataset["revision"])
    versions[inputs.PARQUET_PATH] = dataset["parquet_sha256"]
    for role, digest in versions.items():
        if role != inputs.PARQUET_PATH:
            inputs.validate_reference_relative_path(role)
        paid_gate._download(base + urllib.parse.quote(role, safe="/"), source / role, digest)
    inputs.materialize_ghcp_input_bundle(plan, reviewed_plan_sha256=report["plan_sha256"],
                                         dataset_parquet=source / inputs.PARQUET_PATH, reference_root=source,
                                         destination=root / "bundle")


# --- export ---------------------------------------------------------------
class Exporter:
    """Writes the task directory; every byte passes the credential guard first."""

    def __init__(self, root, guard=None):
        self.root, self.guard = Path(root), guard
        self.written = []

    def check(self, raw):
        if self.guard is not None:
            self.guard.check(raw)

    def write(self, relative, raw):
        self.check(relative.encode())
        self.check(raw)
        target = self.root / relative
        target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        with os.fdopen(os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as stream:
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        self.written.append(relative)
        return {"file": relative, "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)}

    def write_json(self, relative, value):
        from ghcp_ahp_live_client import encode_json
        return self.write(relative, encode_json(value, sort_keys=True) + b"\n")

    def transcript(self, relative, capture, wire_path):
        """Stream the redacted capture and wire lines into one JSON file."""
        from ghcp_ahp_live_client import encode_json
        head = encode_json({"schema": TRANSCRIPT_SCHEMA, "capture": capture}, sort_keys=True)
        self.check(relative.encode())
        self.check(head)
        target = self.root / relative
        digest, size = hashlib.sha256(), 0
        with os.fdopen(os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as stream:
            def put(raw):
                nonlocal size
                digest.update(raw)
                size += len(raw)
                stream.write(raw)
            put(head[:-1] + b',"wire":[')
            first = True
            with open(wire_path, "rb") as source:
                for line in source:
                    line = line.rstrip(b"\n")
                    if not line:
                        continue
                    self.check(line)
                    put((b"" if first else b",") + line)
                    first = False
            put(b"]}\n")
            stream.flush()
            os.fsync(stream.fileno())
        self.written.append(relative)
        return {"file": relative, "sha256": digest.hexdigest(), "bytes": size}


class _RehearsalGuard:
    """Mixin: a rehearsal client can never send a turn."""

    def send_turn(self, turn_id, text):
        with self.lock:
            self._stop("live_rehearsal_turn_refused")
            return False


def rehearsal_client_class():
    from ghcp_ahp_live_client import LiveTaskClient
    return type("RehearsalClient", (_RehearsalGuard, LiveTaskClient), {})


def _observer_ready(settings, clock, sleep, timeout=OBSERVER_READY_SECONDS):
    from ghcp_ahp_live_preload import OBSERVER
    from ghcp_ahp_probe import digest
    expected = digest(OBSERVER)
    deadline = clock() + timeout
    while True:
        if settings.observer_ready(expected):
            return True
        if clock() >= deadline:
            return False
        sleep(0.5)


def _await_thread_policy(settings, clock, sleep, timeout=POLICY_READY_SECONDS):
    """Reasons (empty = pass) once a thread/start result is observed, or not_observed at the timeout."""
    deadline = clock() + timeout
    while True:
        settings.poll()
        reasons = settings.policy_reasons(require_observed=True)
        if "live_thread_policy_mismatch" in reasons or not reasons:
            return reasons
        if clock() >= deadline:
            return reasons
        sleep(0.5)


def _await_sol_advertised(port, clock, sleep, timeout=SOL_ADVERTISED_SECONDS):
    deadline = clock() + timeout
    while True:
        if port.sol_advertised():
            return True
        if clock() >= deadline:
            return False
        sleep(0.5)


def _stop_client(client, reason):
    with client.lock:
        if client.status == "open":
            client._stop(reason)


def _drain_initial(client, port):
    """Accept the queued fresh-chat snapshots so the rehearsal checks them too."""
    message = port.receive(timeout=INITIAL_FRAME_SECONDS)
    client.accept(message)


def require_host():
    """The hosted runner and this job's own PID namespace, without privileges."""
    from ghcp_ahp_connection_transport import require_namespace
    from ghcp_ahp_probe import require_runner
    require_runner()
    require_namespace()


def execute(args, *, open_port=None, environ=None, clock=time.time, monotonic=time.monotonic, sleep=time.sleep,
            prctl=None, credential_source=None, host_checks=require_host):
    """Run one task. Returns (exit_code, capture_record)."""
    environ = os.environ if environ is None else environ
    mode, task_id = args.mode, args.task_id
    record = {"schema": CAPTURE_SCHEMA, "task_id": task_id if task_id in gate.TASK_IDS else None, "mode": mode,
              "status": "refused", "outcome": "systemic_stop", "reason_codes": [], "catalog": args.catalog,
              "network": args.network}
    network = args.network == "enabled"
    reasons = record["reason_codes"]
    exporter = guard = ledger_obj = client = port = settings = outputs = carry = None
    run = credential = None
    task_dir = receipt_dir = None
    timing = {"controller_started_epoch": clock()}
    try:
        set_nondumpable(prctl)
        if task_id not in gate.TASK_IDS:
            raise Stop("execution_task_refused")
        require_mode(mode, environ)
        run = run_identity(environ)
        record["run"] = run
        output = _fresh(args.output, "live_output_refused")
        state = _fresh(args.state, "live_state_refused")
        private = _fresh(args.private, "live_private_refused")
        for one, other in ((output, state), (output, private), (state, private)):
            if one.is_relative_to(other) or other.is_relative_to(one):
                raise Stop("live_output_refused")
        output.mkdir(mode=0o700)
        task_dir, receipt_dir = output / task_id, output / "receipt"
        task_dir.mkdir(mode=0o700)
        exporter = Exporter(task_dir)
        host_checks()
        order, earlier = check_run_order(args.run_order, task_id)
        record["run_order"] = order
        timing["job_seconds_left_at_start"] = start_guard(environ, clock())
        catalog = catalog_path(args.catalog)
        if args.network not in NETWORKS:
            raise Stop("live_network_refused")
        import ghcp_ahp_live_toolchain as toolchain
        probe = toolchain.verify_probe(args.toolchain_probe, profile=toolchain.NETWORK_PROFILES[args.network],
                                       mode=mode)
        record["toolchain"] = {"probe_passed": True, "native_binary_sha256": probe.get("native_binary_sha256"),
                               "observed": probe.get("observed"), "ab_slash_tmp_write": probe.get("ab_slash_tmp_write")}
        import ghcp_ahp_live_budget as budget
        carry = budget.carry_over(args.receipts, earlier, run)
        record["budget"] = carry
        budget_value = budget.ledger_budget(carry)
        import ghcp_sol_paid_gate as paid_gate
        materials = paid_gate.task_materials(Path(args.bundle), task_id)
        record["input_identity"] = materials["identity"]
        private.mkdir(mode=0o700)
        for name in ("ledger", "client"):
            (private / name).mkdir(mode=0o700)
        # Credential last: every refusal above happened at $0 without it.
        import ghcp_sol_execution_adapter as adapter
        if credential_source is None:
            credential = adapter._selected_auth_environment("COPILOT_GITHUB_TOKEN")["COPILOT_GITHUB_TOKEN"]
        else:
            credential = credential_source()
        guard = adapter._CredentialGuard(credential)
        exporter.guard = guard
        from ghcp_ahp_live_client import LiveTaskClient, PROFILE
        from ghcp_ahp_live_outputs import LiveOutputs
        from ghcp_ahp_live_preload import ObserverReader
        from ghcp_ahp_live_served import ServedSettings
        from ghcp_ahp_token_ledger import TokenLedger
        ledger_obj = TokenLedger(private / "ledger" / "token-ledger.json", budget_value, [task_id], profile=PROFILE,
                                 synthetic=False, cache_write_basis=budget.CACHE_WRITE_BASIS)
        turn_id = f"fixed5-{task_id}-{run['run_id']}"
        prompt = materials["prompt"]
        if open_port is None:
            from ghcp_ahp_live_transport import open_live_port as open_port
        options = {"mode": mode, "catalog": catalog, "network": network}
        if mode == "paid":
            options.update(prompt=prompt, turn_id=turn_id)
        def drive(port):
            nonlocal client, settings, outputs
            try:
                timing["host_ready_monotonic"] = monotonic()
                paid_gate.stage_task(state / "workspace", materials)
                settings = ServedSettings(ObserverReader(state / "live-observer"), network=network)
                outputs = LiveOutputs(state, private / "outputs", materials["identity"]["reference_sha256"])
                factory = LiveTaskClient if mode == "paid" else rehearsal_client_class()
                client = factory(port, port.session, port.chat, authenticated=True, spool=private / "client",
                                 outputs=outputs, token_ledger=ledger_obj, task_id=task_id, served=settings,
                                 credential=credential)
                policy = None
                if not _observer_ready(settings, monotonic, sleep):
                    _stop_client(client, "live_observer_not_ready")
                elif (policy := _await_thread_policy(settings, monotonic, sleep)):
                    _stop_client(client, policy[0])
                elif not _await_sol_advertised(port, monotonic, sleep):
                    _stop_client(client, "live_sol_not_advertised")
                elif (served_code := settings.poll()):
                    # An unreadable or mismatching observer before the turn: refuse at $0.
                    _stop_client(client, served_code)
                elif settings.request_count:
                    _stop_client(client, EARLY_REQUEST_REASON)
                elif (codex_code := _codex_binary_check(record, Path(args.prepared), mode, "pre_turn")):
                    _stop_client(client, codex_code)
                elif mode == "rehearsal":
                    _drain_initial(client, port)
                    settings.poll()
                    _stop_client(client, EARLY_REQUEST_REASON if settings.request_count else REHEARSAL_REASON)
                else:
                    try:
                        timing["job_seconds_left_at_turn"] = start_guard(environ, clock())
                    except Stop as error:
                        _stop_client(client, error.code)
                    else:
                        settings.poll()
                        if settings.request_count:
                            _stop_client(client, EARLY_REQUEST_REASON)
                        elif client.send_turn(turn_id, prompt):
                            client.run()
                # Record-only after the turn (or the stop): never changes the outcome.
                _codex_binary_check(record, Path(args.prepared), "rehearsal", "post_turn")
                _stop_client(client, "client_interrupted")
            except Exception:
                # Collect, seal and kill through the client's own stop path.
                if client is not None:
                    _stop_client(client, "live_controller_exception")
                raise

        with open_port(Path(args.prepared), Path(args.evidence), state, credential, **options) as port:
            record["host_build"] = port.host_build
            drive(port)
        timing["host_stopped_monotonic"] = monotonic()
        _classify(record, client, settings, outputs, mode, ledger_obj, task_id, network=network)
    except Exception as error:
        code = _code(error)
        if code not in reasons:
            reasons.append(code)
        if getattr(error, "handshake", None) is not None and credential:
            record["handshake"] = _redacted_handshake(error.handshake, credential)
        record.update(status="refused" if client is None else client.status, outcome="systemic_stop")
    record["timing"] = timing
    _export(record, exporter, client, port, settings, outputs, ledger_obj, guard)
    _write_receipt(record, receipt_dir, ledger_obj, guard, run, task_id, mode)
    if exporter is not None:
        _write_capture(record, exporter)
    return (EXIT_RECORDED if record["outcome"] == "task_recorded" else EXIT_SYSTEMIC), record


def ledger_reasons(ledger_obj, task_id):
    """Ledger issues and latched stops other than the task cap: each is systemic.

    The client keeps a task-specific stop reason (say autonomous_work_refused)
    even when ledger.end_task then records token_ledger_usage_missing; read
    the ledger itself so that unknown spend is never a recorded task.
    """
    if ledger_obj is None:
        return []
    receipt = ledger_obj.task_receipt(task_id)
    reasons = [issue for issue in receipt.get("issues") or [] if issue != LEDGER_TASK_CAP]
    stop = getattr(ledger_obj, "global_stop", None)
    if stop and stop != LEDGER_TASK_CAP:
        reasons.append(stop)
    if receipt.get("admitted_turns") and receipt.get("known_estimated_microcredits") is None:
        reasons.append("token_ledger_usage_missing")
    return list(dict.fromkeys(reasons))


def _classify(record, client, settings, outputs, mode, ledger_obj=None, task_id=None, *, network=False):
    reasons = record["reason_codes"]
    report = settings.report()
    end_policy = policy_reasons(report, require_observed=True, network=network)
    reasons.append(client.reason)
    record["thread_policy"] = {"fields": list(POLICY_FIELDS), "reasons": end_policy,
                               "results_observed": len(report.get("thread_start_results") or []),
                               "turn_starts_observed": len(report.get("turn_starts") or [])}
    if mode == "rehearsal":
        early = report.get("request_count") != 0
        record["status"] = "rehearsed" if client.reason == REHEARSAL_REASON and not early else client.status
        clean = client.reason == REHEARSAL_REASON and not end_policy and not early
        reasons.extend(end_policy)
        if early and EARLY_REQUEST_REASON not in reasons:
            reasons.append(EARLY_REQUEST_REASON)
        record["outcome"] = "task_recorded" if clean else "systemic_stop"
        return
    record["status"] = client.status
    reasons.extend(end_policy)
    ledger = ledger_reasons(ledger_obj, task_id)
    record["ledger_reasons"] = ledger
    reasons.extend(reason for reason in ledger if reason not in reasons)
    if client.status == "completed" and not end_policy and not ledger:
        files = (outputs.summary() or {}).get("files", 0) if outputs is not None else 0
        if not files and not client.final_answer().strip():
            reasons[:] = [reason for reason in reasons if reason != "completed"] + ["deliverable_missing"]
            record["status"] = "stopped"
        record["outcome"] = "task_recorded"
        return
    record["outcome"] = "task_recorded" if all(is_task_specific(reason) for reason in reasons) else "systemic_stop"


def _systemic(record, code):
    if code not in record["reason_codes"]:
        record["reason_codes"].append(code)
    record["outcome"] = "systemic_stop"


def _export(record, exporter, client, port, settings, outputs, ledger_obj, guard):
    if exporter is None:
        return
    try:
        if ledger_obj is not None:
            receipt = ledger_obj.task_receipt(record["task_id"])
            record["receipt"] = receipt
            record["usage_rows"] = receipt["usage_events"]
        if settings is not None:
            record["served_settings"] = settings.report()
        if port is not None:
            record["handshake"] = _redacted_handshake(port.handshake_capture(), getattr(port, "credential", None))
        if outputs is not None:
            record["outputs"] = outputs.summary()
        if client is None:
            return
        capture = client.capture(Path(client.spool_path).parent / "client-capture.json")
        record["client"] = {key: capture.get(key) for key in (
            "status", "reason_codes", "limits", "elapsed_seconds", "counts", "cleanup", "approvals_denied",
            "inputs_answered", "reported", "reported_settings", "first_turn_attestation", "outputs")}
        from ghcp_ahp_live_client import text_safe
        answer = capture.get("final_answer") or ""
        record["final_answer"] = exporter.write("final.md", text_safe(answer).encode("utf-8"))
        if outputs is not None and outputs.phase in {"sealed", "complete"}:
            manifest = outputs.manifest()
            rows = []
            for row in manifest["files"]:
                raw = (outputs.spool / "deliverable_files" / row["path"]).read_bytes()
                if hashlib.sha256(raw).hexdigest() != row["sha256"]:
                    raise Stop("output_manifest_changed")
                exporter.write("deliverable_files/" + row["path"], raw)
                rows.append(row)
            record["deliverable_files"] = rows
            record["skipped_files"] = manifest["skipped"]
            record["inputs"] = manifest["inputs"]
        wire = Path(client.spool_path).parent / capture["transcript"]["wire_file"]
        record["transcript"] = exporter.transcript("transcript.json", capture, wire)
    except Exception as error:
        _systemic(record, _code(error, "live_export_refused"))


def _redacted_handshake(handshake, credential):
    if not credential:
        return handshake
    from ghcp_ahp_diagnostics import DiagnosticRedactor
    return DiagnosticRedactor(credential).clean(handshake)


def _write_receipt(record, receipt_dir, ledger_obj, guard, run, task_id, mode):
    if receipt_dir is None or run is None:
        return
    import ghcp_ahp_live_budget as budget
    try:
        receipt = ledger_obj.task_receipt(task_id) if ledger_obj is not None else None
        value = budget.build_receipt(receipt, task_id=task_id, mode=mode, status=record["status"],
                                     reason_codes=record["reason_codes"], outcome=record["outcome"], run=run)
        if guard is not None:
            guard.check(json.dumps(value, allow_nan=False).encode())
        budget.write_receipt(receipt_dir, value)
    except Exception as error:
        _systemic(record, _code(error, "live_receipt_refused"))


def _write_capture(record, exporter):
    try:
        exporter.write_json("capture.json", record)
    except Exception as error:
        code = _code(error, "live_capture_refused")
        minimal = {"schema": CAPTURE_SCHEMA, "task_id": record.get("task_id"), "mode": record.get("mode"),
                   "status": "refused", "outcome": "systemic_stop",
                   "reason_codes": list(dict.fromkeys([*[r for r in record["reason_codes"] if isinstance(r, str)], code]))}
        record.clear()
        record.update(minimal)
        try:
            exporter.write_json("capture.json", minimal)
        except Exception:
            pass


# --- command line ---------------------------------------------------------
class _Parser(argparse.ArgumentParser):
    def error(self, message):
        # Never echo a supplied value back into the Actions log.
        self.exit(2, "live_controller_arguments_refused\n")


def main(argv=None, **kwargs):
    parser = _Parser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    plan = sub.add_parser("plan")
    plan.add_argument("--task-ids", required=True)
    plan.add_argument("--mode", choices=MODES, required=True)
    plan.add_argument("--catalog", choices=CATALOGS, required=True)
    prepare = sub.add_parser("prepare-inputs")
    prepare.add_argument("--mode", choices=MODES, required=True)
    prepare.add_argument("--output", type=Path, required=True)
    run = sub.add_parser("run")
    run.add_argument("--mode", choices=MODES, required=True)
    run.add_argument("--task-id", choices=gate.TASK_IDS, required=True)
    run.add_argument("--run-order", required=True)
    run.add_argument("--catalog", choices=CATALOGS, required=True)
    run.add_argument("--network", choices=NETWORKS, required=True)
    for name in ("prepared", "evidence", "bundle", "state", "private", "output", "receipts", "toolchain-probe"):
        run.add_argument("--" + name, type=Path, required=True)
    args = parser.parse_args(argv)
    if args.command == "plan":
        try:
            order = plan_order(args.task_ids)
        except Stop as error:
            print(json.dumps({"reason_codes": [error.code]}))
            return 2
        print(json.dumps({"matrix": {"task_id": order}, "order": order, "mode": args.mode, "catalog": args.catalog},
                         separators=(",", ":")))
        return 0
    if args.command == "prepare-inputs":
        try:
            prepare_inputs(args.output, args.mode, os.environ)
        except Exception as error:
            print(json.dumps({"reason_codes": [_code(error, "paid_input_preparation_refused")]}))
            return EXIT_SYSTEMIC
        print('{"input_bundle_verified":true,"model_calls":0}')
        return 0
    code, record = execute(args, **kwargs)
    # Never print task text, paths or credentials to the Actions log.
    print(json.dumps({"task_id": record.get("task_id"), "mode": record.get("mode"), "status": record.get("status"),
                      "outcome": record.get("outcome"), "reason_codes": record.get("reason_codes", [])}))
    return code


if __name__ == "__main__":
    raise SystemExit(main())
