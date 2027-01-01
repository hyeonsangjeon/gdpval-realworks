#!/usr/bin/env python3
"""Read the stop signs of docs/astra62-preregistration.md, section 7, over a run so far.

Run it after each part of the solve, and once more before the judging:

    python -I -B scripts/stop_signs.py exp061_a62_rest88 \\
        --log <GitHub run id> <job log> [--log ... the next part's] \\
        --part-record <sol_batch_controls_condition_a.json> [--part-record ... the next part's] \\
        --saved <progress.json> [--saved <self_report.json>] [--lost-tasks <file>] [--json <file>]

It prints one line per sign: what was read, where the line is, and "met",
"not met" or "cannot be read". A sign that cannot be read is not clear: the
reason says what is missing. The script calls no model and no network and
changes no file but the ``--json`` one. It exits with 0 when every sign that is
due was read, none is met and Codex reported the context window we asked for,
and with 3 otherwise.

What each input holds:

* ``--log``: one part's job log (``gh run view <id> --log``). Outcomes and
  dollars. Only the log says why a request failed.
* ``--part-record``: the record a part leaves in its artifact. Outcomes, dollars
  and tokens, and the only place that names another model.
* ``--saved``: the work a part saved (``progress.json`` on Hugging Face, or
  ``step2_inference_progress.json`` in the artifact), or the published
  ``self_report.json``. Minutes, tokens and files. The published file has no
  tokens for the tasks of earlier parts, so after the last part give both.
  A committed ``stage_readouts/<run>.readout.json`` is read too.

Give each of them for every part so far, the first part first. At least the
logs or the records are needed. With no input at all, the run's committed
records are read.

**The lines belong to a run.** exp060_a62_head45 has the ones of section 7.
exp061_a62_rest88 and exp062_a62_rest87, the other 175 tasks, have those of
docs/astra62-preregistration-amendment-2.md:

* Cost is read from the 44th task started on. Before that it is "not read yet",
  which holds nothing up. The line is the solve budget, less what is kept back
  for one attempt, per task of the run (sol_batch_controls.RUNS). An attempt
  that reported no tokens is booked at the most it can have cost. Such a booking
  counts once: it is taken off the budget and is not in the pace.
* Tokens are compared with what gpt-6-astra used on the same tasks, over the
  tasks so far that both models finished with whole counts. The time of an
  attempt is compared with gpt-6-astra's on the tasks so far. Its figures are
  in the committed record of its 220 tasks. A task that Azure cut off in its
  first run stands there with its retry run.
* Our 30-minute limit and all of the model's losses: more than 15% of the
  attempts, and at least 3. Azure's losses: 13 in a run in the place of 8.
  Attempts without tokens: more than 3 in a run.

exp064_a62_retry, the one retry round, has a handful of tasks and these lines
too, with three changes (docs/astra62-preregistration-amendment-3.md):

* Cost, tokens and time are shown and are no signs.
* A sign for all tasks that are lost again, whoever's loss it is: at least 2,
  and at least half of the tasks started. The two shares stay beside it.
* A sign for an answer with little work in it, because no average shows one: any
  answer made with fewer than 5,000 output tokens.

Any other run is read with exp060's lines, and the output says so.

**Ranges.** Some figures are known only between two bounds: an attempt that
reported no tokens, an earlier attempt of a task whose minutes nobody kept, a
time-out nobody has named. A sign is "met" when it is met at the lower bound and
"not met" when it is not met at the upper one. In between it cannot be read.

**Lost tasks** are Azure's, ours or the model's by section 5, as in
scripts/compare_runs.py. A time-out that docs/astra-lost-tasks.json does not name
counts as the model's. The script prints the entry that would name it, without
the address in the log line, and only one that the reader of that list takes.
Check it before you add it: the list is public. While a run goes on, add it to a
copy of the list and give that with ``--lost-tasks``: it is read in place of the
committed list, by the same rules. In the other 175 tasks a sign can be met only
because lost tasks have no name yet. Then the output asks for their names first.
A failure for which the run recorded no category looks like an answer without
files until the log is given, so the sign for it cannot be read before that.

**What it refuses.** A log or a record of another run, a part missing from the
front or the middle, a log that ends before its part closed, a log or a record
whose attempts are not the ones it counted and booked when it closed, and inputs
that do not show the same attempts.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import re
import shutil
import sys
import tempfile
from dataclasses import dataclass
from decimal import Decimal
from fractions import Fraction
from pathlib import Path
from typing import Any, Iterable

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_compare():
    spec = importlib.util.spec_from_file_location("_stop_signs_compare_runs", REPO_ROOT / "scripts/compare_runs.py")
    module = importlib.util.module_from_spec(spec)
    # Its dataclasses resolve their (postponed) annotations through sys.modules.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


RUNS = _load_compare()
P2, P2B, SSR = RUNS.P2, RUNS.P2B, RUNS.SSR
refuse = RUNS.refuse

MET, NOT_MET, UNREADABLE = "met", "not met", "cannot be read"
#: A sign that is not due. It holds nothing up, and the output does not call it read.
NOT_YET = "not read yet"
#: A figure that is shown and is no sign for this run.
NO_LINE = "no line"
#: Section 7's lines, and the run whose tasks and ceiling they were set for.
SET_FOR = "exp060_a62_head45"
COST_ABOVE = Fraction("5.71")
TOKENS_OUTSIDE = {"new_input": (54_035, 121_579), "cached_input": (762_210, 1_714_973), "output": (26_901, 60_527)}
MINUTES_ABOVE = 17
SHARE_ABOVE = Fraction(1, 10)
AZURE_IN_TEN_MINUTES, AZURE_IN_ALL = P2.AZURE_CLUSTER_COUNT, 8
FILTERED, FILTER_WINDOW = 3, 25
LINES = {
    "Cost": f"more than {float(COST_ABOVE)} booked dollars per task started",
    "Tokens per task": "outside " + ", ".join(f"{name.replace('_', ' ')} {low:,} to {high:,}"
                                              for name, (low, high) in TOKENS_OUTSIDE.items()),
    "Time": f"more than {MINUTES_ABOVE} minutes per attempt on average",
    "Our 30-minute limit": "more than 10% of the attempts",
    "All of the model's losses": "more than 10% of the attempts",
    "A failure for which the job log names no cause": "any case",
    "Azure's losses": f"{AZURE_IN_TEN_MINUTES} within 10 minutes of each other, or {AZURE_IN_ALL} in all",
    "Content filter": f"{FILTERED} in any {FILTER_WINDOW} tasks in a row",
    "Another model answered": "any case",
    "A sub-agent started": "any case",
    "An attempt reported no tokens": "any case",
    "Our cost check refused a task": "any case",
}


#: The lines of the other 175 tasks, and gpt-6-astra's run on each run's tasks.
REST_RULES = "docs/astra62-preregistration-amendment-2.md"
SAME_TASKS = {"exp061_a62_rest88": "exp052_astra_rest88", "exp062_a62_rest87": "exp053_astra_rest87"}
SHARE_ABOVE_IN_A_REST_RUN, LEAST_LOST = Fraction(15, 100), 3
WITHOUT_TOKENS = 3                                       # attempts without tokens that do not meet the sign
AZURE_IN_A_REST_RUN = 13
COST_FROM = 44                                           # tasks started: half of a run
#: What gpt-6.2-astra is expected to use, as a multiple of gpt-6-astra's average on the same tasks.
EXPECTED = {"new_input": Fraction("0.7"), "cached_input": Fraction(1), "output": Fraction(1)}
TIMES_OFF = Fraction("1.5")
#: The version that answered on 23 December. A report that names another one is a report of another model.
VERSION = "gpt-6.2-astra-2026-11-17"
LEAST_TASKS = 5
#: The one retry round of the 220. It has the lines of the other 175 tasks but for the averages, and two of its own.
RETRY, RETRY_RULES = "exp064_a62_retry", "docs/astra62-preregistration-amendment-3.md"
LEAST_LOST_AGAIN, SHARE_LOST_AGAIN = 2, Fraction(1, 2)
LEAST_OUTPUT = 5_000                                     # output tokens of one answer
#: gpt-6-astra's 220: the parts' own records, its one retry run, and the time of the attempt that counts for each task.
ASTRA_RECORD, ASTRA_RETRY, ASTRA_TASKS = "astra220_readout_20261224", "exp056_astra_retry", "with_retry.json"
LOG, RECORD, SAVED = "the job log (--log)", "the parts' own records (--part-record)", "the saved work (--saved)"

# -- a part's job log ------------------------------------------------------------------------

_STAMP = re.compile(r"\ufeff?(\d{4}-\d\d-\d\dT[\d:.]+Z) ?")
_MONEY = r"(\d+(?:\.\d+)?)"
_ATTEMPT = r"\[sol-batch\] (?P<task>[0-9a-f]{8}) attempt (?P<number>\d+): "
_BOOKED = re.compile(_ATTEMPT + rf"booked (?P<booked>{_MONEY}) \((?P<basis>[\w+]+)\); .*?; solve spend {_MONEY}")
_NOT_BOOKED = re.compile(_ATTEMPT + r"booking failed ")
_REFUSED = re.compile(_ATTEMPT + r"(?P<code>\w+); nothing was started")
_CLOSED = re.compile(rf"\[sol-batch\] leg closed: solve spend {_MONEY} \(prior lineages {_MONEY}, prior legs {_MONEY}, "
                     rf"this leg {_MONEY}\).*?; (\d+) attempts admitted, (\d+) refused; window mismatch: (yes|no)")
_CONTROLS_ON = re.compile(r"\[sol-batch\] controls on for (\S+) ")
_AGAIN = re.compile(r"⏳ (\w+) — attempt \d+/\d+ in ")
_ANSWERED = re.compile(r"✓ \(\d+ms, (\d+) files")
_MEMORY = re.compile(r", mem=\d+MB\s*$")
_NEW_LINE_OF = re.compile(r"\s*(?:\[sol-batch\]|\[\d+/\d+\]|──|⏰|=====)")
#: What the runner and step 2 write for the endings that are not a failed turn, and the category they record.
OWN_LIMIT = "the Codex turn exceeded "
FAILED_TURN = "the Codex turn failed: "
NO_FILE = RUNS.NO_FILE
ENDINGS = {OWN_LIMIT: "timeout", "the Codex runtime would not start: ": "runtime_start_failed",
           "the Codex session would not open: ": "session_start_failed",
           "the Codex turn would not start: ": "turn_start_failed"}


def public(line: str) -> str:
    """A log line on one line, without an address and without an id longer than a task's first eight characters."""
    line = re.sub(r", url: https?://[^\s,]+", "", " ".join(line.split()))
    line = re.sub(r"https?://\S+", "<address>", line)
    return re.sub(r"\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b", "<id>", line, flags=re.IGNORECASE)


