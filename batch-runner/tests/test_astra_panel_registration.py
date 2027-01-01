"""The gpt-6-astra plan's registrations (PR-C): three solve runs and four Sol panel regrades.

None was approved at registration. P1's approval PR (2026-12-18) approved exp047_astra_fixed5 at the figures
PR-C registered for it. P2's approval PR (2026-12-18) approves the other six: exp048_astra_head20 at the USD 225
the plan's rule gives after P1 (docs/astra-preregistration-amendment-3.md), exp049_sol_ctl20 and the four
regrades at their registered figures. P2b's two runs over the extension (exp050_astra_ext25, exp051_sol_ctl25)
are registered and approved together on 2026-12-19; test_astra_p2b_registration.py holds them. The Astra 220
completion's two (exp052_astra_rest88, exp053_astra_rest87), on 2026-12-21, are in test_astra_220_registration.py,
the audio sample's two (exp054_astra_audio4, exp055_sol_audio4) in test_audio_sample_registration.py, its
rerun's two (exp057_astra_notes3, exp058_sol_notes3) in test_audio_notes_registration.py, gpt-6.2-astra's first run
(exp060_a62_head45) in test_astra62_head45_registration.py, the Astra 220's one retry round (exp056_astra_retry)
in test_astra_retry_registration.py, six tasks once more on gpt-5.6-sol (exp063_sol_marked6) in
test_sol_marked_registration.py, gpt-6.2-astra's other 175 tasks (exp061_a62_rest88, exp062_a62_rest87) in
test_astra62_rest175_registration.py, and the one retry round of its 220 (exp064_a62_retry) in
test_a62_retry_registration.py.

* exp047_astra_fixed5 (exp036's five), exp048_astra_head20 and
  exp049_sol_ctl20 (the frozen 20-task headroom panel) in
  sol_batch_controls.RUNS and their twins in sol_batch_grading.APPROVALS,
  with exp035's template blocks byte for byte in their grading configs.
* The four regrades of exp042's Sol parts at run ordinal 2, each pinning
  the panel tasks the composite takes from that part, in its upload order.
* The panel and its extension re-derived here from the published grades by
  the pre-registered rule (docs/astra-preregistration.md), never trusted
  from the YAMLs or the doc.
* Run ordinals on approvals: their own journal directory, their own ordinal,
  and grade-run.yml's journal step finding the repeat journal.
* exp036-exp041's entries and computed figures unchanged.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import hashlib
import json
import os
import re
import socket
import subprocess
from collections import Counter
from decimal import ROUND_CEILING, Decimal
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import step8_grade as step8

from .test_sol_batch_controls import _prepared

BATCH_RUNNER = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER.parent
EXPERIMENTS = BATCH_RUNNER / "experiments"
GRADING_CONFIGS = BATCH_RUNNER / "grading_configs"
GRADES = REPO_ROOT / "data/grades"
DOC = REPO_ROOT / "docs/astra-preregistration.md"
WORKFLOW = REPO_ROOT / ".github/workflows/grade-run.yml"
INFERENCE_SHA = "b" * 40

EXP047, EXP048, EXP049 = "exp047_astra_fixed5", "exp048_astra_head20", "exp049_sol_ctl20"
SOL_RUNS = ("exp036_sol_fixed5", "exp037_sol_first25", "exp038_sol_rest195", "exp039_sol_next98",
            "exp040_sol_last97", "exp041_sol_retry10")
FIXED_FIVE_SHA = "23ede7c52a525584acce5840f69efcb8725ed7523714f5ad92e564cbae7331cd"
PANEL_SHA = "7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e"
PANEL_NEWLINE_SHA = "1b2d22d44905b7637c0553d08d76acd934d0dcdfc7d2f10edc72d6c9ae086952"
EXTENSION_SHA = "fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7"
EXTENSION_NEWLINE_SHA = "c4e0741bb10c4c263058cf118a86b26621e3b4e8da981208da56b60c04ed658e"
SEED = "astra-headroom-v1:"
CUT_OFF = 85
PER_SECTOR = 3
#: The published exp035 grade the pool reads (gpt-5.4 solve, Sol judge).
EXP035_GRADE = (
    "exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3"
    "__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_"
    "fd0db9d9d78d6d54__v2.2.json")
#: The regrades: (run, config, approval, revision, ordered sha, task count, catalogue rubric items).
REGRADES = (
    ("exp037_sol_first25", "exp037_panel_r2", "EXP037_PANEL_R2", "a996421bd618fbc3ccb200b9486423c6be91de4f",
     "0da865d6d10ce9c3e2a505d9a221f3d609cf4bfb4e5a1fe4d9f99fcf45f7c27e", 2, 76),
    ("exp039_sol_next98", "exp039_panel_r2", "EXP039_PANEL_R2", "ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06",
     "fd9233db152d2fa31ad6a6cb75454b9c97b72b4fa8259dbae1a1b1f590498cb8", 7, 378),
    ("exp040_sol_last97", "exp040_panel_r2", "EXP040_PANEL_R2", "e8048ec75f0c582bce29c0f7263c76e6926bbbc9",
     "705397470d3e2c673e83a3dca6caa28baaba0565011372b5134b4291cad20aea", 10, 470),
    ("exp041_sol_retry10", "exp041_panel_r2", "EXP041_PANEL_R2", "08ac4b300b78c0c7f56a20a23d3e6746adacf377",
     "f81b7bc2b0268c1d015aa5859f4478fe9dfae63073b9c710c86703063ce91c75", 1, 53),
)
#: Every pair PR-C registers: (experiment, config).
PAIRS = ((EXP047, "exp047_v2_sol_max"), (EXP048, "exp048_v2_sol_max"), (EXP049, "exp049_v2_sol_max"),
         *((run, config) for run, config, *_ in REGRADES))
#: P1's approval (2026-12-18) and P2's (2026-12-18): every plan run.
APPROVED = {EXP047, EXP048, EXP049}
#: The approved caps: (ceiling, grading reserve, attempt reserve). exp047 and exp049 at their registered
#: figures; exp048 at P1's booked solve per task (18.13 / 5) x 20 x 1.3 + 70 + 60 = 224.28, rounded up to 225
#: (registered at a placeholder 450).
APPROVED_CAPS = {EXP047: ("200", "30", "60"), EXP048: ("225", "70", "60"), EXP049: ("200", "70", "30")}
REGRADE_CAPS = {"exp037_panel_r2": "15", "exp039_panel_r2": "33", "exp040_panel_r2": "39", "exp041_panel_r2": "13"}
#: sha256 of exp036-exp041's RUNS fields, their Sol batch twins and exp035's
#: parity approval (canonical JSON, see _registry_snapshot), as dd14e05a holds
#: them: PR-C's added fields (catalog, run_ordinal) are None and left out.
SNAPSHOT_SHA256 = "9532b81ff7a6c99126382065d7167fc4bc9f5f5bd6567a4ef5936f362e82a8a7"


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in registration tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _yaml(path: Path):
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def _task_ids(experiment_id: str) -> list[str]:
    return _yaml(EXPERIMENTS / f"{experiment_id}.yaml")["data"]["filter"]["task_ids"]


def _never(what: str):
    def called(*args, **kwargs):
        raise AssertionError(f"{what} must not be reached")
    return called


def _newline_sha(ids: list[str]) -> str:
    return hashlib.sha256("\n".join(ids).encode("utf-8")).hexdigest()


# -- the panel, re-derived ------------------------------------------------------


def _grade(grade_id: str) -> dict:
    return json.loads((GRADES / f"{grade_id}.json").read_text(encoding="utf-8"))


def _composite() -> tuple[dict[str, dict], dict[str, str], dict[str, dict]]:
    """exp042's Sol rows by task, the part each comes from, and the parts by experiment."""
    composite = json.loads((GRADES / "_composite/exp042_sol_full220.json").read_text(encoding="utf-8"))
    parts = {part["experiment_id"]: part for part in composite["parts"]}
    rows: dict[str, dict] = {}
    source: dict[str, str] = {}
    replaced = {entry["task_id"] for entry in composite["retry_replaces"]}
    for role in ("first_attempt", "retry"):
        for part in composite["parts"]:
            if part["role"] != role:
                continue
            for task in _grade(part["grade_id"])["tasks"]:
                if role == "retry":
                    assert task["task_id"] in replaced
                rows[task["task_id"]] = task
                source[task["task_id"]] = part["experiment_id"]
    assert len(rows) == 220
    return rows, source, parts


