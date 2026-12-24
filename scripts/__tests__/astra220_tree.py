"""A made-up gpt-6-astra 220 for tests: five runs with the registered task lists, filled from Sol's rows.

Nothing here is a gpt-6-astra result. The task lists are the registered ones
(``batch-runner/experiments/``); every row and every score is the committed
Sol 220's (exp042) for the same task, with the score moved by a fixed step so
that a comparison has something to compare, and with a few tasks taken away
from their first attempt the way Azure, our own limit or the content filter
takes them. ``build`` writes a small repository tree that
``scripts/compose_full220.py`` and ``scripts/sol_stage_readout.py`` read like
the real one; ``register`` puts the made-up retry run in the registered one's
place for the length of a test.
"""
from __future__ import annotations

import dataclasses
import json
from dataclasses import dataclass
from decimal import Decimal
from functools import lru_cache
from pathlib import Path
from types import MappingProxyType

import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]
RECORD = "batch-runner/docs/run_records/astra220_made_up"
COMPOSED_ID = "exp059_astra_full220"
FIRST = ("exp048_astra_head20", "exp050_astra_ext25", "exp052_astra_rest88", "exp053_astra_rest87")
#: The retry run's own name. Its registered twelve tasks are not used here: each test's losses decide what it retries.
RETRY = "exp056_astra_retry"
SOL = "exp042_sol_full220"
SOL_RECORD = "batch-runner/docs/run_records/sol220_readout_20261128"
#: P2's readout, whose panel regrade measured the judge's drift since November.
P2_READOUT = "batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout.json"
TENANT = "tenant_observed_20261126"
RUBRIC = "11e7900cdcac61bc4daf59e65feb238acda98fbf"
RENDERER = {"libreoffice_binary": "soffice", "libreoffice_version": "LibreOffice 24.2.7.2", "pymupdf_version": "2.1"}
SOURCE_HASH = "5" * 64
#: The per-turn limit of every run here (execution.timeout in the experiment files), in milliseconds.
OWN_LIMIT_MS = 1_800_000


@dataclass(frozen=True)
class Made:
    """One made-up run: the dataset revision its grade names, the GitHub runs that solved and graded it, its day."""

    revision: str
    solver: str
    writer: str
    date: str
    duration: str


RUNS = {
    "exp048_astra_head20": Made("48" * 20, "48000000001", "48000000002", "2026-12-18", "232m 43s"),
    "exp050_astra_ext25": Made("50" * 20, "50000000001", "50000000002", "2026-12-19", "295m 42s"),
    "exp052_astra_rest88": Made("52" * 20, "50818404897", "52000000002", "2026-12-21", "1200m 1s"),
    "exp053_astra_rest87": Made("53" * 20, "53000000001", "53000000002", "2026-12-22", "1100m 59s"),
    RETRY: Made("56" * 20, "56000000001", "56000000002", "2026-12-24", "150m 0s"),
}
#: Tasks a first attempt loses: (step 2's error category, how long the turn ran in milliseconds).
LOST = {
    "exp048_astra_head20": {"be830ca0": ("transport_error", 570_200)},
    "exp050_astra_ext25": {"61f546a8": ("transport_error", 1_092_431)},
    "exp052_astra_rest88": {
        "99ac6944": ("transport_error", 297_000),
        "24d1e93f": ("turn_failed", 641_000),
        "d025a41c": ("timeout", OWN_LIMIT_MS + 900),
    },
    "exp053_astra_rest87": {"74d6e8b0": ("content_filtered", 95_000)},
}
#: The two causes a retry may replace, by the category step 2 files them under.
RETRIED = ("transport_error", "turn_failed")


def tasks_of(experiment_id: str) -> list[str]:
    """A registered run's task list, from its experiment file."""
    path = REPO_ROOT / "batch-runner/experiments" / f"{experiment_id}.yaml"
    return yaml.safe_load(path.read_text(encoding="utf-8"))["data"]["filter"]["task_ids"]


