"""Ledger cache-write basis "uncached_input" and the live carry-over stop rules; synthetic usage only."""

import copy
import json
import socket
import subprocess

import pytest

import ghcp_ahp_live_budget as budget
import ghcp_ahp_offline_fixture as fixtures
import ghcp_ahp_token_ledger as ledger
from ghcp_ahp_probe import Refused

TASKS = ["0112fc9b-c3b2-4084-8993-5a4abb1f54f1", "2ea2e5b5-257f-42e6-a7dc-93763f28b19d",
         "3baa0009-5a60-4ae8-ae99-4955cb328ff3"]
RUN = {"run_id": "777", "run_attempt": "1", "github_sha": "a" * 40}
PROFILE = budget.PROFILE


@pytest.fixture(autouse=True)
def offline_only(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("budget fixture attempted a real process or network")
    monkeypatch.setattr(subprocess, "Popen", forbidden)
    monkeypatch.setattr(socket, "create_connection", forbidden)


def usage(inp, out, cache, cumulative=None):
    return fixtures.usage_action(input_tokens=inp, output_tokens=out, cache_read_tokens=cache,
                                 cumulative=cumulative)["usage"]


def book(tmp_path, task, *, basis=budget.CACHE_WRITE_BASIS, five="6000"):
    directory = tmp_path / ("ledger-" + task)
    directory.mkdir()
    return ledger.TokenLedger(directory / "token-ledger.json", {"task_credits": "3000", "five_task_credits": five,
                              "usage_timeout_seconds": 600}, [task], profile=PROFILE, synthetic=False,
                              cache_write_basis=basis)


def task_receipt(tmp_path, task, calls, *, complete=True, stop="completed"):
    """calls: list of (input, output, cache_read) for one turn."""
    value = book(tmp_path, task)
    turn = "turn-" + task[:8]
    value.admit(task, turn, 0.0)
    total = [0, 0, 0]
    for index, (inp, out, cache) in enumerate(calls, start=1):
        total = [total[0] + inp, total[1] + out, total[2] + cache]
        value.observe(task, turn, index, usage(inp, out, cache, cumulative=tuple(total)), float(index))
    if complete:
        value.complete_turn(task, turn)
    value.end_task(task, stop)
    return value.task_receipt(task)


def write(directory, task, receipt, *, status="completed", outcome="task_recorded", run=RUN):
    value = budget.build_receipt(receipt, task_id=task, mode="paid", status=status,
                                 reason_codes=[receipt["stopped_reason"]] if receipt else [], outcome=outcome, run=run)
    return budget.write_receipt(directory, value)


# --- the ledger basis -------------------------------------------------------
def test_uncached_basis_reserves_the_write_surcharge_on_input_minus_cache_reads():
    body = usage(100_000, 1_000, 80_000)
    default = ledger.price_usage(body)
    opted = ledger.price_usage(body, cache_write_basis="uncached_input")
    assert default["cache_write_reserve_microcredits"] == 100_000 * 500
    assert opted["cache_write_reserve_microcredits"] == 20_000 * 500
    assert opted["cache_write_basis"] == "uncached_input_possible_write_surcharge"
    assert default["cache_write_basis"] == "all_input_possible_write_surcharge"
    assert opted["reported_component_microcredits"] == default["reported_component_microcredits"]
    with pytest.raises(Refused, match="token_ledger_basis_refused"):
        ledger.price_usage(body, cache_write_basis="none")


def test_a_reported_write_count_is_priced_the_same_under_either_basis():
    body = {**usage(100_000, 1_000, 80_000), "cacheWriteTokens": 5_000}
    assert ledger.price_usage(body) == ledger.price_usage(body, cache_write_basis="uncached_input")


def test_a_02aa1805_class_task_fits_the_task_cap_only_with_the_uncached_basis():
    # 60 cached-heavy long requests: ~200K input each, 90% cache reads.
    calls = [(200_000, 4_000, 180_000)] * 60
    def total(basis):
        previous, spent = None, 0
        cumulative = [0, 0, 0]
        for inp, out, cache in calls:
            cumulative = [cumulative[0] + inp, cumulative[1] + out, cumulative[2] + cache]
            previous = ledger.price_usage(usage(inp, out, cache, cumulative=tuple(cumulative)), previous,
                                          cache_write_basis=basis)
            spent += previous["estimated_microcredits"]
        return spent
    assert total("all_input") > 3000 * ledger.MICRO > total("uncached_input")


def test_opted_in_receipts_declare_the_basis_and_verify_by_it(tmp_path):
    receipt = task_receipt(tmp_path, TASKS[0], [(50_000, 500, 40_000), (60_000, 700, 50_000)])
    assert receipt["cache_write_basis"] == "uncached_input"
    assert {row["pricing"]["cache_write_basis"] for row in receipt["usage_events"]} == {
        "uncached_input_possible_write_surcharge"}
    assert ledger.verify_task_receipt(receipt) == receipt
    undeclared = copy.deepcopy(receipt)
    del undeclared["cache_write_basis"]
    with pytest.raises(Refused, match="token_ledger_receipt_refused"):
        ledger.verify_task_receipt(undeclared)
    relabelled = copy.deepcopy(receipt)
    relabelled["usage_events"][0]["pricing"]["cache_write_reserve_microcredits"] = 1
    with pytest.raises(Refused, match="token_ledger_receipt_refused"):
        ledger.verify_task_receipt(relabelled)
    explicit_default = copy.deepcopy(receipt)
    explicit_default["cache_write_basis"] = "all_input"
    with pytest.raises(Refused, match="token_ledger_receipt_refused"):
        ledger.verify_task_receipt(explicit_default)


def test_the_default_ledger_receipt_and_snapshot_shapes_are_unchanged(tmp_path):
    value = book(tmp_path, TASKS[0], basis="all_input")
    assert "cache_write_basis" not in value.task_receipt(TASKS[0]) and "cache_write_basis" not in value.snapshot()
    (tmp_path / "other").mkdir()
    with pytest.raises(Refused, match="token_ledger_binding_refused"):
        book(tmp_path / "other", TASKS[0], basis="cheapest")


# --- carry-over ---------------------------------------------------------------
def test_the_first_task_needs_no_receipt_and_gets_the_full_dispatch(tmp_path):
    carry = budget.carry_over(tmp_path / "absent", [], RUN)
    assert carry["allowed"] is True and carry["spent_microcredits"] == 0
    assert budget.ledger_budget(carry) == {"task_credits": "3000", "five_task_credits": "6000",
                                           "usage_timeout_seconds": 1200}


def test_the_usage_gap_is_the_ledgers_largest_so_one_long_response_is_not_missing_usage(tmp_path):
    # Usage arrives only after a response completes; a 15-minute max-effort response is healthy.
    assert budget.USAGE_TIMEOUT_SECONDS == 1200
    ledger.Budget.parse(budget.ledger_budget(budget.carry_over(tmp_path, [], RUN)))
    with pytest.raises(Refused):
        ledger.Budget.parse({"task_credits": "3000", "five_task_credits": "6000", "usage_timeout_seconds": 1201})
    value = ledger.TokenLedger(tmp_path / "token-ledger.json", budget.ledger_budget(budget.carry_over(tmp_path, [], RUN)),
                               [TASKS[0]], profile=PROFILE, synthetic=False, cache_write_basis=budget.CACHE_WRITE_BASIS)
    value.admit(TASKS[0], "turn-1", 0.0)
    assert value.check(TASKS[0], 900.0) is None
    assert value.check(TASKS[0], 1200.0) == "token_ledger_usage_missing"


def test_spent_is_known_totals_plus_allowance_for_unfinished_turns(tmp_path):
    receipts = tmp_path / "receipts"
    done = task_receipt(tmp_path, TASKS[0], [(50_000, 500, 40_000)])
    write(receipts, TASKS[0], done)
    stopped = task_receipt(tmp_path, TASKS[1], [(40_000, 400, 30_000)], complete=False, stop="time_limit_reached")
    write(receipts, TASKS[1], stopped, status="stopped")
    carry = budget.carry_over(receipts, TASKS[:2], RUN)
    rows = {row["task_id"]: row for row in carry["earlier_tasks"]}
    assert rows[TASKS[0]]["completed"] is True and rows[TASKS[0]]["allowance_microcredits"] == 0
    assert rows[TASKS[1]]["completed"] is False and rows[TASKS[1]]["allowance_microcredits"] == 500 * ledger.MICRO
    expected = done["known_estimated_microcredits"] + stopped["known_estimated_microcredits"] + 500 * ledger.MICRO
    assert carry["spent_microcredits"] == expected
    assert budget.ledger_budget(carry)["five_task_credits"] == ledger.credits(6000 * ledger.MICRO - expected)


def test_a_long_tier_row_raises_the_unfinished_allowance_to_2200(tmp_path):
    receipts = tmp_path / "receipts"
    stopped = task_receipt(tmp_path, TASKS[0], [(300_000, 500, 250_000)], complete=False, stop="tool_limit_reached")
    assert stopped["usage_events"][0]["pricing"]["tier"] == "long_context"
    write(receipts, TASKS[0], stopped, status="stopped")
    carry = budget.carry_over(receipts, TASKS[:1], RUN)
    assert carry["earlier_tasks"][0]["allowance_microcredits"] == 2200 * ledger.MICRO


def test_a_rehearsed_task_without_a_turn_costs_nothing(tmp_path):
    receipts = tmp_path / "receipts"
    value = book(tmp_path, TASKS[0])
    value.end_task(TASKS[0], "rehearsal_no_turn")
    write(receipts, TASKS[0], value.task_receipt(TASKS[0]), status="rehearsed")
    carry = budget.carry_over(receipts, TASKS[:1], RUN)
    assert carry["spent_microcredits"] == 0 and carry["allowed"] is True


@pytest.mark.parametrize("with_ledger", [True, False])
def test_an_earlier_systemic_stop_refuses_the_next_task_without_fail_fast(tmp_path, with_ledger):
    receipts = tmp_path / "receipts"
    if with_ledger:
        value = book(tmp_path, TASKS[0])
        value.end_task(TASKS[0], "live_observer_not_ready")
        write(receipts, TASKS[0], value.task_receipt(TASKS[0]), status="stopped", outcome="systemic_stop")
    else:
        write(receipts, TASKS[0], None, status="refused", outcome="systemic_stop")
    with pytest.raises(Refused, match="^live_budget_earlier_systemic_stop$"):
        budget.carry_over(receipts, TASKS[:1], RUN)


def test_unknown_spend_is_never_an_allowance_even_when_the_outcome_says_recorded(tmp_path):
    # chat/turnStarted, then a refused sub-agent spawn before any chat/usage: the client's
    # reason is task-specific but end_task records token_ledger_usage_missing.
    receipts = tmp_path / "receipts"
    value = book(tmp_path, TASKS[0])
    value.admit(TASKS[0], "turn-1", 0.0)
    value.end_task(TASKS[0], "autonomous_work_refused")
    receipt = value.task_receipt(TASKS[0])
    assert receipt["issues"] == ["token_ledger_usage_missing"] and receipt["known_estimated_microcredits"] is None
    write(receipts, TASKS[0], receipt, status="stopped", outcome="task_recorded")
    with pytest.raises(Refused, match="^live_budget_unknown_spend$"):
        budget.carry_over(receipts, TASKS[:1], RUN)


def test_refuse_to_start_with_less_than_300_credits_left(tmp_path):
    receipts = tmp_path / "receipts"
    # Two long, uncached, unfinished tasks: 2 x 2,200 allowance + their known estimate.
    for task in TASKS[:2]:
        stopped = task_receipt(tmp_path, task, [(900_000, 60_000, 0)], complete=False, stop="time_limit_reached")
        write(receipts, task, stopped, status="stopped")
    carry = budget.carry_over(receipts, TASKS[:2], RUN)
    assert carry["remaining_microcredits"] < 300 * ledger.MICRO
    assert carry["allowed"] is False and carry["reason"] == "live_budget_exhausted"
    with pytest.raises(Refused, match="live_budget_exhausted"):
        budget.ledger_budget(carry)


@pytest.mark.parametrize("damage", ["missing", "extra", "foreign_run", "tampered", "turn_flag", "synthetic"])
def test_unknown_or_unverifiable_earlier_spend_refuses_to_start(tmp_path, damage):
    receipts = tmp_path / "receipts"
    done = task_receipt(tmp_path, TASKS[0], [(50_000, 500, 40_000)])
    path = write(receipts, TASKS[0], done, run={**RUN, "run_id": "778"} if damage == "foreign_run" else RUN)
    earlier = TASKS[:1]
    value = json.loads(path.read_text())
    if damage == "missing":
        earlier = TASKS[:2]
    elif damage == "extra":
        write(receipts, TASKS[2], task_receipt(tmp_path, TASKS[2], [(1, 1, 0)]))
    elif damage == "tampered":
        value["token_ledger"]["known_estimated_microcredits"] = 1
        value["token_ledger"]["known_estimated_credits"] = "0.000001"
    elif damage == "turn_flag":
        value["turn_sent"] = False
    elif damage == "synthetic":
        value["token_ledger"]["synthetic"] = True
    if damage in {"tampered", "turn_flag", "synthetic"}:
        path.write_text(json.dumps(value))
    with pytest.raises(Refused, match="live_budget_receipt"):
        budget.carry_over(receipts, earlier, RUN)


def test_the_dispatch_remainder_becomes_the_ledger_all_tasks_cap(tmp_path):
    receipts = tmp_path / "receipts"
    done = task_receipt(tmp_path, TASKS[0], [(50_000, 500, 40_000)])
    write(receipts, TASKS[0], done)
    carry = budget.carry_over(receipts, TASKS[:1], RUN)
    limits = budget.ledger_budget(carry)
    value = book(tmp_path, TASKS[1], five=limits["five_task_credits"])
    assert value.budget.task_microcredits == 3000 * ledger.MICRO
    assert value.budget.five_task_microcredits == 6000 * ledger.MICRO - done["known_estimated_microcredits"]