def _derive() -> tuple[list[str], list[str], list[str]]:
    """The pool, the panel and the extension, by the pre-registered rule."""
    sol, _source, _parts = _composite()
    gpt54 = {task["task_id"]: task for task in json.loads((GRADES / EXP035_GRADE).read_text(encoding="utf-8"))["tasks"]}
    fixed = set(_task_ids("exp036_sol_fixed5"))
    pool = [task_id for task_id, task in gpt54.items()
            if not task.get("error") and task["pct"] < CUT_OFF and task_id not in fixed
            and task_id in sol and not sol[task_id].get("error")]
    order = sorted(pool, key=lambda task_id: hashlib.sha256((SEED + task_id).encode("utf-8")).hexdigest())
    panel: list[str] = []
    sectors: Counter[str] = Counter()
    for task_id in order:
        sector = sol[task_id]["sector"]
        if sectors[sector] >= PER_SECTOR:
            continue
        panel.append(task_id)
        sectors[sector] += 1
        if len(panel) == 20:
            break
    extension = [task_id for task_id in order if task_id not in panel][:25]
    return pool, panel, extension


def test_the_panel_and_extension_follow_the_rule():
    pool, panel, extension = _derive()
    assert len(pool) == 63
    assert _task_ids(EXP048) == _task_ids(EXP049) == panel
    assert controls.ordered_task_ids_sha256(panel) == PANEL_SHA and _newline_sha(panel) == PANEL_NEWLINE_SHA
    assert controls.ordered_task_ids_sha256(extension) == EXTENSION_SHA
    assert _newline_sha(extension) == EXTENSION_NEWLINE_SHA
    # The extension starts with the four the sector cap skipped.
    assert [task[:8] for task in extension[:4]] == ["76418a2c", "87da214f", "4520f882", "11dcc268"]
    # No P1 or P2 run or regrade names the extension; P2b's two runs solve exactly it
    # (test_astra_p2b_registration.py).
    for name in (EXP047, EXP048, EXP049):
        assert not set(extension) & set(_task_ids(name)), name
    for _run, config, *_rest in REGRADES:
        assert not set(extension) & set(_yaml(GRADING_CONFIGS / f"{config}.yaml")["rerun_identity"]["task_ids"])