def category_of(said: str) -> str | None:
    """The category step 2 records for an attempt that ended on these words, by the runner's own rule."""
    for words, category in ENDINGS.items():
        if said.startswith(words):
            return category
    if said.startswith(FAILED_TURN):
        return SSR._batch_runner_module("core.codex_runner")._turn_failure_category(said[len(FAILED_TURN):])
    return "unknown"


def _end(row: dict, tail: str) -> None:
    """What follows an attempt's line: an answer with its files, or the words of a failure."""
    answered = _ANSWERED.search(tail)
    if answered:
        row.update(success=True, files=int(answered.group(1)))
    elif "✗ " in tail:
        row["said"] = tail.split("✗ ", 1)[1]


def _settle(row: dict) -> None:
    """Fill in what an attempt's words mean, once they are whole."""
    if row.get("said") is None:
        return
    row["log_line"] = public(f"{row.pop('_line')} ✗ {row['said']}")
    said = _MEMORY.sub("", row["said"]).strip()
    if said.startswith(NO_FILE):
        row.update(said=None, success=True, files=0)
    elif row["admitted"]:
        row.update(said=said, success=False, error_category=category_of(said))


def read_log(run: str, part: str, text: str, ids: dict[str, str]) -> dict[str, Any]:
    """One part's attempts, in the shape of its record's rows, with what only the log says (``said``, ``files``)."""
    where = f"the log of {part}"
    rows: list[dict] = []
    closed = None
    named: set[str] = set()
    for raw in text.split("\n"):
        fields = raw.rstrip("\r").split("\t", 2)
        line = fields[2] if len(fields) == 3 and _STAMP.match(fields[2]) else raw.rstrip("\r")
        stamp = _STAMP.match(line)
        line = line[stamp.end():] if stamp else line
        named |= set(_CONTROLS_ON.findall(line))
        row = rows[-1] if rows else None
        found = _BOOKED.search(line) or _NOT_BOOKED.search(line) or _REFUSED.search(line)
        if found:
            if stamp is None:
                refuse(f"{where} has no time on {line.strip()[:60]!r}: save it with gh run view --log")
            if found["task"] not in ids:
                refuse(f"{where} has an attempt on {found['task']}, which is not one of {run}'s tasks")
            about = found.groupdict()
            # GitHub writes seven decimals of a second, and Python 3.10 reads six.
            row = {"task_id": ids[about["task"]], "task_attempt": int(about["number"]), "log_at": stamp.group(1),
                   "at_utc": re.sub(r"(\.\d{6})\d+Z", r"\1Z", stamp.group(1)), "admitted": "code" not in about,
                   "refusal": about.get("code"), "booked_usd": about.get("booked"),
                   "basis": about.get("basis") or "", "success": None, "error_category": None, "said": None,
                   "files": None, "_line": found.group().strip()}
            rows.append(row)
            _end(row, line[found.end():])
        elif _CLOSED.search(line):
            closed = _CLOSED.search(line).groups()
        elif row is not None and row["said"] is not None and not _MEMORY.search(row["said"]) \
                and not _NEW_LINE_OF.match(line):
            row["said"] += "\n" + line                   # Codex prints Azure's reply as it came, on several lines
        elif row is not None and _AGAIN.search(line):
            row.update(success=False, error_category=_AGAIN.search(line).group(1))
        elif row is not None and "⏱" in line:
            _end(row, line)
    if named != {run}:
        refuse(f"{where} is not a solve of {run}: it names {', '.join(sorted(named)) or 'no run'}")
    if closed is None:
        refuse(f"{where} has no \"leg closed\" line. The log is not whole, or the part died and what it spent may be "
               "in no total: then nothing is sent until the owner has decided (section 9)")
    for row in rows:
        _settle(row)
        row.pop("_line", None)
    spent, lineages, before, here = (Decimal(amount) for amount in closed[:4])
    RUNS.check_whole(run, where, rows, int(closed[4]), int(closed[5]), here)
    return {"part": part, "rows": rows, "spent": spent, "before": lineages + before,
            "window_mismatch": closed[6] == "yes"}


