"""scripts/astra_p2_readout.py: P2's readout, as docs/astra-preregistration.md and amendments 1-5 fix it.

* The frozen panel, exact scores in hundredths, and every threshold, the
  seed and the resample count pinned to the pre-registration's own text.
* Section 7's statistic against a float reference; section 8's P2 rule on
  each boundary; section 11's stop rules (the token band, Azure-side
  clusters, reroutes) on theirs.
* The regrades, the November mapping and the second judge's log lines, and
  everything each refuses.
* Money on each basis apart, the USD 3,000 check undetermined until its
  figures are given, and section 9's table reproduced.
* sol_stage_readout.grader_identity taking the config that marked a grade.
* The whole readout end to end on synthetic stages: the full readout, and
  check mode, which prints no score and no Astra-vs-Sol comparison.

Model-free and offline. Every P2 input is synthetic; the one test that reads
committed November grades reproduces the panel mean section 14 discloses.
"""
from __future__ import annotations

import hashlib
import importlib.util
import inspect
import json
import random
import re
import socket
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fractions import Fraction
from pathlib import Path

import pytest
import yaml

import test_sol_stage_readout as base
from test_sol_stage_readout import RENDERER, _readout, _this_tree_hash, _write_stage

REPO_ROOT = base.REPO_ROOT
SCRIPT = REPO_ROOT / "scripts" / "astra_p2_readout.py"
DOC = REPO_ROOT / "docs/astra-preregistration.md"
AMENDMENT_4 = REPO_ROOT / "docs/astra-preregistration-amendment-4.md"
CONFIGS = REPO_ROOT / "batch-runner/grading_configs"
EXP048, EXP049 = "exp048_astra_head20", "exp049_sol_ctl20"
ASTRA, TENANT = "astra_list_20261216", "tenant_observed_20261126"
#: The published revisions each second judge's approval pins (amendments 4 and 5).
REV048, REV049 = "3194c699e9805305dfec291a6bab265d4a985d68", "be5134e92223595e8e4c57b573b8be62364c2052"
REGRADE_PARTS = {"exp037_panel_r2": "exp037_sol_first25", "exp039_panel_r2": "exp039_sol_next98",
                 "exp040_panel_r2": "exp040_sol_last97", "exp041_panel_r2": "exp041_sol_retry10"}