def test_the_doc_lists_the_derived_ids_and_hashes():
    _pool, panel, extension = _derive()
    text = DOC.read_text(encoding="utf-8")
    listed = re.findall(r"^\| \d+ \| `([0-9a-f-]{36})` \|$", text, flags=re.MULTILINE)
    assert listed == panel + extension
    for digest in (PANEL_SHA, PANEL_NEWLINE_SHA, EXTENSION_SHA, EXTENSION_NEWLINE_SHA, FIXED_FIVE_SHA,
                   controls.SOL_SINGLE_SLUG_CATALOG_SHA256, controls.CATALOG_SHA256, controls.ASTRA_CATALOG_SHA256,
                   grading.TEMPLATE_SHA256):
        assert digest in text, digest
    assert '"astra-headroom-v1:"' in text and "random.Random(20261217)" in text
    for run, config, _name, revision, ordered, _count, _items in REGRADES:
        assert revision in text and ordered in text and config in text
    # A public file: no private path, address or non-English text.
    assert "/Users/" not in text and "@" not in text
    assert not re.search("[\\u3131-\\ud79d]", text)


def test_exp047_is_exp036s_five_in_exp036s_order():
    assert _task_ids(EXP047) == _task_ids("exp036_sol_fixed5")
    assert controls.ordered_task_ids_sha256(_task_ids(EXP047)) == FIXED_FIVE_SHA


def test_the_regrades_partition_the_panel_by_the_part_the_composite_uses():
    _sol, source, parts = _composite()
    panel = _task_ids(EXP048)
    seen: list[str] = []
    for run, config_name, _name, revision, ordered, count, items in REGRADES:
        config = _yaml(GRADING_CONFIGS / f"{config_name}.yaml")
        identity = config["rerun_identity"]
        expected = [task for task in _task_ids(run) if task in panel and source[task] == run]
        assert identity["task_ids"] == expected and len(expected) == count == identity["expected_task_count"]
        assert identity["experiment_id"] == run
        assert identity["inference_revision"] == revision == _grade(parts[run]["grade_id"])[
            "source_inference_revision"]
        assert identity["rubric_commit_sha"] == "11e7900cdcac61bc4daf59e65feb238acda98fbf"
        assert controls.ordered_task_ids_sha256(expected) == ordered
        catalog = {task["task_id"]: task for task in json.loads(
            (EXPERIMENTS / "execution_envelope/gdpval_task_catalog.json").read_text(encoding="utf-8"))["tasks"]}
        assert sum(catalog[task]["rubric_item_count"] for task in expected) == items
        seen += expected
    assert sorted(seen) == sorted(panel) and len(seen) == len(set(seen)) == 20
    # 46b34f78 is in exp039's list, but the composite takes it from exp041.
    assert "46b34f78-6c06-4416-87e2-77b6d8b20ce9" in _task_ids("exp039_sol_next98")
    assert source["46b34f78-6c06-4416-87e2-77b6d8b20ce9"] == "exp041_sol_retry10"


# -- the registry entries -------------------------------------------------------


def test_the_three_runs_are_registered_exactly_and_approved():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    expected = {
        EXP047: ("exp047_v2_sol_max", 5, FIXED_FIVE_SHA, controls.BASIS_ASTRA_LIST_20261216, controls.ASTRA_MODEL,
                 None),
        EXP048: ("exp048_v2_sol_max", 20, PANEL_SHA, controls.BASIS_ASTRA_LIST_20261216, controls.ASTRA_MODEL, None),
        EXP049: ("exp049_v2_sol_max", 20, PANEL_SHA, controls.BASIS_TENANT_20261126, controls.SOL_MODEL,
                 controls.CATALOG_SOL_SINGLE_SLUG),
    }
    for name, (config, count, digest, basis, model, catalog) in expected.items():
        run = controls.RUNS[name]
        assert (run.grading_config_name, run.task_count, run.ordered_task_ids_sha256, run.booking_basis,
                run.model, run.catalog) == (config, count, digest, basis, model, catalog)
        assert controls.ordered_task_ids_sha256(_task_ids(name)) == digest
        twin = next(approval for approval in grading.APPROVALS if approval.experiment_id == name)
        assert name in APPROVED
        ceiling, grading_reserve, attempt = (Decimal(value) for value in APPROVED_CAPS[name])
        assert run.approval.startswith("owner 2026-12-18 ") and twin.approved.startswith("2026-12-18 owner ")
        assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd,
                run.narrative_allowance_usd) == (ceiling, grading_reserve, attempt, Decimal("2.00"))
        # P2's two runs name the owner's word for P2 and their own cap.
        if name != EXP047:
            assert '"보내", 17:49 UTC: P2' in run.approval and f"USD {APPROVED_CAPS[name][0]} " in run.approval
            assert '"보내", 17:49 UTC): P2' in twin.approved and f"USD {APPROVED_CAPS[name][0]} " in twin.approved
        assert (run.prior_lineage_spend_usd, dict(run.lost_booking_usd), run.wall_timeout_minutes) == (
            Decimal(0), {}, 170)
        assert (twin.config_name, twin.ceiling_usd, twin.solve_seed, twin.exclusive_experiment,
                twin.inference_revision, twin.task_ids_sha256, twin.booking_basis, twin.run_ordinal) == (
            config, ceiling, grading.SOLVE_SEED_SOL_BATCH, True, None, None, controls.BASIS_TENANT_20261126, None)
        assert twin.solve_booking_basis == (basis if model == controls.ASTRA_MODEL else None)


