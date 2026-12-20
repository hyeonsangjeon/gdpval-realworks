#!/usr/bin/env python3
"""Model-free readout of P2b: gpt-6-astra against its same-week Sol controls on the panel and the extension.

Reads what docs/astra-preregistration.md (sections 4, 6 to 8, 11 and 12) and
its amendments 1 to 6 fix for P2b, from records already on disk, and writes
``p2b_readout.json`` plus printed tables. It calls no model and no network,
changes no grade, and decides nothing the pre-registration does not:

* P2's pairs, recomputed from exp048's and exp049's gpt-5.6-sol grades,
  stage readouts and controls records exactly as scripts/astra_p2_readout.py
  computes them (its functions, loaded unchanged). It refuses unless they are
  amendment 6's (n 19, mean 863/475, LB 283/1900) and, given
  ``--p2-readout``, the committed p2_readout.json's: the same statistic, the
  same per-task deltas, the same exclusions and the same input files.
* The extension's pairs: exp050_astra_ext25 against exp051_sol_ctl25 under
  gpt-5.6-sol at max, in section 4's frozen order (both digests checked).
* Section 7's statistic over the cumulative 45 (the panel, then the
  extension) on the tasks judged for both, and section 8's P2b rule: GO if
  the mean delta is at least +3 pp and LB > 0, otherwise NO-GO; no gray and
  no further extension. Decisions are exact (integer hundredths of a point,
  Fractions); reports print two decimals. The extension alone and the
  extension mean the cumulative needs (amendment 6 section 3) are printed
  as information only.
* Section 6's classes and both denominators for exp050, exp051 and the 45;
  section 11's stop rules for P2b (every Astra rule on exp050; the content
  filter for either model; served-model reroutes); money against each run's
  approved cap, and section 12's USD 3,000 check as the P2 readout makes it.
* Section 5's secondary comparator (Astra minus November, exp042) on the 45,
  descriptive, only when its inputs are given.

A tripped stop rule that section 11 points at the readout (the P2 readout's
scope "readout": Azure-side clusters, timeouts, the content filter,
harness_gate, reroutes) makes the outcome HOLD ("hold and ask"); the verdict
is printed beside it, never replaced. A tripped rule section 11 points at
the next stage or at H2 (booked solve per task, tokens, minutes, sub-agent
threads) is reported beside the verdict and does not hold, as P2's token
rule was (amendment 6 section 2). Money holds only above a run's approved
cap; solve spend against the solve budget is reported. The controls records
must be every relay leg, the first first: a record that starts after
earlier legs, a leg that does not follow on from the ones before it, an
attempted task with no admitted controls row, or a stage readout whose
measures read other records refuses. An Azure-side row (azure_side or
task_attempt_budget_exhausted, section 6) is 0 on the fixed denominator and
outside every judged-only figure and every delta; a task with a served-model
reroute to anything but the requested model's dated form is outside every
delta (section 11). A placement (section 6: the job never reached the model)
is not an attempt.

Without exp050's and exp051's grades it runs in check mode: the gates, P2's
integrity check, the conditional figure from P2's pairs, and exp050's own
stop-rule figures and money when its controls records are given. No
verdict and no score.

    python -I -B scripts/astra_p2b_readout.py --repo-root . --out-dir <dir> \\
        --prereg docs/astra-preregistration.md \\
        --p2-astra-grade <exp048 grade> --p2-astra-stage-readout <sol_stage_readout --json of exp048> \\
        --p2-astra-controls <leg 1 controls> --p2-astra-controls <leg 2 controls> \\
        --p2-sol-grade <exp049 grade> --p2-sol-stage-readout <...> --p2-sol-controls <...> \\
        [--p2-readout batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout.json] \\
        [--astra-grade <exp050 grade> --astra-stage-readout <...>] [--astra-controls <exp050 leg> ...] \\
        [--sol-grade <exp051 grade> --sol-stage-readout <...> --sol-controls <exp051 leg> ...] \\
        [--journals <experiment> <config> <dir> ...] [--resolve-unclassified <experiment> <task> <log line>] \\
        [--placement <experiment> <run id>] \\
        [--plan-cost <label> <basis> <usd> ... [--add-bases-for-ceiling-check]] \\
        [--november-with-retry batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json \\
         --november-grade <exp037 grade> ... (the parts the 45 use)]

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
import re
import sys
from collections import Counter
from decimal import Decimal, InvalidOperation
from fractions import Fraction
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_p2_readout():
    spec = importlib.util.spec_from_file_location(
        "_astra_p2b_astra_p2_readout", REPO_ROOT / "scripts" / "astra_p2_readout.py")
    module = importlib.util.module_from_spec(spec)
    # Its dataclasses resolve their (postponed) annotations through sys.modules.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


#: scripts/astra_p2_readout.py, unchanged: P2's pairs, the statistic, the stop-rule helpers and money.
P2 = _load_p2_readout()
#: scripts/sol_stage_readout.py, as the P2 readout loads it.
SSR = P2.SSR
Row = P2.Row
_refuse = P2._refuse

EXP048 = P2.EXP_ASTRA
EXP049 = P2.EXP_SOL
EXP_ASTRA = "exp050_astra_ext25"
EXP_SOL = "exp051_sol_ctl25"
#: The four primary grades this readout reads, in frozen order of their tasks: panel, then extension.
EXPERIMENTS = (EXP048, EXP049, EXP_ASTRA, EXP_SOL)
ASTRA_RUNS = (EXP048, EXP_ASTRA)
SOL_RUNS = (EXP049, EXP_SOL)
PRIMARY_JUDGE = P2.PRIMARY_JUDGE
SECOND_JUDGE = P2.SECOND_JUDGE
JUDGE_EFFORT = P2.JUDGE_EFFORT

#: Section 4: the extension's 25 full ids, its registry digest and its newline digest.
EXTENSION_SIZE = 25
EXTENSION_SHA256 = "fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7"
EXTENSION_NEWLINE_SHA256 = "c4e0741bb10c4c263058cf118a86b26621e3b4e8da981208da56b60c04ed658e"
#: Section 7 (P2b): the panel, then the extension.
CUMULATIVE_SIZE = P2.PANEL_SIZE + EXTENSION_SIZE

#: Amendment 6 section 2: P2's statistic, exactly (n 19: be830ca0 is Azure-side on exp048).
P2_STATISTIC = {"n": 19, "mean_exact": "863/475", "lb_exact": "283/1900"}
#: The committed P2 record (batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout.json).
#: Reported, not required: the check compares contents. P2's panel drift is read from this record only.
P2_READOUT_SHA256 = "095d54bf692d27335a5e09dd0f7d502ddd8cc0faaff1b92c0a5e0abb9935f44b"
P2_READOUT_SCHEMA = "astra-p2-readout-v1"
#: Amendment 6 section 2: P2 read gray.
P2_VERDICT = "gray"
#: The inputs a P2 record names that this readout reads again, by the role the P2 readout gave each.
P2_INPUT_ROLES = ("pre-registration", "exp048 primary grade", "exp048 stage readout", "exp048 controls record",
                  "exp049 primary grade", "exp049 stage readout", "exp049 controls record")

#: Section 7, the P2 readout's own constants (its statistic function is called unchanged).
SEED = P2.SEED
RESAMPLES = P2.RESAMPLES
LB_INDEX = P2.LB_INDEX
#: Section 8, P2b (look 2, n = 45 cumulative).
GO_MEAN = Fraction(3)
#: Amendment 6 section 5: P2b's approved caps (sol_batch_controls.RUNS and its twins hold them).
CAPS_USD = {EXP_ASTRA: Decimal("315"), EXP_SOL: Decimal("180")}
#: Section 11's content-filter rule as amendment 6 section 5 reads it for P2b: "3 or more in any later
#: 25-task window", either model.
CONTENT_FILTER_WINDOW = 25
CONTENT_FILTER_STOP_AT = P2.CONTENT_FILTER_STOP_AT
#: The committed Sol 220 readout with exp041's retry, as the P2 readout pins it.
WITH_RETRY_SHA256 = P2.WITH_RETRY_SHA256
AZURE_SIDE_CLASSES = P2.AZURE_SIDE_CLASSES
REGISTRY_MODULES = P2.REGISTRY_MODULES
HOLD = "hold and ask"
#: The P2 readout's scope for a section 11 rule that gates the readout; every other scope is reported.
READOUT_SCOPE = "readout"
REPORTED = "reported, not a readout hold"
NOT_EVALUATED = "not evaluated"

_HEX40 = re.compile(r"[0-9a-f]{40}")
_INFERENCE_IN_NAME = re.compile(r"__inference_([0-9a-f]{40})__")
_REPEAT_IN_PATH = re.compile(r"_repeats/run-(\d+)/")

CAVEATS = [
    "Codex+Astra against Codex+Sol, not the bare model (section 3).",
    "exp049 and exp051 differ from exp036-exp041 in what Codex sends only by the single-slug catalog (section 3).",
    "The panel and the extension come from the headroom pool (exp035 below 85); the delta is not projected onto "
    "the 220 (section 5).",
    "P2b reads P2's pairs again: the cumulative is look 2 of a two-look plan with the thresholds section 9 "
    "simulated, not a fresh test.",
    "The secondary comparator (November, exp042) contains judge drift and grader-code change since November; "
    "no regrade measured drift on the extension (sections 2 and 5).",
    "There is no second judge for P2b (amendment 6 section 5); the gpt-6.3-astra repeats of P2 decide nothing.",
    "Section 14's disclosures and amendment 6 section 7's: the extension's November scores were in published "
    "grades before P2b; no readout of this plan printed them before this one.",
]


# -- the frozen order ---------------------------------------------------------------------------


def _newline_sha256(ids: list[str]) -> str:
    return hashlib.sha256("\n".join(ids).encode("utf-8")).hexdigest()


def extension_order(doc: str) -> list[str]:
    """The 25 extension ids in section 4's order, from docs/astra-preregistration.md.

    Refuses unless the rows are numbered 1 to 25 and the list's registry
    digest (sol_batch_controls.ordered_task_ids_sha256) and newline digest are
    the ones section 4 prints.
    """
    if "Extension, in order" not in doc:
        _refuse("the pre-registration has no extension table (section 4)")
    section = doc.split("Extension, in order", 1)[1].split("\n## ", 1)[0]
    rows = re.findall(r"^\| (\d+) \| `([0-9a-f-]{36})` \|$", section, flags=re.MULTILINE)
    if [int(number) for number, _task in rows] != list(range(1, EXTENSION_SIZE + 1)):
        _refuse("section 4's extension table is not rows 1 to 25")
    ids = [task for _number, task in rows]
    if (P2._controls().ordered_task_ids_sha256(ids) != EXTENSION_SHA256
            or _newline_sha256(ids) != EXTENSION_NEWLINE_SHA256):
        _refuse("section 4's extension table is not the frozen extension (ordered task ids sha256 fc2546f3...)")
    return ids


def frozen_order(doc: str) -> tuple[list[str], list[str]]:
    """Section 7 (P2b): the panel, then the extension; 45 distinct ids."""
    panel = P2.panel_order(doc)
    extension = extension_order(doc)
    if set(panel) & set(extension) or len(panel) + len(extension) != CUMULATIVE_SIZE:
        _refuse("the panel and the extension overlap (section 4)")
    return panel, extension


# -- the registry -------------------------------------------------------------------------------


def registration() -> dict[str, dict[str, Any]]:
    """exp050 and exp051 as amendment 6 section 5 registers them, from sol_batch_controls and sol_batch_grading.

    Refuses unless each run and its Sol batch twin are approved, name the
    extension's digest and 25 tasks, the approved cap and one grading config
    judged by gpt-5.6-sol at the first run ordinal.
    """
    controls = P2._controls()
    grading = P2._grading()
    result = {}
    for experiment_id in (EXP_ASTRA, EXP_SOL):
        run = controls.registered_run(experiment_id)
        approval = SSR.sol_batch_approval(experiment_id)
        if run is None or approval is None:
            _refuse(f"{experiment_id} is not registered in sol_batch_controls.RUNS and sol_batch_grading.APPROVALS")
        problems = []
        if run.ordered_task_ids_sha256 != EXTENSION_SHA256 or run.task_count != EXTENSION_SIZE:
            problems.append("its task list is not the extension")
        if not run.approval or not approval.approved:
            problems.append("it is not approved")
        if run.ceiling_usd != CAPS_USD[experiment_id] or approval.ceiling_usd != CAPS_USD[experiment_id]:
            problems.append(f"its cap is not amendment 6's USD {CAPS_USD[experiment_id]}")
        if approval.config_name != run.grading_config_name:
            problems.append("its two registry entries name different grading configs")
        if approval.judge_model != grading.SOL_JUDGE or approval.run_ordinal not in (None, 1):
            problems.append("its approval is not a gpt-5.6-sol grade at the first run ordinal")
        if problems:
            _refuse(f"{experiment_id}: " + "; ".join(problems) + " (amendment 6 section 5)")
        result[experiment_id] = {
            "config_name": approval.config_name, "model": run.model, "catalog": run.catalog or "profile",
            "ordered_task_ids_sha256": run.ordered_task_ids_sha256, "ceiling_usd": str(run.ceiling_usd),
            "grading_reserve_usd": str(run.grading_reserve_usd), "attempt_reserve_usd": str(run.attempt_reserve_usd),
            "narrative_allowance_usd": str(run.narrative_allowance_usd),
            "solve_budget_usd": str(run.solve_budget_usd), "admit_while_at_most_usd": str(run.admit_while_at_most_usd),
            "solve_basis": run.booking_basis, "grading_basis": approval.booking_basis,
        }
    return result


# -- grades ---------------------------------------------------------------------------------------


def _run_ordinal(grade: dict, path: Path) -> int:
    """The grade's run ordinal: step 8 writes a repeat under ``_repeats/run-NNN/`` (grade and cost ledger)."""
    seen = set()
    ledger = (grade.get("cost_ledger") or {}).get("path") if isinstance(grade.get("cost_ledger"), dict) else None
    for text in (str(path), str(ledger or "")):
        for match in _REPEAT_IN_PATH.finditer(text.replace("\\", "/")):
            seen.add(int(match.group(1)))
    if len(seen) > 1:
        _refuse(f"{path}: the grade's paths name run ordinals {sorted(seen)}")
    return seen.pop() if seen else 1