def read_logs(run: str, logs: list[tuple[str, Path]], ids: dict[str, str]) -> list[dict]:
    parts = [read_log(run, part, path.read_text(encoding="utf-8"), ids) for part, path in logs]
    start = RUNS.controls().registered_run(run).prior_lineage_spend_usd
    for part in parts:
        if part["before"] != start:
            refuse(f"the log of {part['part']} starts after {part['before']} booked dollars, and the logs before it "
                   f"end at {start}: give every part's log, the first part first")
        start = part["spent"]
    return parts


def read_records(run: str, paths: list[Path], order: list[str]) -> list[dict]:
    """The parts' own records, through the checks of scripts/compare_runs.py."""
    records = [json.loads(path.read_text(encoding="utf-8")) for path in paths]
    RUNS.read_attempts(run, records, order)
    parts = []
    for path, record in zip(paths, records):
        summary = record.get("summary")
        if not isinstance(summary, dict) or summary.get("solve_spend_usd") is None:
            refuse(f"{path.name} was never closed: the part died, and what it spent may be in no total. Nothing is "
                   "sent until the owner has decided (section 9)")
        parts.append({"part": str(record["header"]["github"]["run_id"]),
                      "rows": [dict(row) for row in record["attempts"]], "spent": Decimal(summary["solve_spend_usd"]),
                      "window_mismatch": bool(summary["window_mismatch"])})
    return parts


def join(logs: list[dict], records: list[dict]) -> list[dict]:
    """One list of parts from both, each part from its record where there is one, with the log's words added."""
    both = min(len(logs), len(records))
    for log, record in zip(logs, records):
        def key(row: dict) -> tuple:
            booked = row.get("booked_usd") if row.get("admitted") else None
            return row["task_id"], row["task_attempt"], bool(row["admitted"]), booked and Decimal(booked)
        if log["part"] != record["part"] or [*map(key, log["rows"])] != [*map(key, record["rows"])] \
                or log["spent"] != record["spent"]:
            refuse(f"the log of {log['part']} and the record of {record['part']} do not show the same attempts: give "
                   "both for the same parts, in order")
        for mine, theirs in zip(record["rows"], log["rows"]):
            mine.update({name: theirs.get(name) for name in ("said", "files", "log_line", "log_at")})
            if "booking_error" in mine:                  # such a row stops before its outcome
                mine.update(success=theirs["success"], error_category=theirs["error_category"])
    return [*records[:both], *(records[both:] or logs[both:])]


# -- the saved work --------------------------------------------------------------------------


def read_saved(run: str, path: Path, order: list[str]) -> dict[str, dict]:
    """Each finished task of a progress.json, a self_report.json or a stage readout."""
    document = json.loads(path.read_text(encoding="utf-8"))
    meta = document.get("meta") or document
    rows = document.get("results") or document.get("task_results") or document.get("tasks") or []
    names = {row.get("stage") for row in rows} if "tasks" in document else {meta.get("experiment_id")}
    if names != {run} or [row.get("task_id") for row in rows] != order:
        refuse(f"{path.name} is not {run}'s saved work, self_report.json or stage readout with its tasks in order")
    saved = {}
    for row in rows:
        if row.get("status") == "pending":
            continue
        seen = row.get("observability") or {}
        usage = (row.get("problem_solving_cost") or {}).get("usage") or {}
        counts = [usage.get(name) for name in ("input_tokens", "cached_input_tokens", "output_tokens")]
        seconds = row["solve_seconds"] if "solve_seconds" in row else (row.get("latency_ms") or 0) / 1000
        saved[row["task_id"]] = {
            "seconds": Fraction(repr(float(seconds))) or None,
            "files": len(row.get("deliverable_files", row.get("files")) or []), "status": row.get("status"),
            "category": row.get("error_category", seen.get("error_category")),
            "github_run": ((seen.get("runner_evidence") or {}).get("observation") or {}).get("run_id"),
            "tokens": None if None in counts else {"new_input": max(0, counts[0] - counts[1]),
                                                   "cached_input": counts[1], "output": counts[2]}}
    return saved


# -- gpt-6-astra on the same tasks -------------------------------------------------------------


@dataclass(frozen=True)
class Beside:
    """What gpt-6-astra used on the tasks of a run."""

    run: str
    tokens: dict[str, dict[str, int]]                    # only the tasks it finished with whole counts
    minutes: dict[str, Fraction]                         # every task, the attempt that counts
    again: frozenset[str]                                # the tasks that stand here with the retry run

    def with_these(self, tasks: list[str]) -> dict[str, Any]:
        """Which run ``tasks`` are compared with, and how many of them with its retry run."""
        return {"tasks": len(tasks), "with": self.run, "with_the_retry_run": sum(task in self.again for task in tasks)}


def finished_whole(attempts: list[dict]) -> set[str]:
    """The tasks whose last attempt is an answer, and whose attempts all reported everything they used."""
    by_task: dict[str, list[dict]] = {}
    for row in attempts:
        by_task.setdefault(row["task_id"], []).append(row)
    # A cut-off attempt is booked as settled_partial: the request that was open is in no count.
    return {task for task, rows in by_task.items() if rows[-1].get("success") and all(
        "settled_partial" not in str(row.get("basis")) and not RUNS.reported_no_tokens(row)
        and RUNS.started_a_sub_agent(row) is False for row in rows)}


def _registered_order(run: str, repo_root: Path) -> list[str]:
    """The tasks of a registered run, from its experiment file."""
    import yaml

    entry = RUNS.controls().registered_run(run)
    if entry is None:
        refuse(f"{run} is not registered in sol_batch_controls.RUNS")
    experiment = repo_root / "batch-runner/experiments" / f"{run}.yaml"
    order = yaml.safe_load(experiment.read_text(encoding="utf-8"))["data"]["filter"]["task_ids"]
    if RUNS.controls().ordered_task_ids_sha256(order) != entry.ordered_task_ids_sha256:
        refuse(f"{experiment.name} does not hold {run}'s registered tasks")
    return order


