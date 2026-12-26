#!/usr/bin/env python3
"""Model-free readout of one Sol stage, or the union of several, for the next owner decision.

Joins three published records that no single file holds together: the grade
JSON (scores, selection outcomes, grading time), the stage's self_report.json
(solve status, error category, latency, booked solve USD, deliverable names)
and the committed combined USD journals (grading USD per task). It changes no
grade and no headline: judged-only is step 8's avg_score_pct rule (the tasks
whose grade row has no error), as aggregate-grades.mjs shows it.

    python scripts/sol_stage_readout.py \\
        --stage exp037_sol_first25 data/grades/<exp037 grade>.json <self_report.json> \\
        [--stage exp038_sol_rest195 ...] --remaining-from exp038_sol_rest195 [--json out.json]

    python scripts/sol_stage_readout.py --denominator 220 \\
        --stage exp037_sol_first25 ... --stage exp039_sol_next98 ... --stage exp040_sol_last97 ... \\
        --stage exp041_sol_retry10 <grade> <self_report.json> --retry-stage exp041_sol_retry10

Each stage is a run registered in sol_batch_controls.RUNS, read from its
final grade (run_status "final", the stage's own experiment id) and the
self_report.json of the revision that grade names; the two must list the
same tasks in the same order, and that list must be the registered one. A
grade that judged anything needs its journals: a journals directory holding
none refuses, and so does one without the journal of the run that wrote the
grade (runner_evidence.observation's run id and attempt, the journal
sol_batch_grading.check_grade_writers requires on main), since that run's
grading would drop out of every figure.

Every task counts once on the fixed denominator (the stage's task count, or
220 for the union); a task the judge never saw counts 0 and is labelled by
why, with the cause table in batch-runner/scripts/merge_parity_regrade.py.

A task whose last attempt the Sol harness refused before it started
(``usd_gate``: usd_ceiling_reached; ``sol_gate``: the context-window or
ledger check) still counts 0 on its stage's denominator, but it is left out
of every per-task cost and time figure and of the projection's sample. A
``usd_gate`` task is listed as moved: it belongs on the next stage's list. In
a union, a later stage's row for that task replaces the refused one; any
other repeat refuses, except where ``--retry-stage`` allows it (below).
``sol_gate`` tasks count with infrastructure for R2.

``--retry-stage <id>`` (repeatable) names a stage that solved and graded
again tasks earlier stages lost. It must also be passed with ``--stage``,
after the stages it retries. A retry stage's row replaces an earlier
stage's row for the same task only when that earlier row is an
``infrastructure`` or ``unclassified_failure`` zero (the cause table's
INFRASTRUCTURE and UNCLASSIFIED categories: provider- or runner-side
faults, and failures that name no cause), or a timeout that
``docs/astra-lost-tasks.json`` gives to Azure (below). A retry over any
other row (a judged task, a content-filter, grader-side, other timeout or
model zero) refuses, and so does a retry-stage task that replaced nothing.
A retry stage does not take the USD-gate rule: its row over an earlier
``usd_gate`` (or ``sol_gate``) zero refuses; register a later ordinary stage
for those. Each replacement is listed under
``retried_after_infrastructure_or_unclassified_zero`` with the stage and
cause it replaced. The replaced row leaves the scores and every per-task
figure (``solve_per_task_*`` and the projection's ``attempted_sample``,
``time`` and ``file_habits``), but its money stays in its own stage's
record and in its basis's ``solve`` and ``grading``, as a refused row's
does: a per-task figure times the task count need not add up to the
stage money beside it. A retry row that
itself ended at the USD gate stays a 0, labelled not attempted, and is not
listed as moved: no later stage is registered to take it. Without
``--retry-stage`` the output carries no such key.

Money booked on different bases (sol_batch_controls.BOOKING_BASES) is not
one unit. With every stage on one basis, ``usd`` gives it as
``booking_basis`` and the sums as before. With several, ``usd`` sums
nothing across them: its ``booking_basis`` and every money figure are null,
and ``usd.by_basis`` gives each basis its stages and their own figures.
``stages`` is unchanged. A projection over stages on several bases refuses.

``--remaining-from <id>`` projects the next stage from that experiment's
registered task list (batch-runner/experiments/<id>.yaml) plus the tasks the
gate moved, with rubric items from the committed task catalogue. Or pass both
``--remaining-tasks`` and ``--remaining-items`` by hand. With neither, nothing
is projected and R3 and R4 print null: not evaluated. A projection needs a
sample: with no attempted task the solve projection and R3 print null, and
with no judged rubric item the grading projection and R4.

Grading USD per task is read from every journal in
data/grades/_combined_usd/<id>/, which holds every grading process of that
experiment: the right set for a stage's own grade, including its resume
chunks. After a regrade of the same experiment, pass the journals of the grade
being read with ``--journals-dir <id> <dir>``. Each journal's total is
sol_batch_grading.journal_spend's, the figure the grade preflight counts, and
its open line must name the stage and its config; what its lines do not place
on a task is reported as unattributed. ``stages`` sets each stage's solve
spend, narrative allowance and grading against the ceiling its two registry
entries approve, as the grade preflight's "committed" line does: the solve
spend is sol_batch_controls.solve_spend_usd over the stage's published rows
(the run's prior-lineage spend, every booked row including those the gate
refused on a retry, and its lost bookings for the graded revision), and the
grading is every journal read. With the experiment's whole journal directory
that is the preflight's figure for the next grade of the stage.

A stage may be a Sol or a gpt-6-astra run (its registry entry's model
profile); a union of stages of different models refuses. An Astra stage's
solve books on astra_list_20261216 while its grading journals book on
tenant_observed_20261126 (its sol_batch_grading twin's basis, which is what
the journals are checked against): ``usd`` then gives ``booking_basis``
null and ``by_basis`` each side's figures on its own basis, never a sum,
and a projection names the basis of each side. Minutes per relay leg are
the ``--remaining-from`` YAML's ``execution.wall_timeout``, else the
smallest of the stages' registered watchdogs (170 for every run so far).

``--measures`` (on by itself when any stage is not a Sol stage) adds a
``measures`` key with the outcome classes of docs/astra-preregistration.md
section 6, every one it can emit (``timeout`` there includes
``task_deadline_exhausted``; ``unclassified`` is the cause table's
``unclassified_failure``, ``turn_failed`` or ``execution_error``, reported
apart and resolved by hand from the parent job log
(``docs/astra-lost-tasks.json``, below); ``model_side`` is
content_filter + timeout + model_other; the shared cause table does not
change) and, from the ``--controls-record EXPERIMENT_ID PATH`` files passed
(each relay leg's sol_batch_controls_condition_a.json; passing one implies
``--measures``), tokens per task by meter (the parent thread's: sub-agent
threads report to no row, so ``sub_agents`` names the tasks that had any),
the long-context share, the largest request input, the timeout share of
attempts and the model/rerouted counts. Without it the output is what it was
before.

``docs/astra-lost-tasks.json`` holds what the job log said about a failure
whose run recorded no cause (section 6 of the pre-registration), or that ended
on a timeout which was not our own limit: the GitHub run, the line, and a
verdict. A stage's entries are printed under ``looked_up``, so its record holds
each line a resolution rests on, and an entry whose row is not that failure
refuses. ``azure_fault`` and ``not_azure`` leave the row's cause as it is;
``scripts/compose_full220.py`` reads them. ``azure_timeout`` (amendment 13)
is a request to Azure that timed out before the run's own limit
(``execution.timeout``), on "request timed out", which step 2 files under
``timeout`` like that limit, or on HTTP 408. Such a row becomes an
``azure_timeout`` zero: counted with infrastructure for R2, ``azure_side`` in
the measures. A timeout is never Azure's by its category alone.

docs/astra62-preregistration.md section 5 goes by what the log says, whatever
word step 2 filed the failure under. So for a gpt-6.2-astra run, for
exp063_sol_marked6 (docs/astra-preregistration-amendment-17.md) and for no
other, ``azure_fault`` also fits a row filed as ``timeout`` or
``permission_error``: an HTTP 504 whose text says "timed out" is one. And
``our_setup`` is Azure refusing our settings or our sign-in: HTTP 400, 401,
403 or 404. No run records that: step 2 files it as a failure without a
cause, or as ``permission_error`` when the reply says "permission denied".
Each such row becomes an ``infrastructure`` zero, which a retry may take.
Without an entry the output carries no such key.

``one_grader`` holds when every stage was graded by this tree's grader source
closure with its own config (the grade's grader_source_hash equals step 8's
hash recomputed here for that stage's registered config), the stages' configs
carry the same template blocks, and their grades name the same judge, prompt
version, rubric commit and renderer fingerprint. grader_source_hash hashes the
config file too, so two stages' raw hashes always differ. A grade made before
the grader closure or its config last changed reads as another grader here;
to compare it, run the readout on a checkout of its grading commit
(``--repo-root``).
"""

