"""Served-settings decisions on synthetic observer rows and chat/usage reports."""

import copy
import json

import pytest

import ghcp_ahp_live_preload as preload
import ghcp_ahp_live_served as served


def pair(stream="http-1", *, request_model="gpt-5.6-sol", request_effort="max", response_model="gpt-5.6-sol",
         response_effort="max", event="response.completed", status="completed"):
    return [{"kind": "capi_request", "process": "live-1.jsonl", "stream": stream, "route": "responses",
             "model": request_model, "effort": request_effort},
            {"kind": "capi_response", "process": "live-1.jsonl", "stream": stream, "event": event,
             "status": status, "model": response_model, "effort": response_effort}]


def settings(rows, contexts=(1_000_000,)):
    value = served.ServedSettings()
    value.observe_records(rows)
    for context in contexts:
        value.observe_usage({"model": "x", "_meta": {"modelContextWindow": context}})
    return value


@pytest.mark.parametrize("model", ["gpt-5.6-sol", "gpt-5.6-sol-2026-03-05"])
def test_plain_and_dated_sol_responses_pass(model):
    value = settings(pair(response_model=model))
    assert value.poll() is None and value.final_reasons() == []
    assert value.report()["verified"] is True and value.report()["sol_responses_checked"] == 1


def test_response_effort_may_be_not_reported():
    assert settings(pair(response_effort="not_reported")).final_reasons() == []


@pytest.mark.parametrize("model", ["gpt-5.6-sol-fast", "gpt-5.6-sol-priority", "gpt-5.6-terra", "gpt-5.6-sol-2026-3-5",
                                   "not_reported"])
def test_other_response_models_stop(model):
    value = settings(pair(response_model=model))
    assert value.poll() == served.STOP_REASON
    assert "served_response_model_mismatch" in value.final_reasons()


def test_medium_effort_stops_at_the_request_before_any_response():
    value = served.ServedSettings()
    value.observe_records(pair(request_effort="medium")[:1])
    assert value.poll() == served.STOP_REASON
    assert value.final_reasons()[0] == "served_request_effort_mismatch"


def test_medium_response_effort_stops():
    assert "served_response_effort_mismatch" in settings(pair(response_effort="medium")).final_reasons()


@pytest.mark.parametrize("context,reason", [(258_400, "served_context_window_not_above_bundled"),
                                            (272_000, "served_context_window_not_above_bundled"),
                                            (0, "served_context_window_invalid"), ("1000000", "served_context_window_invalid")])
def test_context_at_or_below_the_bundled_window_stops(context, reason):
    value = settings(pair(), contexts=(context,))
    assert value.poll() == served.STOP_REASON and reason in value.final_reasons()


@pytest.mark.parametrize("context", [828_400, 1_000_000])
def test_any_context_above_272k_passes_and_is_recorded_exactly(context):
    value = settings(pair(), contexts=(context, context))
    assert value.final_reasons() == [] and value.report()["context_windows"] == [context]


def test_host_side_call_on_another_model_is_recorded_not_checked():
    rows = pair("http-2", request_model="gpt-4o-mini", request_effort="not_reported",
                response_model="gpt-4o-mini-2024-07-18", response_effort="low") + pair("http-3")
    value = settings(rows)
    assert value.final_reasons() == []
    report = value.report()
    assert [row["model"] for row in report["host_side_calls"]] == ["gpt-4o-mini"]
    assert report["sol_responses_checked"] == 1
    assert report["other_responses"][0]["classification"] == "host_side_call"


def test_incomplete_sol_responses_are_recorded_not_counted():
    value = settings(pair(event="response.incomplete", status="incomplete"))
    assert value.poll() is None
    assert value.final_reasons() == ["served_sol_response_not_observed"]


def test_nothing_observed_cannot_verify():
    assert served.ServedSettings().final_reasons() == ["served_sol_response_not_observed",
                                                       "served_context_window_not_reported"]


def test_observer_ready_needs_the_verified_agent_host_observer():
    value = served.ServedSettings()
    value.observe_records([{"kind": "observer_installed", "entrypoint": "server-main", "sha256_verified": True}])
    assert value.observer_ready() is False
    value.observe_records([{"kind": "observer_installed", "entrypoint": served.AGENT_ENTRY,
                            "sha256_verified": True, "observer_sha256": "a" * 64}])
    assert value.observer_ready("a" * 64) is True and value.observer_ready("b" * 64) is False


