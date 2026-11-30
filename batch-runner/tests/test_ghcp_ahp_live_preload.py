"""The live observer records summaries and never throws into the host (node, fakes only)."""

import hashlib
import json
import os
from pathlib import Path
import subprocess

import ghcp_ahp_live_preload as preload

FIXTURE = Path(__file__).with_name("fixtures") / "ghcp_ahp_live_preload_fixture.cjs"


def drive(mode):
    process = subprocess.run(["node", str(FIXTURE), mode], capture_output=True, text=True, timeout=30,
                             env={key: value for key, value in os.environ.items()
                                  if key != "NODE_OPTIONS" and not key.startswith("GHCP_AHP_")})
    assert process.returncode == 0, process.stdout + process.stderr
    value = json.loads(process.stdout)
    assert all(row["schema"] == preload.SCHEMA for row in value["records"])
    return value


def kinds(value, kind):
    return [row for row in value["records"] if row["kind"] == kind]


def test_sol_request_and_completed_response_are_summarized_without_content():
    value = drive("sse")
    assert value["results"]["consumed_equal"] is True
    [request] = kinds(value, "capi_request")
    body = value["results"]["body"]
    assert request["model"] == "gpt-5.6-sol" and request["effort"] == "max" and request["route"] == "responses"
    assert request["body_sha256"] == hashlib.sha256(body.encode()).hexdigest() and request["body_bytes"] == len(body.encode())
    assert request["host"] == "api.enterprise.githubcopilot.com"
    responses = kinds(value, "capi_response")
    assert [row["event"] for row in responses] == ["response.created", "response.completed"]
    done = responses[1]
    assert done["status"] == "completed" and done["model"] == "gpt-5.6-sol-2026-03-05" and done["effort"] == "max"
    assert done["output_types"] == ["reasoning", "function_call"]
    assert done["usage"] == {"input_tokens": 1200, "input_tokens_details": {"cached_tokens": 1000}, "output_tokens": 30,
                             "output_tokens_details": {"reasoning_tokens": 20}, "total_tokens": 1230}
    assert kinds(value, "capi_end")[0]["bytes"] > 0
    assert "PRIVATE" not in json.dumps(value["records"])


def test_a_data_only_sse_stream_is_summarized_by_its_payload_type():
    value = drive("dataonly")
    assert value["results"]["consumed_equal"] is True
    responses = kinds(value, "capi_response")
    assert [row["event"] for row in responses] == ["response.created", "response.completed"]
    assert responses[1]["status"] == "completed" and responses[1]["model"] == "gpt-5.6-sol-2026-03-05"
    assert responses[1]["output_types"] == ["message"]
    # Deltas and other data-only frames are skipped unparsed, so nothing is an observer error.
    assert kinds(value, "observer_error") == [] and kinds(value, "capi_end")
    assert "PRIVATE" not in json.dumps(value["records"])


def test_a_non_2xx_body_is_counted_not_parsed():
    value = drive("http429")
    assert value["results"]["consumed_equal"] is True
    assert [row["status"] for row in kinds(value, "capi_headers")] == [429]
    assert kinds(value, "capi_response") == [] and kinds(value, "observer_error") == []
    assert kinds(value, "capi_end")[0]["bytes"] > 0
    assert "PRIVATE" not in json.dumps(value["records"])


def test_malformed_bodies_and_host_errors_never_throw_from_the_observer():
    value = drive("broken")
    results = value["results"]
    assert results["consumed_equal"] is True  # The consumer still gets every byte.
    assert results["error_marker"] == 7  # The host's own fetch error passes through unchanged.
    [request] = [row for row in kinds(value, "capi_request") if row["path"] == "/v1/responses"]
    assert request["model"] == "not_reported" and request["effort"] == "not_reported"
    assert any(row["where"] == "sse_frame" for row in kinds(value, "observer_error"))
    assert [row["status"] for row in kinds(value, "capi_response")] == ["failed"]
    assert kinds(value, "capi_error")[0]["name"] == "TypeError"
    assert not any(row.get("path") == "/copilot_internal/user" for row in kinds(value, "capi_request"))


def test_native_ipc_summaries_include_cache_writes_and_strip_observer_env():
    value = drive("native")
    results = value["results"]
    assert results["same_child"] is True and results["passthrough_same"] is True
    assert results["child_env"] == {"PATH": "/usr/bin", "KEEP": "1"}
    assert results["written"].count("\n") == 2  # Bytes reach the child unchanged.
    [launch] = kinds(value, "native_started")
    assert launch["config_overrides"] == ['model="gpt-5.6-sol"', 'model_catalog_json="/held.json"']
    [start] = kinds(value, "ipc_thread_start")
    assert start["model"] == "gpt-5.6-sol" and start["context_window"] == 1000000 and start["reasoning_effort"] == "max"
    assert start["approvals_reviewer"] == "user" and start["web_search"] == "disabled"
    [turn] = kinds(value, "ipc_turn_start")
    assert turn["effort"] == "max" and turn["collaboration_effort"] == "max" and turn["approval"] == "on-request"
    assert turn["permissions"] == "vscode-workspace" and turn["approvals_reviewer"] == "user"
    [result] = kinds(value, "ipc_thread_start_result")
    assert result["thread_id"] == "t1" and result["approval"] == "on-request" and result["permission_profile"] == "vscode-workspace"
    assert result["sandbox"] == {"type": "workspaceWrite", "network": False, "writable_roots": 1,
                                 "exclude_slash_tmp": True, "exclude_tmpdir_env_var": False}
    [usage] = kinds(value, "ipc_token_usage")
    assert usage["last"]["cacheWriteInputTokens"] == 6 and usage["model_context_window"] == 1000000
    assert "PRIVATE" not in json.dumps(value["records"])


