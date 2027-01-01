"""The registry of Sol runs: exp036 unchanged, exp037 approved at USD 700, exp038 registered only,
its two halves exp039 and exp040 approved at USD 2,500 each, and exp041, the ten tasks those two lost
to Azure-side failures, approved at USD 220 on the tenant basis. Of the gpt-6-astra plan's runs,
exp047 is approved at USD 200 (2026-12-18, the plan's P1), exp048 at USD 225 and exp049 at USD 200
(2026-12-18, the plan's P2), exp050 at USD 315 and exp051 at USD 180 (2026-12-19, the plan's P2b), and
exp052 at USD 850 and exp053 at USD 830 (2026-12-21, the Astra 220 completion). exp054 and exp055, the
audio sample (2026-12-21), are held by test_audio_sample_registration.py, and exp057 at USD 150 and exp058 at
USD 80, its rerun with saved notes (2026-12-22), by test_audio_notes_registration.py. exp060 at USD 475,
gpt-6.2-astra's first run (2026-12-22), is held by test_astra62_head45_registration.py, and exp056 at USD 610,
the Astra 220's one retry round (registered 2026-12-24), by test_astra_retry_registration.py. exp063 at USD 140,
six tasks once more on gpt-5.6-sol (registered 2026-12-27), is held by test_sol_marked_registration.py,
exp061 and exp062, gpt-6.2-astra's other 175 tasks (registered 2026-12-28), by
test_astra62_rest175_registration.py, and exp064, the one retry round of its 220, by
test_a62_retry_registration.py.

Model-free and offline. Every task list is re-derived from the committed
catalogue and the earlier stages' files, never trusted from the registry.
"""

from __future__ import annotations

import dataclasses
import json
import math
import shutil
import socket
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import step8_grade as step8
from core.execution_envelope_tasks import full_run_tasks, load_task_catalog, select_trial_run_tasks
from core.inference_manifest import _ordered_task_ids_sha256

from .test_sol_batch_controls import (  # noqa: F401 - fixtures
    _executor, _install_kwargs, _made, _prepared, fixed_auth, ledgers, unit_runner,
)

BATCH_RUNNER = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER.parent
EXPERIMENTS = BATCH_RUNNER / "experiments"
WORKFLOW = REPO_ROOT / ".github/workflows/grade-run.yml"
EXP036, EXP037, EXP038 = "exp036_sol_fixed5", "exp037_sol_first25", "exp038_sol_rest195"
EXP039, EXP040 = "exp039_sol_next98", "exp040_sol_last97"
EXP041 = "exp041_sol_retry10"
#: The gpt-6-astra plan's runs (PR-C), approved 2026-12-18 (P1: exp047; P2: exp048, exp049).
EXP047, EXP048, EXP049 = "exp047_astra_fixed5", "exp048_astra_head20", "exp049_sol_ctl20"
#: P2b's two runs, registered and approved together on 2026-12-19.
EXP050, EXP051 = "exp050_astra_ext25", "exp051_sol_ctl25"
#: The Astra 220 completion's two runs, registered and approved together on 2026-12-21.
EXP052, EXP053 = "exp052_astra_rest88", "exp053_astra_rest87"
#: The audio sample's two runs, registered together on 2026-12-21.
EXP054, EXP055 = "exp054_astra_audio4", "exp055_sol_audio4"
#: The audio rerun's two runs, approved together on 2026-12-22.
EXP057, EXP058 = "exp057_astra_notes3", "exp058_sol_notes3"
#: gpt-6.2-astra's first run, approved on 2026-12-22.
EXP060 = "exp060_a62_head45"
#: The Astra 220's one retry round, registered on 2026-12-24 under the completion's approval.
EXP056 = "exp056_astra_retry"
#: Six tasks once more on gpt-5.6-sol, registered on 2026-12-27.
EXP063 = "exp063_sol_marked6"
#: gpt-6.2-astra's other 175 tasks of the 220, registered on 2026-12-28.
EXP061, EXP062 = "exp061_a62_rest88", "exp062_a62_rest87"
#: The one retry round of gpt-6.2-astra's 220.
EXP064 = "exp064_a62_retry"
#: An Astra-looking id that stays unregistered (the model guard's probe).
UNREGISTERED_ASTRA = "exp990_astra_unregistered"
#: exp037's measured solve minutes per task: the readout's mean of the last
#: attempts (10.4) and the legs' wall clock with retries and backoff (11.0).
#: The Sol profile carries them (ModelProfile.minutes_per_task).
EXP037_MINUTES_PER_TASK = tuple(float(minutes) for minutes in controls.SOL_PROFILE.minutes_per_task)
INFERENCE_SHA = "b" * 40
#: exp036's measured mean seconds per task (self_report.json at 8708d920).
EXP036_SECONDS_PER_TASK = 390


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in Sol registry tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _never(what: str):
    def called(*args, **kwargs):
        raise AssertionError(f"{what} must not be reached")
    return called


def _yaml(path: Path) -> dict:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def _task_ids(experiment_id: str) -> list[str]:
    return _yaml(EXPERIMENTS / f"{experiment_id}.yaml")["data"]["filter"]["task_ids"]


def _sol_batch_approvals() -> dict:
    """The Sol batch twins by experiment; a run-ordinal regrade shares its run's id and is left out."""
    return {approval.experiment_id: approval for approval in grading.APPROVALS
            if approval.solve_seed == grading.SOLVE_SEED_SOL_BATCH}


# -- the table ------------------------------------------------------------------


def test_the_registry_is_well_formed_and_both_sides_name_the_same_runs():
    assert controls.registry_problems() == []
    assert set(controls.RUNS) == {EXP036, EXP037, EXP038, EXP039, EXP040, EXP041, EXP047, EXP048, EXP049,
                                  EXP050, EXP051, EXP052, EXP053, EXP054, EXP055, EXP056, EXP057, EXP058,
                                  EXP060, EXP061, EXP062, EXP063, EXP064}
    assert grading.approval_problems() == []
    sol_side = {approval.experiment_id: (approval.config_name, approval.ceiling_usd, approval.approved is not None)
                for approval in grading.APPROVALS if approval.solve_seed == grading.SOLVE_SEED_SOL_BATCH}
    assert sol_side == {run.experiment_id: (run.grading_config_name, run.ceiling_usd, run.approval is not None)
                        for run in controls.RUNS.values()}
    # Grade-only approvals (the exp035 parity regrade) stay out of RUNS, so
    # install() stays inert for exp035.
    assert grading.EXP035_PARITY.experiment_id not in controls.RUNS
    assert controls.NAME_BUDGET_CHARACTERS == grading.NAME_BUDGET_CHARACTERS == 36
    for run in controls.RUNS.values():
        assert len(run.experiment_id) + len(run.grading_config_name) <= controls.NAME_BUDGET_CHARACTERS


def test_the_sizing_minutes_are_the_sol_profiles():
    assert EXP037_MINUTES_PER_TASK == (10.4, 11.0)
    # The relay legs of exp037 and exp038 were sized from exp036's rate, not the profile's.
    assert EXP036_SECONDS_PER_TASK == 390


