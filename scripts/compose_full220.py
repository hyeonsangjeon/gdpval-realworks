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
        --record batch-runner/docs/run_records/astra220_readout_<date> \\
        --compare-with exp042_sol_full220 \\
        --drift-from batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout.json

    python -I scripts/compose_full220.py --check   # rebuild every committed composite, write nothing

The same names take the steps around it: ``--fetch`` copies the runs' reports
into the record, ``--readouts`` writes its two readouts, ``--retry-list``
prints the tasks the retry run should take, and ``--scope`` prints the lines
that fold the parts' own cards into the composed one.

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
(``sol_stage_readout.RETRY_REPLACES``), and a failure whose run recorded no
cause only when ``docs/astra-lost-tasks.json`` holds its line in the job log
as a fault of Azure's (section 6 of docs/astra-preregistration.md, and
amendment 13 for requests that timed out). While such a failure, or a timeout
that was not our own limit, is not looked up, nothing is composed. The
composed rows are checked row by row against the readouts and the grades, so
the three cannot drift apart without failing.

Which rows each figure counts:

* per-task figures (summary, sector breakdown, error tasks, file generation)
  count the 220 rows after the overlay, recounted with step 6's own rules
  (``step6_report._compute_summary`` / ``_compute_sector_breakdown``), never by
  adding the parts' figures;
* run totals count every run: ``meta.duration`` is the sum of their wall
  times, and the cost receipts (``build_cost_summaries``) cover every attempt
  row, the superseded first attempts included, so a failed attempt that
  consumed tokens does not disappear from the record.

An entry also carries what a reader needs to not misread it (``meta.composition``,
schema ``composed-report-v2``): the judge; what the runs booked, each side on
its own basis and never one sum; the tasks judged partly by ear, through
gpt-audio-1.5; the tasks without a score, and whose loss each is; and, given another composite, the comparison
docs/astra-preregistration.md fixes: both ways of counting side by side, and
section 7's statistic on the tasks judged for both. Where a model's own rules
fix a two-sided interval for that gap (``TWO_SIDED``), it stands beside the
statistic, and the page prints it in its place. exp042 was published before
this and stays ``composed-report-v1``.

Receipts are projected with ``batch-runner/core/cost_projection.py``. A change
to that module's rules fails ``scripts/__tests__/test_compose_full220.py`` on
purpose: regenerate and say so in the CHANGELOG, or keep the committed payload
and record why.
"""
from __future__ import annotations

import argparse
import contextlib
import hashlib
import importlib
import importlib.util
import io
import json
import re
import statistics
import sys
import urllib.request
from collections import Counter, defaultdict
from dataclasses import dataclass, fields
from fractions import Fraction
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
MODEL_NAMES = {"gpt-5.6-sol": "GPT-5.6 Sol", "gpt-6-astra": "GPT-6 Astra", "gpt-6.2-astra": "GPT-6.2 Astra"}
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
#: The tool step 8 notes on a rubric item the judge heard through gpt-audio-1.5, and what is known of its hearing.
AUDIO_TOOL = "audio_judge"
AUDIO_EVIDENCE = "docs/astra-preregistration-amendment-12.md"
PREREGISTRATION = "docs/astra-preregistration.md"
#: A model whose own rules fix a two-sided interval for the same gap, and where they do. Its entry carries both.
TWO_SIDED = {"gpt-6.2-astra": "docs/astra62-preregistration-amendment-2.md"}
RECORDS = "batch-runner/docs/run_records"
#: ``<record>/`` files, in the order the readout is made.
READOUTS = ("first_attempt.json", "with_retry.json")

_HEX40 = re.compile(r"[0-9a-f]{40}")
_INFERENCE_IN_NAME = re.compile(r"__inference_([0-9a-f]{40})__")


@dataclass(frozen=True)
class Composition:
    """One composed entry, named by its runs."""

    composed_id: str
    first_attempt: tuple[str, ...]
    #: None only while the retry round is still to come; two files are composed with it.
    retry: str | None
    #: The record's folder, from the repository root; its narrative is ``<record>.md``.
    record: str
    #: The script the two files name as their builder.
    builder: str = BUILDER
    #: Another committed composite this one is set beside, or None.
    compare_with: str | None = None
    #: The readout whose panel regrade measured the judge's drift between the two (``drift_noise.drift``), or None.
    drift_from: str | None = None
    schema_version: str = "composed-report-v2"

    @property
    def runs(self) -> tuple[str, ...]:
        return (*self.first_attempt, *([] if self.retry is None else [self.retry]))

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


@dataclass(frozen=True)
class Other:
    """The committed composite an entry is set beside."""

    composed_id: str
    model: str
    first_attempt: dict
    with_retry: dict
    grades: dict[str, dict[str, dict]]   # run -> task -> grade row
    dates: tuple[str, ...]               # its runs' start dates, sorted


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


def _statistic_tool():
    """scripts/astra_p2_readout.py: the pre-registration's section 7, unchanged since P2."""
    return load_script("astra_p2_readout")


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


