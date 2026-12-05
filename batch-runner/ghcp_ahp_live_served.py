"""Served-settings check for every completed Sol response of a live task.

Rules (plan Step 3 d):
- A Sol request (request model gpt-5.6-sol) must ask for effort max.
- Its completed response must report model ``^gpt-5\\.6-sol(-YYYY-MM-DD)?$``
  (a dated snapshot passes; any other suffix, such as a Fast variant, fails)
  and effort max or not reported.
- The context comes from chat/usage ``_meta.modelContextWindow``, the source
  the connection check used (ghcp_ahp_connection.py:119-129). Every reported
  value must be above 272,000; each exact value is recorded.
- Requests for any other model are host-side calls: recorded, not checked,
  and at most ``MAX_HOST_SIDE_CALLS`` per task (``served_host_side_call_limit``).
- Any mismatch is a systemic stop (``served_settings_mismatch``).

Fail-closed rules while the turn runs (``poll``), not only at completion:
- Any observer error, full or dropped line, stream or IPC overflow, reader
  error or skipped line, and any request whose model the observer could not
  read, is ``served_settings_unreadable``.
- A Sol request that reached its end with a 2xx status and no response row is
  ``served_sol_response_not_observed`` (the observer did not see it).
- The native thread policy (``policy_reasons``) against the default policy
  EXPECTED (ghcp_ahp_default_policy.py), with approvals reviewer ``user``:
  each thread/start request (approval, reviewer, web search ``disabled``),
  each thread/resume request (approval, reviewer, permission profile,
  provider), each thread/start or thread/resume result (no error; provider,
  approval, sandbox type, network, permission profile) and each turn/start
  (approval, reviewer, permissions, and no ``sandboxPolicy``). A mismatch is
  ``live_thread_policy_mismatch`` at once.
- VS Code citations are at 661626d0, the agent host server 1.148.0 the live
  job pins (ghcp_ahp_live_host_pin.json).
- The first paid send on the pinned host may resume the prewarmed thread
  (thread/unsubscribe, then thread/resume, codexAgent.ts:7129-7139 and
  :7473-7556). It may instead start a fresh thread with the Sol model, as run
  46418344555 did: before the first turn, a changed tools, MCP,
  customization or hook-trust signature makes
  ``_restartThreadWithCurrentTools`` (:6241-6266, called at :6545-6560 or
  :6752-6757) unsubscribe the prewarmed thread and send a new thread/start
  (:6187-6200). One way the signature differs: the prewarm thread/start in
  ``_startChatBacking`` (:5549-5580) never sets the customization signature.
- turn/start without ``permissions``: when native skill resources or enabled
  plugin packages add read roots, ``_buildCustomizationLaunch``
  (codexAgent.ts:2154-2213) computes the session's profile id as
  ``skillPermissionProfile`` (:2166-2174) and adds the roots, read-only, to
  the ``vscode-workspace`` filesystem table in the thread config
  (codexLaunchConfig.ts:66-73; thread/start :6154, thread/resume :7528). The
  id is the one the session sends anyway (``vscode-workspace`` under the
  default policy), so an id match does not by itself prove that table.
  thread/start sends the id as ``permissions`` (:6195), thread/resume sends
  the same id (:7518, :7553), and turn/start then omits ``permissions``
  (:6658). The omission follows the turn's current launch, which
  ``_ensureCurrentLaunchBeforeTurn`` (:6722-6763) returns only when its
  signature, skill profile included (:2197-2205), equals the one the
  thread's own thread/start (:6219) or thread/resume (:7605) set. Codex keeps
  a thread's profile for later turns unless a turn sets ``permissions`` or
  ``sandboxPolicy``, and refuses the two together (openai/codex
  rust-v0.163.0, 83086188: app-server-protocol v2/turn.rs:238-245,
  app-server turn_processor.rs:820-890, core session/session.rs:450-540).
- The observer writes the absent field as ``not_reported``. That value passes
  only when the thread's latest launch before the turn (lower observer
  sequence) on the same app-server child (same process and stream: a turn
  finds only threads loaded in its own process, turn_processor.rs@83086188:
  377-391) is verified: a thread/start or thread/resume result that passed
  and pairs, by method, process, stream and id, with requests that all
  carried the expected profile. A thread/resume request is itself a launch,
  unverified until its own result lands. Any other value (``[NON_SCALAR]``,
  ``[VALUE_TOO_LONG]``, null, another profile) and any unbound or unreadable
  thread id is still a mismatch. A turn/start that names the profile itself
  is not bound to a thread. ``sandbox_policy`` (preload, any turn/start)
  must be ``not_reported``; a row without the key, from an observer before
  it, counts as not reported, and the controller verifies the observer's
  sha256 before the turn.
- ``network=True`` (the live job's ``--network enabled``, which sends the
  session setting ``codex.networkAccessEnabled`` = true): the expected
  launch is the network tuple, sandbox network true and permission profile
  ``vscode-workspace-network`` (NETWORK_PROFILE; codexLaunchConfig.ts:56-64).
  A thread/start result on the default tuple still passes when every
  request paired with it carried ``vscode-workspace``: the prewarm thread
  starts before the session config is published (agentService.ts:6619-6737),
  and the thread restarts on the network profile before the turn. Only a
  network-tuple result with at least one paired request, all carrying
  NETWORK_PROFILE, is a verified launch. thread/resume and turn/start must
  name NETWORK_PROFILE, or turn/start may omit it after a verified launch,
  so a turn on the prewarm thread is a mismatch. The reason codes are the
  same; with ``network=False`` every rule is the default-policy one above.
- ``request_count`` counts every model request the observer saw; the
  controller refuses a turn, and a clean rehearsal, when any happened before
  the turn (``live_model_request_before_turn``).

Observer rows come from ghcp_ahp_live_preload.cjs (one stream per HTTP call).
"""