def beside(run: str, order: list[str], repo_root: Path) -> Beside:
    """gpt-6-astra's tokens and minutes per task, from the committed record of its 220 tasks.

    A task that Azure cut off in the first run is there with the retry run,
    for both figures.
    """
    first, record = SAME_TASKS[run], repo_root / RUNS.RECORDS / ASTRA_RECORD
    if _registered_order(first, repo_root) != order:
        refuse(f"{run} does not have the tasks of {first} in their order, so there is nothing to compare it with")
    tokens: dict[str, dict[str, int]] = {}
    for source in (ASTRA_RETRY, first):
        paths = RUNS.part_records(source, repo_root, record)
        if not paths:
            refuse(f"{record} has no part records of {source}")
        attempts = RUNS.read_attempts(source, [json.loads(path.read_text(encoding="utf-8")) for path in paths],
                                      _registered_order(source, repo_root))
        whole, (counted, _short) = finished_whole(attempts), RUNS.tokens_of(attempts)
        tokens.update({task: counted[task] for task in whole if task in order})
    rows = {row["task_id"]: row for row in json.loads((record / ASTRA_TASKS).read_text(encoding="utf-8"))["tasks"]}
    for task in order:
        if rows.get(task, {}).get("stage") not in (first, ASTRA_RETRY) or not rows[task]["solve_seconds"]:
            refuse(f"{record / ASTRA_TASKS} has no time of {first} or {ASTRA_RETRY} for {task}")
    return Beside(first, tokens, {task: Fraction(repr(float(rows[task]["solve_seconds"]))) / 60 for task in order},
                  frozenset(task for task in order if rows[task]["stage"] == ASTRA_RETRY))


# -- the run so far -----------------------------------------------------------------------------


@dataclass(frozen=True)
class Ended:
    """How one started or refused task stands."""

    task_id: str
    part: str
    at: str
    lost: str | None             # a key of compare_runs.LOSSES, or None: it handed in files
    may_be: frozenset[str]       # what else it may turn out to be, once the missing input is there
    log_line: str | None
    add: dict | None             # the entry for docs/astra-lost-tasks.json that its log line supports
    no_entry: str | None = None  # why there is none, where one would be expected


def verdict_of(said: str) -> str:
    """The verdict that a failure's words support in docs/astra-lost-tasks.json.

    Azure and our settings show only in how a turn failed. Other words come
    from our own code, so none of the causes of section 5 is named there.
    """
    if not said.startswith(FAILED_TURN):
        return SSR.NOT_AZURE
    if any(message in said for message in SSR.AZURE_TIMEOUTS):
        return SSR.AZURE_TIMEOUT
    # Codex reports a reply that reached the model's own output limit as a broken connection.
    if SSR.NOT_THE_SETUP.search(said) or "reason: max_output_tokens" in said:
        return SSR.NOT_AZURE
    if SSR.SETUP_REFUSALS.search(said):
        return SSR.OUR_SETUP
    return SSR.AZURE_FAULT if SSR.AZURE_FAULTS.search(said) else SSR.NOT_AZURE


def how_it_ended(run: str, part: str, rows: list[dict], saved: dict | None, entry: dict | None,
                 own_limit: int) -> Ended:
    """A task's standing by section 5, from its last attempt, its saved row and the list of lost tasks."""
    last, saved = rows[-1], saved or {}
    task, said, seconds = last["task_id"], last.get("said"), saved.get("seconds")
    began = any(row["admitted"] for row in rows)
    tried = [row for row in rows if row["admitted"]] or rows

    def ended(lost: str | None, *may_be: str, add: dict | None = None, no_entry: str | None = None) -> Ended:
        return Ended(task, part, tried[-1]["at_utc"], lost, frozenset(may_be), last.get("log_line"), add, no_entry)

    category = last.get("error_category") if last["admitted"] else last["refusal"]
    if last["admitted"] and said is None:
        if last.get("success") is None:
            refuse(f"{run} {task}: its last attempt has no ending in what was given")
        if last["success"]:
            files = saved.get("files") if last.get("files") is None else last["files"]
            if files is None:                            # step 2 can still have failed on the answer
                return ended(None, "no_file", "no_cause")
            if files or last.get("files") == 0 or saved["status"] == "success" or seconds:
                return ended(None if files else "no_file")
            # The model answered, and step 2 saved an error without a time: it failed on the answer itself.
    if said is not None and category in (None, "unknown", "turn_failed"):
        # The log has only words here. The saved row has the category, which can rest on a status code.
        category = saved.get("category") or (None if category == "unknown" else category)
    if said is None or any(message in said for message in SSR.AZURE_TIMEOUTS):
        ran = seconds
    else:                                                # any other ending is what the log says, whenever it came
        ran = own_limit if said.startswith(OWN_LIMIT) else None
    row = {"error_category": category, "grade_error": "no_deliverables", "solve_seconds": ran, "status": "error",
           "cause": SSR.CAUSES.zero_cause_of("no_deliverables", category)}
    solved = {"status": "error", "latency_ms": float(seconds or 1) * 1000, "observability": {
        "error_category": category, "runner_evidence": {"observation": {"run_id": part}}}}
    if entry is not None:
        # The reader's own checks: the row is that kind of failure, in that GitHub run, before our own limit.
        SSR._check_lost_task(entry, {**solved, "latency_ms": float(ran or 1) * 1000}, row["cause"], own_limit)
    if said is not None and not said.startswith(OWN_LIMIT) and ran is not None and ran >= own_limit:
        return ended("own_limit", no_entry=f"it ran {float(ran):g} s, and section 5 counts a time-out that reached "
                                           f"our own limit of {own_limit} s as the model's")
    if entry is not None:
        row["cause"] = SSR._cause({"error": "no_deliverables"}, solved, entry)
        return ended(RUNS.how_lost(row, entry, own_limit, began))
    lost = RUNS.how_lost(row, None, own_limit, began)
    if lost not in RUNS.LOOK_UP:
        return ended(lost)
    if said is None:
        # Azure's words are looked for only where step 2 files them: a row without any category has none.
        return ended(lost, "no_cause", *(["azure"] if category else []),
                     *(["own_limit"] if category == "timeout" and seconds is None else []))
    verdict = verdict_of(said)
    lost = {SSR.AZURE_TIMEOUT: "unnamed_timeout",        # section 5: a time-out is the model's until it is named
            SSR.OUR_SETUP: "setup_refusal", SSR.AZURE_FAULT: "azure"}.get(verdict, "no_cause")
    may_be = ("azure",) if verdict == SSR.AZURE_TIMEOUT else ()
    add = {"experiment_id": run, "task_id": task, "verdict": verdict, "run_id": part, "logged_at": last["log_at"],
           "log_line": last["log_line"]}
    try:
        SSR.check_entry(add, "the entry")
        SSR._check_lost_task(add, solved, row["cause"], own_limit)
    except SystemExit as refused:
        return ended(lost, *may_be, no_entry=f"the reader of the list would refuse it: {refused}")
    return ended(lost, *may_be, add=add)


@dataclass(frozen=True)
class SoFar:
    """Everything the signs are read from."""

    run: str
    order: list[str]
    parts: list[dict]
    rows: list[dict]             # every attempt and every refusal, in time order
    tasks: list[Ended]           # in the order of the list
    saved: dict[str, dict]
    own_limit: int
    records: int                 # parts whose own record was given
    beside: Beside | None = None     # for the runs of the other 175 tasks
    looked_up: str = ""          # the list that names the time-outs, when it is not the committed one

    @property
    def again(self) -> bool:
        """Whether this is the one retry round."""
        return self.run == RETRY

    @property
    def rest(self) -> bool:
        """Whether the lines of the other 175 tasks hold. Else every line is section 7's."""
        return self.beside is not None or self.again

    @property
    def attempts(self) -> list[dict]:
        return [row for row in self.rows if row["admitted"]]

    @property
    def started(self) -> list[str]:
        tried = {row["task_id"] for row in self.attempts}
        return [task for task in self.order if task in tried]