def _read_grade(name: str, repo_root: Path) -> tuple[Any, Path | None, bytes, list[str]]:
    """(registry entry, path, bytes, problems) of one run's only grade in data/grades."""
    controls = _readout_tool()._batch_runner_module("sol_batch_controls")
    run = controls.registered_run(name)
    if run is None:
        return None, None, b"", ["it is not registered in sol_batch_controls.RUNS"]
    if run.preprocessors_sha256 or run.listening_notes:
        return run, None, b"", ["it was solved with notes from an audio model, which no other run of a 220 had"]
    paths = sorted((repo_root / GRADES).glob(f"{name}__*.json"))
    if len(paths) != 1:
        return run, None, b"", ["it has no grade in data/grades" if not paths else
                                f"it has {len(paths)} grades in data/grades, and a composition reads one: "
                                + ", ".join(path.name for path in paths)]
    raw = paths[0].read_bytes()
    model = getattr(controls.profile_for_model(run.model), "slug", run.model)
    return run, paths[0], raw, _grade_problems(run, model, json.loads(raw), paths[0])


def _read_run(name: str, role: str, repo_root: Path, inputs_dir: Path) -> tuple[Run | None, list[str]]:
    """One run's part, report and grade, or what is missing or wrong about them."""
    run, grade_path, grade_bytes, problems = _read_grade(name, repo_root)
    if grade_path is None:
        return None, problems
    report_path = inputs_dir / f"{name}.self_report.json"
    if not report_path.is_file():
        return None, problems + [f"its self_report.json is not in {inputs_dir} (--fetch gets it)"]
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
    grade = json.loads(grade_bytes)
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
            raise SystemExit(f"{path} is missing: --readouts writes it with scripts/sol_stage_readout.py")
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


def _cross_check(rows: list[dict], readout: dict, grades: dict[str, dict[str, dict]], what: str,
                 listed: dict[str, dict[str, dict]]) -> None:
    """The composed rows against the readout's, and the readout's causes, scores and averages counted again.

    A cause or an average taken over as the readout gives it would carry a
    mistake of the readout into the entry: another denominator, or our own
    time limit filed as a fault of Azure's.
    """
    tool = _readout_tool()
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
            ("cause", tool._cause(marked, row, listed.get(row["part"], {}).get(row["task_id"])), task["cause"]),
            ("score", float(marked.get("pct") or 0.0) if judged else 0.0, task["pct"]),
        )
        for name, mine, theirs in checks:
            if mine != theirs:
                _refuse(f"{what} {row['task_id']} {name}", theirs, mine)
    # sol_stage_readout.summarise's own two lines, over the rows just checked.
    counted = {
        "score_fixed_denominator": round(sum(task["pct"] for task in tasks) / len(tasks), 2),
        "score_judged_only": round(statistics.mean(t["pct"] for t in tasks if t["cause"] == "judged"), 2),
    }
    for name, average in counted.items():
        if readout["summary"][name] != average:
            _refuse(f"{what} {name}", average, readout["summary"][name])


def _check_look_ups(first_attempt: dict, composition: Composition, listed: dict[str, dict[str, dict]]) -> None:
    """The readouts were made with the look-ups as they stand: a row's cause depends on them."""
    if first_attempt["summary"].get("looked_up", []) != [
            entry for run in composition.first_attempt for entry in listed.get(run, {}).values()]:
        raise SystemExit(f"{_readout_tool().LOST_TASKS} and {READOUTS[0]} do not hold the same look-ups: --readouts "
                         "writes the readouts again")


def _only_the_log_says(task: dict, repo_root: Path) -> str | None:
    """Why only the job log can say whose loss this row is, or None when its run recorded that."""
    if task["cause"] == "unclassified_failure":
        return f"its run recorded no cause ({task['error_category']})"
    if task["cause"] == "turn_timeout":
        limit = _readout_tool().own_limit_seconds(task["stage"], repo_root / "batch-runner")
        if task["solve_seconds"] < limit:
            return f"a timeout after {task['solve_seconds']:.0f} s, before our own limit of {limit} s"
    return None