def test_agent_host_fork_gets_the_observer_and_other_forks_are_untouched():
    value = drive("fork")
    agent = value["results"]["agent"]
    assert agent["execArgv"] == ["--max-old-space-size=1", "--require", "/observer.cjs"]
    assert agent["env"]["GHCP_AHP_LIVE_DIR"] == "/live"
    assert value["results"]["other_same"] is True
    assert len(kinds(value, "agent_fork_instrumented")) == 1


def test_observer_file_is_the_one_install_points_at():
    assert preload.OBSERVER.name == "ghcp_ahp_live_preload.cjs" and preload.OBSERVER.is_file()
    text = preload.OBSERVER.read_text()
    assert "GHCP_AHP_WIRE_SEEDS" not in text and "COPILOT_GITHUB_TOKEN" not in text


def drive_args(*args):
    process = subprocess.run(["node", str(FIXTURE), *args], capture_output=True, text=True, timeout=120,
                             env={key: value for key, value in os.environ.items()
                                  if key != "NODE_OPTIONS" and not key.startswith("GHCP_AHP_")})
    assert process.returncode == 0, process.stdout + process.stderr
    return json.loads(process.stdout)


def test_crlf_and_cr_streams_cut_at_every_byte_give_one_created_and_one_completed():
    """A CRLF cut between CR and LF must still end its line (WHATWG SSE line ends: CRLF, LF, CR)."""
    cases = drive_args("crlf")["results"]["cases"]
    names = {case["name"] for case in cases}
    assert names == {"crlf", "cr", "dataonly_crlf"}
    assert sum(case["cut"] == "every_byte" for case in cases) == 3 and len(cases) > 300
    for case in cases:
        assert case["equal"] is True, case
        assert case["events"] == ["response.created", "response.completed"], case
        assert case["completed_model"] == ["gpt-5.6-sol-2026-03-05"] and case["faults"] == [], case
        assert case["private"] is False, case


def test_the_reload_before_the_first_paid_send_records_the_resumed_thread_policy():
    import ghcp_ahp_live_served as served
    value = drive_args("resume")
    rows = value["records"]
    assert [row["kind"] for row in rows if row["kind"].startswith("ipc_")] == [
        "ipc_thread_start", "ipc_thread_start_result", "ipc_thread_resume", "ipc_thread_start_result", "ipc_turn_start"]
    [resume] = kinds(value, "ipc_thread_resume")
    assert resume["approval"] == "on-request" and resume["approvals_reviewer"] == "user"
    assert resume["permissions"] == "vscode-workspace" and resume["model_provider"] == "vscode-proxy"
    assert [row["method"] for row in kinds(value, "ipc_thread_start_result")] == ["thread/start", "thread/resume"]
    assert "PRIVATE" not in json.dumps(rows)
    settings = served.ServedSettings()
    settings.observe_records(rows)
    assert settings.policy_reasons(require_observed=True) == [] and settings.report()["thread_resumes"] == [resume]
    for args in (("resume", ":danger-full-access"), ("resume", "vscode-workspace", ":danger-full-access")):
        settings = served.ServedSettings()
        settings.observe_records(drive_args(*args)["records"])
        assert settings.policy_reasons() == [served.POLICY_MISMATCH] and settings.poll() == served.POLICY_MISMATCH


def test_a_turn_without_permissions_passes_on_the_resumed_thread_unless_it_sets_a_sandbox_policy():
    import ghcp_ahp_live_served as served
    # codexAgent.ts:6633 omits permissions on turn/start; codex refuses sandboxPolicy with permissions, so
    # only a turn without permissions can carry one (turn.rs@83086188:238-245).
    for shape, recorded, expected in (("absent", "not_reported", []),
                                      ("sandbox", "[NON_SCALAR]", [served.POLICY_MISMATCH])):
        value = drive_args("resume", "vscode-workspace", "vscode-workspace", shape)
        [turn] = kinds(value, "ipc_turn_start")
        assert turn["permissions"] == "not_reported" and turn["sandbox_policy"] == recorded
        settings = served.ServedSettings()
        settings.observe_records(value["records"])
        assert settings.policy_reasons(require_observed=True) == expected
        assert settings.poll() == (expected[0] if expected else None)
    [turn] = kinds(drive_args("resume"), "ipc_turn_start")
    assert turn["permissions"] == "vscode-workspace" and turn["sandbox_policy"] == "not_reported"