def named_losses(run: str, repo_root: Path, given: Path | None) -> dict[str, dict[str, str]]:
    """The run's entries on the list of lost tasks: the committed one, or the copy that was given in its place."""
    if given is None:
        return SSR.lost_tasks(repo_root).get(run, {})
    if not given.is_file():                              # the committed list may be missing, and a named one may not
        refuse(f"there is no list of lost tasks at {given}")
    # The reader of the list takes a folder, so it gets one that holds the copy and nothing else.
    with tempfile.TemporaryDirectory() as folder:
        there = Path(folder) / SSR.LOST_TASKS
        there.parent.mkdir(parents=True)
        shutil.copyfile(given, there)
        try:
            return SSR.lost_tasks(Path(folder)).get(run, {})
        except json.JSONDecodeError as broken:
            refuse(f"{given} is not JSON: {broken}")
        except SystemExit as refused:
            refuse(str(refused).replace(str(there), str(given)))


def so_far(run: str, logs: list[tuple[str, Path]], records: list[Path], saved_paths: list[Path],
           repo_root: Path = REPO_ROOT, lost_tasks: Path | None = None) -> SoFar:
    """Read and join the inputs of one run; refuses inputs that contradict each other."""
    order = _registered_order(run, repo_root)
    if not (logs or records or saved_paths):
        records = RUNS.part_records(run, repo_root)
        saved_paths = RUNS.find_record(f"stage_readouts/{run}.readout.json", repo_root)
    if not (logs or records):
        refuse(f"give each part's job log (--log) or its own record (--part-record) of {run}")
    in_records = read_records(run, records, order)
    parts = join(read_logs(run, logs, {task[:8]: task for task in order}), in_records)
    saved: dict[str, dict] = {}
    for path in saved_paths:
        for task, row in read_saved(run, path, order).items():
            saved[task] = {**row, "tokens": row["tokens"] or saved.get(task, {}).get("tokens")}
    rows, by_task, part_of = [], {}, {}
    for part in parts:
        for row in part["rows"]:
            rows.append(row)
            by_task.setdefault(row["task_id"], []).append(row)
            part_of[row["task_id"]] = part["part"]
    if not any(row["admitted"] for row in rows):
        refuse(f"no attempt of {run} started in what was given")
    for task, row in saved.items():
        last = by_task.get(task, [None])[-1]
        if last is None:
            refuse(f"the saved work has {task}, and no log or record given shows an attempt on it. Give every part's. "
                   "If they are all here, it failed before its first attempt, and section 7 has no sign for that: ask "
                   "the owner")
        category = last.get("error_category") if last["admitted"] else last["refusal"]
        # The words of a refusal for rate do not always say so. Its status code does, and it is not in the log.
        same = category in (None, "unknown", row["category"]) or (
            last.get("said") is not None and (category, row["category"]) == ("turn_failed", "rate_limited"))
        if row["github_run"] not in (None, part_of[task]) or not same:
            refuse(f"{task}: the saved work does not show the attempt that the log or the record shows")
    listed = named_losses(run, repo_root, lost_tasks)
    own_limit = SSR.own_limit_seconds(run, repo_root / "batch-runner")
    try:
        tasks = [how_it_ended(run, part_of[task], by_task[task], saved.get(task), listed.get(task), own_limit)
                 for task in order if task in by_task]
    except SystemExit as refused:                        # the reader's own checks name the committed list
        refuse(str(refused).replace(str(SSR.LOST_TASKS), str(lost_tasks or SSR.LOST_TASKS)))
    astray = [task for task in listed if task in by_task and next(
        ended.lost for ended in tasks if ended.task_id == task) is None]
    if astray:
        refuse(f"{lost_tasks or SSR.LOST_TASKS} names {astray[0]}, and it handed in files")
    return SoFar(run, order, parts, rows, tasks, saved, own_limit, len(in_records),
                 beside(run, order, repo_root) if run in SAME_TASKS else None,
                 "" if lost_tasks is None else f"{lost_tasks.name}, with {len(listed)} of the run's tasks")


# -- the signs ----------------------------------------------------------------------------------


def between(low: Fraction | int, high: Fraction | int | None, line: Fraction | int) -> str:
    """Whether a figure known to lie from ``low`` to ``high`` (None: no bound) is above ``line``."""
    return MET if low > line else NOT_MET if high is not None and high <= line else UNREADABLE


def sign(name: str, value: str, reading: str, missing: str | None = None, cases: Iterable[str] = (),
         line: str | None = None, compared: dict[str, Any] | None = None) -> dict[str, Any]:
    entry = {"sign": name, "value": value, "line": line or LINES[name], "reading": reading,
             "why": missing if reading == UNREADABLE else None, "cases": list(cases)}
    return entry if compared is None else {**entry, "compared": compared}


def _lost(run: SoFar, kinds: Iterable[str]) -> tuple[list[Ended], list[Ended]]:
    """(tasks lost in one of these ways, tasks that may turn out to be)."""
    kinds = set(kinds)
    return ([task for task in run.tasks if task.lost in kinds],
            [task for task in run.tasks if task.lost not in kinds and task.may_be & kinds])


def _whose(*owners: str) -> set[str]:
    return {name for name, (owner, _words) in RUNS.LOSSES.items() if owner in owners}


def cost(run: SoFar) -> dict:
    spent, started = Fraction(run.parts[-1]["spent"]), len(run.started)
    return sign("Cost", f"{P2.two_dp(spent / started)} ({P2.two_dp(spent)} for {started} tasks)",
                between(spent / started, spent / started, COST_ABOVE))


def tokens(run: SoFar) -> dict:
    """Averages per task started. A task whose attempts are not all counted makes them lower bounds."""
    name, started = "Tokens per task", run.started
    counted, short = RUNS.tokens_of(run.attempts)
    if run.records < len(run.parts):
        # The log has no counts. A task that reported none, or never began, stays at 0; the saved work has the others.
        silent = set(short) | set(started) - {row["task_id"] for row in run.attempts if not RUNS.never_began(row)}
        counted = {**{task: dict.fromkeys(TOKENS_OUTSIDE, 0) for task in silent},
                   **{task: row["tokens"] for task, row in run.saved.items() if row["tokens"] is not None}}
    missing = [task for task in started if task not in counted]
    known = [task for task in started if task in counted]
    if not known:
        return sign(name, "no task's tokens are in what was given", UNREADABLE, f"needs {RECORD} or {SAVED}")
    whole = not missing and not short
    readings, shown = [], []
    for meter, (lowest, highest) in TOKENS_OUTSIDE.items():
        total = sum(counted[task][meter] for task in known)
        low = Fraction(total, len(started))
        readings.append(MET if low > highest or (whole and low < lowest) else NOT_MET if whole else UNREADABLE)
        shown.append(f"{meter.replace('_', ' ')} {int(P2._places(Fraction(total, len(known)), '1')):,}")
    reading = MET if MET in readings else UNREADABLE if UNREADABLE in readings else NOT_MET
    reasons = ([f"{len(missing)} tasks have no tokens in what was given: needs {RECORD} or {SAVED} of every part"]
               if missing else []) + [f"{task[:8]}: {why}" for task, why in short.items()]
    over = "" if not missing else f" (over the {len(known)} of {len(started)} tasks that have them)"
    return sign(name, ", ".join(shown) + over + ("" if not short else " (at least)"), reading, "; ".join(reasons))