def grade_identity(grade: dict, path: Path, experiment_id: str, order: list[str],
                   what: str) -> tuple[dict[str, Row], dict[str, Any]]:
    """A primary grade (section 7): checked against its approval, then read by the P2 readout's primary_grade.

    Refuses a second-judge (gpt-6.3-astra) grade, another experiment's grade,
    a config other than the Sol batch twin's in sol_batch_grading.APPROVALS,
    a judge other than gpt-5.6-sol at max, a grade that is not final or not
    run ordinal 1, an inference revision that is not one 40-hex commit (and
    the approval's, if it pins one), another model's outputs, a duplicate
    task, and a task list that is not the frozen ids in section 4's order.
    """
    model, effort, config = P2._judge_of(grade)
    grading = P2._grading()
    second_configs = {approval.config_name for approval in grading.APPROVALS if approval.judge_model == SECOND_JUDGE}
    if model == SECOND_JUDGE or config in second_configs:
        _refuse(f"{experiment_id}: a {SECOND_JUDGE} grade ({config}) is the second judge's, not a primary grade: "
                f"sections 7 and 8 read only {PRIMARY_JUDGE} grades (amendment 4 section 4; amendment 6 section 5)")
    if grade.get("experiment_id") != experiment_id:
        _refuse(f"not a grade of {experiment_id} (its experiment_id is {grade.get('experiment_id')!r})")
    approval = SSR.sol_batch_approval(experiment_id)
    run = P2._controls().registered_run(experiment_id)
    if approval is None or run is None:
        _refuse(f"{experiment_id} is not a registered Sol batch run")
    if config != approval.config_name:
        _refuse(f"{experiment_id}'s grade was made under config {config!r}, not {approval.config_name} "
                "(sol_batch_grading.APPROVALS)")
    if (model, effort) != (PRIMARY_JUDGE, JUDGE_EFFORT):
        _refuse(f"{experiment_id}'s grade was judged by {model} at {effort}, not by {PRIMARY_JUDGE} at "
                f"{JUDGE_EFFORT}")
    if grade.get("run_status") != "final":
        _refuse(f"{experiment_id}'s grade is not final (run_status {grade.get('run_status')!r})")
    ordinal = _run_ordinal(grade, path)
    if ordinal != 1:
        _refuse(f"{experiment_id}'s grade is run ordinal {ordinal}, not 1: a repeat is not a primary grade")
    revision = grade.get("source_inference_revision")
    if not isinstance(revision, str) or not _HEX40.fullmatch(revision):
        _refuse(f"{experiment_id}'s grade names no inference revision (source_inference_revision {revision!r})")
    if approval.inference_revision is not None and revision != approval.inference_revision:
        _refuse(f"{experiment_id}'s grade is of revision {revision}, not the approved {approval.inference_revision}")
    ledger = (grade.get("cost_ledger") or {}).get("path") if isinstance(grade.get("cost_ledger"), dict) else None
    named = set(_INFERENCE_IN_NAME.findall(Path(path).name)) | set(_INFERENCE_IN_NAME.findall(str(ledger or "")))
    if named - {revision}:
        _refuse(f"{experiment_id}'s grade names inference revision {revision}, but its file names "
                f"{', '.join(sorted(named - {revision}))}")
    if grade.get("source_inference_experiment_id") not in (None, experiment_id):
        _refuse(f"{experiment_id}'s grade grades the outputs of {grade.get('source_inference_experiment_id')}")
    solved_by = grade.get("inference_model")
    if solved_by is not None and solved_by != run.model:
        _refuse(f"{experiment_id}'s grade grades {solved_by}'s outputs, not {run.model}'s")
    tasks = [task.get("task_id") if isinstance(task, dict) else None for task in grade.get("tasks") or []]
    repeated = sorted(str(task) for task, count in Counter(tasks).items() if count > 1)
    if repeated:
        _refuse(f"{experiment_id}'s grade holds {repeated[0]} more than once")
    if set(tasks) != set(order):
        _refuse(f"{experiment_id}'s grade does not grade the {len(order)} frozen {what} ids (section 4)")
    if tasks != order:
        _refuse(f"{experiment_id}'s grade does not list the {what} in section 4's order")
    expected = grade.get("expected_ordered_task_ids_sha256")
    if expected is not None and expected != run.ordered_task_ids_sha256:
        _refuse(f"{experiment_id}'s grade expected task list {str(expected)[:8]}..., not the registered "
                f"{run.ordered_task_ids_sha256[:8]}...")
    rows = P2.primary_grade(grade, experiment_id, order)
    observation = (grade.get("runner_evidence") or {}).get("observation") or {}
    return rows, {"experiment_id": experiment_id, "config_name": config,
                  "judge": {"model": model, "reasoning_effort": effort}, "run_ordinal": ordinal,
                  "inference_revision": revision, "inference_model": solved_by,
                  "grade_run_id": observation.get("run_id"), "graded_at": grade.get("graded_at"),
                  "grader_source_hash": grade.get("grader_source_hash")}


def stage_identity(readout: dict, experiment_id: str, order: list[str], what: str, grade: dict,
                   grade_rows: dict[str, Row]) -> dict[str, Row]:
    """A stage readout (sol_stage_readout --measures --json) of the same grade: classes by section 6.

    Refuses a readout of another stage, one that does not list the frozen ids
    in order, one whose grader block names another grader source or config,
    and one whose judged flags or scores differ from the grade's (the P2
    readout's cross_check).
    """
    tasks = readout.get("tasks")
    if not isinstance(tasks, list):
        _refuse(f"{experiment_id}: not a sol_stage_readout --json document")
    if any(not isinstance(task, dict) or task.get("stage") != experiment_id for task in tasks):
        _refuse(f"the stage readout is not {experiment_id}'s alone")
    ids = [task.get("task_id") for task in tasks]
    if len(set(ids)) != len(ids):
        _refuse(f"{experiment_id}'s stage readout holds a task more than once")
    if ids != order:
        _refuse(f"{experiment_id}'s stage readout does not list the {what} in section 4's order")
    summary = readout.get("summary") if isinstance(readout.get("summary"), dict) else {}
    for grader in summary.get("graders") or []:
        if not isinstance(grader, dict) or grader.get("stage") != experiment_id:
            continue
        if grader.get("grader_source_hash") != grade.get("grader_source_hash") or grader.get("config_name") not in (
                None, P2._judge_of(grade)[2]):
            _refuse(f"{experiment_id}: the stage readout was made from another grade (grader source or config "
                    "differ)")
    staged = P2.stage_rows(readout, experiment_id, order)
    P2.cross_check(staged, grade_rows, experiment_id)
    return staged


# -- controls records ---------------------------------------------------------------------------


