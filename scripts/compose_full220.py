#!/usr/bin/env python3
"""Compose one dashboard entry for a model's 220 tasks from the runs that solved them.

A composition is not a run. Nothing here calls a model, reads a credential or
writes to HuggingFace. It takes the names of published runs, the first
attempts and the one retry run, and writes two files:

    batch-runner/results/<id>/report/report_data.json   (the leaderboard entry)
    data/grades/_composite/<id>.json                     (the grade card's parts file)

    python -I scripts/compose_full220.py exp059_astra_full220 \\
        --first exp048_astra_head20 exp050_astra_ext25 exp052_astra_rest88 exp053_astra_rest87 \\
        --retry exp056_astra_retry \\
        --record batch-runner/docs/run_records/astra220_readout_<date>

    python -I scripts/compose_full220.py --check   # rebuild every committed composite, write nothing

Everything else about a run is read from what is already published: its task
list, model and grading config from ``sol_batch_controls.RUNS``, its grade
from ``data/grades/``, its dataset revision from that grade, and its rows from
the ``self_report.json`` of that revision, copied byte for byte into
``<record>/self_reports/``. The record also holds the two readouts
``scripts/sol_stage_readout.py`` wrote over the same runs,
``first_attempt.json`` and ``with_retry.json``.

It refuses, naming every problem it finds, unless each run is registered and
has one final grade under its own config, judged by gpt-5.6-sol at max, of its
whole registered task list; unless the first attempts hold each of the 220
tasks exactly once; and unless the retry run replaces every row it may and
nothing else. A retry part's row replaces an earlier part's row only when the
readout calls that row a zero a retry may replace
(``sol_stage_readout.RETRY_REPLACES``). The composed rows are checked row by
row against the readouts and the grades, so the three cannot drift apart
without failing.

Which rows each figure counts:

* per-task figures (summary, sector breakdown, error tasks, file generation)
  count the 220 rows after the overlay, recounted with step 6's own rules
  (``step6_report._compute_summary`` / ``_compute_sector_breakdown``), never by
  adding the parts' figures;
* run totals count every run: ``meta.duration`` is the sum of their wall
  times, and the cost receipts (``build_cost_summaries``) cover every attempt
  row, the superseded first attempts included, so a failed attempt that
  consumed tokens does not disappear from the record.

Receipts are projected with ``batch-runner/core/cost_projection.py``. A change
to that module's rules fails ``scripts/__tests__/test_compose_full220.py`` on
purpose: regenerate and say so in the CHANGELOG, or keep the committed payload
and record why.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib
import importlib.util
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, fields
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]
BUILDER = "scripts/compose_full220.py"
GRADES = "data/grades"
SPECS = f"{GRADES}/_composite"
CATALOG = "batch-runner/experiments/execution_envelope/gdpval_task_catalog.json"
HF_USER = "HyeonSang"
#: Every part's judge. A score from another one is another measurement.
JUDGE_MODEL = "gpt-5.6-sol"
JUDGE_EFFORT = "max"
#: How a model is written in an entry's name; any other model keeps its slug.
MODEL_NAMES = {"gpt-5.6-sol": "GPT-5.6 Sol", "gpt-6-astra": "GPT-6 Astra"}
NUMBER_WORDS = {3: "three", 4: "four", 5: "five", 6: "six"}
FILE_RULE = ("first-attempt counts, then each retry part's file-requiring task moves from failed to "
             "succeeded when the retry delivered; recounted from the 220 rows")
ZERO_RECOVERY = {
    "reflection": {"tasks_with_reflection": 0, "avg_attempts": 0, "per_attempt_avg_score": {},
                   "improved": 0, "no_change": 0, "degraded": 0},
    "resume_rounds": {"rounds_used": 0, "per_round": {}},
}
CORPUS_FIELDS = ("policy_caveat", "active_policy", "policy_counts", "confidence_distribution")
FILE_FIELDS = ("needs_files_total", "files_succeeded", "files_failed")
#: The additive counts of a cost summary: the composed one must equal the parts' sum.
ADDITIVE_COST_COUNTS = ("total_tasks", "receipt_tasks", "measured_tasks", "complete_tasks", "partial_tasks",
                        "unavailable_tasks", "not_run_tasks", "failed_task_count", "failed_measured_tasks",
                        "successful_deliverables")
COST_FIELDS = ("problem_solving_cost", "grading_cost")
#: ``<record>/`` files, in the order the readout is made.
READOUTS = ("first_attempt.json", "with_retry.json")

_HEX40 = re.compile(r"[0-9a-f]{40}")
_INFERENCE_IN_NAME = re.compile(r"__inference_([0-9a-f]{40})__")


@dataclass(frozen=True)
class Composition:
    """One composed entry, named by its runs."""

    composed_id: str
    first_attempt: tuple[str, ...]
    retry: str
    #: The record's folder, from the repository root; its narrative is ``<record>.md``.
    record: str
    #: The script the two files name as their builder.
    builder: str = BUILDER

    @property
    def runs(self) -> tuple[str, ...]:
        return (*self.first_attempt, self.retry)

    @property
    def inputs(self) -> str:
        return f"{self.record}/self_reports"

    @property
    def payload(self) -> str:
        return f"batch-runner/results/{self.composed_id}/report/report_data.json"

    @property
    def grade_spec(self) -> str:
        return f"{SPECS}/{self.composed_id}.json"


@dataclass(frozen=True)
class Part:
    """One run of a composition, pinned to the bytes it was read at."""

    experiment_id: str
    role: str                # "first_attempt" | "retry"
    revision: str            # the dataset revision its grade names
    self_report_sha256: str
    grade_id: str            # top-level data/grades stem
    grade_sha256: str


@dataclass(frozen=True)
class Run:
    """A part with the two files read for it."""

    part: Part
    report: dict
    grade: dict


def load_script(name: str):
    """A module of the root ``scripts/`` folder, loaded by path: under ``python -I`` that folder is not importable."""
    key = f"_compose_full220_{name}"
    if key not in sys.modules:
        spec = importlib.util.spec_from_file_location(key, REPO_ROOT / "scripts" / f"{name}.py")
        module = importlib.util.module_from_spec(spec)
        # Its dataclasses resolve their (postponed) annotations through sys.modules.
        sys.modules[key] = module
        spec.loader.exec_module(module)
    return sys.modules[key]


def _readout_tool():
    """scripts/sol_stage_readout.py: the registries, the cause table and the retry rule."""
    return load_script("sol_stage_readout")


def _cost_projection():
    """batch-runner/core/cost_projection.py (stdlib only), loaded the way sol_stage_readout loads batch-runner."""
    path = str(REPO_ROOT / "batch-runner")
    if path not in sys.path:
        sys.path.append(path)
    return importlib.import_module("core.cost_projection")


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _refuse(where: str, expected: Any, actual: Any) -> None:
    raise SystemExit(f"{where}: expected {str(expected)[:80]}, found {str(actual)[:80]}")


def serialize(obj: Any) -> bytes:
    return (json.dumps(obj, indent=2, ensure_ascii=False, allow_nan=False) + "\n").encode("utf-8")


def _short(experiment_id: str) -> str:
    """``exp039_sol_next98`` -> ``exp039``."""
    return re.match(r"exp\d+[a-z]*|", experiment_id).group() or experiment_id


# --------------------------------------------------------------------------- the runs

def _grade_problems(run: Any, model: str, grade: dict, path: Path) -> list[str]:
    """Why this file is not ``run``'s final gpt-5.6-sol grade under its own config; empty when it is."""
    tasks = [task.get("task_id") for task in grade.get("tasks") or []]
    status = grade.get("run_status")
    if status != "final":
        return [f"its grade is {status}, not final ({len(tasks)} of {run.task_count} tasks): {path.name}"]
    judge = grade.get("judge") or {}
    revision = grade.get("source_inference_revision")
    problems = []
    if grade.get("experiment_id") != run.experiment_id:
        problems.append(f"its grade file grades {grade.get('experiment_id')}")
    if judge.get("config_name") != run.grading_config_name:
        problems.append(f"it was graded under config {judge.get('config_name')}, not {run.grading_config_name}")
    if (judge.get("model"), judge.get("reasoning_effort")) != (JUDGE_MODEL, JUDGE_EFFORT):
        problems.append(f"it was judged by {judge.get('model')} at {judge.get('reasoning_effort')}, "
                        f"not by {JUDGE_MODEL} at {JUDGE_EFFORT}")
    if grade.get("inference_model") != model:
        problems.append(f"its grade grades {grade.get('inference_model')}'s answers, not {model}'s")
    if not isinstance(revision, str) or not _HEX40.fullmatch(revision) \
            or _INFERENCE_IN_NAME.findall(path.name) != [revision]:
        problems.append(f"its grade names dataset revision {revision}, which its file name does not")
    problems += _task_list_problems("its grade", run, tasks)
    return problems


