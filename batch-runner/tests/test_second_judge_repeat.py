"""P2's second judge: gpt-6.3-astra grades exp048's and exp049's published outputs again at run ordinal 2.

Owner 2026-12-19 ("둘 다"): gpt-5.6-sol stays the pre-registered primary judge and
gpt-6.3-astra is added as a cross-check (docs/astra-preregistration-amendment-4.md).
The approval is a grading-only repeat; its config is the template with only the judge
and visual-perception model set; its rows book on astra_list_20261216, the stand-in
rates for a model with no Azure retail meter yet. exp049's repeat (the same-week Sol
control) is the same registration on exp049's published revision; exp048's stopped at its
USD 100 ceiling after 12 of 20 tasks and the owner kept both ceilings ("그대로",
docs/astra-preregistration-amendment-5.md).
"""
from __future__ import annotations

import copy
import dataclasses
from decimal import Decimal
from pathlib import Path

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import step8_grade as step8

BATCH_RUNNER = Path(__file__).resolve().parents[1]
EXP048 = "exp048_astra_head20"
CONFIG = "grading_configs/exp048_a63.yaml"
REVISION = "3194c699e9805305dfec291a6bab265d4a985d68"
ORDERED_SHA256 = "7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e"
EXP049 = "exp049_sol_ctl20"
CONFIG_049 = "grading_configs/exp049_a63.yaml"
REVISION_049 = "be5134e92223595e8e4c57b573b8be62364c2052"


@pytest.fixture
def in_batch_runner(monkeypatch):
    monkeypatch.chdir(BATCH_RUNNER)


def _yaml(relative: str) -> dict:
    return yaml.safe_load((BATCH_RUNNER / relative).read_text(encoding="utf-8"))


def test_the_repeat_is_registered_exactly():
    approval = grading.EXP048_A63_R2
    assert approval in grading.APPROVALS
    assert dataclasses.asdict(approval) == dict(
        experiment_id=EXP048, config_name="exp048_a63", ceiling_usd=Decimal("100"),
        solve_seed=grading.SOLVE_SEED_NONE, exclusive_experiment=False, inference_revision=REVISION,
        task_ids_sha256=ORDERED_SHA256, approved=approval.approved,
        booking_basis=controls.BASIS_ASTRA_LIST_20261216, solve_booking_basis=None, run_ordinal=2,
        judge_model=grading.ASTRA63_JUDGE)
    assert approval.approved.startswith('2026-12-19 owner ("좋아"): P2\'s second judge')
    assert approval.approved.endswith("USD 100, apart from the P2 caps")
    # Every entry but the two second-judge repeats keeps the pre-registered judge.
    repeats = (approval, grading.EXP049_A63_R2)
    assert {a.judge_model for a in grading.APPROVALS if a not in repeats} == {grading.SOL_JUDGE}
    assert [a for a in grading.APPROVALS if a.judge_model == grading.ASTRA63_JUDGE] == list(repeats)
    assert grading.approval_problems() == []


def test_the_config_is_the_template_with_only_the_judge_model_set():
    config = _yaml(CONFIG)
    template = _yaml(grading.TEMPLATE)
    assert config["config_name"] == grading.EXP048_A63_R2.config_name
    for block in grading.TEMPLATE_BLOCKS:
        if block != "judge":
            assert config[block] == template[block], block
    assert config["judge"] == grading._judge_block(template["judge"], grading.ASTRA63_JUDGE)
    judge = config["judge"]
    assert (judge["model"], judge["deployment"]) == (grading.ASTRA63_JUDGE, grading.ASTRA63_JUDGE)
    visual, audio = judge["perception"]["visual"], judge["perception"]["audio"]
    assert (visual["model"], visual["deployment"]) == (grading.ASTRA63_JUDGE, grading.ASTRA63_JUDGE)
    # Foundry takes no audio input for gpt-6.3-astra: audio perception is the template's.
    assert audio == template["judge"]["perception"]["audio"] and audio["model"] == "gpt-audio-1.5"
    assert judge["reasoning"] == template["judge"]["reasoning"] == {"effort": "max"}
    # The whole published run, in exp048's upload order, at the approval's revision.
    rerun = config["rerun_identity"]
    ids = _yaml(f"experiments/{EXP048}.yaml")["data"]["filter"]["task_ids"]
    assert rerun["experiment_id"] == EXP048 and rerun["inference_revision"] == REVISION
    assert rerun["task_ids"] == ids and rerun["expected_task_count"] == len(ids) == 20
    assert step8._ordered_task_ids_sha256(ids) == ORDERED_SHA256 == grading.EXP048_A63_R2.task_ids_sha256


