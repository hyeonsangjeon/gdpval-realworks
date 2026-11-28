#!/usr/bin/env python3
"""Compose GPT-5.6 Sol's 220 tasks into one dashboard entry, exp042_sol_full220.

exp042 is a composition of four published runs, not a run. Nothing here calls a
model, reads a credential or writes to HuggingFace. The four parts are

    exp037_sol_first25 + exp039_sol_next98 + exp040_sol_last97   (first attempt, 220 tasks)
    exp041_sol_retry10                                            (retry of 10 of them)

and their ``self_report.json`` files are committed byte for byte, at the
revisions the readout pins, under
``batch-runner/docs/run_records/sol220_readout_20261128/self_reports/``. This
script reads those four files and writes two:

    batch-runner/results/exp042_sol_full220/report/report_data.json   (the leaderboard entry)
    data/grades/_composite/exp042_sol_full220.json                     (the grade card's parts file)

The overlay is ``scripts/sol_stage_readout.py --retry-stage``'s rule: a retry
part's row replaces an earlier part's row only when that row is an
infrastructure or unclassified_failure zero, and every replacement the readout
lists (``with_retry.json`` ``retried_after_infrastructure_or_unclassified_zero``)
must happen exactly once. The composed rows are checked row by row against the
committed readout JSONs, so this cannot drift from the published readout
without failing.

Which rows each figure counts:

* per-task figures (summary, sector breakdown, error tasks, file generation)
  count the 220 rows after the overlay, recounted with step 6's own rules
  (``step6_report._compute_summary`` / ``_compute_sector_breakdown``), never by
  adding the parts' figures;
* run totals count all four runs: ``meta.duration`` is the sum of their wall
  times, and the cost receipts (``build_cost_summaries``) cover all 230 attempt
  rows, the ten superseded first attempts included, so a failed attempt that
  consumed tokens does not disappear from the record.

Booked USD is never read or written here. The parts were booked on two bases
(``list_long_context`` and ``tenant_observed_20261126``); the payload names the
bases and which parts used each, and the amounts stay in the readout.

The receipts are projected with ``batch-runner/core/cost_projection.py``. A
change to that module's rules fails
``scripts/__tests__/test_compose_sol220_report.py`` on purpose: regenerate with
this script and say so in the CHANGELOG, or keep the committed payload and
record why.

    python -I scripts/compose_sol220_report.py            # write both outputs
    python -I scripts/compose_sol220_report.py --check    # rebuild in memory, compare, write nothing
    python -I scripts/compose_sol220_report.py --fetch    # get the four inputs (public GET, sha256-checked)
"""
from __future__ import annotations

import argparse
import hashlib
import importlib
import json
import sys
import urllib.request
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]
COMPOSED_ID = "exp042_sol_full220"
READOUT = "batch-runner/docs/run_records/sol220_readout_20261128"
INPUTS = f"{READOUT}/self_reports"
PAYLOAD = f"batch-runner/results/{COMPOSED_ID}/report/report_data.json"
GRADE_SPEC = f"data/grades/_composite/{COMPOSED_ID}.json"
HF_USER = "HyeonSang"
WITH_RETRY_SHA256 = "2b8ed497a20fb92d845c0bae0dc904b788395fa09145888f72f048d530b667e2"
FIRST_ATTEMPT_SHA256 = "28faec3706b281eb674a4ff7656dc2de3a8d63be1f782a04245f04dbb48cc08f"
#: scripts/sol_stage_readout.py RETRY_REPLACES: the only zeros a retry part may replace.
RETRY_REPLACES = frozenset({"infrastructure", "unclassified_failure"})
EXPERIMENT_NAME = ("GPT-5.6 Sol, all 220 tasks: exp037 + exp039 + exp040, with exp041's retry "
                   "of the 10 Azure-side failures (four runs, not one)")
GRADE_LABEL = "GPT-5.6 Sol · 220 tasks (exp037 + exp039 + exp040, retry exp041)"
NARRATIVE_NOTE = ("none: each part's narrative describes only its own stage, and exp039's and "
                  "exp040's are the model-free fallback")
OVERLAY_NOTE = ("scripts/sol_stage_readout.py --retry-stage: a retry part's row replaces an earlier "
                "part's row only when that row is an infrastructure or unclassified_failure zero")
FILE_RULE = ("first-attempt counts, then each retry part's file-requiring task moves from failed to "
             "succeeded when the retry delivered; recounted from the 220 rows")