def _task_list_problems(what: str, run: Any, tasks: list[str]) -> list[str]:
    """Whether ``tasks`` is the run's registered list, in order (sol_batch_controls.RUNS holds its digest)."""
    repeated = sorted(str(task) for task, count in Counter(tasks).items() if count > 1)
    if repeated:
        return [f"{what} holds {repeated[0]} more than once"]
    controls = _readout_tool()._batch_runner_module("sol_batch_controls")
    if len(tasks) != run.task_count or controls.ordered_task_ids_sha256(tasks) != run.ordered_task_ids_sha256:
        return [f"{what} does not hold its {run.task_count} registered tasks in order (it has {len(tasks)})"]
    return []


def _read_run(name: str, role: str, repo_root: Path, inputs_dir: Path) -> tuple[Run | None, list[str]]:
    """One run's part, report and grade, or what is missing or wrong about them."""
    readout = _readout_tool()
    controls = readout._batch_runner_module("sol_batch_controls")
    run = controls.registered_run(name)
    if run is None:
        return None, ["it is not registered in sol_batch_controls.RUNS"]
    model = getattr(controls.profile_for_model(run.model), "slug", run.model)
    paths = sorted((repo_root / GRADES).glob(f"{name}__*.json"))
    if len(paths) != 1:
        return None, ["it has no grade in data/grades" if not paths else
                      f"it has {len(paths)} grades in data/grades, and a composition reads one: "
                      + ", ".join(path.name for path in paths)]
    grade_path = paths[0]
    grade_bytes = grade_path.read_bytes()
    grade = json.loads(grade_bytes)
    problems = _grade_problems(run, model, grade, grade_path)
    report_path = inputs_dir / f"{name}.self_report.json"
    if not report_path.is_file():
        return None, problems + [f"its self_report.json is not in {inputs_dir}"]
    report_bytes = report_path.read_bytes()
    report = json.loads(report_bytes)
    meta = report.get("meta") or {}
    rows = [row.get("task_id") for row in report.get("task_results") or []]
    if meta.get("experiment_id") != name:
        problems.append(f"its self_report.json is {meta.get('experiment_id')}'s")
    if rows != meta.get("ordered_task_ids"):
        problems.append("its self_report.json does not list its rows in meta.ordered_task_ids' order")
    problems += _task_list_problems("its self_report.json", run, rows)
    if problems:
        return None, problems
    part = Part(name, role, grade["source_inference_revision"], _sha256(report_bytes), grade_path.stem,
                _sha256(grade_bytes))
    return Run(part, report, grade), []