def test_every_registered_pair_fits_the_name_budget():
    pairs = [(run.experiment_id, run.grading_config_name) for run in controls.RUNS.values()]
    pairs += [(approval.experiment_id, approval.config_name) for approval in grading.APPROVALS]
    assert pairs
    for experiment_id, config_name in pairs:
        assert len(experiment_id) + len(config_name) <= controls.NAME_BUDGET_CHARACTERS == 36, experiment_id
    for run in controls.RUNS.values():
        assert run.model in controls.PROFILES, run.experiment_id
    # P1's, P2's and the 220 completion's Astra pairs sit exactly at the budget, P2b's one under it.
    assert len("exp047_astra_fixed5") + len("exp047_v2_sol_max") == 36
    assert len("exp048_astra_head20") + len("exp048_v2_sol_max") == 36
    assert len("exp050_astra_ext25") + len("exp050_v2_sol_max") == 35
    assert len("exp052_astra_rest88") + len("exp052_v2_sol_max") == 36
    assert len("exp053_astra_rest87") + len("exp053_v2_sol_max") == 36


def test_exp036_is_registered_exactly_as_pr_799_ran_it():
    run = controls.RUNS[EXP036]
    assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd) == (
        Decimal("200"), Decimal("54"), Decimal("51"))
    assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal("146"), Decimal("95"))
    assert run.narrative_allowance_usd == Decimal("2.00")
    assert run.prior_lineage_spend_usd == 0 and dict(run.lost_booking_usd) == {}
    assert run.wall_timeout_minutes == 170 and run.grading_config_name == "exp036_v2_sol_max"
    # The digest exp036's published inference_provenance.json carries.
    assert run.ordered_task_ids_sha256 == controls.ordered_task_ids_sha256(controls.FIXED_TASK_IDS) == (
        "23ede7c52a525584acce5840f69efcb8725ed7523714f5ad92e564cbae7331cd")
    assert tuple(_task_ids(EXP036)) == controls.FIXED_TASK_IDS and run.task_count == 5


#: The owner's words for exp037, quoted on both sides of the twin tables.
EXP037_OWNER_WORDS = ('"셋다 예", 01:55 KST', '"700으로 올려", 12:30 KST')


def test_exp037_holds_the_owner_approved_700():
    run = controls.RUNS[EXP037]
    assert run.approval == 'owner 2026-11-06 ("셋다 예", 01:55 KST; "700으로 올려", 12:30 KST)'
    approved = grading.EXP037_FIRST25.approved
    assert approved.startswith("2026-11-06 owner") and "USD 700" in approved
    for words in EXP037_OWNER_WORDS:
        assert words in approved
    # 700 = 550 solve + 150 grading (the narrative's 2.00 inside the 150).
    assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd) == (
        Decimal("700"), Decimal("150"), Decimal("51"))
    assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal("550"), Decimal("499"))
    assert run.narrative_allowance_usd == Decimal("2.00") and run.prior_lineage_spend_usd == 0
    assert grading.EXP037_FIRST25.ceiling_usd == run.ceiling_usd
    # 25 tasks at exp036's measured mean (38.79 / 5) admit the 25th first
    # attempt with about 313 to spare, and a grade at exp035's per-item cost
    # for these 1,205 items (0.0936) plus the narrative fits the 150.
    assert run.admit_while_at_most_usd - 24 * Decimal("38.788156") / 5 > 312
    assert 1205 * Decimal("0.0936") + run.narrative_allowance_usd < run.grading_reserve_usd


def test_exp038_is_registered_but_not_approved():
    run = controls.RUNS[EXP038]
    assert run.approval is None
    assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd, run.narrative_allowance_usd) == (
        None, None, None, None)


#: The owner's words for exp039 and exp040, quoted on both sides of the twin tables.
HALVES_OWNER_WORDS = '"추천대로"'


@pytest.mark.parametrize("experiment_id", [EXP039, EXP040])
def test_each_half_of_exp038_holds_the_owner_approved_2500(experiment_id):
    run = controls.RUNS[experiment_id]
    approval = _sol_batch_approvals()[experiment_id]
    assert run.approval.startswith("owner 2026-11-14") and HALVES_OWNER_WORDS in run.approval
    assert approval.approved.startswith("2026-11-14 owner") and HALVES_OWNER_WORDS in approval.approved
    assert "USD 2,500" in approval.approved and approval.config_name == run.grading_config_name
    # 2,500 = 1,600 solve + 900 grading; attempts start while booked solve <= 1,549.
    assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd) == (
        Decimal("2500"), Decimal("900"), Decimal("51"))
    assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal("1600"), Decimal("1549"))
    assert approval.ceiling_usd == run.ceiling_usd
    assert run.narrative_allowance_usd == Decimal("2.00") and run.prior_lineage_spend_usd == 0
    assert dict(run.lost_booking_usd) == {} and run.wall_timeout_minutes == 170


def _patched(monkeypatch, experiment_id: str, **changes) -> controls.SolRun:
    runs = dict(controls.RUNS)
    runs[experiment_id] = dataclasses.replace(runs[experiment_id], **changes)
    monkeypatch.setattr(controls, "RUNS", MappingProxyType(runs))
    return runs[experiment_id]


@pytest.mark.parametrize("changes, field", [
    ({"ordered_task_ids_sha256": "A" * 64}, "ordered_task_ids_sha256"),
    ({"ordered_task_ids_sha256": "g" * 64}, "ordered_task_ids_sha256"),
    ({"ordered_task_ids_sha256": "a" * 63}, "ordered_task_ids_sha256"),
    ({"wall_timeout_minutes": 171}, "wall_timeout_minutes"),
    ({"wall_timeout_minutes": True}, "wall_timeout_minutes"),
    ({"prior_lineage_spend_usd": Decimal("-0.01")}, "prior_lineage_spend_usd"),
    ({"prior_lineage_spend_usd": Decimal("NaN")}, "prior_lineage_spend_usd"),
    ({"prior_lineage_spend_usd": Decimal("Infinity")}, "prior_lineage_spend_usd"),
    ({"prior_lineage_spend_usd": 3.5}, "prior_lineage_spend_usd"),
    ({"lost_booking_usd": {(INFERENCE_SHA, "t"): Decimal("-1")}}, "lost_booking_usd"),
    ({"lost_booking_usd": {(INFERENCE_SHA, "t"): 1.0}}, "lost_booking_usd"),
    ({"lost_booking_usd": {("B" * 40, "t"): Decimal("1")}}, "lost_booking_usd"),
    ({"lost_booking_usd": {("b" * 39, "t"): Decimal("1")}}, "lost_booking_usd"),
    ({"lost_booking_usd": {(INFERENCE_SHA, ""): Decimal("1")}}, "lost_booking_usd"),
    ({"lost_booking_usd": {(INFERENCE_SHA, " t"): Decimal("1")}}, "lost_booking_usd"),
    ({"lost_booking_usd": {"t": Decimal("1")}}, "lost_booking_usd"),
    ({"lost_booking_usd": {(INFERENCE_SHA, "t", "x"): Decimal("1")}}, "lost_booking_usd"),
])
@pytest.mark.parametrize("experiment_id", [EXP037, EXP038])
def test_the_registry_refuses_an_entry_that_would_skew_the_seed(experiment_id, changes, field):
    # The digest must be lowercase hex, and the two values the grade's seed
    # adds must be finite Decimals of at least 0: a negative one would lower it.
    run = dataclasses.replace(controls.RUNS[experiment_id], **changes)
    problems = controls.registry_problems({experiment_id: run})
    assert problems and all(field in problem for problem in problems)


