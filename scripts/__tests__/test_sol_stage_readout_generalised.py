"""scripts/sol_stage_readout.py for a gpt-6-astra or a Sol stage, and the Sol 220 readout it still reproduces.

* The two committed Sol 220 readouts (first attempt, with retry) come out
  byte for byte from the documented commands, with step 8's grader source
  hash pinned to what each grade recorded (core/ moved after 2026-11-28 for
  reasons that are not this change's).
* An Astra stage books its solve on astra_list_20261216 and its grading
  journals on tenant_observed_20261126: the journals are checked against the
  twin approval's basis, the money is reported per side and never summed,
  and the pre-registered measures are always on.
* Stages of two models are never one union; minutes per relay leg come from
  the data.
* The measures from a controls record: tokens by meter, the long-context
  share, the largest request, timeouts (task_deadline_exhausted included)
  and model/rerouted counts.

Model-free and offline.
"""
from __future__ import annotations

import dataclasses
import hashlib
import json
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType

import pytest
import yaml

import test_sol_stage_readout as base
from test_sol_stage_readout import _readout, _run, _stage_tasks, _this_tree_hash, _write_stage

REPO_ROOT = base.REPO_ROOT
READOUT = REPO_ROOT / "batch-runner/docs/run_records/sol220_readout_20261128"
DOC = REPO_ROOT / "docs/astra-preregistration.md"
GRADES = "data/grades"
STAGES = {
    "exp037_sol_first25": "exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_"
                          "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f"
                          "__src_87edec6c804a433a__v2.2.json",
    "exp039_sol_next98": "exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_"
                         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06"
                         "__src_f5fce752e314d028__v2.2.json",
    "exp040_sol_last97": "exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_"
                         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9"
                         "__src_ee5c88d4c83496a7__v2.2.json",
    "exp041_sol_retry10": "exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_"
                          "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377"
                          "__src_e9595b1e599952d5__v2.2.json",
}
#: scripts/compose_sol220_report.py pins these two outputs.
FIRST_ATTEMPT_SHA256 = "28faec3706b281eb674a4ff7656dc2de3a8d63be1f782a04245f04dbb48cc08f"
WITH_RETRY_SHA256 = "2b8ed497a20fb92d845c0bae0dc904b788395fa09145888f72f048d530b667e2"
EXP047 = "exp047_astra_fixed5"
ASTRA = "astra_list_20261216"
TENANT = "tenant_observed_20261126"


# -- Sol: the committed readouts, byte for byte -------------------------------------


def _pin_recorded_hashes(monkeypatch, readout) -> None:
    """Step 8's grader source hash answers what each stage's grade recorded."""
    step8 = readout._batch_runner_module("step8_grade")
    recorded = {}
    for experiment_id, name in STAGES.items():
        grade = json.loads((REPO_ROOT / GRADES / name).read_text(encoding="utf-8"))
        recorded[f"{experiment_id[:6]}_v2_sol_max"] = grade["grader_source_hash"]

    def compute(relative, config, batch_root=None):
        return recorded[config["config_name"]]

    monkeypatch.setattr(step8, "compute_grader_source_hash", compute)


def _sol_argv(stages: list[str], out: Path) -> list[str]:
    argv = ["--repo-root", ".", "--denominator", "220"]
    for experiment_id in stages:
        argv += ["--stage", experiment_id, f"{GRADES}/{STAGES[experiment_id]}",
                 str(READOUT / "self_reports" / f"{experiment_id}.self_report.json")]
    return argv + ["--json", str(out)]


@pytest.mark.parametrize("name, stages, retry, digest", [
    ("first_attempt", ["exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97"], [], FIRST_ATTEMPT_SHA256),
    ("with_retry", list(STAGES), ["exp041_sol_retry10"], WITH_RETRY_SHA256),
])
def test_the_sol_220_readouts_are_unchanged(tmp_path, monkeypatch, capsys, name, stages, retry, digest):
    readout = _readout()
    _pin_recorded_hashes(monkeypatch, readout)
    monkeypatch.chdir(REPO_ROOT)
    out = tmp_path / f"{name}.json"
    argv = _sol_argv(stages, out)
    for experiment_id in retry:
        argv[-2:-2] = ["--retry-stage", experiment_id]
    assert readout.main(argv) == 0
    data = out.read_bytes()
    assert data == (READOUT / f"{name}.json").read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    summary = json.loads(data)["summary"]
    assert "measures" not in summary
    # The retry stage books on tenant, the first attempts on list: two bases, never summed.
    assert (summary["usd"]["booking_basis"] is None) == bool(retry)