RUN_TOTALS = ("all four runs: duration is the sum of their wall times, and cost receipts cover every "
              "attempt row, the superseded first attempts included")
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


@dataclass(frozen=True)
class Part:
    experiment_id: str
    role: str                # "first_attempt" | "retry"
    revision: str            # the readout's 「재현 방법」 1 table
    self_report_sha256: str  # same table
    grade_id: str            # top-level data/grades stem
    grade_sha256: str        # the readout's 「재현 방법」 3


PARTS = (
    Part("exp037_sol_first25", "first_attempt", "a996421bd618fbc3ccb200b9486423c6be91de4f",
         "69c1fde1512a2f900d4a93c3ef4f2dac8da290cdce9d56f723a94deab71d2b9a",
         "exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__"
         "src_87edec6c804a433a__v2.2",
         "030e088c9e749fbcdcde33a4d3d82c6e910501a3c2755bcd1f030750d8c8fb2a"),
    Part("exp039_sol_next98", "first_attempt", "ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06",
         "4b84c6157ca3f191e48415eddb3ade17c62f1fe348b32e409ed2a32c3d2231e1",
         "exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__"
         "src_f5fce752e314d028__v2.2",
         "720d7cbaae50e3c1b7cbd4f1cecb348cbdfa39f9bcf351ceaa65db60823b4389"),
    Part("exp040_sol_last97", "first_attempt", "e8048ec75f0c582bce29c0f7263c76e6926bbbc9",
         "656c775ae1d2587e76fc12f9e3b2cf376d659cf2fd2d1963e078eb43857f7b88",
         "exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__"
         "src_ee5c88d4c83496a7__v2.2",
         "bb33ebced4276c58f7d8e8cf8f6bac2a79520e664ee0791e2c0b53da8753373a"),
    Part("exp041_sol_retry10", "retry", "08ac4b300b78c0c7f56a20a23d3e6746adacf377",
         "f8328cad6409d9e5c8fb1e91ad228b20c714d446c0edd27e8562fe24da747a84",
         "exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__"
         "src_e9595b1e599952d5__v2.2",
         "f3cf1f923f5a928b579d5c739beeeaab5115631f8226681efc355b97690fbfc7"),
)
PART_BY_ID = {part.experiment_id: part for part in PARTS}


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


# --------------------------------------------------------------------------- inputs

def read_inputs(repo_root: Path = REPO_ROOT, inputs_dir: Path | None = None) -> dict[str, dict]:
    """The four parts' self_reports, each checked against its pin; refuses anything else."""
    repo_root = Path(repo_root)
    inputs_dir = Path(inputs_dir) if inputs_dir is not None else repo_root / INPUTS
    reports: dict[str, dict] = {}
    for part in PARTS:
        path = inputs_dir / f"{part.experiment_id}.self_report.json"
        raw = path.read_bytes()
        digest = _sha256(raw)
        if digest != part.self_report_sha256:
            _refuse(f"{path} sha256", part.self_report_sha256, digest)
        report = json.loads(raw)
        meta = report.get("meta") or {}
        if meta.get("experiment_id") != part.experiment_id:
            _refuse(f"{path} meta.experiment_id", part.experiment_id, meta.get("experiment_id"))
        ids = [row["task_id"] for row in report["task_results"]]
        if ids != meta.get("ordered_task_ids"):
            _refuse(f"{path} task_results order", "meta.ordered_task_ids", "a different order")
        grade_path = repo_root / "data" / "grades" / f"{part.grade_id}.json"
        grade_digest = _sha256(grade_path.read_bytes())
        if grade_digest != part.grade_sha256:
            _refuse(f"{grade_path} sha256 (a sealed stage grade moved)", part.grade_sha256, grade_digest)
        if f"__inference_{part.revision}__" not in part.grade_id:
            _refuse(f"{part.grade_id} inference revision", part.revision, part.grade_id)
        reports[part.experiment_id] = report
    first = reports[PARTS[0].experiment_id]
    for part in PARTS:
        report = reports[part.experiment_id]
        for key in ("model", "execution_mode", "condition_name", "report_scope"):
            if report["meta"][key] != first["meta"][key]:
                _refuse(f"{part.experiment_id} meta.{key}", first["meta"][key], report["meta"][key])
        fg = report["file_generation"]
        for key in CORPUS_FIELDS:
            if fg.get(key) != first["file_generation"].get(key):
                _refuse(f"{part.experiment_id} file_generation.{key}", first["file_generation"].get(key), fg.get(key))
        if fg.get("files_absent") != 0 or fg.get("dummy_files_created") != 0 \
                or fg.get("dummy_task_ids") != [] or fg.get("absent_task_ids") != []:
            raise SystemExit(f"{part.experiment_id}: no composition rule for a non-zero absent or dummy file count")
        if report.get("recovery_stats") != ZERO_RECOVERY:
            raise SystemExit(f"{part.experiment_id}: no composition rule for a non-zero recovery_stats")
    return reports