def test_a_zero_lost_booking_and_a_raised_prior_spend_are_well_formed():
    run = dataclasses.replace(controls.RUNS[EXP037], prior_lineage_spend_usd=Decimal("12.5"),
                              lost_booking_usd={(INFERENCE_SHA, _task_ids(EXP037)[0]): Decimal("0")})
    assert controls.registry_problems({EXP037: run}) == []


def test_a_malformed_entry_refuses_the_solve_and_the_grade(tmp_path, monkeypatch, unit_runner, ledgers):
    _patched(monkeypatch, EXP037, prior_lineage_spend_usd=Decimal("-1"))
    ledger = ledgers()
    executor, settings = _executor(ledger)
    runner = executor.runner
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    with pytest.raises(controls.SolBatchControlsRefused) as refused:
        controls.install(executor, **_install_kwargs(
            settings, ledger, workspace, experiment_id=EXP037, task_ids=_task_ids(EXP037)))
    assert str(refused.value) == "sol_batch_registry_invalid"
    assert executor.runner is runner and _made(workspace) == []
    monkeypatch.chdir(BATCH_RUNNER)
    monkeypatch.setattr(grading, "published_solve", _never("a published solve read"))
    with pytest.raises(grading.CombinedUsdRefused, match="registry entry is incomplete"):
        grading.preflight(EXP037, "grading_configs/exp037_v2_sol_max.yaml", INFERENCE_SHA, 1)


def test_the_digest_is_the_one_inference_provenance_publishes():
    for task_ids in (list(controls.FIXED_TASK_IDS), _task_ids(EXP037), _task_ids(EXP038)):
        assert controls.ordered_task_ids_sha256(task_ids) == _ordered_task_ids_sha256(task_ids)


# -- which tasks ----------------------------------------------------------------


def test_exp037_is_the_first_25_of_the_trial_stage_rule():
    catalog = load_task_catalog()
    rule = list(select_trial_run_tasks(catalog))
    plan = _yaml(EXPERIMENTS / "execution_envelope/advance_check_plan.yaml")
    first25 = _task_ids(EXP037)
    assert first25 == rule[:25] == _task_ids("exp034_codex_foundry_trial30")[:25]
    assert first25 == plan["run_sizes"]["trial_run"]["task_ids"][:25]
    run = controls.RUNS[EXP037]
    assert len(first25) == run.task_count == 25
    assert controls.ordered_task_ids_sha256(first25) == run.ordered_task_ids_sha256
    by_id = {task.task_id: task for task in catalog.sorted_tasks()}
    sectors = {by_id[task].sector for task in first25}
    assert sectors == {task.sector for task in catalog.sorted_tasks()} and len(sectors) == 9
    raw = json.loads((EXPERIMENTS / "execution_envelope/gdpval_task_catalog.json").read_text(encoding="utf-8"))
    items = {task["task_id"]: task["rubric_item_count"] for task in raw["tasks"]}
    assert sum(items[task] for task in first25) == 1205


def test_exp038_is_every_other_task_in_exp035s_order():
    every = list(full_run_tasks(load_task_catalog()))
    assert every == _task_ids("exp035_codex_foundry_full220")
    first25, rest = _task_ids(EXP037), _task_ids(EXP038)
    assert rest == [task for task in every if task not in set(first25)]
    assert set(first25).isdisjoint(rest) and sorted(first25 + rest) == sorted(every)
    run = controls.RUNS[EXP038]
    assert len(rest) == run.task_count == 195
    assert controls.ordered_task_ids_sha256(rest) == run.ordered_task_ids_sha256


def test_exp039_and_exp040_are_exp038s_list_cut_in_two_in_order():
    rest = _task_ids(EXP038)
    first, second = _task_ids(EXP039), _task_ids(EXP040)
    # The cut keeps exp038's order: the first 98, then the other 97.
    assert first == rest[:98] and second == rest[98:] and first + second == rest
    assert set(first).isdisjoint(second) and set(first + second).isdisjoint(_task_ids(EXP037))
    for name, tasks in ((EXP039, first), (EXP040, second)):
        run = controls.RUNS[name]
        assert len(tasks) == run.task_count
        assert controls.ordered_task_ids_sha256(tasks) == run.ordered_task_ids_sha256
    # Every industry lands in both halves.
    by_id = {task.task_id: task for task in load_task_catalog().sorted_tasks()}
    for tasks in (first, second):
        assert len({by_id[task].sector for task in tasks}) == 9


#: exp039's and exp040's zeros that are not Azure-side failures: content filter
#: (no deliverables) and grader-side (a selection error, every item excluded).
#: The owner's retry covers none of them.
NOT_RETRIED_ZEROS = {
    "1bff4551-1d54-4e37-b2e0-d5c3f2ea4a45", "22c0809b-f8db-489e-93b3-b4da225e3e0e",
    "afe56d05-dac8-47d7-a233-ad1d035ca5bd", "e4f664ea-0e5c-4e4e-a0d3-a87a33da947a",
    "5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d", "7de33b48-5163-4f50-b5f3-8deea8185e57",
}


#: The parents' root grades the readout reads, by grader source fingerprint: a
#: later grader-side regrade of either lands a second root grade beside it, as
#: exp036's selector-fix regrade did.
PARENT_GRADE_SOURCES = {EXP039: "src_f5fce752e314d028", EXP040: "src_ee5c88d4c83496a7"}


def _root_grade(experiment_id: str) -> dict:
    source = PARENT_GRADE_SOURCES[experiment_id]
    (path,) = sorted((REPO_ROOT / "data/grades").glob(f"{experiment_id}__judge_*__{source}__v2.2.json"))
    return json.loads(path.read_text(encoding="utf-8"))


def test_a_parents_second_root_grade_does_not_move_the_one_exp041_is_checked_against(tmp_path, monkeypatch):
    grades = tmp_path / "data/grades"
    grades.mkdir(parents=True)
    for parent, source in PARENT_GRADE_SOURCES.items():
        (path,) = sorted((REPO_ROOT / "data/grades").glob(f"{parent}__judge_*__{source}__v2.2.json"))
        (grades / path.name).write_bytes(path.read_bytes())
        # A grader-side regrade of the same inference lands beside it.
        regrade = json.loads(path.read_text(encoding="utf-8"))
        regrade["tasks"] = []
        (grades / path.name.replace(source, "src_0123456789abcdef")).write_text(json.dumps(regrade), encoding="utf-8")
    monkeypatch.setitem(globals(), "REPO_ROOT", tmp_path)
    for parent in PARENT_GRADE_SOURCES:
        assert len(list(grades.glob(f"{parent}__judge_*__v2.2.json"))) == 2
        assert len(_root_grade(parent)["tasks"]) in (98, 97)