def _losses(first_attempt: dict, composition: Composition, repo_root: Path) -> tuple[list[dict], list[str]]:
    """(the first attempts' rows one retry round takes, a line for each row still to be looked up).

    A failure whose run recorded no cause is Azure's only when its job log
    says so, and so is a timeout that ended before our own limit (amendment
    13 holds for every one of its kind, whoever it helps). exp042's were
    looked up in its readout, before there was a list.
    """
    tool = _readout_tool()
    listed = tool.lost_tasks(repo_root)
    takes, unknown = [], []
    for task in first_attempt["tasks"]:
        why = None if composition.schema_version == "composed-report-v1" else _only_the_log_says(task, repo_root)
        if why is not None:
            entry = listed.get(task["stage"], {}).get(task["task_id"])
            if entry is None:
                unknown.append(f"LOOK UP {task['stage']}'s {task['task_id']}: {why}. Find its line in the job log and "
                               f"add it to {tool.LOST_TASKS} with a verdict")
            elif entry["verdict"] == tool.AZURE_FAULT:
                takes.append(task)
        elif task["cause"] in tool.RETRY_REPLACES:
            takes.append(task)
    return takes, unknown


def _check_retry_is_whole(first_attempt: dict, replaces: dict[str, dict], composition: Composition,
                          repo_root: Path) -> None:
    """One retry round takes every loss that is Azure's and no other; one left out would read as the model's."""
    tool, retry = _readout_tool(), composition.retry
    takes, unknown = _losses(first_attempt, composition, repo_root)
    if unknown:
        raise SystemExit("\n".join([f"{composition.composed_id} cannot be composed yet:", *unknown]))
    lost = {task["task_id"]: task for task in takes}
    left_out = [task for task_id, task in lost.items() if task_id not in replaces]
    if left_out:
        raise SystemExit(f"{retry} does not retry {len(left_out)} of the {len(lost)} tasks it should: "
                         + ", ".join(f"{task['task_id']} ({task['stage']}, {task['cause']})" for task in left_out))
    not_azure = [task_id for task_id in replaces if task_id not in lost]
    if not_azure:
        raise SystemExit(f"{retry} retries {', '.join(not_azure)}, and {tool.LOST_TASKS} says that the job log names "
                         "no fault of Azure's: it stays a zero")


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


# --------------------------------------------------------------------------- what keeps an entry from being misread

def _booked(with_retry: dict) -> list[dict]:
    """What the runs booked, solving and judging each on its own basis: two bases are never one sum."""
    summary = with_retry["summary"]
    usd = summary["usd"]
    blocks = usd.get("by_basis") or {usd["booking_basis"]: {**usd, "stages": [s["stage"] for s in summary["stages"]]}}
    return [{"what": what, "basis": basis, "usd": block[field],
             "runs": block.get(f"{field}_stages", block.get("stages"))}
            for what, field in (("solving", "solve"), ("judging", "grading"))
            for basis, block in sorted(blocks.items()) if block[field] is not None]


def _read_other(composed_id: str, repo_root: Path) -> Other:
    """The composite to set an entry beside, read at the bytes its own parts file pins."""
    spec_path = repo_root / SPECS / f"{composed_id}.json"
    if not spec_path.is_file():
        raise SystemExit(f"{composed_id} is not a committed composite ({spec_path})")
    plan = committed(spec_path, repo_root)
    first_attempt, with_retry = read_readouts(plan, repo_root)
    grades = {}
    for part in json.loads(spec_path.read_text(encoding="utf-8"))["parts"]:
        raw = (repo_root / GRADES / f"{part['grade_id']}.json").read_bytes()
        if _sha256(raw) != part["grade_sha256"]:
            _refuse(f"{composed_id}'s part {part['experiment_id']} sha256", part["grade_sha256"], _sha256(raw))
        grades[part["experiment_id"]] = {task["task_id"]: task for task in json.loads(raw)["tasks"]}
    meta = json.loads((repo_root / plan.payload).read_text(encoding="utf-8"))["meta"]
    return Other(composed_id, meta["model"], first_attempt, with_retry, grades,
                 tuple(sorted(part["date"] for part in meta["parts"])))