@lru_cache(maxsize=1)
def _sol() -> tuple[dict[str, dict], dict[str, dict]]:
    """Sol's 220 report rows and grade rows by task, each from the part exp042 uses."""
    payload = json.loads((REPO_ROOT / f"batch-runner/results/{SOL}/report/report_data.json").read_text("utf-8"))
    reports = {row["task_id"]: row for row in payload["task_results"]}
    grades: dict[str, dict] = {}
    for part in payload["meta"]["parts"]:
        grade = json.loads((REPO_ROOT / "data/grades" / f"{part['grade_id']}.json").read_text("utf-8"))
        for task in grade["tasks"]:
            if reports[task["task_id"]]["part"] == part["experiment_id"]:
                grades[task["task_id"]] = task
    return reports, grades


def lost_by_default() -> dict[str, dict[str, tuple[str, int]]]:
    return {run: dict(tasks) for run, tasks in LOST.items()}


def retried_tasks(lost: dict[str, dict[str, tuple[str, int]]], also: tuple[str, ...] = ()) -> list[str]:
    """The tasks one retry round takes, in the first attempts' order; ``also`` adds short ids."""
    wanted = {short for tasks in lost.values() for short, (category, _ms) in tasks.items() if category in RETRIED}
    wanted |= set(also)
    return [task for run in FIRST for task in tasks_of(run) if task[:8] in wanted]


def _report_row(task_id: str, run: str, lost: tuple[str, int] | None) -> dict:
    row = json.loads(json.dumps(_sol()[0][task_id]))
    del row["part"]
    made = RUNS[run]
    row["observability"]["runner_evidence"]["observation"].update(run_id=made.solver, run_attempt="1")
    row["observability"]["budget_metrics"]["conservative_cost_usd"] = 4.75
    if lost is None:
        return row
    category, milliseconds = lost
    blank = next(r for r in _sol()[0].values() if r["status"] == "error")["problem_solving_cost"]
    row.update(status="error", files_count=0, deliverable_files=[], deliverable_summary="", latency_ms=milliseconds,
               problem_solving_cost=json.loads(json.dumps(blank)))
    row["observability"]["error_category"] = category
    return row


def _grade_row(index: int, task_id: str, lost: bool) -> dict:
    source = _sol()[1][task_id]
    row = {key: source.get(key) for key in (
        "task_id", "sector", "occupation", "pct", "pct_full_denominator", "error", "selection_rule",
        "selection_error", "judge_call_count", "score_excluded_items", "grading_wall_time_ms")}
    row["items"] = [{"tools_used": item.get("tools_used"), "score_excluded": item.get("score_excluded")}
                    for item in source.get("items") or []]
    if lost:
        row.update(error="no_deliverables", pct=0.0, pct_full_denominator=0.0, judge_call_count=0, items=[],
                   score_excluded_items=0, selection_rule=None, selection_error=None, grading_wall_time_ms=0)
    elif not row["error"]:
        # A fixed step up or down, so that the two models' scores differ.
        step = 1.25 if index % 3 else -2.5
        for key in ("pct", "pct_full_denominator"):
            row[key] = round(min(100.0, max(0.0, row[key] + step)), 2)
    return row