def test_exp041_is_the_ten_azure_side_failures_in_exp038s_order():
    ids = _task_ids(EXP041)
    assert ids == [task for task in _task_ids(EXP038) if task in set(ids)]
    # 1-based #20, #36, #43 and #54 of exp039, then #82-#87 of exp040.
    assert [_task_ids(EXP039).index(task) for task in ids[:4]] == [19, 35, 42, 53]
    assert ids[4:] == _task_ids(EXP040)[81:87]
    run = controls.RUNS[EXP041]
    assert len(ids) == len(set(ids)) == run.task_count == 10
    assert controls.ordered_task_ids_sha256(ids) == _ordered_task_ids_sha256(ids) == run.ordered_task_ids_sha256 == (
        "58675014aed6ab580517aca4abd58d7d8f074cec8fd95bfcc63c0bf8b1be8cf2")
    raw = json.loads((EXPERIMENTS / "execution_envelope/gdpval_task_catalog.json").read_text(encoding="utf-8"))
    items = {task["task_id"]: task["rubric_item_count"] for task in raw["tasks"]}
    assert sum(items[task] for task in ids) == 550
    # Each one is a no-deliverables zero in its parent's root grade, and the
    # parents' other zeros are the ones the retry does not cover.
    zeros: dict[str, str] = {}
    for parent, tasks in ((EXP039, ids[:4]), (EXP040, ids[4:])):
        rows = {row["task_id"]: row for row in _root_grade(parent)["tasks"]}
        for task in tasks:
            assert rows[task]["error"] == "no_deliverables", task
        zeros.update({task: row["error"] for task, row in rows.items() if row["error"] is not None})
    assert set(zeros) - set(ids) == NOT_RETRIED_ZEROS
    assert set(ids).isdisjoint(_task_ids(EXP037))
    # exp037's measured wall clock per task: ten fit one 170-minute leg.
    assert 10 * max(EXP037_MINUTES_PER_TASK) <= controls.RUNS[EXP041].wall_timeout_minutes == 170


#: The owner's words for exp041, quoted on both sides of the twin tables.
EXP041_OWNER_WORDS = ('"Azure 오류 10건"', '"USD 220 (추천)"')


def _remaining_list_limit(experiment_id: str) -> Decimal:
    """2,500 minus what the parent's final journal's close line says is committed."""
    closes = []
    for path in (REPO_ROOT / grading.JOURNAL_DIR / experiment_id).glob("run-*.combined_usd.jsonl"):
        last = json.loads(path.read_text(encoding="utf-8").splitlines()[-1])
        assert last["event"] == "close", path.name
        closes.append((last["closed_at"], Decimal(last["committed_usd"])))
    committed = max(closes)[1]
    return controls.RUNS[experiment_id].ceiling_usd - committed


def test_exp041_holds_the_owner_approved_ceiling_on_the_tenant_basis():
    run = controls.RUNS[EXP041]
    approval = _sol_batch_approvals()[EXP041]
    assert approval is grading.EXP041_RETRY10 and approval.config_name == run.grading_config_name
    assert run.approval.startswith("owner 2026-11-26") and approval.approved.startswith("2026-11-26 owner")
    for words in EXP041_OWNER_WORDS:
        assert words in run.approval and words in approval.approved
    assert "USD 220" in run.approval and "USD 220" in approval.approved
    # 220 = 150 solve + 70 grading; attempts start while booked solve <= 120.
    assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd, run.narrative_allowance_usd) == (
        Decimal("220"), Decimal("70"), Decimal("30"), Decimal("2.00"))
    assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal("150"), Decimal("120"))
    assert run.prior_lineage_spend_usd == 0 and dict(run.lost_booking_usd) == {}
    assert run.wall_timeout_minutes == 170
    assert run.booking_basis == approval.booking_basis == controls.BASIS_TENANT_20261126
    assert approval.ceiling_usd == run.ceiling_usd
    tenant = controls.load_booking_rates(controls.BASIS_TENANT_20261126)
    assert run.attempt_reserve_usd >= controls.in_flight_bound_usd(None, rates=tenant) == Decimal("29.385")
    # The parents' remaining limits, from their final journals' close lines.
    # They are list_long_context dollars and the ceiling is tenant dollars, so
    # the ceiling is compared with them only at the worst list/tenant ratio
    # (uncached input, 22.50 / 5.25).
    remainders = [_remaining_list_limit(EXP039), _remaining_list_limit(EXP040)]
    assert remainders == [Decimal("947.31796850"), Decimal("1025.87103700")]
    listed, booked = controls.load_sol_list_rates(), tenant.booked
    ratios = ((listed.input + listed.cache_write) / max(booked.input, booked.cache_write),
              listed.cached_input / booked.cached_input, listed.output / booked.output)
    assert max(ratios) == ratios[0] == Decimal("22.50") / Decimal("5.25")
    assert run.ceiling_usd * Decimal("22.50") / Decimal("5.25") <= min(remainders)


def _comment_prose(text: str, marker: str = "#") -> str:
    """The comment lines of ``text`` as one whitespace-collapsed paragraph."""
    lines = (line.strip() for line in text.splitlines())
    return " ".join(" ".join(line[len(marker):].split()) for line in lines if line.startswith(marker))