def _load():
    spec = importlib.util.spec_from_file_location("astra_p2_readout", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    # Its dataclasses resolve their (postponed) annotations through sys.modules.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


P2 = _load()
PANEL = P2.panel_order(DOC.read_text(encoding="utf-8"))
#: The committed with_retry.json pin, before any fixture replaces it.
COMMITTED_WITH_RETRY_SHA256 = P2.WITH_RETRY_SHA256
BE830 = PANEL[4]


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in readout tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _section(text: str, heading: str) -> str:
    return text.split(heading, 1)[1].split("\n## ", 1)[0]


def _rows(values: dict[str, int | None], cls: dict[str, str] | None = None) -> dict:
    """{task: Row}: a value in hundredths is a judged row; None is a row with no score."""
    cls = cls or {}
    return {task: P2.Row(task_id=task, judged=value is not None, pct_h=value,
                         cls=cls.get(task, "judged" if value is not None else "azure_side"),
                         grade_error=None if value is not None else "no_deliverables")
            for task, value in values.items()}


def _regrade_tasks(config: str) -> list[str]:
    return yaml.safe_load((CONFIGS / f"{config}.yaml").read_text(encoding="utf-8"))["rerun_identity"]["task_ids"]


# -- the panel and exact scores -----------------------------------------------------------


def test_the_panel_is_section_4s_frozen_list():
    assert len(PANEL) == 20 and PANEL[0].startswith("b7a5912e") and BE830.startswith("be830ca0")
    assert P2._controls().ordered_task_ids_sha256(PANEL) == P2.PANEL_SHA256
    text = DOC.read_text(encoding="utf-8")
    swapped = text.replace("| 1 | `b7a5912e", "| 1 | `XXXX").replace("| 2 | `1752cb53", "| 1 | `b7a5912e") \
        .replace("| 1 | `XXXX", "| 2 | `1752cb53")
    with pytest.raises(SystemExit, match="not rows 1 to 20"):
        P2.panel_order(swapped)
    reordered = text.replace("`b7a5912e-0e63-41f5-8c22-9cdb8f46ab01`", "`TMP`").replace(
        "`1752cb53-5983-46b6-92ee-58ac85a11283`", "`b7a5912e-0e63-41f5-8c22-9cdb8f46ab01`").replace(
        "`TMP`", "`1752cb53-5983-46b6-92ee-58ac85a11283`")
    with pytest.raises(SystemExit, match="not the frozen panel"):
        P2.panel_order(reordered)
    with pytest.raises(SystemExit, match="not rows 1 to 20"):
        P2.panel_order(text.replace("| 20 | `19403010-3e5c-494e-a6d3-13594e99f6af` |\n", ""))


@pytest.mark.parametrize("value, expected", [(80.27, 8027), (43.2, 4320), ("43.2", 4320), (0.0, 0), (100.0, 10000),
                                             (5, 500), (-1.5, -150), (Decimal("92.84"), 9284)])
def test_a_score_is_held_in_exact_hundredths(value, expected):
    assert P2.hundredths(value) == expected


@pytest.mark.parametrize("value", [80.275, "1.001", True, None, float("nan"), "x"])
def test_a_score_with_more_than_two_decimals_is_refused(value):
    with pytest.raises(SystemExit):
        P2.hundredths(value)


def test_reports_print_two_decimals_from_the_exact_value():
    assert P2.two_dp(Fraction(1, 200)) == "0.01" and P2.two_dp(Fraction(-1, 200)) == "-0.01"
    assert P2.two_dp(Fraction(49999, 10000)) == "5.00" and P2.two_dp(Fraction(5)) == "5.00"
    assert P2._fmt_h(-5) == "-0.05" and P2._fmt_h(8027) == "80.27" and P2._fmt_h(None) == "-"


def test_every_threshold_the_seed_and_the_count_are_the_preregistrations_text():
    text = DOC.read_text(encoding="utf-8")
    seven = _section(text, "## 7. Statistic")
    assert "`rng = random.Random(20261217)`" in seven and P2.SEED == 20261217
    assert "100,000 resamples" in seven and P2.RESAMPLES == 100_000
    assert "(index 4999)" in seven and P2.LB_INDEX == 4999 == P2.RESAMPLES // 20 - 1
    assert "`rng.randrange(n)`, one after another" in seven
    assert "Decisions use unrounded values; reports print two decimals." in seven
    signature = inspect.signature(P2.bootstrap_lb).parameters
    assert signature["seed"].default == 20261217 and signature["resamples"].default == 100_000
    eight = _section(text, "## 8. Decision rules").split("**P2b", 1)[0]
    assert "NO-GO (futility) if the mean delta is below +1.5 pp, or Astra's model-side failures are above 5 of 20." \
        in eight
    assert ("GO if the mean delta is at least +5 pp, LB > 0, Astra's model-side failures are at most 3 of 20, and "
            "the D1\n  projection is within the whole-plan ceiling (section 12).") in eight
    assert "Otherwise gray: P2b, asked separately." in eight
    assert (P2.FUTILITY_MEAN, P2.MODEL_SIDE_NO_GO_ABOVE, P2.GO_MEAN, P2.MODEL_SIDE_GO_AT_MOST) == (
        Fraction(3, 2), 5, Fraction(5), 3)
    assert "Whole-plan real-cost ceiling: USD 3,000. Any projection above it stops and asks." in text
    assert P2.WHOLE_PLAN_CEILING_USD == Decimal("3000")
    eleven = _section(text, "## 11. Stop rules")
    assert "above USD 10.60, stop and re-size" in eleven and P2.BOOKED_SOLVE_STOP_ABOVE_USD == Decimal("10.60")
    assert "minutes per task above 15.6" in eleven and P2.MINUTES_STOP_ABOVE == Fraction("15.6")
    assert "3 or more within 10 minutes, pause and\n  ask" in eleven
    assert (P2.AZURE_CLUSTER_COUNT, P2.AZURE_CLUSTER_SECONDS) == (3, 600)
    assert "3 or more of 20 (P2, either model)" in eleven and P2.CONTENT_FILTER_STOP_AT == 3
    assert "Timeouts above 10% of a stage's attempts: hold and ask." in eleven
    assert P2.TIMEOUT_SHARE_ABOVE == Fraction(1, 10)
    bands = dict(re.findall(r"^\| (uncached input|cached input|output) (?:\(reasoning included\) )?\| [0-9,]+ \| "
                            r"[0-9,.]+ \| ([0-9,.]+ to [0-9,.]+) \|$", eleven, flags=re.MULTILINE))
    for meter, label in (("uncached_input", "uncached input"), ("cached_input", "cached input"), ("output", "output")):
        low, high = (Fraction(part.replace(",", "")) for part in bands[label].split(" to "))
        assert P2.TOKEN_BANDS[meter] == (low, high)
    assert "Simulated, 40,000 runs per cell" in _section(text, "## 9. Operating") and P2.OC_RUNS == 40_000
    assert "or by 5 pp or more" in AMENDMENT_4.read_text(encoding="utf-8") and P2.DEPENDENCE_GAP == 5


# -- section 7 --------------------------------------------------------------------------------


def _reference(deltas_pp: list[float]) -> tuple[float, float]:
    """Section 7 as its text reads, in floats."""
    rng = random.Random(20261217)
    n = len(deltas_pp)
    means = sorted(sum(deltas_pp[rng.randrange(n)] for _ in range(n)) / n for _ in range(100_000))
    return sum(deltas_pp) / n, means[4999]


def test_the_bootstrap_is_section_7s_and_exact():
    deltas = [612, -340, 1250, 75, 0, 990, -1210, 433, 517, 2088, -95, 301, 1402, -77, 860, 15, 640, -512, 333]
    snapshot = list(deltas)
    mean, lb = P2.bootstrap_lb(deltas)
    assert deltas == snapshot  # not re-sorted, not changed
    reference_mean, reference_lb = _reference([delta / 100 for delta in deltas])
    assert mean == Fraction(sum(deltas), 1900) and abs(float(mean) - reference_mean) < 1e-9
    assert abs(float(lb) - reference_lb) < 1e-9
    # A fresh Random per call: the same input gives the same bound, whatever ran between, and the
    # process-wide generator is left as it was (no random.seed).
    random.seed(1)
    random.random()
    state = random.getstate()
    assert P2.bootstrap_lb(deltas) == (mean, lb)
    assert random.getstate() == state
    # The deltas are resampled in the order given (panel order), so another order is another draw.
    assert P2.bootstrap_lb(sorted(deltas), resamples=2000) != P2.bootstrap_lb(deltas, resamples=2000)


def test_the_bootstrap_on_its_edges():
    assert P2.bootstrap_lb([250] * 7, resamples=2000) == (Fraction(5, 2), Fraction(5, 2))
    assert P2.bootstrap_lb([123], resamples=2000) == (Fraction(123, 100), Fraction(123, 100))
    with pytest.raises(SystemExit, match="nothing to resample"):
        P2.bootstrap_lb([])
    with pytest.raises(SystemExit, match="integer hundredths"):
        P2.bootstrap_lb([1.5, 2.0])


def test_pairs_are_the_tasks_judged_for_both_in_panel_order():
    astra = _rows({task: 5000 + index for index, task in enumerate(PANEL)})
    astra[BE830] = P2.Row(task_id=BE830, judged=False, pct_h=None, cls="azure_side", grade_error="no_deliverables")
    sol = _rows({task: 4000 for task in reversed(PANEL)})
    result = P2.pairs(astra, sol, PANEL)
    assert [task for task, _delta in result] == [task for task in PANEL if task != BE830]
    assert result[0] == (PANEL[0], 1000) and len(result) == 19
    assert len(P2.pairs(astra, sol, PANEL, exclude={PANEL[0]})) == 18


# -- section 8 --------------------------------------------------------------------------------


@pytest.mark.parametrize("mean, lb, model_side, projection, verdict", [
    ("1.49", "1", 0, "100", "NO-GO"),
    ("1.50", "1", 0, "100", "gray"),
    ("10", "5", 6, "100", "NO-GO"),
    ("10", "5", 5, "100", "gray"),
    ("10", "5", 4, "100", "gray"),
    ("10", "5", 3, "100", "GO"),
    ("5.00", "0", 0, "100", "gray"),
    ("5.00", "0.01", 0, "100", "GO"),
    ("4.99", "1", 0, "100", "gray"),
    ("6", "1", 0, "3000.00", "GO"),
    ("6", "1", 0, "3000.01", "gray"),
    ("6", "1", 0, None, "undetermined"),
    ("1.49", "1", 0, None, "NO-GO"),
    ("3", "1", 0, None, "gray"),
])
def test_d5_is_section_8s_p2_rule_on_every_boundary(mean, lb, model_side, projection, verdict):
    decision = P2.d5(Fraction(mean), Fraction(lb), model_side, None if projection is None else Decimal(projection), [])
    assert decision["verdict"] == verdict
    above = projection is not None and Decimal(projection) > 3000
    assert decision["outcome"] == ("HOLD" if above else verdict)
    assert bool(decision["holds"]) == above


@pytest.mark.parametrize("model_side, verdict", [(6, "NO-GO"), (5, "undetermined")])
def test_with_no_task_judged_for_both_the_model_side_clause_still_decides(model_side, verdict):
    """Section 8: NO-GO if Astra's model-side failures are above 5 of 20; that clause needs no mean."""
    decision = P2.d5_decision(P2.statistic([]), model_side, Decimal("100"), ["a hold"])
    assert decision["verdict"] == verdict and decision["outcome"] == "HOLD"
    assert decision["holds"] == ["a hold", "no task judged for both"]
    assert decision["conditions"] == {"model_side_of_20": model_side, "model_side_above_5": model_side > 5}
    paired = P2.d5_decision(P2.statistic([(PANEL[0], 600)]), 0, Decimal("100"), [])
    assert paired == P2.d5(Fraction(6), Fraction(6), 0, Decimal("100"), [])


def test_a_hold_beside_the_verdict_holds_the_outcome():
    decision = P2.d5(Fraction(6), Fraction(1), 0, Decimal("100"), ["exp049: a non-dated reroute"])
    assert decision["verdict"] == "GO" and decision["outcome"] == "HOLD"
    assert decision["conditions"]["mean_delta"] == "6.00" and decision["conditions"]["projection_within_3000"]


@pytest.mark.parametrize("items, add, status, total", [
    ([], False, "undetermined", None),
    ([("spent", "booked:astra_list_20261216", "100"), ("rest", "booked:tenant_observed_20261126", "200")], False,
     "undetermined", None),
    ([("spent", "booked:astra_list_20261216", "100"), ("rest", "booked:tenant_observed_20261126", "200")], True,
     "within", "300"),
    ([("spent", "real", "1000"), ("projected", "real", "2000.00")], False, "within", "3000.00"),
    ([("spent", "real", "1000"), ("projected", "real", "2000.01")], False, "above", "3000.01"),
])
def test_the_whole_plan_check_reads_only_the_figures_given(items, add, status, total):
    check = P2.projection_check([(label, basis, Decimal(usd)) for label, basis, usd in items], add)
    assert check["status"] == status and check["total_usd"] == total
    assert check["bases_added_by_owner_decision"] == (add and len({b for _l, b, _u in items}) > 1)


# -- outcome classes and the stage readout ------------------------------------------------------


def _ssr_doc(experiment_id: str, overrides: dict[str, dict] | None = None) -> dict:
    tasks = []
    for index, task in enumerate(PANEL):
        row = {"stage": experiment_id, "task_id": task, "cause": "judged", "error_category": None,
               "grade_error": None, "pct": 50.0 + index}
        row.update((overrides or {}).get(task, {}))
        tasks.append(row)
    return {"summary": {}, "tasks": tasks}


def test_stage_rows_class_each_task_as_section_6_does():
    doc = _ssr_doc(EXP048, {BE830: {"cause": "infrastructure", "error_category": "transport_error",
                                    "grade_error": "no_deliverables", "pct": 0.0},
                            PANEL[6]: {"cause": "unclassified_failure", "error_category": "turn_failed",
                                       "grade_error": "no_deliverables", "pct": 0.0},
                            PANEL[7]: {"cause": "content_filter", "error_category": "content_filtered",
                                       "grade_error": "no_deliverables", "pct": 0.0}})
    rows = P2.stage_rows(doc, EXP048, PANEL)
    assert rows[BE830].cls == "azure_side" and not rows[BE830].judged and rows[BE830].pct_h is None
    assert rows[PANEL[0]].pct_h == 5000 and rows[PANEL[6]].cls == "unclassified"
    counts = P2._class_counts(rows)
    # Section 6: an unresolved unclassified row counts as model-side.
    assert (counts["model_side"], counts["content_filter"], counts["unclassified"], counts["azure_side"]) == (
        2, 1, 1, 1)
    resolved, applied = P2.resolve_unclassified(rows, EXP048, {(EXP048, PANEL[6]): "HTTP 507 in step 2 log"})
    assert resolved[PANEL[6]].cls == "azure_side" and applied[0]["log_line"] == "HTTP 507 in step 2 log"
    assert P2._class_counts(resolved)["model_side"] == 1
    with pytest.raises(SystemExit, match="only an unclassified row"):
        P2.resolve_unclassified(rows, EXP048, {(EXP048, PANEL[0]): "x"})
    with pytest.raises(SystemExit, match="cites the parent job log"):
        P2.resolve_unclassified(rows, EXP048, {(EXP048, PANEL[6]): " "})


def test_stage_rows_refuse_another_stage_or_order():
    with pytest.raises(SystemExit, match="not exp048_astra_head20's alone"):
        P2.stage_rows(_ssr_doc(EXP049), EXP048, PANEL)
    doc = _ssr_doc(EXP048)
    doc["tasks"] = doc["tasks"][1:] + doc["tasks"][:1]
    with pytest.raises(SystemExit, match="panel order"):
        P2.stage_rows(doc, EXP048, PANEL)
    with pytest.raises(SystemExit, match="more than two decimals"):
        P2.stage_rows(_ssr_doc(EXP048, {PANEL[0]: {"pct": 80.275}}), EXP048, PANEL)


def _grade(experiment_id: str, tasks: list[str], values: dict[str, float | None], *, status: str = "final",
           revision: str = REV048, config: str = "exp048_v2_sol_max", judge: str = "gpt-5.6-sol",
           maximum: dict[str, int] | None = None) -> dict:
    rows = []
    for task in tasks:
        value = values.get(task)
        full = (maximum or {}).get(task, 100)
        if value is None:
            rows.append({"task_id": task, "error": "no_deliverables", "pct": 0.0, "total_max": full,
                         "score_excluded_max": 0})
        else:
            rows.append({"task_id": task, "error": None, "pct": value, "pct_full_denominator": value,
                         "total_max": full, "score_excluded_max": 0})
    controls = P2._controls()
    return {"experiment_id": experiment_id, "run_status": status, "source_inference_revision": revision,
            "expected_ordered_task_ids_sha256": controls.ordered_task_ids_sha256(tasks),
            "judge": {"model": judge, "reasoning_effort": "max", "config_name": config},
            "prompt": {"version": "v2.2"}, "rubric": {"commit_sha": "11e7900cdcac61bc4daf59e65feb238acda98fbf"},
            "renderer_fingerprint": RENDERER, "graded_at": "2026-12-19T12:00:00Z", "tasks": rows}


def test_a_primary_grade_is_final_on_the_panel_and_judged_by_sol():
    grade = _grade(EXP048, PANEL, {task: 60.0 for task in PANEL if task != BE830}, maximum={BE830: 77})
    rows = P2.primary_grade(grade, EXP048, PANEL)
    assert rows[BE830].full_max == 77 and not rows[BE830].judged and rows[PANEL[0]].pct_h == 6000
    for change, message in (({"run_status": "partial"}, "not final"), ({"experiment_id": EXP049}, "not a grade"),
                            ({"judge": {"model": "gpt-6.3-astra", "reasoning_effort": "max"}}, "judged by")):
        with pytest.raises(SystemExit, match=message):
            P2.primary_grade({**grade, **change}, EXP048, PANEL)
    with pytest.raises(SystemExit, match="panel order"):
        P2.primary_grade({**grade, "tasks": grade["tasks"][::-1]}, EXP048, PANEL)
    staged = P2.stage_rows(_ssr_doc(EXP048, {BE830: {"cause": "infrastructure", "pct": 0.0}}), EXP048, PANEL)
    with pytest.raises(SystemExit, match="disagree"):
        P2.cross_check(staged, rows, EXP048)


# -- the regrades and November -----------------------------------------------------------------


def _regrade(config: str, **change) -> dict:
    approval = P2._approval_for_config(config)
    tasks = _regrade_tasks(config)
    grade = _grade(approval.experiment_id, tasks, {task: 70.0 for task in tasks}, status="diagnostic",
                   revision=approval.inference_revision, config=config)
    grade.update(change)
    return grade


def test_the_regrades_are_checked_against_their_approvals_and_partition_the_panel():
    subsets = {config: P2.subset_grade(_regrade(config), config) for config in P2.REGRADE_CONFIGS}
    mapping = P2.regrades(subsets, PANEL)
    assert list(mapping) == PANEL
    assert mapping["46b34f78-6c06-4416-87e2-77b6d8b20ce9"][0] == "exp041_panel_r2"
    assert Counter_of(config for config, _row in mapping.values()) == {
        "exp037_panel_r2": 2, "exp039_panel_r2": 7, "exp040_panel_r2": 10, "exp041_panel_r2": 1}


def Counter_of(values):
    counts: dict[str, int] = {}
    for value in values:
        counts[value] = counts.get(value, 0) + 1
    return counts


@pytest.mark.parametrize("change, message", [
    ({"source_inference_revision": "0" * 40}, "not of revision"),
    ({"run_status": "final"}, "diagnostic"),
    ({"experiment_id": "exp038_sol_rest195"}, "not of exp039"),
    ({"judge": {"model": "gpt-6.3-astra", "reasoning_effort": "max", "config_name": "exp039_panel_r2"}},
     "not judged by"),
])
def test_a_regrade_that_is_not_its_approvals_is_refused(change, message):
    with pytest.raises(SystemExit, match=message):
        P2.subset_grade(_regrade("exp039_panel_r2", **change), "exp039_panel_r2")


def test_a_regrade_missing_a_task_or_overlapping_another_is_refused():
    grade = _regrade("exp039_panel_r2")
    grade["tasks"] = grade["tasks"][:-1]
    with pytest.raises(SystemExit, match="not the approved one"):
        P2.subset_grade(grade, "exp039_panel_r2")
    subsets = {config: P2.subset_grade(_regrade(config), config) for config in P2.REGRADE_CONFIGS}
    moved = PANEL[0]  # an exp040 task, also listed under exp039
    subsets["exp039_panel_r2"] = {**subsets["exp039_panel_r2"], moved: subsets["exp040_panel_r2"][moved]}
    with pytest.raises(SystemExit, match="in two regrades"):
        P2.regrades(subsets, PANEL)
    del subsets["exp039_panel_r2"][moved]
    del subsets["exp040_panel_r2"][moved]
    with pytest.raises(SystemExit, match="do not partition"):
        P2.regrades(subsets, PANEL)
    with pytest.raises(SystemExit, match="four panel regrades"):
        P2.regrades({config: subsets[config] for config in P2.REGRADE_CONFIGS[:3]}, PANEL)
    with pytest.raises(SystemExit, match="not one of the four"):
        P2.subset_grade(_regrade("exp039_panel_r2"), "exp048_a63")


def _mapping() -> dict:
    return {task: (config, None) for config in P2.REGRADE_CONFIGS for task in _regrade_tasks(config)}


def _november(values: dict[str, float]) -> tuple[dict, dict]:
    mapping = _mapping()
    parts: dict[str, list[str]] = {}
    for task in PANEL:
        parts.setdefault(REGRADE_PARTS[mapping[task][0]], []).append(task)
    with_retry = {"tasks": [{"task_id": task, "stage": REGRADE_PARTS[mapping[task][0]], "cause": "judged",
                             "pct": values[task]} for task in PANEL]}
    grades = {part: _grade(part, tasks, values, revision=P2._approval_for_config(
        next(c for c, p in REGRADE_PARTS.items() if p == part)).inference_revision, config=f"{part[:6]}_v2_sol_max")
        for part, tasks in parts.items()}
    return with_retry, grades


def test_november_is_read_from_the_part_the_composite_uses():
    values = {task: 70.0 + index for index, task in enumerate(PANEL)}
    with_retry, grades = _november(values)
    nov = P2.november(with_retry, grades, _mapping(), PANEL)
    assert nov["46b34f78-6c06-4416-87e2-77b6d8b20ce9"][0] == "exp041_sol_retry10"
    assert [nov[task][1].pct_h for task in PANEL] == [7000 + 100 * index for index in range(20)]
    # A part that is not the regrade's experiment, a score that disagrees, another revision: refused.
    wrong = json.loads(json.dumps(with_retry))
    wrong["tasks"][8]["stage"] = "exp039_sol_next98"
    with pytest.raises(SystemExit, match="its regrade grades exp041"):
        P2.november(wrong, grades, _mapping(), PANEL)
    wrong = json.loads(json.dumps(with_retry))
    wrong["tasks"][0]["pct"] = 12.34
    with pytest.raises(SystemExit, match="disagree"):
        P2.november(wrong, grades, _mapping(), PANEL)
    moved = {**grades, "exp040_sol_last97": {**grades["exp040_sol_last97"], "source_inference_revision": "1" * 40}}
    with pytest.raises(SystemExit, match="the one regraded"):
        P2.november(with_retry, moved, _mapping(), PANEL)


def test_the_committed_november_panel_mean_is_the_disclosed_80_27():
    """Section 14 disclosed Sol's panel mean (80.27) before registration; the mapping reproduces it."""
    import test_sol_stage_readout_generalised as generalised

    with_retry_path = generalised.READOUT / "with_retry.json"
    assert hashlib.sha256(with_retry_path.read_bytes()).hexdigest() == P2.WITH_RETRY_SHA256
    grades = {experiment_id: json.loads((REPO_ROOT / generalised.GRADES / name).read_text(encoding="utf-8"))
              for experiment_id, name in generalised.STAGES.items()}
    nov = P2.november(json.loads(with_retry_path.read_text(encoding="utf-8")), grades, _mapping(), PANEL)
    assert nov["46b34f78-6c06-4416-87e2-77b6d8b20ce9"][0] == "exp041_sol_retry10"
    assert all(row.judged for _part, row in nov.values())
    assert P2.two_dp(Fraction(sum(row.pct_h for _part, row in nov.values()), 2000)) == "80.27"


def test_drift_and_noise_are_section_5s_differences():
    regrade = {task: ("exp040_panel_r2", row) for task, row in _rows({task: 7000 for task in PANEL}).items()}
    nov = {task: ("exp040_sol_last97", row) for task, row in _rows({task: 6980 for task in PANEL}).items()}
    ctl = _rows({task: (7030 if task != PANEL[1] else None) for task in PANEL})
    figures = P2.drift_noise(regrade, nov, ctl, PANEL, exclude_ctl={PANEL[2]})
    assert figures["drift"]["n"] == 20 and figures["drift"]["mean"] == "0.20"
    assert figures["noise"]["n"] == 18 and figures["noise"]["mean"] == "0.30"
    assert P2.drift_noise(regrade, nov, None, PANEL)["noise"] is None


# -- controls records and section 11 -----------------------------------------------------------


def _attempt(task, at, *, category=None, booked="6.00000000", reroutes=None, threads=0,
             tokens=(100_000, 1_800_000, 40_000), admitted=True):
    uncached, cached, output = tokens
    row = {"task_id": task, "admitted": admitted, "at_utc": at, "error_category": category, "booked_usd": booked,
           "input_tokens": uncached + cached, "cached_input_tokens": cached, "output_tokens": output,
           "reasoning_tokens": 10_000, "reported_cache_write_tokens": 0, "tier_request_input_tokens": 200_000,
           "request_sizes": {"peak": 200_000, "unobserved_input_tokens": 0, "sub_agent_threads": threads}}
    if reroutes is not None:
        row["model_reroutes"] = reroutes
    return row


def _record(experiment_id: str, attempts: list[dict], **header) -> dict:
    controls = P2._controls()
    astra = experiment_id == EXP048
    head = {"experiment_id": experiment_id,
            "codex": {"cli_installed": "0.147.0", "sdk_installed": "0.147.0"},
            "requested": {"model": "gpt-6-astra" if astra else "gpt-5.6-sol", "reasoning_effort": "max",
                          "model_context_window": 1_000_000},
            "catalog": {"sha256": controls.ASTRA_CATALOG_SHA256 if astra else controls.SOL_SINGLE_SLUG_CATALOG_SHA256}}
    head.update(header)
    return {"schema": "sol-batch-controls-v1", "header": head, "attempts": attempts,
            "summary": {"closed_at_utc": "2026-12-19T01:25:03+00:00"}}


def _at(minutes: float) -> str:
    return (datetime(2026, 12, 18, 21, 0, tzinfo=timezone.utc) + timedelta(minutes=minutes)).isoformat()


def test_controls_headers_are_read_for_section_3s_conditions():
    rows, problems = P2.load_controls(EXP048, [_record(EXP048, [_attempt(PANEL[0], _at(0)),
                                                                 _attempt(PANEL[1], _at(1), admitted=False)])])
    assert [row["task_id"] for row in rows] == [PANEL[0]] and problems == []
    _rows_, problems = P2.load_controls(EXP049, [_record(EXP049, [], requested={
        "model": "gpt-5.6-sol", "reasoning_effort": "xhigh", "model_context_window": 272_000})])
    assert problems == ["exp049_sol_ctl20 leg 1: requested.reasoning_effort is 'xhigh', not 'max'",
                        "exp049_sol_ctl20 leg 1: requested.model_context_window is 272000, not 1000000"]
    with pytest.raises(SystemExit, match="not a sol_batch_controls record of exp048"):
        P2.load_controls(EXP048, [_record(EXP049, [])])


def test_a_non_dated_reroute_takes_its_task_out_and_an_unreadable_one_is_held():
    dated = {"count": 1, "unreadable": 0, "other_pairs": 0, "pairs": [
        {"from_model": "gpt-6-astra", "to_model": "gpt-6-astra-2026-09-03", "count": 1,
         "dated_form_of_requested": True}]}
    other = {"count": 1, "unreadable": 0, "other_pairs": 0, "pairs": [
        {"from_model": "gpt-6-astra", "to_model": "gpt-5.2", "count": 1, "dated_form_of_requested": False}]}
    unreadable = {"count": 0, "unreadable": 1, "other_pairs": 0, "pairs": []}
    attempts = [_attempt(PANEL[0], _at(0), reroutes=dated), _attempt(PANEL[1], _at(1), reroutes=other),
                _attempt(PANEL[2], _at(2), reroutes=unreadable),
                _attempt(PANEL[3], _at(3), reroutes=other, admitted=False)]
    assert P2.reroute_tasks(attempts) == ({PANEL[1]}, {PANEL[2]})


def test_azure_side_clusters_count_three_within_ten_minutes_inclusive():
    def events(*minutes):
        return [(P2._utc(_at(value)), PANEL[index], "transport_error") for index, value in enumerate(minutes)]

    assert len(P2.azure_clusters(events(0, 5, 10))) == 1
    assert P2.azure_clusters(events(0, 5, 10.02)) == []
    assert P2.azure_clusters(events(0, 1)) == []
    merged = P2.azure_clusters(events(0, 4, 8, 12, 40))
    assert len(merged) == 1 and len(merged[0]["events"]) == 4
    attempts = [_attempt(PANEL[0], _at(0), category="transport_error"),
                _attempt(PANEL[1], _at(1), category="turn_failed"),
                _attempt(PANEL[2], _at(2), category="task_attempt_budget_exhausted"),
                _attempt(PANEL[3], _at(3), category="content_filtered")]
    events, untimed = P2.azure_events(attempts, {PANEL[0], PANEL[2]})
    assert [task for _at_, task, _c in events] == [PANEL[0], PANEL[2]] and untimed == []
    # A resolved unclassified row is Azure-side in section 6, so it is an event too.
    assert len(P2.azure_events(attempts, {PANEL[0], PANEL[1], PANEL[2]})[0]) == 3
    assert P2.azure_events(attempts, {PANEL[5]}) == ([], [PANEL[5]])


def test_azure_side_failures_are_section_6_rows_not_retried_attempts():
    """Section 11 counts Azure-side failures as section 6 classes them: one per task row, not per attempt."""
    retried = [_attempt(PANEL[0], _at(minute), category="rate_limited") for minute in (0, 2, 4)]
    retried.append(_attempt(PANEL[0], _at(6)))
    others = [_attempt(task, _at(10 + index)) for index, task in enumerate(PANEL[1:], start=1)]
    rows = _rows({task: 5000 for task in PANEL})
    rule = "Azure-side failures: 3 or more within 10 minutes"
    for given in (rows, None):  # section 6's rows, and check mode's last attempt per task
        table = {r["rule"]: r for r in P2.stop_rules(EXP048, given, retried + others, None, set(), set(), set(),
                                                     True)["table"]}
        assert table[rule]["triggered"] is False and table[rule]["observed"] == []
    # One task_attempt_budget_exhausted row after four rate-limited attempts is one Azure-side failure.
    budget = [_attempt(PANEL[1], _at(minute), category="rate_limited") for minute in (0, 1, 2)]
    budget.append(_attempt(PANEL[1], _at(3), category="task_attempt_budget_exhausted"))
    exhausted = dict(rows)
    exhausted[PANEL[1]] = P2.Row(task_id=PANEL[1], judged=False, pct_h=None, cls="task_attempt_budget_exhausted")
    events, _untimed = P2.azure_events(budget, {PANEL[1]})
    assert events == [(P2._utc(_at(3)), PANEL[1], "task_attempt_budget_exhausted")]
    table = {r["rule"]: r for r in P2.stop_rules(EXP048, exhausted, budget + others[1:], None, set(), set(),
                                                 set(), True)["table"]}
    assert table[rule]["triggered"] is False
    # Three Azure-side rows within 10 minutes do stop.
    three = [_attempt(task, _at(index), category="transport_error") for index, task in enumerate(PANEL[:3])]
    azure = {**rows, **{task: P2.Row(task_id=task, judged=False, pct_h=None, cls="azure_side") for task in PANEL[:3]}}
    stops = P2.stop_rules(EXP048, azure, three + others[2:], None, set(), set(), set(), True)
    table = {r["rule"]: r for r in stops["table"]}
    assert table[rule]["triggered"] is True and len(table[rule]["observed"][0]["events"]) == 3
    assert any(rule in hold for hold in P2._holds([stops], {EXP048: azure}, []))


@pytest.mark.parametrize("meter, value, inside", [
    ("uncached_input", "66691.9", True), ("uncached_input", "66691.8", False),
    ("uncached_input", "150056.9", True), ("uncached_input", "150057.0", False),
    ("cached_input", "1229692.6", True), ("cached_input", "1229692.5", False),
    ("cached_input", "2766808.4", True), ("cached_input", "2766808.5", False),
    ("output", "25764.5", True), ("output", "25764.4", False),
    ("output", "57970.1", True), ("output", "57970.2", False),
])
def test_the_token_band_is_inclusive_at_each_printed_bound(meter, value, inside):
    middle = {"uncached_input": 100_000, "cached_input": 1_800_000, "output": 40_000, "reasoning": 0,
              "reported_cache_write": 0}
    total = int(Decimal(value) * 10)
    tokens = {f"t{index}": dict(middle) for index in range(10)}
    for index in range(10):
        tokens[f"t{index}"][meter] = total // 10 + (1 if index < total % 10 else 0)
    band = P2.h2_band(tokens)
    assert band["meters"][meter]["inside"] is inside and band["outside_any"] is (not inside)
    assert band["meters"]["reasoning"]["tested"] is False and P2.h2_band({}) is None


def test_section_11_reads_each_rule_for_each_model():
    attempts = [_attempt(task, _at(index), booked="5.00000000" if task == BE830 else "6.00000000",
                         category="transport_error" if task == BE830 else None) for index, task in enumerate(PANEL)]
    attempts[0]["booked_usd"] = "10.61000000"
    attempts[3]["request_sizes"]["sub_agent_threads"] = 2
    stops = P2.stop_rules(EXP048, None, attempts, None, set(), set(), set(), True)
    table = {rule["rule"]: rule for rule in stops["table"]}
    booked = table["Booked solve per task above USD 10.60"]
    assert booked["triggered"] is True and booked["observed"]["max"] == "10.61000000"
    assert table["Sub-agent threads (tokens are a lower bound)"]["triggered"] is True
    assert stops["h2"]["without_sub_agent_tasks"]["tasks"] == 19
    assert stops["h2"]["without_azure_side_tasks"]["tasks"] == 19 and stops["h2"]["all"]["tasks"] == 20
    assert table["Timeouts above 10% of attempts"]["triggered"] is False
    assert table["Azure-side failures: 3 or more within 10 minutes"]["triggered"] is False
    assert table["Content filter: 3 or more of 20 (P2, either model)"]["observed"] == 0
    timeouts = [dict(row, error_category="timeout") if index < 3 else row for index, row in enumerate(attempts)]
    table = {rule["rule"]: rule for rule in P2.stop_rules(EXP048, None, timeouts, None, set(), set(), set(),
                                                          True)["table"]}
    assert table["Timeouts above 10% of attempts"]["triggered"] is True  # 3 of 20 > 10%
    two = [dict(row, error_category="timeout") if index < 2 else row for index, row in enumerate(attempts)]
    table = {rule["rule"]: rule for rule in P2.stop_rules(EXP048, None, two, None, set(), set(), set(),
                                                          True)["table"]}
    assert table["Timeouts above 10% of attempts"]["triggered"] is False  # 2 of 20 is 10%, not above
    rows = _rows({task: 5000 for task in PANEL}, {})
    for task in PANEL[:3]:
        rows[task] = P2.Row(task_id=task, judged=False, pct_h=None, cls="content_filter")
    sol = P2.stop_rules(EXP049, rows, attempts, None, set(), {PANEL[5]}, set(), False)
    table = {rule["rule"]: rule for rule in sol["table"]}
    assert table["Content filter: 3 or more of 20 (P2, either model)"]["triggered"] is True
    assert table["A model/rerouted pair not to the requested model's dated form"]["observed"] == [PANEL[5]]
    assert "Booked solve per task above USD 10.60" not in table and sol["reported_not_tested"] is not None
    holds = P2._holds([sol], {EXP049: rows}, [])
    assert len(holds) == 2 and all(hold.startswith("exp049_sol_ctl20: ") for hold in holds)
    # 2 of 20 is not "3 or more".
    for task in PANEL[:3]:
        rows[task] = P2.Row(task_id=task, judged=True, pct_h=5000, cls="judged")
    for task in PANEL[:2]:
        rows[task] = P2.Row(task_id=task, judged=False, pct_h=None, cls="content_filter")
    table = {rule["rule"]: rule for rule in P2.stop_rules(EXP049, rows, attempts, None, set(), set(), set(),
                                                          False)["table"]}
    assert table["Content filter: 3 or more of 20 (P2, either model)"]["triggered"] is False


@pytest.mark.parametrize("booked, triggered", [("10.60000000", False), ("10.60000001", True)])
def test_booked_solve_stops_only_above_10_60(booked, triggered):
    attempts = [_attempt(task, _at(index)) for index, task in enumerate(PANEL)]
    attempts[0]["booked_usd"] = booked
    table = {rule["rule"]: rule for rule in P2.stop_rules(EXP048, None, attempts, None, set(), set(), set(),
                                                          True)["table"]}
    assert table["Booked solve per task above USD 10.60"]["triggered"] is triggered


@pytest.mark.parametrize("seconds, above", [(936, False), (937, True)])
def test_minutes_per_task_stop_only_above_15_6(seconds, above):
    attempts = [_attempt(task, _at(index)) for index, task in enumerate(PANEL)]
    readout = {"tasks": [{"task_id": task, "cause": "judged", "solve_usd": 5.0, "solve_seconds": seconds}
                         for task in PANEL]}
    stops = P2.stop_rules(EXP048, None, attempts, readout, set(), set(), set(), True)
    assert stops["figures"]["minutes_per_task"]["above_15_6"] is above
    table = {rule["rule"]: rule for rule in stops["table"]}
    assert table["Minutes per task above 15.6"]["triggered"] is above


def test_a_usd_or_sol_gate_refusal_is_a_stop_reported_as_one():
    """Section 6: harness_gate is "Read by: a booking- or gate-rule stop, reported as one"."""
    attempts = [_attempt(task, _at(index)) for index, task in enumerate(PANEL) if index != 15]
    rows = _rows({task: 5000 for task in PANEL})
    rows[PANEL[15]] = P2.Row(task_id=PANEL[15], judged=False, pct_h=None, cls="harness_gate")
    rule = "USD or Sol gate refusals (harness_gate): a booking- or gate-rule stop (section 6)"
    for experiment_id, is_astra in ((EXP048, True), (EXP049, False)):
        stops = P2.stop_rules(experiment_id, rows, attempts, None, set(), set(), set(), is_astra)
        table = {r["rule"]: r for r in stops["table"]}
        assert table[rule]["observed"] == [PANEL[15]] and table[rule]["triggered"] is True
        assert table[rule]["scope"] == "readout"
        holds = P2._holds([stops], {experiment_id: rows}, [])
        assert holds == [f"{experiment_id}: {rule}: a booking- or gate-rule stop, reported as one (section 6)"]
    # Without the class rows (check mode, no stage readout) it is not evaluated, and holds nothing.
    stops = P2.stop_rules(EXP048, None, attempts, None, set(), set(), set(), True)
    table = {r["rule"]: r for r in stops["table"]}
    assert table[rule]["observed"] is None and table[rule]["triggered"] is None
    assert P2._holds([stops], {EXP048: None}, []) == []


# -- the second judge ------------------------------------------------------------------------------


#: The real run's "Run grading" env block for each second judge (grade-run.yml), and its run id.
RUN_ID = {EXP048: "50464206070", EXP049: "50470000000"}


def _env(experiment_id: str, **changes: str) -> dict[str, str]:
    config, revision = {EXP048: ("exp048_a63", REV048), EXP049: ("exp049_a63", REV049)}[experiment_id]
    env = {"GRADE_EXPERIMENT_YAML": experiment_id, "GRADE_EXPERIMENT_SLUG": experiment_id,
           "GRADE_CONFIG": f"{config}.yaml", "GRADE_INFERENCE_REVISION": revision, "GRADE_FORCE": "false",
           "GRADE_TASKS_LIMIT": "0", "GRADE_TASKS": "", "GRADE_DRY_RUN": "false", "GRADE_PAID_APPROVAL": "true",
           "GRADE_SHARD_COUNT": "1", "GRADE_SHARD_INDEX": "0", "GRADE_RUN_ORDINAL": "2"}
    env.update(changes)
    return env


def _log_lines(values: list[tuple[str, float, float, object]], *, job: bool = True, env: dict | None = None,
               run_id: str | None = None) -> str:
    """Lines as step 8 prints them (batch-runner/step8_grade.py), in gh's job/step/timestamp form or raw.

    ``env`` and ``run_id`` put the "Run grading" step's env block and its combined-USD journal line first,
    as grade-run.yml prints them.
    """
    texts = [f"  {name}: {value}" for name, value in (env or {}).items()]
    if run_id is not None:
        texts.append(f"[combined-usd] committed 0.00000000 of 100.00000000 before grading; journal "
                     f"run-{run_id}-1.combined_usd.jsonl")
    for index, (task, pct, awarded, maximum) in enumerate(values, start=1):
        texts.append(f"[{index}/{len(PANEL)}] {task[:8]} -> {pct:.1f}% ({awarded:.1f}/{maximum})")
    lines = []
    for index, text in enumerate(texts):
        stamp = f"2026-12-19T08:{index // 60:02d}:{index % 60:02d}.0000000Z"
        lines.append(f"grade\tRun grading\t{stamp} {text}" if job else f"{stamp} {text}")
    return "\n".join(lines) + "\n"


def test_the_log_lines_are_read_in_upload_order():
    values = [(task, 40.0 + index, 20.0 + index, 100) for index, task in enumerate(PANEL[:12])]
    text = "grade\tSet up job\t2026-12-19T08:00:00Z [1/20] 00000000 -> 1.0% (1.0/1)\n" + _log_lines(values)
    rows = P2.step8_log_scores(text, PANEL)
    assert [row.k for row in rows] == list(range(1, 13)) and rows[11].task_id == PANEL[11]
    assert rows[0].pct_h == 4000 and rows[0].awarded == Decimal("20.0") and rows[0].max == 100
    assert [row.pct_h for row in P2.step8_log_scores(_log_lines(values, job=False), PANEL)] == [
        row.pct_h for row in rows]
    assert P2.step8_log_scores(_log_lines([(PANEL[0], 10.0, 5.0, 52.5)]), PANEL)[0].max == Decimal("52.5")
    lines = _log_lines(values).splitlines()
    for broken, message in (([lines[0], lines[1], lines[3]], "in turn"), ([lines[0], lines[1], lines[1]], "in turn"),
                            ([lines[0].replace(PANEL[0][:8], "deadbeef")], "not the panel's task 1"),
                            ([lines[0].replace("[1/20]", "[1/19]")], "not the panel's 20")):
        with pytest.raises(SystemExit, match=message):
            P2.step8_log_scores("\n".join(broken), PANEL)
    stop = f"grade\tRun grading\t2026-12-19T09:00:00Z ERROR: Track 2 grading stopped after runtime failure for " \
           f"{PANEL[11]}: invalid_score_exclusion"
    rows = P2.step8_log_scores(_log_lines(values) + stop, PANEL)
    assert rows[11].runtime_error == "invalid_score_exclusion" and rows[10].runtime_error is None
    early = stop.replace(PANEL[11], PANEL[3])
    with pytest.raises(SystemExit, match="not the log's last finished task"):
        P2.step8_log_scores(_log_lines(values) + early, PANEL)
    # Step 8 had set the row's error, then the diagnostic save failed and it exited without the "stopped" line.
    failed = "grade\tRun grading\t2026-12-19T09:00:00Z ERROR: Track 2 runtime diagnostic save failed: disk full"
    rows = P2.step8_log_scores(_log_lines(values) + failed, PANEL)
    assert rows[11].runtime_error == "diagnostic_save_failed" and rows[10].runtime_error is None
    judged = P2.Row(task_id=PANEL[11], judged=True, pct_h=5000, full_max=Decimal(100))
    assert P2.judged_63(judged, rows[11]) == (False, "runtime_failure:diagnostic_save_failed")
    raw = _log_lines(values, job=False) + "2026-12-19T09:00:00Z ERROR: Track 2 runtime diagnostic save failed: x\n"
    assert P2.step8_log_scores(raw, PANEL)[11].runtime_error == "diagnostic_save_failed"
    with pytest.raises(SystemExit, match="diagnostic save failed, but not right after"):
        P2.step8_log_scores("\n".join(lines[:3] + [failed] + lines[3:5]), PANEL)
    with pytest.raises(SystemExit, match="diagnostic save failed, but not right after"):
        P2.step8_log_scores(failed, PANEL)
    # A line that starts as a score line but is not one is refused, not dropped.
    with pytest.raises(SystemExit, match="starts as a score line but is not one"):
        P2.step8_log_scores("\n".join(lines[:2] + [lines[2].replace("% (", "pct (")]), PANEL)
    # A gh-form log with no "Run grading" step (a renamed step, another job) is refused, not read as empty.
    renamed = _log_lines(values).replace("\tRun grading\t", "\tGrade\t")
    with pytest.raises(SystemExit, match="no \"Run grading\" step"):
        P2.step8_log_scores(renamed, PANEL)


def test_a_second_judge_log_is_tied_to_its_run():
    """The "Run grading" env block names the run: a swapped, dry-run or primary-judge log is refused."""
    values = [(task, 50.0, 25.0, 100) for task in PANEL[:3]]
    approval48 = P2.same_outputs(EXP048, None)
    approval49 = P2.same_outputs(EXP049, None)
    assert (approval48.config_name, approval49.config_name) == ("exp048_a63", "exp049_a63")
    good = _log_lines(values, env=_env(EXP048), run_id=RUN_ID[EXP048])
    identity = P2.log_identity(good, EXP048, approval48, RUN_ID[EXP048])
    assert identity["checked"] is True and identity["GRADE_CONFIG"] == "exp048_a63.yaml"
    assert identity["GRADE_INFERENCE_REVISION"] == REV048 and len(P2.step8_log_scores(good, PANEL)) == 3
    # Other steps' env blocks are not the grading step's.
    other = "grade\tSet up job\t2026-12-19T07:00:00Z   GRADE_CONFIG: exp048_v2_sol_max.yaml\n"
    assert P2.log_identity(other + good, EXP048, approval48, RUN_ID[EXP048])["checked"] is True
    swapped = _log_lines(values, env=_env(EXP049), run_id=RUN_ID[EXP049])
    for text, experiment_id, approval, run_id, message in (
            (swapped, EXP048, approval48, RUN_ID[EXP048], "GRADE_EXPERIMENT_YAML: exp049_sol_ctl20"),
            (good, EXP049, approval49, RUN_ID[EXP048], "GRADE_EXPERIMENT_YAML: exp048_astra_head20"),
            (_log_lines(values, env=_env(EXP048, GRADE_DRY_RUN="true"), run_id=RUN_ID[EXP048]), EXP048,
             approval48, RUN_ID[EXP048], "GRADE_DRY_RUN: true"),
            (_log_lines(values, env=_env(EXP048, GRADE_CONFIG="exp048_v2_sol_max.yaml",
                                         GRADE_RUN_ORDINAL="1"), run_id="50437647468"), EXP048, approval48,
             "50437647468", "GRADE_CONFIG: exp048_v2_sol_max.yaml"),
            (_log_lines(values, env=_env(EXP048, GRADE_INFERENCE_REVISION="0" * 40), run_id=RUN_ID[EXP048]),
             EXP048, approval48, RUN_ID[EXP048], "GRADE_INFERENCE_REVISION"),
            (_log_lines(values, env=_env(EXP048, GRADE_SHARD_COUNT="2"), run_id=RUN_ID[EXP048]), EXP048,
             approval48, RUN_ID[EXP048], "GRADE_SHARD_COUNT: 2"),
            (good, EXP048, approval48, "50464206071", "does not name run 50464206071"),
            (_log_lines(values, run_id=RUN_ID[EXP048]), EXP048, approval48, RUN_ID[EXP048], "names no GRADE_"),
            (good + good.replace("exp048_a63.yaml", "exp049_a63.yaml"), EXP048, approval48, RUN_ID[EXP048],
             "more than one run"),
            (good.replace("\tRun grading\t", "\tGrade\t"), EXP048, approval48, RUN_ID[EXP048],
             "no \"Run grading\" step")):
        with pytest.raises(SystemExit, match=re.escape(message)):
            P2.log_identity(text, experiment_id, approval, run_id)
    # A raw log with no env block cannot say which run it is: recorded as such, not refused.
    raw = P2.log_identity(_log_lines(values, job=False), EXP048, approval48, RUN_ID[EXP048])
    assert raw["checked"] is False and raw["note"].startswith("identity not in the log")
    # A raw log with an env block is checked like a gh one.
    raw_env = _log_lines(values, job=False, env=_env(EXP048), run_id=RUN_ID[EXP048])
    assert P2.log_identity(raw_env, EXP048, approval48, RUN_ID[EXP048])["checked"] is True
    with pytest.raises(SystemExit, match="GRADE_DRY_RUN"):
        P2.log_identity(_log_lines(values, job=False, env=_env(EXP048, GRADE_DRY_RUN="true"),
                                   run_id=RUN_ID[EXP048]), EXP048, approval48, RUN_ID[EXP048])


def test_the_second_judges_approval_pins_the_primarys_outputs():
    assert P2.same_outputs(EXP048, {"source_inference_revision": REV048}).config_name == "exp048_a63"
    assert P2.same_outputs(EXP049, {"source_inference_revision": REV049}).config_name == "exp049_a63"
    with pytest.raises(SystemExit, match="the second judge's of"):
        P2.same_outputs(EXP048, {"source_inference_revision": "0" * 40})
    with pytest.raises(SystemExit, match="no one registered"):
        P2.same_outputs("exp037_sol_first25", None)


def test_whether_the_second_judge_judged_a_task():
    def log(maximum, runtime=None):
        return P2.LogRow(k=1, task_id=PANEL[0], pct_h=4000, awarded=Decimal("40.0"), max=Decimal(maximum),
                         line="", runtime_error=runtime)

    judged = P2.Row(task_id=PANEL[0], judged=True, pct_h=5000, full_max=Decimal(100))
    assert P2.judged_63(judged, log(100)) == (True, None)
    assert P2.judged_63(judged, log(90)) == (True, "partial")
    assert P2.judged_63(judged, log(0)) == (False, "all_items_score_excluded")
    assert P2.judged_63(judged, log(100, "invalid_score_exclusion"))[0] is False
    for error in ("no_deliverables", "selection_error"):
        row = P2.Row(task_id=PANEL[0], judged=False, pct_h=None, grade_error=error, full_max=Decimal(77))
        assert P2.judged_63(row, log(77)) == (False, error)
    # A Sol-judge exclusion depends on the judge: the second judge's own line decides.
    excluded = P2.Row(task_id=PANEL[0], judged=False, pct_h=None, grade_error="all_items_score_excluded",
                      full_max=Decimal(100))
    assert P2.judged_63(excluded, log(100)) == (True, None)


def _second(sol48: int, sol49: int, a48: float, a49: float, *, lines48: int = 12, lines49: int = 15):
    astra = _rows({task: (None if task == BE830 else sol48) for task in PANEL})
    astra = {task: P2.Row(task_id=task, judged=row.judged, pct_h=row.pct_h, cls=row.cls, grade_error=row.grade_error,
                          full_max=Decimal(77 if task == BE830 else 100)) for task, row in astra.items()}
    sol = {task: P2.Row(task_id=task, judged=True, pct_h=sol49, cls="judged",
                        full_max=Decimal(77 if task == BE830 else 100)) for task in PANEL}
    log48 = P2.step8_log_scores(_log_lines(
        [(task, 0.0 if task == BE830 else a48, 0.0, 77 if task == BE830 else 100) for task in PANEL[:lines48]]),
        PANEL)
    log49 = P2.step8_log_scores(_log_lines(
        [(task, a49, a49, 77 if task == BE830 else 100) for task in PANEL[:lines49]]), PANEL)
    return P2.second_judge(astra, sol, log48, log49, PANEL)


def test_the_second_judge_reads_the_overlap_set_and_decides_nothing():
    judge = _second(5100, 5000, 56.0, 50.0)
    assert judge["coverage"] == ("The overlap set holds 12 of 20 tasks: the first 12 in upload order, not a random "
                                 "sample. Delta tasks (all four grades judged): 11.")
    assert judge["overlap"] == PANEL[:12] and judge["decides"].startswith("nothing")
    assert judge["outside_the_deltas"][0]["task_id"] == BE830
    assert judge["table_b"]["gpt-5.6-sol"]["n"] == 11 and BE830 not in judge["table_b"]["gpt-5.6-sol"]["tasks"]
    assert (judge["table_b"]["gpt-5.6-sol"]["mean"], judge["table_b"]["gpt-6.3-astra"]["mean"]) == ("1.00", "6.00")
    # be830ca0 is in no Astra-minus-Sol delta, and in the judge gap on Sol's outputs only (amendment 5).
    gap48, gap49 = judge["table_c"][EXP048], judge["table_c"][EXP049]
    assert gap48["n"] == 11 and BE830 not in [row["task_id"] for row in gap48["rows"]]
    assert gap49["n"] == 12 and BE830 in [row["task_id"] for row in gap49["rows"]]
    assert (gap48["mean"], gap49["mean"]) == ("5.00", "0.00")
    # A gap of exactly 5.00 pp triggers the dependence rule.
    assert judge["depends_on_the_judge"] is True and "5.00 pp" in judge["dependence_reasons"][0]


def test_table_a_flags_name_the_grade_that_excluded_items():
    rows = {task: P2.Row(task_id=task, judged=True, pct_h=5000, cls="judged", full_max=Decimal(100))
            for task in PANEL}
    log48 = P2.step8_log_scores(_log_lines([(task, 50.0, 45.0, 90 if task == PANEL[1] else 100)
                                            for task in PANEL[:3]]), PANEL)
    log49 = P2.step8_log_scores(_log_lines([(task, 50.0, 45.0, 90 if task == PANEL[2] else 100)
                                            for task in PANEL[:3]]), PANEL)
    judge = P2.second_judge(rows, rows, log48, log49, PANEL)
    assert [row["flags"] for row in judge["table_a"]] == [[], ["exp048_a63 partial"], ["exp049_a63 partial"]]


@pytest.mark.parametrize("sol48, a48, depends", [
    (5101, 56.0, False),   # 6.00 - 1.01 = 4.99: no
    (5100, 56.0, True),    # 5.00: yes
    (5100, 49.9, True),    # +1.00 against -0.10: the signs differ
    (5000, 50.5, True),    # 0.00 against +0.50: 0 has no sign, so they differ
    (5050, 51.0, False),   # +0.50 against +1.00
])
def test_the_dependence_rule_on_its_boundaries(sol48, a48, depends):
    assert _second(sol48, 5000, a48, 50.0)["depends_on_the_judge"] is depends


# -- money and section 9 --------------------------------------------------------------------------------


def _journal(directory: Path, experiment_id: str, config_name: str, basis: str, run_id: str = "7000000001",
             spent: tuple[tuple[str, str], ...] = (("t1", "0.50000000"),)) -> Path:
    controls = P2._controls()
    directory.mkdir(parents=True, exist_ok=True)
    records = [{"event": "open", "schema": "sol-batch-grading-journal-v1", "experiment_id": experiment_id,
                "config_name": config_name, "booking_basis": basis,
                "booking_rates_sha256": controls.booking_source_sha256(basis)}]
    for index, (task, amount) in enumerate(spent):
        records += [{"event": "reserve", "ticket": f"g{index}", "task_id": task, "reserve_usd": "1.00000000"},
                    {"event": "settle", "ticket": f"g{index}", "spent_usd": amount}]
    path = directory / f"run-{run_id}-1.combined_usd.jsonl"
    path.write_text("".join(json.dumps({**record, "seq": seq}) + "\n" for seq, record in enumerate(records)),
                    encoding="utf-8")
    return directory


def test_money_reads_each_grade_on_its_own_basis_and_never_adds_bases(tmp_path):
    a63 = _journal(tmp_path / "a63", EXP048, "exp048_a63", ASTRA, spent=((PANEL[0], "40.00000000"),
                                                                          (PANEL[1], "59.01528427")))
    r37 = _journal(tmp_path / "r37", "exp037_sol_first25", "exp037_panel_r2", TENANT)
    r39 = _journal(tmp_path / "r39", "exp039_sol_next98", "exp039_panel_r2", TENANT, spent=(("t2", "1.25"),))
    result = P2.money([(EXP048, "exp048_a63", a63), ("exp037_sol_first25", "exp037_panel_r2", r37),
                       ("exp039_sol_next98", "exp039_panel_r2", r39)])
    first = result["grades"][0]
    assert (first["booking_basis"], first["ceiling_usd"], first["ceiling_covers"]) == (ASTRA, "100", "grading only")
    assert first["spent_usd"] == "99.01528427" and first["by_task_usd"][PANEL[1]] == "59.01528427"
    assert first["left_under_ceiling_usd"] == "0.98471573"
    assert result["by_basis"] == {ASTRA: "99.01528427", TENANT: "1.75000000"}
    # A solve-and-grade ceiling also holds the solve, booked apart: the grading journal cannot say what is left.
    primary = _journal(tmp_path / "primary", EXP048, "exp048_v2_sol_max", TENANT)
    twin = P2.money([(EXP048, "exp048_v2_sol_max", primary)])["grades"][0]
    assert (twin["ceiling_usd"], twin["left_under_ceiling_usd"]) == ("225", None)
    assert twin["ceiling_covers"].startswith("solve and grading")
    # A second-judge journal booked on the tenant basis is refused: its approval books on astra_list.
    wrong = _journal(tmp_path / "wrong", EXP048, "exp048_a63", TENANT)
    with pytest.raises(SystemExit, match="booked under tenant_observed_20261126"):
        P2.money([(EXP048, "exp048_a63", wrong)])
    with pytest.raises(SystemExit, match="grades exp048_astra_head20, not exp049"):
        P2.money([(EXP049, "exp048_a63", a63)])


def test_the_oc_table_reproduces_section_9():
    pytest.importorskip("numpy")
    section = _section(DOC.read_text(encoding="utf-8"), "## 9. Operating")
    for sd, cells in re.findall(r"^\| (6\.5|10|14\.5) \| (.+) \|$", section, flags=re.MULTILINE):
        printed = [[float(value) for value in cell.split(", ")] for cell in cells.split(" | ")]
        simulated = P2.oc_table(float(sd))
        assert list(simulated) == ["0", "1.5", "3", "5", "8"]
        for (go, p2b), (sim_go, sim_p2b) in zip(printed, simulated.values()):
            assert abs(go - sim_go) <= 0.015 and abs(p2b - sim_p2b) <= 0.015, (sd, go, p2b, sim_go, sim_p2b)


def test_the_paired_sd_and_its_14_5_ask_are_exact():
    """Section 8, P2b: the SD re-estimated from P2's pairs (sample SD); above 14.5 the owner sees the new rate."""
    assert "if the SD is above 14.5, the owner sees the new false-GO rate" in " ".join(
        _section(DOC.read_text(encoding="utf-8"), "## 8. Decision rules").split())
    assert P2.paired_variance([100, 300]) == 2 and P2.paired_variance([500]) is None
    at = P2.paired_variance([-1450, 0, 1450])
    assert at == Fraction(841, 4) and P2.sd_above_14_5(at) is False
    assert P2.sd_above_14_5(P2.paired_variance([-1451, 0, 1451])) is True


# -- sol_stage_readout.grader_identity: the config that marked the grade ---------------------------------


def test_grader_identity_takes_the_config_that_marked_a_grade():
    ssr = _readout()
    hashed = _this_tree_hash(ssr, "exp037_panel_r2")
    grade = {"grader_source_hash": hashed, "judge": {"model": "gpt-5.6-sol", "reasoning_effort": "max"}}
    regrade = ssr.grader_identity("exp037_sol_first25", grade, ssr.BATCH_RUNNER, config_name="exp037_panel_r2")
    primary = ssr.grader_identity(EXP048, {}, ssr.BATCH_RUNNER)
    assert regrade["config_name"] == "exp037_panel_r2" and regrade["graded_by_this_tree"] is True
    assert regrade["template_blocks_sha256"] == primary["template_blocks_sha256"]
    assert primary["config_name"] == "exp048_v2_sol_max"
    # The default is unchanged: the stage's Sol batch twin's config, whose hash is not the regrade's.
    default = ssr.grader_identity("exp037_sol_first25", grade, ssr.BATCH_RUNNER)
    assert default["config_name"] == "exp037_v2_sol_max" and default["graded_by_this_tree"] is False
    a63 = {config: ssr.grader_identity(experiment, {}, ssr.BATCH_RUNNER, config_name=config)["template_blocks_sha256"]
           for config, experiment in (("exp048_a63", EXP048), ("exp049_a63", EXP049))}
    assert a63["exp048_a63"] == a63["exp049_a63"] != primary["template_blocks_sha256"]


# -- end to end -------------------------------------------------------------------------------------------


SOL = {task: 5000 + 100 * index for index, task in enumerate(PANEL)}
DELTA = {task: 600 + 50 * ((index % 3) - 1) for index, task in enumerate(PANEL)}
ASTRA_PCT = {task: SOL[task] + DELTA[task] for task in PANEL if task != BE830}


def _set_scores(path: str, values: dict[str, int], maximum: dict[str, int]) -> None:
    grade = json.loads(Path(path).read_text(encoding="utf-8"))
    for row in grade["tasks"]:
        row["total_max"], row["score_excluded_max"] = maximum.get(row["task_id"], 100), 0
        if not row.get("error"):
            row["pct"] = row["pct_full_denominator"] = values[row["task_id"]] / 100
    grade["graded_at"] = "2026-12-19T12:00:00Z"
    Path(path).write_text(json.dumps(grade), encoding="utf-8")


@pytest.fixture
def p2_inputs(tmp_path, monkeypatch, capsys):
    """Every P2 input, synthetic: both stages read by sol_stage_readout, regrades, November, logs, journals."""
    ssr = _readout()
    monkeypatch.setitem(base.REVISIONS, EXP048, REV048)
    monkeypatch.setitem(base.REVISIONS, EXP049, REV049)
    monkeypatch.setitem(base.WRITERS, EXP048, "48000000001")
    monkeypatch.setitem(base.WRITERS, EXP049, "49000000001")
    inputs: dict[str, object] = {}
    controls: dict[str, list[str]] = {EXP048: [], EXP049: []}
    legs48 = [[_attempt(task, _at(index), category="transport_error" if task == BE830 else None,
                        booked="5.00000000" if task == BE830 else "6.00000000")
               for index, task in enumerate(PANEL) if index < 16],
              [_attempt(task, _at(100 + index)) for index, task in enumerate(PANEL) if index >= 16]]
    legs49 = [[_attempt(task, _at(600 + index)) for index, task in enumerate(PANEL)]]
    for experiment_id, legs in ((EXP048, legs48), (EXP049, legs49)):
        for number, attempts in enumerate(legs):
            path = tmp_path / f"{experiment_id}.leg{number}.json"
            path.write_text(json.dumps(_record(experiment_id, attempts)), encoding="utf-8")
            controls[experiment_id].append(str(path))
    for experiment_id, config, failed, values in (
            (EXP048, "exp048_v2_sol_max", {BE830: "transport_error"}, ASTRA_PCT),
            (EXP049, "exp049_v2_sol_max", None, SOL)):
        stage = _write_stage(tmp_path, experiment_id, _this_tree_hash(ssr, config), PANEL, config_name=config,
                             booking_basis=TENANT, failed=failed)
        _set_scores(stage[1], values, {BE830: 77})
        out = tmp_path / f"{experiment_id}.readout.json"
        argv = ["--repo-root", str(REPO_ROOT), "--json", str(out), "--stage", *stage,
                "--journals-dir", experiment_id, str(tmp_path / f"{experiment_id}.journals"), "--measures"]
        for path in controls[experiment_id]:
            argv += ["--controls-record", experiment_id, path]
        assert ssr.main(argv) == 0
        inputs[experiment_id] = {"grade": stage[1], "readout": str(out), "controls": controls[experiment_id]}
    regrade_paths = []
    for config in P2.REGRADE_CONFIGS:
        approval = P2._approval_for_config(config)
        tasks = _regrade_tasks(config)
        grade = _grade(approval.experiment_id, tasks, {task: (SOL[task] - 30) / 100 for task in tasks},
                       status="diagnostic", revision=approval.inference_revision, config=config)
        grade["grader_source_hash"] = _this_tree_hash(ssr, config)
        path = tmp_path / f"{config}.grade.json"
        path.write_text(json.dumps(grade), encoding="utf-8")
        regrade_paths += ["--regrade", config, str(path)]
    with_retry, part_grades = _november({task: (SOL[task] - 50) / 100 for task in PANEL})
    with_retry_path = tmp_path / "with_retry.json"
    with_retry_path.write_text(json.dumps(with_retry), encoding="utf-8")
    monkeypatch.setattr(P2, "WITH_RETRY_SHA256", hashlib.sha256(with_retry_path.read_bytes()).hexdigest())
    november_paths = []
    for part, grade in part_grades.items():
        path = tmp_path / f"{part}.november.json"
        path.write_text(json.dumps(grade), encoding="utf-8")
        november_paths += ["--november-grade", str(path)]
    log48 = tmp_path / "a63_48.log"
    log48.write_text(_log_lines([(task, 0.0 if task == BE830 else ASTRA_PCT[task] / 100 + 2, 0.0,
                                  77 if task == BE830 else 100) for task in PANEL[:12]],
                                env=_env(EXP048), run_id=RUN_ID[EXP048]), encoding="utf-8")
    log49 = tmp_path / "a63_49.log"
    log49.write_text(_log_lines([(task, SOL[task] / 100 + 1, 1.0, 77 if task == BE830 else 100)
                                 for task in PANEL[:15]], env=_env(EXP049), run_id=RUN_ID[EXP049]),
                     encoding="utf-8")
    journals = []
    for experiment_id, config, basis in ((EXP048, "exp048_a63", ASTRA), (EXP049, "exp049_a63", ASTRA),
                                         ("exp037_sol_first25", "exp037_panel_r2", TENANT)):
        directory = _journal(tmp_path / f"journals_{config}", experiment_id, config, basis)
        journals += ["--journals", experiment_id, config, str(directory)]
    capsys.readouterr()
    common = ["--repo-root", str(REPO_ROOT), "--prereg", str(DOC), "--astra-grade", inputs[EXP048]["grade"],
              "--astra-stage-readout", inputs[EXP048]["readout"],
              *[arg for path in inputs[EXP048]["controls"] for arg in ("--astra-controls", path)],
              *regrade_paths, "--november-with-retry", str(with_retry_path), *november_paths, *journals,
              "--second-judge-log", EXP048, RUN_ID[EXP048], str(log48),
              "--plan-cost", "spent to date", "real", "900", "--plan-cost", "P3 projection", "real", "1800"]
    full = ["--sol-grade", inputs[EXP049]["grade"], "--sol-stage-readout", inputs[EXP049]["readout"],
            *[arg for path in inputs[EXP049]["controls"] for arg in ("--sol-controls", path)],
            "--second-judge-log", EXP049, RUN_ID[EXP049], str(log49)]
    return {"common": common, "full": full, "tmp": tmp_path, "log48": str(log48), "log49": str(log49)}


def test_the_full_readout_end_to_end(p2_inputs, capsys):
    out = p2_inputs["tmp"] / "full"
    readout49 = p2_inputs["full"][p2_inputs["full"].index("--sol-stage-readout") + 1]
    assert P2.main(["--out-dir", str(out), *p2_inputs["common"], *p2_inputs["full"],
                    "--projection-readout", "exp049 as a sizing sample", readout49]) == 0
    printed = capsys.readouterr().out
    document = json.loads((out / "p2_readout.json").read_text(encoding="utf-8"))
    assert document["mode"] == "full"
    deltas = [DELTA[task] for task in PANEL if task != BE830]
    primary = document["primary"]
    assert primary["n"] == 19 and BE830 not in primary["tasks"] and primary["tasks"] == [t for t in PANEL if t != BE830]
    assert primary["mean_exact"] == P2._exact(Fraction(sum(deltas), 1900))
    assert primary["lb_exact"] == P2._exact(P2.bootstrap_lb(deltas)[1])
    decision = document["decision"]
    assert decision["verdict"] == "GO" and decision["outcome"] == "GO" and decision["holds"] == []
    assert decision["conditions"]["model_side_of_20"] == 0 and decision["conditions"]["projection_within_3000"]
    assert document["ceiling_check"]["total_usd"] == "2700"
    # Both denominators; be830ca0 is 0 on the fixed 20 and out of judged-only until P4.
    astra = document["denominators"][EXP048]
    assert astra["judged"] == 19 and astra["classes"]["azure_side"] == 1 and astra["classes"]["model_side"] == 0
    assert astra["fixed_denominator"] == P2.two_dp(Fraction(sum(ASTRA_PCT.values()), 2000))
    assert astra["judged_only"] == P2.two_dp(Fraction(sum(ASTRA_PCT.values()), 1900))
    assert document["azure_side_rows"][EXP048] == [{"task_id": BE830, "class": "azure_side",
                                                    "error_category": "transport_error", "fixed_denominator": "0",
                                                    "judged_only": "excluded until P4"}]
    assert document["drift_noise"]["drift"]["mean"] == "0.20" and document["drift_noise"]["noise"]["mean"] == "0.30"
    assert document["secondary"]["n"] == 19
    rows = {row["task_id"]: row for row in document["per_task"]}
    assert rows[BE830]["astra"] == "azure_side" and rows[BE830]["astra_minus_ctl"] is None
    assert rows[PANEL[0]]["astra_minus_ctl"] == "5.50" and rows[PANEL[0]]["november_part"] == "exp040_sol_last97"
    judge = document["second_judge"]["comparison"]
    assert judge["coverage"].startswith("The overlap set holds 12 of 20 tasks")
    assert judge["depends_on_the_judge"] is False and judge["table_b"]["gpt-6.3-astra"]["n"] == 11
    assert document["gates"]["one_grader_primary"]["one_grader"] is True
    assert document["gates"]["one_grader_all"]["one_grader"] is True
    assert document["gates"]["second_judge_configs_share_template_blocks"] is True
    assert document["gates"]["controls_conditions"] == []
    assert all(not rule["triggered"] for stops in document["stop_rules"] for rule in stops["table"])
    money = document["money"]
    assert set(money["by_basis"]) == {ASTRA, TENANT} and set(money["stages"]) == {EXP048, EXP049}
    # Provenance: the sha256 of every input and of the script.
    provenance = document["provenance"]
    assert provenance["script_sha256"] == hashlib.sha256(SCRIPT.read_bytes()).hexdigest()
    recorded = {entry["path"]: entry["sha256"] for entry in provenance["inputs"]}
    named = [value for value in p2_inputs["common"] + p2_inputs["full"] if Path(value).is_file()]
    assert named and all(recorded[path] == hashlib.sha256(Path(path).read_bytes()).hexdigest() for path in named)
    assert sum(1 for entry in provenance["inputs"] if entry["role"].startswith("journal ")) == 3
    projection = document["projections"]["exp049 as a sizing sample"]
    assert projection["R3_legs"] is None and projection["projection"]["attempted_sample"] == 20
    assert "D-5 (section 8, P2): verdict GO; outcome GO" in printed
    assert ("It decides nothing: sections 7 and 8 read only the gpt-5.6-sol grades (amendments 4 and 5)"
            in printed)
    for experiment_id in (EXP048, EXP049):
        identity = document["second_judge"]["logs"][experiment_id]["identity"]
        assert identity["checked"] is True and identity["GRADE_EXPERIMENT_YAML"] == experiment_id
    assert set(provenance["modules_sha256"]) == {"batch-runner/sol_batch_grading.py",
                                                 "batch-runner/sol_batch_controls.py",
                                                 "batch-runner/scripts/merge_parity_regrade.py"}
    assert all(digest == hashlib.sha256((REPO_ROOT / rel).read_bytes()).hexdigest()
               for rel, digest in provenance["modules_sha256"].items())


def test_check_mode_prints_no_score_and_no_comparison(p2_inputs, capsys):
    out = p2_inputs["tmp"] / "check"
    log49 = [arg for arg in p2_inputs["full"][-4:]]
    assert P2.main(["--out-dir", str(out), *p2_inputs["common"], *log49]) == 0
    printed = capsys.readouterr().out
    text = (out / "p2_readout.json").read_text(encoding="utf-8")
    document = json.loads(text)
    assert document["mode"] == "check" and "primary" not in document and "decision" not in document
    assert document["astra_vs_sol"].startswith("not computed")
    assert document["plumbing"]["n"] == 19 and document["plumbing"]["mean"] == "0.00"
    assert document["plumbing"]["verdict"] == "NO-GO" and document["plumbing"]["as_expected"] is True
    assert [row["judged"] for row in document["second_judge"]["logs"][EXP048]["rows"]][4] == "False (no_deliverables)"
    assert all(row["judged"] is None for row in document["second_judge"]["logs"][EXP049]["rows"])
    # No score of any grade or log is printed or written.
    scores = {P2._fmt_h(value) for value in list(ASTRA_PCT.values()) + list(SOL.values())}
    scores |= {P2._fmt_h(value - 30) for value in SOL.values()} | {P2._fmt_h(value - 50) for value in SOL.values()}
    scores |= {f"{value / 100 + 2:.1f}" for value in ASTRA_PCT.values()}
    assert not [score for score in scores if score in printed or score in text]
    assert "Astra-vs-Sol comparison: not computed" in printed


def _swap_logs(args, inputs):
    return [inputs["log49"] if value == inputs["log48"] else value for value in args]


def _empty_log(args, inputs):
    path = inputs["tmp"] / "empty.log"
    path.write_text("nothing here\n", encoding="utf-8")
    return [str(path) if value == inputs["log48"] else value for value in args]


def _regrade_path(inputs):
    common = inputs["common"]
    return common[common.index("exp037_panel_r2") + 1]


def _journals_entry(inputs):
    common = inputs["common"]
    index = common.index("exp037_panel_r2", common.index("--journals"))
    return common[index - 2:index + 2]


@pytest.mark.parametrize("change, message", [
    (lambda args, inputs: args + ["--regrade", "exp037_panel_r2", _regrade_path(inputs)],
     "--regrade exp037_panel_r2 is passed twice"),
    (lambda args, inputs: args + _journals_entry(inputs), "one --journals per (experiment, config)"),
    (lambda args, inputs: args + ["--resolve-unclassified", EXP048, BE830, "HTTP 503"] * 2,
     "one --resolve-unclassified per (experiment, task)"),
    (lambda args, inputs: args + ["--resolve-unclassified", EXP049, PANEL[0], "HTTP 503"],
     "--resolve-unclassified names a row that was not read"),
    (lambda args, inputs: args, "with_retry.json is not the committed Sol 220 readout"),
    (_swap_logs, "GRADE_EXPERIMENT_YAML: exp049_sol_ctl20"),
    (_empty_log, "names no run and holds no finished task"),
])
def test_the_command_line_refuses_what_it_cannot_read(p2_inputs, capsys, monkeypatch, change, message):
    """Check mode (exp049's log only): each guard refuses; nothing is written."""
    if message.startswith("with_retry.json"):
        # The fixture pins its synthetic with_retry.json; the committed pin refuses it.
        monkeypatch.setattr(P2, "WITH_RETRY_SHA256", COMMITTED_WITH_RETRY_SHA256)
    out = p2_inputs["tmp"] / "refused"
    args = change([*p2_inputs["common"], *p2_inputs["full"][-4:]], p2_inputs)
    with pytest.raises(SystemExit) as refused:
        P2.main(["--out-dir", str(out), *args])
    assert message in str(refused.value) or message in capsys.readouterr().err
    assert not (out / "p2_readout.json").exists()


def test_exp049s_inputs_come_together(p2_inputs):
    with pytest.raises(SystemExit):
        P2.main(["--out-dir", str(p2_inputs["tmp"] / "x"), *p2_inputs["common"], *p2_inputs["full"][:2]])