def test_the_judge_block_swaps_only_the_two_models():
    template = _yaml(grading.TEMPLATE)["judge"]
    assert grading._judge_block(template, grading.SOL_JUDGE) is template
    assert grading._judge_block(template, "gpt-6.2-astra") is None
    assert grading._judge_block(template, None) is None
    swapped = grading._judge_block(template, grading.ASTRA63_JUDGE)
    assert template["model"] == grading.SOL_JUDGE, "the template is not modified"
    expected = copy.deepcopy(template)
    expected["model"] = expected["deployment"] = grading.ASTRA63_JUDGE
    expected["perception"]["visual"]["model"] = expected["perception"]["visual"]["deployment"] = grading.ASTRA63_JUDGE
    assert swapped == expected
    no_visual = copy.deepcopy(template)
    del no_visual["perception"]["visual"]
    assert grading._judge_block(no_visual, grading.ASTRA63_JUDGE) is None


def test_the_name_budget_follows_the_judge_slug():
    assert grading.judge_slug(grading.ASTRA63_JUDGE) == step8._judge_slug(grading.ASTRA63_JUDGE) == "gpt-6_3-astra"
    assert grading.judge_slug(grading.SOL_JUDGE) == step8._judge_slug(grading.SOL_JUDGE)
    assert grading.name_budget(grading.SOL_JUDGE) == grading.NAME_BUDGET_CHARACTERS == 36
    assert grading.name_budget(grading.ASTRA63_JUDGE) == 34
    long_name = dataclasses.replace(grading.EXP048_A63_R2, config_name="exp048_a63_r2_xy")  # 19 + 16 = 35
    assert any("past 34 characters" in p for p in grading.approval_problems([long_name]))


@pytest.mark.parametrize("change, problem", [
    (dict(booking_basis=controls.BASIS_TENANT_20261126), "gpt-6.3-astra's rows do not book on tenant_observed_20261126"),
    (dict(judge_model="gpt-6.2-astra"), "an unknown judge"),
    (dict(run_ordinal=None), "a judge other than gpt-5.6-sol grades only a grading-only repeat"),
])
def test_the_registry_pairs_a_judge_with_its_basis_and_a_repeat(change, problem):
    entry = dataclasses.replace(grading.EXP048_A63_R2, **change)
    assert any(problem in p for p in grading.approval_problems([entry])), grading.approval_problems([entry])


def test_a_sol_entry_never_books_on_the_astra_basis():
    entry = dataclasses.replace(grading.EXP037_PANEL_R2, booking_basis=controls.BASIS_ASTRA_LIST_20261216)
    assert grading.approval_problems([entry]) == [
        "exp037_sol_first25/exp037_panel_r2: gpt-5.6-sol's rows do not book on astra_list_20261216"]


def test_the_preflight_routes_the_config_to_its_own_approval(in_batch_runner, tmp_path):
    assert grading.approval_for(EXP048, CONFIG) is grading.EXP048_A63_R2
    # Another revision than the pin: refused before anything published is read.
    with pytest.raises(grading.CombinedUsdRefused, match="another inference revision"):
        grading.preflight(EXP048, CONFIG, "b" * 40, 1)
    # Handed the Sol template's judge: refused at the judge block, before any fetch.
    config = _yaml(CONFIG)
    config["judge"] = _yaml(grading.TEMPLATE)["judge"]
    path = tmp_path / "exp048_a63.yaml"
    path.write_text(yaml.safe_dump(config, sort_keys=False, allow_unicode=True), encoding="utf-8")
    with pytest.raises(grading.CombinedUsdRefused, match="'judge' differs from the template"):
        grading.preflight(EXP048, path, REVISION, 1)
    # And the primary exp048 config, handed this repeat's judge, is refused the same way.
    primary = _yaml("grading_configs/exp048_v2_sol_max.yaml")
    primary["judge"] = _yaml(CONFIG)["judge"]
    path = tmp_path / "exp048_v2_sol_max.yaml"
    path.write_text(yaml.safe_dump(primary, sort_keys=False, allow_unicode=True), encoding="utf-8")
    with pytest.raises(grading.CombinedUsdRefused, match="'judge' differs from the template"):
        grading.preflight(EXP048, path, "a" * 40, 1)