def report_of(builder, run: str, tasks: list[str], lost: dict[str, tuple[str, int]]) -> dict:
    """The run's self_report.json, its figures counted by the builder's own step 6 rules."""
    made = RUNS[run]
    template = REPO_ROOT / SOL_RECORD / "self_reports/exp037_sol_first25.self_report.json"
    template = json.loads(template.read_text("utf-8"))
    rows = [_report_row(task, run, lost.get(task[:8])) for task in tasks]
    needs, succeeded, failed = builder.file_counts(rows)
    return {
        **template,
        "meta": {**template["meta"], "experiment_id": run, "experiment_name": f"made up: {run}",
                 "model": "gpt-6-astra", "date": made.date, "duration": made.duration,
                 "source_repo_id": f"HyeonSang/{run}", "publication_generation": f"{run}:{made.solver}:1",
                 "ordered_task_ids": list(tasks)},
        "summary": builder.compute_summary(rows),
        "sector_breakdown": builder.compute_sector_breakdown(rows),
        "task_results": rows,
        "error_tasks": [{"task_id": r["task_id"], "sector": r["sector"], "occupation": r["occupation"],
                         "error_code": "task_execution_error", "error_type": "TaskExecutionError"}
                        for r in rows if r["status"] == "error"],
        "cost_summary": builder.compose_cost_summary(rows),
        "file_generation": {**template["file_generation"], "needs_files_total": needs, "files_succeeded": succeeded,
                            "files_failed": failed},
    }


def grade_of(run: str, tasks: list[str], lost: dict[str, tuple[str, int]]) -> dict:
    made = RUNS[run]
    return {
        "schema_version": "1.4", "run_status": "final", "experiment_id": run, "inference_model": "gpt-6-astra",
        "source_inference_repo_id": f"HyeonSang/{run}", "source_inference_revision": made.revision,
        "judge": {"model": "gpt-5.6-sol", "reasoning_effort": "max", "config_name": f"{run[:6]}_v2_sol_max",
                  "perception": {"audio": {"model": "gpt-audio-1.5"}}},
        "prompt": {"version": "v2.2"}, "rubric": {"commit_sha": RUBRIC}, "grader_source_hash": SOURCE_HASH,
        "renderer_fingerprint": RENDERER, "graded_at": f"{made.date}T12:00:00Z",
        "runner_evidence": {"observation": {"run_id": made.writer, "run_attempt": "1"}},
        "tasks": [_grade_row(index, task, task[:8] in lost) for index, task in enumerate(tasks)],
    }


def grade_name(run: str) -> str:
    return (f"{run}__judge_gpt-5_6-sol__{run[:6]}_v2_sol_max__cfg_0__rubric_{RUBRIC}"
            f"__inference_{RUNS[run].revision}__src_0__v2.2.json")


def write_json(path: Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")


def _write_journal(root: Path, run: str, grade: dict, rates_sha256: str) -> None:
    """The combined USD journal of the run that wrote ``grade``: half a dollar for each judged task."""
    lines = [{"event": "open", "schema": "sol-batch-grading-journal-v1", "experiment_id": run,
              "config_name": f"{run[:6]}_v2_sol_max", "booking_basis": TENANT, "booking_rates_sha256": rates_sha256}]
    for index, task in enumerate(task for task in grade["tasks"] if not task["error"]):
        lines += [{"event": "reserve", "ticket": f"g{index}", "task_id": task["task_id"], "reserve_usd": "1.00000000"},
                  {"event": "settle", "ticket": f"g{index}", "spent_usd": "0.50000000"}]
    path = root / "data/grades/_combined_usd" / run / f"run-{RUNS[run].writer}-1.combined_usd.jsonl"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps({**line, "seq": seq}) + "\n" for seq, line in enumerate(lines)), "utf-8")


def looked_up(run: str, task_id: str, **changes: str) -> dict[str, str]:
    """One entry of docs/astra-lost-tasks.json for a made-up loss."""
    return {"experiment_id": run, "task_id": task_id, "verdict": "azure_fault", "run_id": RUNS[run].solver,
            "logged_at": f"{RUNS[run].date}T10:00:00Z",
            "log_line": f"[sol-batch] {task_id[:8]} attempt 1: booked 1.00 ✗ the Codex turn failed: We're currently "
                        "experiencing high demand", **changes}


def write_look_ups(root: Path, *entries: dict[str, str], **document: str) -> None:
    write_json(root / "docs/astra-lost-tasks.json",
               {"schema_version": "astra-lost-tasks-v1", "tasks": list(entries), **document})


