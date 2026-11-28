"""scripts/compose_sol220_report.py: exp042_sol_full220, four published runs read as one entry.

Offline and model-free. The four stage ``self_report.json`` files are committed
verbatim under ``run_records/sol220_readout_20261128/self_reports/``, so the
builder's two outputs are rebuilt here byte for byte, every rule it applies is
held to the parts' own step 6 figures, and the composition is held row by row
to the committed readout (``with_retry.json`` / ``first_attempt.json``).

A change to ``batch-runner/core/cost_projection.py``'s rules fails
``test_the_builder_rebuilds_both_committed_files_byte_for_byte`` on purpose:
regenerate with the builder and say so in the CHANGELOG, or keep the payload
and record why.
"""
from __future__ import annotations

import copy
import hashlib
import importlib.util
import json
import re
import shutil
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT = REPO_ROOT / "scripts" / "compose_sol220_report.py"
READOUT = REPO_ROOT / "batch-runner/docs/run_records/sol220_readout_20261128"
READOUT_MD = READOUT.with_suffix(".md")
PAYLOAD = REPO_ROOT / "batch-runner/results/exp042_sol_full220/report/report_data.json"
SPEC = REPO_ROOT / "data/grades/_composite/exp042_sol_full220.json"
PRICE_TABLE = "b01b384c532b1457804e3a77713d2b079b06b363a5ff3b8b939fe65a4cb30b4e"
ZERO_RECOVERY = {
    "reflection": {"tasks_with_reflection": 0, "avg_attempts": 0, "per_attempt_avg_score": {},
                   "improved": 0, "no_change": 0, "degraded": 0},
    "resume_rounds": {"rounds_used": 0, "per_round": {}},
}
MONEY_KEYS = {"usd", "by_basis", "committed_usd", "solve_usd", "grading_usd", "ceiling_usd",
              "booked_usd", "known_booked_usd"}
ADDITIVE = ("total_tasks", "receipt_tasks", "measured_tasks", "complete_tasks", "partial_tasks",
            "unavailable_tasks", "not_run_tasks", "failed_task_count", "failed_measured_tasks",
            "successful_deliverables")


