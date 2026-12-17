"""The record-only served-model signal: model/rerouted notifications counted per attempt.

Codex 0.147.0 sends one ``model/rerouted`` notification per turn when the
response's openai-model header names another slug than the one requested,
for example the dated form gpt-6-astra-2026-09-03 of gpt-6-astra. The
request-size observer counts them (fromModel, toModel, reason) and the
attempt row carries ``model_reroutes`` only when it saw one. Nothing stops
on it and nothing books from it: the sizes, the tier, the basis and the
booked USD are what they were without it.

Model-free and offline.
"""

from __future__ import annotations

import socket
from types import SimpleNamespace

import pytest

import sol_batch_controls as controls

from .test_sol_batch_controls import _record, fixed_auth, ledgers, unit_runner  # noqa: F401 - fixtures
from .test_sol_batch_tenant_basis import (
    TASKS, _FakeHandle, _observe, _runner, _streamed_turn, _tenant_session, _updates,
)

AS_RECORD_KEYS = {"updates", "repeats", "peak", "observed_sum", "unobserved_input_tokens", "shrank",
                  "unreadable", "sub_agent_items", "sub_agent_threads"}


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in reroute tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


class _Enum:
    """An SDK enum stand-in: the string sits in ``value``."""

    def __init__(self, value: str) -> None:
        self.value = value


class _RootModel:
    """A pydantic RootModel stand-in: the value sits in ``root``."""

    def __init__(self, root) -> None:
        self.root = root


def _sdk(from_model, to_model, reason="highRiskCyberActivity"):
    """A notification as the SDK delivers it: snake_case attributes, the reason an enum in a root model."""
    payload = SimpleNamespace(from_model=from_model, to_model=to_model, reason=_RootModel(_Enum(reason)),
                              thread_id="t", turn_id="u")
    return SimpleNamespace(method="model/rerouted", payload=payload)


def _camel(from_model, to_model, reason="highRiskCyberActivity"):
    """The same notification as a camelCase mapping (the wire form)."""
    return SimpleNamespace(method="model/rerouted",
                           payload={"fromModel": from_model, "toModel": to_model, "reason": reason})


class _Raising:
    @property
    def from_model(self):
        raise RuntimeError("a payload that cannot be read")


def _sizes(events) -> controls._RequestSizes:
    sizes = controls._RequestSizes()
    turn = controls._SizedTurn(_FakeHandle(list(events)), sizes)
    list(turn.stream())
    return sizes


def test_reroutes_are_counted_by_pair_from_sdk_objects_and_mappings():
    sizes = _sizes([_sdk("gpt-6-astra", "gpt-6-astra-2026-09-03"), *_updates([50_000, 120_000]),
                    _camel("gpt-6-astra", "gpt-6-astra-2026-09-03"),
                    _camel("gpt-6-astra", "gpt-5.2", "other")])
    record = sizes.reroute_record("gpt-6-astra")
    assert record == {
        "count": 3, "unreadable": 0, "other_pairs": 0,
        "pairs": [
            {"from_model": "gpt-6-astra", "to_model": "gpt-5.2", "reason": "other", "count": 1,
             "dated_form_of_requested": False},
            {"from_model": "gpt-6-astra", "to_model": "gpt-6-astra-2026-09-03", "reason": "highRiskCyberActivity",
             "count": 2, "dated_form_of_requested": True},
        ]}
    # The sizes are what the two updates alone give.
    assert sizes.as_record() == _observe([50_000, 120_000])[0].as_record()
    assert set(sizes.as_record()) == AS_RECORD_KEYS


@pytest.mark.parametrize("requested, target, dated", [
    ("gpt-6-astra", "gpt-6-astra-2026-09-03", True),
    ("gpt-5.6-sol", "gpt-5.6-sol-2026-07-09", True),
    ("gpt-6-astra", "gpt-5.2", False),
    ("gpt-5.6-sol", "gpt-5.2", False),
    ("gpt-6-astra", "gpt-6-astra-2026-09-03x", False),
    ("gpt-6-astra", "gpt-6-astra-20260903", False),
])
def test_the_dated_flag_marks_only_the_dated_form_of_the_requested_slug(requested, target, dated):
    record = _sizes([_sdk(requested, target)]).reroute_record(requested)
    assert record["pairs"][0]["dated_form_of_requested"] is dated
    # Another requested slug never matches.
    assert _sizes([_sdk(requested, target)]).reroute_record("gpt-5.4")["pairs"][0][
        "dated_form_of_requested"] is False


