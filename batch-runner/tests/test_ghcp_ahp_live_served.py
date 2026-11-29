"""Served-settings decisions on synthetic observer rows and chat/usage reports."""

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
    assert value.final_reasons() == [] and reader.skipped_lines == 1