def test_the_sol_measures_are_added_only_when_asked(tmp_path, monkeypatch):
    readout = _readout()
    _pin_recorded_hashes(monkeypatch, readout)
    monkeypatch.chdir(REPO_ROOT)
    plain, measured = tmp_path / "plain.json", tmp_path / "measured.json"
    stages = ["exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97"]
    readout.main(_sol_argv(stages, plain))
    readout.main(["--measures", *_sol_argv(stages, measured)])
    plain_doc, measured_doc = json.loads(plain.read_text()), json.loads(measured.read_text())
    measures = measured_doc["summary"].pop("measures")
    assert measured_doc == plain_doc
    assert measures["model"] == "gpt-5.6-sol" and measures["leg_minutes"] == 170
    classes = measures["outcome_classes"]
    assert classes["tasks"] == 220
    assert classes["model_side"] == classes["content_filter"] + classes["timeout"] + classes["model_other"]
    assert sum(classes[name] for name in readout.OUTCOME_CLASSES) == 220
    # The Sol 220's first attempts as the pre-registration states them (H3):
    # 5 content filter; 10 Azure-side once the 9 turn_failed rows are resolved
    # from the parent job logs (the readout reports them as unclassified).
    assert (classes["judged"], classes["content_filter"], classes["timeout"], classes["azure_side"],
            classes["unclassified"], classes["grader_side"], classes["model_other"]) == (203, 5, 0, 1, 9, 2, 0)
    assert classes["model_side"] == 5
    # No controls record passed: the record-based measures are null.
    assert measures["tokens_per_task"] is None and measures["model_reroutes"] is None
    assert measures["sub_agents"] is None and measures["tokens_scope"] == "parent_thread"


@pytest.mark.parametrize("cause, category, expected", [
    ("judged", None, "judged"),
    ("grader_refusal", None, "grader_side"),
    ("grader_other", None, "grader_side"),
    ("content_filter", "content_filtered", "content_filter"),
    ("turn_timeout", "timeout", "timeout"),
    ("azure_timeout", "timeout", "azure_side"),
    ("model_other", "task_deadline_exhausted", "timeout"),
    ("model_other", "task_attempt_budget_exhausted", "task_attempt_budget_exhausted"),
    ("infrastructure", "transport_error", "azure_side"),
    ("unclassified_failure", "turn_failed", "unclassified"),
    ("unclassified_failure", "execution_error", "unclassified"),
    ("usd_gate", "usd_ceiling_reached", "harness_gate"),
    ("sol_gate", "sol_batch_gate_unverified", "harness_gate"),
    ("model_other", None, "model_other"),
])
def test_every_outcome_class_the_preregistration_names(cause, category, expected):
    readout = _readout()
    assert readout.outcome_class({"cause": cause, "error_category": category}) == expected
    assert expected in readout.OUTCOME_CLASSES
    assert (expected in readout.MODEL_SIDE_CLASSES) == (expected in {"content_filter", "timeout", "model_other"})
    # Every class the readout emits is a row of the pre-registration's section 6 table.
    section = DOC.read_text(encoding="utf-8").split("## 6. Outcome classes", 1)[1].split("\n## ", 1)[0]
    assert all(f"| {name} |" in section for name in readout.OUTCOME_CLASSES)


# -- an Astra stage -----------------------------------------------------------------


@pytest.fixture
def astra(monkeypatch):
    """exp047 approved in test-local registries, as its approval PR would register it."""
    readout = _readout()
    controls = readout._batch_runner_module("sol_batch_controls")
    grading = readout._batch_runner_module("sol_batch_grading")
    run = dataclasses.replace(controls.RUNS[EXP047], approval="test: a would-be approval",
                              ceiling_usd=Decimal("200"), grading_reserve_usd=Decimal("30"),
                              attempt_reserve_usd=Decimal("60"), narrative_allowance_usd=Decimal("2.00"))
    monkeypatch.setattr(controls, "RUNS", MappingProxyType({**controls.RUNS, EXP047: run}))
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        dataclasses.replace(entry, ceiling_usd=Decimal("200"), approved="test: a would-be approval")
        if entry.experiment_id == EXP047 else entry for entry in grading.APPROVALS))
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    monkeypatch.setitem(base.REVISIONS, EXP047, "47" * 20)
    monkeypatch.setitem(base.WRITERS, EXP047, "47000000001")
    return readout


def _astra_stage(tmp_path, readout, journal_basis: str = TENANT, **kwargs) -> list[str]:
    return _write_stage(tmp_path, EXP047, _this_tree_hash(readout, "exp047_v2_sol_max"), _stage_tasks(EXP047),
                        config_name="exp047_v2_sol_max", booking_basis=journal_basis, **kwargs)