from __future__ import annotations

import copy
import re

NOT_REPORTED = "not_reported"
STOP_REASON = "served_settings_mismatch"
UNREADABLE = "served_settings_unreadable"
SOL_NOT_OBSERVED = "served_sol_response_not_observed"
HOST_SIDE_LIMIT = "served_host_side_call_limit"
POLICY_MISMATCH = "live_thread_policy_mismatch"
POLICY_NOT_OBSERVED = "live_thread_policy_not_observed"
MAX_HOST_SIDE_CALLS = 32
REVIEWER = "user"
WEB_SEARCH = "disabled"
OBSERVER_FAULTS = frozenset({"observer_error", "observer_full", "observer_line_dropped", "capi_stream_overflow",
                             "ipc_overflow"})
# Values the observer writes when it could not read a field (preload scalar()).
UNREAD_VALUES = frozenset({NOT_REPORTED, "[VALUE_TOO_LONG]", "[NON_SCALAR]"})
SOL_MODEL = "gpt-5.6-sol"
RESPONSE_MODEL = re.compile(r"^gpt-5\.6-sol(-\d{4}-\d{2}-\d{2})?$")
REQUIRED_EFFORT = "max"
BUNDLED_CONTEXT_WINDOW = 272_000  # Codex 0.163.0 bundled context_window for Sol.
MAX_ROWS = 4096
AGENT_ENTRY = "vs/platform/agentHost/node/agentHostMain"
NETWORK_PROFILE = "vscode-workspace-network"


def check_response(request, response):
    """Reason codes for one completed Sol response; empty means it passed."""
    reasons = []
    if request.get("model") != SOL_MODEL:
        reasons.append("served_request_model_mismatch")
    if request.get("effort") != REQUIRED_EFFORT:
        reasons.append("served_request_effort_mismatch")
    model = response.get("model")
    if not isinstance(model, str) or not RESPONSE_MODEL.fullmatch(model):
        reasons.append("served_response_model_mismatch")
    if response.get("effort") not in (REQUIRED_EFFORT, NOT_REPORTED):
        reasons.append("served_response_effort_mismatch")
    return reasons