def _coverage_problems(first: list[Run], repo_root: Path) -> list[str]:
    """Whether the first attempts hold each of the catalogue's 220 tasks exactly once."""
    catalog = json.loads((repo_root / CATALOG).read_text(encoding="utf-8"))
    corpus = [task["task_id"] for task in catalog["tasks"]]
    holders = defaultdict(list)
    for run in first:
        for task_id in run.report["meta"]["ordered_task_ids"]:
            holders[task_id].append(run.part.experiment_id)
    problems = [f"{task_id} is in {' and '.join(names)}; a composition counts every task once"
                for task_id, names in holders.items() if len(names) > 1]
    missing = [task_id for task_id in corpus if task_id not in holders]
    if missing:
        problems.append(f"its first attempts leave out {len(missing)} of the {len(corpus)} tasks, "
                        f"{missing[0]} among them")
    problems += [f"{task_id} is not one of the {len(corpus)} tasks" for task_id in holders if task_id not in corpus]
    return problems


def load(composition: Composition, repo_root: Path = REPO_ROOT, inputs_dir: Path | None = None,
         pins: tuple[Part, ...] = ()) -> dict[str, Run]:
    """The composition's runs, in order. Refuses with every problem at once, so one call says what is still missing.

    ``pins`` are parts a caller already knows (exp042's): each must be what was read.
    """
    repo_root = Path(repo_root)
    inputs_dir = Path(inputs_dir) if inputs_dir is not None else repo_root / composition.inputs
    runs: dict[str, Run] = {}
    problems: list[str] = []
    if len(set(composition.runs)) != len(composition.runs):
        problems.append("a run is named twice")
    for name in composition.runs:
        role = "retry" if name == composition.retry else "first_attempt"
        run, found = _read_run(name, role, repo_root, inputs_dir)
        problems += [f"{name}: {problem}" for problem in found]
        if run is not None:
            runs[name] = run
    if not problems:
        problems = _coverage_problems([runs[name] for name in composition.first_attempt], repo_root)
    if problems:
        raise SystemExit(f"{composition.composed_id} cannot be composed:\n"
                         + "\n".join(f"  - {problem}" for problem in problems))
    for pin in pins:
        for field in fields(Part):
            pinned, found = getattr(pin, field.name), getattr(runs[pin.experiment_id].part, field.name)
            if pinned != found:
                _refuse(f"{pin.experiment_id} {field.name}", pinned, found)
    _check_reports(runs)
    return runs


def _check_reports(runs: dict[str, Run]) -> None:
    """What the parts' reports must share, and what this composition has no rule for."""
    first = next(iter(runs.values())).report
    for name, run in runs.items():
        report = run.report
        for key in ("model", "execution_mode", "condition_name", "report_scope"):
            if report["meta"][key] != first["meta"][key]:
                _refuse(f"{name} meta.{key}", first["meta"][key], report["meta"][key])
        fg = report["file_generation"]
        for key in CORPUS_FIELDS:
            if fg.get(key) != first["file_generation"].get(key):
                _refuse(f"{name} file_generation.{key}", first["file_generation"].get(key), fg.get(key))
        if fg.get("files_absent") != 0 or fg.get("dummy_files_created") != 0 \
                or fg.get("dummy_task_ids") != [] or fg.get("absent_task_ids") != []:
            raise SystemExit(f"{name}: no composition rule for a non-zero absent or dummy file count")
        if report.get("recovery_stats") != ZERO_RECOVERY:
            raise SystemExit(f"{name}: no composition rule for a non-zero recovery_stats")