def test_reader_takes_only_complete_lines_incrementally(tmp_path):
    folder = tmp_path / "live-observer"
    folder.mkdir()
    path = folder / "live-7.jsonl"
    first = json.dumps({"schema": preload.SCHEMA, "kind": "capi_request", "stream": "http-1", "model": "gpt-5.6-sol",
                        "effort": "max"})
    path.write_text(first + "\n" + '{"schema": "ghcp')
    reader = preload.ObserverReader(folder)
    value = served.ServedSettings(reader)
    assert value.poll() is None and list(value.requests) == [("live-7.jsonl", "http-1")]
    with path.open("a") as stream:
        stream.write('-ahp-live-observer-v1", "kind": "capi_response", "stream": "http-1", "event": '
                     '"response.completed", "status": "completed", "model": "gpt-5.6-sol", "effort": "max"}\nnot json\n')
    value.observe_usage({"_meta": {"modelContextWindow": 1_000_000}})
    # The partial line was completed and read once; the corrupt line makes the observer unreadable.
    assert value.poll() == served.UNREADABLE and reader.skipped_lines == 1
    assert value.report()["sol_responses_checked"] == 1 and value.final_reasons() == [served.UNREADABLE]


# --- native thread and turn policy ----------------------------------------------
def thread_rows(**changes):
    from ghcp_ahp_default_policy import EXPECTED
    request = {"kind": "ipc_thread_start", "process": "live-1.jsonl", "stream": "ipc-1", "id": 1,
               "approval": EXPECTED["approval"], "approvals_reviewer": "user", "web_search": "disabled"}
    result = {"kind": "ipc_thread_start_result", "process": "live-1.jsonl", "stream": "ipc-1", "id": 1,
              "model_provider": EXPECTED["model_provider"], "approval": EXPECTED["approval"],
              "sandbox": {"type": EXPECTED["sandbox"], "network": EXPECTED["network"]},
              "permission_profile": EXPECTED["permission_profile"], "error": False}
    turn = {"kind": "ipc_turn_start", "process": "live-1.jsonl", "stream": "ipc-1", "id": 2,
            "approval": "on-request", "permissions": "vscode-workspace", "approvals_reviewer": "user"}
    for key, value in changes.items():
        row, field = key.split("__")
        {"request": request, "result": result, "turn": turn}[row][field] = value
    return [request, result, turn]


def test_the_default_policy_passes_and_must_be_observed():
    value = settings(pair() + thread_rows())
    assert value.poll() is None and value.policy_reasons(require_observed=True) == []
    assert served.ServedSettings().policy_reasons(require_observed=True) == [served.POLICY_NOT_OBSERVED]
    assert served.ServedSettings().policy_reasons() == []


@pytest.mark.parametrize("change", [
    {"request__approvals_reviewer": "auto_review"}, {"request__web_search": "live"},
    {"result__approval": "never"}, {"result__sandbox": {"type": "dangerFullAccess", "network": True}},
    {"turn__approval": "never"}, {"turn__permissions": ":danger-full-access"},
    {"turn__approvals_reviewer": "auto_review"}, {"turn__approvals_reviewer": "not_reported"},
])
def test_any_policy_drift_stops_at_the_next_poll(change):
    value = settings(pair() + thread_rows(**change))
    assert value.poll() == served.POLICY_MISMATCH
    assert served.POLICY_MISMATCH in value.final_reasons()
    assert served.ServedSettings.stop_code(value.final_reasons()) == served.POLICY_MISMATCH


# --- turn/start without permissions (codexAgent.ts:6633) ---------------------------
PREWARM_THREAD = "01a22c72-f588-7cf0-b3bc-1f68395b1b74"
SOL_THREAD = "01a22c72-f9b2-70f1-af51-4565063bbc3d"
SANDBOX = {"exclude_slash_tmp": True, "exclude_tmpdir_env_var": False, "network": False, "type": "workspaceWrite",
           "writable_roots": 0}