def _usd(value: Any, what: str) -> Decimal:
    if isinstance(value, bool):
        _refuse(f"{what}: {value!r} is not an amount")
    try:
        amount = Decimal(str(value))
    except InvalidOperation:
        _refuse(f"{what}: {value!r} is not an amount")
    if not amount.is_finite():
        _refuse(f"{what}: {value!r} is not an amount")
    return amount


def _leg(record: dict) -> str | None:
    """A relay leg's own identity: its GitHub run and attempt (header.run_id names the lineage)."""
    github = (record.get("header") or {}).get("github") or {}
    return None if github.get("run_id") is None else f"{github.get('run_id')}-{github.get('run_attempt')}"


def load_controls(experiment_id: str, records: list[dict], order: list[str]) -> tuple[list[dict], list[str]]:
    """A run's relay legs: admitted attempt rows and what breaks section 3's held conditions.

    exp048 and exp049 go through the P2 readout's load_controls unchanged.
    exp050 and exp051 are checked the same way against their own registry
    entries: Codex 0.147.0, the requested model at effort max and window
    1,000,000, and the held catalog (Astra's, or Sol's single-slug one). A
    record of another run, the same leg twice, legs that are not every leg
    from the first in order (``leg_chain``), or an attempt on a task outside
    the run refuses. Refused rows (the USD or Sol gate, section 6:
    harness_gate) are not attempts; a placement never reaches a record.
    """
    controls = P2._controls()
    run = controls.registered_run(experiment_id)
    if experiment_id in (EXP048, EXP049):
        rows, problems = P2.load_controls(experiment_id, records)
    else:
        expected_model = getattr(controls.profile_for_model(run.model), "slug", run.model)
        expected_catalog = (controls.SOL_SINGLE_SLUG_CATALOG_SHA256 if run.catalog == controls.CATALOG_SOL_SINGLE_SLUG
                            else controls.ASTRA_CATALOG_SHA256 if run.model == controls.ASTRA_MODEL else None)
        rows, problems = [], []
        for index, record in enumerate(records):
            header = record.get("header") or {}
            if header.get("experiment_id") != experiment_id:
                _refuse(f"controls record {index + 1} is not a sol_batch_controls record of {experiment_id}")
            codex = header.get("codex") or {}
            requested = header.get("requested") or {}
            catalog = header.get("catalog") or {}
            checks = {
                "codex.cli_installed": (codex.get("cli_installed"), P2.CODEX_VERSION),
                "codex.sdk_installed": (codex.get("sdk_installed"), P2.CODEX_VERSION),
                "requested.model": (requested.get("model"), expected_model),
                "requested.reasoning_effort": (requested.get("reasoning_effort"), JUDGE_EFFORT),
                "requested.model_context_window": (requested.get("model_context_window"), P2.CONTEXT_WINDOW),
                "catalog.sha256": (catalog.get("sha256"), expected_catalog),
            }
            for field, (seen, wanted) in checks.items():
                if seen != wanted:
                    problems.append(f"{experiment_id} leg {index + 1}: {field} is {seen!r}, not {wanted!r}")
            rows += [row for row in record.get("attempts") or []
                     if isinstance(row, dict) and row.get("admitted") is True]
    legs = [_leg(record) for record in records]
    if len([leg for leg in legs if leg is not None]) != len({leg for leg in legs if leg is not None}):
        _refuse(f"{experiment_id}: the same relay leg's controls record is passed twice")
    leg_chain(experiment_id, records)
    for index, record in enumerate(records):
        header = record.get("header") or {}
        digest = (header.get("registered_run") or {}).get("ordered_task_ids_sha256")
        if digest is not None and digest != run.ordered_task_ids_sha256:
            problems.append(f"{experiment_id} leg {index + 1}: registered_run.ordered_task_ids_sha256 is "
                            f"{str(digest)[:8]}..., not {run.ordered_task_ids_sha256[:8]}...")
        usd = header.get("usd") or {}
        if usd.get("ceiling") is not None and _usd(usd.get("ceiling"), "usd.ceiling") != run.ceiling_usd:
            problems.append(f"{experiment_id} leg {index + 1}: usd.ceiling is {usd.get('ceiling')}, not "
                            f"{run.ceiling_usd}")
        if usd.get("booking_basis") is not None and usd.get("booking_basis") != run.booking_basis:
            problems.append(f"{experiment_id} leg {index + 1}: usd.booking_basis is {usd.get('booking_basis')!r}, "
                            f"not {run.booking_basis!r}")
    outside = sorted({str(row.get("task_id")) for row in rows} - set(order))
    if outside:
        _refuse(f"{experiment_id}'s controls records hold an attempt on {outside[0]}, not one of its tasks")
    return rows, problems


def _admitted(record: dict) -> list[dict]:
    return [row for row in record.get("attempts") or [] if isinstance(row, dict) and row.get("admitted") is True]


def leg_chain(experiment_id: str, records: list[dict]) -> None:
    """Section 13: the records are every relay leg from the first, in order (``prior_legs`` in each header).

    sol_batch_controls writes, in each leg's header, what the legs before it
    booked (``usd.prior_legs_spend_usd``) and on which tasks
    (``usd.prior_leg_tasks``, the tasks of the restored progress that booked).
    Refuses unless the first record starts with no earlier leg (0 and no
    tasks, in its header and in its summary) and each later record's
    prior-leg tasks are tasks the records before it attempted, naming every
    one of them that booked. A first leg missing, a middle leg missing, or
    legs out of order would otherwise leave the reroute rule, the token and
    timeout figures and the solve spend reading part of the run.
    """
    earlier: dict[str, Decimal] = {}
    for index, record in enumerate(records):
        usd = (record.get("header") or {}).get("usd") or {}
        summary = record.get("summary") if isinstance(record.get("summary"), dict) else {}
        named = usd.get("prior_leg_tasks")
        if named is not None and not isinstance(named, list):
            _refuse(f"{experiment_id} controls record {index + 1}: usd.prior_leg_tasks is not a list")
        if index == 0:
            spent = [_usd(value, "prior_legs_spend_usd") for value in
                     (usd.get("prior_legs_spend_usd"), summary.get("prior_legs_spend_usd")) if value is not None]
            if any(amount != 0 for amount in spent) or named:
                _refuse(f"{experiment_id}: the first controls record given starts after earlier relay legs (prior "
                        f"legs spend {max(spent, default=Decimal(0))}, {len(named or [])} prior-leg tasks): pass "
                        "every leg's record, the first leg first (section 13)")
        elif named is not None:
            named_tasks = {str(task) for task in named}
            booked = {task for task, amount in earlier.items() if amount != 0}
            if not named_tasks <= set(earlier) or not booked <= named_tasks:
                _refuse(f"{experiment_id}: controls record {index + 1} does not follow on from the records before "
                        f"it (its header names {len(named_tasks)} prior-leg tasks; the records before it attempted "
                        f"{len(earlier)}): pass every leg's record, in order (section 13)")
        for row in _admitted(record):
            task = str(row.get("task_id"))
            earlier[task] = earlier.get(task, Decimal(0)) + _usd(row.get("booked_usd") or 0,
                                                                 f"{experiment_id} booked_usd")


def controls_cover(experiment_id: str, rows: dict[str, Row], attempts: list[dict]) -> None:
    """Every task the grade and stage readout show as attempted has an admitted controls row (section 13).

    A task of any class but harness_gate (the USD or Sol gate refused it:
    section 6, not attempted) was attempted, so one of the run's relay legs
    holds its admitted row. Refuses otherwise: a missing leg (the last one
    included, which the leg chain cannot see) would leave its tasks out of
    the reroute rule, the token and timeout figures and the solve spend.
    """
    admitted = {str(row.get("task_id")) for row in attempts}
    missing = [task for task, row in rows.items() if row.cls != "harness_gate" and task not in admitted]
    if missing:
        _refuse(f"{experiment_id}: {len(missing)} attempted task(s) ({', '.join(task[:8] for task in missing)}) "
                "have no admitted attempt in the controls records given: pass every relay leg's record "
                "(section 13: the token measures and the reroute rule read nothing else)")


def measures_agree(experiment_id: str, readout: dict, attempts: list[dict]) -> dict[str, Any] | None:
    """The stage readout's own --measures, when it read this run's controls records, against the records here.

    Refuses unless the admitted attempts (``timeouts.attempts``) and the
    non-dated reroute notifications (``model_reroutes.not_dated_form_of_requested``)
    it counted are the ones these records hold: otherwise the two read
    different relay legs.
    """
    measures = (readout.get("summary") or {}).get("measures")
    if not isinstance(measures, dict) or experiment_id not in (measures.get("controls_records") or []):
        return None
    not_dated = 0
    for row in attempts:
        seen = row.get("model_reroutes")
        if isinstance(seen, dict):
            not_dated += sum(SSR._count(pair.get("count")) or 0 for pair in seen.get("pairs") or []
                             if isinstance(pair, dict) and pair.get("dated_form_of_requested") is not True)
    mine = {"attempts": len(attempts), "not_dated_form_of_requested": not_dated}
    theirs = {"attempts": (measures.get("timeouts") or {}).get("attempts"),
              "not_dated_form_of_requested": (measures.get("model_reroutes") or {}).get("not_dated_form_of_requested")}
    if mine != theirs:
        _refuse(f"{experiment_id}: the stage readout's measures read other controls records than these "
                f"(admitted attempts {theirs['attempts']} there, {mine['attempts']} here; non-dated reroutes "
                f"{theirs['not_dated_form_of_requested']} there, {mine['not_dated_form_of_requested']} here): pass "
                "every relay leg's record (section 13)")
    return mine