def paired(mine: list[dict], theirs: list[dict], order: list[str], two_sided: str | None = None) -> dict:
    """docs/astra-preregistration.md section 7 on two readouts' task rows: mine minus theirs, judged for both.

    The mean difference and its one-sided 95% paired-bootstrap lower bound
    (seed 20261217, 100,000 resamples), exact and to two decimals. ``order``
    is the order the deltas are drawn from: the first attempts' task lists, in
    the order of the runs, which begins with the 45 of P2 and P2b.

    With ``two_sided``, the document that fixes it, the two-sided 95% interval
    from the same draws stands beside it (``scripts/compare_runs.py``, gap).
    """
    tool = _statistic_tool()

    def rows(tasks: list[dict]) -> dict:
        return {task["task_id"]: tool.Row(
            task_id=task["task_id"], judged=task["cause"] == "judged",
            pct_h=tool.hundredths(task["pct"]) if task["cause"] == "judged" else None) for task in tasks}

    a, b = rows(mine), rows(theirs)
    deltas = tool.pairs(a, b, order)
    result = tool.statistic(deltas)

    def mean(side: dict) -> float:
        return float(tool.two_dp(Fraction(sum(side[task].pct_h for task, _delta in deltas), 100 * len(deltas))))

    return {
        "tasks": result["n"], "this": mean(a), "other": mean(b),
        "mean_difference": float(result["mean"]), "lower_bound": float(result["lb"]),
        "mean_difference_exact": result["mean_exact"], "lower_bound_exact": result["lb_exact"],
        "higher": sum(delta > 0 for _task, delta in deltas), "lower": sum(delta < 0 for _task, delta in deltas),
        "equal": sum(delta == 0 for _task, delta in deltas),
        "rule": PREREGISTRATION, "seed": tool.SEED, "resamples": tool.RESAMPLES,
        "order": "the first attempts' task lists, in the order of the runs",
        **({} if two_sided is None else {"interval": _interval([delta for _task, delta in deltas], two_sided)}),
    }


def _interval(deltas: list[int], rule: str) -> dict:
    gap = load_script("compare_runs").gap(deltas)
    return {"low": float(gap["low"]), "high": float(gap["high"]), "low_exact": gap["exact"]["low"],
            "high_exact": gap["exact"]["high"], "rule": rule}


def _both_ways(mine: dict, theirs: dict) -> dict:
    """The two ways of counting, side by side: every unjudged task as 0, and judged tasks only.

    The first covers the same tasks on both sides, so it has a difference,
    taken before rounding. The second does not: each side leaves out its own
    unjudged tasks, and ``paired`` is what compares the two there.
    """
    tool = _statistic_tool()
    a, b = mine["summary"], theirs["summary"]
    total = [sum(tool.hundredths(task["pct"]) for task in readout["tasks"]) for readout in (mine, theirs)]
    return {
        "unjudged_as_zero": {
            "this": a["score_fixed_denominator"], "other": b["score_fixed_denominator"],
            "difference": float(tool.two_dp(Fraction(total[0] - total[1], 100 * len(mine["tasks"]))))},
        "judged_only": {"this": a["score_judged_only"], "other": b["score_judged_only"],
                        **{key: sum(task["cause"] == "judged" for task in readout["tasks"])
                           for key, readout in (("this_tasks", mine), ("other_tasks", theirs))}},
    }


def controls_records(name: str, repo_root: Path) -> list[Path]:
    """The run's committed controls records, one per relay leg, the first leg first."""
    paths = (repo_root / RECORDS).glob(f"*/controls_records/{name}.run-*.sol_batch_controls_condition_a.json")
    return sorted(paths, key=lambda path: int(path.name.split(".run-", 1)[1].split("-", 1)[0]))


def _served(runs: dict[str, Run], first_attempt: dict, with_retry: dict, repo_root: Path) -> dict:
    """Which runs are known to have been answered by the model they asked for (section 11 of the pre-registration).

    A task another model may have answered is in no difference, and only the
    controls records say so. A run whose records are committed is checked the
    way P2b's were: every relay leg, every attempted task, every notification.
    A run without any is named as not checked.
    """
    tool = load_script("astra_p2b_readout")
    # P2b's reader knows the Codex entries of December's two models; this one takes the held entry from the registry.
    reader = load_script("compare_runs")
    checked, not_checked = [], []
    for name, run in runs.items():
        paths = controls_records(name, repo_root)
        if not paths:
            not_checked.append(name)
            continue
        attempts = reader.read_attempts(name, [json.loads(path.read_text("utf-8")) for path in paths],
                                        run.report["meta"]["ordered_task_ids"])
        readout = with_retry if run.part.role == "retry" else first_attempt
        tool.controls_cover(name, {task["task_id"]: tool.Row(
            task_id=task["task_id"], judged=False, pct_h=None, cls=tool.SSR.outcome_class(task))
            for task in readout["tasks"] if task["stage"] == name}, attempts)
        doubtful = set().union(*tool.P2.reroute_tasks(attempts))
        if doubtful:
            raise SystemExit(f"{name}: another model may have answered {', '.join(sorted(doubtful))}; section 11 of "
                             f"{PREREGISTRATION} holds the readout until the owner answers")
        checked.append(name)
    return {"checked": checked, "not_checked": not_checked}