def minutes(run: SoFar, above: Fraction | int = MINUTES_ABOVE) -> dict:
    """The saved work has the time of a task's last attempt. Any other attempt took between 0 and our own limit."""
    known = [run.saved[ended.task_id]["seconds"] for ended in run.tasks
             if ended.lost not in ("cut_by_cost_check", "cost_check")
             and run.saved.get(ended.task_id, {}).get("seconds")]
    attempts, unknown = len(run.attempts), len(run.attempts) - len(known)
    low = sum(known, Fraction(0)) / attempts / 60
    high = low + Fraction(unknown * run.own_limit, attempts * 60)
    value = (f"{P2.two_dp(sum(known, Fraction(0)) / len(known) / 60)} minutes" if known else
             "no attempt's time is in what was given")
    return sign("Time", value + ("" if not unknown or not known else f" over {len(known)} of {attempts} attempts"),
                between(low, high, above),
                f"the time of {unknown} of the {attempts} attempts is not known: needs {SAVED} of every part")


def cost_in_the_budget(run: SoFar) -> dict:
    """The other 175 tasks: whether the solve budget would reach the last task at the pace so far, from half-way on."""
    entry, started = RUNS.controls().registered_run(run.run), len(run.started)
    # An attempt without tokens is booked at the most it can have cost. That says nothing about the attempts to come.
    # A booking that failed has no figure of its own. What it came to is in the part's total, and so in the pace.
    silent = [Fraction(row["booked_usd"]) for row in run.attempts
              if RUNS.reported_no_tokens(row) and row.get("booked_usd")]
    # The budget also holds what an earlier start of this run had booked (prior_lineage_spend_usd), and once as well.
    earlier = Fraction(entry.prior_lineage_spend_usd)
    once = sum(silent, earlier)
    spent = Fraction(run.parts[-1]["spent"]) - once
    pace = spent / started
    of = ([f"{len(silent)} attempt{'s' * (len(silent) > 1)} without tokens"] if silent else []) + (
        ["an earlier start"] if earlier else [])
    value = f"{P2.two_dp(pace)} ({P2.two_dp(spent)} for {started} tasks)" + (
        f", and {P2.two_dp(once)} once for {' and '.join(of)}" if once else "")
    if entry.ceiling_usd is None:
        return sign("Cost", value, UNREADABLE, f"no money is registered for {run.run}", line="not registered")
    most = Fraction(entry.admit_while_at_most_usd)
    above = (most - once) / len(run.order)
    return sign("Cost", value, between(pace, pace, above) if started >= COST_FROM else NOT_YET,
                line=f"from the {COST_FROM}th task started on: more than {P2.two_dp(above)} booked dollars per task "
                     f"started ({P2.two_dp(most)}{f' less {P2.two_dp(once)}' if once else ''} for {len(run.order)})")


def _whole(value: Fraction) -> str:
    return f"{int(P2._places(value, '1')):,}"


def tokens_beside(run: SoFar) -> dict:
    """The other 175 tasks: averages over the tasks that both models finished with whole counts."""
    name, theirs, whole = "Tokens per task", run.beside.tokens, finished_whole(run.attempts)
    both = [task for task in run.started if task in whole and task in theirs]
    mine: dict[str, dict[str, int]] = {}
    for task in both:
        rows = [row for row in run.attempts if row["task_id"] == task and not RUNS.never_began(row)]
        # The log has no counts, and the saved work has them.
        found = (RUNS.tokens_of(rows)[0][task] if all(row.get("input_tokens") is not None for row in rows)
                 else run.saved.get(task, {}).get("tokens"))
        if found is not None:
            mine[task] = found
    shown = f"{len(both)} of the {len(run.started)} tasks started, which both finished with whole counts"
    compared = {**run.beside.with_these(both), "what": shown}
    line = f"more than {float(TIMES_OFF):g} times above or below what we expect from gpt-6-astra's use of them"
    if len(both) < LEAST_TASKS:
        return sign(name, f"{len(both)} tasks to compare", UNREADABLE,
                    f"it compares {shown}, and needs at least {LEAST_TASKS}", line=line, compared=compared)
    if len(mine) < len(both):
        return sign(name, f"known for {len(mine)} of {len(both)} tasks", UNREADABLE,
                    f"{len(both) - len(mine)} of the tasks to compare have no tokens in what was given: needs {RECORD} "
                    f"or {SAVED} of every part", line=line, compared=compared)
    readings, values, bounds = [], [], []
    for meter, times in EXPECTED.items():
        average = Fraction(sum(mine[task][meter] for task in both), len(both))
        other = Fraction(sum(theirs[task][meter] for task in both), len(both))
        low, high = other * times / TIMES_OFF, other * times * TIMES_OFF
        readings.append(MET if average > high or average < low else NOT_MET)
        words = meter.replace("_", " ")
        values.append(f"{words} {_whole(average)}")
        bounds.append(f"{words} {_whole(low)} to {_whole(high)}")
        compared[meter] = {"average": float(average), "gpt-6-astra": float(other), "expected": float(other * times),
                           "low": float(low), "high": float(high)}
    return sign(name, f"{', '.join(values)} over {len(both)} tasks", MET if MET in readings else NOT_MET,
                line="outside " + ", ".join(bounds), compared=compared)


def minutes_beside(run: SoFar) -> dict:
    """The other 175 tasks: as ``minutes``, beside the time that gpt-6-astra's attempts on the same tasks took."""
    started = run.started
    other = sum((run.beside.minutes[task] for task in started), Fraction(0)) / len(started)
    entry = minutes(run, other * TIMES_OFF)
    return {**entry, "line": f"more than {P2.two_dp(other * TIMES_OFF)} minutes per attempt on average", "compared": {
        **run.beside.with_these(started), "what": f"every attempt on the {len(started)} tasks started",
        "gpt-6-astra": float(other), "high": float(other * TIMES_OFF)}}


def share(name: str, run: SoFar, kinds: Iterable[str], missing: str) -> dict:
    sure, perhaps = _lost(run, kinds)
    attempts = len(run.attempts)
    above, least = (SHARE_ABOVE_IN_A_REST_RUN, LEAST_LOST) if run.rest else (SHARE_ABOVE, 1)

    def reached(tasks: int) -> bool:
        return tasks >= least and Fraction(tasks, attempts) > above

    value = f"{len(sure)} of {attempts} attempts ({P2._places(Fraction(100 * len(sure), attempts), '0.1')}%)"
    if perhaps:
        value += f", and {len(perhaps)} that may be"
    reading = MET if reached(len(sure)) else UNREADABLE if reached(len(sure) + len(perhaps)) else NOT_MET
    entry = sign(name, value, reading, missing, [describe(ended) for ended in sure],
                 f"more than {int(above * 100)}% of the attempts, and at least {least} cases" if run.rest else None)
    # In the other 175 tasks time-outs are named before the signs are read. Until then they count as the model's.
    nameless = sum(ended.lost in RUNS.LOOK_UP for ended in sure)
    if run.rest and reading == MET and not reached(len(sure) - nameless):
        entry["met_by_nameless"] = nameless
    return entry