def read_readouts(composition: Composition, repo_root: Path = REPO_ROOT,
                  sha256: tuple[str, str] | None = None) -> tuple[dict, dict]:
    """(first_attempt, with_retry), the two readouts of the record; ``sha256`` pins their bytes."""
    out = []
    for index, name in enumerate(READOUTS):
        path = Path(repo_root) / composition.record / name
        if not path.is_file():
            raise SystemExit(f"{path} is missing: run scripts/sol_stage_readout.py over the same runs first")
        raw = path.read_bytes()
        if sha256 is not None and _sha256(raw) != sha256[index]:
            _refuse(f"{path} sha256", sha256[index], _sha256(raw))
        out.append(json.loads(raw))
    return out[0], out[1]


# --------------------------------------------------------------------------- step 6's rules

def compute_summary(rows: list[dict]) -> dict:
    """step6_report._compute_summary, rule for rule."""
    total = len(rows)
    success_count = sum(1 for r in rows if r.get("status") == "success")
    error_count = sum(1 for r in rows if r.get("status") == "error")
    retried_count = sum(1 for r in rows if r.get("retried", False))
    scores = [r["qa_score"] for r in rows if r.get("qa_score") is not None]
    latencies = [r["latency_ms"] for r in rows if r.get("latency_ms")]
    return {
        "total_tasks": total,
        "success_count": success_count,
        "success_rate_pct": round(success_count / total * 100, 1) if total else 0.0,
        "error_count": error_count,
        "retried_count": retried_count,
        "avg_qa_score": round(sum(scores) / len(scores), 2) if scores else None,
        "min_qa_score": min(scores) if scores else None,
        "max_qa_score": max(scores) if scores else None,
        "avg_latency_ms": round(sum(latencies) / len(latencies)) if latencies else None,
        "max_latency_ms": round(max(latencies)) if latencies else None,
        "total_latency_ms": round(sum(latencies)) if latencies else None,
    }


def compute_sector_breakdown(rows: list[dict]) -> list[dict]:
    """step6_report._compute_sector_breakdown, rule for rule."""
    buckets: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"total": 0, "success": 0, "scores": [], "latencies": []}
    )
    for r in rows:
        sector = r.get("sector") or "Unknown"
        buckets[sector]["total"] += 1
        if r.get("status") == "success":
            buckets[sector]["success"] += 1
        if r.get("qa_score") is not None:
            buckets[sector]["scores"].append(r["qa_score"])
        if r.get("latency_ms"):
            buckets[sector]["latencies"].append(r["latency_ms"])
    breakdown = []
    for sector, b in sorted(buckets.items()):
        scores = b["scores"]
        latencies = b["latencies"]
        breakdown.append({
            "sector": sector,
            "total": b["total"],
            "success": b["success"],
            "success_rate_pct": round(b["success"] / b["total"] * 100, 1) if b["total"] else 0.0,
            "avg_qa_score": round(sum(scores) / len(scores), 2) if scores else None,
            "avg_latency_ms": round(sum(latencies) / len(latencies)) if latencies else None,
        })
    return breakdown


def file_counts(rows: list[dict]) -> tuple[int, int, int]:
    """(needs, succeeded, failed): the deliverable_only policy's file-requiring tasks, as step 6 counts them."""
    needs = [r for r in rows if (r.get("policy_results") or {}).get("deliverable_only") is True]
    succeeded = [r for r in needs if r.get("status") == "success" and r.get("deliverable_files")]
    return len(needs), len(succeeded), len(needs) - len(succeeded)


def _cost_rows(rows: list[dict]) -> list[dict]:
    """step6_report._task_cost_receipts over each row: every receipt re-read through the contract."""
    cp = _cost_projection()
    out = []
    for row in rows:
        label = row.get("task_id") or "unknown task"
        receipts = {}
        for field in COST_FIELDS:
            receipt = cp.project_cost_receipt(row.get(field), f"report {field} for {label}")
            if receipt is not None:
                receipts[field] = receipt
        out.append({**row, **receipts})
    return out


def compose_cost_summary(rows: list[dict]) -> dict:
    """step6_report._compute_cost_summaries over these rows."""
    cp = _cost_projection()
    cost_rows = _cost_rows(rows)
    return cp.build_cost_summaries(cost_rows, successful_deliverables=cp.successful_deliverable_count(cost_rows))


# --------------------------------------------------------------------------- composition

