"""A made-up solve of exp060_a62_head45 for tests: job logs, the parts' own records, the saved work and the answers.

Nothing here is a result of gpt-6.2-astra. A test names the attempts of each
part (``Try``) and gets the files that the workflow would leave for them, in
the shape that December's runs left theirs. ``test_stop_signs.py`` holds the
lines of the job log to the code that prints them.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]
RUN = "exp060_a62_head45"
CONFIG = "exp060_v2_sol_max"
MODEL = "gpt-6.2-astra"
REVISION = "60" * 20
ORDER = yaml.safe_load((REPO_ROOT / "batch-runner/experiments" / f"{RUN}.yaml").read_text("utf-8"))[
    "data"]["filter"]["task_ids"]
RECORDS = REPO_ROOT / "batch-runner/docs/run_records"
#: The GitHub runs of the made-up parts, in order.
PARTS = ("60000000001", "60000000002", "60000000003")
START = datetime(2027, 1, 5, 1, 0, 0, tzinfo=timezone.utc)

OWN_LIMIT = "the Codex turn exceeded 1800 seconds and was interrupted"
TIMED_OUT = "the Codex turn failed: request timed out"
BUSY = ("the Codex turn failed: We're currently experiencing high demand, which may cause temporary errors.")
HTTP_401 = ("the Codex turn failed: unexpected status 401 Unauthorized: Access denied, url: "
            "https://a-resource.example.test/openai/v1/responses")
HTTP_403 = ("the Codex turn failed: unexpected status 403 Forbidden: Permission denied., url: "
            "https://a-resource.example.test/openai/v1/responses")
HTTP_408 = ("the Codex turn failed: unexpected status 408 Request Timeout: The operation was timeout., url: "
            "https://a-resource.example.test/openai/v1/responses")
#: Azure's own text can say "timed out", and then step 2 files these two as ``timeout``.
HTTP_408_TIMED_OUT = HTTP_408.replace("The operation was timeout.", "The request timed out.")
HTTP_504 = HTTP_408_TIMED_OUT.replace("408 Request Timeout", "504 Gateway Timeout")
#: Codex prints the body of an HTTP 400 as it came, here on several lines, and no status.
HTTP_400 = ('the Codex turn failed: {\n  "error": {\n    "message": "max is not supported",\n'
            '    "type": "invalid_request_error"\n  }\n}')
#: One that refuses the content of the prompt, and one that says the server is overloaded (HTTP 503), without a status.
HTTP_400_PROMPT = ('the Codex turn failed: {"error": {"message": "Invalid prompt: your prompt was flagged as '
                   'potentially violating our usage policy.", "code": "invalid_prompt"}}')
AT_CAPACITY = "the Codex turn failed: Selected model is at capacity. Please try a different model."
NO_ROOM = "the Codex turn failed: Codex ran out of room in the model's context window."
BROKEN = "the Codex turn failed: Transport error: network error: error decoding response body"
FILTERED = "the Codex turn failed: Incomplete response returned, reason: content_filter"
RATE = "the Codex turn failed: exceeded retry limit, last status: 429 Too Many Requests"
NO_FILE = "needs_files=True but no deliverable files produced"
#: Two failures of our own code, without a category in any record: the runner raised, and step 2 refused a file name.
RUNNER_ERROR = "Executor error (codex_foundry): [Errno 28] No space left on device"
FILE_NAME = "deliverable filename is invalid or duplicated: 'out/.~lock.report.docx#'"


@dataclass(frozen=True)
class Try:
    """One attempt on the task at ``place`` in the list, or one refusal by our cost check."""

    place: int
    usd: str = "3.00000000"
    says: str | None = None                 # the words of a failure
    category: str | None = None             # what step 2 records for it
    basis: str | None = None                # default: settled, or settled_partial for a failure
    files: int = 1
    seconds: float = 600.0
    tokens: tuple[int, int, int] | None = (81_000, 1_143_000, 40_000)    # new input, cached input, output
    minute: float | None = None             # minutes after the start; default: when the attempts before it ended
    again: bool = False                     # step 2 tries the task again after this attempt
    refusal: str | None = None
    sub_agents: int = 0
    reroute: tuple[str, bool] | None = None     # another model's name, and whether it is the dated form
    answered: bool | None = None            # by the record; default: unless the words are those of a failure

    @property
    def task(self) -> str:
        return ORDER[self.place]

    @property
    def booked_on(self) -> str:
        basis = self.basis or ("settled" if self.says in (None, NO_FILE) else "settled_partial")
        return basis + ("_with_sub_agents" if self.sub_agents else "")

    @property
    def success(self) -> bool:
        return self.says in (None, NO_FILE) if self.answered is None else self.answered


def fails(place: int, says: str, category: str | None, **changes) -> Try:
    return Try(place, says=says, category=category, files=0, **{"usd": "7.00000000", **changes})


def refused_for_rate(place: int, **changes) -> Try:
    """Azure refused the first request: no tokens, and the whole reserve is booked."""
    return fails(place, RATE, "rate_limited", **{"usd": "48.00000000", "basis": "usage_unreported", "tokens": None,
                                                "seconds": 3.0, **changes})


def not_saved(place: int, **changes) -> Try:
    """The model answered, and step 2 then failed on the answer: its row has no time, no booking and no category."""
    return Try(place, says=FILE_NAME, files=0, **{"basis": "settled", "answered": True, **changes})


def not_started(place: int, code: str = "usd_ceiling_reached") -> Try:
    return Try(place, refusal=code, category=code, files=0, seconds=0.0)


@dataclass
class Made:
    """The files of a made-up run."""

    parts: list[list[Try]]

    def __post_init__(self) -> None:
        self.rows: list[list[dict]] = []
        spent, clock, tried = Decimal(0), START, {}
        for part in self.parts:
            rows = []
            for step in part:
                clock = clock + timedelta(seconds=step.seconds) if step.minute is None else START + timedelta(
                    minutes=step.minute)
                number = tried[step.task] = tried.get(step.task, 0) + 1
                row = {"task_id": step.task, "task_attempt": number, "at_utc": clock.isoformat(),
                       "admitted": step.refusal is None}
                if step.refusal is not None:
                    row["refusal"] = step.refusal
                else:
                    spent += Decimal(step.usd)
                    new, cached, output = step.tokens or (None, None, None)
                    row.update(
                        booked_usd=step.usd, basis=step.booked_on, spend_after_usd=f"{spent:.8f}",
                        success=step.success, error_category=step.category,
                        input_tokens=None if new is None else new + cached, cached_input_tokens=cached,
                        output_tokens=output, window_matches_request=True,
                        request_sizes={"sub_agent_items": step.sub_agents, "sub_agent_threads": step.sub_agents})
                    if step.reroute is not None:
                        name, dated = step.reroute
                        row["model_reroutes"] = {"count": 1, "unreadable": 0, "other_pairs": 0, "pairs": [
                            {"from_model": MODEL, "to_model": name, "reason": None, "count": 1,
                             "dated_form_of_requested": dated}]}
                rows.append(row)
            self.rows.append(rows)

    def spent(self, parts: int) -> Decimal:
        return sum((Decimal(row["booked_usd"]) for rows in self.rows[:parts] for row in rows if row["admitted"]),
                   Decimal(0))

    def log(self, part: int, *, run: str = RUN, closed: bool = True, gh: bool = True) -> str:
        """The job log of one part, as ``gh run view --log`` prints it."""
        lines = [(START.isoformat(), f"   [sol-batch] controls on for {run} (owner 2026-12-22 (\"보내\"))")]
        said = None
        for step, row in zip(self.parts[part], self.rows[part]):
            at, name = row["at_utc"], f"[sol-batch] {step.task[:8]} attempt {row['task_attempt']}"
            if said != step.task:
                lines.append((at, f"   [{step.place + 1}/45] {step.task} (Sector/Occupation)... "))
            said = step.task
            if step.refusal is not None:
                lines.append((at, f"      {name}: {step.refusal}; nothing was started ✗ {step.refusal}, mem=210MB"))
                continue
            line = booked_line(name, step.usd, step.booked_on, row["spend_after_usd"])
            if step.again:
                again = f"      ⏳ {step.category} — attempt {row['task_attempt'] + 1}/4 in 30s... "
                lines += [(at, line), (at, again)]
                continue
            end = (f"✓ ({step.seconds * 1000:.0f}ms, {step.files} files, mem=210MB)" if step.says is None else
                   f"✗ {step.says}, mem=210MB")
            lines += [(at, text) for text in f"{line}{end}".split("\n")]
        if closed:
            before, after = self.spent(part), self.spent(part + 1)
            attempts = sum(row["admitted"] for row in self.rows[part])
            lines.append((lines[-1][0], (
                f"      [sol-batch] leg closed: solve spend {after:.8f} (prior lineages 0.00000000, prior legs "
                f"{before:.8f}, this leg {after - before:.8f}); {475 - after:.8f} left under the 475 ceiling; "
                f"{attempts} attempts admitted, {len(self.rows[part]) - attempts} refused; window mismatch: no ")))
        prefix = "batch-run\tStep 2a: Run inference (condition_a)\t" if gh else ""
        return "".join(f"{prefix}{at[:19]}.1234567Z {text}\n" for at, text in lines)

    def record(self, part: int) -> dict:
        """One part's sol_batch_controls_condition_a.json, from the head of exp050's first one."""
        (path,) = RECORDS.glob("*/controls_records/exp050_astra_ext25.run-50541641769-*.json")
        header = json.loads(path.read_text("utf-8"))["header"]
        from_registry = _registry()
        before = self.spent(part)
        header.update(experiment_id=RUN, github={"run_id": PARTS[part], "run_attempt": "1"},
                      catalog={**header["catalog"], "sha256": from_registry.ASTRA62_CATALOG_SHA256})
        header["requested"] = {**header["requested"], "model": MODEL}
        header["registered_run"] = {"ordered_task_ids_sha256": from_registry.RUNS[RUN].ordered_task_ids_sha256}
        header["usd"] = {"ceiling": "475.00000000", "booking_basis": "astra62_list_20261222",
                         "prior_legs_spend_usd": f"{before:.8f}",
                         "prior_leg_tasks": sorted({row["task_id"] for rows in self.rows[:part] for row in rows
                                                    if row["admitted"]})}
        admitted = sum(row["admitted"] for row in self.rows[part])
        return {"schema": "sol-batch-controls-v1", "header": header, "attempts": self.rows[part], "summary": {
            "prior_lineage_spend_usd": "0.00000000", "prior_legs_spend_usd": f"{before:.8f}",
            "this_leg_spend_usd": f"{self.spent(part + 1) - before:.8f}",
            "solve_spend_usd": f"{self.spent(part + 1):.8f}", "attempts_admitted": admitted,
            "attempts_refused": len(self.rows[part]) - admitted, "window_mismatch": False}}

    def _finished(self, parts: int) -> dict[str, tuple[int, Try, Decimal]]:
        """Each task's part, last attempt and booked dollars, over the first ``parts`` parts."""
        last: dict[str, tuple[int, Try, Decimal]] = {}
        for number, part in enumerate(self.parts[:parts]):
            for step in part:
                booked = last.get(step.task, (0, step, Decimal(0)))[2]
                last[step.task] = (number, step, booked + (Decimal(step.usd) if step.refusal is None else 0))
        return last

    def _row(self, number: int, step: Try, booked: Decimal) -> dict:
        row = {"task_id": step.task, "status": "success" if step.says is None and step.refusal is None else "error",
               "deliverable_files": [f"deliverable_files/{step.task}/answer-{n}.docx" for n in range(step.files)],
               "latency_ms": step.seconds * 1000, "observability": {
                   "runner_evidence": {"observation": {"run_id": PARTS[number], "run_attempt": "1"}},
                   "budget_metrics": {"conservative_cost_usd": float(booked), "usage_complete": True}}}
        if step.category is not None:
            row["observability"]["error_category"] = step.category
        elif step.says not in (None, NO_FILE):           # our own code failed: step 2 has no word of the machine
            del row["observability"]["runner_evidence"]
            if step.success:
                row.update(latency_ms=None, observability={"preprocessors": []})
        return row

    def progress(self, parts: int) -> dict:
        """The work saved after ``parts`` parts: every task, the ones to come as pending."""
        finished, results = self._finished(parts), []
        for task in ORDER:
            if task not in finished:
                results.append({"task_id": task, "status": "pending", "error": "wall_timeout"})
                continue
            row = self._row(*finished[task])
            counts = finished[task][1].tokens if finished[task][1].refusal is None else None
            row["problem_solving_cost"] = {"model_calls": 1, "usage": {} if counts is None else {
                "input_tokens": counts[0] + counts[1], "cached_input_tokens": counts[1], "output_tokens": counts[2]}}
            results.append(row)
        return {"schema_version": "step2-progress-v2", "experiment_id": RUN, "ordered_task_ids": ORDER,
                "results": results}

    def self_report(self) -> dict:
        """The published answers. As in December, only the last part's tasks keep their token counts."""
        rows, finished = self.progress(len(self.parts))["results"], self._finished(len(self.parts))
        for row in rows:
            if finished[row["task_id"]][0] != len(self.parts) - 1:
                row["problem_solving_cost"] = {"model_calls": 0, "usage": {}, "status": "not_run"}
        return {"meta": {"experiment_id": RUN, "ordered_task_ids": ORDER}, "task_results": rows}