def test_exp041s_money_text_names_the_sub_agent_stop_with_its_figures():
    # A turn that names sub-agent threads has no request size, so its row books
    # at list_long_context, and each thread adds the attempt reserve on top.
    run = controls.RUNS[EXP041]
    tenant = controls.load_booking_rates(run.booking_basis)
    row = {"state": "settled", "input_tokens": 400_000, "cached_input_tokens": 300_000, "output_tokens": 2_000,
           "reasoning_tokens": 0}
    unsized = {"tier_request_input_tokens": None}

    def booked(threads: int) -> tuple[Decimal, str]:
        sizes = SimpleNamespace(sub_agent_items=threads, sub_agent_threads=threads)
        bound = controls.sub_agent_bound_usd(sizes, rates=tenant, reserve=run.attempt_reserve_usd)
        evidence = dict(unsized, sub_agent_usd=bound) if bound is not None else unsized
        return controls.book_row(row, rates=tenant, reserve=run.attempt_reserve_usd, evidence=evidence)

    assert booked(0) == (Decimal("2.64"), "settled")
    assert booked(3) == (Decimal("92.64"), "settled_with_sub_agents")
    assert booked(4) == (Decimal("122.64"), "settled_with_sub_agents")
    admit = run.admit_while_at_most_usd
    # Four threads in one turn close the gate after the first task; one in
    # each turn closes it after the fourth.
    assert booked(3)[0] <= admit < booked(4)[0]
    assert 3 * booked(1)[0] <= admit < 4 * booked(1)[0]
    # The money text says so wherever it describes the gate.
    controls_text = (BATCH_RUNNER / "sol_batch_controls.py").read_text(encoding="utf-8")
    entry = controls_text[controls_text.index("# Owner approval 2026-11-26"):controls_text.index('experiment_id="exp041_sol_retry10"')]
    header = (EXPERIMENTS / f"{EXP041}.yaml").read_text(encoding="utf-8").split("\nexperiment:")[0]
    changelog = (REPO_ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    changelog = " ".join(changelog[changelog.index("Register `exp041_sol_retry10`"):].split("\n- ")[0].split())
    for text in (_comment_prose(entry), _comment_prose(header), changelog.replace("`", "")):
        for phrase in ("plus 30 per sub-agent thread",
                       "four threads in one turn, or one in each of four turns, close the gate",
                       "booking-rule stop, not an Azure cascade",
                       "within 0.27 of its bill (192.57 against 192.84)"):
            assert phrase in text, phrase


def test_exp041s_header_does_not_send_its_reader_to_exp037s_reserve():
    header = _comment_prose((EXPERIMENTS / f"{EXP041}.yaml").read_text(encoding="utf-8").split("\nexperiment:")[0])
    assert "the money and relay rules are exp037's" not in header
    assert ("the attempt reserve here is 30, on tenant_observed_20261126, not exp037's 51 at the list meter"
            in header)
    exp037 = _comment_prose((EXPERIMENTS / f"{EXP037}.yaml").read_text(encoding="utf-8").split("\nexperiment:")[0])
    assert "plus the 51 attempt reserve" in exp037 and controls.RUNS[EXP041].attempt_reserve_usd == 30


# -- the experiment files ---------------------------------------------------------


@pytest.mark.parametrize("experiment_id", [EXP036, EXP037, EXP038, EXP039, EXP040, EXP041, EXP047, EXP048, EXP049,
                                           EXP050, EXP051, EXP052, EXP053, EXP056, EXP057, EXP058, EXP060,
                                           EXP061, EXP062, EXP063, EXP064])
def test_every_registered_run_is_exp036s_setup_on_its_own_tasks(experiment_id):
    run = controls.RUNS[experiment_id]
    document = _yaml(EXPERIMENTS / f"{experiment_id}.yaml")
    exp033 = _yaml(EXPERIMENTS / "exp033_codex_foundry_fixed5.yaml")
    assert document["experiment"]["id"] == experiment_id
    assert document["data"]["source"] == f"HyeonSang/{experiment_id}"
    # exp033's prompt, byte for byte: no format hint was added anywhere.
    assert document["condition_a"]["prompt"] == exp033["condition_a"]["prompt"]
    assert document["condition_a"]["qa"]["enabled"] is False
    profile = controls.PROFILES[run.model]
    assert document["condition_a"]["model"]["deployment"] == profile.slug == run.model
    execution = document["execution"]
    assert execution["mode"] == "codex_foundry"
    assert {key: execution["codex"][key] for key in (
        "model", "reasoning_effort", "model_context_window", "request_max_retries", "stream_max_retries")} == {
        "model": profile.slug, "reasoning_effort": controls.REASONING_EFFORT,
        "model_context_window": profile.requested_window, "request_max_retries": 0, "stream_max_retries": 0}
    assert execution["timeout"] == controls.ATTEMPT_TIMEOUT_SECONDS
    assert execution["max_retries"] == controls.MAX_RETRIES and execution["resume_max_rounds"] == 0
    assert execution["install_libreoffice"] is True
    assert execution["wall_timeout"] == run.wall_timeout_minutes == 170
    assert 0 <= execution["relay_max_runs"] <= 10


#: Every (execution.mode, model.provider, model.deployment, execution.codex.model)
#: an experiment file names today, at the top level of experiments/ or one
#: directory down (batch-run.yml dispatches a name of either depth), other
#: than the registered Sol batch runs. Step 2 calls install() for
#: codex_foundry only; the other modes never meet the gate, so a profiled
#: model may not appear here without a review.
PINNED_MODEL_TUPLES = frozenset({
    ("code_interpreter", "azure", "gpt-5.2-chat", None),
    (None, "azure", "gpt-5.2-chat", None),
    ("subprocess", "azure", "gpt-5.2-chat", None),
    ("subprocess", "azure", "gpt-5.4", None),
    ("subprocess", "azure", "gpt-5.4-mini", None),
    ("sandbox", "azure", "gpt-5.4", None),
    ("none", "azure", "gold-deliverable", None),
    # execution_envelope/exp032_envelope_azure_code_interpreter.yaml.
    ("code_interpreter", "azure", "gpt-5.4", None),
    # exp033 to exp035: the legacy carve-out (UNGATED_LEGACY_MODELS).
    ("codex_foundry", "azure", "gpt-5.4", "gpt-5.4"),
    # exp043 to exp046: GitHub Copilot, outside the Foundry gate by design.
    (None, "github_copilot", "gpt-5.6-sol", None),
})
#: Every (execution.mode, preprocessor type, model.provider, model.deployment)
#: an experiment file's preprocessors name today. Step 2 runs them on clients
#: of their own, outside any USD gate, so a deployment may not appear here
#: without a review; in codex_foundry install() refuses every preprocessor
#: except the one list a registered run pins (the audio sample, whose rows the
#: gate books at gpt-audio-1.5's worst case).
PINNED_PREPROCESSOR_TUPLES = frozenset({
    ("codex_foundry", "audio_analyzer", "azure", "gpt-audio-1.5"),
    ("sandbox", "audio_analyzer", "azure", "gpt-audio-1.5"),
    ("sandbox", "video_analyzer", "azure", "gpt-5.4"),
    ("subprocess", "audio_analyzer", "azure", "gpt-audio-1.5"),
    ("subprocess", "video_analyzer", "azure", "gpt-5.4"),
})


def _experiment_files() -> list[Path]:
    """Every YAML batch-run.yml can dispatch: experiments/<name> or experiments/<dir>/<name>."""
    return sorted([*EXPERIMENTS.glob("*.yaml"), *EXPERIMENTS.glob("*/*.yaml")])


def test_no_experiment_yaml_names_an_unprofiled_or_ungated_model():
    seen, seen_preprocessors = set(), set()
    files = _experiment_files()
    assert any(path.parent != EXPERIMENTS for path in files)
    for path in files:
        name = path.relative_to(EXPERIMENTS).as_posix()
        # gpt-6 text only in a top-level file registered as an Astra run.
        astra_run = (path.parent == EXPERIMENTS and path.stem in controls.RUNS
                     and controls.RUNS[path.stem].model in (controls.ASTRA_MODEL, controls.ASTRA62_MODEL))
        assert astra_run or "gpt-6" not in path.read_text(encoding="utf-8").lower(), name
        document = _yaml(path)
        if not isinstance(document, dict):
            continue
        execution = document.get("execution") or {}
        mode, codex = execution.get("mode"), (execution.get("codex") or {}).get("model")
        for key, condition in document.items():
            if not (key.startswith("condition_") and isinstance(condition, dict)):
                continue
            preprocessors = condition.get("preprocessors") or []
            # install() refuses these (sol_batch_preprocessors_refused) unless a top-level registered run
            # pins this exact list.
            if mode == "codex_foundry" and preprocessors:
                pinned = controls.RUNS.get(path.stem) if path.parent == EXPERIMENTS else None
                assert pinned is not None and pinned.preprocessors_sha256 is not None and (
                    controls.preprocessors_sha256(preprocessors) == pinned.preprocessors_sha256), (name, key)
            for preprocessor in preprocessors:
                pp_model = preprocessor.get("model") or {}
                found_pp = (mode, preprocessor.get("type"), pp_model.get("provider"), pp_model.get("deployment"))
                seen_preprocessors.add(found_pp)
                assert found_pp in PINNED_PREPROCESSOR_TUPLES, (name, key, found_pp)
            model = condition.get("model") or {}
            found = (mode, model.get("provider"), model.get("deployment"), codex)
            seen.add(found)
            if found in PINNED_MODEL_TUPLES:
                continue
            # Anything else is a registered codex_foundry run of a runnable profile, at the top level.
            profile = controls.profile_for_model(codex)
            assert (path.parent == EXPERIMENTS and mode == "codex_foundry" and profile is not None
                    and profile.runnable and codex == profile.slug == model.get("deployment")
                    and path.stem in controls.RUNS and controls.RUNS[path.stem].model == profile.slug), (
                name, key, found)
    assert PINNED_MODEL_TUPLES < seen
    assert seen - PINNED_MODEL_TUPLES == {("codex_foundry", "azure", "gpt-5.6-sol", "gpt-5.6-sol"),
                                          ("codex_foundry", "azure", "gpt-6-astra", "gpt-6-astra"),
                                          ("codex_foundry", "azure", "gpt-6.2-astra", "gpt-6.2-astra")}
    assert seen_preprocessors == PINNED_PREPROCESSOR_TUPLES


def _copied_experiments(tmp_path: Path, monkeypatch) -> Path:
    """Today's experiment files under tmp_path, which the guard then scans instead."""
    root = tmp_path / "experiments"
    for path in _experiment_files():
        target = root / path.relative_to(EXPERIMENTS)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, target)
    monkeypatch.setitem(globals(), "EXPERIMENTS", root)
    return root