def overlay(parts: tuple[Part, ...], reports: dict[str, dict],
            replaces: dict[str, dict]) -> tuple[list[dict], list[dict], list[dict]]:
    """(rows, superseded, first_rows): sol_stage_readout.union's retry rule over the parts' report rows."""
    replaceable = _readout_tool().RETRY_REPLACES
    kept: dict[str, dict] = {}
    superseded: list[dict] = []
    retried: set[str] = set()
    for part in parts:
        for row in reports[part.experiment_id]["task_results"]:
            task_id = row["task_id"]
            earlier = kept.get(task_id)
            if part.role == "first_attempt":
                if earlier is not None:
                    raise SystemExit(f"{task_id} is in {earlier['part']} and {part.experiment_id}; "
                                     "a composition counts every task once")
            else:
                listed = replaces.get(task_id)
                if earlier is None or listed is None:
                    raise SystemExit(f"retry part {part.experiment_id} has {task_id}, which no earlier part "
                                     "lost or the readout does not list")
                if listed.get("replaced_stage") != earlier["part"]:
                    _refuse(f"{task_id} replaced part", listed.get("replaced_stage"), earlier["part"])
                if listed.get("replaced_cause") not in replaceable:
                    raise SystemExit(f"{task_id}: a retry may replace only an {' or '.join(sorted(replaceable))} "
                                     f"zero, not {listed.get('replaced_cause')}")
                if earlier.get("status") != "error":
                    raise SystemExit(f"{task_id}: a retry may replace only a row in error, and "
                                     f"{earlier['part']}'s is {earlier.get('status')}")
                superseded.append(earlier)
                del kept[task_id]
                retried.add(task_id)
            kept[task_id] = {**row, "part": part.experiment_id}
    if retried != set(replaces):
        raise SystemExit(f"the readout lists {len(replaces)} replacements and the retry parts made {len(retried)}")
    first_rows = [{**row, "part": part.experiment_id} for part in parts if part.role == "first_attempt"
                  for row in reports[part.experiment_id]["task_results"]]
    return list(kept.values()), superseded, first_rows


def _basename(path: str) -> str:
    return path.rsplit("/", 1)[-1]


def _cross_check(rows: list[dict], readout: dict, grades: dict[str, dict[str, dict]], what: str) -> None:
    """The composed rows against the readout's, and the readout's scores against the grades it claims to read."""
    tasks = readout["tasks"]
    if [r["task_id"] for r in rows] != [t["task_id"] for t in tasks]:
        raise SystemExit(f"{what}: the composed rows are not the readout's rows in the readout's order")
    for row, task in zip(rows, tasks):
        marked = grades[row["part"]][row["task_id"]]
        judged = not marked.get("error")
        checks = (
            ("part", row["part"], task["stage"]),
            ("status", row.get("status"), task["status"]),
            ("error_category", (row.get("observability") or {}).get("error_category"), task["error_category"]),
            ("files", [_basename(p) for p in row.get("deliverable_files") or []], task["files"]),
            ("judged", judged, task["cause"] == "judged"),
            ("score", float(marked.get("pct") or 0.0) if judged else 0.0, task["pct"]),
        )
        for name, mine, theirs in checks:
            if mine != theirs:
                _refuse(f"{what} {row['task_id']} {name}", theirs, mine)


def _check_retry_is_whole(first_attempt: dict, replaces: dict[str, dict], retry: str) -> None:
    """One retry round covers every zero a retry may replace; one left out would read as the model's."""
    lost = {task["task_id"]: task for task in first_attempt["tasks"]
            if task["cause"] in _readout_tool().RETRY_REPLACES}
    left_out = [task for task_id, task in lost.items() if task_id not in replaces]
    if left_out:
        raise SystemExit(f"{retry} does not retry {len(left_out)} of the {len(lost)} tasks it should: "
                         + ", ".join(f"{task['task_id']} ({task['stage']}, {task['cause']})" for task in left_out))


def _minutes_seconds(text: str) -> int:
    minutes, seconds = text.removesuffix("s").split("m ")
    return int(minutes) * 60 + int(seconds)


def _runner_image(rows: list[dict]) -> str | None:
    images = {(((r.get("observability") or {}).get("runner_evidence") or {}).get("observation") or {})
              .get("image_version") for r in rows}
    return images.pop() if len(images) == 1 else None


def _completion(summary: dict) -> dict:
    return {k: summary[k] for k in ("total_tasks", "success_count", "error_count", "success_rate_pct")}


def _file_block(counts: tuple[int, int, int]) -> dict:
    return dict(zip(FILE_FIELDS, counts))


def _solve_basis(with_retry: dict) -> dict[str, str]:
    """Each run's booking basis for its solve, in the readout's three shapes (``sol_stage_readout._usd``)."""
    usd = with_retry["summary"]["usd"]
    if usd.get("by_basis") is None:
        return {stage["stage"]: usd["booking_basis"] for stage in with_retry["summary"]["stages"]}
    # A stage whose grading books on another basis than its solve lists its solve apart.
    return {stage: basis for basis, block in usd["by_basis"].items()
            for stage in block.get("solve_stages", block.get("stages", []))}