def test_an_astra_stages_journals_are_checked_on_the_judge_basis(tmp_path, astra):
    stage = _astra_stage(tmp_path, astra, failed={_stage_tasks(EXP047)[0]: "content_filtered"})
    summary = _run(astra, tmp_path, stage)["summary"]
    usd = summary["usd"]
    # Solve and grading on their own bases, never summed.
    assert usd["booking_basis"] is None and usd["solve"] is None and usd["grading"] is None
    assert set(usd["by_basis"]) == {ASTRA, TENANT}
    assert usd["by_basis"][ASTRA]["solve_stages"] == [EXP047] and usd["by_basis"][ASTRA]["grading"] is None
    assert usd["by_basis"][TENANT]["grading_stages"] == [EXP047] and usd["by_basis"][TENANT]["solve"] is None
    assert usd["by_basis"][ASTRA]["solve"] == 4 * 6.0 + 5.0
    assert usd["by_basis"][TENANT]["grading"] == 4 * 0.5
    # Not a Sol stage: the measures are on without --measures.
    measures = summary["measures"]
    assert measures["model"] == "gpt-6-astra" and measures["leg_minutes"] == 170
    assert measures["outcome_classes"]["content_filter"] == 1 and measures["outcome_classes"]["model_side"] == 1
    assert measures["outcome_classes"]["judged"] == 4


@pytest.mark.parametrize("journal_basis", [ASTRA, "list_long_context"])
def test_an_astra_stages_journals_on_another_basis_are_refused(tmp_path, astra, journal_basis):
    # Astra's solve basis is no journal basis at all; list is not the twin's.
    stage = _astra_stage(tmp_path, astra, journal_basis=journal_basis)
    with pytest.raises(SystemExit, match="unknown booking basis|booked|basis"):
        _run(astra, tmp_path, stage)


def test_stages_of_two_models_are_never_one_union(tmp_path, monkeypatch, astra):
    astra_stage = _astra_stage(tmp_path, astra)
    # exp037's list without exp047's five, so no task is in both stages.
    controls = astra._batch_runner_module("sol_batch_controls")
    tasks = [task for task in _stage_tasks("exp037_sol_first25") if task not in _stage_tasks(EXP047)]
    run = dataclasses.replace(controls.RUNS["exp037_sol_first25"], task_count=len(tasks),
                              ordered_task_ids_sha256=controls.ordered_task_ids_sha256(tasks))
    monkeypatch.setattr(controls, "RUNS", MappingProxyType({**controls.RUNS, run.experiment_id: run}))
    first = _this_tree_hash(astra, "exp037_v2_sol_max")
    sol_stage = _write_stage(tmp_path, "exp037_sol_first25", first, tasks)
    with pytest.raises(SystemExit, match="stages of different models"):
        _run(astra, tmp_path, sol_stage, astra_stage)


def test_an_astra_projection_names_each_sides_basis(tmp_path, astra):
    stage = _astra_stage(tmp_path, astra)
    summary = _run(astra, tmp_path, stage, extra=("--remaining-from", "exp048_astra_head20"))["summary"]
    projection = summary["projection"]
    assert (projection["solve_booking_basis"], projection["grading_booking_basis"]) == (ASTRA, TENANT)
    assert projection["remaining_from"] == "exp048_astra_head20"


def test_leg_minutes_come_from_the_data(tmp_path):
    readout = _readout()
    experiments = tmp_path / "batch-runner/experiments"
    experiments.mkdir(parents=True)
    (experiments / "expX.yaml").write_text(yaml.safe_dump({"execution": {"wall_timeout": 120}}), encoding="utf-8")
    (experiments / "expY.yaml").write_text(yaml.safe_dump({"execution": {}}), encoding="utf-8")
    records = [{"wall_timeout_minutes": 170}, {"wall_timeout_minutes": 150}]
    assert readout._leg_minutes(tmp_path, "expX", records) == 120
    assert readout._leg_minutes(tmp_path, "expY", records) == 150
    assert readout._leg_minutes(tmp_path, None, []) == readout.LEG_MINUTES == 170
    for name in ("exp047_astra_fixed5", "exp048_astra_head20", "exp049_sol_ctl20"):
        assert readout._leg_minutes(REPO_ROOT, name, []) == 170


# -- measures from a controls record -------------------------------------------------