def _comparison(composition: Composition, runs: dict[str, Run], first_attempt: dict, with_retry: dict, other: Other,
                repo_root: Path) -> dict:
    """The entry beside another one, on the same tasks and under the same judge; anything else is refused."""
    for what, mine, theirs in (("first attempt", first_attempt, other.first_attempt),
                               ("with retry", with_retry, other.with_retry)):
        if {task["task_id"] for task in mine["tasks"]} != {task["task_id"] for task in theirs["tasks"]}:
            raise SystemExit(f"{what}: {composition.composed_id} and {other.composed_id} do not hold the same tasks")
    judges = {json.dumps(grader["judge"], sort_keys=True) for readout in (with_retry, other.with_retry)
              for grader in readout["summary"]["graders"]}
    if len(judges) != 1:
        raise SystemExit(f"{composition.composed_id} and {other.composed_id} were not marked by the same judge, "
                         f"prompt and rubric: {' and '.join(sorted(judges))}")
    drift = None
    if composition.drift_from is not None:
        measured = json.loads((repo_root / composition.drift_from).read_text(encoding="utf-8"))["drift_noise"]["drift"]
        drift = {"tasks": measured["n"], "mean": float(measured["mean"]), "record": composition.drift_from}
    return {
        "with": other.composed_id,
        "model": other.model,
        "solved": {"first": other.dates[0], "last": other.dates[-1]},
        "first_attempt": _both_ways(first_attempt, other.first_attempt),
        "with_retry": _both_ways(with_retry, other.with_retry),
        "judged_for_both": paired(with_retry["tasks"], other.with_retry["tasks"],
                                  [task["task_id"] for task in first_attempt["tasks"]],
                                  TWO_SIDED.get(next(iter(runs.values())).report["meta"]["model"])),
        "served_model": _served(runs, first_attempt, with_retry, repo_root),
        "judge_drift": drift,
    }


def _heard(task: dict) -> tuple[int, int]:
    """(rubric items the judge heard, those of them without a verdict) in one grade row."""
    items = [item for item in task.get("items") or [] if AUDIO_TOOL in (item.get("tools_used") or [])]
    return len(items), sum(1 for item in items if item.get("score_excluded"))


def _listening(runs: dict[str, Run], rows: list[dict], other: Other | None) -> dict:
    """The tasks judged partly by ear, in this entry or in the one beside it, and by which model."""
    models = {((run.grade["judge"].get("perception") or {}).get("audio") or {}).get("model") for run in runs.values()}
    if len(models) != 1:
        raise SystemExit(f"the runs were heard by different models: {', '.join(sorted(map(str, models)))}")
    grades = {name: {task["task_id"]: task for task in run.grade["tasks"]} for name, run in runs.items()}
    mine = {row["task_id"]: _heard(grades[row["part"]][row["task_id"]]) for row in rows}
    theirs = {} if other is None else {task["task_id"]: _heard(other.grades[task["stage"]][task["task_id"]])
                                       for task in other.with_retry["tasks"]}
    occupation = {row["task_id"]: row.get("occupation") for row in rows}
    tasks = []
    for task_id in sorted(mine):
        if not mine[task_id][0] and not theirs.get(task_id, (0, 0))[0]:
            continue
        entry = {"task_id": task_id, "occupation": occupation[task_id],
                 "items": mine[task_id][0], "without_verdict": mine[task_id][1]}
        if other is not None:
            entry.update(other_items=theirs[task_id][0], other_without_verdict=theirs[task_id][1])
        tasks.append(entry)
    return {"model": models.pop(), "evidence": AUDIO_EVIDENCE, "tasks": tasks}