from __future__ import annotations

import argparse
import hashlib
import importlib
import importlib.util
import json
import math
import random
import re
import statistics
import sys
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]
BATCH_RUNNER = REPO_ROOT / "batch-runner"


def _load_causes():
    spec = importlib.util.spec_from_file_location(
        "_sol_stage_readout_causes", BATCH_RUNNER / "scripts" / "merge_parity_regrade.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


#: The cause table this readout shares with merge_parity_regrade.py.
CAUSES = _load_causes()
INFRASTRUCTURE = CAUSES.INFRASTRUCTURE
UNCLASSIFIED = CAUSES.UNCLASSIFIED
#: What the job log said about each failure whose run did not say whose it was, and the four verdicts.
LOST_TASKS = Path("docs/astra-lost-tasks.json")
AZURE_FAULT, AZURE_TIMEOUT, OUR_SETUP, NOT_AZURE = "azure_fault", "azure_timeout", "our_setup", "not_azure"
#: The zero_cause_of causes of those two category sets, and a timeout the list gives to Azure (amendment 13): the
#: only earlier rows a --retry-stage row may replace.
RETRY_REPLACES = frozenset({"infrastructure", "unclassified_failure", AZURE_TIMEOUT})
#: The faults section 6 of docs/astra-preregistration.md counts as Azure's. A line without one cannot be an
#: ``azure_fault``; a line with one may still be ``not_azure``, because Codex reports other endings in these words too.
#: "At capacity" is what Codex 0.147.0 prints for an HTTP 503 that says the server is overloaded, with no status.
AZURE_FAULTS = re.compile(r"status:? (?:5\d\d|429)\b|high demand|at capacity|rate limit|stream disconnected"
                          r"|transport error|error decoding response body", re.IGNORECASE)
#: The two messages amendment 13 adds to them. Step 2 files a row that ended on one as a timeout when the words "timed
#: out" are in it, as Azure's own text of an HTTP 408 may have them, and as a failure without a cause when they are not.
AZURE_TIMEOUTS = ("the Codex turn failed: request timed out", "the Codex turn failed: unexpected status 408 ")
#: Azure refused our settings or our sign-in. Codex 0.147.0 names the status for HTTP 401, 403 and 404. For HTTP 400 it
#: prints the reply's own text and no status. A 400 for a conversation that no longer fits, for the content filter, or
#: for a prompt that breaks a usage policy, is about the task or the answer and not about our settings.
SETUP_REFUSALS = re.compile(r"the Codex turn failed: (?:unexpected status (?:400|401|403|404)\b|\{\s*\"error\"\s*:)")
NOT_THE_SETUP = re.compile(r"context_length_exceeded|context window|content_filter|content management policy"
                           r"|invalid_prompt|usage polic(?:y|ies)", re.IGNORECASE)
#: The run of another model that takes docs/astra62-preregistration.md's rules for a lost task
#: (docs/astra-preregistration-amendment-17.md, section 5).
ALSO_BY_THE_LOG = frozenset({"exp063_sol_marked6"})
DOCUMENT_EXTENSIONS = frozenset({".pdf", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".csv", ".md", ".txt",
                                 ".html", ".htm", ".json", ".eml", ".msg", ".zip"})
EMAIL_EXTENSIONS = frozenset({".eml", ".msg"})
HELPER_EXTENSIONS = frozenset({".py", ".js", ".sh", ".ipynb", ".r", ".ts"})
IMAGE_EXTENSIONS = frozenset({".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"})
#: grade-run.yml's GRADER_TIME_BUDGET_SEC and step 2's per-leg watchdog.
CHUNK_SECONDS = 20280
LEG_MINUTES = 170
MAX_LEGS = MAX_CHUNKS = 11
#: Pre-registered before exp037 ran (spec2/first25.md); a readout prints which hold.
RULES = {
    "R1": "no grader refusal (selection_error) among tasks that left files",
    "R2": "infrastructure (sol_gate refusals included) plus unclassified losses at most 2 of 25 (8%)",
    "R3": "projected solve legs for the remainder at most 9 of 11",
    "R4": "projected grading chunks for the remainder at most 9 of 11",
}
TASK_CATALOG = Path("batch-runner/experiments/execution_envelope/gdpval_task_catalog.json")
#: sol_batch_controls.SOL_MODEL: a stage record without a model is a Sol stage.
SOL_MODEL = "gpt-5.6-sol"


def _batch_runner_module(name: str):
    """A batch-runner module; their own imports need batch-runner on sys.path."""
    path = str(BATCH_RUNNER)
    if path not in sys.path:
        sys.path.append(path)
    return importlib.import_module(name)


def _ext(name: str) -> str:
    dot = name.rfind(".")
    return name[dot:].lower() if dot > name.rfind("/") else ""


def _stem(name: str) -> str:
    base = name.rsplit("/", 1)[-1]
    return base[: base.rfind(".")] if "." in base else base


def journal_usd_by_task(directory: Path) -> dict[str, Decimal]:
    """Grading USD each task's lines account for, over every journal in ``directory``."""
    spent: dict[str, Decimal] = defaultdict(Decimal)
    for path in sorted(directory.glob("run-*.combined_usd.jsonl")):
        for task, amount in _journal_lines_by_task(path).items():
            spent[task] += amount
    return dict(spent)


def _journal_lines_by_task(path: Path) -> dict[str, Decimal]:
    spent: dict[str, Decimal] = defaultdict(Decimal)
    owner: dict[str, str] = {}
    reserved: dict[str, Decimal] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        record = json.loads(line)
        if record.get("event") == "reserve":
            owner[record["ticket"]] = record.get("task_id") or "?"
            reserved[record["ticket"]] = Decimal(record["reserve_usd"])
        elif record.get("event") in ("settle", "abandon"):
            spent[owner.get(record.get("ticket"), "?")] += Decimal(record["spent_usd"])
            reserved.pop(record.get("ticket"), None)
    # Reservations that never concluded are spent too (sol_batch_grading._read_journal):
    # the request may have been served and billed after the process died.
    for ticket, amount in reserved.items():
        spent[owner.get(ticket, "?")] += amount
    return dict(spent)


def journal_usd(directory: Path, owner: tuple[str, str] | None = None, basis: str | None = None,
                ) -> tuple[dict[str, Decimal], Decimal, list[str]]:
    """Per-task grading USD, the USD no task line holds, and the journals read.

    Each journal's total is sol_batch_grading.journal_spend's: settled,
    abandoned and never-concluded reserves, or the close line's in-memory
    total when a conclusion's own line failed to write. A journal that
    function refuses refuses the readout, and so does one whose open line
    names another (experiment id, config name) than ``owner``, or, given a
    ``basis``, was booked on another basis or from other rates than that
    basis pins (sol_batch_grading._read_journal's check with an approval): its
    money would be reported under a basis it was not booked at.
    """
    grading = _batch_runner_module("sol_batch_grading")
    by_task: dict[str, Decimal] = defaultdict(Decimal)
    unattributed = Decimal(0)
    names: list[str] = []
    for path in sorted(directory.glob("run-*.combined_usd.jsonl")):
        try:
            total = grading.journal_spend(path)
        except grading.CombinedUsdRefused as refused:
            raise SystemExit(f"{path}: {refused.detail}") from None
        if owner is not None:
            opening = json.loads(path.read_text(encoding="utf-8").split("\n", 1)[0])
            opened_by = (opening.get("experiment_id"), opening.get("config_name"))
            if opened_by != owner:
                raise SystemExit(f"{path}: opened by {opened_by[0]} / {opened_by[1]}, not by {owner[0]} / {owner[1]}")
        if basis is not None:
            opening = json.loads(path.read_text(encoding="utf-8").split("\n", 1)[0])
            controls = _batch_runner_module("sol_batch_controls")
            booked_on = opening.get("booking_basis", controls.BASIS_LIST_LONG)
            if booked_on != basis:
                raise SystemExit(f"{path}: booked under {booked_on}, but its stage is registered on {basis}")
            sha = opening.get("booking_rates_sha256")
            if (sha is None and basis != controls.BASIS_LIST_LONG) or (
                    sha is not None and sha != controls.booking_source_sha256(basis)):
                raise SystemExit(f"{path}: booked from other rates than {basis} pins")
        lines = _journal_lines_by_task(path)
        placed = sum(lines.values(), Decimal(0))
        if placed > total:
            raise SystemExit(f"{path}: its task lines add to more than the journal spent")
        for task, amount in lines.items():
            by_task[task] += amount
        unattributed += total - placed
        names.append(path.name)
    return dict(by_task), unattributed, names


def grader_identity(experiment_id: str, grade: dict, batch_root: Path,
                    config_name: str | None = None) -> dict[str, Any]:
    """What marked a stage, in terms two stages with different configs can share.

    The config is the stage's Sol batch twin's in sol_batch_grading.APPROVALS,
    unless ``config_name`` names the one that marked the grade (a
    grading-only repeat such as exp037_panel_r2 or exp048_a63).
    """
    import yaml

    grading = _batch_runner_module("sol_batch_grading")
    configs = {approval.experiment_id: approval.config_name for approval in grading.APPROVALS
               if approval.solve_seed == grading.SOLVE_SEED_SOL_BATCH}
    judge = grade.get("judge") or {}
    identity: dict[str, Any] = {
        "stage": experiment_id,
        "config_name": configs.get(experiment_id) if config_name is None else config_name,
        "grader_source_hash": grade.get("grader_source_hash"),
        "this_tree_source_hash": None,
        "graded_by_this_tree": False,
        "template_blocks_sha256": None,
        "judge": {"model": judge.get("model"), "reasoning_effort": judge.get("reasoning_effort"),
                  "prompt_version": (grade.get("prompt") or {}).get("version"),
                  "rubric_commit": (grade.get("rubric") or {}).get("commit_sha")},
        "renderer_fingerprint": grade.get("renderer_fingerprint"),
    }
    if identity["config_name"] is None:
        return identity
    relative = f"grading_configs/{identity['config_name']}.yaml"
    config = yaml.safe_load((batch_root / relative).read_text(encoding="utf-8"))
    blocks = {block: config.get(block) for block in grading.TEMPLATE_BLOCKS}
    identity["template_blocks_sha256"] = hashlib.sha256(
        json.dumps(blocks, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()
    step8 = _batch_runner_module("step8_grade")
    identity["this_tree_source_hash"] = step8.compute_grader_source_hash(relative, config, batch_root=batch_root)
    identity["graded_by_this_tree"] = identity["this_tree_source_hash"] == identity["grader_source_hash"]
    return identity


def sol_batch_approval(experiment_id: str):
    """The stage's Sol batch twin in sol_batch_grading.APPROVALS, or None.

    Only the SOLVE_SEED_SOL_BATCH entry: a grading-only repeat of the same
    experiment (a run-ordinal approval) is another pair with its own ceiling.
    """
    grading = _batch_runner_module("sol_batch_grading")
    return next((entry for entry in grading.APPROVALS if entry.experiment_id == experiment_id
                 and entry.solve_seed == grading.SOLVE_SEED_SOL_BATCH), None)


def registered_money(experiment_id: str) -> dict[str, Decimal | None]:
    """The stage's approved ceiling and narrative allowance, as the two registries hold them."""
    controls = _batch_runner_module("sol_batch_controls")
    approval = sol_batch_approval(experiment_id)
    run = controls.registered_run(experiment_id)
    return {"ceiling_usd": None if approval is None else approval.ceiling_usd,
            "narrative_allowance_usd": None if run is None else run.narrative_allowance_usd}


def _stage_money(stages: list[dict]) -> list[dict[str, Any]]:
    """What each stage committed against its ceiling: solve, narrative allowance and grading."""
    money = []
    for record in stages:
        solve, grading = record["solve_usd"], record["grading_usd"]
        narrative = record["narrative_allowance_usd"] or Decimal(0)
        committed = solve + narrative + grading
        ceiling = record["ceiling_usd"]
        money.append({"stage": record["stage"], "ceiling_usd": None if ceiling is None else float(ceiling),
                      "solve_usd": round(float(solve), 2),
                      "prior_lineage_spend_usd": round(float(record["prior_lineage_spend_usd"]), 2),
                      "lost_booking_usd": round(float(record["lost_booking_usd"]), 2),
                      "narrative_allowance_usd": float(narrative),
                      "grading_usd": round(float(grading), 2), "committed_usd": round(float(committed), 2),
                      "left_under_ceiling_usd": None if ceiling is None else round(float(ceiling - committed), 2)})
    return money


def _stage_solve(experiment_id: str, report: dict, revision: str) -> tuple[Decimal, Decimal, dict[str, Decimal]]:
    """The stage's solve spend as the grade preflight counts it, its prior lineages, and its lost bookings."""
    controls = _batch_runner_module("sol_batch_controls")
    run = controls.registered_run(experiment_id)
    try:
        lost = controls.lost_bookings_for(run, revision)
        solve = controls.solve_spend_usd(report["task_results"], revision, run)
    except controls.SolBatchControlsRefused as refused:
        raise SystemExit(f"{experiment_id}: the grade preflight would refuse this solve spend ({refused})") from None
    return solve, run.prior_lineage_spend_usd, lost


def _check_stage(experiment_id: str, grade: dict, report: dict, grade_path: Path, report_path: Path) -> None:
    """Refuse a grade or a self_report.json that is not this registered stage's whole, final result."""
    controls = _batch_runner_module("sol_batch_controls")
    run = controls.registered_run(experiment_id)
    if run is None:
        raise SystemExit(f"{experiment_id} is not a Sol run registered in sol_batch_controls.RUNS")
    meta = report.get("meta") or {}
    if meta.get("experiment_id") != experiment_id:
        raise SystemExit(f"{report_path} is not {experiment_id}'s self_report.json")
    if grade.get("experiment_id") != experiment_id:
        raise SystemExit(f"{grade_path} is not a grade of {experiment_id}")
    if grade.get("run_status") != "final":
        raise SystemExit(f"{grade_path} is not a final grade (run_status {grade.get('run_status')!r}); "
                         "read a stage once its last grading chunk has committed")
    revision = grade.get("source_inference_revision")
    if not isinstance(revision, str) or len(revision) != 40 or any(c not in "0123456789abcdef" for c in revision):
        raise SystemExit(f"{grade_path} names no 40-hex source_inference_revision")
    ordered = meta.get("ordered_task_ids")
    if (not isinstance(ordered, list) or len(ordered) != run.task_count
            or controls.ordered_task_ids_sha256(ordered) != run.ordered_task_ids_sha256):
        raise SystemExit(f"{report_path} does not list {experiment_id}'s registered tasks")
    if [solved.get("task_id") for solved in report.get("task_results") or []] != ordered:
        raise SystemExit(f"{report_path}'s task_results are not its ordered_task_ids")
    if [task.get("task_id") for task in grade.get("tasks") or []] != ordered:
        raise SystemExit(f"{grade_path} does not grade the tasks of {report_path}, in their order")


def writer_journal(grade: dict, grade_path: Path) -> tuple[str, str, str]:
    """The run and attempt that wrote the grade, and the journal they opened, as check_grade_writers names it."""
    grading = _batch_runner_module("sol_batch_grading")
    evidence = grade.get("runner_evidence")
    observation = evidence.get("observation") if isinstance(evidence, dict) else None
    run_id = observation.get("run_id") if isinstance(observation, dict) else None
    attempt = observation.get("run_attempt") if isinstance(observation, dict) else None
    if (not isinstance(run_id, str) or not grading._RUN_ID.fullmatch(run_id)
            or not isinstance(attempt, str) or not grading._RUN_ATTEMPT.fullmatch(attempt)):
        raise SystemExit(f"{grade_path} names no grading run (runner_evidence.observation run_id and run_attempt)")
    return run_id, attempt, f"run-{run_id}-{attempt}.combined_usd.jsonl"


def _cause(marked: dict, solved: dict, entry: dict[str, str] | None = None) -> str:
    """Judged by step 8's own rule (a grade row with no error), or why the row is a zero.

    ``entry`` is what the job log said about it, if it was looked up. An
    ``azure_timeout`` or an ``our_setup`` there changes the shared table's
    answer, and so does an ``azure_fault`` on a row that step 2 filed under
    another word than "no cause" (``_check_lost_task`` says for which runs).
    """
    if not marked.get("error"):
        return "judged"
    if entry is not None and entry["verdict"] == AZURE_TIMEOUT:
        return AZURE_TIMEOUT
    if entry is not None and entry["verdict"] == OUR_SETUP:
        return "infrastructure"
    cause = CAUSES.zero_cause_of(marked.get("error"), (solved.get("observability") or {}).get("error_category"))
    if entry is not None and entry["verdict"] == AZURE_FAULT and cause in ("turn_timeout", "model_other"):
        return "infrastructure"
    return cause


def lost_tasks(repo_root: Path) -> dict[str, dict[str, dict[str, str]]]:
    """The looked-up failures by stage and task; {} in a tree without the list."""
    path = repo_root / LOST_TASKS
    if not path.is_file():
        return {}
    document = json.loads(path.read_text(encoding="utf-8"))
    if document.get("schema_version") != "astra-lost-tasks-v1":
        raise SystemExit(f"{path} is not an astra-lost-tasks-v1 list")
    looked_up: dict[str, dict[str, dict[str, str]]] = defaultdict(dict)
    for index, entry in enumerate(document["tasks"], start=1):
        check_entry(entry, f"{path} entry {index}")
        stage, task_id = entry["experiment_id"], entry["task_id"]
        if task_id in looked_up[stage]:
            raise SystemExit(f"{path} names {stage}'s {task_id} twice")
        looked_up[stage][task_id] = entry
    return dict(looked_up)


def check_entry(entry: dict[str, str], where: str) -> None:
    """Refuse an entry whose own log line does not support its verdict."""
    if (set(entry) != {"experiment_id", "task_id", "verdict", "run_id", "logged_at", "log_line"}
            or not all(isinstance(value, str) and value for value in entry.values())):
        raise SystemExit(f"{where} needs experiment_id, task_id, verdict, run_id, logged_at and log_line")
    stage, task_id, line = entry["experiment_id"], entry["task_id"], entry["log_line"]
    if not line.startswith(f"[sol-batch] {task_id[:8]} attempt ") or "✗" not in line:
        raise SystemExit(f"{where}: its log line is not {task_id}'s failure")
    if "://" in line:
        raise SystemExit(f"{where}: its log line holds an address, and the list is public")
    if entry["verdict"] not in (AZURE_FAULT, AZURE_TIMEOUT, OUR_SETUP, NOT_AZURE):
        raise SystemExit(f"{where}: its verdict is {entry['verdict']}, not {AZURE_FAULT}, {AZURE_TIMEOUT}, "
                         f"{OUR_SETUP} or {NOT_AZURE}")
    if entry["verdict"] == AZURE_FAULT and not AZURE_FAULTS.search(line):
        raise SystemExit(f"{where}: its log line names no fault that section 6 of the pre-registration counts as "
                         "Azure's")
    if entry["verdict"] == AZURE_TIMEOUT and not any(message in line for message in AZURE_TIMEOUTS):
        raise SystemExit(f"{where}: its log line does not end on \"request timed out\" or HTTP 408")
    if entry["verdict"] == OUR_SETUP:
        if not SETUP_REFUSALS.search(line) or NOT_THE_SETUP.search(line):
            raise SystemExit(f"{where}: its log line does not show that Azure refused our settings or our sign-in "
                             "(HTTP 400, 401, 403 or 404)")
        if not _goes_by_the_log(stage):
            raise SystemExit(f"{where}: {OUR_SETUP} is docs/astra62-preregistration.md's rule for "
                             f"gpt-6.2-astra, and {stage} is not a run of it")


def _goes_by_the_log(experiment_id: str) -> bool:
    """Whether docs/astra62-preregistration.md's rules for a lost task hold for this run."""
    controls = _batch_runner_module("sol_batch_controls")
    return (experiment_id in ALSO_BY_THE_LOG
            or getattr(controls.registered_run(experiment_id), "model", None) == controls.ASTRA62_MODEL)


def _check_lost_task(entry: dict[str, str], solved: dict | None, cause: str | None, own_limit: int) -> None:
    """Refuse a looked-up failure unless its row is that failure, in the same GitHub run and before our own limit."""
    where = f"{LOST_TASKS} names {entry['experiment_id']}'s {entry['task_id']}"
    if solved is None:
        raise SystemExit(f"{where}, which is not one of that stage's tasks")
    observability = solved.get("observability") or {}
    evidence = observability.get("runner_evidence") or {}
    row = cause
    if cause == "model_other" and solved.get("status") != "success":
        # The shared table's last word covers two kinds of failure as well as an answer without files.
        row = {"permission_error": "permission_error", None: "no_category"}.get(observability.get("error_category"),
                                                                                 cause)
    by_the_log = ("turn_timeout", "permission_error") if _goes_by_the_log(entry["experiment_id"]) else ()
    fits = {AZURE_FAULT: ("unclassified_failure", *by_the_log), OUR_SETUP: ("unclassified_failure", *by_the_log),
            # It moves no loss, so it may name every failure that only the log explains, whatever the run.
            NOT_AZURE: ("turn_timeout", "unclassified_failure", "permission_error", "no_category"),
            AZURE_TIMEOUT: ("turn_timeout" if "timed out" in entry["log_line"].lower() else "unclassified_failure",)}
    if row not in fits[entry["verdict"]]:
        raise SystemExit(f"{where} as {entry['verdict']}, and its row is {row}, not "
                         f"{' or '.join(fits[entry['verdict']])}")
    seconds = (solved.get("latency_ms") or 0) / 1000
    if entry["verdict"] == AZURE_TIMEOUT and not 0 < seconds < own_limit:
        raise SystemExit(f"{where}, and its turn ran {seconds:g} s: only one that ended before the run's own limit of "
                         f"{own_limit} s is Azure's")
    run_id = (evidence.get("observation") or {}).get("run_id")
    # A failure of step 2 itself leaves no word of the machine it ran on.
    if run_id != entry["run_id"] and not (row == "no_category" and run_id is None):
        raise SystemExit(f"{where} in run {entry['run_id']}, and its row is run {run_id}'s")


def own_limit_seconds(experiment_id: str, batch_root: Path) -> int:
    """The run's own limit for one turn: ``execution.timeout`` in its experiment file."""
    import yaml

    path = batch_root / "experiments" / f"{experiment_id}.yaml"
    return int(yaml.safe_load(path.read_text(encoding="utf-8"))["execution"]["timeout"])


def read_stage(experiment_id: str, grade_path: Path, report_path: Path, journals: Path,
               batch_root: Path | None = None) -> list[dict]:
    grade = json.loads(grade_path.read_text(encoding="utf-8"))
    report = json.loads(report_path.read_text(encoding="utf-8"))
    _check_stage(experiment_id, grade, report, grade_path, report_path)
    controls = _batch_runner_module("sol_batch_controls")
    run = controls.registered_run(experiment_id)
    graded = {task["task_id"]: task for task in grade["tasks"]}
    # Journals book on the twin approval's basis: the run's own for a Sol
    # stage, tenant_observed_20261126 for an Astra stage whose solve books
    # on astra_list_20261216.
    approval = sol_batch_approval(experiment_id)
    grading_basis = run.booking_basis if approval is None else approval.booking_basis
    grading_usd, unattributed, journal_names = journal_usd(journals, (experiment_id, run.grading_config_name),
                                                         grading_basis)
    if any(not task.get("error") or (task.get("judge_call_count") or 0) > 0 for task in grade["tasks"]):
        if not journal_names:
            raise SystemExit(f"{journals} holds no combined USD journal, yet {grade_path} judged tasks; "
                             "pass that grade's journals with --journals-dir")
        # The run that wrote this grade (its last chunk) spent under the same
        # ceiling: without its journal, that chunk's grading drops out of every
        # figure below. check_grade_writers refuses the pair's next grade on main
        # for the same reason.
        run_id, attempt, writer = writer_journal(grade, grade_path)
        if writer not in journal_names:
            raise SystemExit(
                f"{grade_path} was written by run {run_id} attempt {attempt}, whose combined USD journal is not "
                f"in {journals}; commit it from that run's cost-ledger artifact first, or pass that grade's "
                "journals with --journals-dir")
    # Every journal read, whole: the preflight's prior-grading figure.
    grading_total = sum(grading_usd.values(), Decimal(0)) + unattributed
    # A line on no task of this stage (a request booked without a task id)
    # is still spend under the ceiling.
    listed = {solved["task_id"] for solved in report["task_results"]}
    unattributed += sum((amount for task, amount in grading_usd.items() if task not in listed), Decimal(0))
    revision = grade["source_inference_revision"]
    solve, prior_lineage, lost = _stage_solve(experiment_id, report, revision)
    stage = {
        "stage": experiment_id,
        "grader": grader_identity(experiment_id, grade, BATCH_RUNNER if batch_root is None else batch_root),
        "journals": journal_names,
        "solve_usd": solve,
        "prior_lineage_spend_usd": prior_lineage,
        "lost_booking_usd": sum(lost.values(), Decimal(0)),
        "grading_usd": grading_total,
        "grading_unattributed_usd": unattributed,
        # The rates every figure of the stage was booked at (sol_batch_controls.BOOKING_BASES):
        # the solve's, and the grading journals' (the same for every Sol stage).
        "booking_basis": run.booking_basis,
        "grading_booking_basis": grading_basis,
        # The model profile's slug: a union of stages of two models is refused.
        "model": getattr(controls.profile_for_model(run.model), "slug", run.model),
        "wall_timeout_minutes": run.wall_timeout_minutes,
        **registered_money(experiment_id),
    }
    root = BATCH_RUNNER if batch_root is None else batch_root
    looked_up = lost_tasks(root.parent).get(experiment_id, {})
    if looked_up:
        stage["looked_up"] = list(looked_up.values())
        solves = {solved["task_id"]: solved for solved in report["task_results"]}
        for task_id, entry in looked_up.items():
            solved = solves.get(task_id)
            _check_lost_task(entry, solved, None if solved is None else _cause(graded[task_id], solved),
                             own_limit_seconds(experiment_id, root))
    rows = []
    for solved in report["task_results"]:
        task_id = solved["task_id"]
        marked = graded[task_id]
        observability = solved.get("observability") or {}
        files = [str(name) for name in solved.get("deliverable_files") or []]
        category = observability.get("error_category")
        metrics = observability.get("budget_metrics") or {}
        # The row's booking, or the lost booking the preflight counts for it.
        booked = metrics.get("conservative_cost_usd") if "conservative_cost_usd" in metrics else lost.get(task_id, 0)
        cause = _cause(marked, solved, looked_up.get(task_id))
        judged = cause == "judged"
        stems: dict[str, set[str]] = defaultdict(set)
        for name in files:
            if _ext(name) in DOCUMENT_EXTENSIONS:
                stems[_stem(name)].add(_ext(name))
        rows.append({
            "stage": experiment_id, "task_id": task_id, "status": solved.get("status"),
            "error_category": category, "grade_error": marked.get("error"), "cause": cause,
            "pct": float(marked.get("pct") or 0.0) if judged else 0.0,
            "pct_full_denominator": float(marked.get("pct_full_denominator") or 0.0) if judged else 0.0,
            "selection_rule": marked.get("selection_rule"), "selection_error": marked.get("selection_error"),
            "items": len(marked.get("items") or []), "excluded_items": marked.get("score_excluded_items") or 0,
            "solve_seconds": (solved.get("latency_ms") or 0) / 1000,
            "solve_usd": float(booked or 0),
            "grading_seconds": (marked.get("grading_wall_time_ms") or 0) / 1000,
            "grading_usd": float(grading_usd.get(task_id, 0)),
            "files": [name.rsplit("/", 1)[-1] for name in files],
            "email_files": sum(_ext(name) in EMAIL_EXTENSIONS for name in files),
            "same_stem_formats": sum(1 for formats in stems.values() if len(formats) > 1),
            "helper_files": sum(_ext(name) in HELPER_EXTENSIONS for name in files),
            "image_files": sum(_ext(name) in IMAGE_EXTENSIONS for name in files),
            # Shared by every row of the stage; summarise reads it once per stage.
            "stage_record": stage,
        })
    return rows


def union(rows: list[dict], retry_stages: frozenset[str] = frozenset(),
          ) -> tuple[list[dict], list[str], list[dict[str, str]]]:
    """Every task once, with the tasks rerun after the USD gate and those a retry stage replaced.

    A later stage's row replaces an earlier USD-gate refusal. A row of a
    ``retry_stages`` stage replaces an earlier stage's row only when that row
    is an infrastructure or unclassified_failure zero or a timeout the list
    gives to Azure, and must replace one. Any other repeat refuses.
    """
    kept: dict[str, dict] = {}
    rerun: list[str] = []
    retried: list[dict[str, str]] = []
    for row in rows:
        task_id = row["task_id"]
        earlier = kept.get(task_id)
        retry = row["stage"] in retry_stages
        if earlier is None:
            if retry:
                raise SystemExit(f"{row['stage']} is a retry stage, yet no stage before it lost {task_id}; "
                                 "pass a retry stage after the stages it retries, and only for tasks they lost "
                                 "to infrastructure or an unclassified failure")
        elif earlier["stage"] == row["stage"]:
            raise SystemExit("a task appears in two stages; a union counts every task once (only a task "
                             "the USD gate refused may reappear, in a later stage)")
        elif retry:
            if earlier["cause"] not in RETRY_REPLACES:
                raise SystemExit(f"a task appears in two stages; a union counts every task once: retry stage "
                                 f"{row['stage']} may replace only an infrastructure or unclassified_failure "
                                 f"zero, or a timeout {LOST_TASKS} gives to Azure, and {earlier['stage']}'s "
                                 f"{task_id} is {earlier['cause']}")
            retried.append({"task_id": task_id, "replaced_stage": earlier["stage"],
                            "replaced_cause": earlier["cause"], "cause": row["cause"]})
            del kept[task_id]
        elif earlier["cause"] == "usd_gate":
            rerun.append(task_id)
            del kept[task_id]
        else:
            raise SystemExit("a task appears in two stages; a union counts every task once (only a task "
                             "the USD gate refused may reappear, in a later stage)")
        kept[task_id] = row
    return list(kept.values()), rerun, retried


def moved_by_usd_gate(rows: list[dict], retry_stages: frozenset[str] = frozenset()) -> list[str]:
    """The USD-gate refusals a later stage should take; a retry stage's own are not moved."""
    return [row["task_id"] for row in rows if row["cause"] == "usd_gate" and row["stage"] not in retry_stages]


def remaining_from(repo_root: Path, experiment_id: str, moved: list[str]) -> tuple[int, int, list[str]]:
    """The next stage's task and rubric-item counts: its registered list plus the tasks the gate moved."""
    import yaml

    experiment = yaml.safe_load((repo_root / "batch-runner/experiments" / f"{experiment_id}.yaml")
                                .read_text(encoding="utf-8"))
    tasks = list(experiment["data"]["filter"]["task_ids"])
    listed = set(tasks)
    tasks += [task for task in moved if task not in listed]
    catalog = json.loads((repo_root / TASK_CATALOG).read_text(encoding="utf-8"))
    items = {task["task_id"]: task["rubric_item_count"] for task in catalog["tasks"]}
    unknown = [task for task in tasks if task not in items]
    if unknown or len(set(tasks)) != len(tasks):
        raise SystemExit(f"{experiment_id}'s list is not a list of distinct catalogue tasks")
    return len(tasks), sum(items[task] for task in tasks), tasks


def _leg_minutes(repo_root: Path, remaining_from_id: str | None, records: list[dict]) -> int:
    """Minutes per relay leg: the next stage's own watchdog, else the stages' smallest; LEG_MINUTES by default."""
    if remaining_from_id is not None:
        import yaml

        experiment = yaml.safe_load((repo_root / "batch-runner/experiments" / f"{remaining_from_id}.yaml")
                                    .read_text(encoding="utf-8"))
        minutes = ((experiment or {}).get("execution") or {}).get("wall_timeout")
        if type(minutes) is int and minutes > 0:
            return minutes
    return min((record.get("wall_timeout_minutes") or LEG_MINUTES for record in records), default=LEG_MINUTES)


def _stage_records(rows: list[dict]) -> list[dict]:
    """Each stage's shared record, in the order its rows first appear."""
    records: dict[str, dict] = {}
    for row in rows:
        records.setdefault(row["stage"], row["stage_record"])
    return list(records.values())


def _graders(records: list[dict]) -> tuple[list[dict], list[str]]:
    stages = {record["stage"]: record["grader"] for record in records}
    problems: list[str] = []
    for stage, identity in stages.items():
        if identity["config_name"] is None:
            problems.append(f"{stage}: not a registered Sol run, so its grading config is unknown")
        elif not identity["graded_by_this_tree"]:
            problems.append(
                f"{stage}: graded by grader source {str(identity['grader_source_hash'])[:16]}, not by this "
                f"tree's {str(identity['this_tree_source_hash'])[:16]} for {identity['config_name']}.yaml")
    for field in ("template_blocks_sha256", "judge", "renderer_fingerprint"):
        if len({json.dumps(identity[field], sort_keys=True) for identity in stages.values()}) > 1:
            problems.append(f"the stages differ in {field}")
    return list(stages.values()), problems


def _usd_figures(records: list[dict], rows: list[dict]) -> dict[str, float | None]:
    """The money ``records`` committed and what ``rows`` sampled of it, in the one basis they share."""
    attempted = [row for row in rows if row["cause"] not in CAUSES.NOT_ATTEMPTED]
    solve = [row["solve_usd"] for row in attempted]
    judged_items = sum(row["items"] - row["excluded_items"] for row in rows if row["cause"] == "judged")
    grading_total = float(sum((record["grading_usd"] for record in records), Decimal(0)))
    per_item = grading_total / judged_items if judged_items else None
    return {"solve": round(float(sum((record["solve_usd"] for record in records), Decimal(0))), 2),
            "grading": round(grading_total, 2),
            "grading_unattributed": round(float(sum((record["grading_unattributed_usd"] for record in records),
                                                    Decimal(0))), 2),
            "solve_per_task_mean": round(statistics.mean(solve), 2) if solve else None,
            "solve_per_task_max": round(max(solve), 2) if solve else None,
            "grading_per_judged_item": None if per_item is None else round(per_item, 4)}


_SOLVE_FIGURES = ("solve", "solve_per_task_mean", "solve_per_task_max")
_GRADING_FIGURES = ("grading", "grading_unattributed", "grading_per_judged_item")


def _grading_basis(record: dict) -> str:
    """The basis the stage's grading journals booked on; its solve basis unless they differ."""
    return record.get("grading_booking_basis") or record["booking_basis"]


def _split_bases(records: list[dict]) -> bool:
    """Whether any stage's solve and grading book on different bases (an Astra stage)."""
    return any(_grading_basis(record) != record["booking_basis"] for record in records)


def _usd_by_side(records: list[dict], rows: list[dict]) -> dict[str, Any]:
    """``usd`` when solve and grading book on different bases: each side on its own basis, no sum.

    ``by_basis`` gives every basis either side booked on, with the solve
    figures of the stages whose solve booked on it and the grading figures
    of the stages whose journals did; a side with no stage on that basis is
    null.
    """
    bases = sorted({record["booking_basis"] for record in records} | {_grading_basis(record) for record in records})
    by_basis = {}
    for basis in bases:
        solve_records = [record for record in records if record["booking_basis"] == basis]
        grading_records = [record for record in records if _grading_basis(record) == basis]
        solve_stages = {record["stage"] for record in solve_records}
        grading_stages = {record["stage"] for record in grading_records}
        solve = _usd_figures(solve_records, [row for row in rows if row["stage"] in solve_stages])
        grading = _usd_figures(grading_records, [row for row in rows if row["stage"] in grading_stages])
        by_basis[basis] = {
            "solve_stages": [record["stage"] for record in solve_records],
            "grading_stages": [record["stage"] for record in grading_records],
            **{field: solve[field] if solve_records else None for field in _SOLVE_FIGURES},
            **{field: grading[field] if grading_records else None for field in _GRADING_FIGURES},
        }
    return {"booking_basis": None, **{field: None for field in _usd_figures([], [])}, "by_basis": by_basis}


def _usd(records: list[dict], rows: list[dict], bases: list[str]) -> dict[str, Any]:
    """``usd``: one basis's sums, or, with several, each basis's apart and no sum across them."""
    if _split_bases(records):
        return _usd_by_side(records, rows)
    if len(bases) <= 1:
        return {"booking_basis": bases[0] if bases else None, **_usd_figures(records, rows)}
    basis_of = {record["stage"]: record["booking_basis"] for record in records}
    by_basis = {}
    for basis in bases:
        on_basis = [record for record in records if record["booking_basis"] == basis]
        by_basis[basis] = {"stages": [record["stage"] for record in on_basis],
                           **_usd_figures(on_basis, [row for row in rows if basis_of[row["stage"]] == basis])}
    return {"booking_basis": None, **{field: None for field in _usd_figures([], [])}, "by_basis": by_basis}


def summarise(rows: list[dict], denominator: int, remaining_tasks: int | None, remaining_items: int | None,
              rerun: list[str] | None = None, stages: list[dict] | None = None,
              retried: list[dict[str, str]] | None = None, retry_stages: frozenset[str] = frozenset(),
              leg_minutes: int | None = None, measures: dict[str, Any] | None = None) -> dict:
    """The readout. ``remaining_tasks``/``remaining_items`` None: nothing is projected, R3 and R4 are None.

    A projection needs a sample. With no attempted task the solve figures
    read from the sample (mean minutes, the solve projections, the legs) and
    R3 are None; with no judged rubric item the grading ones (seconds and USD
    per judged item, the grading projection, the chunks) and R4 are None. A 0
    there would read as "R3 and R4 hold" with nothing measured.

    ``stages`` are the stages' records, including a stage whose every row a
    later stage replaced; by default, those of ``rows``. With
    ``retry_stages``, ``retried`` (union's third value) is printed and those
    stages' USD-gate rows are not listed as moved.
    """
    records = _stage_records(rows) if stages is None else stages
    models = sorted({record.get("model") or SOL_MODEL for record in records})
    if len(models) > 1:
        raise SystemExit("stages of different models: " + ", ".join(
            f"{record['stage']} ({record.get('model') or SOL_MODEL})" for record in records))
    # USD booked at different rates is not one unit; adding it up would read
    # as one figure what is two.
    bases = sorted({record["booking_basis"] for record in records})
    grading_bases = sorted({_grading_basis(record) for record in records})
    projected = remaining_tasks is not None and remaining_items is not None
    if projected and (len(bases) > 1 or len(grading_bases) > 1):
        raise SystemExit("a projection samples one basis's money; stages booked on different bases cannot be "
                         "projected together: " + ", ".join(
                             f"{record['stage']} ({record['booking_basis']})" for record in records))
    if leg_minutes is None:
        leg_minutes = min((record.get("wall_timeout_minutes") or LEG_MINUTES for record in records),
                          default=LEG_MINUTES)
    judged = [row for row in rows if row["cause"] == "judged"]
    # Never attempted: on the fixed denominator at 0, but not a sample of what
    # an attempt costs or takes.
    attempted = [row for row in rows if row["cause"] not in CAUSES.NOT_ATTEMPTED]
    moved = moved_by_usd_gate(rows, retry_stages)
    causes = Counter(row["cause"] for row in rows)
    solve = [row["solve_usd"] for row in attempted]
    # The rubric items the judge marked: the sample of every grading rate.
    judged_items = sum(row["items"] - row["excluded_items"] for row in judged)
    grading_total = float(sum((record["grading_usd"] for record in records), Decimal(0)))
    # Each side is projected only from a sample of its own.
    solve_sampled = projected and bool(attempted)
    grading_sampled = projected and judged_items > 0
    per_item = grading_total / judged_items if judged_items else None
    rng = random.Random(20261106)
    boot = (sorted(sum(rng.choice(solve) for _ in range(remaining_tasks)) for _ in range(2000))
            if solve_sampled else None)
    mean_minutes = statistics.mean(row["solve_seconds"] for row in attempted) / 60 if attempted else None
    # Tasks that left files are the ones a grade has to mark; a refusal (R1) is
    # a selector defect to fix, not a saving to project.
    judged_share = sum(1 for row in attempted if row["files"]) / len(attempted) if attempted else None
    grade_seconds_per_item = sum(row["grading_seconds"] for row in judged) / judged_items if judged_items else None
    legs = chunks = None
    if solve_sampled:
        legs = math.ceil(remaining_tasks * mean_minutes / leg_minutes) if remaining_tasks else 0
    if grading_sampled:
        chunks = (math.ceil(remaining_items * judged_share * grade_seconds_per_item / CHUNK_SECONDS)
                  if remaining_items else 0)
    with_files = [row for row in rows if row["files"]]
    graders, grader_problems = _graders(records)
    summary = {
        "tasks": len(rows), "denominator": denominator,
        "graders": graders,
        "one_grader": not grader_problems,
        "one_grader_problems": grader_problems,
        "score_fixed_denominator": round(sum(row["pct"] for row in rows) / denominator, 2),
        "score_judged_only": round(statistics.mean(row["pct"] for row in judged), 2) if judged else None,
        "score_full_item_denominator": round(sum(row["pct_full_denominator"] for row in rows) / denominator, 2),
        "zeros_by_cause": {cause: count for cause, count in sorted(causes.items()) if cause != "judged"},
        "moved_by_usd_gate": moved,
        "rerun_after_usd_gate": list(rerun or []),
        # Against each stage's approved ceiling, as the grade preflight counts it.
        "stages": _stage_money(records),
        "file_habits": {
            "tasks_with_files": len(with_files),
            "email_files": sum(row["email_files"] for row in rows),
            "same_stem_multi_format_groups": sum(row["same_stem_formats"] for row in rows),
            "helper_files": sum(row["helper_files"] for row in rows),
            "image_files": sum(row["image_files"] for row in rows),
            "selection_rules": dict(Counter(str(row["selection_rule"]) for row in with_files)),
        },
        # Solve: what the stages committed (sol_batch_controls.solve_spend_usd).
        "usd": _usd(records, rows, bases),
        "time": {"solve_minutes_per_task_mean": None if mean_minutes is None else round(mean_minutes, 1),
                 "grading_seconds_per_judged_item":
                     None if grade_seconds_per_item is None else round(grade_seconds_per_item, 1)},
        "projection": {
            "attempted_sample": len(attempted),
            "judged_item_sample": judged_items,
            "remaining_tasks": remaining_tasks, "remaining_items": remaining_items,
            "solve_usd_mean": round(statistics.mean(solve) * remaining_tasks, 0) if solve_sampled else None,
            "solve_usd_p90": round(boot[int(0.9 * len(boot))], 0) if solve_sampled else None,
            "grading_usd": round(per_item * remaining_items * judged_share, 0) if grading_sampled else None,
            "solve_legs": legs, "grading_chunks": chunks,
        },
    }
    if _split_bases(records):
        # Each projected figure is in the basis its side books on.
        summary["projection"]["solve_booking_basis"] = bases[0]
        summary["projection"]["grading_booking_basis"] = grading_bases[0]
    if retry_stages:
        summary["retried_after_infrastructure_or_unclassified_zero"] = list(retried or [])
    looked_up = [entry for record in records for entry in record.get("looked_up", ())]
    if looked_up:
        summary["looked_up"] = looked_up
    # The harness's own refusals are not the model's: counted as infrastructure.
    infrastructure = sum(causes.get(cause, 0) for cause in ("infrastructure", "sol_gate", "unclassified_failure",
                                                            AZURE_TIMEOUT))
    refusals = sum(1 for row in with_files if row["cause"] == "grader_refusal")
    summary["rules"] = {
        "R1": refusals == 0,
        "R2": infrastructure <= math.floor(0.08 * len(rows)),
        # None: not evaluated, because nothing was projected or no sample was there to project from.
        "R3": None if legs is None else legs <= MAX_LEGS - 2,
        "R4": None if chunks is None else chunks <= MAX_CHUNKS - 2,
    }
    if measures is not None or models != [SOL_MODEL]:
        summary["measures"] = stage_measures(rows, records, measures or {}, leg_minutes)
    return summary


# -- measures (the gpt-6-astra pre-registration's per-stage figures) ------------

#: The pre-registered timeout class (docs/astra-preregistration.md): a turn
#: past its wall clock, or a task whose deadline ran out after its attempts.
#: Only the measures use it; the shared cause table is unchanged.
TIMEOUT_CATEGORIES = frozenset({"timeout", "task_deadline_exhausted"})
ATTEMPT_BUDGET_CATEGORIES = frozenset({"task_attempt_budget_exhausted"})
OUTCOME_CLASSES = ("judged", "content_filter", "timeout", "task_attempt_budget_exhausted", "azure_side",
                   "unclassified", "grader_side", "harness_gate", "model_other")
#: The pre-registered model-side count. ``unclassified`` rows are resolved by
#: hand from the parent job log (docs/astra-preregistration.md section 6);
#: the readout reports them apart and never adds them here.
MODEL_SIDE_CLASSES = ("content_filter", "timeout", "model_other")
#: Token meters per task, from the controls records' attempt rows.
METERS = ("uncached_input", "cached_input", "output", "reasoning", "reported_cache_write")


def outcome_class(row: dict) -> str:
    """The pre-registered outcome class of one readout row."""
    cause = row["cause"]
    category = row.get("error_category")
    if cause == "judged":
        return "judged"
    if cause in ("grader_refusal", "grader_other"):
        return "grader_side"
    if cause == "content_filter":
        return "content_filter"
    if cause == AZURE_TIMEOUT:
        return "azure_side"
    # A row filed as a timeout is ``infrastructure`` only when the job log gave it to Azure or to our setup.
    if category in TIMEOUT_CATEGORIES and cause != "infrastructure":
        return "timeout"
    if category in ATTEMPT_BUDGET_CATEGORIES:
        return "task_attempt_budget_exhausted"
    if cause == "infrastructure":
        return "azure_side"
    if cause == "unclassified_failure":
        return "unclassified"
    if cause in CAUSES.NOT_ATTEMPTED:
        return "harness_gate"
    return "model_other"


def _distribution(values: list[int]) -> dict[str, Any]:
    if not values:
        return {"tasks": 0, "mean": None, "p50": None, "p95": None, "max": None, "sum": 0}
    ordered = sorted(values)
    return {"tasks": len(ordered), "mean": round(statistics.mean(ordered), 1),
            "p50": ordered[min(len(ordered) - 1, int(0.50 * len(ordered)))],
            "p95": ordered[min(len(ordered) - 1, int(0.95 * len(ordered)))],
            "max": ordered[-1], "sum": sum(ordered)}


def _count(value: Any) -> int | None:
    return value if type(value) is int and value >= 0 else None


def _short_limit(basis: str) -> int | None:
    """The basis's short-tier bound in request input tokens, or None where it has no short tier."""
    controls = _batch_runner_module("sol_batch_controls")
    rates = controls.load_booking_rates(basis)
    return getattr(rates, "short_through_input_tokens", None)


def read_controls_records(pairs: list[tuple[str, str]]) -> dict[str, list[dict]]:
    """``--controls-record`` files (one per relay leg), their admitted attempt rows by stage."""
    rows: dict[str, list[dict]] = defaultdict(list)
    for experiment_id, path in pairs:
        record = json.loads(Path(path).read_text(encoding="utf-8"))
        header = record.get("header") or {}
        if header.get("experiment_id") != experiment_id:
            raise SystemExit(f"{path} is not a sol_batch_controls record of {experiment_id}")
        rows[experiment_id] += [row for row in record.get("attempts") or []
                                if isinstance(row, dict) and row.get("admitted") is True]
    return dict(rows)


def stage_measures(rows: list[dict], records: list[dict], attempts: dict[str, list[dict]],
                   leg_minutes: int) -> dict[str, Any]:
    """Outcome classes, tokens by meter, long-context share, request peaks, timeouts and reroutes.

    The outcome classes come from the readout rows. Everything else comes
    from the parent attempt rows of the sol_batch_controls records passed;
    with none passed those figures are null. Sub-agent threads report their
    usage to no row, so tokens per task are the parent thread's, a lower
    bound for a task with a sub-agent thread: ``sub_agents`` names those
    tasks and their thread count (each row's ``request_sizes``).
    """
    classes = Counter(outcome_class(row) for row in rows)
    outcome = {name: classes.get(name, 0) for name in OUTCOME_CLASSES}
    outcome["model_side"] = sum(outcome[name] for name in MODEL_SIDE_CLASSES)
    outcome["tasks"] = len(rows)
    outcome["attempted"] = sum(1 for row in rows if row["cause"] not in CAUSES.NOT_ATTEMPTED)
    stages = [record["stage"] for record in records]
    measured = {stage: attempts[stage] for stage in stages if stage in attempts}
    measures: dict[str, Any] = {
        "model": (records[0].get("model") or SOL_MODEL) if records else None,
        "leg_minutes": leg_minutes,
        "outcome_classes": outcome,
        "controls_records": sorted(measured),
        "tokens_per_task": None, "long_context": None, "max_request_input_tokens": None,
        "timeouts": None, "model_reroutes": None, "sub_agents": None,
        "tokens_scope": "parent_thread",
    }
    if not measured:
        return measures
    per_task: dict[tuple[str, str], dict[str, int]] = defaultdict(lambda: {meter: 0 for meter in METERS})
    sized_long = sized_short = unsized = 0
    uncached_long = uncached_all = 0
    peak: int | None = None
    unobserved: int | None = None
    attempts_seen = timeouts = 0
    reroutes = 0
    unreadable = 0
    pairs: Counter[tuple[str, str, Any, bool]] = Counter()
    threads: Counter[tuple[str, str]] = Counter()
    unsized_threads = 0
    # A retry's row may stand where the lost one was, so the record is what remembers it.
    azures = {(entry["experiment_id"], entry["task_id"]) for record in records
              for entry in record.get("looked_up", ()) if entry["verdict"] != NOT_AZURE}
    for stage, stage_rows in measured.items():
        record = next(entry for entry in records if entry["stage"] == stage)
        limit = _short_limit(record["booking_basis"])
        for row in stage_rows:
            attempts_seen += 1
            if row.get("error_category") in TIMEOUT_CATEGORIES and (stage, row.get("task_id")) not in azures:
                timeouts += 1
            totals = per_task[(stage, str(row.get("task_id")))]
            inputs = _count(row.get("input_tokens")) or 0
            cached = _count(row.get("cached_input_tokens")) or 0
            uncached = max(0, inputs - cached)
            totals["uncached_input"] += uncached
            totals["cached_input"] += cached
            totals["output"] += _count(row.get("output_tokens")) or 0
            totals["reasoning"] += _count(row.get("reasoning_tokens")) or 0
            totals["reported_cache_write"] += _count(row.get("reported_cache_write_tokens")) or 0
            uncached_all += uncached
            size = _count(row.get("tier_request_input_tokens"))
            if size is None or limit is None:
                unsized += 1
            elif size > limit:
                sized_long += 1
                uncached_long += uncached
            else:
                sized_short += 1
            sizes = row.get("request_sizes") if isinstance(row.get("request_sizes"), dict) else {}
            row_peak = _count(sizes.get("peak"))
            if row_peak is not None:
                peak = row_peak if peak is None else max(peak, row_peak)
            row_threads = _count(sizes.get("sub_agent_threads"))
            if row_threads is None:
                unsized_threads += 1
            elif row_threads:
                threads[(stage, str(row.get("task_id")))] += row_threads
            row_unobserved = _count(sizes.get("unobserved_input_tokens"))
            if row_unobserved is not None:
                unobserved = row_unobserved if unobserved is None else max(unobserved, row_unobserved)
            seen = row.get("model_reroutes")
            if isinstance(seen, dict):
                reroutes += _count(seen.get("count")) or 0
                unreadable += _count(seen.get("unreadable")) or 0
                for pair in seen.get("pairs") or []:
                    if isinstance(pair, dict):
                        pairs[(str(pair.get("from_model")), str(pair.get("to_model")), pair.get("reason"),
                               pair.get("dated_form_of_requested") is True)] += _count(pair.get("count")) or 0
    tasks = list(per_task.values())
    measures["tokens_per_task"] = {meter: _distribution([task[meter] for task in tasks]) for meter in METERS}
    measures["sub_agents"] = {
        "tasks_with_threads": len(threads), "threads": sum(threads.values()),
        "rows_without_thread_count": unsized_threads,
        "tasks": [{"stage": stage, "task_id": task_id, "threads": count}
                  for (stage, task_id), count in sorted(threads.items())],
    }
    measures["long_context"] = {
        "short_tier_through_request_input_tokens": {record["stage"]: _short_limit(record["booking_basis"])
                                                    for record in records if record["stage"] in measured},
        "sized_long_turns": sized_long, "sized_short_turns": sized_short, "unsized_turns": unsized,
        "uncached_input_share_in_long_turns": round(uncached_long / uncached_all, 4) if uncached_all else None,
    }
    measures["max_request_input_tokens"] = {"peak": peak, "unobserved_input_tokens_bound": unobserved}
    measures["timeouts"] = {"attempts": attempts_seen, "timeouts": timeouts,
                            "share": round(timeouts / attempts_seen, 4) if attempts_seen else None}
    measures["model_reroutes"] = {
        "count": reroutes, "unreadable": unreadable,
        "not_dated_form_of_requested": sum(count for key, count in pairs.items() if not key[3]),
        "pairs": [{"from_model": source, "to_model": target, "reason": reason, "dated_form_of_requested": dated,
                   "count": count} for (source, target, reason, dated), count in sorted(
                       pairs.items(), key=lambda entry: (entry[0][0], entry[0][1], str(entry[0][2])))],
    }
    return measures


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--stage", nargs=3, action="append", required=True,
                        metavar=("EXPERIMENT_ID", "GRADE_JSON", "SELF_REPORT_JSON"))
    parser.add_argument("--repo-root", default=".")
    parser.add_argument("--denominator", type=int, default=None)
    parser.add_argument("--remaining-from", default=None, metavar="EXPERIMENT_ID",
                        help="project the next stage from this experiment's registered task list, plus the "
                             "tasks the USD gate moved")
    parser.add_argument("--remaining-tasks", type=int, default=None, help="with --remaining-items")
    parser.add_argument("--remaining-items", type=int, default=None, help="with --remaining-tasks")
    parser.add_argument("--json", default=None)
    parser.add_argument("--journals-dir", nargs=2, action="append", default=[],
                        metavar=("EXPERIMENT_ID", "DIR"),
                        help="read this stage's grading journals from DIR instead of "
                             "data/grades/_combined_usd/EXPERIMENT_ID")
    parser.add_argument("--retry-stage", action="append", default=[], metavar="EXPERIMENT_ID",
                        help="this --stage, passed after the stages it retries, replaces their infrastructure "
                             "and unclassified_failure zeros and the timeouts that are Azure's, and nothing else")
    parser.add_argument("--measures", action="store_true",
                        help="add the pre-registered measures (always on when a stage is not a Sol stage)")
    parser.add_argument("--controls-record", nargs=2, action="append", default=[],
                        metavar=("EXPERIMENT_ID", "PATH"),
                        help="a relay leg's sol_batch_controls_condition_a.json, for the measures; one per leg")
    args = parser.parse_args(argv)
    passed = [experiment_id for experiment_id, _grade, _report in args.stage]
    for experiment_id in args.retry_stage:
        if experiment_id not in passed:
            parser.error(f"--retry-stage {experiment_id} is not passed with --stage; pass it with --stage, "
                         "after the stages it retries")
    retry_stages = frozenset(args.retry_stage)
    if args.remaining_from is not None and (args.remaining_tasks is not None or args.remaining_items is not None):
        parser.error("--remaining-from derives the remaining tasks and items; do not also pass them")
    if (args.remaining_tasks is None) != (args.remaining_items is None):
        parser.error("pass both --remaining-tasks and --remaining-items, or --remaining-from")
    repo_root = Path(args.repo_root)
    overrides = {experiment_id: Path(directory) for experiment_id, directory in args.journals_dir}
    rows: list[dict] = []
    stages: list[dict] = []
    for experiment_id, grade_path, report_path in args.stage:
        journals = overrides.get(experiment_id, repo_root / "data/grades/_combined_usd" / experiment_id)
        stage_rows = read_stage(experiment_id, Path(grade_path), Path(report_path), journals,
                                batch_root=(repo_root / "batch-runner").resolve())
        rows += stage_rows
        stages += _stage_records(stage_rows)
    if len({record["stage"] for record in stages}) != len(stages):
        raise SystemExit("a stage is passed twice; a union counts every task once")
    rows, rerun, retried = union(rows, retry_stages)
    remaining_tasks, remaining_items = args.remaining_tasks, args.remaining_items
    remaining: dict[str, Any] = {}
    if args.remaining_from is not None:
        moved = moved_by_usd_gate(rows, retry_stages)
        remaining_tasks, remaining_items, task_ids = remaining_from(repo_root, args.remaining_from, moved)
        remaining = {"experiment_id": args.remaining_from, "task_ids": task_ids}
    for experiment_id, _path in args.controls_record:
        if experiment_id not in passed:
            parser.error(f"--controls-record {experiment_id} is not passed with --stage")
    measures = read_controls_records(args.controls_record) if (args.measures or args.controls_record) else None
    summary = summarise(rows, args.denominator or len(rows), remaining_tasks, remaining_items, rerun, stages,
                        retried, retry_stages, leg_minutes=_leg_minutes(repo_root, args.remaining_from, stages),
                        measures=measures)
    if remaining:
        summary["projection"]["remaining_from"] = remaining["experiment_id"]
    tasks = [{key: value for key, value in row.items() if key != "stage_record"} for row in rows]
    document = {"summary": summary, "tasks": tasks, "rules": RULES}
    if remaining:
        document["remaining_task_ids"] = remaining["task_ids"]
    if args.json:
        Path(args.json).write_text(json.dumps(document, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=1, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