def test_the_four_regrades_are_registered_exactly_and_approved_at_their_registered_split():
    for run, config, name, revision, ordered, count, _items in REGRADES:
        approval = getattr(grading, name)
        assert approval in grading.APPROVALS
        approved = approval.approved
        assert approved.startswith('2026-12-18 owner ("보내", 17:49 UTC): P2, ')
        assert f"regrade {run}'s {count} panel task" in approved and f"USD {REGRADE_CAPS[config]} " in approved
        assert dataclasses.asdict(approval) == dict(
            experiment_id=run, config_name=config, ceiling_usd=Decimal(REGRADE_CAPS[config]),
            solve_seed=grading.SOLVE_SEED_NONE, exclusive_experiment=False, inference_revision=revision,
            task_ids_sha256=ordered, approved=approved, booking_basis=controls.BASIS_TENANT_20261126,
            solve_booking_basis=None, run_ordinal=2, judge_model=grading.SOL_JUDGE)
        assert run in controls.RUNS and controls.RUNS[run].grading_config_name != config
    assert "exp042_sol_full220" not in {approval.experiment_id for approval in grading.APPROVALS}
    # Seven before the plan, PR-C's seven, the two second-judge repeats, P2b's two, the 220 completion's two,
    # the audio sample's two, its rerun's two, gpt-6.2-astra's one, the 220's retry round, exp063_sol_marked6,
    # gpt-6.2-astra's other two and its retry round; then the grader repair's twelve.
    assert len(grading.APPROVALS) - len(grading.REPAIR) == 30 and len(grading.REPAIR) == 12


def test_every_new_pair_fits_the_name_budget(monkeypatch):
    monkeypatch.chdir(BATCH_RUNNER)
    for experiment_id, config_name in PAIRS:
        assert len(experiment_id) + len(config_name) <= grading.NAME_BUDGET_CHARACTERS == 36
        path = f"grading_configs/{config_name}.yaml"
        out = grading.check_name_budget(step8, _yaml(BATCH_RUNNER / path), path, experiment_id, INFERENCE_SHA)
        assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_every_new_config_is_the_template_byte_for_byte(experiment_id, config_name):
    text = (GRADING_CONFIGS / f"{config_name}.yaml").read_text(encoding="utf-8")
    template = (BATCH_RUNNER / grading.TEMPLATE).read_text(encoding="utf-8")
    assert text[text.index("\njudge:"):] == template[template.index("\njudge:"):]
    config, parsed = _yaml(GRADING_CONFIGS / f"{config_name}.yaml"), yaml.safe_load(template)
    assert config["config_name"] == config_name
    assert all(config[block] == parsed[block] for block in grading.TEMPLATE_BLOCKS)
    assert config["judge"]["model"] == "gpt-5.6-sol"
    assert ("rerun_identity" in config) == config_name.endswith("_panel_r2")
    # The grading configs keep their registration text after approval: step 8 hashes the config into the
    # grade (grader_source_hash), so the approval lives in the two registries, not here.
    assert "Registered, not approved" in config["description"]


def test_the_experiment_yamls_are_exp041s_setup_with_their_own_model():
    exp033 = _yaml(EXPERIMENTS / "exp033_codex_foundry_fixed5.yaml")
    controls_blocks = {
        EXP047: (["model"], ["reasoning_effort", "context_window", "prompt", "temperature", "self_qa",
                             "retry_budget", "execution_environment", "tasks"]),
        EXP048: (["model"], ["reasoning_effort", "context_window", "prompt", "temperature", "self_qa",
                             "retry_budget", "execution_environment", "tasks"]),
        EXP049: (["tasks", "codex_catalog"], ["model", "reasoning_effort", "context_window", "prompt",
                                              "temperature", "self_qa", "retry_budget", "execution_environment"]),
    }
    for name, (changed, fixed) in controls_blocks.items():
        text = (EXPERIMENTS / f"{name}.yaml").read_text(encoding="utf-8")
        document = yaml.safe_load(text)
        run = controls.RUNS[name]
        assert document["experiment"]["id"] == name and document["experiment"]["created_at"] == "2026-12-17"
        assert document["control"] == {"fixed": fixed, "changed": changed}
        assert document["data"]["source"] == f"HyeonSang/{name}"
        assert document["condition_a"]["prompt"] == exp033["condition_a"]["prompt"]
        assert document["condition_a"]["model"]["deployment"] == run.model
        assert document["condition_a"]["qa"]["enabled"] is False
        execution = document["execution"]
        assert execution["codex"] == {
            "endpoint_from_route": True, "model": run.model, "reasoning_effort": "max",
            "model_context_window": 1_000_000, "request_max_retries": 0, "stream_max_retries": 0}
        assert (execution["mode"], execution["timeout"], execution["max_retries"], execution["resume_max_rounds"],
                execution["install_libreoffice"], execution["wall_timeout"], execution["relay_max_runs"]) == (
            "codex_foundry", 1800, 3, 0, True, 170, 10)
        assert document["output"] == {"publish_to_hf": True, "submit_to_evals": False}
        assert name in APPROVED
        assert "Approved 2026-12-18" in text and "NOT approved" not in text
        assert "approved separately by the owner" not in text and "Cap to be asked for" not in text
        assert name == EXP047 or "Revised after P1" in text
        # The published description names the approval for P2's runs (exp047's predates that edit).
        assert name == EXP047 or document["experiment"]["description"].endswith("Approved 2026-12-18.")
        assert "approved=" not in text
    assert "gpt-6" not in (EXPERIMENTS / f"{EXP049}.yaml").read_text(encoding="utf-8").lower()
    assert "gpt-6" not in (GRADING_CONFIGS / "exp049_v2_sol_max.yaml").read_text(encoding="utf-8").lower()


# -- approved, and refused before anything without the approval --------------------


def _withdrawn(monkeypatch, experiment_id: str) -> None:
    """A test-local registry with the run's approval and money fields withdrawn, as PR-C registered it."""
    runs = dict(controls.RUNS)
    runs[experiment_id] = dataclasses.replace(
        runs[experiment_id], approval=None, ceiling_usd=None, grading_reserve_usd=None, attempt_reserve_usd=None,
        narrative_allowance_usd=None)
    monkeypatch.setattr(controls, "RUNS", MappingProxyType(runs))
    assert controls.registry_problems() == []