def _compose_files(parts: tuple[Part, ...], reports: dict[str, dict], rows: list[dict], superseded: list[dict],
                   first_rows: list[dict]) -> dict:
    """file_generation: recounted, then held to the parts' own blocks."""
    for part in parts:
        own = reports[part.experiment_id]["file_generation"]
        counted = file_counts(reports[part.experiment_id]["task_results"])
        if counted != tuple(own[k] for k in FILE_FIELDS):
            _refuse(f"{part.experiment_id} file_generation", tuple(own[k] for k in FILE_FIELDS), counted)
    retry = next(part.experiment_id for part in parts if part.role == "retry")
    first = tuple(sum(reports[p.experiment_id]["file_generation"][k] for p in parts if p.role == "first_attempt")
                  for k in FILE_FIELDS)
    if first != file_counts(first_rows):
        _refuse("first-attempt file_generation", file_counts(first_rows), first)
    again = tuple(reports[retry]["file_generation"][k] for k in FILE_FIELDS)
    parent_of = {r["task_id"]: r for r in superseded}
    parents_succeeded = 0
    for row in reports[retry]["task_results"]:
        parent = parent_of[row["task_id"]]
        if (row.get("policy_results") or {}).get("deliverable_only") \
                != (parent.get("policy_results") or {}).get("deliverable_only"):
            raise SystemExit(f"{row['task_id']}: the retry and its parent disagree on whether it needs files")
        parents_succeeded += file_counts([parent])[1]
    succeeded = first[1] + again[1] - parents_succeeded
    composed = (first[0], succeeded, first[0] - succeeded)
    if composed != file_counts(rows):
        _refuse("composed file_generation", file_counts(rows), composed)
    corpus = reports[parts[0].experiment_id]["file_generation"]
    return {
        **_file_block(composed),
        "files_absent": 0,
        "dummy_files_created": 0,
        "dummy_task_ids": [],
        "absent_task_ids": [],
        **{k: corpus[k] for k in CORPUS_FIELDS},
        "composition": {
            "rule": FILE_RULE,
            "first_attempt": _file_block(first),
            "retry": {"part": retry, **_file_block(again)},
        },
    }


def _compose_cost(parts: tuple[Part, ...], reports: dict[str, dict], attempts: list[dict]) -> dict:
    """cost_summary over every attempt row, the superseded ones included, held to the parts' own summaries."""
    cost_summary = compose_cost_summary(attempts)
    problem = cost_summary.get("problem_solving_cost") or {}
    own_costs = [reports[p.experiment_id]["cost_summary"]["problem_solving_cost"] for p in parts]
    for key in ADDITIVE_COST_COUNTS:
        expected = sum(c[key] for c in own_costs)
        if problem.get(key) != expected:
            _refuse(f"cost_summary.problem_solving_cost.{key}", expected, problem.get(key))
    # A part whose every receipt says "not run" names no table; those that name one must agree.
    tables = {c["price_table_sha256"] for c in own_costs} - {None}
    if len(tables) != 1 or problem.get("price_table_sha256") not in tables:
        raise SystemExit("cost: the parts do not share one price table, or the composed receipts name another")
    reasons = sorted({reason for c in own_costs for reason in c.get("missing_reasons") or []})
    if problem.get("missing_reasons") != reasons:
        _refuse("cost_summary missing_reasons", reasons, problem.get("missing_reasons"))
    return cost_summary


def _names(composition: Composition, model: str, tasks: int, retried: int) -> dict[str, str]:
    """How the entry is written, from its runs: the leaderboard's name, the card's label."""
    first = " + ".join(_short(name) for name in composition.first_attempt)
    retry = _short(composition.retry)
    title = MODEL_NAMES.get(model, model)
    count = NUMBER_WORDS.get(len(composition.runs), str(len(composition.runs)))
    return {
        "experiment_name": f"{title}, all {tasks} tasks: {first}, with {retry}'s retry of the {retried} "
                           f"Azure-side failures ({count} runs, not one)",
        "label": f"{title} · {tasks} tasks ({first}, retry {retry})",
        "run_totals": f"all {count} runs: duration is the sum of their wall times, and cost receipts cover every "
                      "attempt row, the superseded first attempts included",
    }


def _narrative_note(parts: tuple[Part, ...], reports: dict[str, dict]) -> str:
    """Why the entry carries no narrative, naming the parts whose own one no model wrote."""
    note = "none: each part's narrative describes only its own stage"
    unwritten = [f"{_short(p.experiment_id)}'s" for p in parts
                 if reports[p.experiment_id]["meta"].get("narrative_model") is None]
    if unwritten:
        note += f", and {' and '.join(unwritten)} {'are' if len(unwritten) > 1 else 'is'} the model-free fallback"
    return note