# Run 46418344555 (task 3baa0009) served_settings, as recorded: two thread/start requests and results, one
# turn/start on the Sol thread with no permissions, no thread/resume.
CANARY = {
    "thread_starts": [
        {"approval": "on-request", "approvals_reviewer": "user", "context_window": "not_reported", "id": 9,
         "kind": "ipc_thread_start", "model": "gpt-5.3-codex", "model_provider": "vscode-proxy",
         "permissions": "vscode-workspace", "pid": 51, "process": "live-51.jsonl", "reasoning_effort": "not_reported",
         "sandbox": "not_reported", "schema": "ghcp-ahp-live-observer-v1", "sequence": 3, "stream": "ipc-1",
         "web_search": "disabled"},
        {"approval": "on-request", "approvals_reviewer": "user", "context_window": "not_reported", "id": 21,
         "kind": "ipc_thread_start", "model": "gpt-5.6-sol", "model_provider": "vscode-proxy",
         "permissions": "vscode-workspace", "pid": 51, "process": "live-51.jsonl", "reasoning_effort": "not_reported",
         "sandbox": "not_reported", "schema": "ghcp-ahp-live-observer-v1", "sequence": 6, "stream": "ipc-1",
         "web_search": "disabled"}],
    "thread_start_results": [
        {"approval": "on-request", "error": False, "id": 9, "kind": "ipc_thread_start_result",
         "method": "thread/start", "model": "gpt-5.3-codex", "model_provider": "vscode-proxy",
         "permission_profile": "vscode-workspace", "pid": 51, "process": "live-51.jsonl", "reasoning_effort": "max",
         "sandbox": SANDBOX, "schema": "ghcp-ahp-live-observer-v1", "sequence": 4, "stream": "ipc-1",
         "thread_id": PREWARM_THREAD},
        {"approval": "on-request", "error": False, "id": 21, "kind": "ipc_thread_start_result",
         "method": "thread/start", "model": "gpt-5.6-sol", "model_provider": "vscode-proxy",
         "permission_profile": "vscode-workspace", "pid": 51, "process": "live-51.jsonl", "reasoning_effort": "max",
         "sandbox": SANDBOX, "schema": "ghcp-ahp-live-observer-v1", "sequence": 7, "stream": "ipc-1",
         "thread_id": SOL_THREAD}],
    "thread_resumes": [],
    "turn_starts": [
        {"approval": "on-request", "approvals_reviewer": "user", "collaboration_effort": "max",
         "collaboration_mode": "default", "effort": "max", "id": 26, "kind": "ipc_turn_start", "model": "gpt-5.6-sol",
         "permissions": "not_reported", "pid": 51, "process": "live-51.jsonl", "schema": "ghcp-ahp-live-observer-v1",
         "sequence": 8, "service_tier": "not_reported", "stream": "ipc-1", "thread_id": SOL_THREAD}],
}


def canary(**changes):
    """The canary rows with ``<list>__<index>__<field>`` changes applied to a deep copy."""
    report = copy.deepcopy(CANARY)
    for key, value in changes.items():
        rows, index, field = key.split("__")
        report[rows][int(index)][field] = value
    return report


def canary_settings(report, network=False):
    """Feed the rows through ServedSettings in the order the observer wrote them (unreadable sequences last)."""
    rows = [row for key in ("thread_starts", "thread_start_results", "thread_resumes", "turn_starts")
            for row in report[key]]
    value = served.ServedSettings(network=network)
    value.observe_records(sorted(rows, key=lambda row: row["sequence"] if type(row["sequence"]) is int else 1 << 30))
    return value


def test_the_canary_turn_without_permissions_on_its_verified_thread_passes():
    assert served.policy_reasons(canary(), require_observed=True) == []
    value = canary_settings(canary())
    assert value.poll() is None and value.policy_reasons(require_observed=True) == []