def _install(executor, tmp_path, experiment_id):
    controls.install(executor, experiment_id=experiment_id, condition_key="condition_a",
                     codex_settings=SimpleNamespace(model=controls.RUNS[experiment_id].model), cost_ledger=None,
                     run_id=f"{experiment_id}:1:1", task_ids=_task_ids(experiment_id), max_retries=3,
                     resume_max_rounds=0, task_deadlines=None, restored_progress=None, workspace=tmp_path,
                     wall_timeout=170)


@pytest.mark.parametrize("experiment_id", [EXP047, EXP048, EXP049])
def test_install_refuses_a_plan_run_without_its_approval_before_anything(tmp_path, monkeypatch, experiment_id):
    _withdrawn(monkeypatch, experiment_id)
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP047, EXP048, EXP049])
def test_install_gets_past_the_approval_and_still_refuses_drift_before_anything(tmp_path, experiment_id):
    # Approved, so the refusal is no longer sol_batch_run_not_approved: these bare settings are not the
    # provider settings, and install() still stops before it makes anything.
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


def _preflight_argv(experiment_id: str, config_name: str) -> list[str]:
    argv = ["preflight", "--experiment", experiment_id, "--config", f"grading_configs/{config_name}.yaml",
            "--inference-revision", INFERENCE_SHA, "--shard-count", "1"]
    return argv + (["--run-ordinal", "2"] if config_name.endswith("_panel_r2") else [])


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_the_preflight_refuses_a_pair_without_its_approval_before_any_download(
        monkeypatch, capsys, experiment_id, config_name):
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch", "preflight"):
        monkeypatch.setattr(grading, name, _never(name))
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        dataclasses.replace(approval, approved=None, ceiling_usd=None)
        if (approval.experiment_id, approval.config_name) == (experiment_id, config_name) else approval
        for approval in grading.APPROVALS))
    assert grading.approval_problems() == []
    assert grading.main(_preflight_argv(experiment_id, config_name)) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED
    assert "registered but not approved for spending" in refusal["detail"]


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_the_preflight_admits_every_pair_past_the_approval_check(monkeypatch, experiment_id, config_name):
    # Every pair is approved: main() reaches the preflight itself (stubbed here), with nothing published read
    # first; a regrade at its own run ordinal.
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))

    class Reached(Exception):
        pass

    def preflight(*args, **kwargs):
        raise Reached
    monkeypatch.setattr(grading, "preflight", preflight)
    with pytest.raises(Reached):
        grading.main(_preflight_argv(experiment_id, config_name))


# -- the approved caps ------------------------------------------------------------------


P1_READOUT = BATCH_RUNNER / "docs/run_records/astra_p1_readout_20261218/readout.json"


def test_the_approved_caps_give_the_documented_admit_lines():
    runs = controls.RUNS
    assert controls.registry_problems() == []
    assert {name: (runs[name].solve_budget_usd, runs[name].admit_while_at_most_usd) for name in APPROVED_CAPS} == {
        EXP047: (Decimal(170), Decimal(110)), EXP048: (Decimal(155), Decimal(95)),
        EXP049: (Decimal(130), Decimal(100))}
    # The attempt reserves are the profiles' own (Astra's 60 covers its 59.6925 in-flight bound).
    astra = controls.ASTRA_PROFILE.solve_bases[controls.BASIS_ASTRA_LIST_20261216]
    tenant = controls.SOL_PROFILE.solve_bases[controls.BASIS_TENANT_20261126]
    assert (astra.attempt_reserve_usd, tenant.attempt_reserve_usd) == (Decimal(60), Decimal(30))
    rates = controls.load_booking_rates(controls.BASIS_ASTRA_LIST_20261216)
    assert controls.in_flight_bound_usd(None, rates=rates, window=1_050_000) == Decimal("59.6925")
    assert controls.refused_request_usd(rates) == Decimal("7.56")
    # The plan's reserve of 57 is below that bound and refused.
    low = dict(runs)
    low[EXP048] = dataclasses.replace(low[EXP048], attempt_reserve_usd=Decimal(57))
    assert any(problem.startswith(f"{EXP048}:") for problem in controls.registry_problems(MappingProxyType(low)))
    # Each twin carries its run's ceiling, and the regrades the split.
    for approval in grading.APPROVALS:
        if approval.experiment_id in APPROVED_CAPS and approval.solve_seed == grading.SOLVE_SEED_SOL_BATCH:
            assert approval.ceiling_usd == runs[approval.experiment_id].ceiling_usd
        elif approval.config_name in REGRADE_CAPS:
            assert approval.ceiling_usd == Decimal(REGRADE_CAPS[approval.config_name])
    assert grading.approval_problems() == []
    assert sum(Decimal(value) for value in REGRADE_CAPS.values()) == Decimal(100)


def test_exp048s_cap_is_the_plans_rule_over_p1s_booked_solve():
    # docs/astra-preregistration.md section 12: P1's booked solve per task x 20 x 1.3 + 70 + 60, read from the
    # kept P1 readout and rounded up to the next USD 5.
    readout = json.loads(P1_READOUT.read_text(encoding="utf-8"))["summary"]
    side = readout["usd"]["by_basis"][controls.BASIS_ASTRA_LIST_20261216]
    assert side["solve_stages"] == [EXP047] and readout["denominator"] == 5
    figure = Decimal(str(side["solve"])) / 5 * 20 * Decimal("1.3") + 70 + 60
    assert figure == Decimal("224.276")
    assert (figure / 5).to_integral_value(rounding=ROUND_CEILING) * 5 == controls.RUNS[EXP048].ceiling_usd == 225