def test_the_exp049_repeat_is_registered_exactly():
    approval = grading.EXP049_A63_R2
    assert approval in grading.APPROVALS
    assert dataclasses.asdict(approval) == dict(
        experiment_id=EXP049, config_name="exp049_a63", ceiling_usd=Decimal("100"),
        solve_seed=grading.SOLVE_SEED_NONE, exclusive_experiment=False, inference_revision=REVISION_049,
        task_ids_sha256=ORDERED_SHA256, approved=approval.approved,
        booking_basis=controls.BASIS_ASTRA_LIST_20261216, solve_booking_basis=None, run_ordinal=2,
        judge_model=grading.ASTRA63_JUDGE)
    assert approval.approved.startswith('2026-12-19 owner ("좋아", then "그대로"): P2\'s second judge')
    assert f"grade {EXP049}'s 20 panel tasks again at run ordinal 2 with {grading.ASTRA63_JUDGE}" in approval.approved
    assert approval.approved.endswith("USD 100, apart from the P2 caps")
    # The primary exp049 approval keeps its own ordinal, ceiling and judge.
    primary = grading.EXP049_SOL_CTL20
    assert (primary.run_ordinal, primary.judge_model, primary.ceiling_usd) == (None, grading.SOL_JUDGE, Decimal("200"))
    assert primary.exclusive_experiment is True
    assert grading.approval_problems() == []


def test_the_exp049_config_is_exp048s_on_exp049s_revision():
    config = _yaml(CONFIG_049)
    template = _yaml(grading.TEMPLATE)
    assert config["config_name"] == grading.EXP049_A63_R2.config_name
    for block in grading.TEMPLATE_BLOCKS:
        if block != "judge":
            assert config[block] == template[block], block
    assert config["judge"] == grading._judge_block(template["judge"], grading.ASTRA63_JUDGE) == _yaml(CONFIG)["judge"]
    rerun = config["rerun_identity"]
    ids = _yaml(f"experiments/{EXP049}.yaml")["data"]["filter"]["task_ids"]
    assert ids == _yaml(f"experiments/{EXP048}.yaml")["data"]["filter"]["task_ids"]
    assert rerun["experiment_id"] == EXP049 and rerun["inference_revision"] == REVISION_049
    assert rerun["task_ids"] == ids and rerun["expected_task_count"] == len(ids) == 20
    assert step8._ordered_task_ids_sha256(ids) == ORDERED_SHA256 == grading.EXP049_A63_R2.task_ids_sha256
    assert controls.RUNS[EXP049].ordered_task_ids_sha256 == ORDERED_SHA256
    # Apart from the names and the pinned revision, the two repeat configs are the same file.
    other = _yaml(CONFIG)
    for key in ("config_name", "description"):
        other.pop(key), config.pop(key)
    other["rerun_identity"].update(experiment_id=EXP049, inference_revision=REVISION_049)
    assert config == other


def test_the_preflight_routes_the_exp049_config_to_its_own_approval(in_batch_runner):
    assert grading.approval_for(EXP049, CONFIG_049) is grading.EXP049_A63_R2
    assert grading.approval_for(EXP049, "grading_configs/exp049_v2_sol_max.yaml") is grading.EXP049_SOL_CTL20
    with pytest.raises(grading.CombinedUsdRefused, match="another inference revision"):
        grading.preflight(EXP049, CONFIG_049, REVISION, 1)
    # exp048's repeat config never grades exp049, nor exp049's exp048: a config an
    # approval names, handed another experiment, refuses.
    # by_config answers first, so the message names the config's own pair, not the
    # experiment's exclusive primary.
    with pytest.raises(grading.CombinedUsdRefused,
                       match=f"{EXP048} and the exp048_a63 config only grade each other"):
        grading.approval_for(EXP049, CONFIG)
    with pytest.raises(grading.CombinedUsdRefused,
                       match=f"{EXP049} and the exp049_a63 config only grade each other"):
        grading.approval_for(EXP048, CONFIG_049)
    # With an experiment no exclusive approval holds, only the config rule can refuse.
    with pytest.raises(grading.CombinedUsdRefused,
                       match=f"{EXP049} and the exp049_a63 config only grade each other"):
        grading.approval_for("exp035_codex_foundry_full220", CONFIG_049)