@pytest.mark.parametrize("event", [
    SimpleNamespace(method="model/rerouted", payload=None),
    SimpleNamespace(method="model/rerouted", payload={"fromModel": "gpt-6-astra"}),
    SimpleNamespace(method="model/rerouted", payload={"fromModel": 7, "toModel": "x"}),
    SimpleNamespace(method="model/rerouted", payload=_Raising()),
    SimpleNamespace(method="model/rerouted"),
], ids=["none", "no-to", "not-text", "raising", "no-payload"])
def test_an_unreadable_reroute_is_counted_apart_and_never_marks_the_sizes(event):
    sizes = _sizes([event, *_updates([50_000, 120_000, 180_000])])
    assert sizes.unreadable is False and sizes.shrank is False
    assert controls.tier_request_input_tokens(sizes, 400_000) == 180_000
    assert sizes.reroute_record("gpt-6-astra") == {"count": 0, "unreadable": 1, "pairs": [], "other_pairs": 0}


def test_long_fields_are_cut_and_pairs_past_eight_are_counted_not_listed():
    sizes = _sizes([_camel("gpt-6-astra", f"model-{index:02d}-" + "x" * 200) for index in range(10)])
    record = sizes.reroute_record("gpt-6-astra")
    assert record["count"] == 10 and record["other_pairs"] == 2 and len(record["pairs"]) == 8
    assert all(len(pair["to_model"]) == 80 for pair in record["pairs"])


def test_no_reroute_means_no_record():
    sizes = _sizes(_updates([50_000, 120_000]))
    assert sizes.reroute_record("gpt-5.6-sol") is None
    assert set(sizes.as_record()) == AS_RECORD_KEYS


def test_an_attempt_without_reroutes_has_no_key(tmp_path, monkeypatch, unit_runner, ledgers):
    _streamed_turn(monkeypatch, [50_000, 120_000, 180_000])
    ledger = ledgers()
    record_path = tmp_path / "r.json"
    _runner(_tenant_session(ledger, record_path), ledger).run("prompt", model="gpt-5.6-sol", task_id=TASKS[0])
    assert "model_reroutes" not in _record(record_path)["attempts"][-1]


@pytest.mark.parametrize("sizes", [[50_000, 120_000, 180_000], [50_000, 120_000, 190_000], [50_000, 20_000]],
                         ids=["short", "fallback", "shrank"])
def test_reroutes_change_no_booking(tmp_path, monkeypatch, unit_runner, ledgers, sizes):
    rows = {}
    for name, extra in (("plain", []), ("rerouted", [_sdk("gpt-5.6-sol", "gpt-5.6-sol-2026-07-09"),
                                                     _camel("gpt-5.6-sol", "gpt-5.6-sol-2026-07-09"),
                                                     SimpleNamespace(method="model/rerouted", payload=None)])):
        _streamed_turn(monkeypatch, sizes, extra=extra)
        ledger = ledgers(name)
        record_path = tmp_path / f"{name}.json"
        result = _runner(_tenant_session(ledger, record_path), ledger).run(
            "prompt", model="gpt-5.6-sol", task_id=TASKS[0])
        rows[name] = (_record(record_path)["attempts"][-1], result["budget_metrics"])
    plain, rerouted = rows["plain"][0], rows["rerouted"][0]
    assert rows["plain"][1] == rows["rerouted"][1]
    seen = rerouted.pop("model_reroutes")
    assert seen == {"count": 2, "unreadable": 1, "other_pairs": 0, "pairs": [
        {"from_model": "gpt-5.6-sol", "to_model": "gpt-5.6-sol-2026-07-09", "reason": "highRiskCyberActivity",
         "count": 2, "dated_form_of_requested": True}]}
    assert "booking_error" not in rerouted
    for key in ("booked_usd", "basis", "tier", "tier_request_input_tokens", "request_sizes", "sub_agent_usd",
                "in_flight_usd", "input_tokens", "cached_input_tokens", "output_tokens", "success"):
        assert rerouted[key] == plain[key], key
    assert set(rerouted) == set(plain)