def booked_line(name: str, usd: str, basis: str, spent: str) -> str:
    """What sol_batch_controls prints after an attempt."""
    return (f"      {name}: booked {usd} ({basis}); app-server window 1000000; last request input tokens 62670; tier "
            f"short at 62670; solve spend {spent} ")


def _registry():
    import importlib
    import sys

    if str(REPO_ROOT / "batch-runner") not in sys.path:
        sys.path.append(str(REPO_ROOT / "batch-runner"))
    return importlib.import_module("sol_batch_controls")


def write(path: Path, value: dict | str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value if isinstance(value, str) else json.dumps(value, ensure_ascii=False), encoding="utf-8")
    return path


def look_up(place: int, verdict: str, says: str, part: int = 0, **changes: str) -> dict[str, str]:
    """An entry of docs/astra-lost-tasks.json for a made-up loss, without the address."""
    says = " ".join(says.split(", url: ")[0].split())
    return {"experiment_id": RUN, "task_id": ORDER[place], "verdict": verdict, "run_id": PARTS[part],
            "logged_at": "2027-01-05T01:10:00Z",
            "log_line": f"[sol-batch] {ORDER[place][:8]} attempt 1: booked 7.00000000 ✗ {says}, mem=210MB", **changes}


def write_list(root: Path, *entries: dict[str, str]) -> None:
    write(root / "docs/astra-lost-tasks.json", {"schema_version": "astra-lost-tasks-v1", "tasks": list(entries)})


def tree(root: Path) -> Path:
    """A repository of links to the real one, with an empty list of lost tasks and room for another grade.

    The record of the real exp060 stays out: here the run is made up. Of December's four runs it has the grades that
    exp060 was compared with, by name. So a second grade of one of them changes no test.
    """
    records = root / RECORDS.relative_to(REPO_ROOT)
    records.mkdir(parents=True)
    for name in ("experiments", "grading_configs"):
        (root / "batch-runner" / name).symlink_to(REPO_ROOT / "batch-runner" / name)
    for folder in RECORDS.iterdir():
        if folder.is_dir() and not any(folder.glob(f"*/{RUN}.*")):
            (records / folder.name).symlink_to(folder)
    grades = root / "data/grades"
    grades.mkdir(parents=True)
    compared = json.loads((RECORDS / "astra62_head45_readout_20261224/comparison.json").read_text("utf-8"))["sides"]
    for name in (run["grade"] for side in compared for run in side["runs"] if run["run"] != RUN):
        (grades / name).symlink_to(REPO_ROOT / "data/grades" / name)
    write_list(root)
    return root