def _unscored(with_retry: dict, other: Other | None) -> list[dict]:
    """The tasks without a score, each a 0 in the average over all tasks, with their outcome class.

    ``grader_side`` is a zero of the grader's by the rules, not of the model's. ``other_scored`` says whether the entry beside
    this one has a score for the task: where it has, the average over all tasks does not treat the two alike.
    """
    judged = None if other is None else {task["task_id"] for task in other.with_retry["tasks"]
                                         if task["cause"] == "judged"}
    return [{"task_id": task["task_id"], "outcome": _readout_tool().outcome_class(task),
             **({} if judged is None else {"other_scored": task["task_id"] in judged})}
            for task in with_retry["tasks"] if task["cause"] != "judged"]


def _reading(composition: Composition, runs: dict[str, Run], rows: list[dict], first_attempt: dict, with_retry: dict,
             repo_root: Path) -> dict:
    """What ``composed-report-v2`` adds to ``meta.composition``; nothing for v1."""
    if composition.schema_version == "composed-report-v1":
        return {}
    other = None if composition.compare_with is None else _read_other(composition.compare_with, repo_root)
    return {
        "judge": {"model": JUDGE_MODEL, "reasoning_effort": JUDGE_EFFORT},
        "booked": _booked(with_retry),
        "listening": _listening(runs, rows, other),
        "unscored": _unscored(with_retry, other),
        "comparison": None if other is None else _comparison(composition, runs, first_attempt, with_retry, other,
                                                            repo_root),
    }


# --------------------------------------------------------------------------- the two files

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
    if composition.retry is None:
        raise SystemExit(f"{composition.composed_id} is composed with its retry run, and none is named")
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
    looked_up = _readout_tool().lost_tasks(repo_root)
    _check_look_ups(first_attempt, composition, looked_up)
    rows, superseded, first_rows = overlay(parts, reports, replaces)
    _cross_check(rows, with_retry, grades, "with retry", looked_up)
    _cross_check(first_rows, first_attempt, grades, "first attempt", looked_up)
    _check_retry_is_whole(first_attempt, replaces, composition, repo_root)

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
    tool = _readout_tool()
    named = (f", or a timeout {tool.LOST_TASKS} gives to Azure"
             if any(e["replaced_cause"] == tool.AZURE_TIMEOUT for e in listed) else "")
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
                "schema_version": composition.schema_version,
                "builder": composition.builder,
                "readout": f"{composition.record}.md",
                "readout_json": f"{composition.record}/with_retry.json",
                "inputs": composition.inputs,
                "grade_id": composition.composed_id,
                "overlay": ("scripts/sol_stage_readout.py --retry-stage: a retry part's row replaces an earlier "
                            f"part's row only when that row is an infrastructure or unclassified_failure zero{named}"),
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
                **_reading(composition, runs, rows, first_attempt, with_retry, repo_root),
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


# --------------------------------------------------------------------------- the steps around it

def fetch(wanted: list[tuple[str, str, str | None]], inputs_dir: Path) -> int:
    """Public GET of each (run, dataset revision, known sha256 or None)'s self_report.json; never overwrites."""
    inputs_dir.mkdir(parents=True, exist_ok=True)
    for name, revision, sha256 in wanted:
        target = inputs_dir / f"{name}.self_report.json"
        url = f"https://huggingface.co/datasets/{HF_USER}/{name}/resolve/{revision}/self_report.json"
        request = urllib.request.Request(url, headers={"User-Agent": "gdpval-realworks-compose/1"})
        with urllib.request.urlopen(request, timeout=60) as response:  # noqa: S310 - fixed https host
            body = response.read()
        digest = _sha256(body)
        if sha256 is not None and digest != sha256:
            print(f"{url}: sha256 {digest}, expected {sha256}", file=sys.stderr)
            return 1
        if target.exists():
            if target.read_bytes() != body:
                print(f"{target} exists and differs from {url}; refusing to overwrite", file=sys.stderr)
                return 1
            print(f"= {target} (already that file)")
            continue
        target.write_bytes(body)
        print(f"+ {target} ({len(body)} bytes, sha256 {digest})")
    return 0


def graded_revisions(composition: Composition, repo_root: Path) -> list[tuple[str, str, str | None]]:
    """What ``fetch`` needs for each run: the dataset revision its final grade names."""
    wanted, problems = [], []
    for name in composition.runs:
        _run, path, raw, found = _read_grade(name, repo_root)
        problems += [f"  - {name}: {problem}" for problem in found]
        if path is not None:
            wanted.append((name, str(json.loads(raw).get("source_inference_revision")), None))
    if problems:
        raise SystemExit("not every run has its final grade:\n" + "\n".join(problems))
    return wanted


