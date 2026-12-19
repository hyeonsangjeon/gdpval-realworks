#!/usr/bin/env python3
"""Model-free readout of P2: gpt-6-astra against the same-week Sol control on the headroom panel.

Reads what docs/astra-preregistration.md (sections 5 to 8, 11, 12 and 14)
and its amendments 1 to 5 fix for P2, from records already on disk, and
writes ``p2_readout.json`` plus printed tables. It calls no model and no
network, changes no grade, and decides nothing the pre-registration does not:

* Section 7's statistic on the tasks judged for both exp048_astra_head20 and
  exp049_sol_ctl20 under gpt-5.6-sol, in frozen panel order, and section 8's
  P2 rule (the "D-5" verdict). Decisions are exact (integer hundredths of a
  point, Fractions); reports print two decimals.
* Section 5's secondary comparator (exp042, November), judge drift and Sol
  solver noise, from the four run-ordinal-2 panel regrades.
* Section 6's outcome classes for both models, both denominators, and the
  section 11 stop rules as P2 reads them.
* Amendments 4 and 5: the second judge (gpt-6.3-astra), read from each run's
  "Run grading" log, on the tasks both logs finished. It decides nothing.

An Azure-side row (be830ca0 on exp048, ``transport_error``) is 0 on the fixed
denominator and outside every judged-only figure and every delta until P4
(section 6). The second judge decides nothing: section 8 reads only
gpt-5.6-sol grades.

Without exp049's inputs it runs in check mode: the gates, the regrades, the
November mapping, money, the log parse and exp048's own stop-rule figures,
and no Astra-vs-Sol comparison and no score.

    python -I -B scripts/astra_p2_readout.py --repo-root . --out-dir <dir> \\
        --prereg docs/astra-preregistration.md \\
        --astra-grade <exp048 grade> [--astra-stage-readout <sol_stage_readout --json of exp048>] \\
        --astra-controls <leg 1 controls> --astra-controls <leg 2 controls> \\
        [--sol-grade <exp049 grade> --sol-stage-readout <...> --sol-controls <...>] \\
        --regrade exp037_panel_r2 <grade> ... (four) \\
        --november-with-retry batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json \\
        --november-grade <exp037 grade> ... (four) \\
        [--second-judge-log exp048_astra_head20 <run id> <log>] [--second-judge-log exp049_sol_ctl20 ...] \\
        [--journals <experiment> <config> <dir> ...] [--resolve-unclassified <experiment> <task> <log line>] \\
        [--plan-cost <label> <basis> <usd> ... [--add-bases-for-ceiling-check]] \\
        [--projection-readout <label> <sol_stage_readout --json with a projection>]

The USD 3,000 whole-plan check (section 12) reads only the ``--plan-cost``
figures given. With none it is undetermined. Figures on more than one basis
are added only with ``--add-bases-for-ceiling-check``, the owner's explicit
decision, which the output records; otherwise the check is undetermined.
"""

from __future__ import annotations