@pytest.mark.parametrize("change", [
    # (2) The turn's thread matches no thread/start or thread/resume result.
    {"turn_starts__0__thread_id": "01a22c72-0000-7000-8000-000000000000"},
    # (3) The matching result reports another permission profile.
    {"thread_start_results__1__permission_profile": "vscode-workspace-network"},
    # (4) The matching thread/start request (id 21) carried another permissions value; the prewarm (id 9) did not.
    {"thread_starts__1__permissions": "vscode-workspace-network"},
    {"thread_starts__1__permissions": "not_reported"},
    # The result pairs with no request: another id, stream, process or method.
    {"thread_start_results__1__id": 22}, {"thread_start_results__1__stream": "ipc-2"},
    {"thread_start_results__1__process": "live-52.jsonl"}, {"thread_start_results__1__method": "thread/resume"},
    {"thread_start_results__1__error": True},
    # (7) The turn's thread id is unreadable, even when the result's is too.
    {"turn_starts__0__thread_id": "not_reported"},
    {"turn_starts__0__thread_id": "not_reported", "thread_start_results__1__thread_id": "not_reported"},
    {"turn_starts__0__thread_id": "[NON_SCALAR]", "thread_start_results__1__thread_id": "[NON_SCALAR]"},
    {"turn_starts__0__thread_id": None}, {"turn_starts__0__thread_id": ""},
    {"turn_starts__0__thread_id": "", "thread_start_results__1__thread_id": ""},
    # The turn runs on another app-server child than the result that verified the thread.
    {"turn_starts__0__stream": "ipc-2"}, {"turn_starts__0__process": "live-52.jsonl"},
    # The turn comes before the verifying result (Sol result sequence 7), or either sequence is unreadable.
    {"turn_starts__0__sequence": 5}, {"turn_starts__0__sequence": 7}, {"turn_starts__0__sequence": "8"},
    {"turn_starts__0__sequence": None}, {"turn_starts__0__sequence": True},
    {"thread_start_results__1__sequence": None}, {"thread_start_results__1__sequence": 9},
])
def test_absent_turn_permissions_need_a_verified_thread(change):
    assert served.policy_reasons(canary(**change), require_observed=True) == [served.POLICY_MISMATCH]
    assert canary_settings(canary(**change)).poll() == served.POLICY_MISMATCH


@pytest.mark.parametrize("permissions", ["[NON_SCALAR]", "[VALUE_TOO_LONG]", None, "vscode-workspace-network", ""])
def test_any_other_turn_permissions_value_is_a_mismatch_even_on_the_verified_thread(permissions):
    # (5)
    report = canary(turn_starts__0__permissions=permissions)
    assert served.policy_reasons(report, require_observed=True) == [served.POLICY_MISMATCH]


@pytest.mark.parametrize("thread_id", [SOL_THREAD, "01a22c72-0000-7000-8000-000000000000", "not_reported"])
def test_explicit_turn_permissions_still_pass(thread_id):
    # (6)
    report = canary(turn_starts__0__permissions="vscode-workspace", turn_starts__0__thread_id=thread_id)
    assert served.policy_reasons(report, require_observed=True) == []


@pytest.mark.parametrize("change", [{"turn_starts__0__approval": "never"},
                                    {"turn_starts__0__approvals_reviewer": "auto_review"},
                                    {"turn_starts__0__approvals_reviewer": "not_reported"}])
def test_the_turn_approval_checks_are_unchanged_on_the_verified_thread(change):
    assert served.policy_reasons(canary(**change), require_observed=True) == [served.POLICY_MISMATCH]


def test_absent_turn_permissions_may_follow_a_verified_thread_resume():
    resume = {"kind": "ipc_thread_resume", "process": "live-51.jsonl", "stream": "ipc-1", "id": 23,
              "thread_id": PREWARM_THREAD, "model": "gpt-5.6-sol", "model_provider": "vscode-proxy",
              "approval": "on-request", "approvals_reviewer": "user", "sandbox": "not_reported",
              "permissions": "vscode-workspace", "context_window": "not_reported", "sequence": 9}
    result = {**CANARY["thread_start_results"][0], "method": "thread/resume", "id": 23, "sequence": 10}
    report = canary(turn_starts__0__thread_id=PREWARM_THREAD)
    report["thread_starts"], report["thread_start_results"] = report["thread_starts"][:1], [
        report["thread_start_results"][0], result]
    report["turn_starts"][0]["sequence"] = 11
    # The prewarm thread/start already bound PREWARM_THREAD; bind it only through the resume here.
    report["thread_start_results"][0]["thread_id"] = "01a22c72-1111-7000-8000-000000000000"
    report["thread_resumes"] = [resume]
    assert served.policy_reasons(report, require_observed=True) == []
    assert canary_settings(report).poll() is None
    # A resume result that pairs with a thread/start request (same id), not a resume, does not bind.
    report["thread_resumes"] = []
    report["thread_starts"].append({**CANARY["thread_starts"][1], "id": 23})
    assert served.policy_reasons(report, require_observed=True) == [served.POLICY_MISMATCH]


def test_every_request_paired_with_the_verifying_result_must_carry_the_profile():
    # A second thread/start request with the Sol request's process, stream and id (21) but another profile.
    report = canary()
    report["thread_starts"].append({**CANARY["thread_starts"][1], "permissions": "vscode-workspace-network"})
    assert served.policy_reasons(report, require_observed=True) == [served.POLICY_MISMATCH]