def read_readout(repo_root: Path = REPO_ROOT) -> tuple[dict, dict]:
    """with_retry.json and first_attempt.json, each checked against its sha256 in the readout."""
    out = []
    for name, expected in (("with_retry.json", WITH_RETRY_SHA256), ("first_attempt.json", FIRST_ATTEMPT_SHA256)):
        path = Path(repo_root) / READOUT / name
        raw = path.read_bytes()
        digest = _sha256(raw)
        if digest != expected:
            _refuse(f"{path} sha256", expected, digest)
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

def overlay(reports: dict[str, dict], replaces: dict[str, dict]) -> tuple[list[dict], list[dict], list[dict]]:
    """(rows, superseded, first_rows): sol_stage_readout.union's retry rule over the parts' report rows."""
    kept: dict[str, dict] = {}
    superseded: list[dict] = []
    retried: set[str] = set()
    for part in PARTS:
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
                if listed.get("replaced_cause") not in RETRY_REPLACES:
                    raise SystemExit(f"{task_id}: a retry may replace only an infrastructure or "
                                     f"unclassified_failure zero, not {listed.get('replaced_cause')}")
                if earlier.get("status") != "error":
                    raise SystemExit(f"{task_id}: a retry may replace only a row in error, and "
                                     f"{earlier['part']}'s is {earlier.get('status')}")
                superseded.append(earlier)
                del kept[task_id]
                retried.add(task_id)
            kept[task_id] = {**row, "part": part.experiment_id}
    if retried != set(replaces):
        raise SystemExit(f"the readout lists {len(replaces)} replacements and the retry parts made {len(retried)}")
    first_rows = [{**row, "part": part.experiment_id} for part in PARTS if part.role == "first_attempt"
                  for row in reports[part.experiment_id]["task_results"]]
    return list(kept.values()), superseded, first_rows


def _basename(path: str) -> str:
    return path.rsplit("/", 1)[-1]


def _cross_check(rows: list[dict], readout: dict, what: str) -> None:
    tasks = readout["tasks"]
    if [r["task_id"] for r in rows] != [t["task_id"] for t in tasks]:
        raise SystemExit(f"{what}: the composed rows are not the readout's rows in the readout's order")
    for row, task in zip(rows, tasks):
        checks = (
            ("part", row["part"], task["stage"]),
            ("status", row.get("status"), task["status"]),
            ("error_category", (row.get("observability") or {}).get("error_category"), task["error_category"]),
            ("files", [_basename(p) for p in row.get("deliverable_files") or []], task["files"]),
        )
        for name, mine, theirs in checks:
            if mine != theirs:
                _refuse(f"{what} {row['task_id']} {name}", theirs, mine)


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