def compose(composition: Composition, repo_root: Path = REPO_ROOT, inputs_dir: Path | None = None,
            pins: tuple[Part, ...] = (), readout_sha256: tuple[str, str] | None = None) -> tuple[bytes, bytes]:
    """(payload bytes, grade spec bytes), deterministic: no timestamp, order fixed by the runs and their lists."""
    repo_root = Path(repo_root)
    runs = load(composition, repo_root, inputs_dir, pins)
    parts = tuple(run.part for run in runs.values())
    reports = {name: run.report for name, run in runs.items()}
    grades = {name: {task["task_id"]: task for task in run.grade["tasks"]} for name, run in runs.items()}
    first_attempt, with_retry = read_readouts(composition, repo_root, readout_sha256)
    if not with_retry["summary"]["one_grader"]:
        raise SystemExit("the runs were not marked by one grader: "
                         + "; ".join(with_retry["summary"]["one_grader_problems"]))
    listed = with_retry["summary"].get("retried_after_infrastructure_or_unclassified_zero") or []
    replaces = {e["task_id"]: e for e in listed}
    rows, superseded, first_rows = overlay(parts, reports, replaces)
    _cross_check(rows, with_retry, grades, "with retry")
    _cross_check(first_rows, first_attempt, grades, "first attempt")
    _check_retry_is_whole(first_attempt, replaces, composition.retry)

    summary = compute_summary(rows)
    first_summary = compute_summary(first_rows)

    # error_tasks: the parts' own entries for the rows that are still in error.
    error_tasks = []
    for part in parts:
        for entry in reports[part.experiment_id]["error_tasks"]:
            row = next((r for r in rows if r["task_id"] == entry["task_id"]), None)
            if row is not None and row["part"] == part.experiment_id:
                error_tasks.append({**entry, "part": part.experiment_id})
    if [e["task_id"] for e in error_tasks] != [r["task_id"] for r in rows if r.get("status") == "error"]:
        raise SystemExit("error_tasks: the parts' entries do not name exactly the rows still in error")

    file_generation = _compose_files(parts, reports, rows, superseded, first_rows)
    attempts = rows + superseded
    cost_summary = _compose_cost(parts, reports, attempts)

    superseded_attempts = [{
        "part": s["part"],
        "task_id": s["task_id"],
        "sector": s.get("sector"),
        "occupation": s.get("occupation"),
        "status": s.get("status"),
        "error_category": (s.get("observability") or {}).get("error_category"),
        "latency_ms": s.get("latency_ms"),
        "files_count": s.get("files_count"),
        "problem_solving_cost": s.get("problem_solving_cost"),
    } for s in superseded]

    basis_of = _solve_basis(with_retry)
    parts_meta = []
    for part in parts:
        report = reports[part.experiment_id]
        meta = report["meta"]
        if part.experiment_id not in basis_of:
            raise SystemExit(f"{part.experiment_id}: the readout names no booking basis for it")
        parts_meta.append({
            "experiment_id": part.experiment_id,
            "role": part.role,
            "repo_id": f"{HF_USER}/{part.experiment_id}",
            "revision": part.revision,
            "self_report_sha256": part.self_report_sha256,
            "hub_cost_ledger": report.get("cost_ledger"),
            "grade_id": part.grade_id,
            "task_count": len(report["task_results"]),
            "rows_used": sum(1 for r in rows if r["part"] == part.experiment_id),
            "rows_superseded": sum(1 for r in superseded if r["part"] == part.experiment_id),
            "success_count": report["summary"]["success_count"],
            "error_count": report["summary"]["error_count"],
            "date": meta["date"],
            "duration": meta["duration"],
            "runner_image": _runner_image(report["task_results"]),
            "narrative_model": meta.get("narrative_model"),
            "booking_basis": basis_of[part.experiment_id],
            "publication_generation": meta["publication_generation"],
            "prepared_fingerprint": meta["prepared_fingerprint"],
            "result_fingerprint": meta["result_fingerprint"],
        })
    seconds = sum(_minutes_seconds(reports[p.experiment_id]["meta"]["duration"]) for p in parts)
    retry_replaces = [{"task_id": e["task_id"], "replaced_part": e["replaced_stage"],
                       "replaced_cause": e["replaced_cause"]} for e in listed]
    first_meta = reports[parts[0].experiment_id]["meta"]
    names = _names(composition, first_meta["model"], len(rows), len(superseded))
    payload = {
        "meta": {
            "experiment_id": composition.composed_id,
            "experiment_name": names["experiment_name"],
            "condition_name": first_meta["condition_name"],
            "model": first_meta["model"],
            "execution_mode": first_meta["execution_mode"],
            "date": max(reports[p.experiment_id]["meta"]["date"] for p in parts),
            "duration": f"{seconds // 60}m {seconds % 60}s",
            "publication_plan": "composed_from_parts",
            "report_scope": first_meta["report_scope"],
            "narrative_runtime_fingerprint": None,
            "narrative_model": None,
            "narrative_reasoning_effort": None,
            "parts": parts_meta,
            "composition": {
                "schema_version": "composed-report-v1",
                "builder": composition.builder,
                "readout": f"{composition.record}.md",
                "readout_json": f"{composition.record}/with_retry.json",
                "inputs": composition.inputs,
                "grade_id": composition.composed_id,
                "overlay": ("scripts/sol_stage_readout.py --retry-stage: a retry part's row replaces an earlier "
                            "part's row only when that row is an infrastructure or unclassified_failure zero"),
                "retry_replaces": retry_replaces,
                "per_task_figures": f"the {len(rows)} rows after the overlay",
                "run_totals": names["run_totals"],
                "first_attempt": _completion(first_summary),
                "with_retry": _completion(summary),
                "attempt_rows": len(attempts),
                "superseded_attempt_rows": len(superseded),
                "booking_bases": {basis: [p.experiment_id for p in parts if basis_of[p.experiment_id] == basis]
                                  for basis in sorted({basis_of[p.experiment_id] for p in parts})},
                "narrative": _narrative_note(parts, reports),
            },
        },
        "summary": summary,
        "sector_breakdown": compute_sector_breakdown(rows),
        "task_results": rows,
        "error_tasks": error_tasks,
        "narrative": {"overview": "", "quality_analysis": "", "failure_patterns": "", "recommendations": "",
                      "grading_referenced": False, "grade_source": None},
        "cost_summary": cost_summary,
        "file_generation": file_generation,
        "recovery_stats": reports[parts[0].experiment_id]["recovery_stats"],
        "superseded_attempts": superseded_attempts,
    }
    spec = {
        "schema_version": "composite-grade-v1",
        "id": composition.composed_id,
        "experiment_id": composition.composed_id,
        "label": names["label"],
        "written_by": composition.builder,
        "readout": f"{composition.record}.md",
        "parts": [{"experiment_id": p.experiment_id, "role": p.role, "grade_id": p.grade_id,
                   "grade_sha256": p.grade_sha256} for p in parts],
        "retry_replaces": retry_replaces,
    }
    return serialize(payload), serialize(spec)


