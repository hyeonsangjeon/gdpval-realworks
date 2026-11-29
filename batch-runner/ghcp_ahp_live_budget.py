"""Per-dispatch carry-over for the live fixed-five run (soft caps on the ledger estimate).

Each task runs in its own job with its own TokenLedger, so the dispatch cap
needs the earlier tasks of THIS run. The workflow downloads their receipt
artifacts before a task starts; this module verifies each one and adds them up.

Rules (owner decision D3; 1 credit = $0.01):
- Per task: 3,000 credits. Per dispatch: 6,000 credits.
- Spent = the verified known estimate of every earlier task, plus an
  allowance for each earlier task that sent a turn but did not complete:
  500 credits, or 2,200 if any of its priced rows is long-tier. A stopped
  task can still have unseen provider work after the stop.
- A missing, duplicated, foreign or unverifiable receipt is unknown spend:
  refuse to start (``live_budget_receipt_*``).
- An earlier receipt whose outcome is not ``task_recorded`` is a systemic
  stop: no later task may start (``live_budget_earlier_systemic_stop``). This
  does not depend on fail-fast having cancelled the job.
- An earlier task that sent a turn with no known estimate, or whose ledger
  has any issue other than the task cap, is unknown spend
  (``live_budget_unknown_spend``), never a 500-credit allowance.
- Refuse to start with less than 300 credits left (``live_budget_exhausted``).
- The ledger for the new task gets task_credits 3,000 and, as its
  "five_task" (all-tasks) cap, what is left of the dispatch. Reaching that is
  a ``token_ledger_five_task_limit`` stop, which the controller treats as
  systemic, so the rest of the dispatch is cancelled.

The cumulative $100 cap across dispatches is checked by a person before each
dispatch; nothing here reads billing.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import re
import stat

from ghcp_ahp_probe import Refused, strict_json
import ghcp_ahp_token_ledger as ledger

RECEIPT_SCHEMA = "ghcp-ahp-live-receipt-v1"
TASK_CREDITS = 3000
DISPATCH_CREDITS = 6000
ALLOWANCE_CREDITS = 500
LONG_TIER_ALLOWANCE_CREDITS = 2200
MIN_START_CREDITS = 300
# The ledger's largest allowed gap (Budget.parse accepts 1..1200). Usage comes
# only after a response completes, so one long max-effort response must not
# look like missing usage; the 1,800 s task limit stays the hard stop.
USAGE_TIMEOUT_SECONDS = 1200
LEDGER_TASK_CAP = "token_ledger_task_limit"
CACHE_WRITE_BASIS = "uncached_input"
PROFILE = "default_policy_unpatched"
MAX_RECEIPT_BYTES = 16 * 1024 * 1024
MICRO = ledger.MICRO


def _require(value, reason):
    if not value:
        raise Refused(reason)


def receipt_name(task_id):
    return f"receipt-{task_id}.json"


def build_receipt(task_receipt, *, task_id, mode, status, reason_codes, outcome, run):
    """The small per-task artifact the next task's carry-over reads."""
    return {"schema": RECEIPT_SCHEMA, "task_id": task_id, "mode": mode, "status": status,
            "reason_codes": list(reason_codes), "outcome": outcome, "run": dict(run),
            "turn_sent": bool(task_receipt and task_receipt.get("admitted_turns")),
            "token_ledger": task_receipt}


def _read(path):
    _require(not any(part.is_symlink() for part in (path, *path.parents)), "live_budget_receipt_path_refused")
    try:
        descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except FileNotFoundError:
        raise Refused("live_budget_receipt_missing") from None
    with os.fdopen(descriptor, "rb") as stream:
        info = os.fstat(stream.fileno())
        _require(stat.S_ISREG(info.st_mode) and info.st_size <= MAX_RECEIPT_BYTES, "live_budget_receipt_refused")
        raw = stream.read(MAX_RECEIPT_BYTES + 1)
    try:
        return strict_json(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError, Refused):
        raise Refused("live_budget_receipt_refused") from None


def allowance_microcredits(task_receipt):
    """Allowance for a task that sent a turn and did not complete."""
    rows = task_receipt.get("usage_events") or []
    long_tier = any(row.get("pricing", {}).get("tier") == "long_context" for row in rows)
    return (LONG_TIER_ALLOWANCE_CREDITS if long_tier else ALLOWANCE_CREDITS) * MICRO