def resume_of_the_sol_thread(sequence):
    return {"kind": "ipc_thread_resume", "process": "live-51.jsonl", "stream": "ipc-1", "id": 30,
            "thread_id": SOL_THREAD, "model": "gpt-5.6-sol", "model_provider": "vscode-proxy",
            "approval": "on-request", "approvals_reviewer": "user", "sandbox": "not_reported",
            "permissions": "vscode-workspace", "context_window": "not_reported", "sequence": sequence}


def test_a_thread_resume_before_the_turn_needs_its_own_verified_result_first():
    # The Sol thread is verified at sequence 7; a thread/resume of it at 8 relaunches it before the turn at 10.
    report = canary(turn_starts__0__sequence=10)
    report["thread_resumes"] = [resume_of_the_sol_thread(8)]
    assert served.policy_reasons(report, require_observed=True) == [served.POLICY_MISMATCH]
    assert canary_settings(report).poll() == served.POLICY_MISMATCH
    # Its passing result before the turn verifies the thread again; the same result after the turn does not.
    result = {**CANARY["thread_start_results"][1], "method": "thread/resume", "id": 30, "sequence": 9}
    report["thread_start_results"].append(result)
    assert served.policy_reasons(report, require_observed=True) == []
    result["sequence"] = 11
    assert served.policy_reasons(report, require_observed=True) == [served.POLICY_MISMATCH]
    # A thread/resume after the turn (sequence 8) does not change the launch the turn ran on.
    later = canary()
    later["thread_resumes"] = [resume_of_the_sol_thread(9)]
    assert served.policy_reasons(later, require_observed=True) == []


@pytest.mark.parametrize("permissions", ["not_reported", "vscode-workspace"])
@pytest.mark.parametrize("sandbox_policy", ["[NON_SCALAR]", "[VALUE_TOO_LONG]", None, "dangerFullAccess", ""])
def test_a_turn_that_carries_a_sandbox_policy_is_a_mismatch(permissions, sandbox_policy):
    # sandboxPolicy replaces the thread's profile when permissions is absent (turn.rs@83086188:238-245).
    report = canary(turn_starts__0__permissions=permissions, turn_starts__0__sandbox_policy=sandbox_policy)
    assert served.policy_reasons(report, require_observed=True) == [served.POLICY_MISMATCH]


def test_a_turn_whose_sandbox_policy_is_not_reported_passes():
    assert served.policy_reasons(canary(turn_starts__0__sandbox_policy="not_reported"), require_observed=True) == []


# --- the network setting (codex.networkAccessEnabled) -------------------------------
NETWORK_SANDBOX = {**SANDBOX, "network": True}


def network_canary(**changes):
    """The expected network sequence: the default prewarm, the Sol thread started again on the network
    tuple under a new id (codexLaunchConfig.ts:56-64 at 661626d0), then a turn with no permissions."""
    report = canary()
    report["thread_starts"][1]["permissions"] = served.NETWORK_PROFILE
    report["thread_start_results"][1].update(permission_profile=served.NETWORK_PROFILE, sandbox=NETWORK_SANDBOX)
    for key, value in changes.items():
        rows, index, field = key.split("__")
        report[rows][int(index)][field] = value
    return report


def test_network_canary_default_prewarm_then_network_restart_then_unreported_turn_passes():
    assert served.NETWORK_PROFILE == "vscode-workspace-network"
    assert served.policy_reasons(network_canary(), require_observed=True, network=True) == []
    value = canary_settings(network_canary(), network=True)
    assert value.poll() is None and value.policy_reasons(require_observed=True) == []
    assert served.policy_reasons(network_canary(turn_starts__0__permissions=served.NETWORK_PROFILE),
                                 require_observed=True, network=True) == []


def test_network_prewarm_on_the_network_tuple_passes():
    report = network_canary(thread_starts__0__permissions=served.NETWORK_PROFILE,
                            thread_start_results__0__permission_profile=served.NETWORK_PROFILE,
                            thread_start_results__0__sandbox=NETWORK_SANDBOX)
    assert served.policy_reasons(report, require_observed=True, network=True) == []
    # Verified on the network tuple, the prewarm thread may carry the turn too.
    report["turn_starts"][0]["thread_id"] = PREWARM_THREAD
    assert served.policy_reasons(report, require_observed=True, network=True) == []
    assert canary_settings(report, network=True).poll() is None