def solve_spend(experiment_id: str, records: list[dict]) -> dict[str, Any]:
    """The run's booked solve spend from its legs' controls records (section 13), on the run's own basis.

    Each closed leg's summary must add up: this leg's spend is its admitted
    rows' booked_usd, and solve_spend_usd is the prior lineage plus the prior
    legs plus this leg; each leg starts where the last one ended. The run's
    figure is the last leg's solve_spend_usd. A leg with no summary (it never
    closed) counts its admitted rows plus the run's attempt reserve, as
    sol_batch_controls.RUNS' prior-lineage rule counts such a leg.
    """
    run = P2._controls().registered_run(experiment_id)
    legs, problems = [], []
    total: Decimal | None = None
    reserve_added = False
    for index, record in enumerate(records):
        admitted = [row for row in record.get("attempts") or []
                    if isinstance(row, dict) and row.get("admitted") is True]
        booked = sum((_usd(row.get("booked_usd") or 0, f"{experiment_id} booked_usd") for row in admitted), Decimal(0))
        leg: dict[str, Any] = {"leg": index + 1, "run": _leg(record),
                               "attempts_admitted": len(admitted),
                               "attempts_refused": sum(1 for row in record.get("attempts") or []
                                                       if isinstance(row, dict) and row.get("admitted") is False),
                               "booked_usd": str(booked)}
        summary = record.get("summary")
        if isinstance(summary, dict) and summary.get("solve_spend_usd") is not None:
            lineage = _usd(summary.get("prior_lineage_spend_usd") or 0, "prior_lineage_spend_usd")
            prior_legs = _usd(summary.get("prior_legs_spend_usd") or 0, "prior_legs_spend_usd")
            this_leg = _usd(summary.get("this_leg_spend_usd") or 0, "this_leg_spend_usd")
            cumulative = _usd(summary.get("solve_spend_usd"), "solve_spend_usd")
            leg.update(closed=True, prior_lineage_spend_usd=str(lineage), prior_legs_spend_usd=str(prior_legs),
                       this_leg_spend_usd=str(this_leg), solve_spend_usd=str(cumulative))
            if this_leg != booked:
                problems.append(f"{experiment_id} leg {index + 1}: this_leg_spend_usd {this_leg} is not its admitted "
                                f"rows' booked_usd {booked}")
            if lineage + prior_legs + this_leg != cumulative:
                problems.append(f"{experiment_id} leg {index + 1}: solve_spend_usd {cumulative} is not prior lineage "
                                "+ prior legs + this leg")
            if total is not None and lineage + prior_legs != total:
                problems.append(f"{experiment_id} leg {index + 1} does not start where leg {index} ended")
            total = cumulative
        else:
            start = run.prior_lineage_spend_usd if total is None else total
            total = start + booked + run.attempt_reserve_usd
            reserve_added = True
            leg.update(closed=False, note="no closing summary: its admitted rows plus the attempt reserve")
        legs.append(leg)
    return {"legs": legs, "solve_usd": None if total is None else str(total), "_solve": total,
            "basis": run.booking_basis, "attempt_reserve_added": reserve_added, "problems": problems}


# -- section 11 for P2b ----------------------------------------------------------------------------


def stop_rules(experiment_id: str, rows: dict[str, Row] | None, attempts: list[dict], readout: dict | None,
               resolved: set[str], excluded: set[str], unverifiable: set[str], is_astra: bool,
               controls_given: bool = True) -> dict[str, Any]:
    """Section 11 as P2b reads it for one run, with the P2 readout's helpers and its scopes.

    Astra (every Astra stage, amendment 6 section 5: exp050): booked solve
    per task above USD 10.60 (the max, as P2 reads it); per-task token means
    outside the band on any tested meter, with and without sub-agent-thread
    tasks, reroute tasks always out; minutes per task above 15.6; sub-agent
    threads; 3 or more Azure-side failures within 10 minutes; timeouts above
    10% of attempts. Either model: the content filter, 3 or more in the run's
    own 25 tasks (the window this run solved; the 45-task windows are
    reported beside it); USD or Sol gate refusals (harness_gate); non-dated
    reroutes and notifications that cannot be checked. exp051's tokens,
    timeouts and Azure clusters are reported, not tested.

    Each rule carries the scope the P2 readout gives it, from section 11's
    own words (``action``). Only a rule scoped to the readout holds it
    ("hold and ask"): the Azure-side clusters, timeouts, the content filter,
    harness_gate and the reroute rules. Booked solve ("stop and re-size"),
    tokens and minutes ("re-estimate and re-ask before the next stage") and
    sub-agent threads (before they count as inside the band for H2 or the
    token rule) are reported when tripped, as amendment 6 section 2 reports
    P2's token rule; they do not hold this readout.

    Without the run's controls records (``controls_given`` false, check
    mode), every rule that reads them is "not evaluated": tokens, timeouts,
    sub-agent threads, the reroute rule and the timing of 3 or more
    Azure-side rows (section 13: the token measures and the reroute rule
    read nothing else).
    """
    tokens = {task: meters for task, meters in P2.tokens_by_task(attempts).items() if task not in excluded}
    sub_agents = P2._sub_agent_tasks(attempts)
    harness_gate: list[str] | None = None
    if rows is not None:
        azure_tasks = {task for task, row in rows.items() if row.cls in AZURE_SIDE_CLASSES}
        content_filtered = sorted(task for task, row in rows.items() if row.cls == "content_filter")
        harness_gate = sorted(task for task, row in rows.items() if row.cls == "harness_gate")
    else:
        last: dict[str, Any] = {}
        for row in attempts:
            last[str(row.get("task_id"))] = row.get("error_category")
        azure_tasks = {task for task, category in last.items()
                       if category in SSR.INFRASTRUCTURE | SSR.ATTEMPT_BUDGET_CATEGORIES
                       or (category in SSR.UNCLASSIFIED and task in resolved)}
        content_filtered = sorted(task for task, category in last.items() if category == "content_filtered")
    timeouts = sum(1 for row in attempts if row.get("error_category") in SSR.TIMEOUT_CATEGORIES)
    events, untimed = P2.azure_events(attempts, azure_tasks)
    clusters = P2.azure_clusters(events)
    figures = P2._stage_figures(readout, attempts)
    h2 = {"all": P2.h2_band(tokens),
          "without_sub_agent_tasks": P2.h2_band({t: m for t, m in tokens.items() if t not in sub_agents})
          if sub_agents else None,
          "without_azure_side_tasks": P2.h2_band({t: m for t, m in tokens.items() if t not in azure_tasks})}
    table: list[dict[str, Any]] = []

    def add(rule: str, observed: Any, triggered: bool | None, action: str, scope: str,
            section: str = "section 11") -> None:
        if triggered is None:
            readout_effect = NOT_EVALUATED
        elif not triggered:
            readout_effect = "clear"
        else:
            readout_effect = HOLD if scope == READOUT_SCOPE else REPORTED
        table.append({"rule": rule, "observed": observed, "triggered": triggered, "action": action,
                      "scope": scope, "section": section, "readout": readout_effect})

    unread = {"not_evaluated": "no controls records given (section 13: this rule reads nothing else)"}
    if is_astra:
        booked = figures["booked_solve_per_task"]
        add("Booked solve per task above USD 10.60", booked and {k: booked[k] for k in ("mean", "max", "tasks")},
            None if booked is None else booked["max_above_10_60"], "stop and re-size", "next stage")
        without = h2["without_sub_agent_tasks"]
        add("Tokens per task outside the 1.5x band (uncached, cached, output), with and without sub-agent tasks",
            {"all": h2["all"], "without_sub_agent_tasks": without} if controls_given else unread,
            None if not controls_given or h2["all"] is None
            else bool(h2["all"]["outside_any"] or (without and without["outside_any"])),
            "re-estimate and re-ask before the next stage", "next stage; H2")
        minutes = figures["minutes_per_task"]
        add("Minutes per task above 15.6", None if minutes is None else minutes["mean"],
            None if minutes is None else minutes["above_15_6"], "re-estimate and re-ask before the next stage",
            "next stage")
        add("Sub-agent threads (tokens are a lower bound)", sub_agents if controls_given else unread,
            bool(sub_agents) if controls_given else None,
            "report with and without; the stage holds and asks before they count as inside the band for H2 or "
            "the token rule", "H2 and the token rule")
        # Without attempt times, fewer than 3 Azure-side rows still cannot make a cluster of 3.
        timed = controls_given or len(azure_tasks) < P2.AZURE_CLUSTER_COUNT
        add("Azure-side failures: 3 or more within 10 minutes",
            clusters if controls_given else {**unread, "azure_side_tasks": sorted(azure_tasks)},
            bool(clusters) if timed else None, "pause and ask", READOUT_SCOPE)
        add("Timeouts above 10% of attempts",
            {"timeouts": timeouts, "attempts": len(attempts)} if controls_given else unread,
            Fraction(timeouts, len(attempts)) > P2.TIMEOUT_SHARE_ABOVE if controls_given and attempts else None,
            "hold and ask", READOUT_SCOPE)
    add("Content filter: 3 or more in a later 25-task window (amendment 6 section 5), read on this run's 25 tasks",
        {"count": len(content_filtered), "tasks": content_filtered},
        len(content_filtered) >= CONTENT_FILTER_STOP_AT, "pause and ask", READOUT_SCOPE)
    add("USD or Sol gate refusals (harness_gate): a booking- or gate-rule stop", harness_gate,
        None if harness_gate is None else bool(harness_gate), "a booking- or gate-rule stop, reported as one",
        READOUT_SCOPE, "section 6")
    add("A model/rerouted pair not to the requested model's dated form",
        sorted(excluded) if controls_given else unread, bool(excluded) if controls_given else None,
        "excluded from every delta, H2 and the token rule; the stage holds and asks before its readout is used",
        READOUT_SCOPE)
    if unverifiable:
        add("model/rerouted notifications that cannot all be checked (unreadable, or past the pair limit)",
            sorted(unverifiable), True, "reported apart; hold and ask", READOUT_SCOPE)
    reported = None if is_astra else {"tokens": h2["all"], "timeouts": {"timeouts": timeouts,
                                                                          "attempts": len(attempts)},
                                      "azure_side_clusters": clusters, "note": "reported, not tested"}
    if not is_astra and not controls_given:
        reported = {**unread, "note": "reported, not tested"}
    return {"experiment_id": experiment_id, "table": table, "h2": h2, "figures": figures,
            "sub_agent_tasks": sub_agents, "reported_not_tested": reported,
            "azure_side_tasks_without_an_attempt": untimed}


def content_filter_windows(classes: list[tuple[str, str | None]]) -> dict[str, Any]:
    """Content-filter rows in every contiguous 25-task window of one model's 45, in frozen order.

    Reported, not read: the rule reads the extension run's own 25 (``stop_rules``).
    ``classes`` is (task, class) for the 45; a window's positions are 1-based.
    """
    flags = [1 if cls == "content_filter" else 0 for _task, cls in classes]
    if len(flags) < CONTENT_FILTER_WINDOW:
        return {"windows": 0, "max_count": None}
    counts = [sum(flags[start:start + CONTENT_FILTER_WINDOW])
              for start in range(len(flags) - CONTENT_FILTER_WINDOW + 1)]
    top = max(counts)
    first = counts.index(top)
    return {"windows": len(counts), "max_count": top, "first_window_at_max": [first + 1, first + CONTENT_FILTER_WINDOW],
            "windows_at_or_above_3": sum(1 for count in counts if count >= CONTENT_FILTER_STOP_AT),
            "tasks": [task for task, cls in classes if cls == "content_filter"]}


# -- the statistic and the decision ------------------------------------------------------------------