def _attempt(task, *, inputs, cached, output, reasoning=0, write=0, size=None, peak=None, unobserved=0,
             category=None, reroutes=None, admitted=True, threads=0):
    row = {"task_id": task, "admitted": admitted, "input_tokens": inputs, "cached_input_tokens": cached,
           "output_tokens": output, "reasoning_tokens": reasoning, "reported_cache_write_tokens": write,
           "tier_request_input_tokens": size, "error_category": category,
           "request_sizes": {"peak": peak, "unobserved_input_tokens": unobserved, "sub_agent_threads": threads}}
    if reroutes is not None:
        row["model_reroutes"] = reroutes
    return row


def test_the_measures_read_the_controls_records(tmp_path, astra):
    tasks = _stage_tasks(EXP047)
    stage = _astra_stage(tmp_path, astra, failed={tasks[1]: "task_deadline_exhausted", tasks[2]: "timeout"})
    dated = {"count": 2, "unreadable": 0, "other_pairs": 0, "pairs": [
        {"from_model": "gpt-6-astra", "to_model": "gpt-6-astra-2026-09-03", "reason": "highRiskCyberActivity",
         "count": 2, "dated_form_of_requested": True}]}
    other = {"count": 1, "unreadable": 1, "other_pairs": 0, "pairs": [
        {"from_model": "gpt-6-astra", "to_model": "gpt-5.2", "reason": "x", "count": 1,
         "dated_form_of_requested": False}]}
    legs = [
        [_attempt(tasks[0], inputs=300_000, cached=200_000, output=5_000, reasoning=2_000, write=10_000,
                  size=250_000, peak=250_000, reroutes=dated),
         _attempt(tasks[1], inputs=900_000, cached=600_000, output=8_000, size=400_000, peak=400_000,
                  unobserved=5_000, category="task_deadline_exhausted", reroutes=other, threads=2),
         _attempt(tasks[1], inputs=1, cached=0, output=0, admitted=False, threads=5)],
        [_attempt(tasks[2], inputs=100_000, cached=0, output=1_000, size=None, peak=None, category="timeout")],
    ]
    paths = []
    for index, attempts in enumerate(legs):
        path = tmp_path / f"leg{index}.json"
        path.write_text(json.dumps({"schema": "sol-batch-controls-v1", "header": {"experiment_id": EXP047},
                                    "attempts": attempts}), encoding="utf-8")
        paths += ["--controls-record", EXP047, str(path)]
    measures = _run(astra, tmp_path, stage, extra=tuple(paths))["summary"]["measures"]
    assert measures["controls_records"] == [EXP047]
    classes = measures["outcome_classes"]
    assert (classes["timeout"], classes["model_side"], classes["judged"]) == (2, 2, 3)
    tokens = measures["tokens_per_task"]
    assert tokens["uncached_input"]["sum"] == 100_000 + 300_000 + 100_000
    assert tokens["cached_input"]["sum"] == 800_000 and tokens["output"]["max"] == 8_000
    assert tokens["reported_cache_write"]["sum"] == 10_000 and tokens["uncached_input"]["tasks"] == 3
    long_context = measures["long_context"]
    assert long_context["short_tier_through_request_input_tokens"] == {EXP047: 272_000}
    assert (long_context["sized_long_turns"], long_context["sized_short_turns"], long_context["unsized_turns"]) == (
        1, 1, 1)
    assert long_context["uncached_input_share_in_long_turns"] == round(300_000 / 500_000, 4)
    assert measures["max_request_input_tokens"] == {"peak": 400_000, "unobserved_input_tokens_bound": 5_000}
    assert measures["timeouts"] == {"attempts": 3, "timeouts": 2, "share": round(2 / 3, 4)}
    reroutes = measures["model_reroutes"]
    assert (reroutes["count"], reroutes["unreadable"], reroutes["not_dated_form_of_requested"]) == (3, 1, 1)
    assert [pair["to_model"] for pair in reroutes["pairs"]] == ["gpt-5.2", "gpt-6-astra-2026-09-03"]
    # Tokens are the parent thread's; the tasks with sub-agent threads are named
    # (a row the gate did not admit is not counted).
    assert measures["tokens_scope"] == "parent_thread"
    assert measures["sub_agents"] == {"tasks_with_threads": 1, "threads": 2, "rows_without_thread_count": 0,
                                      "tasks": [{"stage": EXP047, "task_id": tasks[1], "threads": 2}]}


def test_a_controls_record_of_another_run_is_refused(tmp_path, astra):
    stage = _astra_stage(tmp_path, astra)
    path = tmp_path / "leg.json"
    path.write_text(json.dumps({"header": {"experiment_id": "exp048_astra_head20"}, "attempts": []}),
                    encoding="utf-8")
    with pytest.raises(SystemExit, match="not a sol_batch_controls record of exp047_astra_fixed5"):
        _run(astra, tmp_path, stage, extra=("--controls-record", EXP047, str(path)))