def network_resume(permissions):
    return {**resume_of_the_sol_thread(9), "permissions": permissions}


@pytest.mark.parametrize("change", [
    # A turn on the prewarm thread, which ran on the default tuple.
    lambda report: report["turn_starts"][0].update(thread_id=PREWARM_THREAD),
    # A resume without the network profile.
    lambda report: report["thread_resumes"].append(network_resume("vscode-workspace")),
    lambda report: report["thread_resumes"].append(network_resume("not_reported")),
    # A network-tuple result paired with a default request.
    lambda report: report["thread_starts"][1].update(permissions="vscode-workspace"),
    # A turn/start naming the default profile.
    lambda report: report["turn_starts"][0].update(permissions="vscode-workspace"),
    # The prewarm's default tuple paired with a network request, or the Sol result on the default tuple.
    lambda report: report["thread_starts"][0].update(permissions=served.NETWORK_PROFILE),
    lambda report: report["thread_start_results"][1].update(sandbox=SANDBOX),
])
def test_network_mismatches(change):
    report = network_canary()
    change(report)
    assert served.policy_reasons(report, require_observed=True, network=True) == [served.POLICY_MISMATCH]
    assert canary_settings(report, network=True).poll() == served.POLICY_MISMATCH


@pytest.mark.parametrize("change", [
    # The network-tuple result pairs with no request: another id, stream, process or method.
    {"thread_start_results__1__id": 22}, {"thread_start_results__1__stream": "ipc-2"},
    {"thread_start_results__1__process": "live-52.jsonl"}, {"thread_start_results__1__method": "thread/resume"}])
def test_a_network_result_without_a_paired_request_never_verifies(change):
    report = network_canary(**change)
    assert served.policy_reasons(report, require_observed=True, network=True) == [served.POLICY_MISMATCH]
    assert canary_settings(report, network=True).poll() == served.POLICY_MISMATCH


def test_network_resume_with_the_network_profile_and_its_own_result_passes():
    report = network_canary(turn_starts__0__sequence=11)
    report["thread_resumes"] = [network_resume(served.NETWORK_PROFILE)]
    report["thread_start_results"].append({**report["thread_start_results"][1], "method": "thread/resume", "id": 30,
                                           "sequence": 10})
    assert served.policy_reasons(report, require_observed=True, network=True) == []


def test_report_verified_only_with_network_flag():
    assert served.policy_reasons(network_canary(), require_observed=True) == [served.POLICY_MISMATCH]
    assert canary_settings(network_canary()).poll() == served.POLICY_MISMATCH
    # And exp043's network-off rows never verify a launch under the network flag.
    assert served.policy_reasons(canary(), require_observed=True, network=True) == [served.POLICY_MISMATCH]


def test_exp043_network_off_sequence_unchanged():
    assert served.policy_reasons(canary(), require_observed=True) == []
    assert served.policy_reasons(canary(), require_observed=True, network=False) == []
    assert canary_settings(canary()).poll() is None and served.ServedSettings().network is False


# --- fail-closed observer ---------------------------------------------------------
class BrokenReader:
    def __init__(self, errors=(), skipped=0):
        self.errors, self.skipped_lines, self.read_bytes = list(errors), skipped, 0

    def poll(self):
        return []


@pytest.mark.parametrize("reader", [BrokenReader(errors=["live_observer_read_limit"]), BrokenReader(skipped=1)])
def test_a_reader_error_or_skipped_line_is_unreadable(reader):
    value = served.ServedSettings(reader)
    value.observe_records(pair())
    assert value.poll() == served.UNREADABLE and served.UNREADABLE in value.final_reasons()


def test_a_failed_sol_http_call_is_counted_not_blind():
    rows = pair() + [{"kind": "capi_request", "process": "live-1.jsonl", "stream": "http-9", "route": "responses",
                      "model": "gpt-5.6-sol", "effort": "max"},
                     {"kind": "capi_headers", "process": "live-1.jsonl", "stream": "http-9", "status": 429},
                     {"kind": "capi_end", "process": "live-1.jsonl", "stream": "http-9", "bytes": 20}]
    value = settings(rows)
    assert value.poll() is None and value.final_reasons() == []
    rows[-2]["status"] = 200
    blind = settings(rows)
    assert blind.poll() == served.SOL_NOT_OBSERVED and blind.report()["blind_sol_requests"] == 1