def _with_preprocessor(document: dict, deployment: str, kind: str = "video_analyzer") -> dict:
    document["condition_a"]["preprocessors"] = [{"type": kind, "model": {"provider": "azure",
                                                                         "deployment": deployment}}]
    return document


@pytest.mark.parametrize("relative, make", [
    # A subprocess run one directory down, on a deployment no file names today.
    ("execution_envelope/exp998_probe_sub.yaml", lambda: _set_deployment(
        _yaml(EXPERIMENTS / "execution_envelope/exp030_envelope_host_python_process.yaml"), "gpt-5.4-pro")),
    # The legacy codex_foundry run with a preprocessor, at either depth.
    ("execution_envelope/exp999_probe_pp.yaml",
     lambda: _with_preprocessor(_yaml(EXPERIMENTS / "exp033_codex_foundry_fixed5.yaml"), "gpt-5.4")),
    ("exp999_probe_pp.yaml",
     lambda: _with_preprocessor(_yaml(EXPERIMENTS / "exp033_codex_foundry_fixed5.yaml"), "gpt-5.6-sol",
                                "audio_analyzer")),
    # A subprocess run's preprocessor on a deployment no file names today.
    ("exp997_probe_pp.yaml", lambda: _with_preprocessor(
        _yaml(EXPERIMENTS / "execution_envelope/exp030_envelope_host_python_process.yaml"), "gpt-5.4-pro")),
    # Any gpt-6 text, one directory down as well.
    ("execution_envelope/exp996_probe_text.yaml", lambda: _set_deployment(
        _yaml(EXPERIMENTS / "execution_envelope/exp030_envelope_host_python_process.yaml"), "gpt-6-astra")),
    # gpt-6 text in a registered Sol run's file.
    ("exp049_sol_ctl20.yaml", lambda: _with_description(_yaml(EXPERIMENTS / "exp049_sol_ctl20.yaml"),
                                                         "compare with gpt-6-astra")),
    # An unregistered top-level Astra run.
    (f"{UNREGISTERED_ASTRA}.yaml", lambda: _renamed(_yaml(EXPERIMENTS / "exp048_astra_head20.yaml"),
                                                    UNREGISTERED_ASTRA)),
], ids=["subdir-model", "subdir-codex-pp", "top-codex-pp", "pinned-mode-pp", "subdir-gpt6", "sol-gpt6-text",
        "unregistered-astra"])
def test_the_model_guard_sees_every_dispatchable_file(tmp_path, monkeypatch, relative, make):
    document = make()
    root = _copied_experiments(tmp_path, monkeypatch)
    test_no_experiment_yaml_names_an_unprofiled_or_ungated_model()
    (root / relative).write_text(yaml.safe_dump(document, sort_keys=False), encoding="utf-8")
    with pytest.raises(AssertionError):
        test_no_experiment_yaml_names_an_unprofiled_or_ungated_model()


def _set_deployment(document: dict, deployment: str) -> dict:
    document["condition_a"]["model"]["deployment"] = deployment
    return document


def _with_description(document: dict, text: str) -> dict:
    document["experiment"]["description"] = text
    return document


def _renamed(document: dict, experiment_id: str) -> dict:
    document["experiment"]["id"] = experiment_id
    return document


def test_the_relay_legs_cover_the_measured_rate_with_room():
    legs = {name: _yaml(EXPERIMENTS / f"{name}.yaml")["execution"]["relay_max_runs"] + 1
            for name in (EXP037, EXP038)}
    work_minutes = {name: controls.RUNS[name].task_count * EXP036_SECONDS_PER_TASK / 60 for name in legs}
    # exp037: six legs, room for four times exp036's rate.
    assert legs[EXP037] * 170 >= 4 * work_minutes[EXP037]
    # exp038: exp036's rate needs eight legs (7.5); eleven also cover a
    # quarter more than that rate.
    assert math.ceil(work_minutes[EXP038] / 170) == 8
    assert legs[EXP038] >= math.ceil(1.25 * work_minutes[EXP038] / 170)


@pytest.mark.parametrize("experiment_id", [EXP039, EXP040])
def test_each_half_fits_its_relay_legs_at_exp037s_measured_rate(experiment_id):
    legs = _yaml(EXPERIMENTS / f"{experiment_id}.yaml")["execution"]["relay_max_runs"] + 1
    for minutes in EXP037_MINUTES_PER_TASK:
        work = controls.RUNS[experiment_id].task_count * minutes
        # Seven legs at most at either rate, and a quarter more work still fits.
        assert math.ceil(work / 170) <= 7
        assert legs >= math.ceil(1.25 * work / 170)


@pytest.mark.parametrize("experiment_id", [EXP036, EXP037, EXP038, EXP039, EXP040, EXP041, EXP047, EXP048, EXP049,
                                           EXP050, EXP051, EXP052, EXP053, EXP056, EXP057, EXP058, EXP060,
                                           EXP061, EXP062, EXP063, EXP064])