def lost_again(run: SoFar) -> dict:
    """The retry round: every task that has no answer again, Azure's and our setup's losses and the model's together."""
    sure, perhaps = _lost(run, _whose("azure", "setup", "model"))
    started = len(run.started)

    def reached(tasks: int) -> bool:
        return tasks >= LEAST_LOST_AGAIN and Fraction(tasks, started) >= SHARE_LOST_AGAIN

    return sign("Tasks lost again", f"{len(sure)} of the {started} tasks started"
                + (f", and {len(perhaps)} that may be" if perhaps else ""),
                MET if reached(len(sure)) else UNREADABLE if reached(len(sure) + len(perhaps)) else NOT_MET,
                f"whether an answer holds files is not known: needs {LOG} or {SAVED}",
                [describe(ended) for ended in sure],
                f"at least {LEAST_LOST_AGAIN}, and at least half of the tasks started")


def any_case(name: str, cases: list[str], unknown: Any = None, missing: str | None = None,
             line: str | None = None) -> dict:
    """A sign that one case meets; ``unknown`` is truthy when there may be a case that cannot be seen."""
    value = f"{len(cases)} case{'s' * (len(cases) > 1)}" if cases else "none seen" if unknown else "none"
    return sign(name, value, MET if cases else UNREADABLE if unknown else NOT_MET, missing, cases, line)


def little_work(run: SoFar) -> dict:
    """The retry round: an answer that took next to no work. No average is a sign there, so nothing else shows it."""
    output = {}
    for row in run.attempts:                             # the last attempt of a task is the one that counts
        tokens, saved = row.get("output_tokens"), run.saved.get(row["task_id"], {}).get("tokens") or {}
        output[row["task_id"]] = saved.get("output") if tokens is None else tokens
    answers = {ended.task_id: output[ended.task_id] for ended in run.tasks if ended.lost is None}
    unknown = [task for task, tokens in answers.items() if tokens is None]
    return any_case("An answer with little work in it", [
        f"{task}: {tokens:,} output tokens" for task, tokens in answers.items()
        if tokens is not None and tokens < LEAST_OUTPUT], unknown,
        f"the output tokens of {len(unknown)} answers are not in what was given: needs {RECORD} or {SAVED}",
        f"any answer made with fewer than {LEAST_OUTPUT:,} output tokens")


def azure(run: SoFar) -> dict:
    """Azure's losses and our setup's, which section 5 counts with them, each at its last attempt."""
    sure, perhaps = _lost(run, _whose("azure", "setup"))
    in_all = AZURE_IN_A_REST_RUN if run.rest else AZURE_IN_ALL

    def close(tasks: list[Ended]) -> bool:
        return bool(P2.azure_clusters([(P2._utc(ended.at), ended.task_id, ended.lost) for ended in tasks]))

    def reached(tasks: list[Ended]) -> bool:
        return len(tasks) >= in_all or close(tasks)

    reading = MET if reached(sure) else UNREADABLE if reached(sure + perhaps) else NOT_MET
    value = (f"{len(sure)} in all, {'' if close(sure) else 'no '}{AZURE_IN_TEN_MINUTES} within 10 minutes"
             + (f", and {len(perhaps)} that may be Azure's" if perhaps else ""))
    return sign("Azure's losses", value, reading,
                f"with the {len(perhaps)} that may be Azure's it would be met: look them up in the job log and name "
                "them",
                [describe(ended) for ended in sure],
                f"{AZURE_IN_TEN_MINUTES} within 10 minutes of each other, or {in_all} in all")


def content_filter(run: SoFar) -> dict:
    sure, _perhaps = _lost(run, {"content_filter"})
    places = sorted(run.order.index(ended.task_id) for ended in sure)
    most = max((sum(1 for place in places if start <= place < start + FILTER_WINDOW) for start in places), default=0)
    return sign("Content filter", f"{len(sure)} in all, at most {most} in {FILTER_WINDOW} tasks in a row",
                MET if most >= FILTERED else NOT_MET, None, [describe(ended) for ended in sure])


def another_model(run: SoFar) -> dict:
    """Only a part's own record names one. No report does not prove that the model asked for answered every request."""
    other, unclear = P2.reroute_tasks(run.attempts)
    if run.rest:                                         # another version waits for the owner too (section 10 there)
        other |= {row["task_id"] for row in run.attempts
                  for pair in (row.get("model_reroutes") or {}).get("pairs") or []
                  if isinstance(pair, dict) and pair.get("to_model") != VERSION}
    unread = len(run.parts) - run.records
    missing = (f"the record of {unread} of the {len(run.parts)} parts was not given: needs {RECORD}" if unread else
               "the record holds reports that cannot be read")
    return any_case("Another model answered", sorted(other), unread or unclear, missing)


def sub_agents(run: SoFar) -> dict:
    seen = [(row["task_id"], RUNS.started_a_sub_agent(row)) for row in run.attempts]
    unknown = [task for task, started in seen if started is None]
    return any_case("A sub-agent started", [task for task, started in seen if started], unknown,
                    f"what was given does not say it for {len(unknown)} of the attempts, {(unknown or [''])[0]} among "
                    f"them. {LOG[0].upper() + LOG[1:]} says it, unless the booking of the attempt failed")


def no_tokens(run: SoFar) -> dict:
    entry = any_case("An attempt reported no tokens", [
        f"{row['task_id']} attempt {row['task_attempt']}: {row.get('basis') or 'booking failed'}, "
        f"booked {row.get('booked_usd') or 'nothing'}" for row in run.attempts if RUNS.reported_no_tokens(row)])
    if not run.rest:
        return entry
    return {**entry, "reading": MET if len(entry["cases"]) > WITHOUT_TOKENS else NOT_MET,
            "line": f"more than {WITHOUT_TOKENS} in the run"}


def refused(run: SoFar) -> dict:
    return any_case("Our cost check refused a task", [
        f"{row['task_id']}: {row['refusal']}" for row in run.rows if not row["admitted"]])


def signs(run: SoFar) -> list[dict]:
    """Section 7's table, one entry per sign, in its order."""
    unnamed, unsaid = _lost(run, {"no_cause"})
    averages = ([cost_in_the_budget(run), tokens_beside(run), minutes_beside(run)] if run.beside else
                [cost(run), tokens(run), minutes(run)])
    if run.again:
        averages = [{**entry, "line": "none for so few tasks", "reading": NO_LINE, "why": None} for entry in averages]
    return [
        *averages, *([lost_again(run), little_work(run)] if run.again else []),
        share("Our 30-minute limit", run, {"own_limit"}, f"a time-out's length is not known: needs {LOG} or {SAVED}"),
        share("All of the model's losses", run, _whose("model"),
              f"whether an answer holds files is not known: needs {LOG} or {SAVED}"),
        any_case("A failure for which the job log names no cause", [describe(ended) for ended in unnamed],
                 unsaid, f"{len(unsaid)} of the tasks may be one: needs {LOG}"),
        azure(run), content_filter(run), another_model(run), sub_agents(run), no_tokens(run), refused(run)]


# -- the document --------------------------------------------------------------------------------