def test_the_regrade_split_is_ten_each_plus_sixty_by_rubric_items():
    items = {config: count for _run, config, *_rest, count in REGRADES}
    total = sum(items.values())
    assert total == 977
    shares = {config: Decimal(60) * count / total for config, count in items.items()}
    floors = {config: int(share) for config, share in shares.items()}
    left = 60 - sum(floors.values())
    for config in sorted(shares, key=lambda name: shares[name] - floors[name], reverse=True)[:left]:
        floors[config] += 1
    assert {config: str(10 + value) for config, value in floors.items()} == REGRADE_CAPS


# -- run ordinals on approvals -----------------------------------------------------


def _panel(name: str = "EXP037_PANEL_R2", **changes) -> grading.Approval:
    return dataclasses.replace(getattr(grading, name), **changes)


@pytest.mark.parametrize("changes, problem", [
    ({"run_ordinal": 1}, "a run ordinal is an int from 2 to 10"),
    ({"run_ordinal": 11}, "a run ordinal is an int from 2 to 10"),
    ({"run_ordinal": True}, "a run ordinal is an int from 2 to 10"),
    ({"run_ordinal": "2"}, "a run ordinal is an int from 2 to 10"),
    ({"solve_seed": grading.SOLVE_SEED_SOL_BATCH}, "non-exclusive grading-only repeat"),
    ({"exclusive_experiment": True}, "non-exclusive grading-only repeat"),
])
def test_a_malformed_run_ordinal_approval_is_named(changes, problem):
    entries = tuple(_panel(**changes) if approval is grading.EXP037_PANEL_R2 else approval
                    for approval in grading.APPROVALS)
    assert any(problem in found for found in grading.approval_problems(entries)), grading.approval_problems(entries)


def test_one_approval_per_experiment_and_run_ordinal():
    duplicate = _panel(config_name="e37pr2")
    assert any("a second approval for the experiment" in found
               for found in grading.approval_problems((*grading.APPROVALS, duplicate)))
    # Another ordinal of the same experiment is its own pair.
    fourth = _panel(config_name="e37pr4", run_ordinal=4)
    assert grading.approval_problems((*grading.APPROVALS, fourth)) == []


def test_max_run_ordinal_is_step8s():
    assert grading.MAX_RUN_ORDINAL == step8.MAX_RUN_ORDINAL == 10


def test_the_journal_directory_follows_the_approvals_ordinal(tmp_path):
    base = tmp_path / grading.JOURNAL_DIR / "exp037_sol_first25"
    assert grading.journal_directory(tmp_path, "exp037_sol_first25", grading.EXP037_FIRST25) == base
    assert grading.journal_directory(tmp_path, "exp037_sol_first25", grading.EXP037_PANEL_R2) == (
        base / "_repeats" / "run-002")
    assert grading.journal_directory(tmp_path, "x", _panel(run_ordinal=10)).name == "run-010"


def _approve_panel(monkeypatch, name: str = "EXP037_PANEL_R2") -> grading.Approval:
    approved = _panel(name, ceiling_usd=Decimal("15"), approved="test: a would-be approval")
    original = getattr(grading, name)
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        approved if approval is original else approval for approval in grading.APPROVALS))
    assert grading.approval_problems() == []
    return approved


@pytest.mark.parametrize("ordinal, refused", [("1", True), ("3", True), ("2", False)])
def test_the_preflight_cli_refuses_another_run_ordinal(monkeypatch, capsys, ordinal, refused):
    monkeypatch.chdir(BATCH_RUNNER)
    _approve_panel(monkeypatch)
    monkeypatch.setattr(grading, "preflight", (_never("the preflight") if refused else lambda *args: None))
    argv = ["preflight", "--experiment", "exp037_sol_first25", "--config", "grading_configs/exp037_panel_r2.yaml",
            "--inference-revision", REGRADES[0][3], "--shard-count", "1", "--run-ordinal", ordinal]
    assert grading.main(argv) == grading.REFUSED_EXIT
    detail = json.loads(capsys.readouterr().err.splitlines()[-1])["detail"]
    if refused:
        assert f"registered for run ordinal 2; this grade is at run ordinal {ordinal}" in detail
    else:
        assert "applicability changed" in detail


@pytest.mark.parametrize("ordinal", ["1", "3"])
def test_run_refuses_another_run_ordinal_before_a_journal(tmp_path, monkeypatch, capsys, ordinal):
    monkeypatch.chdir(BATCH_RUNNER)
    approval = _approve_panel(monkeypatch)
    monkeypatch.setattr(grading, "preflight", lambda *args: SimpleNamespace(
        experiment_id=approval.experiment_id, config_name=approval.config_name))
    monkeypatch.setattr(step8, "main", _never("step 8"))
    monkeypatch.setattr(step8, "_repo_root", lambda: tmp_path)
    argv = [approval.experiment_id, "--config", "grading_configs/exp037_panel_r2.yaml", "--source", "local",
            "--run-ordinal", ordinal]
    assert grading.run(argv, REGRADES[0][3]) == grading.REFUSED_EXIT
    detail = json.loads(capsys.readouterr().err.splitlines()[-1])["detail"]
    assert "registered for run ordinal 2" in detail
    assert not (tmp_path / grading.JOURNAL_DIR).exists()


@pytest.mark.parametrize("base, repeat", [("EXP037_FIRST25", "EXP037_PANEL_R2"), ("EXP039_NEXT98", "EXP039_PANEL_R2"),
                                          ("EXP040_LAST97", "EXP040_PANEL_R2"), ("EXP041_RETRY10", "EXP041_PANEL_R2"),
                                          ("EXP048_ASTRA_HEAD20", "EXP048_A63_R2"),
                                          ("EXP049_SOL_CTL20", "EXP049_A63_R2")])