def compose(repo_root: Path = REPO_ROOT, inputs_dir: Path | None = None) -> tuple[bytes, bytes]:
    """(payload bytes, grade spec bytes), deterministic: no timestamp, order fixed by PARTS and the inputs."""
    repo_root = Path(repo_root)
    reports = read_inputs(repo_root, inputs_dir)
    with_retry, first_attempt = read_readout(repo_root)
    listed = with_retry["summary"]["retried_after_infrastructure_or_unclassified_zero"]
    replaces = {e["task_id"]: e for e in listed}
    rows, superseded, first_rows = overlay(reports, replaces)
    _cross_check(rows, with_retry, "with retry")
    _cross_check(first_rows, first_attempt, "first attempt")

    summary = compute_summary(rows)
    first_summary = compute_summary(first_rows)

    # error_tasks: the parts' own entries for the rows that are still in error.
    error_tasks = []
    for part in PARTS:
        for entry in reports[part.experiment_id]["error_tasks"]:
            row = next((r for r in rows if r["task_id"] == entry["task_id"]), None)
            if row is not None and row["part"] == part.experiment_id:
                error_tasks.append({**entry, "part": part.experiment_id})
    if [e["task_id"] for e in error_tasks] != [r["task_id"] for r in rows if r.get("status") == "error"]:
        raise SystemExit("error_tasks: the parts' entries do not name exactly the rows still in error")

    # file_generation: recounted, then held to the parts' own blocks.
    for part in PARTS:
        own = reports[part.experiment_id]["file_generation"]
        part_rows = reports[part.experiment_id]["task_results"]
        if file_counts(part_rows) != tuple(own[k] for k in FILE_FIELDS):
            _refuse(f"{part.experiment_id} file_generation", tuple(own[k] for k in FILE_FIELDS), file_counts(part_rows))
    first_parts = [p for p in PARTS if p.role == "first_attempt"]
    retry_parts = [p for p in PARTS if p.role == "retry"]
    first_fg = tuple(sum(reports[p.experiment_id]["file_generation"][k] for p in first_parts) for k in FILE_FIELDS)
    if first_fg != file_counts(first_rows):
        _refuse("first-attempt file_generation", file_counts(first_rows), first_fg)
    if len(retry_parts) != 1:
        raise SystemExit("this composition has exactly one retry part")
    retry_part = retry_parts[0]
    retry_fg = tuple(reports[retry_part.experiment_id]["file_generation"][k] for k in FILE_FIELDS)
    parent_of = {r["task_id"]: r for r in superseded}
    parents_succeeded = 0
    for row in reports[retry_part.experiment_id]["task_results"]:
        parent = parent_of[row["task_id"]]
        if (row.get("policy_results") or {}).get("deliverable_only") \
                != (parent.get("policy_results") or {}).get("deliverable_only"):
            raise SystemExit(f"{row['task_id']}: the retry and its parent disagree on whether it needs files")
        parents_succeeded += file_counts([parent])[1]
    composed_succeeded = first_fg[1] + retry_fg[1] - parents_succeeded
    composed_fg = (first_fg[0], composed_succeeded, first_fg[0] - composed_succeeded)
    if composed_fg != file_counts(rows):
        _refuse("composed file_generation", file_counts(rows), composed_fg)
    corpus = reports[PARTS[0].experiment_id]["file_generation"]
    file_generation = {
        **_file_block(composed_fg),
        "files_absent": 0,
        "dummy_files_created": 0,
        "dummy_task_ids": [],
        "absent_task_ids": [],
        **{k: corpus[k] for k in ("policy_caveat", "active_policy", "policy_counts", "confidence_distribution")},
        "composition": {
            "rule": FILE_RULE,
            "first_attempt": _file_block(first_fg),
            "retry": {"part": retry_part.experiment_id, **_file_block(retry_fg)},
        },
    }

    # cost: every attempt row, the superseded ones included.
    attempts = rows + superseded
    cost_summary = compose_cost_summary(attempts)
    problem = cost_summary.get("problem_solving_cost") or {}
    own_costs = [reports[p.experiment_id]["cost_summary"]["problem_solving_cost"] for p in PARTS]
    for key in ADDITIVE_COST_COUNTS:
        expected = sum(c[key] for c in own_costs)
        if problem.get(key) != expected:
            _refuse(f"cost_summary.problem_solving_cost.{key}", expected, problem.get(key))
    tables = {c["price_table_sha256"] for c in own_costs}
    if len(tables) != 1 or problem.get("price_table_sha256") not in tables:
        raise SystemExit("cost: the parts do not share one price table, or the composed receipts name another")
    reasons = sorted({reason for c in own_costs for reason in c.get("missing_reasons") or []})
    if problem.get("missing_reasons") != reasons:
        _refuse("cost_summary missing_reasons", reasons, problem.get("missing_reasons"))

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

    basis_of = {stage: basis for basis, block in with_retry["summary"]["usd"]["by_basis"].items()
                for stage in block["stages"]}
    parts_meta = []
    for part in PARTS:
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
    seconds = sum(_minutes_seconds(reports[p.experiment_id]["meta"]["duration"]) for p in PARTS)
    retry_replaces = [{"task_id": e["task_id"], "replaced_part": e["replaced_stage"],
                       "replaced_cause": e["replaced_cause"]} for e in listed]
    first_meta = reports[PARTS[0].experiment_id]["meta"]
    payload = {
        "meta": {
            "experiment_id": COMPOSED_ID,
            "experiment_name": EXPERIMENT_NAME,
            "condition_name": first_meta["condition_name"],
            "model": first_meta["model"],
            "execution_mode": first_meta["execution_mode"],
            "date": max(reports[p.experiment_id]["meta"]["date"] for p in PARTS),
            "duration": f"{seconds // 60}m {seconds % 60}s",
            "publication_plan": "composed_from_parts",
            "report_scope": first_meta["report_scope"],
            "narrative_runtime_fingerprint": None,
            "narrative_model": None,
            "narrative_reasoning_effort": None,
            "parts": parts_meta,
            "composition": {
                "schema_version": "composed-report-v1",
                "builder": "scripts/compose_sol220_report.py",
                "readout": f"{READOUT}.md",
                "readout_json": f"{READOUT}/with_retry.json",
                "inputs": INPUTS,
                "grade_id": COMPOSED_ID,
                "overlay": OVERLAY_NOTE,
                "retry_replaces": retry_replaces,
                "per_task_figures": "the 220 rows after the overlay",
                "run_totals": RUN_TOTALS,
                "first_attempt": _completion(first_summary),
                "with_retry": _completion(summary),
                "attempt_rows": len(attempts),
                "superseded_attempt_rows": len(superseded),
                "booking_bases": {basis: [p.experiment_id for p in PARTS if basis_of[p.experiment_id] == basis]
                                  for basis in sorted({basis_of[p.experiment_id] for p in PARTS})},
                "narrative": NARRATIVE_NOTE,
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
        "recovery_stats": reports[PARTS[0].experiment_id]["recovery_stats"],
        "superseded_attempts": superseded_attempts,
    }
    spec = {
        "schema_version": "composite-grade-v1",
        "id": COMPOSED_ID,
        "experiment_id": COMPOSED_ID,
        "label": GRADE_LABEL,
        "written_by": "scripts/compose_sol220_report.py",
        "readout": f"{READOUT}.md",
        "parts": [{"experiment_id": p.experiment_id, "role": p.role, "grade_id": p.grade_id,
                   "grade_sha256": p.grade_sha256} for p in PARTS],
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


def fetch(inputs_dir: Path) -> int:
    """Public GET of each part's self_report.json at its pinned revision; never overwrites."""
    inputs_dir.mkdir(parents=True, exist_ok=True)
    for part in PARTS:
        target = inputs_dir / f"{part.experiment_id}.self_report.json"
        url = (f"https://huggingface.co/datasets/{HF_USER}/{part.experiment_id}/resolve/"
               f"{part.revision}/self_report.json")
        request = urllib.request.Request(url, headers={"User-Agent": "gdpval-realworks-compose/1"})
        with urllib.request.urlopen(request, timeout=60) as response:  # noqa: S310 - fixed https host
            body = response.read()
        digest = _sha256(body)
        if digest != part.self_report_sha256:
            print(f"{url}: sha256 {digest}, expected {part.self_report_sha256}", file=sys.stderr)
            return 1
        if target.exists():
            if target.read_bytes() != body:
                print(f"{target} exists and differs from the pinned file; refusing to overwrite", file=sys.stderr)
                return 1
            print(f"= {target} (already the pinned file)")
            continue
        target.write_bytes(body)
        print(f"+ {target} ({len(body)} bytes, sha256 {digest[:12]}…)")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--check", action="store_true", help="rebuild in memory and compare; write nothing")
    parser.add_argument("--fetch", action="store_true", help="download the four pinned inputs (public GET)")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    parser.add_argument("--inputs-dir", type=Path, default=None)
    args = parser.parse_args(argv)
    repo_root = args.repo_root
    inputs_dir = args.inputs_dir if args.inputs_dir is not None else repo_root / INPUTS
    if args.fetch:
        return fetch(inputs_dir)
    payload, spec = compose(repo_root, inputs_dir)
    outputs = ((repo_root / PAYLOAD, payload), (repo_root / GRADE_SPEC, spec))
    if args.check:
        rc = 0
        for path, body in outputs:
            committed = path.read_bytes() if path.exists() else b""
            if committed != body:
                print(f"{path} differs from a rebuild: first at {_first_difference(body, committed)}", file=sys.stderr)
                rc = 1
            else:
                print(f"= {path}")
        return rc
    for path, body in outputs:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
        print(f"+ {path} ({len(body)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