def p2b_decision(mean: Fraction, lb: Fraction, holds: list[str], reported: list[str] = ()) -> dict[str, Any]:
    """Section 8, P2b (look 2, n = 45 cumulative): GO iff mean >= +3 pp and LB > 0; otherwise NO-GO.

    No gray and no further extension. Any hold (sections 6, 11 and 12) makes
    the outcome HOLD: the verdict is printed beside it and not used until the
    owner answers. ``reported`` holds the tripped section 11 rules scoped to
    the next stage or H2: printed beside the verdict, they change no outcome.
    """
    conditions = {"mean_delta": P2.two_dp(mean), "mean_delta_exact": P2._exact(mean),
                  "mean_at_least_3": mean >= GO_MEAN,
                  "lb": P2.two_dp(lb), "lb_exact": P2._exact(lb), "lb_above_0": lb > 0}
    verdict = "GO" if conditions["mean_at_least_3"] and conditions["lb_above_0"] else "NO-GO"
    held = [name for name in ("mean_at_least_3", "lb_above_0") if conditions[name]]
    failed = [name for name in ("mean_at_least_3", "lb_above_0") if not conditions[name]]
    return {"verdict": verdict, "conditions": conditions, "conditions_held": held, "conditions_failed": failed,
            "rule": "GO if the mean delta is at least +3 pp and LB > 0; otherwise NO-GO. No further extension "
                    "(section 8, P2b)",
            "holds": list(holds), "reported_not_held": list(reported), "outcome": "HOLD" if holds else verdict}


def needed_extension_mean(p2_deltas: list[tuple[str, int]], extension_n: int) -> Fraction:
    """Amendment 6 section 3: the extension mean at which the cumulative mean is exactly +3 pp."""
    total = Fraction(sum(delta for _task, delta in p2_deltas), 100)
    return (GO_MEAN * (len(p2_deltas) + extension_n) - total) / extension_n


def _public(stat: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in stat.items() if not key.startswith("_")}


# -- the P2 integrity check ------------------------------------------------------------------------


def p2_integrity(p2_pairs: list[tuple[str, int]], stat: dict[str, Any], panel: list[str],
                 excluded: dict[str, list[str]], record: dict | None, record_sha256: str | None,
                 read: list[dict[str, str]]) -> dict[str, Any]:
    """P2's pairs, recomputed, against amendment 6 section 2 and (given) the committed p2_readout.json.

    Refuses on any difference: the statistic (n, exact mean, exact LB), the
    tasks in the deltas, each per-task delta, the reroute exclusions, the
    decision (amendment 6 section 2: gray), and each input file the record
    read (pre-registration, grades, stage readouts, controls records, by
    sha256 and role; every one of the seven roles must be named, as often
    as it is read here). P2's panel drift is taken from the committed record
    only (sha256 095d54bf...); from any other record it is not reported.
    """
    recomputed = {"n": stat["n"], "mean_exact": stat["mean_exact"], "lb_exact": stat["lb_exact"]}
    if recomputed != P2_STATISTIC:
        _refuse(f"P2's pairs are not amendment 6's (section 2: n {P2_STATISTIC['n']}, mean "
                f"{P2_STATISTIC['mean_exact']}, LB {P2_STATISTIC['lb_exact']}); recomputed n {stat['n']}, mean "
                f"{stat['mean_exact']}, LB {stat['lb_exact']}")
    result: dict[str, Any] = {
        "recomputed": _public(stat), "amendment_6": dict(P2_STATISTIC), "matches_amendment_6": True,
        "record": None,
        "how": "scripts/astra_p2_readout.py's primary_grade, stage_rows, cross_check, resolve_unclassified, "
               "load_controls, reroute_tasks, pairs and statistic, unchanged",
    }
    if record is None:
        return result
    if record.get("schema") != P2_READOUT_SCHEMA or record.get("mode") != "full":
        _refuse("the P2 record is not a full astra-p2-readout-v1 readout")
    primary = record.get("primary") or {}
    if (primary.get("n"), primary.get("mean_exact"), primary.get("lb_exact"), primary.get("tasks")) != (
            stat["n"], stat["mean_exact"], stat["lb_exact"], stat["tasks"]):
        _refuse("the P2 record's statistic differs from P2's pairs recomputed here "
                f"(record n {primary.get('n')}, mean {primary.get('mean_exact')}, LB {primary.get('lb_exact')})")
    deltas = {task: P2._fmt_h(delta) for task, delta in p2_pairs}
    per_task = {row.get("task_id"): row.get("astra_minus_ctl") for row in record.get("per_task") or []
                if isinstance(row, dict)}
    if list(per_task) != panel or any(per_task[task] != deltas.get(task) for task in panel):
        _refuse("the P2 record's per-task deltas differ from P2's pairs recomputed here")
    if (record.get("excluded_from_every_delta") or {}) != excluded:
        _refuse("the P2 record's reroute exclusions differ from the controls records read here")
    verdict = (record.get("decision") or {}).get("verdict")
    if verdict != P2_VERDICT:
        _refuse(f"the P2 record's decision is {verdict!r}, not amendment 6's {P2_VERDICT!r} (section 2)")
    recorded: dict[str, Counter] = {role: Counter() for role in P2_INPUT_ROLES}
    for entry in (record.get("provenance") or {}).get("inputs") or []:
        if isinstance(entry, dict) and entry.get("role") in recorded:
            recorded[entry["role"]][entry.get("sha256")] += 1
    mine: dict[str, Counter] = {role: Counter() for role in P2_INPUT_ROLES}
    for entry in read:
        if entry["role"] in mine:
            mine[entry["role"]][entry["sha256"]] += 1
    for role in P2_INPUT_ROLES:
        if not recorded[role]:
            _refuse(f"the P2 record does not name its {role} (provenance.inputs)")
        if recorded[role] != mine[role]:
            _refuse(f"the {role} read here is not the file the P2 record read (sha256 differs)")
    committed = record_sha256 == P2_READOUT_SHA256
    result["record"] = {"sha256": record_sha256, "is_the_committed_record": committed,
                        "statistic_matches": True, "per_task_deltas_match": True, "exclusions_match": True,
                        "decision_matches": True, "inputs_match": list(P2_INPUT_ROLES),
                        "drift_mean": ((record.get("drift_noise") or {}).get("drift") or {}).get("mean")
                        if committed else None,
                        "drift_note": None if committed else
                        "not reported: P2's panel drift is read from the committed record only"}
    return result


# -- November (section 5's secondary comparator) -------------------------------------------------------


def november_parts() -> dict[str, str]:
    """The four November parts and their published revisions, from the panel regrades' approvals (section 2)."""
    return {approval.experiment_id: approval.inference_revision for approval in P2._grading().APPROVALS
            if approval.config_name in P2.REGRADE_CONFIGS}


def november(with_retry: dict, part_grades: dict[str, dict], order: list[str]) -> dict[str, tuple[str, Row]]:
    """exp042 per task on the 45, from the part with_retry.json takes it from (exp041's retry rows included).

    The P2 readout's mapping without its regrade check (there is no regrade
    of the extension): the part must be one of the four November parts, its
    grade final, judged by gpt-5.6-sol at max, of the revision the regrade
    approvals pin, holding the task once; with_retry.json and the grade must
    agree on judged and pct.
    """
    parts = november_parts()
    rows: dict[str, list[dict]] = {}
    for row in with_retry.get("tasks") or []:
        rows.setdefault(row.get("task_id"), []).append(row)
    result = {}
    for task_id in order:
        if len(rows.get(task_id, [])) != 1:
            _refuse(f"{task_id} is not one row of with_retry.json")
        summary_row = rows[task_id][0]
        part = summary_row.get("stage")
        if part not in parts:
            _refuse(f"{task_id}: with_retry.json takes it from {part}, not one of the November parts")
        grade = part_grades.get(part)
        if grade is None:
            _refuse(f"{task_id}: pass {part}'s published grade")
        if grade.get("experiment_id") != part or grade.get("run_status") != "final":
            _refuse(f"{part}: not its final grade")
        if grade.get("source_inference_revision") != parts[part]:
            _refuse(f"{part}: the grade is not of revision {parts[part]}, the published one")
        if P2._judge_of(grade)[:2] != (PRIMARY_JUDGE, JUDGE_EFFORT):
            _refuse(f"{part}: not judged by {PRIMARY_JUDGE} at max")
        graded = [task for task in grade.get("tasks") or [] if task.get("task_id") == task_id]
        if len(graded) != 1:
            _refuse(f"{part}'s grade does not hold {task_id} once")
        row = P2._grade_row(graded[0])
        judged = summary_row.get("cause") == "judged"
        if judged != row.judged or (judged and P2.hundredths(summary_row.get("pct")) != row.pct_h):
            _refuse(f"{task_id}: with_retry.json and {part}'s grade disagree")
        result[task_id] = (part, row)
    return result


# -- the readout -----------------------------------------------------------------------------------------


def _merge(grade_rows: dict[str, Row], staged: dict[str, Row]) -> dict[str, Row]:
    return {task: dataclasses.replace(row, cls=staged[task].cls, error_category=staged[task].error_category)
            for task, row in grade_rows.items()}


def _classes(rows: dict[str, Row]) -> dict[str, Any]:
    """Section 6's classes and both denominators (the P2 readout's), each exact and to two decimals."""
    figures = P2._denominators(rows)
    judged = [row.pct_h for row in rows.values() if row.judged]
    return {**figures, "fixed_denominator_exact": P2._exact(figures["_fixed"]),
            "judged_only_exact": P2._exact(Fraction(sum(judged), len(judged) * 100)) if judged else None,
            "classes": P2._class_counts(rows)}


def _per_task(panel: list[str], extension: list[str], astra: dict[str, Row], sol: dict[str, Row],
              in_delta: set[str], excluded: set[str], nov: dict[str, tuple[str, Row]] | None,
              nov_excluded: set[str], scores: bool) -> list[dict[str, Any]]:
    """One row per task of the 45, in frozen order. A task not judged shows its class, not 0."""
    table = []
    for k, task_id in enumerate(panel + extension, start=1):
        a, s = astra.get(task_id), sol.get(task_id)
        reason = ("in the deltas" if task_id in in_delta else
                  "excluded: a non-dated reroute (section 11)" if task_id in excluded else
                  "not judged for both" if a is not None and s is not None else "not read (check mode)")
        row: dict[str, Any] = {"k": k, "part": "panel" if k <= len(panel) else "extension", "task_id": task_id,
                               "class_astra": None if a is None else a.cls,
                               "class_sol": None if s is None else s.cls, "delta": reason}
        if scores:
            row.update(astra=P2._fmt_h(a.pct_h) if a.judged else a.cls,
                       sol_ctl=P2._fmt_h(s.pct_h) if s.judged else s.cls,
                       astra_minus_ctl=P2._fmt_h(a.pct_h - s.pct_h) if task_id in in_delta else None)
            if nov is not None:
                part, n = nov[task_id]
                row.update(november=P2._fmt_h(n.pct_h) if n.judged else n.grade_error, november_part=part,
                           astra_minus_november=P2._fmt_h(a.pct_h - n.pct_h)
                           if a.judged and n.judged and task_id not in nov_excluded else None)
        table.append(row)
    return table