def test_a_base_approval_never_grades_at_its_repeats_ordinal(base, repeat):
    approval, held = getattr(grading, base), getattr(grading, repeat)
    assert approval.run_ordinal is None and held.run_ordinal == 2
    with pytest.raises(grading.CombinedUsdRefused, match=f"run ordinal 2 of {approval.experiment_id} is held by"
                                                         f" the grading-only repeat {held.config_name}"):
        grading.check_run_ordinal(approval, 2)
    for ordinal in (1, 4, 10):
        grading.check_run_ordinal(approval, ordinal)
    # An experiment with no registered repeat keeps every ordinal step 8 accepts.
    for ordinal in (1, 2, 10):
        grading.check_run_ordinal(grading.EXP036_SOL_BATCH, ordinal)


@pytest.mark.parametrize("ordinal, refused", [("2", True), ("1", False), ("4", False)])
def test_the_preflight_cli_refuses_the_base_config_at_the_repeats_ordinal(monkeypatch, capsys, ordinal, refused):
    monkeypatch.chdir(BATCH_RUNNER)
    assert grading.EXP037_FIRST25.approved is not None
    monkeypatch.setattr(grading, "preflight", (_never("the preflight") if refused else lambda *args: None))
    argv = ["preflight", "--experiment", "exp037_sol_first25", "--config", "grading_configs/exp037_v2_sol_max.yaml",
            "--inference-revision", REGRADES[0][3], "--shard-count", "1", "--run-ordinal", ordinal]
    assert grading.main(argv) == grading.REFUSED_EXIT
    detail = json.loads(capsys.readouterr().err.splitlines()[-1])["detail"]
    if refused:
        assert "held by the grading-only repeat exp037_panel_r2" in detail
    else:
        assert "applicability changed" in detail


def test_run_refuses_the_base_config_at_the_repeats_ordinal_before_a_journal(tmp_path, monkeypatch, capsys):
    monkeypatch.chdir(BATCH_RUNNER)
    approval = grading.EXP037_FIRST25
    monkeypatch.setattr(grading, "preflight", lambda *args: SimpleNamespace(
        experiment_id=approval.experiment_id, config_name=approval.config_name))
    monkeypatch.setattr(step8, "main", _never("step 8"))
    monkeypatch.setattr(step8, "_repo_root", lambda: tmp_path)
    argv = [approval.experiment_id, "--config", "grading_configs/exp037_v2_sol_max.yaml", "--source", "local",
            "--run-ordinal", "2"]
    assert grading.run(argv, REGRADES[0][3]) == grading.REFUSED_EXIT
    detail = json.loads(capsys.readouterr().err.splitlines()[-1])["detail"]
    assert "held by the grading-only repeat exp037_panel_r2" in detail
    assert not (tmp_path / grading.JOURNAL_DIR).exists()


def test_a_regrade_config_grades_only_its_own_run(monkeypatch):
    monkeypatch.chdir(BATCH_RUNNER)
    for experiment_id, config_name in (("exp039_sol_next98", "exp037_panel_r2"),
                                       ("exp041_sol_retry10", "exp040_panel_r2"),
                                       ("exp036_sol_fixed5", "exp047_v2_sol_max")):
        with pytest.raises(grading.CombinedUsdRefused, match="only grade each other"):
            grading.approval_for(experiment_id, f"grading_configs/{config_name}.yaml")