def describe(ended: Ended) -> str:
    return f"{ended.task_id}: {RUNS.LOSSES[ended.lost][1]}"


def build(run: SoFar) -> dict[str, Any]:
    read = signs(run)
    notes = [] if run.run == SET_FOR or run.rest else [f"The lines were set for {SET_FOR}, not for {run.run}."]
    notes.append("No report of another model does not prove that the model asked for answered every request.")
    return {
        "schema_version": "stop-signs-v1", "rules": RUNS.RULES, "run": run.run,
        "parts": [part["part"] for part in run.parts], "parts_with_their_own_record": run.records,
        "tasks_started": len(run.started), "tasks_listed": len(run.order), "attempts": len(run.attempts),
        "signs": read, "another_window": any(part["window_mismatch"] for part in run.parts),
        "met": [entry["sign"] for entry in read if entry["reading"] == MET],
        "cannot_be_read": [entry["sign"] for entry in read if entry["reading"] == UNREADABLE],
        "lost_tasks": [{"task_id": ended.task_id, "whose": RUNS.LOSSES[ended.lost][0], "how": ended.lost,
                        "why": RUNS.LOSSES[ended.lost][1], "github_run": ended.part, "at": ended.at,
                        "log_line": ended.log_line} for ended in run.tasks if ended.lost is not None],
        "to_name": [ended.add for ended in run.tasks if ended.add is not None],
        "to_look_up": [ended.task_id for ended in run.tasks
                       if ended.lost in RUNS.LOOK_UP and ended.add is None and ended.no_entry is None],
        "no_entry": {ended.task_id: ended.no_entry for ended in run.tasks if ended.no_entry is not None},
        "notes": notes,
        **({"lines_of": RETRY_RULES if run.again else REST_RULES,
            "not_read_yet": [entry["sign"] for entry in read if entry["reading"] == NOT_YET]} if run.rest else {}),
        **({"lost_tasks_from": run.looked_up} if run.looked_up else {}),
    }


def _compared(entry: dict) -> str:
    """What a sign beside gpt-6-astra compared: the tasks, both averages and the line."""
    seen = entry["compared"]
    said = f"- {entry['sign']} compares {seen['what']}, with {seen['with']}" + (
        f" ({seen['with_the_retry_run']} of them with its retry run, {ASTRA_RETRY})." if seen["with_the_retry_run"]
        else ".")

    def whole(meter: str, figure: str) -> str:
        return _whole(Fraction(seen[meter][figure]))

    if entry["sign"] == "Time":
        return (f"{said}\n    {entry['value']}, beside gpt-6-astra's {seen['gpt-6-astra']:.2f}. The line is "
                f"{float(TIMES_OFF):g} times that: {seen['high']:.2f}")
    return said + "".join(
        f"\n    {meter.replace('_', ' ')}: {whole(meter, 'average')}, beside gpt-6-astra's "
        f"{whole(meter, 'gpt-6-astra')}. We expect {whole(meter, 'expected')} (x {float(times):g}). The lines are "
        f"{whole(meter, 'low')} and {whole(meter, 'high')}" for meter, times in EXPECTED.items() if meter in seen)


def report(document: dict) -> None:
    print(f"{document['run']}: {len(document['parts'])} part(s), {document['tasks_started']} of "
          f"{document['tasks_listed']} tasks started, {document['attempts']} attempts")
    P2._print_table(f"Signs of {document['rules']}, section 7"
                    + (f", with the lines of {document['lines_of']}" if "lines_of" in document else ""), [
        {**entry, "stop and ask when": entry["line"]} for entry in document["signs"]],
        ["sign", "reading", "value", "stop and ask when"])
    if "lost_tasks_from" in document:
        print(f"The lost tasks are named by {document['lost_tasks_from']}.")
    for entry in document["signs"]:
        if "compared" in entry:
            print(_compared(entry))
        if entry["why"]:
            print(f"- {entry['sign']} cannot be read: {entry['why']}")
        if entry["reading"] == MET and entry["cases"]:
            print(f"- {entry['sign']}: " + "; ".join(entry["cases"]))
    P2._print_table("Lost tasks", document["lost_tasks"], ["task_id", "whose", "why", "github_run", "at"])
    for task in document["lost_tasks"]:
        if task["log_line"]:
            print(f"- {task['log_line']}")
    for task in document["to_look_up"]:
        print(f"- {task}: find its line in the job log. Until it is named, it counts as the model's")
    for task, why in document["no_entry"].items():
        print(f"- {task}: no entry for {SSR.LOST_TASKS}, because {why}")
    if document["to_name"]:
        print(f"\n== To add to {SSR.LOST_TASKS}, if the line is that task's and holds nothing private")
        print(",\n".join(json.dumps(entry, indent=2, ensure_ascii=False) for entry in document["to_name"]))
        print("Until the list has them, add them to a copy of it and read the signs again with --lost-tasks <copy>.")
    print("\n" + "\n".join(document["notes"]))
    first = {entry["sign"]: entry["met_by_nameless"] for entry in document["signs"] if "met_by_nameless" in entry}
    for name, count in first.items():
        print(f"\nNAME THE LOST TASKS FIRST, then read the signs again: \"{name}\" is met only because lost tasks "
              f"without a name count as the model's ({count} of them).")
    if stop := [name for name in document["met"] if name not in first]:
        print(f"\nSTOP AND ASK THE OWNER: {', '.join(stop)}")
    if document["cannot_be_read"]:
        print(f"\nNOT CLEAR, cannot be read: {', '.join(document['cannot_be_read'])}")
    if document["another_window"]:
        print("\nSTOP AND ASK THE OWNER: Codex reported another context window than the one asked for. No further "
              "attempt starts, so a next part would start none of its tasks (section 7).")
    if clear(document):
        later = document.get("not_read_yet")
        print("\nEvery sign was read and none is met." if not later else
              f"\nEvery sign that is due was read and none is met. Not read yet: {', '.join(later)}")


def clear(document: dict) -> bool:
    return not (document["met"] or document["cannot_be_read"] or document["another_window"])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("run", help="the run, as sol_batch_controls.RUNS names it")
    parser.add_argument("--log", nargs=2, action="append", default=[], metavar=("GITHUB_RUN_ID", "FILE"),
                        help="a part's job log; the first part first")
    parser.add_argument("--part-record", action="append", default=[], type=Path, metavar="FILE",
                        help="a part's sol_batch_controls_condition_a.json; the first part first")
    parser.add_argument("--saved", action="append", default=[], type=Path, metavar="FILE",
                        help="the work a part saved, or the published self_report.json; a later file wins")
    parser.add_argument("--lost-tasks", type=Path, default=None, metavar="FILE",
                        help=f"a copy of {SSR.LOST_TASKS} that names this run's time-outs, read in its place")
    parser.add_argument("--json", type=Path, default=None, help="write the figures here")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    args = parser.parse_args(argv)
    document = build(so_far(args.run, [(part, Path(path)) for part, path in args.log], args.part_record, args.saved,
                            args.repo_root, args.lost_tasks))
    if args.json is not None:
        args.json.write_text(json.dumps(document, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    report(document)
    return 0 if clear(document) else 3


if __name__ == "__main__":
    sys.exit(main())