def test_every_registered_config_is_the_template_and_fits_the_name_budget(monkeypatch, experiment_id):
    monkeypatch.chdir(BATCH_RUNNER)
    name = controls.RUNS[experiment_id].grading_config_name
    assert {approval.experiment_id: approval.config_name
            for approval in _sol_batch_approvals().values()}[experiment_id] == name
    path = f"grading_configs/{name}.yaml"
    config = _yaml(BATCH_RUNNER / path)
    template = _yaml(BATCH_RUNNER / grading.TEMPLATE)
    assert config["config_name"] == name
    assert all(config[block] == template[block] for block in grading.TEMPLATE_BLOCKS)
    # No pinned subset: the grade covers every published task and is never diagnostic.
    assert "rerun_identity" not in config
    out = grading.check_name_budget(step8, config, path, experiment_id, INFERENCE_SHA)
    assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


# -- the solve side ---------------------------------------------------------------


def _install_args(experiment_id: str, task_ids: list[str], workspace: Path, **overrides):
    values = dict(experiment_id=experiment_id, condition_key="condition_a",
                  codex_settings=SimpleNamespace(model="gpt-5.6-sol"), cost_ledger=None,
                  run_id=f"{experiment_id}:1:1", task_ids=task_ids, max_retries=3, resume_max_rounds=0,
                  task_deadlines=None, restored_progress=None, workspace=workspace, wall_timeout=170)
    values.update(overrides)
    if not (Path(values["workspace"]) / controls.PREPARED_NAME).exists():
        _prepared(values["workspace"])
    return values


def test_a_run_registered_without_approval_is_refused_before_anything(tmp_path, capsys):
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused) as refused:
        controls.install(executor, **_install_args(EXP038, _task_ids(EXP038), tmp_path))
    assert str(refused.value) == "sol_batch_run_not_approved"
    assert executor.runner is runner and _made(tmp_path) == []
    assert capsys.readouterr().out == ""


def test_exp037_installs_only_with_its_own_tasks_and_its_own_money(tmp_path, capsys, unit_runner, ledgers):
    ledger = ledgers()
    executor, settings = _executor(ledger)
    runner = executor.runner
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    with pytest.raises(controls.SolBatchControlsRefused) as refused:
        controls.install(executor, **_install_kwargs(settings, ledger, workspace, experiment_id=EXP037))
    assert str(refused.value) == "sol_batch_task_set_drift"
    assert executor.runner is runner and _made(workspace) == []

    session = controls.install(executor, **_install_kwargs(
        settings, ledger, workspace, experiment_id=EXP037, task_ids=_task_ids(EXP037)))
    assert session.run is controls.RUNS[EXP037] and executor.runner is not runner
    record = json.loads((workspace / "sol_batch_controls_condition_a.json").read_text(encoding="utf-8"))
    assert record["header"]["experiment_id"] == EXP037
    assert record["header"]["registered_run"]["approval"] == controls.RUNS[EXP037].approval
    assert {key: record["header"]["usd"][key] for key in (
        "ceiling", "grading_reserve", "attempt_reserve", "solve_budget", "admit_while_spend_at_most")} == {
        "ceiling": "700.00000000", "grading_reserve": "150.00000000", "attempt_reserve": "51.00000000",
        "solve_budget": "550.00000000", "admit_while_spend_at_most": "499.00000000"}
    banner = capsys.readouterr().out
    assert ('[sol-batch] controls on for exp037_sol_first25 (owner 2026-11-06 ("셋다 예", 01:55 KST; '
            '"700으로 올려", 12:30 KST))') in banner
    assert "USD gate: 700 ceiling − 150 grading = 550 solve budget; 51 reserve per attempt" in banner
    assert "attempts start while booked spend ≤ 499.00" in banner


def test_exp037s_gate_admits_through_499_and_books_unreported_usage_at_51(tmp_path):
    from core.cost_receipts import STATE_RESERVED

    class Ledger:
        run_id = "r"

        def task_ids(self):
            return []

        def calls_for(self, task):
            return []

    run = controls.RUNS[EXP037]
    rates = controls.load_sol_list_rates()

    def session(seed: Decimal) -> controls.SolBatchSession:
        return controls.SolBatchSession(run=run, ledger=Ledger(), rates=rates, record_path=tmp_path / "r.json",
                                        seed_usd=seed, prior_legs_usd=Decimal(0), window_mismatch=False, header={})

    assert session(Decimal("499")).admit("t")[0] is None
    refusal, decision = session(Decimal("499.00000001")).admit("t")
    assert refusal == controls.USD_CEILING_REACHED
    assert decision == {"spend_before_usd": "499.00000001", "reserve_usd": "51.00000000",
                        "solve_budget_usd": "550.00000000"}
    assert controls.book_row({"state": STATE_RESERVED}, rates=rates, reserve=run.attempt_reserve_usd) == (
        Decimal("51"), "usage_unreported")


# -- the grade side ---------------------------------------------------------------


def test_the_unapproved_pair_is_refused_before_any_download(monkeypatch):
    monkeypatch.chdir(BATCH_RUNNER)
    # published_solve binds _fetch as its default when it is defined, so
    # patching _fetch could never fire; trap the readers themselves.
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))
    for ask in (grading.applies, grading.approval_for):
        with pytest.raises(grading.CombinedUsdRefused, match="registered but not approved for spending"):
            ask(EXP038, "grading_configs/exp038_v2_sol_max.yaml")
    with pytest.raises(grading.CombinedUsdRefused, match="registered but not approved for spending") as refused:
        grading.preflight(EXP038, "grading_configs/exp038_v2_sol_max.yaml", INFERENCE_SHA, 1)
    assert refused.value.code == grading.UNVERIFIED


@pytest.mark.parametrize("narrowing", [["--tasks", "0ed38524-a4ad-405f-9dee-7b2252659aad"], ["--limit", "3"],
                                       ["--tasks", "0ed38524-a4ad-405f-9dee-7b2252659aad", "--limit", "1"]],
                         ids=["tasks", "limit", "both"])
@pytest.mark.parametrize("experiment_id", [EXP037, EXP038, EXP039, EXP040, EXP041])
def test_a_sol_220_grade_cannot_be_narrowed_to_a_subset(tmp_path, monkeypatch, capsys, experiment_id, narrowing):
    # The approval, not the dispatch, defines the scope: a subset would be a
    # _diagnostic/ grade paid under a ceiling sized for the whole stage.
    # Refused from the arguments alone, before the preflight or a journal.
    monkeypatch.chdir(BATCH_RUNNER)
    monkeypatch.setattr(grading, "preflight", _never("the preflight"))
    monkeypatch.setattr(step8, "main", _never("step 8"))
    monkeypatch.setattr(step8, "_repo_root", lambda: tmp_path)
    config = controls.RUNS[experiment_id].grading_config_name
    argv = [experiment_id, "--config", f"grading_configs/{config}.yaml", "--source", "local", *narrowing]
    assert grading.run(argv, INFERENCE_SHA) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED and "whole scope" in refusal["detail"]
    assert not (tmp_path / grading.JOURNAL_DIR).exists()