def _journal(path: Path, approval: grading.Approval, spent: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [{"event": "open", "schema": grading.JOURNAL_SCHEMA, "experiment_id": approval.experiment_id,
              "config_name": approval.config_name, "booking_basis": approval.booking_basis,
              "booking_rates_sha256": controls.booking_source_sha256(approval.booking_basis)},
             {"event": "reserve", "ticket": "g1", "task_id": "t", "reserve_usd": "1.00000000"},
             {"event": "settle", "ticket": "g1", "spent_usd": spent}]
    path.write_text("".join(json.dumps({**line, "seq": seq}, sort_keys=True) + "\n"
                            for seq, line in enumerate(lines)), encoding="utf-8")
    return path


def test_prior_grading_keeps_the_repeat_journals_apart(tmp_path, monkeypatch):
    panel = _approve_panel(monkeypatch)
    base = grading.EXP037_FIRST25
    slug = base.experiment_id
    _journal(grading.journal_directory(tmp_path, slug, base) / "run-1-1.combined_usd.jsonl", base, "0.25000000")
    _journal(grading.journal_directory(tmp_path, slug, panel) / "run-2-1.combined_usd.jsonl", panel, "0.50000000")
    total, journals = grading.prior_grading(tmp_path, slug, panel)
    assert total == Decimal("0.5") and [Path(entry["path"]).name for entry in journals] == ["run-2-1.combined_usd.jsonl"]
    total, journals = grading.prior_grading(tmp_path, slug, base)
    assert total == Decimal("0.25") and [Path(entry["path"]).name for entry in journals] == [
        "run-1-1.combined_usd.jsonl"]
    # A journal of the base approval in the repeat folder refuses.
    _journal(grading.journal_directory(tmp_path, slug, panel) / "run-3-1.combined_usd.jsonl", base, "0.25000000")
    with pytest.raises(grading.CombinedUsdRefused, match="is not a exp037_sol_first25 / exp037_panel_r2 journal"):
        grading.prior_grading(tmp_path, slug, panel)


def test_prior_grading_refuses_a_repeat_folder_that_is_not_a_plain_directory(tmp_path, monkeypatch):
    panel = _approve_panel(monkeypatch)
    repeats = tmp_path / grading.JOURNAL_DIR / panel.experiment_id / "_repeats"
    repeats.parent.mkdir(parents=True)
    repeats.write_text("x", encoding="utf-8")
    with pytest.raises(grading.CombinedUsdRefused, match="_repeats is not a plain directory"):
        grading.prior_grading(tmp_path, panel.experiment_id, panel)


# -- grade-run.yml's journal step ---------------------------------------------------


def _journal_script() -> str:
    """The journal step's script up to where it has chosen $JOURNAL, then print it."""
    workflow = _yaml(WORKFLOW)
    scripts = [step["run"] for job in workflow["jobs"].values() for step in job.get("steps", [])
               if 'JOURNAL="data/grades/_combined_usd/' in str(step.get("run", ""))]
    assert len(scripts) == 1
    script = scripts[0]
    return script[:script.index('if [[ ! -f "$JOURNAL" ]]')] + 'echo "$JOURNAL"\n'


@pytest.mark.parametrize("ordinal, files, expected", [
    ("1", ["base"], "base"),
    ("2", ["base"], "base"),
    ("2", ["repeat"], "repeat"),
    ("02", ["repeat"], "repeat"),
    ("2", [], "base"),
    ("10", ["repeat10"], "repeat10"),
])
def test_the_journal_step_finds_the_journal_the_approval_placed(tmp_path, ordinal, files, expected):
    paths = {
        "base": "data/grades/_combined_usd/exp037_sol_first25/run-7-1.combined_usd.jsonl",
        "repeat": "data/grades/_combined_usd/exp037_sol_first25/_repeats/run-002/run-7-1.combined_usd.jsonl",
        "repeat10": "data/grades/_combined_usd/exp037_sol_first25/_repeats/run-010/run-7-1.combined_usd.jsonl",
    }
    for name in files:
        (tmp_path / paths[name]).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / paths[name]).write_text("{}\n", encoding="utf-8")
    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "GRADE_RUN_ORDINAL": ordinal,
           "GRADE_EXPERIMENT_SLUG": "exp037_sol_first25", "GITHUB_RUN_ID": "7", "GITHUB_RUN_ATTEMPT": "1"}
    done = subprocess.run(["bash", "-c", _journal_script()], cwd=tmp_path, env=env, capture_output=True, text=True,
                          check=True)
    assert done.stdout.strip() == paths[expected]


def test_the_journal_step_refuses_two_journals(tmp_path):
    for relative in ("data/grades/_combined_usd/s/run-7-1.combined_usd.jsonl",
                     "data/grades/_combined_usd/s/_repeats/run-002/run-7-1.combined_usd.jsonl"):
        (tmp_path / relative).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / relative).write_text("{}\n", encoding="utf-8")
    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "GRADE_RUN_ORDINAL": "2", "GRADE_EXPERIMENT_SLUG": "s",
           "GITHUB_RUN_ID": "7", "GITHUB_RUN_ATTEMPT": "1"}
    done = subprocess.run(["bash", "-c", _journal_script()], cwd=tmp_path, env=env, capture_output=True, text=True)
    assert done.returncode == 1 and "this run opened two combined USD journals" in done.stdout


def test_both_preflight_steps_pass_the_run_ordinal():
    text = WORKFLOW.read_text(encoding="utf-8")
    assert text.count('--shard-count "$GRADE_SHARD_COUNT" \\\n            --run-ordinal "$GRADE_RUN_ORDINAL"') == 2


# -- exp036-exp041 unchanged --------------------------------------------------------


def _fields(entry) -> dict:
    added = ("catalog", "run_ordinal")
    for name in added:
        if hasattr(entry, name):
            assert getattr(entry, name) is None, (entry, name)
    # Added for the audio sample (2026-12-21): every entry snapshotted here keeps the defaults (no
    # preprocessors), so the fields stay out of the snapshot.
    if hasattr(entry, "preprocessors_sha256"):
        assert entry.preprocessors_sha256 is None and not entry.preprocessing_calls, entry
        # The audio rerun's notes (2026-12-22), likewise.
        assert not entry.listening_notes, entry
    added = (*added, "preprocessors_sha256", "preprocessing_calls", "listening_notes")
    # Added for the second-judge repeats (2026-12-19): every entry snapshotted here keeps the
    # pre-registered judge, so the field stays out of the snapshot.
    if hasattr(entry, "judge_model"):
        assert entry.judge_model == grading.SOL_JUDGE, entry
    return {field.name: None if getattr(entry, field.name) is None else str(getattr(entry, field.name))
            for field in dataclasses.fields(entry)
            if field.name not in ("lost_booking_usd", "judge_model", *added)}


def _registry_snapshot() -> dict:
    out = {}
    for name in SOL_RUNS:
        run = controls.RUNS[name]
        record = _fields(run)
        record["lost_booking_usd"] = {"|".join(key): str(value) for key, value in sorted(run.lost_booking_usd.items())}
        if run.approval is not None:
            record["solve_budget_usd"] = str(run.solve_budget_usd)
            record["admit_while_at_most_usd"] = str(run.admit_while_at_most_usd)
        twins = [approval for approval in grading.APPROVALS
                 if approval.experiment_id == name and approval.solve_seed == grading.SOLVE_SEED_SOL_BATCH]
        assert len(twins) == 1
        record["twin"] = _fields(twins[0])
        out[name] = record
    out["exp035_parity"] = _fields(grading.EXP035_PARITY)
    return out


def test_exp036_to_exp041_are_what_dd14e05a_registered():
    digest = hashlib.sha256(json.dumps(_registry_snapshot(), sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    assert digest == SNAPSHOT_SHA256