def _load():
    spec = importlib.util.spec_from_file_location("compose_sol220_report", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    # A dataclass resolves its string annotations through sys.modules, so the
    # module has to be registered before it runs.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


compose = _load()


@pytest.fixture(scope="module")
def inputs() -> dict[str, dict]:
    return compose.read_inputs(REPO_ROOT)


@pytest.fixture(scope="module")
def payload() -> dict:
    return json.loads(PAYLOAD.read_text("utf-8"))


@pytest.fixture(scope="module")
def grade_spec() -> dict:
    return json.loads(SPEC.read_text("utf-8"))


@pytest.fixture(scope="module")
def with_retry() -> dict:
    return json.loads((READOUT / "with_retry.json").read_text("utf-8"))


@pytest.fixture(scope="module")
def first_attempt() -> dict:
    return json.loads((READOUT / "first_attempt.json").read_text("utf-8"))


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


# Where a dollar key may appear. A cost receipt (any object under a
# `problem_solving_cost` or `grading_cost` key) carries priced usage, never a
# booking. `conservative_cost_usd` is each row's booked solve USD, copied
# verbatim from its part; it may sit only where step 6 put it, and a summary
# or meta field built from it would be a total that crosses a basis.
RECEIPT_KEYS = {"problem_solving_cost", "grading_cost"}
ROW_BOOKING_PATH = ("task_results", "*", "observability", "budget_metrics", "conservative_cost_usd")


def _dollar_keys_out_of_place(node, path=()) -> list[str]:
    out: list[str] = []
    if isinstance(node, dict):
        for key, value in node.items():
            here = path + (key,)
            if key == "usd" or key.endswith("_usd"):
                if key == "conservative_cost_usd":
                    if here != ROW_BOOKING_PATH:
                        out.append(".".join(here))
                elif not RECEIPT_KEYS.intersection(path):
                    out.append(".".join(here))
            out.extend(_dollar_keys_out_of_place(value, here))
    elif isinstance(node, list):
        for value in node:
            out.extend(_dollar_keys_out_of_place(value, path + ("*",)))
    return out


def _keys(node) -> list[str]:
    out: list[str] = []
    stack = [node]
    while stack:
        item = stack.pop()
        if isinstance(item, dict):
            out.extend(item)
            stack.extend(item.values())
        elif isinstance(item, list):
            stack.extend(item)
    return out


def test_the_inputs_are_the_hub_files_the_readout_pins():
    md = READOUT_MD.read_text("utf-8")
    table = {m[0]: (m[1], m[2]) for m in re.findall(
        r"^\| (exp0\d\d_\w+) \| `([0-9a-f]{40})` \| `([0-9a-f]{64})` \|$", md, re.M)}
    sealed = {m[1]: m[0] for m in re.findall(
        r"^([0-9a-f]{64})  data/grades/(exp0\d\d_[a-z0-9_]+)__…__v2\.2\.json$", md, re.M)}
    assert len(table) == 4 and len(sealed) == 4
    for part in compose.PARTS:
        assert table[part.experiment_id] == (part.revision, part.self_report_sha256)
        assert sealed[part.experiment_id] == part.grade_sha256
        copy_path = REPO_ROOT / compose.INPUTS / f"{part.experiment_id}.self_report.json"
        assert _sha(copy_path) == part.self_report_sha256
        assert _sha(REPO_ROOT / "data/grades" / f"{part.grade_id}.json") == part.grade_sha256
        assert f"__inference_{part.revision}__" in part.grade_id


def test_the_builder_rebuilds_both_committed_files_byte_for_byte():
    payload_bytes, spec_bytes = compose.compose(REPO_ROOT)
    assert payload_bytes == PAYLOAD.read_bytes()
    assert spec_bytes == SPEC.read_bytes()
    assert compose.main(["--check"]) == 0


def test_the_builders_rules_reproduce_each_parts_own_step6_figures(inputs):
    for experiment_id, report in inputs.items():
        rows = report["task_results"]
        assert compose.compute_summary(rows) == report["summary"], experiment_id
        assert compose.compute_sector_breakdown(rows) == report["sector_breakdown"], experiment_id
        assert compose.compose_cost_summary(rows) == report["cost_summary"], experiment_id
        fg = report["file_generation"]
        assert compose.file_counts(rows) == (fg["needs_files_total"], fg["files_succeeded"], fg["files_failed"])


def test_the_overlay_is_the_readouts(payload, with_retry, first_attempt, inputs):
    rows = payload["task_results"]
    assert [r["task_id"] for r in rows] == [t["task_id"] for t in with_retry["tasks"]]
    for row, task in zip(rows, with_retry["tasks"]):
        assert row["part"] == task["stage"]
        assert row["status"] == task["status"]
        assert (row.get("observability") or {}).get("error_category") == task["error_category"]
        assert [p.rsplit("/", 1)[-1] for p in row.get("deliverable_files") or []] == task["files"]
    replaces = {e["task_id"]: e for e in with_retry["summary"]["retried_after_infrastructure_or_unclassified_zero"]}
    _, superseded, first_rows = compose.overlay(inputs, replaces)
    assert [r["task_id"] for r in first_rows] == [t["task_id"] for t in first_attempt["tasks"]]
    for row, task in zip(first_rows, first_attempt["tasks"]):
        assert row["part"] == task["stage"] and row["status"] == task["status"]
    assert payload["meta"]["composition"]["retry_replaces"] == [
        {"task_id": e["task_id"], "replaced_part": e["replaced_stage"], "replaced_cause": e["replaced_cause"]}
        for e in with_retry["summary"]["retried_after_infrastructure_or_unclassified_zero"]
    ]
    assert len(superseded) == 10
    assert all(s["status"] == "error" for s in superseded)
    assert [(s["part"], s["task_id"]) for s in superseded] == [
        (e["replaced_stage"], e["task_id"])
        for e in with_retry["summary"]["retried_after_infrastructure_or_unclassified_zero"]
    ]
    assert [(s["part"], s["task_id"]) for s in payload["superseded_attempts"]] == [
        (s["part"], s["task_id"]) for s in superseded]


def test_summary_and_sectors_are_recounted_from_the_220_rows(payload, inputs):
    assert payload["summary"] == {
        "total_tasks": 220, "success_count": 215, "success_rate_pct": 97.7, "error_count": 5, "retried_count": 0,
        "avg_qa_score": None, "min_qa_score": None, "max_qa_score": None,
        "avg_latency_ms": 536795, "max_latency_ms": 1590554, "total_latency_ms": 118095005,
    }
    sectors = payload["sector_breakdown"]
    assert sum(s["total"] for s in sectors) == 220
    assert sum(s["success"] for s in sectors) == 215
    naive = sum(s["total"] for r in inputs.values() for s in r["sector_breakdown"])
    assert naive == 230, "the naive stage sum would count the ten retried tasks twice"
    error_rows = [r for r in payload["task_results"] if r["status"] == "error"]
    assert [e["task_id"] for e in payload["error_tasks"]] == [r["task_id"] for r in error_rows]
    assert len(error_rows) == 5
    assert sum(len(r["error_tasks"]) for r in inputs.values()) == 15
    part_of = {r["task_id"]: r["part"] for r in payload["task_results"]}
    assert all(e["part"] == part_of[e["task_id"]] for e in payload["error_tasks"])


def test_file_generation_is_recounted_not_summed(payload, inputs):
    fg = payload["file_generation"]
    assert (fg["needs_files_total"], fg["files_succeeded"], fg["files_failed"]) == (185, 181, 4)
    assert fg["composition"]["first_attempt"] == {"needs_files_total": 185, "files_succeeded": 172, "files_failed": 13}
    assert fg["composition"]["retry"] == {"part": "exp041_sol_retry10", "needs_files_total": 9,
                                          "files_succeeded": 9, "files_failed": 0}
    assert compose.file_counts(payload["task_results"]) == (185, 181, 4)
    naive = tuple(sum(r["file_generation"][k] for r in inputs.values())
                  for k in ("needs_files_total", "files_succeeded", "files_failed"))
    assert naive == (194, 181, 13) != (185, 181, 4)


def test_corpus_level_fields_are_copied_once(payload, inputs):
    for key in ("active_policy", "policy_counts", "confidence_distribution", "policy_caveat"):
        for report in inputs.values():
            assert payload["file_generation"][key] == report["file_generation"][key], key


def test_retried_count_keeps_its_definition(payload):
    assert payload["summary"]["retried_count"] == 0
    assert sum(1 for r in payload["task_results"] if r.get("retried")) == 0
    assert payload["recovery_stats"] == ZERO_RECOVERY
    assert [p["role"] for p in payload["meta"]["parts"]].count("retry") == 1
    assert len(payload["meta"]["composition"]["retry_replaces"]) == 10


def test_cost_receipts_cover_every_attempt(payload, inputs):
    assert list(payload["cost_summary"]) == ["problem_solving_cost"]
    problem = payload["cost_summary"]["problem_solving_cost"]
    assert problem["total_tasks"] == 230 == len(payload["task_results"]) + len(payload["superseded_attempts"])
    failed = sum(1 for r in payload["task_results"] + payload["superseded_attempts"] if r["status"] != "success")
    assert problem["failed_task_count"] == 15 == failed
    for key in ADDITIVE:
        assert problem[key] == sum(r["cost_summary"]["problem_solving_cost"][key] for r in inputs.values()), key
    assert problem["price_table_sha256"] == PRICE_TABLE
    assert "cost_ledger" not in payload
    assert not (PAYLOAD.parent / "derived_cost.json").exists()
    parents = {(r["meta"]["experiment_id"], row["task_id"]): row
               for r in inputs.values() for row in r["task_results"]}
    for s in payload["superseded_attempts"]:
        assert s["problem_solving_cost"] == parents[(s["part"], s["task_id"])]["problem_solving_cost"]


def test_no_money_figure_crosses_a_basis(payload):
    assert [k for k in _keys(payload) if k in MONEY_KEYS] == []
    assert _dollar_keys_out_of_place(payload) == []
    # The row bookings are there, verbatim, and on both bases: nothing above
    # may total them.
    assert sum(1 for r in payload["task_results"]
               if "conservative_cost_usd" in r["observability"]["budget_metrics"]) == 220
    bases = payload["meta"]["composition"]["booking_bases"]
    assert all(isinstance(p, str) for parts in bases.values() for p in parts)
    for part in payload["meta"]["parts"]:
        assert part["booking_basis"] in bases
        assert part["experiment_id"] in bases[part["booking_basis"]]


def test_the_dollar_key_walk_catches_a_total_of_the_row_bookings(payload):
    """NEGATIVE CONTROL: a summary field that totals the bookings, or any
    other `_usd` key outside a receipt, fails the walk above."""
    planted = json.loads(json.dumps(payload))
    planted["summary"]["conservative_cost_usd"] = 1.0
    planted["meta"]["composition"]["solve_total_usd"] = 1.0
    planted["superseded_attempts"][0]["conservative_cost_usd"] = 1.0
    assert sorted(_dollar_keys_out_of_place(planted)) == [
        "meta.composition.solve_total_usd",
        "summary.conservative_cost_usd",
        "superseded_attempts.*.conservative_cost_usd",
    ]


def test_the_narrative_is_the_model_free_shape(payload):
    assert payload["narrative"] == {"overview": "", "quality_analysis": "", "failure_patterns": "",
                                    "recommendations": "", "grading_referenced": False, "grade_source": None}
    for key in ("narrative_model", "narrative_reasoning_effort", "narrative_runtime_fingerprint"):
        assert payload["meta"][key] is None
    assert "narrative_error" not in payload


def test_run_totals_and_per_task_figures_say_which_rows_they_count(payload, inputs, with_retry, first_attempt):
    def seconds(text: str) -> int:
        minutes, secs = text.removesuffix("s").split("m ")
        return int(minutes) * 60 + int(secs)

    total = sum(seconds(r["meta"]["duration"]) for r in inputs.values())
    assert payload["meta"]["duration"] == f"{total // 60}m {total % 60}s" == "2100m 36s"
    assert payload["meta"]["date"] == max(r["meta"]["date"] for r in inputs.values()) == "2026-11-27"
    summary = payload["summary"]
    assert summary["total_latency_ms"] == round(sum(t["solve_seconds"] for t in with_retry["tasks"]) * 1000)
    assert round(summary["avg_latency_ms"] / 60000, 1) == with_retry["summary"]["time"]["solve_minutes_per_task_mean"]
    replaces = {e["task_id"]: e for e in with_retry["summary"]["retried_after_infrastructure_or_unclassified_zero"]}
    _, _, first_rows = compose.overlay(inputs, replaces)
    first = compose.compute_summary(first_rows)
    assert round(first["avg_latency_ms"] / 60000, 1) == first_attempt["summary"]["time"]["solve_minutes_per_task_mean"]
    assert payload["meta"]["composition"]["first_attempt"] == {
        "total_tasks": 220, "success_count": 205, "error_count": 15, "success_rate_pct": 93.2}


def test_meta_parts_pin_each_stage_dataset(payload, inputs, with_retry):
    basis_of = {stage: basis for basis, block in with_retry["summary"]["usd"]["by_basis"].items()
                for stage in block["stages"]}
    expected_rows = {"exp037_sol_first25": (25, 0), "exp039_sol_next98": (94, 4),
                     "exp040_sol_last97": (91, 6), "exp041_sol_retry10": (10, 0)}
    assert [p["experiment_id"] for p in payload["meta"]["parts"]] == [p.experiment_id for p in compose.PARTS]
    for meta_part, pin in zip(payload["meta"]["parts"], compose.PARTS):
        report = inputs[pin.experiment_id]
        assert meta_part["repo_id"] == f"HyeonSang/{pin.experiment_id}"
        assert meta_part["revision"] == pin.revision
        assert meta_part["self_report_sha256"] == pin.self_report_sha256
        assert meta_part["hub_cost_ledger"] == report["cost_ledger"]
        assert (REPO_ROOT / "data/grades" / f"{meta_part['grade_id']}.json").is_file()
        images = {(((r.get("observability") or {}).get("runner_evidence") or {}).get("observation") or {})
                  .get("image_version") for r in report["task_results"]}
        assert len(images) == 1 and meta_part["runner_image"] == images.pop()
        assert meta_part["booking_basis"] == basis_of[pin.experiment_id]
        assert (meta_part["rows_used"], meta_part["rows_superseded"]) == expected_rows[pin.experiment_id]


def test_every_deliverable_path_is_in_its_parts_dataset(payload):
    paths = [(row["task_id"], p) for row in payload["task_results"] for p in row.get("deliverable_files") or []]
    assert len(paths) == 678
    assert all(p.startswith(f"deliverable_files/{task_id}/") for task_id, p in paths)


def test_the_builder_refuses_a_changed_input(tmp_path):
    inputs_dir = tmp_path / "self_reports"
    shutil.copytree(REPO_ROOT / compose.INPUTS, inputs_dir)
    target = inputs_dir / "exp039_sol_next98.self_report.json"
    raw = bytearray(target.read_bytes())
    raw[-2] = ord(" ") if raw[-2] != ord(" ") else ord("\t")
    target.write_bytes(bytes(raw))
    with pytest.raises(SystemExit, match="sha256"):
        compose.read_inputs(REPO_ROOT, inputs_dir)


def _synthetic(inputs: dict[str, dict]) -> tuple[dict[str, dict], dict[str, dict]]:
    """A deep copy of the real parts and the readout's replacement list, to break one rule at a time."""
    reports = copy.deepcopy(inputs)
    with_retry = json.loads((READOUT / "with_retry.json").read_text("utf-8"))
    replaces = {e["task_id"]: dict(e) for e in with_retry["summary"]["retried_after_infrastructure_or_unclassified_zero"]}
    return reports, replaces


def test_the_overlay_refuses_what_the_readout_refuses(inputs):
    retry = "exp041_sol_retry10"
    first_retry_task = inputs[retry]["task_results"][0]["task_id"]

    # A retry over a row that succeeded.
    reports, replaces = _synthetic(inputs)
    parent = replaces[first_retry_task]["replaced_stage"]
    for row in reports[parent]["task_results"]:
        if row["task_id"] == first_retry_task:
            row["status"] = "success"
    with pytest.raises(SystemExit, match="only a row in error"):
        compose.overlay(reports, replaces)

    # A retry for a task no part lost.
    reports, replaces = _synthetic(inputs)
    reports[retry]["task_results"].append({**reports[retry]["task_results"][0], "task_id": "not-a-lost-task"})
    with pytest.raises(SystemExit, match="no earlier part lost or the readout does not list"):
        compose.overlay(reports, replaces)

    # A task in two first-attempt parts.
    reports, replaces = _synthetic(inputs)
    reports["exp039_sol_next98"]["task_results"].append(reports["exp037_sol_first25"]["task_results"][0])
    with pytest.raises(SystemExit, match="counts every task once"):
        compose.overlay(reports, replaces)

    # The readout names another part as the one replaced.
    reports, replaces = _synthetic(inputs)
    replaces[first_retry_task]["replaced_stage"] = "exp037_sol_first25"
    with pytest.raises(SystemExit, match="replaced part"):
        compose.overlay(reports, replaces)

    # A replaced cause outside the two a retry may replace.
    reports, replaces = _synthetic(inputs)
    replaces[first_retry_task]["replaced_cause"] = "content_filter"
    with pytest.raises(SystemExit, match="infrastructure or unclassified_failure"):
        compose.overlay(reports, replaces)

    # A listed replacement nobody made.
    reports, replaces = _synthetic(inputs)
    replaces["never-retried"] = {"task_id": "never-retried", "replaced_stage": "exp039_sol_next98",
                                 "replaced_cause": "infrastructure"}
    with pytest.raises(SystemExit, match="replacements"):
        compose.overlay(reports, replaces)