def _link(root: Path, relative: str) -> None:
    target = root / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.symlink_to(REPO_ROOT / relative)


def build(root: Path, builder, *, lost: dict[str, dict[str, tuple[str, int]]] | None = None,
          retried: list[str] | None = None) -> Path:
    """The tree: five runs' grades, journals and reports, and the committed Sol 220 beside them.

    The builder's ``write_readouts`` comes next, with the retry run registered (``register``).
    """
    controls = builder._readout_tool()._batch_runner_module("sol_batch_controls")
    lost = lost_by_default() if lost is None else lost
    retried = retried_tasks(lost) if retried is None else retried
    for run in (*FIRST, RETRY):
        tasks, gone = (retried, {}) if run == RETRY else (tasks_of(run), lost[run])
        grade = grade_of(run, tasks, gone)
        write_json(root / "data/grades" / grade_name(run), grade)
        write_json(root / RECORD / "self_reports" / f"{run}.self_report.json", report_of(builder, run, tasks, gone))
        _write_journal(root, run, grade, controls.booking_source_sha256(TENANT))
        config = REPO_ROOT / "batch-runner/grading_configs" / f"{run[:6]}_v2_sol_max.yaml"
        text = (config if config.is_file() else config.with_name("exp053_v2_sol_max.yaml")).read_text("utf-8")
        copy = root / "batch-runner/grading_configs" / f"{run[:6]}_v2_sol_max.yaml"
        copy.parent.mkdir(parents=True, exist_ok=True)
        copy.write_text(text.replace("exp053", run[:6]) if not config.is_file() else text, encoding="utf-8")
    write_look_ups(root, *(looked_up(run, task) for run in FIRST for task in tasks_of(run)
                           if lost[run].get(task[:8], ("",))[0] == "turn_failed"))
    for run in FIRST:
        _link(root, f"batch-runner/experiments/{run}.yaml")
    _link(root, "batch-runner/experiments/execution_envelope")
    _link(root, str(Path(P2_READOUT).parent))
    # exp042, published: its parts file, grades, record and leaderboard payload.
    spec = json.loads((REPO_ROOT / f"data/grades/_composite/{SOL}.json").read_text("utf-8"))
    for relative in (f"data/grades/_composite/{SOL}.json", SOL_RECORD, f"batch-runner/results/{SOL}",
                     *(f"data/grades/{part['grade_id']}.json" for part in spec["parts"])):
        _link(root, relative)
    return root


def register(monkeypatch, builder, tasks: list[str]) -> None:
    """Put the made-up retry run in the registered one's place, and answer step 8's source hash with the grades' own."""
    readout = builder._readout_tool()
    controls = readout._batch_runner_module("sol_batch_controls")
    grading = readout._batch_runner_module("sol_batch_grading")
    run = dataclasses.replace(
        controls.RUNS["exp053_astra_rest87"], experiment_id=RETRY, grading_config_name=f"{RETRY[:6]}_v2_sol_max",
        task_count=len(tasks), ordered_task_ids_sha256=controls.ordered_task_ids_sha256(tasks),
        approval="test: a made-up retry run", ceiling_usd=Decimal("200"), grading_reserve_usd=Decimal("70"))
    twin = dataclasses.replace(grading.EXP053_ASTRA_REST87, experiment_id=RETRY,
                               config_name=run.grading_config_name, ceiling_usd=run.ceiling_usd,
                               approved="test: a made-up retry run")
    monkeypatch.setattr(controls, "RUNS", MappingProxyType({**controls.RUNS, RETRY: run}))
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        entry for entry in grading.APPROVALS if entry.experiment_id != RETRY) + (twin,))
    monkeypatch.setattr(readout._batch_runner_module("step8_grade"), "compute_grader_source_hash",
                        lambda relative, config, batch_root=None: SOURCE_HASH)