# --------------------------------------------------------------------------- CLI

def _first_difference(mine: bytes, theirs: bytes) -> str:
    try:
        a, b = json.loads(mine), json.loads(theirs)
    except ValueError:
        return "not JSON"

    def walk(x: Any, y: Any, path: str) -> str | None:
        if type(x) is not type(y):
            return path or "$"
        if isinstance(x, dict):
            if list(x) != list(y):
                return f"{path or '$'} (keys)"
            for key in x:
                found = walk(x[key], y[key], f"{path}.{key}")
                if found:
                    return found
            return None
        if isinstance(x, list):
            if len(x) != len(y):
                return f"{path or '$'} (length)"
            for i, (p, q) in enumerate(zip(x, y)):
                found = walk(p, q, f"{path}[{i}]")
                if found:
                    return found
            return None
        return None if x == y else (path or "$")

    return walk(a, b, "") or "formatting only"


def check(repo_root: Path, outputs: tuple[tuple[str, bytes], ...]) -> int:
    """0 when every rebuilt file is the committed one, byte for byte; otherwise 1, naming the first difference."""
    rc = 0
    for name, body in outputs:
        path = Path(repo_root) / name
        committed = path.read_bytes() if path.exists() else b""
        if committed != body:
            print(f"{path} differs from a rebuild: first at {_first_difference(body, committed)}", file=sys.stderr)
            rc = 1
        else:
            print(f"= {path}")
    return rc


def write(repo_root: Path, outputs: tuple[tuple[str, bytes], ...]) -> int:
    for name, body in outputs:
        path = Path(repo_root) / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
        print(f"+ {path} ({len(body)} bytes)")
    return 0


def committed(spec_path: Path) -> Composition:
    """The composition a committed parts file describes: its own run names, record and builder."""
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    names = {role: tuple(p["experiment_id"] for p in spec["parts"] if p["role"] == role)
             for role in ("first_attempt", "retry")}
    if len(names["retry"]) != 1:
        raise SystemExit(f"{spec_path}: a composition has exactly one retry run, not {len(names['retry'])}")
    return Composition(spec["id"], names["first_attempt"], names["retry"][0], spec["readout"].removesuffix(".md"),
                       spec["written_by"])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("composed_id", nargs="?", help="the new entry's id, for example exp059_astra_full220")
    parser.add_argument("--first", nargs="+", default=[], metavar="RUN", help="the first-attempt runs, in order")
    parser.add_argument("--retry", metavar="RUN", help="the retry run")
    parser.add_argument("--record", metavar="DIR", help="the record's folder, from the repository root")
    parser.add_argument("--check", action="store_true",
                        help="rebuild the committed composites (or the one named) from their own run names and "
                             "compare; write nothing")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    args = parser.parse_args(argv)
    repo_root = args.repo_root
    if args.check:
        specs = sorted((repo_root / SPECS).glob("*.json"))
        if args.composed_id:
            specs = [path for path in specs if path.stem == args.composed_id]
        if not specs:
            parser.error("no committed composite to check")
        plans = [committed(path) for path in specs]
        return max(check(repo_root, tuple(zip((plan.payload, plan.grade_spec), compose(plan, repo_root))))
                   for plan in plans)
    if not (args.composed_id and args.first and args.retry and args.record):
        parser.error("name the entry, --first, --retry and --record, or pass --check")
    plan = Composition(args.composed_id, tuple(args.first), args.retry, args.record.rstrip("/"))
    return write(repo_root, tuple(zip((plan.payload, plan.grade_spec), compose(plan, repo_root))))


if __name__ == "__main__":
    raise SystemExit(main())