def _run_money(experiment_id: str, solve: dict[str, Any] | None, journals: dict[str, Any],
               readout: dict | None) -> dict[str, Any]:
    """One P2b run against its approved cap (amendment 6 section 5; sol_batch_controls.RUNS).

    Solve spend from the controls records (the run's solve basis); grading
    spend from its grade's journals (tenant_observed_20261126). The committed
    figure adds solve, the narrative allowance and grading, as the stage
    readout's committed_usd and the grade preflight count them against the one
    ceiling; each part stays labelled with its own basis.
    """
    run = P2._controls().registered_run(experiment_id)
    approval = SSR.sol_batch_approval(experiment_id)
    entry = next((item for item in journals.get("grades") or [] if item["experiment_id"] == experiment_id
                  and item["config_name"] == approval.config_name), None)
    solve_usd = None if solve is None else solve["_solve"]
    grading_usd = None if entry is None else Decimal(entry["spent_usd"])
    narrative = run.narrative_allowance_usd
    committed = None if solve_usd is None or grading_usd is None else solve_usd + narrative + grading_usd
    result = {
        "experiment_id": experiment_id, "ceiling_usd": str(run.ceiling_usd),
        "solve_budget_usd": str(run.solve_budget_usd), "admit_while_at_most_usd": str(run.admit_while_at_most_usd),
        "attempt_reserve_usd": str(run.attempt_reserve_usd), "grading_reserve_usd": str(run.grading_reserve_usd),
        "narrative_allowance_usd": str(narrative),
        "solve": None if solve is None else {key: value for key, value in solve.items() if not key.startswith("_")},
        "solve_usd": None if solve_usd is None else str(solve_usd), "solve_basis": run.booking_basis,
        "solve_within_solve_budget": None if solve_usd is None else solve_usd <= run.solve_budget_usd,
        "solve_budget_note": "information, not a hold: the gate admits an attempt while spend plus the attempt "
                             "reserve is within the solve budget, so the last admitted attempt can overshoot it "
                             "(sol_batch_controls; the owner accepted that); only the approved cap holds "
                             "(section 12; amendment 6 section 5)",
        "grading_usd": None if grading_usd is None else str(grading_usd), "grading_basis": approval.booking_basis,
        "grading_and_narrative_within_reserve": None if grading_usd is None
        else grading_usd + narrative <= run.grading_reserve_usd,
        "committed_usd": None if committed is None else str(committed),
        "committed_within_ceiling": None if committed is None else committed <= run.ceiling_usd,
        "committed_rule": "solve + narrative allowance + grading, as the grade preflight counts them against the "
                          "one ceiling (each part on its own basis; never added for any other figure)",
        "stage_readout": None,
    }
    if readout is not None:
        result["stage_readout"] = [stage for stage in (readout.get("summary") or {}).get("stages") or []
                                   if isinstance(stage, dict) and stage.get("stage") == experiment_id]
    return result


def _money_holds(runs: dict[str, dict[str, Any]]) -> list[str]:
    """Holds on money: the controls records' spend does not add up, or committed spend is above the approved cap.

    Solve spend above the solve budget is reported, not held: section 12 and
    amendment 6 section 5 approve the cap and how it is made up, and the
    admission gate lets the last admitted attempt overshoot the solve budget
    (sol_batch_controls; the owner accepted that).
    """
    holds = []
    for experiment_id, figures in runs.items():
        solve = figures["solve"] or {}
        for problem in solve.get("problems") or []:
            holds.append(f"{experiment_id}: the controls records' solve spend does not add up: {problem}")
        if figures["committed_within_ceiling"] is False:
            holds.append(f"{experiment_id}: committed {figures['committed_usd']} is above the approved cap "
                         f"{figures['ceiling_usd']}: stop and ask (section 12)")
    return holds


def _print_table(title: str, rows: list[dict], columns: list[str]) -> None:
    P2._print_table(title, rows, columns)