import argparse
import dataclasses
import hashlib
import importlib.util
import json
import math
import random
import re
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from fractions import Fraction
from pathlib import Path
from typing import Any, Iterable

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_stage_readout():
    spec = importlib.util.spec_from_file_location(
        "_astra_p2_sol_stage_readout", REPO_ROOT / "scripts" / "sol_stage_readout.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


#: scripts/sol_stage_readout.py: the per-stage readout, its cause table and its journal reader.
SSR = _load_stage_readout()

EXP_ASTRA = "exp048_astra_head20"
EXP_SOL = "exp049_sol_ctl20"
PRIMARY_JUDGE = "gpt-5.6-sol"
SECOND_JUDGE = "gpt-6.3-astra"
JUDGE_EFFORT = "max"
#: Section 4: the panel's registry digest and the newline digest of its 20 full ids.
PANEL_SIZE = 20
PANEL_SHA256 = "7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e"
PANEL_NEWLINE_SHA256 = "1b2d22d44905b7637c0553d08d76acd934d0dcdfc7d2f10edc72d6c9ae086952"
#: Section 2: the four run-ordinal-2 regrades of exp042's Sol outputs.
REGRADE_CONFIGS = ("exp037_panel_r2", "exp039_panel_r2", "exp040_panel_r2", "exp041_panel_r2")
#: The committed Sol 220 readout with exp041's retry (scripts/compose_sol220_report.py pins it).
WITH_RETRY_SHA256 = "2b8ed497a20fb92d845c0bae0dc904b788395fa09145888f72f048d530b667e2"

#: Section 7.
SEED = 20261217
RESAMPLES = 100_000
LB_INDEX = 4999
#: Section 8, P2 (look 1).
FUTILITY_MEAN = Fraction(3, 2)
GO_MEAN = Fraction(5)
MODEL_SIDE_NO_GO_ABOVE = 5
MODEL_SIDE_GO_AT_MOST = 3
#: Section 12: the whole-plan real-cost ceiling.
WHOLE_PLAN_CEILING_USD = Decimal("3000")
#: Section 11, every Astra stage.
BOOKED_SOLVE_STOP_ABOVE_USD = Decimal("10.60")
MINUTES_STOP_ABOVE = Fraction("15.6")
AZURE_CLUSTER_COUNT = 3
AZURE_CLUSTER_SECONDS = 600
TIMEOUT_SHARE_ABOVE = Fraction(1, 10)
#: Section 11, content filter: 3 or more of 20 (P2, either model).
CONTENT_FILTER_STOP_AT = 3
#: Section 11's band for Sol's token baseline, as printed there (inclusive: "within 1.5x").
TOKEN_BANDS = {
    "uncached_input": (Fraction("66691.9"), Fraction("150056.9")),
    "cached_input": (Fraction("1229692.6"), Fraction("2766808.4")),
    "output": (Fraction("25764.5"), Fraction("57970.1")),
}
METERS = ("uncached_input", "cached_input", "output", "reasoning", "reported_cache_write")
#: Amendment 4 section 4: the dependence rule's gap.
DEPENDENCE_GAP = Fraction(5)
#: Section 8, P2b: above this paired SD the owner sees the new false-GO rate first.
SD_ASK_ABOVE = Fraction(29, 2)
#: Section 9: the operating characteristics, re-run only if P2 is gray (section 8).
OC_RUNS = 40_000
OC_T19 = 1.729133
OC_T44 = 1.680230
OC_DELTAS = (0.0, 1.5, 3.0, 5.0, 8.0)
#: Section 3: what every solve run holds.
CODEX_VERSION = "0.147.0"
CONTEXT_WINDOW = 1_000_000
#: Section 6: task_attempt_budget_exhausted counts as Azure-side in every rule.
AZURE_SIDE_CLASSES = frozenset({"azure_side", "task_attempt_budget_exhausted"})
#: The registry modules whose content decides gates and money; provenance hashes each.
REGISTRY_MODULES = ("batch-runner/sol_batch_grading.py", "batch-runner/sol_batch_controls.py",
                    "batch-runner/scripts/merge_parity_regrade.py")
#: Errors that depend only on the outputs and the selector (core/grader.py): the
#: primary grade row decides them for the second judge too.
OUTPUT_SIDE_GRADE_ERRORS = frozenset({"no_deliverables", "selection_error"})


def _refuse(message: str) -> None:
    raise SystemExit(message)


def _controls():
    return SSR._batch_runner_module("sol_batch_controls")


def _grading():
    return SSR._batch_runner_module("sol_batch_grading")


@dataclasses.dataclass(frozen=True)
class Row:
    """One task under one grade: judged (the grade row has no error, section 6) and its pct in hundredths."""

    task_id: str
    judged: bool
    pct_h: int | None
    cls: str | None = None
    error_category: str | None = None
    grade_error: str | None = None
    #: total_max + score_excluded_max of a primary grade row: the rubric's whole positive maximum.
    full_max: Decimal | None = None


@dataclasses.dataclass(frozen=True)
class LogRow:
    """One finished task in a second-judge "Run grading" log (amendment 5 section 4)."""

    k: int
    task_id: str
    pct_h: int
    awarded: Decimal
    max: Decimal
    line: str
    runtime_error: str | None = None


# -- 1-2. the panel and exact scores ----------------------------------------------------


def panel_order(doc: str) -> list[str]:
    """The 20 panel ids in frozen panel order, from section 4's table of docs/astra-preregistration.md.

    Refuses unless the rows are numbered 1 to 20 and the list's registry
    digest (sol_batch_controls.ordered_task_ids_sha256) and newline digest are
    the ones section 4 prints.
    """
    if "Panel, in panel order" not in doc or "Extension, in order" not in doc:
        _refuse("the pre-registration has no panel table (section 4)")
    section = doc.split("Panel, in panel order", 1)[1].split("Extension, in order", 1)[0]
    rows = re.findall(r"^\| (\d+) \| `([0-9a-f-]{36})` \|$", section, flags=re.MULTILINE)
    if [int(number) for number, _task in rows] != list(range(1, PANEL_SIZE + 1)):
        _refuse("section 4's panel table is not rows 1 to 20")
    ids = [task for _number, task in rows]
    newline = hashlib.sha256("\n".join(ids).encode("utf-8")).hexdigest()
    if _controls().ordered_task_ids_sha256(ids) != PANEL_SHA256 or newline != PANEL_NEWLINE_SHA256:
        _refuse("section 4's panel table is not the frozen panel (ordered task ids sha256 7605c7d1...)")
    return ids


def hundredths(pct: Any) -> int:
    """``pct`` in integer hundredths of a point; refuses a value with more than two decimals.

    Section 7 item 4 decides on unrounded values. A grade's ``pct`` is
    rounded to 2 dp (core/grader.py) and a second-judge log's to 1 dp, so
    integer hundredths hold every value exactly and keep a mean of 2-dp
    floats from landing at 4.9999999 for an exact 5.00.
    """
    if isinstance(pct, bool) or not isinstance(pct, (int, float, str, Decimal)):
        _refuse(f"{pct!r} is not a score")
    try:
        value = Decimal(repr(pct)) if isinstance(pct, float) else Decimal(str(pct))
    except InvalidOperation:
        _refuse(f"{pct!r} is not a score")
    if not value.is_finite():
        _refuse(f"{pct!r} is not a score")
    scaled = value * 100
    if scaled != scaled.to_integral_value():
        _refuse(f"{pct!r} has more than two decimals; a grade's pct is rounded to 2 dp")
    return int(scaled)


def _fmt_h(value: int | None) -> str:
    if value is None:
        return "-"
    sign = "-" if value < 0 else ""
    whole, part = divmod(abs(value), 100)
    return f"{sign}{whole}.{part:02d}"


def two_dp(value: Fraction | Decimal | None) -> str | None:
    """Section 7 item 4: reports print two decimals (rounded half up, from the exact value)."""
    if value is None:
        return None
    exact = Decimal(value.numerator) / Decimal(value.denominator) if isinstance(value, Fraction) else value
    return str(exact.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _places(value: Fraction, places: str) -> str:
    exact = Decimal(value.numerator) / Decimal(value.denominator)
    return str(exact.quantize(Decimal(places), rounding=ROUND_HALF_UP))


def _exact(value: Fraction | None) -> str | None:
    return None if value is None else f"{value.numerator}/{value.denominator}"


# -- 3-5. grades ----------------------------------------------------------------------


def stage_rows(readout: dict, experiment_id: str, order: list[str]) -> dict[str, Row]:
    """A model's rows from ``sol_stage_readout.py --json``, classed as section 6 classes them.

    Each task's class is sol_stage_readout.outcome_class of its row (section
    6's table); judged is step 8's rule (the grade row has no error). Refuses a
    readout of another stage, or one whose tasks are not the panel in panel
    order (section 4: also the task order of exp048 and exp049).
    """
    tasks = readout.get("tasks")
    if not isinstance(tasks, list):
        _refuse(f"{experiment_id}: not a sol_stage_readout --json document")
    if any(not isinstance(task, dict) or task.get("stage") != experiment_id for task in tasks):
        _refuse(f"the stage readout is not {experiment_id}'s alone")
    if [task.get("task_id") for task in tasks] != order:
        _refuse(f"{experiment_id}'s stage readout does not list the panel in panel order")
    rows = {}
    for task in tasks:
        judged = task.get("cause") == "judged"
        rows[task["task_id"]] = Row(
            task_id=task["task_id"], judged=judged, pct_h=hundredths(task.get("pct")) if judged else None,
            cls=SSR.outcome_class(task), error_category=task.get("error_category"),
            grade_error=task.get("grade_error"))
    return rows


def resolve_unclassified(rows: dict[str, Row], experiment_id: str,
                         resolutions: dict[tuple[str, str], str]) -> tuple[dict[str, Row], list[dict]]:
    """Section 6: an unclassified row whose parent job log names a provider fault becomes azure_side.

    Resolutions are given by hand with the log line they rest on (section 6:
    "Each resolution and the log line it rests on are written in the stage's
    readout record"). Any other row named refuses. An unclassified row left
    unresolved stays unclassified: it counts as model-side and the stage holds.
    """
    resolved = dict(rows)
    applied = []
    for (stage, task_id), citation in sorted(resolutions.items()):
        if stage != experiment_id:
            continue
        row = rows.get(task_id)
        if row is None or row.cls != "unclassified":
            _refuse(f"{experiment_id} {task_id}: only an unclassified row is resolved (section 6)")
        if not citation.strip():
            _refuse(f"{experiment_id} {task_id}: a resolution cites the parent job log line it rests on")
        resolved[task_id] = dataclasses.replace(row, cls="azure_side")
        applied.append({"experiment_id": stage, "task_id": task_id, "from": "unclassified", "to": "azure_side",
                        "log_line": citation})
    return resolved, applied


def _judge_of(grade: dict) -> tuple[Any, Any, Any]:
    judge = grade.get("judge") or {}
    return judge.get("model"), judge.get("reasoning_effort"), judge.get("config_name")


def _grade_row(task: dict) -> Row:
    judged = not task.get("error")
    total_max, excluded_max = task.get("total_max"), task.get("score_excluded_max") or 0
    full_max = None
    if isinstance(total_max, (int, float)) and not isinstance(total_max, bool):
        full_max = Decimal(repr(total_max)) + Decimal(repr(excluded_max))
    return Row(task_id=task["task_id"], judged=judged, pct_h=hundredths(task.get("pct")) if judged else None,
               grade_error=task.get("error"), full_max=full_max)


def primary_grade(grade: dict, experiment_id: str, order: list[str]) -> dict[str, Row]:
    """A model's final gpt-5.6-sol grade of the panel (sections 5 and 7).

    Refuses another experiment's grade, a grade that is not final, one whose
    tasks are not the panel in panel order, and one whose judge is not
    gpt-5.6-sol at max (amendment 4 section 4: sections 7 and 8 read only
    the gpt-5.6-sol grades).
    """
    if grade.get("experiment_id") != experiment_id:
        _refuse(f"not a grade of {experiment_id}")
    if grade.get("run_status") != "final":
        _refuse(f"{experiment_id}'s grade is not final (run_status {grade.get('run_status')!r})")
    if [task.get("task_id") for task in grade.get("tasks") or []] != order:
        _refuse(f"{experiment_id}'s grade does not grade the panel in panel order")
    model, effort, _config = _judge_of(grade)
    if (model, effort) != (PRIMARY_JUDGE, JUDGE_EFFORT):
        _refuse(f"{experiment_id}'s grade was judged by {model} at {effort}, not by {PRIMARY_JUDGE} at max")
    return {task["task_id"]: _grade_row(task) for task in grade["tasks"]}


def cross_check(stage: dict[str, Row], grade: dict[str, Row], experiment_id: str) -> None:
    """The stage readout and the grade file must agree on every judged flag and pct."""
    for task_id, row in grade.items():
        other = stage.get(task_id)
        if other is None or other.judged != row.judged or other.pct_h != row.pct_h:
            _refuse(f"{experiment_id} {task_id}: the stage readout and the grade file disagree")


def _approval_for_config(config_name: str):
    grading = _grading()
    found = [approval for approval in grading.APPROVALS if approval.config_name == config_name]
    if len(found) != 1:
        _refuse(f"{config_name} is not one registered approval in sol_batch_grading.APPROVALS")
    return found[0]


def subset_grade(grade: dict, config_name: str) -> dict[str, Row]:
    """One run-ordinal-2 Sol panel regrade (section 2), checked against its approval.

    The approval (sol_batch_grading.APPROVALS) names the experiment, the
    published revision and the ordered task-list digest; the grade must be a
    "diagnostic" grade of exactly that, judged by gpt-5.6-sol at max under
    that config.
    """
    grading = _grading()
    if config_name not in REGRADE_CONFIGS:
        _refuse(f"{config_name} is not one of the four panel regrades (section 2)")
    approval = _approval_for_config(config_name)
    if approval.run_ordinal != 2 or approval.judge_model != grading.SOL_JUDGE:
        _refuse(f"{config_name} is not a run-ordinal-2 gpt-5.6-sol regrade")
    if grade.get("experiment_id") != approval.experiment_id:
        _refuse(f"{config_name}: the grade is not of {approval.experiment_id}")
    if grade.get("run_status") != "diagnostic":
        _refuse(f"{config_name}: the grade is not a run-ordinal-2 diagnostic grade "
                f"(run_status {grade.get('run_status')!r})")
    if grade.get("source_inference_revision") != approval.inference_revision:
        _refuse(f"{config_name}: the grade is not of revision {approval.inference_revision}")
    tasks = [task.get("task_id") for task in grade.get("tasks") or []]
    digest = _controls().ordered_task_ids_sha256(tasks)
    if digest != approval.task_ids_sha256 or grade.get("expected_ordered_task_ids_sha256") != digest:
        _refuse(f"{config_name}: the grade's task list is not the approved one")
    if _judge_of(grade) != (PRIMARY_JUDGE, JUDGE_EFFORT, config_name):
        _refuse(f"{config_name}: the grade was not judged by {PRIMARY_JUDGE} at max under {config_name}")
    return {task["task_id"]: _grade_row(task) for task in grade["tasks"]}


def regrades(subsets: dict[str, dict[str, Row]], order: list[str]) -> dict[str, tuple[str, Row]]:
    """The four regrades together: they partition the panel once (section 2)."""
    if sorted(subsets) != sorted(REGRADE_CONFIGS):
        _refuse("pass the four panel regrades: " + ", ".join(REGRADE_CONFIGS))
    seen: dict[str, tuple[str, Row]] = {}
    for config_name in REGRADE_CONFIGS:
        for task_id, row in subsets[config_name].items():
            if task_id in seen:
                _refuse(f"{task_id} is in two regrades ({seen[task_id][0]}, {config_name})")
            seen[task_id] = (config_name, row)
    if set(seen) != set(order):
        _refuse("the four regrades do not partition the panel")
    return {task_id: seen[task_id] for task_id in order}


def november(with_retry: dict, part_grades: dict[str, dict], regraded: dict[str, tuple[str, Row]],
             order: list[str]) -> dict[str, tuple[str, Row]]:
    """Section 5's secondary comparator: exp042 per task, from the part the composite uses.

    The part is with_retry.json's stage for the task (exp041's retry rows
    replace exp039's and exp040's). The score is that part's final grade row,
    cross-checked against with_retry.json. Refuses when a task's part is not
    the experiment its regrade's approval grades (section 2), or the part
    grade is not that approval's published revision: drift compares the same
    outputs.
    """
    rows: dict[str, list[dict]] = defaultdict(list)
    for row in with_retry.get("tasks") or []:
        rows[row.get("task_id")].append(row)
    result = {}
    for task_id in order:
        if len(rows.get(task_id, [])) != 1:
            _refuse(f"{task_id} is not one row of with_retry.json")
        summary_row = rows[task_id][0]
        part = summary_row.get("stage")
        approval = _approval_for_config(regraded[task_id][0])
        if part != approval.experiment_id:
            _refuse(f"{task_id}: with_retry.json takes it from {part}, but its regrade grades "
                    f"{approval.experiment_id}")
        grade = part_grades.get(part)
        if grade is None:
            _refuse(f"{task_id}: pass {part}'s published grade")
        if grade.get("experiment_id") != part or grade.get("run_status") != "final":
            _refuse(f"{part}: not its final grade")
        if grade.get("source_inference_revision") != approval.inference_revision:
            _refuse(f"{part}: the grade is not of revision {approval.inference_revision}, the one regraded")
        if _judge_of(grade)[:2] != (PRIMARY_JUDGE, JUDGE_EFFORT):
            _refuse(f"{part}: not judged by {PRIMARY_JUDGE} at max")
        graded = [task for task in grade.get("tasks") or [] if task.get("task_id") == task_id]
        if len(graded) != 1:
            _refuse(f"{part}'s grade does not hold {task_id} once")
        row = _grade_row(graded[0])
        judged = summary_row.get("cause") == "judged"
        if judged != row.judged or (judged and hundredths(summary_row.get("pct")) != row.pct_h):
            _refuse(f"{task_id}: with_retry.json and {part}'s grade disagree")
        result[task_id] = (part, row)
    return result


# -- controls records -------------------------------------------------------------------


def load_controls(experiment_id: str, records: list[dict]) -> tuple[list[dict], list[str]]:
    """Each relay leg's sol_batch_controls record (section 13): admitted attempt rows, and what breaks section 3.

    Refuses a record of another run. Section 3's held conditions are read from
    the headers: Codex 0.147.0, the requested model at effort max and window
    1,000,000, and the held catalog's sha256 (the Sources table).
    """
    controls = _controls()
    run = controls.registered_run(experiment_id)
    expected_model = getattr(controls.profile_for_model(run.model), "slug", run.model) if run else None
    expected_catalog = {EXP_ASTRA: controls.ASTRA_CATALOG_SHA256,
                        EXP_SOL: controls.SOL_SINGLE_SLUG_CATALOG_SHA256}.get(experiment_id)
    rows: list[dict] = []
    problems: list[str] = []
    for index, record in enumerate(records):
        header = record.get("header") or {}
        if header.get("experiment_id") != experiment_id:
            _refuse(f"controls record {index + 1} is not a sol_batch_controls record of {experiment_id}")
        codex = header.get("codex") or {}
        requested = header.get("requested") or {}
        catalog = header.get("catalog") or {}
        checks = {
            "codex.cli_installed": (codex.get("cli_installed"), CODEX_VERSION),
            "codex.sdk_installed": (codex.get("sdk_installed"), CODEX_VERSION),
            "requested.model": (requested.get("model"), expected_model),
            "requested.reasoning_effort": (requested.get("reasoning_effort"), JUDGE_EFFORT),
            "requested.model_context_window": (requested.get("model_context_window"), CONTEXT_WINDOW),
            "catalog.sha256": (catalog.get("sha256"), expected_catalog),
        }
        for field, (seen, wanted) in checks.items():
            if seen != wanted:
                problems.append(f"{experiment_id} leg {index + 1}: {field} is {seen!r}, not {wanted!r}")
        rows += [row for row in record.get("attempts") or [] if isinstance(row, dict) and row.get("admitted") is True]
    return rows, problems


def reroute_tasks(attempts: Iterable[dict]) -> tuple[set[str], set[str]]:
    """Section 11 (every solve stage): tasks a non-dated model/rerouted pair puts out of every delta.

    The first set holds each task with a ``model_reroutes`` pair whose
    ``dated_form_of_requested`` is not True. The second holds tasks whose
    notifications cannot all be checked (``unreadable`` above 0, or pairs
    past the record's limit, ``other_pairs`` above 0); they are reported and
    held, not excluded.
    """
    not_dated: set[str] = set()
    unverifiable: set[str] = set()
    for row in attempts:
        if row.get("admitted") is not True:
            continue
        seen = row.get("model_reroutes")
        if not isinstance(seen, dict):
            continue
        task_id = str(row.get("task_id"))
        for pair in seen.get("pairs") or []:
            if not isinstance(pair, dict) or pair.get("dated_form_of_requested") is not True:
                not_dated.add(task_id)
        if (seen.get("unreadable") or 0) > 0 or (seen.get("other_pairs") or 0) > 0:
            unverifiable.add(task_id)
    return not_dated, unverifiable


def tokens_by_task(attempts: Iterable[dict]) -> dict[str, dict[str, int]]:
    """Tokens per task by meter, the parent thread's, as sol_stage_readout's measures sum them (section 11)."""
    totals: dict[str, dict[str, int]] = defaultdict(lambda: {meter: 0 for meter in METERS})
    for row in attempts:
        task = totals[str(row.get("task_id"))]
        inputs = SSR._count(row.get("input_tokens")) or 0
        cached = SSR._count(row.get("cached_input_tokens")) or 0
        task["uncached_input"] += max(0, inputs - cached)
        task["cached_input"] += cached
        task["output"] += SSR._count(row.get("output_tokens")) or 0
        task["reasoning"] += SSR._count(row.get("reasoning_tokens")) or 0
        task["reported_cache_write"] += SSR._count(row.get("reported_cache_write_tokens")) or 0
    return dict(totals)


def _sub_agent_tasks(attempts: Iterable[dict]) -> dict[str, int]:
    threads: Counter[str] = Counter()
    for row in attempts:
        sizes = row.get("request_sizes") if isinstance(row.get("request_sizes"), dict) else {}
        count = SSR._count(sizes.get("sub_agent_threads"))
        if count:
            threads[str(row.get("task_id"))] += count
    return dict(threads)


def _booked_by_task(attempts: Iterable[dict]) -> dict[str, Decimal]:
    booked: dict[str, Decimal] = defaultdict(Decimal)
    for row in attempts:
        try:
            booked[str(row.get("task_id"))] += Decimal(str(row.get("booked_usd") or 0))
        except InvalidOperation:
            _refuse(f"{row.get('task_id')}: booked_usd is not a number")
    return dict(booked)


def _utc(text: Any) -> datetime:
    if not isinstance(text, str):
        _refuse(f"{text!r} is not a timestamp")
    try:
        moment = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        _refuse(f"{text!r} is not a timestamp")
    if moment.tzinfo is None:
        _refuse(f"{text!r} names no time zone")
    return moment


def azure_events(attempts: Iterable[dict], azure_tasks: Iterable[str]) -> tuple[list[tuple[datetime, str, str]],
                                                                                 list[str]]:
    """Azure-side failures as section 11 counts them: one per section 6 Azure-side row.

    Section 11's rule reads "Azure-side failures (section 6, unclassified
    rows resolved there)", and section 6 classes task rows: ``azure_tasks``
    holds each task whose class (after any resolution) is azure_side or
    task_attempt_budget_exhausted (section 6 counts it as Azure-side in
    every rule). Each is one event, at the ``at_utc`` of the task's last
    admitted attempt, with that attempt's error category. An attempt that
    was retried and whose task was then judged is no event. The second list
    holds Azure-side tasks with no admitted attempt to time them by.
    """
    last: dict[str, dict] = {}
    for row in attempts:
        if row.get("admitted") is False:
            continue
        task_id = str(row.get("task_id"))
        moment = _utc(row.get("at_utc"))
        if task_id not in last or moment >= last[task_id]["moment"]:
            last[task_id] = {"moment": moment, "category": row.get("error_category")}
    events, untimed = [], []
    for task_id in sorted(set(azure_tasks)):
        if task_id not in last:
            untimed.append(task_id)
            continue
        events.append((last[task_id]["moment"], task_id, last[task_id]["category"]))
    return sorted(events), untimed


# -- 7-10. pairs, the statistic, the decision, drift and noise ---------------------------


def pairs(a: dict[str, Row], b: dict[str, Row], order: list[str],
          exclude: Iterable[str] = ()) -> list[tuple[str, int]]:
    """Section 7 item 1: (task, a minus b in hundredths) for every task judged for both, in panel order.

    ``exclude`` holds the tasks section 11 takes out of every delta (a
    non-dated model/rerouted pair). A task not judged in either (an
    Azure-side row included, section 6) is in no delta.
    """
    skip = set(exclude)
    result = []
    for task_id in order:
        left, right = a.get(task_id), b.get(task_id)
        if task_id in skip or left is None or right is None or not left.judged or not right.judged:
            continue
        result.append((task_id, left.pct_h - right.pct_h))
    return result


def bootstrap_lb(deltas_h: list[int], seed: int = SEED, resamples: int = RESAMPLES) -> tuple[Fraction, Fraction]:
    """Section 7: the mean delta and its one-sided 95% paired-bootstrap lower bound, exactly.

    A fresh ``random.Random(seed)`` per call (amendments 4 and 5: "same seed,
    same resample count" for every statistic). Each of the resamples draws
    ``n = len(deltas)`` indices with ``rng.randrange(n)``, one after another,
    over the deltas in the order given (panel order; never re-sorted), and
    takes their mean. The means are sorted ascending and the LB is the
    5,000th smallest (index 4999 of 100,000). Means are exact (integer sums
    of hundredths over n x 100), so decisions use unrounded values.
    """
    deltas = list(deltas_h)
    if not deltas:
        _refuse("no task is judged for both: section 7 has nothing to resample")
    if any(type(delta) is not int for delta in deltas):
        _refuse("deltas are integer hundredths")
    if resamples < 20 or resamples % 20:
        _refuse("the resample count must be a multiple of 20")
    n = len(deltas)
    rng = random.Random(seed)
    draw = rng.randrange
    sums = []
    for _ in range(resamples):
        total = 0
        for _ in range(n):
            total += deltas[draw(n)]
        sums.append(total)
    sums.sort()
    scale = n * 100
    return Fraction(sum(deltas), scale), Fraction(sums[resamples // 20 - 1], scale)


def statistic(deltas: list[tuple[str, int]]) -> dict[str, Any]:
    """Section 7 on ``deltas``: n, mean and LB, exact and to two decimals."""
    if not deltas:
        return {"n": 0, "tasks": [], "mean": None, "lb": None, "mean_exact": None, "lb_exact": None}
    mean, lb = bootstrap_lb([delta for _task, delta in deltas])
    return {"n": len(deltas), "tasks": [task for task, _delta in deltas], "mean": two_dp(mean), "lb": two_dp(lb),
            "mean_exact": _exact(mean), "lb_exact": _exact(lb), "_mean": mean, "_lb": lb}


def d5(mean: Fraction, lb: Fraction, model_side: int, projection_usd: Decimal | None,
       holds: list[str]) -> dict[str, Any]:
    """Section 8, P2 (look 1): exactly its three lines, each condition shown with its value.

    NO-GO if the mean delta is below +1.5 pp or Astra's model-side failures
    are above 5 of 20. GO if the mean delta is at least +5 pp, LB > 0,
    model-side at most 3 of 20 and the D1 projection is within the
    whole-plan ceiling (section 12, USD 3,000). Otherwise gray (P2b, asked
    separately). With the projection undetermined, a result that meets every
    other GO condition is "undetermined" (GO if within, gray if above). A
    projection above the ceiling also stops and asks (section 12). Any hold
    (sections 6 and 11) makes the outcome HOLD: the verdict is printed but
    not used until the owner answers.
    """
    within = None if projection_usd is None else projection_usd <= WHOLE_PLAN_CEILING_USD
    conditions = {
        "mean_delta": two_dp(mean),
        "mean_below_1_5": mean < FUTILITY_MEAN,
        "model_side_of_20": model_side,
        "model_side_above_5": model_side > MODEL_SIDE_NO_GO_ABOVE,
        "mean_at_least_5": mean >= GO_MEAN,
        "lb": two_dp(lb),
        "lb_above_0": lb > 0,
        "model_side_at_most_3": model_side <= MODEL_SIDE_GO_AT_MOST,
        "projection_usd": None if projection_usd is None else str(projection_usd),
        "projection_within_3000": within,
    }
    if conditions["mean_below_1_5"] or conditions["model_side_above_5"]:
        verdict = "NO-GO"
    elif conditions["mean_at_least_5"] and conditions["lb_above_0"] and conditions["model_side_at_most_3"]:
        verdict = "undetermined" if within is None else ("GO" if within else "gray")
    else:
        verdict = "gray"
    all_holds = list(holds)
    if within is False:
        all_holds.append("the D1 projection is above the USD 3,000 whole-plan ceiling: stop and ask (section 12)")
    return {"verdict": verdict, "conditions": conditions, "holds": all_holds,
            "outcome": "HOLD" if all_holds else verdict}


def d5_decision(primary: dict[str, Any], model_side: int, projection_usd: Decimal | None,
             holds: list[str]) -> dict[str, Any]:
    """Section 8's P2 rule on section 7's statistic, including when no task is judged for both.

    With no pair there is no mean, but section 8's second NO-GO clause needs
    none: Astra's model-side failures above 5 of 20 is NO-GO on its own.
    Otherwise the verdict is undetermined. Either way the outcome holds ("no
    task judged for both").
    """
    if primary["n"]:
        return d5(primary["_mean"], primary["_lb"], model_side, projection_usd, holds)
    above = model_side > MODEL_SIDE_NO_GO_ABOVE
    return {"verdict": "NO-GO" if above else "undetermined",
            "conditions": {"model_side_of_20": model_side, "model_side_above_5": above},
            "holds": holds + ["no task judged for both"], "outcome": "HOLD"}


def drift_noise(regrade: dict[str, tuple[str, Row]], nov: dict[str, tuple[str, Row]],
                ctl: dict[str, Row] | None, order: list[str], exclude_ctl: Iterable[str] = ()) -> dict[str, Any]:
    """Section 5: judge drift (regrade minus November) and Sol solver noise (exp049 minus regrade).

    Each over the tasks judged in both, per task and as a mean. Drift holds
    judge drift, grader-code change since November (the grader source hashes
    differ by construction) and judge noise. ``ctl`` None (check mode): no
    noise. ``exclude_ctl``: exp049's tasks with a non-dated reroute (section 11).
    """
    regraded = {task_id: row for task_id, (_config, row) in regrade.items()}
    november_rows = {task_id: row for task_id, (_part, row) in nov.items()}
    drift = pairs(regraded, november_rows, order)
    result: dict[str, Any] = {
        "drift": {"n": len(drift), "rows": [{"task_id": task, "delta": _fmt_h(delta)} for task, delta in drift],
                  "mean": two_dp(Fraction(sum(d for _t, d in drift), len(drift) * 100)) if drift else None,
                  "composition": "judge drift since November + grader-code change since November (the grader "
                                 "source hashes differ by construction) + judge noise (section 5)"},
        "noise": None,
    }
    if ctl is not None:
        noise = pairs(ctl, regraded, order, exclude_ctl)
        result["noise"] = {"n": len(noise), "rows": [{"task_id": task, "delta": _fmt_h(delta)} for task, delta in noise],
                           "mean": two_dp(Fraction(sum(d for _t, d in noise), len(noise) * 100)) if noise else None}
    return result


# -- 11-13. the second judge --------------------------------------------------------------

LOG_LINE = re.compile(r"^(?:(\d{4}-\d{2}-\d{2}T[0-9:.]+Z) )?\[(\d+)/(\d+)\] ([0-9a-f]{8}) -> (\d+\.\d)% "
                      r"\((-?\d+\.\d)/(\d+(?:\.\d+)?)\)$")
RUNTIME_STOP = re.compile(r"ERROR: Track 2 grading stopped after runtime failure for ([0-9a-f-]{36}): (\S+)")
#: step8_grade.py prints this, and exits, when the diagnostic save after a task's runtime failure
#: fails; it never prints the "grading stopped" line then. It follows that task's [k/n] line.
DIAGNOSTIC_SAVE_FAILED = "ERROR: Track 2 runtime diagnostic save failed"
#: A line that starts as a [k/n] score line does; one that then fails LOG_LINE is refused.
LOG_LINE_START = re.compile(r"^(?:\S+Z )?\[\d+/\d+\] ")
#: One ``NAME: value`` line of a step's env block, as gh prints it (after the timestamp).
ENV_LINE = re.compile(r"^(?:\S+Z )?\s*(GRADE_[A-Z_]+):(?: (.*))?$")
GRADING_STEP = "Run grading"


def _log_lines_of(text: str) -> tuple[str, list[str]]:
    """The log's form ("gh" or "raw") and the lines to read: in gh form only the "Run grading" step's.

    gh's form is ``job<TAB>step<TAB>timestamp line``. A gh-form log with no
    "Run grading" step is refused: a dry run's, another job's or a renamed
    step's log would otherwise read as a grade with no finished task.
    """
    raw_lines = [raw.rstrip("\r") for raw in text.splitlines()]
    split = [line.split("\t", 2) for line in raw_lines]
    if not any(len(fields) == 3 for fields in split):
        return "raw", raw_lines
    lines = [fields[2] for fields in split if len(fields) == 3 and fields[1] == GRADING_STEP]
    if not lines:
        _refuse(f"the log has no \"{GRADING_STEP}\" step: not a second-judge grading run's log")
    return "gh", lines


def step8_log_scores(text: str, order: list[str]) -> list[LogRow]:
    """Amendment 5 section 4: each finished task's line in a second-judge "Run grading" log.

    Step 8 prints ``[k/n] <task id[:8]> -> <pct>% (<awarded>/<max>)``, pct
    and awarded at 1 dp (batch-runner/step8_grade.py). Lines come in gh's
    ``job<TAB>step<TAB>timestamp line`` form (only the "Run grading" step is
    read; a log with no such step is refused) or as a raw log. k must run 1,
    2, ... with no gap or repeat, n must be the panel's 20, and each id must
    be the first 8 characters of the panel's k-th task (both runs upload the
    panel in panel order). A line that starts as ``[k/n] `` but is not a
    score line is refused, so a change in step 8's format cannot drop lines
    unnoticed. A task after whose line step 8 stopped on a runtime failure
    ("Track 2 grading stopped") is marked with that failure; one after whose
    line the diagnostic save failed ("Track 2 runtime diagnostic save
    failed": step 8 had set the row's error and exits) is marked
    ``diagnostic_save_failed``.
    """
    rows: list[LogRow] = []
    stops: dict[str, str] = {}
    save_failed_after: list[int] = []
    _form, lines = _log_lines_of(text)
    for line in lines:
        stop = RUNTIME_STOP.search(line)
        if stop:
            stops[stop.group(1)] = stop.group(2)
            continue
        if DIAGNOSTIC_SAVE_FAILED in line:
            save_failed_after.append(len(rows))
            continue
        match = LOG_LINE.match(line.strip())
        if not match:
            if LOG_LINE_START.match(line.strip()):
                _refuse(f"a \"{GRADING_STEP}\" line starts as a score line but is not one: {line.strip()[:120]!r}")
            continue
        _stamp, k, n, prefix, pct, awarded, maximum = match.groups()
        k, n = int(k), int(n)
        if n != len(order):
            _refuse(f"a log line grades [{k}/{n}], not the panel's {len(order)} tasks")
        if k != len(rows) + 1:
            _refuse(f"the log's lines are not [1/{n}], [2/{n}], ... in turn (found [{k}/{n}] after "
                    f"{len(rows)} lines)")
        if prefix != order[k - 1][:8]:
            _refuse(f"[{k}/{n}] names {prefix}, not the panel's task {k} ({order[k - 1][:8]})")
        rows.append(LogRow(k=k, task_id=order[k - 1], pct_h=hundredths(pct), awarded=Decimal(awarded),
                           max=Decimal(maximum), line=line.strip()))
    for task_id, error in stops.items():
        index = next((i for i, row in enumerate(rows) if row.task_id == task_id), None)
        if index is None or index != len(rows) - 1:
            _refuse(f"step 8 stopped on {task_id}, which is not the log's last finished task")
        rows[index] = dataclasses.replace(rows[index], runtime_error=error)
    for finished in save_failed_after:
        # Step 8 prints it right after the failed task's [k/n] line and exits: no line may follow.
        if finished == 0 or finished != len(rows):
            _refuse("step 8's runtime diagnostic save failed, but not right after the log's last finished task")
        rows[-1] = dataclasses.replace(rows[-1], runtime_error=rows[-1].runtime_error or "diagnostic_save_failed")
    return rows


#: What each second-judge "Run grading" step's env block must read (grade-run.yml), beside the approval's own.
FIXED_ENV = {"GRADE_DRY_RUN": "false", "GRADE_SHARD_COUNT": "1"}


def log_identity(text: str, experiment_id: str, approval: Any, run_id: str) -> dict[str, Any]:
    """Which run a second-judge log comes from, checked against that experiment's second-judge approval.

    In gh form the "Run grading" step's env block names the run:
    GRADE_EXPERIMENT_YAML must be ``experiment_id``, GRADE_CONFIG the
    approval's ``<config>.yaml``, GRADE_INFERENCE_REVISION its revision,
    GRADE_RUN_ORDINAL its run ordinal, GRADE_DRY_RUN false and
    GRADE_SHARD_COUNT 1; no name may carry two values; and ``run_id`` must
    appear in the step (its combined-USD journal is ``run-<id>-<attempt>``).
    So a swapped log (exp048's for exp049's), a dry run's, or the primary
    judge's own grading log is refused, as every other input naming another
    run is. A raw log with an env block is checked the same way; a raw log
    with none is recorded as "identity not in the log", not refused.
    """
    form, lines = _log_lines_of(text)
    env: dict[str, set[str]] = defaultdict(set)
    for line in lines:
        match = ENV_LINE.match(line)
        if match:
            env[match.group(1)].add((match.group(2) or "").strip())
    if form == "raw" and not env:
        return {"form": form, "checked": False, "note": "identity not in the log (a raw log with no env block)"}
    expected = {"GRADE_EXPERIMENT_YAML": experiment_id, "GRADE_CONFIG": f"{approval.config_name}.yaml",
                "GRADE_INFERENCE_REVISION": approval.inference_revision,
                "GRADE_RUN_ORDINAL": str(approval.run_ordinal), **FIXED_ENV}
    for name, wanted in expected.items():
        seen = env.get(name)
        if not seen:
            _refuse(f"{experiment_id}'s second-judge log ({form} form) names no {name}: it does not say which run "
                    f"it is")
        if len(seen) != 1:
            _refuse(f"{experiment_id}'s second-judge log names {name} {sorted(seen)}: more than one run")
        (value,) = seen
        if value != wanted:
            _refuse(f"{experiment_id}'s second-judge log reads {name}: {value}, not {wanted} "
                    f"({approval.config_name}'s run)")
    if not any(re.search(rf"(?<![0-9]){re.escape(run_id)}(?![0-9])", line) for line in lines):
        _refuse(f"{experiment_id}'s second-judge log does not name run {run_id}")
    return {"form": form, "checked": True, **{name: next(iter(env[name])) for name in expected},
            "run_id_in_log": True}


def same_outputs(experiment_id: str, primary: dict | None) -> Any:
    """The second judge graded the outputs the primary grade graded (amendments 4 and 5); its approval.

    Its approval (judge gpt-6.3-astra, run ordinal 2) pins the published
    revision; the primary grade must be of that revision and the panel's
    ordered list. ``primary`` None (exp049 in check mode): nothing to compare.
    The approval is returned so the log can be tied to its run (log_identity).
    """
    found = [approval for approval in _grading().APPROVALS
             if approval.experiment_id == experiment_id and approval.judge_model == SECOND_JUDGE]
    if len(found) != 1:
        _refuse(f"{experiment_id} has no one registered second-judge approval")
    if found[0].task_ids_sha256 != PANEL_SHA256:
        _refuse(f"{found[0].config_name} does not pin the panel")
    if primary is not None and primary.get("source_inference_revision") != found[0].inference_revision:
        _refuse(f"{experiment_id}: the primary grade is of revision {primary.get('source_inference_revision')}, "
                f"the second judge's of {found[0].inference_revision}")
    return found[0]


def judged_63(primary_row: Row, log_row: LogRow) -> tuple[bool, str | None]:
    """Whether the second judge judged a task (section 6: the grade row has no error), and a flag.

    The log carries no error flag, so: no_deliverables and selection_error
    depend only on the outputs and the selector (core/grader.py), and the
    primary grade row of the same task decides them; a runtime failure after
    the line is an error; a printed max of 0 means every item was excluded.
    A printed max below the rubric's whole positive maximum (the primary
    row's total_max + score_excluded_max) is judged but "partial".
    """
    if primary_row.grade_error in OUTPUT_SIDE_GRADE_ERRORS:
        return False, primary_row.grade_error
    if log_row.runtime_error is not None:
        return False, f"runtime_failure:{log_row.runtime_error}"
    if log_row.max == 0:
        return False, "all_items_score_excluded"
    if primary_row.full_max is not None and log_row.max < primary_row.full_max:
        return True, "partial"
    return True, None


def _sign(value: Fraction) -> int:
    return (value > 0) - (value < 0)


def second_judge(primary48: dict[str, Row], primary49: dict[str, Row], log48: list[LogRow], log49: list[LogRow],
                 order: list[str], exclude48: Iterable[str] = (), exclude49: Iterable[str] = ()) -> dict[str, Any]:
    """Amendments 4 and 5: the second judge beside the primary, on the overlap set. It decides nothing.

    The overlap set is the tasks with a finished line in both logs. Inside
    it a task enters a comparison only where every grade in that comparison
    judged it (section 6; amendment 5 section 4):

    * (a) each task's score under both judges for exp048 and exp049;
    * (b) the Astra-minus-Sol mean delta under each judge, each with section
      7's bootstrap (a fresh Random(20261217)), over the tasks all four
      grades judged, so both judges' means read the same tasks;
    * (c) the judge gap (gpt-6.3-astra minus gpt-5.6-sol) on each model's
      outputs, over the tasks both judges judged on those outputs (so
      be830ca0 can enter it on exp049's outputs).

    The dependence rule: if (b)'s two means differ in sign, or by 5 pp or
    more, the P2 result depends on the judge. Primary scores keep their 2 dp;
    log scores are 1 dp.
    """
    by48 = {row.task_id: row for row in log48}
    by49 = {row.task_id: row for row in log49}
    overlap = [task_id for task_id in order if task_id in by48 and task_id in by49]
    skip48, skip49 = set(exclude48), set(exclude49)
    table_a, in_b, gap48, gap49, out = [], [], [], [], []
    for task_id in overlap:
        sol48, sol49 = primary48[task_id], primary49[task_id]
        j48, flag48 = judged_63(sol48, by48[task_id])
        j49, flag49 = judged_63(sol49, by49[task_id])
        table_a.append({"task_id": task_id, "k": by48[task_id].k,
                        "exp048_sol": _fmt_h(sol48.pct_h) if sol48.judged else (sol48.cls or sol48.grade_error),
                        "exp048_a63": _fmt_h(by48[task_id].pct_h) if j48 else flag48,
                        "exp049_sol": _fmt_h(sol49.pct_h) if sol49.judged else (sol49.cls or sol49.grade_error),
                        "exp049_a63": _fmt_h(by49[task_id].pct_h) if j49 else flag49,
                        "flags": [f"{grade} {flag}" for grade, flag in (("exp048_a63", flag48), ("exp049_a63", flag49))
                                  if flag == "partial"]})
        astra_ok = sol48.judged and j48 and task_id not in skip48
        sol_ok = sol49.judged and j49 and task_id not in skip49
        if astra_ok and sol_ok:
            in_b.append((task_id, sol48.pct_h - sol49.pct_h, by48[task_id].pct_h - by49[task_id].pct_h))
        else:
            reasons = []
            for label, primary, judged, flag, skip in (("exp048", sol48, j48, flag48, skip48),
                                                       ("exp049", sol49, j49, flag49, skip49)):
                if not primary.judged:
                    reasons.append(f"{label} gpt-5.6-sol: {primary.cls or primary.grade_error}")
                if not judged:
                    reasons.append(f"{label} gpt-6.3-astra: {flag}")
                if task_id in skip:
                    reasons.append(f"{label}: a non-dated model/rerouted pair (section 11)")
            out.append({"task_id": task_id, "why": reasons})
        if astra_ok:
            gap48.append((task_id, by48[task_id].pct_h - sol48.pct_h))
        if sol_ok:
            gap49.append((task_id, by49[task_id].pct_h - sol49.pct_h))
    sol_stat = statistic([(task, delta) for task, delta, _d63 in in_b])
    a63_stat = statistic([(task, d63) for task, _delta, d63 in in_b])
    depends = None
    reasons: list[str] = []
    if in_b:
        d_sol, d_63 = sol_stat["_mean"], a63_stat["_mean"]
        if _sign(d_sol) != _sign(d_63):
            reasons.append("the two judges' mean deltas differ in sign")
        if abs(d_63 - d_sol) >= DEPENDENCE_GAP:
            reasons.append(f"the two judges' mean deltas differ by {two_dp(abs(d_63 - d_sol))} pp (5 pp or more)")
        depends = bool(reasons)

    def gap(rows: list[tuple[str, int]]) -> dict[str, Any]:
        return {"n": len(rows), "rows": [{"task_id": task, "gap": _fmt_h(value)} for task, value in rows],
                "mean": two_dp(Fraction(sum(v for _t, v in rows), len(rows) * 100)) if rows else None}

    coverage = (f"The overlap set holds {len(overlap)} of {len(order)} tasks: the first {len(overlap)} in upload "
                f"order, not a random sample. Delta tasks (all four grades judged): {len(in_b)}.")
    return {
        "decides": "nothing: sections 7 and 8 read only the gpt-5.6-sol grades (amendments 4 and 5)",
        "overlap": overlap, "coverage": coverage, "table_a": table_a, "outside_the_deltas": out,
        "table_b": {"gpt-5.6-sol": {key: value for key, value in sol_stat.items() if not key.startswith("_")},
                    "gpt-6.3-astra": {key: value for key, value in a63_stat.items() if not key.startswith("_")},
                    "precision": "gpt-5.6-sol from the grade files (2 dp); gpt-6.3-astra from the logs (1 dp)"},
        "table_c": {"exp048_astra_head20": gap(gap48), "exp049_sol_ctl20": gap(gap49)},
        "depends_on_the_judge": depends, "dependence_reasons": reasons,
    }


# -- 14-17. clusters, the token band, money, the OC table -------------------------------------


def azure_clusters(events: list[tuple[datetime, str, str]]) -> list[dict[str, Any]]:
    """Section 11: 3 or more Azure-side failures within 10 minutes (the bound is inclusive: span <= 600 s).

    Every window of at least three events whose first and last are at most
    600 seconds apart; overlapping windows are merged and reported once.
    """
    times = sorted(events)
    windows: list[tuple[int, int]] = []
    end = 0
    for start in range(len(times)):
        end = max(end, start)
        while end + 1 < len(times) and (times[end + 1][0] - times[start][0]).total_seconds() <= AZURE_CLUSTER_SECONDS:
            end += 1
        if end - start + 1 >= AZURE_CLUSTER_COUNT:
            if windows and start <= windows[-1][1]:
                windows[-1] = (windows[-1][0], max(windows[-1][1], end))
            else:
                windows.append((start, end))
    return [{"from_utc": times[first][0].isoformat(), "to_utc": times[last][0].isoformat(),
             "events": [{"at_utc": moment.isoformat(), "task_id": task, "error_category": category}
                        for moment, task, category in times[first:last + 1]]}
            for first, last in windows]


def h2_band(tokens: dict[str, dict[str, int]]) -> dict[str, Any] | None:
    """Section 11 (and H2): the per-task mean of each tested meter against Sol's 1.5x band, inclusive.

    Uncached input, cached input and output are tested; reasoning and cache
    write are reported, not tested. ``None`` with no task.
    """
    if not tokens:
        return None
    count = len(tokens)
    meters = {}
    for meter in METERS:
        mean = Fraction(sum(task[meter] for task in tokens.values()), count)
        entry = {"mean": _places(mean, "0.1")}
        if meter in TOKEN_BANDS:
            low, high = TOKEN_BANDS[meter]
            entry.update(band=[str(Decimal(low.numerator) / low.denominator), str(Decimal(high.numerator) / high.denominator)],
                         inside=low <= mean <= high)
        else:
            entry["tested"] = False
        meters[meter] = entry
    return {"tasks": count, "meters": meters,
            "outside_any": any(not meters[meter]["inside"] for meter in TOKEN_BANDS)}


def money(entries: list[tuple[str, str, Path]]) -> dict[str, Any]:
    """Money by basis (section 10; amendments 3 to 5): each grade's journals against its own ceiling.

    Each entry is (experiment, config, journals directory). The approval for
    that pair (sol_batch_grading.APPROVALS) gives the ceiling and the basis
    its journals must have booked on; sol_stage_readout.journal_usd refuses a
    journal opened by another pair or booked on another basis. Figures on
    different bases are never added: ``by_basis`` adds only within a basis.
    """
    result = []
    totals: dict[str, Decimal] = defaultdict(Decimal)
    for experiment_id, config_name, directory in entries:
        approval = _approval_for_config(config_name)
        if approval.experiment_id != experiment_id:
            _refuse(f"{config_name} grades {approval.experiment_id}, not {experiment_id}")
        by_task, unattributed, names = SSR.journal_usd(Path(directory), (experiment_id, config_name),
                                                        approval.booking_basis)
        spent = sum(by_task.values(), Decimal(0)) + unattributed
        grading = _grading()
        with_solve = approval.solve_seed == grading.SOLVE_SEED_SOL_BATCH
        result.append({
            "experiment_id": experiment_id, "config_name": config_name, "booking_basis": approval.booking_basis,
            "ceiling_usd": None if approval.ceiling_usd is None else str(approval.ceiling_usd),
            "ceiling_covers": "solve and grading (the solve is in the stage readout, on its own basis)"
            if with_solve else "grading only",
            "journals": names, "spent_usd": str(spent), "unattributed_usd": str(unattributed),
            # A solve-and-grade ceiling also holds the solve, booked apart: the journal alone cannot say what is left.
            "left_under_ceiling_usd": None if approval.ceiling_usd is None or with_solve
            else str(approval.ceiling_usd - spent),
            "by_task_usd": {task: str(amount) for task, amount in sorted(by_task.items())},
        })
        totals[approval.booking_basis] += spent
    return {"grades": result, "by_basis": {basis: str(amount) for basis, amount in sorted(totals.items())},
            "rule": "never summed across bases (section 10)"}


def projection_check(items: list[tuple[str, str, Decimal]], add_bases: bool) -> dict[str, Any]:
    """Section 12's whole-plan check: spent to date plus the projected remainder, against USD 3,000.

    Reads only the figures given, each with its basis. None given:
    undetermined. Figures on more than one basis are added only when the
    owner has decided they may be (``add_bases``); otherwise undetermined.
    """
    by_basis: dict[str, Decimal] = defaultdict(Decimal)
    for _label, basis, amount in items:
        by_basis[basis] += amount
    result: dict[str, Any] = {
        "items": [{"label": label, "basis": basis, "usd": str(amount)} for label, basis, amount in items],
        "by_basis": {basis: str(amount) for basis, amount in sorted(by_basis.items())},
        "ceiling_usd": str(WHOLE_PLAN_CEILING_USD), "bases_added_by_owner_decision": False,
        "total_usd": None, "within": None, "status": "undetermined",
    }
    if not items:
        result["reason"] = ("no figure given: the owner has not decided what counts as real cost for the "
                            "USD 3,000 ceiling")
        return result
    if len(by_basis) > 1 and not add_bases:
        result["reason"] = (f"figures on {len(by_basis)} bases; the owner has not decided they may be added for "
                            "this figure")
        return result
    total = sum(by_basis.values(), Decimal(0))
    result.update(total_usd=str(total), within=total <= WHOLE_PLAN_CEILING_USD,
                  bases_added_by_owner_decision=len(by_basis) > 1,
                  status="within" if total <= WHOLE_PLAN_CEILING_USD else "above")
    return result


def paired_variance(deltas_h: list[int]) -> Fraction | None:
    """Section 8 (P2b): the paired variance re-estimated from P2's pairs, in points squared, exactly.

    The sample variance (ddof = 1). Its square root is the paired SD that
    section 9's table is re-run at; "above 14.5" is decided on the variance
    (above 14.5 squared), so no float rounding decides it.
    """
    n = len(deltas_h)
    if n < 2:
        return None
    total = sum(deltas_h)
    return Fraction(n * sum(delta * delta for delta in deltas_h) - total * total, n * (n - 1) * 10_000)


def sd_above_14_5(variance: Fraction) -> bool:
    """Section 8 (P2b): "if the SD is above 14.5, the owner sees the new false-GO rate before saying yes"."""
    return variance > SD_ASK_ABOVE * SD_ASK_ABOVE


def oc_table(sd: float, runs: int = OC_RUNS, seed: int = SEED, t19: float = OC_T19,
             t44: float = OC_T44) -> dict[str, list[float]]:
    """Section 9's operating characteristics at paired SD ``sd``: P(GO), then P(P2b runs), per true delta.

    40,000 runs per cell, normal paired deltas, t-based bounds as a stand-in
    for the bootstrap (one-sided 95%: t at 19 and 44 df). Look 1 at n = 20:
    NO-GO if the mean is below +1.5; GO if it is at least +5 and the bound
    is above 0; else P2b. Look 2 at n = 45 cumulative: GO if the mean is at
    least +3 and the bound is above 0. Run only if P2 is gray (section 8).
    """
    import numpy

    rng = numpy.random.default_rng(seed)
    table = {}
    for delta in OC_DELTAS:
        draws = rng.normal(delta, sd, size=(runs, 45))
        first = draws[:, :20]
        mean20 = first.mean(axis=1)
        lb20 = mean20 - t19 * first.std(axis=1, ddof=1) / math.sqrt(20)
        mean45 = draws.mean(axis=1)
        lb45 = mean45 - t44 * draws.std(axis=1, ddof=1) / math.sqrt(45)
        futile = mean20 < 1.5
        go_first = ~futile & (mean20 >= 5) & (lb20 > 0)
        gray = ~futile & ~go_first
        go_second = gray & (mean45 >= 3) & (lb45 > 0)
        table[f"{delta:g}"] = [round(float((go_first | go_second).mean()), 4), round(float(gray.mean()), 4)]
    return table


# -- the readout ------------------------------------------------------------------------------


def _sha256(path: Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


class Inputs:
    """Every input read, with its sha256 (section 13; the Sol 220 readout's provenance format)."""

    def __init__(self) -> None:
        self.files: list[dict[str, str]] = []

    def record(self, role: str, path: Path) -> bytes:
        data = Path(path).read_bytes()
        self.files.append({"role": role, "path": str(path), "sha256": hashlib.sha256(data).hexdigest()})
        return data

    def json(self, role: str, path: Path) -> Any:
        return json.loads(self.record(role, path).decode("utf-8"))


def _tree_sha(repo_root: Path) -> str | None:
    try:
        done = subprocess.run(["git", "-C", str(repo_root), "rev-parse", "HEAD"], capture_output=True, text=True,
                              timeout=10, check=False)
    except (OSError, subprocess.SubprocessError):
        return None
    head = done.stdout.strip()
    return head if done.returncode == 0 and re.fullmatch(r"[0-9a-f]{40}", head) else None


def _identity(experiment_id: str, grade: dict, batch_root: Path, config_name: str | None = None) -> dict:
    return SSR.grader_identity(experiment_id, grade, batch_root, config_name=config_name)


def _one_grader(identities: dict[str, dict]) -> dict[str, Any]:
    _graders, problems = SSR._graders([{"stage": label, "grader": identity} for label, identity in identities.items()])
    return {"grades": list(identities), "one_grader": not problems, "problems": problems,
            "template_blocks_sha256": sorted({str(identity["template_blocks_sha256"]) for identity in identities.values()})}


def _class_counts(rows: dict[str, Row]) -> dict[str, int]:
    counts = Counter(row.cls for row in rows.values())
    outcome = {name: counts.get(name, 0) for name in SSR.OUTCOME_CLASSES}
    # Section 6: model-side = content_filter + timeout + model_other + every unclassified row left unresolved.
    outcome["model_side"] = sum(outcome[name] for name in SSR.MODEL_SIDE_CLASSES) + outcome["unclassified"]
    return outcome


def _denominators(rows: dict[str, Row]) -> dict[str, Any]:
    """Both denominators (section 6): fixed 20 with every unjudged task at 0, and judged-only."""
    judged = [row.pct_h for row in rows.values() if row.judged]
    fixed = Fraction(sum(judged), len(rows) * 100)
    only = Fraction(sum(judged), len(judged) * 100) if judged else None
    return {"tasks": len(rows), "judged": len(judged), "fixed_denominator": two_dp(fixed),
            "judged_only": two_dp(only), "_fixed": fixed}


def _attempted(readout: dict) -> list[dict]:
    return [task for task in readout["tasks"] if task.get("cause") not in SSR.CAUSES.NOT_ATTEMPTED]


def _stage_figures(readout: dict | None, attempts: list[dict]) -> dict[str, Any]:
    """Booked solve per task (mean, max) and minutes per task, from the stage readout and the controls records."""
    booked_controls = _booked_by_task(attempts)
    figures: dict[str, Any] = {"booked_solve_source": "controls records (booked_usd)", "minutes_per_task": None}
    values = list(booked_controls.values())
    if readout is not None:
        attempted = _attempted(readout)
        values = [Decimal(repr(float(task.get("solve_usd") or 0))) for task in attempted]
        figures["booked_solve_source"] = "self_report conservative_cost_usd (stage readout)"
        differences = {task["task_id"]: str(Decimal(repr(float(task.get("solve_usd") or 0)))
                                            - booked_controls.get(task["task_id"], Decimal(0)))
                       for task in attempted
                       if abs(Decimal(repr(float(task.get("solve_usd") or 0)))
                              - booked_controls.get(task["task_id"], Decimal(0))) > Decimal("0.01")}
        figures["self_report_vs_controls_over_0_01"] = differences
        seconds = [Fraction(repr(float(task.get("solve_seconds") or 0))) for task in attempted]
        if seconds:
            minutes = sum(seconds, Fraction(0)) / len(seconds) / 60
            figures["minutes_per_task"] = {"mean": _places(minutes, "0.01"),
                                           "above_15_6": minutes > MINUTES_STOP_ABOVE}
    figures["booked_solve_per_task"] = None if not values else {
        "tasks": len(values), "mean": str(sum(values, Decimal(0)) / len(values)), "max": str(max(values)),
        "max_above_10_60": max(values) > BOOKED_SOLVE_STOP_ABOVE_USD,
        "mean_above_10_60": sum(values, Decimal(0)) / len(values) > BOOKED_SOLVE_STOP_ABOVE_USD}
    return figures


def stop_rules(experiment_id: str, rows: dict[str, Row] | None, attempts: list[dict], readout: dict | None,
               resolved: set[str], excluded: set[str], unverifiable: set[str], is_astra: bool) -> dict[str, Any]:
    """Section 11 as P2 reads it for one model: each rule, what was observed and the result.

    Astra (every Astra stage): booked solve per task above USD 10.60 (A3's
    precedent reads the max); tokens per task outside the band, with and
    without sub-agent tasks and Azure-side tasks, reroute tasks always out;
    minutes per task above 15.6; sub-agent threads; 3 or more Azure-side
    failures within 10 minutes; timeouts above 10% of attempts. Either
    model: content filter 3 or more of 20; non-dated reroutes; USD or Sol gate
    refusals (harness_gate rows, section 6: a booking- or gate-rule stop,
    reported as one; not evaluated without the class rows). exp049's
    tokens, timeouts and Azure clusters are reported, not tested.
    """
    tokens = {task: meters for task, meters in tokens_by_task(attempts).items() if task not in excluded}
    sub_agents = _sub_agent_tasks(attempts)
    harness_gate: list[str] | None = None
    if rows is not None:
        azure_tasks = {task for task, row in rows.items() if row.cls in AZURE_SIDE_CLASSES}
        content_filtered = sum(1 for row in rows.values() if row.cls == "content_filter")
        harness_gate = sorted(task for task, row in rows.items() if row.cls == "harness_gate")
    else:
        last: dict[str, Any] = {}
        for row in attempts:
            last[str(row.get("task_id"))] = row.get("error_category")
        azure_tasks = {task for task, category in last.items()
                       if category in SSR.INFRASTRUCTURE | SSR.ATTEMPT_BUDGET_CATEGORIES
                       or (category in SSR.UNCLASSIFIED and task in resolved)}
        content_filtered = sum(1 for category in last.values() if category == "content_filtered")
    timeouts = sum(1 for row in attempts if row.get("error_category") in SSR.TIMEOUT_CATEGORIES)
    events, untimed = azure_events(attempts, azure_tasks)
    clusters = azure_clusters(events)
    figures = _stage_figures(readout, attempts)
    h2 = {"all": h2_band(tokens),
          "without_sub_agent_tasks": h2_band({t: m for t, m in tokens.items() if t not in sub_agents})
          if sub_agents else None,
          "without_azure_side_tasks": h2_band({t: m for t, m in tokens.items() if t not in azure_tasks})}
    table = []

    def add(rule: str, observed: Any, triggered: bool | None, action: str, scope: str,
            section: str | None = None) -> None:
        table.append({"rule": rule, "observed": observed, "triggered": triggered, "action": action, "scope": scope,
                      **({"section": section} if section else {})})

    booked = figures["booked_solve_per_task"]
    if is_astra:
        add("Booked solve per task above USD 10.60", booked and {k: booked[k] for k in ("mean", "max", "tasks")},
            None if booked is None else booked["max_above_10_60"], "stop and re-size", "next stage")
        add("Tokens per task outside the 1.5x band (uncached, cached, output)", h2["all"],
            None if h2["all"] is None else h2["all"]["outside_any"], "re-estimate and re-ask", "next stage; H2")
        minutes = figures["minutes_per_task"]
        add("Minutes per task above 15.6", None if minutes is None else minutes["mean"],
            None if minutes is None else minutes["above_15_6"], "re-estimate and re-ask", "next stage")
        add("Sub-agent threads (tokens are a lower bound)", sub_agents, bool(sub_agents),
            "report with and without; hold before they count as inside the band", "H2 and the token rule")
        add("Azure-side failures: 3 or more within 10 minutes", clusters, bool(clusters), "pause and ask",
            "readout")
        add("Timeouts above 10% of attempts", {"timeouts": timeouts, "attempts": len(attempts)},
            Fraction(timeouts, len(attempts)) > TIMEOUT_SHARE_ABOVE if attempts else None, "hold and ask",
            "readout")
    add("Content filter: 3 or more of 20 (P2, either model)", content_filtered,
        content_filtered >= CONTENT_FILTER_STOP_AT, "pause and ask", "readout")
    # Section 6: a harness_gate row (the USD or Sol gate refused the attempt) is
    # "Read by: a booking- or gate-rule stop, reported as one". Not evaluated
    # without the class rows (check mode with no stage readout).
    add("USD or Sol gate refusals (harness_gate): a booking- or gate-rule stop (section 6)", harness_gate,
        None if harness_gate is None else bool(harness_gate), "a booking- or gate-rule stop, reported as one",
        "readout", "section 6")
    add("A model/rerouted pair not to the requested model's dated form", sorted(excluded), bool(excluded),
        "excluded from every delta, H2 and the token rule; hold and ask", "readout")
    if unverifiable:
        add("model/rerouted notifications that cannot all be checked (unreadable, or past the pair limit)",
            sorted(unverifiable), True, "reported apart; hold and ask", "readout")
    reported = None if is_astra else {"tokens": h2["all"], "timeouts": {"timeouts": timeouts,
                                                                          "attempts": len(attempts)},
                                      "azure_side_clusters": clusters, "note": "reported, not tested"}
    return {"experiment_id": experiment_id, "table": table, "h2": h2, "figures": figures,
            "sub_agent_tasks": sub_agents, "reported_not_tested": reported,
            "azure_side_tasks_without_an_attempt": untimed}


def _holds(stops: list[dict], rows_by_model: dict[str, dict[str, Row] | None], extra: list[str]) -> list[str]:
    holds = list(extra)
    for model_stops in stops:
        for rule in model_stops["table"]:
            if rule["scope"] == "readout" and rule["triggered"]:
                holds.append(f"{model_stops['experiment_id']}: {rule['rule']}: {rule['action']} "
                             f"({rule.get('section', 'section 11')})")
    for experiment_id, rows in rows_by_model.items():
        unresolved = sorted(task for task, row in (rows or {}).items() if row.cls == "unclassified")
        if unresolved:
            holds.append(f"{experiment_id}: unclassified rows left unresolved ({', '.join(t[:8] for t in unresolved)})"
                         ": counted as model-side; the stage holds and asks (section 6)")
    return holds


def _timestamps(grades: dict[str, dict], controls: dict[str, list[dict]]) -> dict[str, Any]:
    """When each grade was made and each leg solved (section 5: "same week", "same window")."""
    result: dict[str, Any] = {"graded_at": {label: grade.get("graded_at") for label, grade in grades.items()},
                              "solve": {}}
    for experiment_id, records in controls.items():
        legs = []
        for record in records:
            stamps = sorted(_utc(row.get("at_utc")) for row in record.get("attempts") or [] if row.get("at_utc"))
            legs.append({"first_attempt_utc": stamps[0].isoformat() if stamps else None,
                         "last_attempt_utc": stamps[-1].isoformat() if stamps else None,
                         "closed_at_utc": (record.get("summary") or {}).get("closed_at_utc")})
        result["solve"][experiment_id] = legs
    return result


def _clean(value: Any) -> Any:
    """Drop the private exact values (keys starting with ``_``) before writing JSON."""
    if isinstance(value, dict):
        return {key: _clean(item) for key, item in value.items() if not str(key).startswith("_")}
    if isinstance(value, list):
        return [_clean(item) for item in value]
    if isinstance(value, (Fraction, Decimal)):
        return str(value)
    if isinstance(value, set):
        return sorted(value)
    return value


def _per_task(order: list[str], astra: dict[str, Row], sol: dict[str, Row] | None,
              regrade: dict[str, tuple[str, Row]], nov: dict[str, tuple[str, Row]], scores: bool) -> list[dict]:
    """Section 5's per-task table, in panel order. A task not judged shows its class, not 0."""
    table = []
    for task_id in order:
        a = astra[task_id]
        config, r = regrade[task_id]
        part, n = nov[task_id]
        row: dict[str, Any] = {"task_id": task_id, "class_astra": a.cls or ("judged" if a.judged else a.grade_error),
                               "regrade_config": config, "november_part": part,
                               "regrade_judged": r.judged, "november_judged": n.judged}
        if sol is not None:
            row["class_sol"] = sol[task_id].cls
        if scores:
            s = sol[task_id]
            row.update(astra=_fmt_h(a.pct_h) if a.judged else a.cls, sol_ctl=_fmt_h(s.pct_h) if s.judged else s.cls,
                       astra_minus_ctl=_fmt_h(a.pct_h - s.pct_h) if a.judged and s.judged else None,
                       november=_fmt_h(n.pct_h) if n.judged else n.grade_error,
                       regrade=_fmt_h(r.pct_h) if r.judged else r.grade_error,
                       drift=_fmt_h(r.pct_h - n.pct_h) if r.judged and n.judged else None,
                       noise=_fmt_h(s.pct_h - r.pct_h) if s.judged and r.judged else None)
        table.append(row)
    return table


CAVEATS = [
    "Codex+Astra against Codex+Sol, not the bare model (section 3).",
    "exp049 differs from exp036-exp041 in what Codex sends only by the single-slug catalog (section 3).",
    "The panel is harder than average; the panel delta is not projected onto the 220 (section 5).",
    "Drift combines judge drift, grader-code change since November and judge noise (section 5).",
    "Web access: Astra's P1 deliverables could not reach public sources; measured here as part of the model "
    "axis (amendment 3 section 2).",
    "The second judge was added after P1's scores and exp048's solve outcome were seen; gpt-6.3-astra is a "
    "later version of the model family under test; it decides nothing (amendments 4 and 5).",
    "Section 14's disclosures: the 85 cut-off, Sol's panel mean 80.27 and gpt-5.4's 72.49 seen before "
    "registration, the pool's judged-Sol requirement, the published exp035 grade, the fixed seed string.",
]


def _print_table(title: str, rows: list[dict], columns: list[str]) -> None:
    print(f"\n== {title}")
    if not rows:
        print("(none)")
        return
    widths = {column: max(len(column), *(len(str(row.get(column, ""))) for row in rows)) for column in columns}
    print(" | ".join(column.ljust(widths[column]) for column in columns))
    for row in rows:
        print(" | ".join(str(row.get(column, "")).ljust(widths[column]) for column in columns))


def _report(document: dict) -> None:
    print(f"P2 readout ({document['mode']} mode); tree {document['provenance']['tree_sha']}")
    gates = document["gates"]
    print(f"panel: {len(document['panel'])} tasks, ordered task ids sha256 {PANEL_SHA256[:8]}...")
    print(f"one grader (exp048, exp049): {gates['one_grader_primary']['one_grader']} "
          f"{gates['one_grader_primary']['problems']}")
    print(f"one grader (all primary-judge grades): {gates['one_grader_all']['one_grader']} "
          f"{gates['one_grader_all']['problems']}")
    print(f"second-judge configs' template blocks: {gates['second_judge_template_blocks_sha256']}")
    print(f"controls conditions (section 3): {gates['controls_conditions'] or 'as registered'}")
    columns = ["task_id", "class_astra", "regrade_config", "regrade_judged", "november_part", "november_judged"]
    if document["mode"] == "full":
        columns = ["task_id", "astra", "sol_ctl", "astra_minus_ctl", "november", "november_part", "regrade",
                   "drift", "noise", "class_astra", "class_sol"]
    _print_table("per task, panel order", document["per_task"], columns)
    for stops in document["stop_rules"]:
        _print_table(f"section 11, {stops['experiment_id']}",
                     [{**rule, "observed": json.dumps(_clean(rule["observed"]), sort_keys=True)[:90]}
                      for rule in stops["table"]], ["rule", "observed", "triggered", "action"])
    _print_table("money by basis (never summed across bases)", document["money"]["grades"],
                 ["experiment_id", "config_name", "booking_basis", "spent_usd", "ceiling_usd", "ceiling_covers"])
    print(f"\nwhole-plan USD 3,000 check: {document['ceiling_check']['status']}"
          f" ({document['ceiling_check'].get('reason') or document['ceiling_check']['total_usd']})")
    for label, log in document["second_judge"]["logs"].items():
        identity = log["identity"]
        _print_table(f"second-judge log {label} (run {log['run_id']}, {log['config_name']}; identity "
                     f"{'checked against the approval' if identity['checked'] else identity['note']})", log["rows"],
                     ["k", "task_id", "judged"] + (["pct"] if document["mode"] == "full" else []))
    if document["mode"] == "check":
        plumbing = document["plumbing"]
        print(f"\nplumbing self-test, exp048 against itself (not a decision; expected mean 0.00, LB 0.00, NO-GO): "
              f"n {plumbing['n']}, mean {plumbing['mean']}, LB {plumbing['lb']}, verdict {plumbing['verdict']}, "
              f"as expected: {plumbing['as_expected']}")
        print("Astra-vs-Sol comparison: not computed (exp049's inputs were not passed)")
        return
    primary = document["primary"]
    print(f"\n== primary (section 7): n {primary['n']}, mean {primary['mean']}, LB {primary['lb']}")
    decision = document["decision"]
    print(f"== D-5 (section 8, P2): verdict {decision['verdict']}; outcome {decision['outcome']}")
    for name, value in decision["conditions"].items():
        print(f"   {name}: {value}")
    for hold in decision["holds"]:
        print(f"   HOLD: {hold}")
    secondary = document["secondary"]
    print(f"== secondary (Astra minus exp042, descriptive): n {secondary['n']}, mean {secondary['mean']}, "
          f"LB {secondary['lb']}; drift beside it: {document['drift_noise']['drift']['mean']}")
    noise = document["drift_noise"]["noise"]
    print(f"== drift n {document['drift_noise']['drift']['n']} mean {document['drift_noise']['drift']['mean']}; "
          f"noise n {noise['n']} mean {noise['mean']}")
    for model, figures in document["denominators"].items():
        print(f"== {model}: fixed-20 {figures['fixed_denominator']}, judged-only {figures['judged_only']} "
              f"({figures['judged']} judged); classes {figures['classes']}")
    print(f"== fixed-20 difference (descriptive, no LB): {document['fixed_denominator_difference']}")
    judge = document["second_judge"].get("comparison")
    if judge:
        print(f"\n== second judge: {judge['coverage']} It decides {judge['decides']}")
        _print_table("(a) per task", judge["table_a"], ["k", "task_id", "exp048_sol", "exp048_a63", "exp049_sol",
                                                        "exp049_a63", "flags"])
        for name, stat in judge["table_b"].items():
            if isinstance(stat, dict):
                print(f"(b) {name}: n {stat['n']}, mean {stat['mean']}, LB {stat['lb']}")
        for name, gap in judge["table_c"].items():
            print(f"(c) judge gap on {name}'s outputs: n {gap['n']}, mean {gap['mean']}")
        if judge["depends_on_the_judge"]:
            print("The P2 result depends on the judge: " + "; ".join(judge["dependence_reasons"]))
    if document.get("gray"):
        print(f"\n== gray: paired SD {document['gray']['paired_sd']}; OC re-run {document['gray']['oc']}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo-root", default=".")
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--prereg", required=True, help="docs/astra-preregistration.md")
    parser.add_argument("--astra-grade", required=True)
    parser.add_argument("--astra-stage-readout", default=None)
    parser.add_argument("--astra-controls", action="append", default=[], required=True)
    parser.add_argument("--sol-grade", default=None)
    parser.add_argument("--sol-stage-readout", default=None)
    parser.add_argument("--sol-controls", action="append", default=[])
    parser.add_argument("--regrade", nargs=2, action="append", default=[], metavar=("CONFIG", "GRADE_JSON"))
    parser.add_argument("--november-with-retry", required=True)
    parser.add_argument("--november-grade", action="append", default=[])
    parser.add_argument("--second-judge-log", nargs=3, action="append", default=[],
                        metavar=("EXPERIMENT_ID", "RUN_ID", "LOG"))
    parser.add_argument("--journals", nargs=3, action="append", default=[], metavar=("EXPERIMENT_ID", "CONFIG", "DIR"))
    parser.add_argument("--resolve-unclassified", nargs=3, action="append", default=[],
                        metavar=("EXPERIMENT_ID", "TASK_ID", "LOG_LINE"))
    parser.add_argument("--plan-cost", nargs=3, action="append", default=[], metavar=("LABEL", "BASIS", "USD"))
    parser.add_argument("--add-bases-for-ceiling-check", action="store_true",
                        help="the owner's decision that the --plan-cost bases may be added for the USD 3,000 check")
    parser.add_argument("--projection-readout", nargs=2, action="append", default=[], metavar=("LABEL", "JSON"))
    args = parser.parse_args(argv)

    sol_inputs = [args.sol_grade, args.sol_stage_readout, args.sol_controls or None]
    if any(sol_inputs) and not all(sol_inputs):
        parser.error("exp049's inputs come together: --sol-grade, --sol-stage-readout and --sol-controls")
    full = all(sol_inputs)
    if full and args.astra_stage_readout is None:
        parser.error("the full readout needs --astra-stage-readout (section 6's classes)")
    for experiment_id, _run_id, _path in args.second_judge_log:
        if experiment_id not in (EXP_ASTRA, EXP_SOL):
            parser.error(f"--second-judge-log names {experiment_id}, not {EXP_ASTRA} or {EXP_SOL}")
    if len({experiment_id for experiment_id, _r, _p in args.second_judge_log}) != len(args.second_judge_log):
        parser.error("one --second-judge-log per experiment")
    if any(not re.fullmatch(r"[0-9]+", run_id) for _e, run_id, _p in args.second_judge_log):
        parser.error("--second-judge-log RUN_ID is the grading run's numeric id")
    if len({(experiment_id, config) for experiment_id, config, _d in args.journals}) != len(args.journals):
        parser.error("one --journals per (experiment, config)")
    if len({(experiment_id, task) for experiment_id, task, _l in args.resolve_unclassified}) != len(
            args.resolve_unclassified):
        parser.error("one --resolve-unclassified per (experiment, task)")
    try:
        plan_costs = [(label, basis, Decimal(usd)) for label, basis, usd in args.plan_cost]
    except InvalidOperation:
        parser.error("--plan-cost USD is a number")
    if any(not amount.is_finite() or amount < 0 for _l, _b, amount in plan_costs):
        parser.error("--plan-cost USD is a non-negative number")

    repo_root = Path(args.repo_root)
    batch_root = (repo_root / "batch-runner").resolve()
    inputs = Inputs()
    order = panel_order(inputs.record("pre-registration", Path(args.prereg)).decode("utf-8"))

    astra_grade = inputs.json("exp048 primary grade", Path(args.astra_grade))
    astra = primary_grade(astra_grade, EXP_ASTRA, order)
    resolutions = {(experiment_id, task_id): citation
                   for experiment_id, task_id, citation in args.resolve_unclassified}
    applied: list[dict] = []
    astra_readout = None
    if args.astra_stage_readout:
        astra_readout = inputs.json("exp048 stage readout", Path(args.astra_stage_readout))
        staged = stage_rows(astra_readout, EXP_ASTRA, order)
        cross_check(staged, astra, EXP_ASTRA)
        staged, applied_astra = resolve_unclassified(staged, EXP_ASTRA, resolutions)
        applied += applied_astra
        astra = {task: dataclasses.replace(row, cls=staged[task].cls, error_category=staged[task].error_category)
                 for task, row in astra.items()}
    astra_records = [inputs.json("exp048 controls record", Path(path)) for path in args.astra_controls]
    astra_attempts, conditions = load_controls(EXP_ASTRA, astra_records)

    sol = sol_readout = None
    sol_attempts: list[dict] = []
    sol_records: list[dict] = []
    sol_grade = None
    if full:
        sol_grade = inputs.json("exp049 primary grade", Path(args.sol_grade))
        sol = primary_grade(sol_grade, EXP_SOL, order)
        sol_readout = inputs.json("exp049 stage readout", Path(args.sol_stage_readout))
        staged = stage_rows(sol_readout, EXP_SOL, order)
        cross_check(staged, sol, EXP_SOL)
        staged, applied_sol = resolve_unclassified(staged, EXP_SOL, resolutions)
        applied += applied_sol
        sol = {task: dataclasses.replace(row, cls=staged[task].cls, error_category=staged[task].error_category)
               for task, row in sol.items()}
        sol_records = [inputs.json("exp049 controls record", Path(path)) for path in args.sol_controls]
        sol_attempts, sol_conditions = load_controls(EXP_SOL, sol_records)
        conditions += sol_conditions
    if {key for key in resolutions} - {(item["experiment_id"], item["task_id"]) for item in applied}:
        parser.error("--resolve-unclassified names a row that was not read")

    subsets, regrade_grades = {}, {}
    for config_name, path in args.regrade:
        if config_name in subsets:
            parser.error(f"--regrade {config_name} is passed twice")
        regrade_grades[config_name] = inputs.json(f"regrade {config_name}", Path(path))
        subsets[config_name] = subset_grade(regrade_grades[config_name], config_name)
    regraded = regrades(subsets, order)
    with_retry_bytes = inputs.record("November with_retry.json", Path(args.november_with_retry))
    if hashlib.sha256(with_retry_bytes).hexdigest() != WITH_RETRY_SHA256:
        _refuse("with_retry.json is not the committed Sol 220 readout (sha256 2b8ed497...)")
    part_grades = {}
    for path in args.november_grade:
        grade = inputs.json("November part grade", Path(path))
        if grade.get("experiment_id") in part_grades:
            parser.error(f"two --november-grade files grade {grade.get('experiment_id')}")
        part_grades[grade.get("experiment_id")] = grade
    nov = november(json.loads(with_retry_bytes.decode("utf-8")), part_grades, regraded, order)

    # Gates (sections 3 and 5): one grader, the second judge's configs, conditions, timestamps.
    identities = {EXP_ASTRA: _identity(EXP_ASTRA, astra_grade, batch_root)}
    if full:
        identities[EXP_SOL] = _identity(EXP_SOL, sol_grade, batch_root)
    primary_identities = dict(identities)
    for config_name, grade in regrade_grades.items():
        identities[config_name] = _identity(grade["experiment_id"], grade, batch_root, config_name=config_name)
    grading = _grading()
    second_configs = {approval.config_name: approval.experiment_id for approval in grading.APPROVALS
                      if approval.judge_model == SECOND_JUDGE}
    a63_blocks = {config: _identity(experiment_id, {}, batch_root, config_name=config)["template_blocks_sha256"]
                  for config, experiment_id in sorted(second_configs.items())}
    gates = {
        "one_grader_primary": _one_grader(primary_identities),
        "one_grader_all": _one_grader(identities),
        "second_judge_template_blocks_sha256": a63_blocks,
        "second_judge_configs_share_template_blocks": len(set(a63_blocks.values())) == 1,
        "controls_conditions": conditions,
        "timestamps": _timestamps({EXP_ASTRA: astra_grade, **({EXP_SOL: sol_grade} if full else {}),
                                   **regrade_grades},
                                  {EXP_ASTRA: astra_records, **({EXP_SOL: sol_records} if full else {})}),
        "unclassified_resolutions": applied,
    }

    # Section 11 (both models), reroutes and Azure-side resolutions.
    astra_excluded, astra_unverifiable = reroute_tasks(astra_attempts)
    sol_excluded, sol_unverifiable = reroute_tasks(sol_attempts)
    resolved = {experiment_id: {item["task_id"] for item in applied if item["experiment_id"] == experiment_id}
                for experiment_id in (EXP_ASTRA, EXP_SOL)}
    stops = [stop_rules(EXP_ASTRA, astra if astra_readout else None, astra_attempts, astra_readout,
                        resolved[EXP_ASTRA], astra_excluded, astra_unverifiable, True)]
    if full:
        stops.append(stop_rules(EXP_SOL, sol, sol_attempts, sol_readout, resolved[EXP_SOL], sol_excluded,
                                sol_unverifiable, False))

    # Money (section 10; amendments 3-5), never summed across bases.
    entries = []
    for experiment_id, config_name, directory in args.journals:
        for path in sorted(Path(directory).glob("run-*.combined_usd.jsonl")):
            inputs.record(f"journal {experiment_id} {config_name}", path)
        entries.append((experiment_id, config_name, Path(directory)))
    money_doc = money(entries)
    for readout, label in ((astra_readout, EXP_ASTRA), (sol_readout, EXP_SOL)):
        if readout is not None:
            money_doc.setdefault("stages", {})[label] = {"stages": readout["summary"].get("stages"),
                                                         "usd": readout["summary"].get("usd")}
    projections = {}
    for label, path in args.projection_readout:
        summary = inputs.json(f"projection readout {label}", Path(path)).get("summary") or {}
        rules = summary.get("rules") or {}
        projections[label] = {
            "projection": summary.get("projection"),
            # sol_stage_readout's R3/R4: legs and grading chunks within MAX_LEGS - 2 and MAX_CHUNKS - 2.
            "R3_legs": rules.get("R3"), "R4_chunks": rules.get("R4"),
            "cap_formula": "booked solve per task x n x 1.3 + grading reserve + attempt reserve, as section 12 "
                           "revises P2's cap (a recommendation for the owner; each part on its own basis)"}
    ceiling = projection_check(plan_costs, args.add_bases_for_ceiling_check)

    # The second judge's logs (amendment 5 section 4).
    logs: dict[str, dict] = {}
    parsed: dict[str, list[LogRow]] = {}
    primaries = {EXP_ASTRA: astra, EXP_SOL: sol}
    primary_grades = {EXP_ASTRA: astra_grade, EXP_SOL: sol_grade}
    for experiment_id, run_id, path in args.second_judge_log:
        approval = same_outputs(experiment_id, primary_grades.get(experiment_id))
        text = inputs.record(f"second-judge log {experiment_id} run {run_id}", Path(path)).decode("utf-8")
        identity = log_identity(text, experiment_id, approval, run_id)
        parsed[experiment_id] = step8_log_scores(text, order)
        if not parsed[experiment_id] and not identity["checked"]:
            _refuse(f"{experiment_id}'s second-judge log names no run and holds no finished task: not a "
                    f"\"{GRADING_STEP}\" log")
        primary = primaries.get(experiment_id)
        rows = []
        for log_row in parsed[experiment_id]:
            judged, flag = (None, None) if primary is None else judged_63(primary[log_row.task_id], log_row)
            entry = {"k": log_row.k, "task_id": log_row.task_id, "judged": judged if flag is None else
                     f"{judged} ({flag})"}
            if full:
                entry.update(pct=_fmt_h(log_row.pct_h), line=log_row.line)
            rows.append(entry)
        logs[experiment_id] = {"run_id": run_id, "config_name": approval.config_name, "identity": identity,
                               "finished_tasks": len(parsed[experiment_id]), "rows": rows}

    document: dict[str, Any] = {
        "schema": "astra-p2-readout-v1",
        "mode": "full" if full else "check",
        "panel": order,
        "gates": gates,
        "stop_rules": stops,
        "money": money_doc,
        "projections": projections,
        "ceiling_check": ceiling,
        "second_judge": {"logs": logs},
        "caveats": CAVEATS,
    }
    holds_extra = []
    if not gates["one_grader_primary"]["one_grader"]:
        holds_extra.append("exp048 and exp049 are not one grader (section 5: the same judge config in the same "
                           "window): " + "; ".join(gates["one_grader_primary"]["problems"]))
    if conditions:
        holds_extra.append("a solve run's controls header breaks section 3's held conditions: " + "; ".join(conditions))
    holds = _holds(stops, {EXP_ASTRA: astra if astra_readout else None, EXP_SOL: sol}, holds_extra)

    if not full:
        document["per_task"] = _per_task(order, astra, None, regraded, nov, scores=False)
        self_pairs = pairs(astra, astra, order, astra_excluded)
        mean, lb = bootstrap_lb([delta for _t, delta in self_pairs]) if self_pairs else (None, None)
        verdict = None if mean is None else d5(mean, lb, 0, None, [])["verdict"]
        document["plumbing"] = {
            "note": "exp048 paired with itself through pairs, bootstrap_lb and d5, so the code path runs; "
                    "expected mean 0.00, LB 0.00, NO-GO; not a decision",
            "n": len(self_pairs), "mean": two_dp(mean), "lb": two_dp(lb), "verdict": verdict,
            "as_expected": mean == 0 and lb == 0 and verdict == "NO-GO"}
        document["holds"] = holds
        document["astra_vs_sol"] = "not computed: exp049's inputs were not passed (check mode)"
    else:
        excluded = astra_excluded | sol_excluded
        primary_pairs = pairs(astra, sol, order, excluded)
        primary = statistic(primary_pairs)
        classes = {EXP_ASTRA: _class_counts(astra), EXP_SOL: _class_counts(sol)}
        projection = None if ceiling["total_usd"] is None else Decimal(ceiling["total_usd"])
        decided = d5_decision(primary, classes[EXP_ASTRA]["model_side"], projection, holds)
        secondary = statistic(pairs(astra, {t: row for t, (_p, row) in nov.items()}, order, astra_excluded))
        denominators = {EXP_ASTRA: {**_denominators(astra), "classes": classes[EXP_ASTRA]},
                        EXP_SOL: {**_denominators(sol), "classes": classes[EXP_SOL]}}
        document.update(
            per_task=_per_task(order, astra, sol, regraded, nov, scores=True),
            primary={key: value for key, value in primary.items() if not key.startswith("_")},
            excluded_from_every_delta={EXP_ASTRA: sorted(astra_excluded), EXP_SOL: sorted(sol_excluded)},
            decision=decided,
            secondary={**{k: v for k, v in secondary.items() if not k.startswith("_")},
                       "note": "descriptive; it contains drift (section 5)"},
            drift_noise=drift_noise(regraded, nov, sol, order, sol_excluded),
            denominators=denominators,
            fixed_denominator_difference=two_dp(denominators[EXP_ASTRA]["_fixed"] - denominators[EXP_SOL]["_fixed"]),
            azure_side_rows={model: [{"task_id": task, "class": row.cls, "error_category": row.error_category,
                                      "fixed_denominator": "0", "judged_only": "excluded until P4"}
                                     for task, row in rows.items() if row.cls in AZURE_SIDE_CLASSES]
                             for model, rows in ((EXP_ASTRA, astra), (EXP_SOL, sol))},
        )
        if EXP_ASTRA in parsed and EXP_SOL in parsed:
            document["second_judge"]["comparison"] = second_judge(astra, sol, parsed[EXP_ASTRA], parsed[EXP_SOL],
                                                                  order, astra_excluded, sol_excluded)
        else:
            document["second_judge"]["comparison"] = None
        if decided["verdict"] == "gray":
            variance = paired_variance([delta for _t, delta in primary_pairs])
            sd = None if variance is None else math.sqrt(variance)
            document["gray"] = {
                "paired_sd": None if sd is None else f"{sd:.2f}",
                "paired_sd_definition": "sample SD, ddof = 1, of the primary deltas",
                "oc": {**({f"sd {sd:.2f}": oc_table(sd)} if sd is not None else {}),
                       **{f"sd {value:g}": oc_table(value) for value in (6.5, 10.0, 14.5)}},
                "sd_above_14_5": None if variance is None else sd_above_14_5(variance),
                "measured_rates": {model: _clean(stops[index]["figures"]["booked_solve_per_task"])
                                   for index, model in enumerate((EXP_ASTRA, EXP_SOL))},
            }

    script = Path(__file__).resolve()
    document["provenance"] = {
        "tree_sha": _tree_sha(repo_root),
        "argv": list(sys.argv[1:] if argv is None else argv),
        "script_sha256": _sha256(script),
        "sol_stage_readout_sha256": _sha256(REPO_ROOT / "scripts" / "sol_stage_readout.py"),
        # The registry modules the gates and money read (approvals, catalog digests, the cause table):
        # tree_sha cannot see an uncommitted edit, and is None outside a git checkout.
        "modules_sha256": {rel: _sha256(REPO_ROOT / rel) for rel in REGISTRY_MODULES},
        "inputs": inputs.files,
        "python": sys.version.split()[0],
        "statistic": {"seed": SEED, "resamples": RESAMPLES, "lb_index": LB_INDEX,
                      "rng": "a fresh random.Random(20261217) per statistic"},
    }
    document = _clean(document)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "p2_readout.json").write_text(json.dumps(document, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    _report(document)
    return 0


if __name__ == "__main__":
    sys.exit(main())