@pytest.mark.parametrize("experiment_id, config", [
    (EXP037, "exp036_v2_sol_max"), (EXP036, "exp037_v2_sol_max"), (EXP038, "exp037_v2_sol_max"),
    (EXP039, "exp040_v2_sol_max"), (EXP040, "exp039_v2_sol_max"), (EXP039, "exp038_v2_sol_max"),
    (EXP041, "exp040_v2_sol_max"), (EXP040, "exp041_v2_sol_max"),
    ("exp035_codex_foundry_full220", "exp037_v2_sol_max"),
    (EXP039, "exp037_panel_r2"), (EXP036, "exp047_v2_sol_max"),
])
def test_runs_and_configs_only_grade_their_own_pair(monkeypatch, experiment_id, config):
    monkeypatch.chdir(BATCH_RUNNER)
    with pytest.raises(grading.CombinedUsdRefused, match="only grade each other"):
        grading.applies(experiment_id, f"grading_configs/{config}.yaml")


def _publish(tmp_path: Path, experiment_id: str, ordered: list[str], rows: list[str] | None = None):
    report = tmp_path / "self_report.json"
    task_rows = [{"task_id": task, "status": "success",
                  "observability": {"budget_metrics": {"conservative_cost_usd": 1.0}}}
                 for task in (ordered if rows is None else rows)]
    report.write_text(json.dumps({"meta": {"experiment_id": experiment_id, "ordered_task_ids": ordered},
                                  "task_results": task_rows}), encoding="utf-8")
    return lambda repo_id, filename, revision: report if filename == "self_report.json" else None


def test_the_grade_covers_the_whole_registered_task_list_or_refuses(tmp_path):
    run = controls.RUNS[EXP037]
    tasks = _task_ids(EXP037)
    repo = f"HyeonSang/{EXP037}"
    fetch = _publish(tmp_path, EXP037, tasks)
    assert grading.published_solve(repo, INFERENCE_SHA, run, fetch=fetch) == (Decimal(25), Decimal(0), "absent")
    for ordered, rows in ((tasks[:24], None), (list(reversed(tasks)), None), (tasks + tasks[:1], None),
                          (tasks, tasks[:24]), (tasks, list(reversed(tasks)))):
        with pytest.raises(grading.CombinedUsdRefused, match="not the registered one"):
            grading.published_solve(repo, INFERENCE_SHA, run, fetch=_publish(tmp_path, EXP037, ordered, rows))


def _grade(path: Path, run_id: str | None, attempt: str = "1") -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    evidence = {} if run_id is None else {"observation": {"run_id": run_id, "run_attempt": attempt}}
    path.write_text(json.dumps({"run_status": "partial", "runner_evidence": evidence}), encoding="utf-8")
    return path


def test_a_committed_grade_whose_run_left_no_journal_refuses_the_next_grade(tmp_path):
    stem = f"{EXP037}__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_0123456789abcdef__x"
    grades = tmp_path / "data/grades"
    journal = {"path": f"data/grades/_combined_usd/{EXP037}/run-41-1.combined_usd.jsonl"}
    _grade(grades / f"{stem}.json", "41")
    # Its progress files carry no runner evidence and are not grades.
    _grade(grades / "_progress" / f"{stem}__0ed38524-a4ad-405f-9dee-7b2252659aad.json", None)
    grading.check_grade_writers(tmp_path, EXP037, "exp037_v2_sol_max", [journal])
    with pytest.raises(grading.CombinedUsdRefused, match="run 41 attempt 1, whose combined USD journal"):
        grading.check_grade_writers(tmp_path, EXP037, "exp037_v2_sol_max", [])
    _grade(grades / "_diagnostic" / ("a" * 64) / f"{stem}.json", "42")
    with pytest.raises(grading.CombinedUsdRefused, match="run 42"):
        grading.check_grade_writers(tmp_path, EXP037, "exp037_v2_sol_max", [journal])
    both = [journal, {"path": f"data/grades/_combined_usd/{EXP037}/run-42-1.combined_usd.jsonl"}]
    grading.check_grade_writers(tmp_path, EXP037, "exp037_v2_sol_max", both)
    _grade(grades / f"{stem}.json", None)
    with pytest.raises(grading.CombinedUsdRefused, match="names no grading run"):
        grading.check_grade_writers(tmp_path, EXP037, "exp037_v2_sol_max", both)


def test_exp036s_published_grade_names_its_committed_journal():
    _, journals = grading.prior_grading(REPO_ROOT, EXP036)
    grading.check_grade_writers(REPO_ROOT, EXP036, "exp036_v2_sol_max", journals)
    # The first exp036 grade's writer. A later exp036 regrade adds its own
    # journal beside it, which the writer check above must also find.
    assert "run-42039154052-1.combined_usd.jsonl" in [Path(entry["path"]).name for entry in journals]


def test_a_registered_run_is_graded_only_from_the_file_named_after_it(tmp_path, monkeypatch):
    (tmp_path / "experiments").mkdir()
    (tmp_path / "grading_configs").mkdir()
    shutil.copy(EXPERIMENTS / f"{EXP037}.yaml", tmp_path / "experiments" / "exp037_copy.yaml")
    shutil.copy(BATCH_RUNNER / "grading_configs/exp037_v2_sol_max.yaml", tmp_path / "grading_configs")
    monkeypatch.chdir(tmp_path)
    # The copy declares exp037's id, so it finds exp037's approval; the
    # preflight then refuses it before reading anything published, because its
    # journals would open a second, empty directory under the copy's name.
    assert grading.approval_for("exp037_copy", "grading_configs/exp037_v2_sol_max.yaml") is grading.EXP037_FIRST25
    with pytest.raises(grading.CombinedUsdRefused, match="own YAML name"):
        grading.preflight("exp037_copy", "grading_configs/exp037_v2_sol_max.yaml", INFERENCE_SHA, 1)


def test_the_next_chunk_waits_for_this_chunks_journal():
    ordered = _yaml(WORKFLOW)["jobs"]["grade"]["steps"]
    names = [step.get("name") for step in ordered]
    steps = {step.get("name"): step for step in ordered}
    journal = steps["Commit combined solve+grade USD journal"]
    retrigger = steps["Auto-retrigger next chunk (time budget hit)"]
    # What already makes the retrigger wait: the journal step runs first and
    # a failed push fails the job, and the retrigger's `if` names no status
    # function, so GitHub adds success().
    assert names.index(journal["name"]) < names.index(retrigger["name"])
    assert "continue-on-error" not in journal and "continue-on-error" not in retrigger
    assert not any(check in retrigger["if"] for check in ("always()", "failure()", "cancelled()"))
    # The clause that states it where it is used.
    assert journal["id"] == "usd_journal"
    assert "steps.commit_grade.outputs.committed == 'true'" in retrigger["if"]
    assert ("(steps.sol_usd.outputs.enabled != 'true' || steps.usd_journal.outcome == 'success')"
            in retrigger["if"])
