"""The Astra 220 completion: exp052_astra_rest88 and exp053_astra_rest87, registered and approved together.

P2b read NO-GO (docs/astra-preregistration-amendment-8.md). The owner then asked for gpt-6-astra's own score on
the full 220, as a measurement, and approved it on 2026-12-21 ("보내"; the ask quoted the 175 tasks, one
infrastructure retry round and USD 1,750 for all of it; docs/astra-preregistration-amendment-9.md). This file
holds:

* the 175 tasks, re-derived as the base corpus order less the 45 P2 and P2b tasks, split into the first 88 and
  the last 87, in both experiment files, with both digests and the catalogue rubric items amendment 9 gives;
* the two sol_batch_controls.RUNS entries and their sol_batch_grading twins at USD 850 and USD 830, each split
  recomputed from P2 and P2b's committed combined USD journals and Sol-judge grades, and the two ceilings inside
  the USD 1,750 the owner approved with room left for the retry round;
* each experiment file as exp050_astra_ext25's with its own tasks and identity, its relay legs covering the
  work, and each grading config as exp050's with its own identity;
* install() and the grade preflight: approved, and refused before anything without the approval.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import json
import math
import socket
from decimal import ROUND_CEILING, Decimal
from types import SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import step8_grade as step8

from .test_astra_panel_registration import (
    BATCH_RUNNER, EXPERIMENTS, GRADING_CONFIGS, INFERENCE_SHA, REPO_ROOT, _install, _never, _newline_sha,
    _preflight_argv, _task_ids, _withdrawn, _yaml,
)
from .test_astra_p2b_registration import _p2_journal, _p2_judged_items, _prose, _twin
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

EXP047, EXP048, EXP050 = "exp047_astra_fixed5", "exp048_astra_head20", "exp050_astra_ext25"
EXP052, EXP053 = "exp052_astra_rest88", "exp053_astra_rest87"
PAIRS = ((EXP052, "exp052_v2_sol_max"), (EXP053, "exp053_v2_sol_max"))
DOC9 = REPO_ROOT / "docs/astra-preregistration-amendment-9.md"
BASE_ORDER_REFERENCE = GRADING_CONFIGS / "regrade_exp003_v2_sol_max_score_excluded.yaml"
CATALOGUE = EXPERIMENTS / "execution_envelope/gdpval_task_catalog.json"
#: Each run's tasks, ordered-task-ids digest, newline digest and catalogue rubric items, as amendment 9 lists them.
PARTS = {
    EXP052: (88, "08d42dd64c2bde9d96dc6c12c2edde23a89bde86186d7ca2ffdb2f8b08fac442",
             "8c3705b8cc3b07735a5a7aac426d90d96002f4175d0e0264a75f0730d9de7e1f", 4240),
    EXP053: (87, "d1be17dce4912ce6574775f0c0d00ad957a3d64f3a0de4d93010598a3ac32c31",
             "923a016b255eaa24c8677627268be496ee72890226bd55a4419b0ebb80b8e396", 4046),
}
#: (ceiling, grading reserve, attempt reserve, solve budget, admit line), as approved and as amendment 9 records.
CAPS = {EXP052: ("850", "325", "60", "525", "465"), EXP053: ("830", "310", "60", "520", "460")}
#: (solve figure, grading figure) to the cent.
FIGURES = {EXP052: ("460.32", "321.81"), EXP053: ("455.09", "307.17")}
#: The rates: P2 and P2b's booked Astra solve and Sol-judge grade spend, and the rubric items those grades judged
#: (exp048's be830ca0, 55 items, and exp050's 61f546a8, 79, had no deliverables and were never judged).
MEASURED = {EXP048: ("95.85844753", "61.12558074", 922), EXP050: ("118.13552368", "72.21504218", 1111)}
#: What the owner approved for the whole completion: these two runs and the retry round together.
COMPLETION_CEILING = Decimal("1750")
OWNER = '"보내"'


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in registration tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _base_order() -> list[str]:
    order = _yaml(BASE_ORDER_REFERENCE)["rerun_identity"]["task_ids"]
    assert len(order) == len(set(order)) == 220
    return order


def _rest() -> list[str]:
    done = set(_task_ids(EXP048)) | set(_task_ids(EXP050))
    assert len(done) == 45
    return [task for task in _base_order() if task not in done]


def _catalog() -> dict:
    return {task["task_id"]: task for task in json.loads(CATALOGUE.read_text(encoding="utf-8"))["tasks"]}


# -- the 175 tasks ----------------------------------------------------------------------


def test_the_175_are_the_base_order_less_the_45_split_in_two():
    rest = _rest()
    assert len(rest) == 175
    assert _task_ids(EXP052) == rest[:88] and _task_ids(EXP053) == rest[88:]
    # With the 45 P2 and P2b tasks they are the 220, once each.
    together = _task_ids(EXP048) + _task_ids(EXP050) + _task_ids(EXP052) + _task_ids(EXP053)
    assert len(together) == len(set(together)) == 220 and set(together) == set(_base_order())
    # exp036's five fixed tasks, solved by Astra only in P1 (exp047), are solved again here with P2's setup.
    assert set(_task_ids(EXP047)) <= set(rest)


@pytest.mark.parametrize("experiment_id", [EXP052, EXP053])
def test_each_part_has_the_digests_and_rubric_items_amendment_9_gives(experiment_id):
    count, ordered, newline, items = PARTS[experiment_id]
    tasks = _task_ids(experiment_id)
    text = DOC9.read_text(encoding="utf-8")
    assert len(tasks) == count == controls.RUNS[experiment_id].task_count
    assert controls.ordered_task_ids_sha256(tasks) == ordered == controls.RUNS[experiment_id].ordered_task_ids_sha256
    assert ordered in text and newline in text and _newline_sha(tasks) == newline
    assert sum(_catalog()[task]["rubric_item_count"] for task in tasks) == items
    assert f"{items:,}" in text


# -- the registry entries -------------------------------------------------------------


def test_the_two_runs_are_registered_exactly_and_approved():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    twins = {EXP052: grading.EXP052_ASTRA_REST88, EXP053: grading.EXP053_ASTRA_REST87}
    scopes = {EXP052: "the first 88", EXP053: "the last 87"}
    exp050 = controls.RUNS[EXP050]
    for name, config in PAIRS:
        run, twin = controls.RUNS[name], twins[name]
        count, ordered, _newline, _items = PARTS[name]
        assert (run.grading_config_name, run.task_count, run.ordered_task_ids_sha256, run.booking_basis,
                run.model, run.catalog) == (config, count, ordered, controls.BASIS_ASTRA_LIST_20261216,
                                            controls.ASTRA_MODEL, None)
        # As exp050, apart from the tasks and the money.
        assert (exp050.booking_basis, exp050.model, exp050.catalog, exp050.wall_timeout_minutes) == (
            run.booking_basis, run.model, run.catalog, run.wall_timeout_minutes)
        ceiling, grading_reserve, attempt, budget, admit = CAPS[name]
        assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd,
                run.narrative_allowance_usd) == (Decimal(ceiling), Decimal(grading_reserve), Decimal(attempt),
                                                 Decimal("2.00"))
        assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal(budget), Decimal(admit))
        assert (run.prior_lineage_spend_usd, dict(run.lost_booking_usd), run.wall_timeout_minutes) == (
            Decimal(0), {}, 170)
        # The owner's word and date, the completion and the cap, on both sides.
        assert run.approval == (f"owner 2026-12-21 ({OWNER}: the Astra 220 completion, {scopes[name]} of the 175"
                                f" tasks on gpt-6-astra, USD {ceiling} = {budget} solve + {grading_reserve} grading)")
        assert twin.approved == (f"2026-12-21 owner ({OWNER}): the Astra 220 completion, solve {scopes[name]} of"
                                 f" the 175 tasks on gpt-6-astra and grade them; USD {ceiling} for the solve and"
                                 " its grade together")
        # The Sol batch twin, judged by gpt-5.6-sol at whatever run ordinal the dispatch names (1).
        assert _twin(name) is twin
        assert dataclasses.asdict(twin) == dict(
            experiment_id=name, config_name=config, ceiling_usd=Decimal(ceiling),
            solve_seed=grading.SOLVE_SEED_SOL_BATCH, exclusive_experiment=True, inference_revision=None,
            task_ids_sha256=None, approved=twin.approved, booking_basis=controls.BASIS_TENANT_20261126,
            solve_booking_basis=controls.BASIS_ASTRA_LIST_20261216, run_ordinal=None, judge_model=grading.SOL_JUDGE)
        same = ("solve_seed", "exclusive_experiment", "inference_revision", "task_ids_sha256", "booking_basis",
                "solve_booking_basis", "run_ordinal", "judge_model")
        assert {field: getattr(twin, field) for field in same} == {
            field: getattr(_twin(EXP050), field) for field in same}
        grading.check_run_ordinal(twin, 1)
        # No second judge: the twin is the experiment's one approval beside the grader repair's repeat.
        assert [approval for approval in grading.APPROVALS
                if approval.experiment_id == name and approval not in grading.REPAIR] == [twin]
    # Counted from the front, so a run registered later does not move them.
    assert grading.APPROVALS[18:20] == (grading.EXP052_ASTRA_REST88, grading.EXP053_ASTRA_REST87)


def test_the_rates_are_p2_and_p2bs_committed_journals_and_grades():
    for experiment_id, (solve, spent, judged) in MEASURED.items():
        assert _p2_journal(experiment_id) == (Decimal(solve), Decimal(spent))
        assert _p2_judged_items(experiment_id) == judged


@pytest.mark.parametrize("experiment_id", [EXP052, EXP053])
def test_each_cap_is_amendment_9s_rule_over_the_measured_rates(experiment_id):
    # Amendment 9, section 3: the booked solve per task over the 45 x the run's tasks x 1.1, plus P2's attempt
    # reserve, rounded up to the next USD 5, is the solve budget; the grading spend per judged rubric item x the
    # run's catalogue rubric items x 1.15 + the 2.00 narrative, rounded up to the next USD 5, is the reserve.
    run = controls.RUNS[experiment_id]
    solve = sum(Decimal(figures[0]) for figures in MEASURED.values())
    graded = sum(Decimal(figures[1]) for figures in MEASURED.values())
    judged = sum(figures[2] for figures in MEASURED.values())
    assert (solve, graded, judged) == (Decimal("213.99397121"), Decimal("133.34062292"), 2033)
    _count, _ordered, _newline, items = PARTS[experiment_id]
    solve_figure = solve / 45 * run.task_count * Decimal("1.1")
    grading_figure = graded / judged * items * Decimal("1.15") + run.narrative_allowance_usd
    solve_cents, grading_cents = (Decimal(value) for value in FIGURES[experiment_id])
    assert solve_figure.quantize(Decimal("0.01")) == solve_cents
    assert grading_figure.quantize(Decimal("0.01")) == grading_cents

    def up5(value: Decimal) -> Decimal:
        return (value / 5).to_integral_value(rounding=ROUND_CEILING) * 5
    assert run.solve_budget_usd == up5(solve_figure + run.attempt_reserve_usd)
    assert run.grading_reserve_usd == up5(grading_figure)
    assert run.ceiling_usd == run.solve_budget_usd + run.grading_reserve_usd
    # The admit line covers the projected solve with its 1.1 margin.
    assert solve_figure <= run.admit_while_at_most_usd < solve_figure + 5
    # The attempt reserve is P2's, its profile's own on its basis.
    assert run.attempt_reserve_usd == controls.RUNS[EXP048].attempt_reserve_usd == (
        controls.PROFILES[run.model].solve_bases[run.booking_basis].attempt_reserve_usd)
    assert _twin(experiment_id).ceiling_usd == run.ceiling_usd


def test_the_two_ceilings_leave_the_retry_round_inside_the_approved_1750():
    ceilings = sum(controls.RUNS[name].ceiling_usd for name in (EXP052, EXP053))
    assert ceilings == Decimal("1680") <= COMPLETION_CEILING
    # The retry run's ceiling is 1,750 less what these two commit, so at least the remainder is left for it.
    assert COMPLETION_CEILING - ceilings == Decimal("70")
    text = _prose(DOC9.read_text(encoding="utf-8"))
    for phrase in ("USD 1,750", "USD 850", "USD 830", "1,680",
                   "1,750 less what exp052 and exp053 committed"):
        assert phrase in text, phrase


# -- the files ------------------------------------------------------------------------


@pytest.mark.parametrize("experiment_id", [EXP052, EXP053])
def test_each_experiment_file_is_exp050s_with_its_own_tasks(experiment_id):
    text = (EXPERIMENTS / f"{experiment_id}.yaml").read_text(encoding="utf-8")
    exp050_text = (EXPERIMENTS / f"{EXP050}.yaml").read_text(encoding="utf-8")
    document, exp050 = yaml.safe_load(text), yaml.safe_load(exp050_text)
    # Byte for byte from the condition on: the model, the prompt, the execution and the output.
    assert text[text.index("\ncondition_a:\n"):] == exp050_text[exp050_text.index("\ncondition_a:\n"):]
    assert set(document) == set(exp050)
    for key in set(document) - {"experiment", "data"}:
        assert document[key] == exp050[key], key
    assert document["data"] == {**exp050["data"], "source": f"HyeonSang/{experiment_id}",
                                "filter": {**exp050["data"]["filter"], "task_ids": _task_ids(experiment_id)}}
    experiment = document["experiment"]
    assert set(experiment) == set(exp050["experiment"]) == {"id", "name", "description", "author", "created_at"}
    assert (experiment["id"], experiment["author"], experiment["created_at"]) == (
        experiment_id, exp050["experiment"]["author"], "2026-12-21")
    assert experiment["description"].endswith("Approved 2026-12-21.")
    header = _prose(text.split("\nexperiment:")[0])
    ceiling, grading_reserve, _attempt, budget, admit = CAPS[experiment_id]
    for phrase in ("Approved 2026-12-21", 'Owner decision 2026-12-21 ("보내"',
                   f"USD {ceiling} for this run's solve and its grade together",
                   f"Cap USD {ceiling} = {budget} solve + {grading_reserve} grading",
                   f"booked solve spend <= {admit}", f"{PARTS[experiment_id][3]:,}",
                   "docs/astra-preregistration-amendment-9.md", "USD 1,750"):
        assert phrase in header, phrase
    assert "NOT approved" not in text and "approved=" not in text


@pytest.mark.parametrize("experiment_id", [EXP052, EXP053])
def test_the_relay_legs_cover_the_work_with_room(experiment_id):
    legs = _yaml(EXPERIMENTS / f"{experiment_id}.yaml")["execution"]["relay_max_runs"] + 1
    tasks = controls.RUNS[experiment_id].task_count
    # exp050's measured 13.6 minutes per task, and the P2b header's 15.6 with a quarter more, both fit.
    assert legs * 170 >= tasks * Decimal("13.6") * Decimal("1.25")
    assert legs >= math.ceil(tasks * Decimal("15.6") * Decimal("1.25") / 170)


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_each_config_is_exp050s_with_its_own_identity(experiment_id, config_name):
    text = (GRADING_CONFIGS / f"{config_name}.yaml").read_text(encoding="utf-8")
    exp050_text = (GRADING_CONFIGS / "exp050_v2_sol_max.yaml").read_text(encoding="utf-8")
    template = (BATCH_RUNNER / grading.TEMPLATE).read_text(encoding="utf-8")
    body = text[text.index("\njudge:"):]
    assert body == exp050_text[exp050_text.index("\njudge:"):] == template[template.index("\njudge:"):]
    config, exp050, parsed = yaml.safe_load(text), yaml.safe_load(exp050_text), yaml.safe_load(template)
    rest = set(config) - {"config_name", "description"}
    assert set(config) == set(exp050)
    assert {key: config[key] for key in rest} == {key: exp050[key] for key in rest}
    assert all(config[block] == parsed[block] for block in grading.TEMPLATE_BLOCKS)
    assert config["config_name"] == config_name == controls.RUNS[experiment_id].grading_config_name
    assert config["judge"]["model"] == config["judge"]["deployment"] == grading.SOL_JUDGE == "gpt-5.6-sol"
    assert config["judge"]["reasoning"]["effort"] == "max"
    assert "rerun_identity" not in config
    assert experiment_id in config["description"] and "sol_batch_grading.APPROVALS" in config["description"]


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_each_pair_fits_the_name_budget(monkeypatch, experiment_id, config_name):
    monkeypatch.chdir(BATCH_RUNNER)
    assert len(experiment_id) + len(config_name) == grading.NAME_BUDGET_CHARACTERS == 36
    path = f"grading_configs/{config_name}.yaml"
    out = grading.check_name_budget(step8, _yaml(BATCH_RUNNER / path), path, experiment_id, INFERENCE_SHA)
    assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


# -- approved, and refused before anything without the approval -----------------------


@pytest.mark.parametrize("experiment_id", [EXP052, EXP053])
def test_install_refuses_a_completion_run_without_its_approval_before_anything(tmp_path, monkeypatch,
                                                                               experiment_id):
    _withdrawn(monkeypatch, experiment_id)
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP052, EXP053])
def test_install_gets_past_the_approval_and_still_refuses_drift_before_anything(tmp_path, experiment_id):
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP052, EXP053])
def test_each_run_installs_with_the_astra_catalog_and_its_money(tmp_path, monkeypatch, unit_runner, ledgers,
                                                               experiment_id):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run = controls.RUNS[experiment_id]
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=run.model))
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=experiment_id,
                                                           task_ids=_task_ids(experiment_id)))
    assert session.run is run
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    registered = header["registered_run"]
    count, ordered, _newline, _items = PARTS[experiment_id]
    assert (registered["approval"], registered["grading_config_name"], registered["ordered_task_ids_sha256"],
            registered["task_count"]) == (run.approval, run.grading_config_name, ordered, count)
    ceiling, grading_reserve, attempt, budget, admit = CAPS[experiment_id]
    usd = header["usd"]
    assert {key: usd[key] for key in ("ceiling", "grading_reserve", "attempt_reserve", "solve_budget",
                                      "admit_while_spend_at_most", "booking_basis")} == {
        "ceiling": f"{ceiling}.00000000", "grading_reserve": f"{grading_reserve}.00000000",
        "attempt_reserve": f"{attempt}.00000000", "solve_budget": f"{budget}.00000000",
        "admit_while_spend_at_most": f"{admit}.00000000", "booking_basis": run.booking_basis}
    assert header["requested"] == {"model": run.model, "reasoning_effort": "max", "model_context_window": 1_000_000}
    assert header["catalog"]["slugs"] == [run.model]
    assert type(executor.runner.provider) is controls.SolLongContextProviderSettings
    assert header["catalog"]["path"] == controls.ASTRA_CATALOG_RELATIVE


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_the_preflight_refuses_a_completion_pair_without_its_approval_before_any_download(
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
def test_the_preflight_admits_each_completion_pair_past_the_approval_check(monkeypatch, experiment_id,
                                                                          config_name):
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))

    class Reached(Exception):
        pass

    def preflight(*args, **kwargs):
        raise Reached
    monkeypatch.setattr(grading, "preflight", preflight)
    assert grading.approval_for(experiment_id, f"grading_configs/{config_name}.yaml") is _twin(experiment_id)
    with pytest.raises(Reached):
        grading.main(_preflight_argv(experiment_id, config_name))


def test_each_config_grades_only_its_own_run(monkeypatch):
    monkeypatch.chdir(BATCH_RUNNER)
    for experiment_id, config_name in ((EXP052, "exp053_v2_sol_max"), (EXP053, "exp052_v2_sol_max"),
                                       (EXP050, "exp052_v2_sol_max"), (EXP052, "exp050_v2_sol_max")):
        with pytest.raises(grading.CombinedUsdRefused, match="only grade each other"):
            grading.approval_for(experiment_id, f"grading_configs/{config_name}.yaml")