def _report(document: dict) -> None:
    print(f"P2b readout ({document['mode']} mode); tree {document['provenance']['tree_sha']}")
    order = document["frozen_order"]
    print(f"frozen order: {len(order['panel'])} panel + {len(order['extension'])} extension = "
          f"{len(order['panel']) + len(order['extension'])}; extension ordered task ids sha256 "
          f"{EXTENSION_SHA256[:8]}..., newline sha256 {EXTENSION_NEWLINE_SHA256[:8]}...")
    integrity = document["p2_integrity"]
    recomputed = integrity["recomputed"]
    record = integrity["record"]
    print(f"P2 integrity: recomputed n {recomputed['n']}, mean {recomputed['mean']} ({recomputed['mean_exact']}), "
          f"LB {recomputed['lb']} ({recomputed['lb_exact']}): matches amendment 6 section 2; P2 record: "
          + ("not given" if record is None else
             f"matches (statistic, per-task deltas, exclusions, decision gray, all seven inputs); the committed "
             f"record: {record['is_the_committed_record']}"))
    gates = document["gates"]
    print(f"one grader ({', '.join(gates['one_grader']['grades'])}): {gates['one_grader']['one_grader']} "
          f"{gates['one_grader']['problems']}")
    print(f"controls conditions (section 3): {gates['controls_conditions'] or 'as registered'}")
    for experiment_id, legs in gates["controls_records"].items():
        print(f"controls records (section 13), {experiment_id}: {legs['legs']} leg(s) from the first, in order; "
              f"{legs['admitted_attempts']} admitted attempts; every attempted task has a row: "
              f"{legs['every_attempted_task_has_a_row']}; the stage readout's measures agree: "
              f"{legs['stage_readout_measures_agree']}")
    if gates["placement"]:
        placed = [(item["experiment_id"], item["run_id"]) for item in gates["placement"]]
        print(f"placements (section 6, not attempts): {placed}")
    columns = ["k", "part", "task_id", "class_astra", "class_sol", "delta"]
    if document["mode"] == "full":
        columns = ["k", "part", "task_id", "astra", "sol_ctl", "astra_minus_ctl", "class_astra", "class_sol"]
        if document["secondary"] is not None:
            columns += ["november", "november_part", "astra_minus_november"]
    _print_table("per task, frozen order (the panel, then the extension)", document["per_task"], columns)
    for stops in document["stop_rules"]:
        _print_table(f"section 11, {stops['experiment_id']}",
                     [{**rule, "observed": json.dumps(P2._clean(rule["observed"]), sort_keys=True)[:90]}
                      for rule in stops["table"]], ["rule", "observed", "triggered", "scope", "readout", "action"])
    windows = document["content_filter_windows"]
    print(f"\ncontent filter: {windows['rule_reads']}")
    for model in ("astra", "sol"):
        figure = windows.get(model)
        if figure is not None:
            print(f"   {model}, every 25-task window of the 45 (reported, not read): max {figure['max_count']} "
                  f"at positions {figure.get('first_window_at_max')}; windows with 3 or more: "
                  f"{figure.get('windows_at_or_above_3')}")
    _print_table("money: each P2b run against its approved cap", list(document["money"]["runs"].values()),
                 ["experiment_id", "solve_usd", "solve_basis", "solve_within_solve_budget", "grading_usd",
                  "grading_basis", "committed_usd", "ceiling_usd", "committed_within_ceiling"])
    print("   solve spend against the solve budget is information, not a hold; only the approved cap holds "
          "(section 12; amendment 6 section 5)")
    print(f"\nwhole-plan USD 3,000 check: {document['ceiling_check']['status']}"
          f" ({document['ceiling_check'].get('reason') or document['ceiling_check']['total_usd']})")
    needed = document["needed_extension_mean"]
    print(f"\n== information only (amendment 6 section 3): the cumulative mean reaches +3 when the extension's "
          f"mean is at least {needed['if_25']['two_dp']} ({needed['if_25']['exact']}) with all 25 judged for both")
    if document["mode"] == "check":
        for label, counts in document["classes"].items():
            print(f"{label} classes (no score in check mode): {counts}")
        print(f"Astra-vs-Sol comparison on the extension: {document['astra_vs_sol']}")
        for hold in document["holds"]:
            print(f"   HOLD: {hold}")
        for item in document["reported_not_held"]:
            print(f"   reported, not a hold: {item}")
        return
    if needed.get("actual") is not None:
        print(f"   with the {needed['actual']['extension_n']} extension tasks judged for both: at least "
              f"{needed['actual']['two_dp']}; the extension's mean was {document['extension_only']['mean']}")
    cumulative = document["cumulative"]
    print(f"\n== cumulative (section 7, the panel then the extension): n {cumulative['n']}, mean {cumulative['mean']}, "
          f"LB {cumulative['lb']}")
    decision = document["decision"]
    print(f"== P2b (section 8): verdict {decision['verdict']}; outcome {decision['outcome']}")
    for name, value in decision["conditions"].items():
        print(f"   {name}: {value}")
    print(f"   held: {decision['conditions_held']}; failed: {decision['conditions_failed']}")
    for hold in decision["holds"]:
        print(f"   HOLD: {hold} (verdict beside it: {decision['verdict']})")
    for item in decision["reported_not_held"]:
        print(f"   reported, not a hold: {item}")
    extension = document["extension_only"]
    print(f"== information only: the extension alone: n {extension['n']}, mean {extension['mean']}, "
          f"LB {extension['lb']}")
    for label, figures in document["classes"].items():
        print(f"== {label}: fixed {figures['tasks']} {figures['fixed_denominator']}, judged-only "
              f"{figures['judged_only']} ({figures['judged']} judged); classes {figures['classes']}")
    print(f"== fixed-denominator difference (descriptive, no LB): extension "
          f"{document['fixed_denominator_difference']['extension']}, cumulative "
          f"{document['fixed_denominator_difference']['cumulative']}")
    secondary = document["secondary"]
    if secondary is not None:
        print(f"== secondary (Astra minus exp042, descriptive, decides nothing): n {secondary['n']}, mean "
              f"{secondary['mean']}, LB {secondary['lb']}; P2's panel drift beside it: "
              f"{secondary['p2_panel_drift'] or 'not reported (read from the committed P2 record only)'}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo-root", default=".")
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--prereg", required=True, help="docs/astra-preregistration.md")
    parser.add_argument("--p2-astra-grade", required=True)
    parser.add_argument("--p2-astra-stage-readout", required=True)
    parser.add_argument("--p2-astra-controls", action="append", default=[], required=True)
    parser.add_argument("--p2-sol-grade", required=True)
    parser.add_argument("--p2-sol-stage-readout", required=True)
    parser.add_argument("--p2-sol-controls", action="append", default=[], required=True)
    parser.add_argument("--p2-readout", default=None, help="the committed P2 record's p2_readout.json")
    parser.add_argument("--astra-grade", default=None)
    parser.add_argument("--astra-stage-readout", default=None)
    parser.add_argument("--astra-controls", action="append", default=[])
    parser.add_argument("--sol-grade", default=None)
    parser.add_argument("--sol-stage-readout", default=None)
    parser.add_argument("--sol-controls", action="append", default=[])
    parser.add_argument("--journals", nargs=3, action="append", default=[], metavar=("EXPERIMENT_ID", "CONFIG", "DIR"))
    parser.add_argument("--resolve-unclassified", nargs=3, action="append", default=[],
                        metavar=("EXPERIMENT_ID", "TASK_ID", "LOG_LINE"))
    parser.add_argument("--placement", nargs=2, action="append", default=[], metavar=("EXPERIMENT_ID", "RUN_ID"),
                        help="a dispatch placed outside Azure (section 6: not an attempt)")
    parser.add_argument("--plan-cost", nargs=3, action="append", default=[], metavar=("LABEL", "BASIS", "USD"))
    parser.add_argument("--add-bases-for-ceiling-check", action="store_true",
                        help="the owner's decision that the --plan-cost bases may be added for the USD 3,000 check")
    parser.add_argument("--november-with-retry", default=None)
    parser.add_argument("--november-grade", action="append", default=[])
    args = parser.parse_args(argv)

    if bool(args.astra_grade) != bool(args.astra_stage_readout):
        parser.error("exp050's grade and stage readout come together: --astra-grade and --astra-stage-readout")
    sol_inputs = [args.sol_grade, args.sol_stage_readout, args.sol_controls or None]
    if any(sol_inputs) and not all(sol_inputs):
        parser.error("exp051's inputs come together: --sol-grade, --sol-stage-readout and --sol-controls")
    full = all(sol_inputs)
    if full and not (args.astra_grade and args.astra_controls):
        parser.error("the full readout needs exp050's --astra-grade, --astra-stage-readout and --astra-controls")
    if bool(args.november_with_retry) != bool(args.november_grade):
        parser.error("November's inputs come together: --november-with-retry and --november-grade")
    if len({(experiment_id, config) for experiment_id, config, _d in args.journals}) != len(args.journals):
        parser.error("one --journals per (experiment, config)")
    if len({(experiment_id, task) for experiment_id, task, _l in args.resolve_unclassified}) != len(
            args.resolve_unclassified):
        parser.error("one --resolve-unclassified per (experiment, task)")
    if any(experiment_id not in EXPERIMENTS for experiment_id, _t, _l in args.resolve_unclassified):
        parser.error("--resolve-unclassified names one of " + ", ".join(EXPERIMENTS))
    if any(experiment_id not in (EXP_ASTRA, EXP_SOL) or not re.fullmatch(r"[0-9]+", run_id)
           for experiment_id, run_id in args.placement):
        parser.error(f"--placement names {EXP_ASTRA} or {EXP_SOL} and the dispatch's numeric run id")
    try:
        plan_costs = [(label, basis, Decimal(usd)) for label, basis, usd in args.plan_cost]
    except InvalidOperation:
        parser.error("--plan-cost USD is a number")
    if any(not amount.is_finite() or amount < 0 for _l, _b, amount in plan_costs):
        parser.error("--plan-cost USD is a non-negative number")

    repo_root = Path(args.repo_root)
    batch_root = (repo_root / "batch-runner").resolve()
    inputs = P2.Inputs()
    panel, extension = frozen_order(inputs.record("pre-registration", Path(args.prereg)).decode("utf-8"))
    order45 = panel + extension
    registered = registration()
    resolutions = {(experiment_id, task_id): citation for experiment_id, task_id, citation in args.resolve_unclassified}
    applied: list[dict] = []

    # 1-2. Each run's grade, stage readout and controls records; then P2's pairs as the P2 readout computes them.
    grades: dict[str, dict] = {}
    identities: dict[str, dict] = {}
    rows: dict[str, dict[str, Row]] = {}
    readouts: dict[str, dict | None] = {EXP_ASTRA: None, EXP_SOL: None}
    records: dict[str, list[dict]] = {}
    attempts: dict[str, list[dict]] = {}
    conditions: list[str] = []
    given = {EXP048: (args.p2_astra_grade, args.p2_astra_stage_readout, args.p2_astra_controls, panel, "panel"),
             EXP049: (args.p2_sol_grade, args.p2_sol_stage_readout, args.p2_sol_controls, panel, "panel"),
             EXP_ASTRA: (args.astra_grade, args.astra_stage_readout, args.astra_controls, extension, "extension"),
             EXP_SOL: (args.sol_grade, args.sol_stage_readout, args.sol_controls, extension, "extension")}
    for experiment_id, (grade_path, readout_path, control_paths, order, what) in given.items():
        if grade_path:
            grades[experiment_id] = inputs.json(f"{experiment_id[:6]} primary grade", Path(grade_path))
            grade_rows, identities[experiment_id] = grade_identity(grades[experiment_id], Path(grade_path),
                                                                   experiment_id, order, what)
            readout = inputs.json(f"{experiment_id[:6]} stage readout", Path(readout_path))
            readouts[experiment_id] = readout
            staged = stage_identity(readout, experiment_id, order, what, grades[experiment_id], grade_rows)
            staged, applied_here = P2.resolve_unclassified(staged, experiment_id, resolutions)
            applied += applied_here
            rows[experiment_id] = _merge(grade_rows, staged)
        if control_paths:
            records[experiment_id] = [inputs.json(f"{experiment_id[:6]} controls record", Path(path))
                                      for path in control_paths]
            attempts[experiment_id], problems = load_controls(experiment_id, records[experiment_id], order)
            conditions += problems
    if set(resolutions) - {(item["experiment_id"], item["task_id"]) for item in applied}:
        parser.error("--resolve-unclassified names a row that was not read")
    # Section 13: the controls records given are the whole run, where the grade and stage readout can show it.
    measures_checked = {}
    for experiment_id in EXPERIMENTS:
        if experiment_id in records and experiment_id in rows:
            controls_cover(experiment_id, rows[experiment_id], attempts[experiment_id])
        if experiment_id in records and readouts.get(experiment_id) is not None:
            measures_checked[experiment_id] = measures_agree(experiment_id, readouts[experiment_id],
                                                             attempts[experiment_id])

    reroutes = {experiment_id: P2.reroute_tasks(attempts.get(experiment_id, [])) for experiment_id in EXPERIMENTS}
    excluded = {experiment_id: reroutes[experiment_id][0] for experiment_id in EXPERIMENTS}
    unverifiable = {experiment_id: reroutes[experiment_id][1] for experiment_id in EXPERIMENTS}
    p2_excluded = excluded[EXP048] | excluded[EXP049]
    p2_pairs = P2.pairs(rows[EXP048], rows[EXP049], panel, p2_excluded)

    record = record_sha = None
    if args.p2_readout:
        record_bytes = inputs.record("P2 record", Path(args.p2_readout))
        record_sha = hashlib.sha256(record_bytes).hexdigest()
        record = json.loads(record_bytes.decode("utf-8"))
    p2_stat = P2.statistic(p2_pairs)
    integrity = p2_integrity(p2_pairs, p2_stat, panel, {EXP048: sorted(excluded[EXP048]),
                                                        EXP049: sorted(excluded[EXP049])},
                             record, record_sha, inputs.files)

    # November (section 5), descriptive.
    nov = None
    if args.november_with_retry:
        with_retry_bytes = inputs.record("November with_retry.json", Path(args.november_with_retry))
        if hashlib.sha256(with_retry_bytes).hexdigest() != WITH_RETRY_SHA256:
            _refuse("with_retry.json is not the committed Sol 220 readout (sha256 2b8ed497...)")
        part_grades: dict[str, dict] = {}
        for path in args.november_grade:
            grade = inputs.json("November part grade", Path(path))
            if grade.get("experiment_id") in part_grades:
                parser.error(f"two --november-grade files grade {grade.get('experiment_id')}")
            part_grades[grade.get("experiment_id")] = grade
        nov = november(json.loads(with_retry_bytes.decode("utf-8")), part_grades, order45)

    # Gates: one grader over every primary grade read, section 3's held conditions, timestamps.
    one = P2._one_grader({experiment_id: P2._identity(experiment_id, grades[experiment_id], batch_root)
                          for experiment_id in EXPERIMENTS if experiment_id in grades})
    placement = [{"experiment_id": experiment_id, "run_id": run_id, "class": "placement",
                  "counted_as_attempt": False,
                  "note": "section 6: the job never reached the model; not an attempt, $0 reroll"}
                 for experiment_id, run_id in args.placement]
    gates = {"registration": registered, "one_grader": one, "grades": identities,
             "controls_conditions": conditions,
             "controls_records": {experiment_id: {
                 "legs": len(records[experiment_id]), "admitted_attempts": len(attempts[experiment_id]),
                 "every_attempted_task_has_a_row": True if experiment_id in rows else None,
                 "stage_readout_measures_agree": None if measures_checked.get(experiment_id) is None else True}
                 for experiment_id in EXPERIMENTS if experiment_id in records},
             "timestamps": P2._timestamps(grades, records), "unclassified_resolutions": applied,
             "placement": placement}

    # Section 11 for P2b: exp050 under every Astra rule; exp051 under the either-model rules.
    resolved = {experiment_id: {item["task_id"] for item in applied if item["experiment_id"] == experiment_id}
                for experiment_id in EXPERIMENTS}
    stops = []
    for experiment_id, is_astra in ((EXP_ASTRA, True), (EXP_SOL, False)):
        if experiment_id in records or experiment_id in rows:
            stops.append(stop_rules(experiment_id, rows.get(experiment_id), attempts.get(experiment_id, []),
                                    readouts.get(experiment_id), resolved[experiment_id], excluded[experiment_id],
                                    unverifiable[experiment_id], is_astra, experiment_id in records))
    windows: dict[str, Any] = {
        "rule_reads": "each extension run's own 25 tasks (amendment 6 section 5: \"3 or more in any later 25-task "
                      "window\", either model; P2 read the panel's 20); the windows over the 45 are reported, "
                      "not read",
        "astra": None, "sol": None}
    for label, (p2_run, ext_run) in (("astra", ASTRA_RUNS), ("sol", SOL_RUNS)):
        if ext_run in rows:
            windows[label] = content_filter_windows([(task, rows[p2_run][task].cls) for task in panel]
                                                    + [(task, rows[ext_run][task].cls) for task in extension])

    # Money (amendment 6 section 5; section 12), never summed across bases except the one ceiling.
    entries = []
    for experiment_id, config_name, directory in args.journals:
        for path in sorted(Path(directory).glob("run-*.combined_usd.jsonl")):
            inputs.record(f"journal {experiment_id} {config_name}", path)
        entries.append((experiment_id, config_name, Path(directory)))
    journals = P2.money(entries)
    runs_money = {experiment_id: _run_money(experiment_id,
                                            solve_spend(experiment_id, records[experiment_id])
                                            if experiment_id in records else None,
                                            journals, readouts.get(experiment_id))
                  for experiment_id in (EXP_ASTRA, EXP_SOL)
                  if experiment_id in records or any(item["experiment_id"] == experiment_id
                                                     for item in journals["grades"])}
    ceiling = P2.projection_check(plan_costs, args.add_bases_for_ceiling_check)

    # Holds (sections 6, 11 and 12): each printed beside the verdict. Section 11's rules hold only where their
    # scope is the readout (the P2 readout's _holds); the next-stage and H2 rules are reported beside it.
    holds = []
    reported: list[str] = []
    for model_stops in stops:
        for rule in model_stops["table"]:
            if rule["triggered"] and rule["scope"] == READOUT_SCOPE:
                holds.append(f"{model_stops['experiment_id']}: {rule['rule']}: {HOLD} "
                             f"({rule['section']}: {rule['action']})")
            elif rule["triggered"]:
                reported.append(f"{model_stops['experiment_id']}: {rule['rule']}: triggered, scope {rule['scope']} "
                                f"({rule['section']}: {rule['action']}; before P3, if P3 runs)")
        # Only against records given: with none, every self-reported task would differ from nothing.
        mismatch = model_stops["figures"].get("self_report_vs_controls_over_0_01")
        if mismatch and model_stops["experiment_id"] in records:
            holds.append(f"{model_stops['experiment_id']}: the stage readout's booked solve and the controls records "
                         f"differ by more than USD 0.01 on {len(mismatch)} task(s) "
                         f"({', '.join(task[:8] for task in sorted(mismatch))}): the records may not be the whole "
                         f"run; {HOLD} (section 13)")
    for experiment_id in EXPERIMENTS:
        unresolved = sorted(task for task, row in rows.get(experiment_id, {}).items() if row.cls == "unclassified")
        if unresolved:
            holds.append(f"{experiment_id}: unclassified rows left unresolved ({', '.join(t[:8] for t in unresolved)})"
                         f": counted as model-side; {HOLD} (section 6)")
    if not one["one_grader"]:
        holds.append("the primary grades are not one grader (section 5: the same judge config in the same window): "
                     + "; ".join(one["problems"]))
    if conditions:
        holds.append("a solve run's controls header breaks section 3's held conditions: " + "; ".join(conditions))
    holds += _money_holds(runs_money)
    if ceiling["status"] == "above":
        holds.append("the plan's real cost is above the USD 3,000 whole-plan ceiling: stop and ask (section 12)")

    needed: dict[str, Any] = {
        "note": "information only (amendment 6 section 3): the extension mean at which the cumulative mean is "
                "exactly +3 pp, from P2's pairs; not a rule",
        "if_25": {"exact": P2._exact(needed_extension_mean(p2_pairs, EXTENSION_SIZE)),
                  "two_dp": P2.two_dp(needed_extension_mean(p2_pairs, EXTENSION_SIZE))},
        "actual": None}
    document: dict[str, Any] = {
        "schema": "astra-p2b-readout-v1",
        "mode": "full" if full else "check",
        "frozen_order": {"panel": panel, "extension": extension, "panel_ordered_task_ids_sha256": P2.PANEL_SHA256,
                         "extension_ordered_task_ids_sha256": EXTENSION_SHA256,
                         "extension_newline_sha256": EXTENSION_NEWLINE_SHA256},
        "p2_integrity": integrity,
        "gates": gates,
        "stop_rules": stops,
        "content_filter_windows": windows,
        "money": {"runs": runs_money, "journals": journals},
        "ceiling_check": ceiling,
        "needed_extension_mean": needed,
        "caveats": CAVEATS,
    }
    excluded_all = set().union(*excluded.values())
    if not full:
        astra_seen = {**rows.get(EXP048, {}), **rows.get(EXP_ASTRA, {})}
        sol_seen = {**rows.get(EXP049, {}), **rows.get(EXP_SOL, {})}
        document["per_task"] = _per_task(panel, extension, astra_seen, sol_seen,
                                         {task for task, _delta in p2_pairs}, excluded_all, None, set(), scores=False)
        document["holds"] = holds
        document["reported_not_held"] = reported
        # Class counts only (no score, no denominator) for an extension run already graded.
        document["classes"] = {experiment_id: P2._class_counts(rows[experiment_id])
                               for experiment_id in (EXP_ASTRA, EXP_SOL) if experiment_id in rows}
        document["november"] = None if nov is None else {
            "mapped": len(nov), "parts": dict(sorted(Counter(part for part, _row in nov.values()).items())),
            "note": "mapping checked; no November score is printed in check mode"}
        document["astra_vs_sol"] = ("not computed in check mode: the full readout needs exp050's and exp051's grades, "
                                    "stage readouts and controls records")
    else:
        astra = {**rows[EXP048], **rows[EXP_ASTRA]}
        sol = {**rows[EXP049], **rows[EXP_SOL]}
        azure = {task for task in order45
                 if astra[task].cls in AZURE_SIDE_CLASSES or sol[task].cls in AZURE_SIDE_CLASSES}
        cumulative_pairs = P2.pairs(astra, sol, order45, excluded_all | azure)
        if [pair for pair in cumulative_pairs if pair[0] in set(panel)] != p2_pairs:
            _refuse("the cumulative pairs do not start with P2's pairs")
        extension_pairs = [pair for pair in cumulative_pairs if pair[0] in set(extension)]
        cumulative = P2.statistic(cumulative_pairs)
        extension_only = P2.statistic(extension_pairs)
        decision = p2b_decision(cumulative["_mean"], cumulative["_lb"], holds, reported)
        if extension_pairs:
            value = needed_extension_mean(p2_pairs, len(extension_pairs))
            needed["actual"] = {"extension_n": len(extension_pairs), "exact": P2._exact(value),
                                "two_dp": P2.two_dp(value),
                                "extension_mean_at_least_that": extension_only["_mean"] >= value}
        astra_ext = rows[EXP_ASTRA]
        sol_ext = rows[EXP_SOL]
        classes = {EXP_ASTRA: _classes(astra_ext), EXP_SOL: _classes(sol_ext),
                   "astra, cumulative 45": _classes(astra), "sol, cumulative 45": _classes(sol)}
        secondary = None
        astra_excluded = excluded[EXP048] | excluded[EXP_ASTRA]
        if nov is not None:
            secondary = {**_public(P2.statistic(P2.pairs(astra, {t: row for t, (_p, row) in nov.items()}, order45,
                                                         astra_excluded))),
                         "note": "descriptive, decides nothing; it contains judge drift and grader-code change "
                                 "since November (section 5)",
                         "p2_panel_drift": None if integrity["record"] is None else integrity["record"]["drift_mean"]}
        document.update(
            per_task=_per_task(panel, extension, astra, sol, {task for task, _delta in cumulative_pairs},
                               excluded_all, nov, astra_excluded, scores=True),
            cumulative=_public(cumulative),
            decision=decision,
            extension_only={**_public(extension_only), "note": "information only; P2b decides on the cumulative 45"},
            excluded_from_every_delta={experiment_id: sorted(excluded[experiment_id]) for experiment_id in EXPERIMENTS},
            classes={label: {key: value for key, value in figures.items() if not key.startswith("_")}
                     for label, figures in classes.items()},
            fixed_denominator_difference={
                "extension": P2.two_dp(classes[EXP_ASTRA]["_fixed"] - classes[EXP_SOL]["_fixed"]),
                "extension_exact": P2._exact(classes[EXP_ASTRA]["_fixed"] - classes[EXP_SOL]["_fixed"]),
                "cumulative": P2.two_dp(classes["astra, cumulative 45"]["_fixed"]
                                        - classes["sol, cumulative 45"]["_fixed"]),
                "cumulative_exact": P2._exact(classes["astra, cumulative 45"]["_fixed"]
                                              - classes["sol, cumulative 45"]["_fixed"]),
                "note": "descriptive, no LB"},
            azure_side_rows={label: [{"task_id": task, "class": row.cls, "error_category": row.error_category,
                                      "fixed_denominator": "0", "judged_only": "excluded until P4"}
                                     for task, row in model_rows.items() if row.cls in AZURE_SIDE_CLASSES]
                             for label, model_rows in (("astra", astra), ("sol", sol))},
            secondary=secondary,
        )

    script = Path(__file__).resolve()
    document["provenance"] = {
        "tree_sha": P2._tree_sha(repo_root),
        "argv": list(sys.argv[1:] if argv is None else argv),
        "script_sha256": P2._sha256(script),
        "astra_p2_readout_sha256": P2._sha256(REPO_ROOT / "scripts" / "astra_p2_readout.py"),
        "sol_stage_readout_sha256": P2._sha256(REPO_ROOT / "scripts" / "sol_stage_readout.py"),
        # The registry modules the gates and money read: tree_sha cannot see an uncommitted edit.
        "modules_sha256": {rel: P2._sha256(REPO_ROOT / rel) for rel in REGISTRY_MODULES},
        "inputs": inputs.files,
        "python": sys.version.split()[0],
        "statistic": {"seed": SEED, "resamples": RESAMPLES, "lb_index": LB_INDEX,
                      "rng": "a fresh random.Random(20261217) per statistic (scripts/astra_p2_readout.py's "
                             "bootstrap_lb)"},
    }
    document = P2._clean(document)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "p2b_readout.json").write_text(json.dumps(document, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    _report(document)
    return 0


if __name__ == "__main__":
    sys.exit(main())