def write_readouts(composition: Composition, repo_root: Path) -> list[Path]:
    """The record's readouts, by scripts/sol_stage_readout.py over these runs; first_attempt.json alone without a retry.

    A run's committed controls records go in with it, so the readout can count
    its tokens and served-model notifications.
    """
    tool = _readout_tool()
    runs = load(composition, repo_root)
    written = []
    for name, names in zip(READOUTS, (composition.first_attempt, composition.runs)):
        if name == READOUTS[1] and composition.retry is None:
            break
        out = repo_root / composition.record / name
        argv = ["--repo-root", str(repo_root), "--denominator", str(len(json.loads(
            (repo_root / CATALOG).read_text(encoding="utf-8"))["tasks"])), "--json", str(out)]
        for run in names:
            argv += ["--stage", run, str(repo_root / GRADES / f"{runs[run].part.grade_id}.json"),
                     str(repo_root / composition.inputs / f"{run}.self_report.json")]
            for record in controls_records(run, repo_root):
                argv += ["--controls-record", run, str(record)]
        if name == READOUTS[1]:
            argv += ["--retry-stage", composition.retry]
        # The tool also prints its summary, which is in the file.
        with contextlib.redirect_stdout(io.StringIO()):
            tool.main(argv)
        written.append(out)
    return written


def retry_list(composition: Composition, repo_root: Path) -> str:
    """The tasks one retry round should take, from first_attempt.json: ready for an experiment file's task_ids."""
    tool = _readout_tool()
    readout = json.loads((repo_root / composition.record / READOUTS[0]).read_text(encoding="utf-8"))
    catalog = json.loads((repo_root / CATALOG).read_text(encoding="utf-8"))["tasks"]
    items = {task["task_id"]: task["rubric_item_count"] for task in catalog}
    # A timeout looked up since would still be the model's zero in the readout, and drop off this list unseen.
    _check_look_ups(readout, composition, tool.lost_tasks(repo_root))
    lost, unknown = _losses(readout, composition, repo_root)
    ids = [task["task_id"] for task in lost]
    controls = tool._batch_runner_module("sol_batch_controls")
    lines = [f"# {len(ids)} tasks, {sum(items[task] for task in ids):,} catalogue rubric items",
             f"# ordered_task_ids_sha256 {controls.ordered_task_ids_sha256(ids)}"]
    lines += [f'      - "{task["task_id"]}"  # {task["stage"]}: {task["cause"]} ({task["error_category"]})'
              for task in lost]
    lines += [f"# {stage['stage']}: {stage['committed_usd']} of its {stage['ceiling_usd']} committed"
              for stage in readout["summary"]["stages"]]
    # Not on the list above, and the list is not whole until each of them is looked up.
    return "\n".join(lines + [f"# {line}" for line in unknown])


def scope_lines(composed_id: str, repo_root: Path) -> str:
    """The composed card's parts as COMPOSED_PART_GRADE_IDS in src/lib/officialExperimentScope.js lists them."""
    path = repo_root / SPECS / f"{composed_id}.json"
    if not path.is_file():
        raise SystemExit(f"{path} is not there yet: compose the entry first")
    spec = json.loads(path.read_text(encoding="utf-8"))
    return "\n".join(f"  ['{part['grade_id']}', '{composed_id}']," for part in spec["parts"])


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


def describe(meta: dict) -> str:
    """The entry's main figures, one per line, to read against the record before anything is committed."""
    composition = meta["composition"]
    lines = [f"{meta['experiment_name']}",
             f"  solved: first attempts {composition['first_attempt']['success_count']}, with the retry "
             f"{composition['with_retry']['success_count']} of {composition['with_retry']['total_tasks']}"]
    comparison = composition["comparison"]
    if comparison is not None:
        for key, what in (("first_attempt", "first attempts"), ("with_retry", "with the retry")):
            zero, only = comparison[key]["unjudged_as_zero"], comparison[key]["judged_only"]
            lines.append(f"  {what}: {zero['this']:.2f} with unjudged tasks as 0, {only['this']:.2f} on the "
                         f"{only['this_tasks']} judged ({comparison['with']}: {zero['other']:.2f}, "
                         f"{only['other']:.2f} on {only['other_tasks']})")
        both = comparison["judged_for_both"]
        between = both.get("interval")
        lines.append(f"  judged for both ({both['tasks']}): {both['mean_difference']:+.2f}, one-sided 95% lower bound "
                     f"{both['lower_bound']:+.2f}"
                     + (f", 95% interval {between['low']:+.2f} to {between['high']:+.2f}" if between else ""))
        if comparison["served_model"]["not_checked"]:
            lines.append("  not checked for answers by another model (no controls records): "
                         + ", ".join(comparison["served_model"]["not_checked"]))
    lines += [f"  booked for {entry['what']}: USD {entry['usd']:,.2f} on {entry['basis']}"
              for entry in composition["booked"]]
    lines.append(f"  judged partly by ear ({composition['listening']['model']}): "
                 + " ".join(task["task_id"][:8] for task in composition["listening"]["tasks"]))
    return "\n".join(lines)