def verify_receipt(value, task_id, run):
    """Reprice and bind one earlier receipt to this run and task; refuse otherwise."""
    _require(type(value) is dict and value.get("schema") == RECEIPT_SCHEMA and value.get("task_id") == task_id
             and value.get("run") == run and value.get("mode") in {"paid", "rehearsal"}, "live_budget_receipt_refused")
    _require(value.get("outcome") == "task_recorded", "live_budget_earlier_systemic_stop")
    receipt = value.get("token_ledger")
    if receipt is None:
        # Refused before the ledger existed: no turn can have been sent.
        _require(value.get("turn_sent") is False, "live_budget_receipt_refused")
        return {"task_id": task_id, "known_microcredits": 0, "allowance_microcredits": 0,
                "completed": False, "turn_sent": False, "long_tier": False}
    try:
        ledger.verify_task_receipt(receipt)
    except Refused:
        raise Refused("live_budget_receipt_unverified") from None
    _require(receipt.get("task_id") == task_id and receipt.get("synthetic") is False
             and receipt.get("output_profile") == PROFILE, "live_budget_receipt_refused")
    sent = bool(receipt.get("admitted_turns"))
    _require(value.get("turn_sent") is sent, "live_budget_receipt_refused")
    known = receipt.get("known_estimated_microcredits")
    _require(known is None or (type(known) is int and known >= 0), "live_budget_receipt_refused")
    issues = receipt.get("issues") or []
    _require(not (sent and known is None) and all(issue == LEDGER_TASK_CAP for issue in issues),
             "live_budget_unknown_spend")
    completed = (receipt.get("stopped_reason") == "completed" and receipt.get("closed") is True
                 and not receipt.get("issues") and known is not None)
    allowance = allowance_microcredits(receipt) if sent and not completed else 0
    long_tier = any(row.get("pricing", {}).get("tier") == "long_context" for row in receipt.get("usage_events", []))
    return {"task_id": task_id, "known_microcredits": known or 0, "allowance_microcredits": allowance,
            "completed": completed, "turn_sent": sent, "long_tier": long_tier}


def carry_over(directory, earlier_task_ids, run):
    """Verified spend of this run's earlier tasks and what the next task may use."""
    _require(type(earlier_task_ids) in {list, tuple} and len(set(earlier_task_ids)) == len(earlier_task_ids)
             and all(type(task) is str and re.fullmatch(r"[A-Za-z0-9_-]{1,160}", task) for task in earlier_task_ids),
             "live_budget_binding_refused")
    _require(type(run) is dict and set(run) == {"run_id", "run_attempt", "github_sha"}
             and all(type(item) is str and item for item in run.values()), "live_budget_binding_refused")
    rows = []
    if earlier_task_ids:
        directory = Path(directory)
        _require(directory.is_absolute() and directory.is_dir(), "live_budget_receipt_missing")
        names = sorted(name for name in os.listdir(directory) if name.endswith(".json"))
        expected = sorted(receipt_name(task) for task in earlier_task_ids)
        # Exactly the earlier tasks' receipts: no extra, foreign or later receipt.
        _require(names == expected, "live_budget_receipt_set_refused")
        for task in earlier_task_ids:
            rows.append(verify_receipt(_read(directory / receipt_name(task)), task, run))
    spent = sum(row["known_microcredits"] + row["allowance_microcredits"] for row in rows)
    remaining = DISPATCH_CREDITS * MICRO - spent
    allowed = remaining >= MIN_START_CREDITS * MICRO
    return {"schema": "ghcp-ahp-live-budget-v1", "unit": "AI credits (1 credit = USD 0.01), ledger estimate",
            "task_credits": TASK_CREDITS, "dispatch_credits": DISPATCH_CREDITS,
            "allowance_credits": ALLOWANCE_CREDITS, "long_tier_allowance_credits": LONG_TIER_ALLOWANCE_CREDITS,
            "min_start_credits": MIN_START_CREDITS, "earlier_tasks": rows,
            "spent_microcredits": spent, "spent_credits": ledger.credits(spent),
            "remaining_microcredits": max(remaining, 0), "remaining_credits": ledger.credits(max(remaining, 0)),
            "allowed": allowed, "reason": None if allowed else "live_budget_exhausted",
            "cumulative_cap": "checked_by_a_person_before_dispatch"}


def ledger_budget(carry):
    """Budget for this task's TokenLedger: the task cap and the dispatch remainder."""
    _require(type(carry) is dict and carry.get("allowed") is True
             and type(carry.get("remaining_microcredits")) is int, carry.get("reason") or "live_budget_exhausted")
    return {"task_credits": str(TASK_CREDITS), "five_task_credits": ledger.credits(carry["remaining_microcredits"]),
            "usage_timeout_seconds": USAGE_TIMEOUT_SECONDS}


def write_receipt(directory, value):
    directory = Path(directory)
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = directory / receipt_name(value["task_id"])
    raw = (json.dumps(value, sort_keys=True, ensure_ascii=True, allow_nan=False) + "\n").encode()
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as stream:
        stream.write(raw)
        stream.flush()
        os.fsync(stream.fileno())
    return path