def policy_reasons(report, *, require_observed, network=False):
    """Native thread and turn policy against the default-policy EXPECTED.

    ``report`` is ServedSettings.report() (or the same four keys). Model
    and effort are checked per Sol request by the served check; the turn may
    set them, so here only the policy fields are compared. ``network=True``
    expects the network tuple (module docstring); with ``network=False`` the
    network tuple is never read.
    """
    from ghcp_ahp_default_policy import EXPECTED
    network_expected = {**EXPECTED, "network": True, "permission_profile": NETWORK_PROFILE}
    default_profile = EXPECTED["permission_profile"]
    profile = network_expected["permission_profile"] if network else default_profile
    results = report.get("thread_start_results") or []
    # The permissions each thread/start and thread/resume request carried, by (method, process, stream, id):
    # the preload records a resume's result as ipc_thread_start_result with method "thread/resume".
    requested = {}
    for method, key in (("thread/start", "thread_starts"), ("thread/resume", "thread_resumes")):
        for row in report.get(key) or []:
            requested.setdefault((method, row.get("process"), row.get("stream"), row.get("id")), []).append(
                row.get("permissions"))
    # Launches of each thread on one app-server child, by (process, stream, thread_id): (sequence, verified).
    # A result is verified when it passed and every request paired with it carried the profile; a
    # thread/resume request relaunches the thread, unverified until its own result lands.
    launches = {}

    def launched(row, thread_id, verified):
        if isinstance(thread_id, str) and thread_id and thread_id not in UNREAD_VALUES:
            launches.setdefault((row.get("process"), row.get("stream"), thread_id), []).append(
                (row.get("sequence"), verified))

    reasons = []
    for row in results:
        sandbox = row.get("sandbox") if isinstance(row.get("sandbox"), dict) else {}
        observed = (row.get("model_provider"), row.get("approval"), sandbox.get("type"), sandbox.get("network"),
                    row.get("permission_profile"))
        expected = (EXPECTED["model_provider"], EXPECTED["approval"], EXPECTED["sandbox"], EXPECTED["network"],
                    default_profile)
        sent = requested.get((row.get("method"), row.get("process"), row.get("stream"), row.get("id")))
        if not network:
            passed = not row.get("error") and observed == expected
            verified = passed and bool(sent) and all(value == profile for value in sent)
        else:
            # The network tuple with network requests, or the prewarm on the default tuple with default
            # requests; only the network tuple, with at least one paired request, verifies a launch.
            on_network = observed == (network_expected["model_provider"], network_expected["approval"],
                                      network_expected["sandbox"], network_expected["network"], profile)
            passed = not row.get("error") and (
                (on_network and all(value == profile for value in sent or []))
                or (observed == expected and all(value == default_profile for value in sent or [])))
            verified = passed and on_network and bool(sent)
        if not passed:
            reasons.append(POLICY_MISMATCH)
        launched(row, row.get("thread_id"), verified)
    for row in report.get("thread_starts") or []:
        if (row.get("approval") != EXPECTED["approval"] or row.get("approvals_reviewer") != REVIEWER
                or row.get("web_search") != WEB_SEARCH):
            reasons.append(POLICY_MISMATCH)
    for row in report.get("thread_resumes") or []:
        # codexAgent.ts:7545-7547: approvalPolicy, approvalsReviewer and the permission profile id.
        if (row.get("approval") != EXPECTED["approval"] or row.get("approvals_reviewer") != REVIEWER
                or row.get("permissions") != profile
                or row.get("model_provider") != EXPECTED["model_provider"]):
            reasons.append(POLICY_MISMATCH)
        launched(row, row.get("thread_id"), False)
    for row in report.get("turn_starts") or []:
        # codexAgent.ts:2036-2066 resends approval, permissions and reviewer on every turn/start, except that
        # :6658 omits permissions when the thread's current launch set the skill profile (:2166-2174, :6195,
        # :7518). Absent permissions pass only when the thread's latest launch before this turn, on this
        # child, is verified; codex would otherwise take the profile from wherever the thread last got it.
        permissions, thread_id, sequence = row.get("permissions"), row.get("thread_id"), row.get("sequence")
        key = (row.get("process"), row.get("stream"), thread_id) if isinstance(thread_id, str) else None
        earlier = sorted(launch for launch in launches.get(key, [])
                         if type(launch[0]) is int and type(sequence) is int and launch[0] < sequence)
        latest_verified = bool(earlier) and all(verified for at, verified in earlier if at == earlier[-1][0])
        permissions_ok = permissions == profile or (permissions == NOT_REPORTED and latest_verified)
        # sandboxPolicy replaces the thread's profile and cannot come with permissions (turn.rs@83086188:238-245).
        if (row.get("approval") != EXPECTED["approval"] or not permissions_ok
                or row.get("sandbox_policy", NOT_REPORTED) != NOT_REPORTED
                or row.get("approvals_reviewer") != REVIEWER):
            reasons.append(POLICY_MISMATCH)
    if require_observed and not results:
        reasons.append(POLICY_NOT_OBSERVED)
    return list(dict.fromkeys(reasons))


def check_context(value):
    if type(value) is not int or value <= 0:
        return ["served_context_window_invalid"]
    if value <= BUNDLED_CONTEXT_WINDOW:
        return ["served_context_window_not_above_bundled"]
    return []