def committed(spec_path: Path, repo_root: Path = REPO_ROOT) -> Composition:
    """The composition two committed files describe: their own run names, record, builder and comparison."""
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    payload = Path(repo_root) / f"batch-runner/results/{spec['id']}/report/report_data.json"
    published = json.loads(payload.read_text(encoding="utf-8"))["meta"]["composition"]
    comparison = published.get("comparison") or {}
    names = {role: tuple(p["experiment_id"] for p in spec["parts"] if p["role"] == role)
             for role in ("first_attempt", "retry")}
    if len(names["retry"]) != 1:
        raise SystemExit(f"{spec_path}: a composition has exactly one retry run, not {len(names['retry'])}")
    return Composition(spec["id"], names["first_attempt"], names["retry"][0], spec["readout"].removesuffix(".md"),
                       spec["written_by"], comparison.get("with"), (comparison.get("judge_drift") or {}).get("record"),
                       published["schema_version"])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("composed_id", nargs="?", help="the new entry's id, for example exp059_astra_full220")
    parser.add_argument("--first", nargs="+", default=[], metavar="RUN", help="the first-attempt runs, in order")
    parser.add_argument("--retry", metavar="RUN", help="the retry run")
    parser.add_argument("--record", metavar="DIR", help="the record's folder, from the repository root")
    parser.add_argument("--compare-with", metavar="ID", help="a committed composite to set the entry beside")
    parser.add_argument("--drift-from", metavar="FILE",
                        help="with --compare-with: the readout that measured the judge's drift between the two")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    steps = parser.add_mutually_exclusive_group()
    steps.add_argument("--fetch", action="store_true",
                       help="first: copy each run's self_report.json, at the revision its grade names, into the record "
                            "(public GET)")
    steps.add_argument("--readouts", action="store_true",
                       help="then: write the record's readouts; without --retry, first_attempt.json alone")
    steps.add_argument("--retry-list", action="store_true",
                       help="before the retry run exists: print the tasks it should take, from first_attempt.json")
    steps.add_argument("--scope", action="store_true",
                       help="after: print the parts as src/lib/officialExperimentScope.js lists them")
    steps.add_argument("--check", action="store_true",
                       help="rebuild the committed composites (or the one named) from their own run names and "
                            "compare; write nothing")
    args = parser.parse_args(argv)
    repo_root = args.repo_root
    if args.check:
        specs = sorted((repo_root / SPECS).glob("*.json"))
        if args.composed_id:
            specs = [path for path in specs if path.stem == args.composed_id]
        if not specs:
            parser.error("no committed composite to check")
        plans = [committed(path, repo_root) for path in specs]
        return max(check(repo_root, tuple(zip((plan.payload, plan.grade_spec), compose(plan, repo_root))))
                   for plan in plans)
    if args.scope:
        if not args.composed_id:
            parser.error("--scope names the entry")
        print(scope_lines(args.composed_id, repo_root))
        return 0
    if not (args.composed_id and args.first and args.record):
        parser.error("name the entry, --first and --record, or pass --check")
    if args.drift_from and not args.compare_with:
        parser.error("--drift-from goes with --compare-with")
    plan = Composition(args.composed_id, tuple(args.first), args.retry, args.record.rstrip("/"),
                       compare_with=args.compare_with, drift_from=args.drift_from)
    if args.fetch:
        return fetch(graded_revisions(plan, repo_root), repo_root / plan.inputs)
    if args.readouts:
        for path in write_readouts(plan, repo_root):
            print(f"+ {path}")
        return 0
    if args.retry_list:
        print(retry_list(plan, repo_root))
        return 0
    outputs = compose(plan, repo_root)
    write(repo_root, tuple(zip((plan.payload, plan.grade_spec), outputs)))
    print(describe(json.loads(outputs[0])["meta"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