class ServedSettings:
    """Accumulates observer rows and chat/usage reports; never resets."""

    def __init__(self, reader=None, *, network=False):
        self.reader = reader
        self.network = network
        self.requests = {}
        self.sol_responses, self.host_side_calls, self.other_responses = [], [], []
        self.context_windows, self.native_context_windows = [], []
        self.native_usage, self.thread_starts, self.thread_results, self.turn_starts = [], [], [], []
        self.thread_resumes = []
        self.request_count = 0
        self.native_launches, self.observers = [], []
        self.mismatches = []
        self.observer_errors = []
        self.unreadable = []
        self.ended, self.http_status, self.responded = set(), {}, set()
        self.host_side_count = 0
        self.truncated = False

    def _keep(self, rows, value):
        if len(rows) >= MAX_ROWS:
            self.truncated = True
            return
        rows.append(value)

    def _mismatch(self, codes, evidence):
        for code in codes:
            if len(self.mismatches) < MAX_ROWS:
                self.mismatches.append({"reason": code, "evidence": copy.deepcopy(evidence)})

    def observe_records(self, rows):
        for row in rows:
            kind = row.get("kind")
            key = (row.get("process"), row.get("stream"))
            if kind == "capi_request":
                self.request_count += 1
                self.requests[key] = {name: row.get(name, NOT_REPORTED) for name in (
                    "process", "stream", "route", "model", "effort", "body_sha256", "body_bytes", "service_tier")}
                model = row.get("model")
                if not isinstance(model, str) or model in UNREAD_VALUES:
                    # The observer could not read the body: a Sol request would go unchecked.
                    self._keep(self.unreadable, {"reason": "served_request_unreadable", "request": self.requests[key]})
                elif model != SOL_MODEL:
                    self.host_side_count += 1
                    self._keep(self.host_side_calls, dict(self.requests[key]))
                elif row.get("effort") != REQUIRED_EFFORT:
                    # Stop before the response is billed in full, not after.
                    self._mismatch(["served_request_effort_mismatch"], {"request": self.requests[key]})
            elif kind == "capi_response":
                request = self.requests.get(key)
                summary = {name: row.get(name, NOT_REPORTED) for name in (
                    "process", "stream", "event", "status", "model", "effort", "usage", "output_types", "service_tier")}
                self.responded.add(key)
                if request is None:
                    self._keep(self.other_responses, {**summary, "classification": "uncorrelated"})
                    continue
                if request.get("model") != SOL_MODEL:
                    self._keep(self.other_responses, {**summary, "classification": "host_side_call"})
                    continue
                if row.get("event") not in ("response.completed", "http_json") or row.get("status") != "completed":
                    self._keep(self.other_responses, {**summary, "classification": "sol_not_completed"})
                    continue
                reasons = check_response(request, summary)
                self._keep(self.sol_responses, {"request": dict(request), "response": summary, "reasons": reasons})
                self._mismatch(reasons, {"request": request, "response": summary})
            elif kind == "capi_headers":
                self.http_status[key] = row.get("status")
            elif kind == "capi_end":
                self.ended.add(key)
            elif kind == "ipc_token_usage":
                self._keep(self.native_usage, {name: row.get(name, NOT_REPORTED) for name in (
                    "process", "stream", "thread_id", "turn_id", "last", "total", "model_context_window")})
                value = row.get("model_context_window")
                if value not in self.native_context_windows and len(self.native_context_windows) < 64:
                    self.native_context_windows.append(value)
            elif kind == "ipc_thread_start":
                self._keep(self.thread_starts, dict(row))
            elif kind == "ipc_thread_resume":
                self._keep(self.thread_resumes, dict(row))
            elif kind == "ipc_thread_start_result":
                self._keep(self.thread_results, dict(row))
            elif kind == "ipc_turn_start":
                self._keep(self.turn_starts, dict(row))
            elif kind == "native_started":
                self._keep(self.native_launches, dict(row))
            elif kind == "observer_installed":
                self._keep(self.observers, dict(row))
            elif kind in OBSERVER_FAULTS:
                self._keep(self.observer_errors, dict(row))

    def observe_usage(self, usage):
        """chat/usage `usage` object from the AHP chat channel."""
        meta = usage.get("_meta") if isinstance(usage, dict) else None
        value = meta.get("modelContextWindow", NOT_REPORTED) if isinstance(meta, dict) else NOT_REPORTED
        if value == NOT_REPORTED:
            return
        if value not in self.context_windows and len(self.context_windows) < 64:
            self.context_windows.append(value)
        self._mismatch(check_context(value), {"source": "chat/usage._meta.modelContextWindow", "value": value})

    def _blind_sol_requests(self):
        """Sol requests that ended (2xx) without any response row: unseen by the observer."""
        return [key for key in self.ended if key not in self.responded
                and self.requests.get(key, {}).get("model") == SOL_MODEL
                and type(self.http_status.get(key)) is int and 200 <= self.http_status[key] < 300]

    def unreadable_reasons(self):
        reader = self.reader
        if (self.observer_errors or self.unreadable or self.truncated
                or (reader is not None and (reader.errors or reader.skipped_lines))):
            return [UNREADABLE]
        return []

    def policy_reasons(self, *, require_observed=False):
        return policy_reasons({"thread_start_results": self.thread_results, "thread_starts": self.thread_starts,
                               "thread_resumes": self.thread_resumes, "turn_starts": self.turn_starts},
                              require_observed=require_observed, network=self.network)

    def poll(self):
        """Read new observer rows; return the stop reason or None (checked while the turn runs)."""
        if self.reader is not None:
            self.observe_records(self.reader.poll())
        if self.mismatches:
            return STOP_REASON
        if self.policy_reasons():
            return POLICY_MISMATCH
        if self.unreadable_reasons():
            return UNREADABLE
        if self._blind_sol_requests():
            return SOL_NOT_OBSERVED
        if self.host_side_count > MAX_HOST_SIDE_CALLS:
            return HOST_SIDE_LIMIT
        return None

    def observer_ready(self, observer_sha256=None):
        """True once the observer runs inside the agent host (check before the turn).

        Without it no Sol response can be checked, so the task would be paid
        for and then refused; the controller checks this first at $0.
        """
        self.poll()
        return any(row.get("entrypoint") == AGENT_ENTRY and row.get("sha256_verified") is True
                   and (observer_sha256 is None or row.get("observer_sha256") == observer_sha256)
                   for row in self.observers)

    def final_reasons(self):
        """At turn completion: a mismatch, or nothing that could be checked."""
        self.poll()
        reasons = [row["reason"] for row in self.mismatches]
        reasons += self.policy_reasons() + self.unreadable_reasons()
        if self._blind_sol_requests() or not self.sol_responses:
            reasons.append(SOL_NOT_OBSERVED)
        if self.host_side_count > MAX_HOST_SIDE_CALLS:
            reasons.append(HOST_SIDE_LIMIT)
        if not self.context_windows:
            reasons.append("served_context_window_not_reported")
        return list(dict.fromkeys(reasons))

    @staticmethod
    def stop_code(reasons):
        """The client stop reason for final_reasons(): the most specific systemic code."""
        for code in (POLICY_MISMATCH, UNREADABLE, HOST_SIDE_LIMIT):
            if code in reasons:
                return code
        return STOP_REASON

    def report(self):
        reasons = self.final_reasons()
        return copy.deepcopy({
            "schema": "ghcp-ahp-live-served-v1", "verified": not reasons, "reason_codes": reasons,
            "rules": {"request_model": SOL_MODEL, "request_effort": REQUIRED_EFFORT,
                      "response_model": RESPONSE_MODEL.pattern, "response_effort": [REQUIRED_EFFORT, NOT_REPORTED],
                      "context_window_above": BUNDLED_CONTEXT_WINDOW,
                      "context_source": "chat/usage._meta.modelContextWindow",
                      "max_host_side_calls": MAX_HOST_SIDE_CALLS, "approvals_reviewer": REVIEWER,
                      "web_search": WEB_SEARCH},
            "context_windows": self.context_windows, "native_context_windows": self.native_context_windows,
            "sol_responses_checked": len(self.sol_responses), "sol_responses": self.sol_responses,
            "host_side_calls": self.host_side_calls, "host_side_call_count": self.host_side_count,
            "other_responses": self.other_responses, "unreadable": self.unreadable,
            "blind_sol_requests": len(self._blind_sol_requests()),
            "native_usage": self.native_usage, "thread_starts": self.thread_starts,
            "thread_start_results": self.thread_results, "thread_resumes": self.thread_resumes,
            "turn_starts": self.turn_starts, "request_count": self.request_count,
            "native_launches": self.native_launches, "observers": self.observers,
            "observer_errors": self.observer_errors, "mismatches": self.mismatches, "truncated": self.truncated,
            "reader": ({"skipped_lines": self.reader.skipped_lines, "errors": list(self.reader.errors),
                        "read_bytes": self.reader.read_bytes} if self.reader is not None else NOT_REPORTED)})
