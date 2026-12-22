"""P2b of the gpt-6-astra plan: exp050_astra_ext25 and exp051_sol_ctl25, registered and approved together.

P2 read gray. The owner approved P2b on 2026-12-19 ("P2B도 진행이라고", about 18:00 UTC;
docs/astra-preregistration-amendment-6.md). docs/astra-preregistration.md section 4 lists the panel's 25-task
extension, and section 12 makes P2b's caps from P2's measured rates. This file holds:

* the extension, re-derived by the pre-registered rule (test_astra_panel_registration._derive), in both
  experiment files in the doc's order, with both digests the doc gives and its 1,190 catalogue rubric items;
* the two sol_batch_controls.RUNS entries and their sol_batch_grading twins at USD 315 and USD 180, each
  split recomputed from P2's committed combined USD journals and Sol-judge grades;
* each experiment file as its P2 counterpart's with the extension's tasks and its own identity, and each
  grading config as its P2 counterpart's (exp035's template blocks, judge gpt-5.6-sol at max) with its
  own identity;
* install() and the grade preflight: approved, and refused before anything without the approval.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import json
import re
import socket
from decimal import ROUND_CEILING, Decimal
from types import SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import step8_grade as step8

from .test_astra_panel_registration import (
    BATCH_RUNNER, DOC, EXPERIMENTS, GRADING_CONFIGS, INFERENCE_SHA, REPO_ROOT, _derive, _install, _never,
    _newline_sha, _preflight_argv, _task_ids, _withdrawn, _yaml,
)
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

EXP048, EXP049 = "exp048_astra_head20", "exp049_sol_ctl20"
EXP050, EXP051 = "exp050_astra_ext25", "exp051_sol_ctl25"
#: Each P2b run's P2 counterpart: the same setup on the panel.
P2_OF = {EXP050: EXP048, EXP051: EXP049}
PAIRS = ((EXP050, "exp050_v2_sol_max"), (EXP051, "exp051_v2_sol_max"))
EXTENSION_SHA = "fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7"
EXTENSION_NEWLINE_SHA = "c4e0741bb10c4c263058cf118a86b26621e3b4e8da981208da56b60c04ed658e"
PANEL_ITEMS, EXTENSION_ITEMS = 977, 1190
#: The catalogue rubric items each P2 Sol-judge grade judged: exp048's be830ca0 (55 items) had no
#: deliverables and was never judged; exp049's grade judged every task.
JUDGED_ITEMS = {EXP048: 922, EXP049: 977}
#: (ceiling, grading reserve, attempt reserve, solve budget, admit line), as approved and as amendment 6
#: section 5 records them.
CAPS = {EXP050: ("315", "105", "60", "210", "150"), EXP051: ("180", "86", "30", "94", "64")}
#: P2's measured figures the caps are made from: the booked solve and the Sol-judge grade's spend of the P2
#: counterpart (its committed combined USD journal), then the solve figure, the grading figure per judged
#: item and the owner's ask's grading figure per catalogue item, to the cent.
FIGURES = {EXP050: ("95.85844753", "61.12558074", "155.77", "104.56", "98.79"),
           EXP051: ("38.31708846", "52.83052824", "62.27", "85.65", "85.65")}
#: The owner's words and time, as both registries quote them.
OWNER = '"P2B도 진행이라고", about 18:00 UTC'
GRADES = REPO_ROOT / "data/grades"
JOURNALS = GRADES / "_combined_usd"
CATALOGUE = EXPERIMENTS / "execution_envelope/gdpval_task_catalog.json"


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in registration tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _prose(text: str) -> str:
    """A YAML comment block as one line of prose."""
    return " ".join(" ".join(line.lstrip("#").strip() for line in text.splitlines()).split())


def _twin(experiment_id: str) -> grading.Approval:
    twins = [approval for approval in grading.APPROVALS
             if approval.experiment_id == experiment_id and approval.solve_seed == grading.SOLVE_SEED_SOL_BATCH]
    assert len(twins) == 1
    return twins[0]


# -- the extension ------------------------------------------------------------------


def test_the_extension_is_the_rules_and_the_docs_in_both_runs():
    _pool, panel, extension = _derive()
    text = DOC.read_text(encoding="utf-8")
    listed = re.findall(r"^\| \d+ \| `([0-9a-f-]{36})` \|$", text, flags=re.MULTILINE)
    assert len(extension) == 25 and listed == panel + extension
    assert _task_ids(EXP050) == _task_ids(EXP051) == extension
    assert controls.ordered_task_ids_sha256(extension) == EXTENSION_SHA in text
    assert _newline_sha(extension) == EXTENSION_NEWLINE_SHA in text
    assert not set(extension) & set(panel)


def test_the_extension_has_1190_catalogue_rubric_items():
    catalog = {task["task_id"]: task for task in json.loads(CATALOGUE.read_text(encoding="utf-8"))["tasks"]}
    assert sum(catalog[task]["rubric_item_count"] for task in _task_ids(EXP048)) == PANEL_ITEMS
    assert sum(catalog[task]["rubric_item_count"] for task in _task_ids(EXP050)) == EXTENSION_ITEMS


# -- the registry entries -------------------------------------------------------------


def test_the_two_runs_are_registered_exactly_and_approved():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    expected = {
        EXP050: ("exp050_v2_sol_max", controls.BASIS_ASTRA_LIST_20261216, controls.ASTRA_MODEL, None,
                 grading.EXP050_ASTRA_EXT25, "solve the 25 extension tasks on gpt-6-astra and grade them"),
        EXP051: ("exp051_v2_sol_max", controls.BASIS_TENANT_20261126, controls.SOL_MODEL,
                 controls.CATALOG_SOL_SINGLE_SLUG, grading.EXP051_SOL_CTL25,
                 "the same-week Sol control: solve the 25 extension tasks on gpt-5.6-sol and grade them"),
    }
    for name, (config, basis, model, catalog, twin, scope) in expected.items():
        run, p2 = controls.RUNS[name], controls.RUNS[P2_OF[name]]
        assert (run.grading_config_name, run.task_count, run.ordered_task_ids_sha256, run.booking_basis,
                run.model, run.catalog) == (config, 25, EXTENSION_SHA, basis, model, catalog)
        assert controls.ordered_task_ids_sha256(_task_ids(name)) == run.ordered_task_ids_sha256
        # As its P2 counterpart, apart from the tasks and the money.
        assert (p2.booking_basis, p2.model, p2.catalog, p2.wall_timeout_minutes) == (
            basis, model, catalog, run.wall_timeout_minutes)
        ceiling, grading_reserve, attempt, budget, admit = CAPS[name]
        assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd,
                run.narrative_allowance_usd) == (Decimal(ceiling), Decimal(grading_reserve), Decimal(attempt),
                                                 Decimal("2.00"))
        assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal(budget), Decimal(admit))
        assert (run.prior_lineage_spend_usd, dict(run.lost_booking_usd), run.wall_timeout_minutes) == (
            Decimal(0), {}, 170)
        # The owner's words and date, P2b and the cap, on both sides.
        assert run.approval.startswith(f"owner 2026-12-19 ({OWNER}: P2b, ")
        assert run.approval.endswith(f", USD {ceiling} = {budget} solve + {grading_reserve} grading)")
        assert twin.approved == (f"2026-12-19 owner ({OWNER}): P2b, {scope}; USD {ceiling} for the solve and its"
                                 " grade together")
        # The Sol batch twin, judged by gpt-5.6-sol at whatever run ordinal the dispatch names (1).
        assert _twin(name) is twin
        assert dataclasses.asdict(twin) == dict(
            experiment_id=name, config_name=config, ceiling_usd=Decimal(ceiling),
            solve_seed=grading.SOLVE_SEED_SOL_BATCH, exclusive_experiment=True, inference_revision=None,
            task_ids_sha256=None, approved=twin.approved, booking_basis=controls.BASIS_TENANT_20261126,
            solve_booking_basis=basis if model == controls.ASTRA_MODEL else None, run_ordinal=None,
            judge_model=grading.SOL_JUDGE)
        same = ("solve_seed", "exclusive_experiment", "inference_revision", "task_ids_sha256", "booking_basis",
                "solve_booking_basis", "run_ordinal", "judge_model")
        p2_twin = _twin(P2_OF[name])
        assert {field: getattr(twin, field) for field in same} == {field: getattr(p2_twin, field) for field in same}
        grading.check_run_ordinal(twin, 1)
        # No second judge for P2b: the twin is the experiment's one approval.
        assert [approval for approval in grading.APPROVALS if approval.experiment_id == name] == [twin]
    # The Astra 220 completion's two follow them (test_astra_220_registration.py), then the audio sample's
    # two (test_audio_sample_registration.py) and its rerun's two (test_audio_notes_registration.py).
    assert grading.APPROVALS[-8:-6] == (grading.EXP050_ASTRA_EXT25, grading.EXP051_SOL_CTL25)


def _p2_journal(experiment_id: str) -> tuple[Decimal, Decimal]:
    """(booked solve, grading spend) of P2's committed Sol-judge grade of ``experiment_id``."""
    journals = sorted((JOURNALS / experiment_id).glob("run-*.combined_usd.jsonl"))
    assert len(journals) == 1, journals
    events = [json.loads(line) for line in journals[0].read_text(encoding="utf-8").splitlines()]
    opened, closed = events[0], events[-1]
    assert (opened["event"], opened["experiment_id"], opened["config_name"], opened["booking_basis"]) == (
        "open", experiment_id, controls.RUNS[experiment_id].grading_config_name, controls.BASIS_TENANT_20261126)
    assert (closed["event"], closed["step8_exit"], closed["pending_usd"]) == ("close", 0, "0.00000000")
    return Decimal(opened["solve_usd"]), Decimal(closed["spent_usd"])


def _p2_judged_items(experiment_id: str) -> int:
    """Catalogue rubric items P2's committed Sol-judge grade of ``experiment_id`` judged."""
    config = controls.RUNS[experiment_id].grading_config_name
    grades = sorted(GRADES.glob(f"{experiment_id}__judge_gpt-5_6-sol__{config}__*.json"))
    assert len(grades) == 1, grades
    tasks = json.loads(grades[0].read_text(encoding="utf-8"))["tasks"]
    assert [task["task_id"] for task in tasks] == _task_ids(experiment_id)
    catalog = {task["task_id"]: task for task in json.loads(CATALOGUE.read_text(encoding="utf-8"))["tasks"]}
    judged = 0
    for task in tasks:
        if task["error"] is None:
            assert task["judge_call_count"] > 0, task["task_id"]
            judged += catalog[task["task_id"]]["rubric_item_count"]
        else:
            # Never judged, so none of the grade's spend is its.
            assert (task["error"], task["judge_call_count"], task["grading_cost"]["model_calls"],
                    task["grading_cost"]["known_cost_usd"]) == ("no_deliverables", 0, 0, 0), task["task_id"]
    return judged


@pytest.mark.parametrize("experiment_id", [EXP050, EXP051])
def test_each_cap_is_section_12s_rule_over_p2s_measured_rates(experiment_id):
    # Section 12, as amendment 6 section 5 records it. The ceiling is the one the owner approved: the ask
    # added booked solve per task x 25 x 1.3, the attempt reserve, and the grade's spend per catalogue rubric
    # item x 1,190 x 1.3 + the 2.00 narrative, and rounded up to the next USD 5. The split uses the grade's
    # spend per judged rubric item instead, rounded up to a whole dollar; the attempt reserve is P2's. exp048's
    # grade never judged be830ca0's 55 items, so exp050's reserve is 6 above the ask's and its admit line 6
    # below, under the projected solve; exp049's judged all 977, so exp051's split is the ask's.
    run, p2 = controls.RUNS[experiment_id], controls.RUNS[P2_OF[experiment_id]]
    solve, graded = _p2_journal(P2_OF[experiment_id])
    judged = _p2_judged_items(P2_OF[experiment_id])
    booked, spent, solve_cents, grading_cents, ask_cents = (Decimal(value) for value in FIGURES[experiment_id])
    assert (solve, graded, judged) == (booked, spent, JUDGED_ITEMS[P2_OF[experiment_id]])
    solve_figure = solve / p2.task_count * run.task_count * Decimal("1.3")
    grading_figure = graded / judged * EXTENSION_ITEMS * Decimal("1.3") + run.narrative_allowance_usd
    ask_figure = graded / PANEL_ITEMS * EXTENSION_ITEMS * Decimal("1.3") + run.narrative_allowance_usd
    assert solve_figure.quantize(Decimal("0.01")) == solve_cents
    assert grading_figure.quantize(Decimal("0.01")) == grading_cents
    assert ask_figure.quantize(Decimal("0.01")) == ask_cents
    reserve = grading_figure.to_integral_value(rounding=ROUND_CEILING)
    ask_reserve = ask_figure.to_integral_value(rounding=ROUND_CEILING)
    assert run.grading_reserve_usd == reserve
    assert run.ceiling_usd == ((solve_figure + run.attempt_reserve_usd + ask_figure) / 5).to_integral_value(
        rounding=ROUND_CEILING) * 5
    # The ask's admit line covered the projected solve; the judged items move what the reserve gains from it.
    ask_admit = run.ceiling_usd - ask_reserve - run.attempt_reserve_usd
    assert solve_figure <= ask_admit < solve_figure + 5
    assert run.admit_while_at_most_usd == ask_admit - (reserve - ask_reserve)
    moved = {EXP050: Decimal(6), EXP051: Decimal(0)}[experiment_id]
    assert reserve - ask_reserve == moved
    assert (run.admit_while_at_most_usd < solve_figure) == bool(moved)
    # The attempt reserve is P2's, its profile's own on its basis.
    assert run.attempt_reserve_usd == p2.attempt_reserve_usd == (
        controls.PROFILES[run.model].solve_bases[run.booking_basis].attempt_reserve_usd)
    # Each twin carries its run's ceiling.
    assert _twin(experiment_id).ceiling_usd == run.ceiling_usd


# -- the files ------------------------------------------------------------------------


@pytest.mark.parametrize("experiment_id", [EXP050, EXP051])
def test_each_experiment_file_is_its_p2_counterparts_with_the_extension(experiment_id):
    p2 = P2_OF[experiment_id]
    text = (EXPERIMENTS / f"{experiment_id}.yaml").read_text(encoding="utf-8")
    p2_text = (EXPERIMENTS / f"{p2}.yaml").read_text(encoding="utf-8")
    document, p2_document = yaml.safe_load(text), yaml.safe_load(p2_text)
    # Byte for byte from the condition on: the model, the prompt, the execution and the output.
    assert text[text.index("\ncondition_a:\n"):] == p2_text[p2_text.index("\ncondition_a:\n"):]
    assert set(document) == set(p2_document)
    for key in set(document) - {"experiment", "data"}:
        assert document[key] == p2_document[key], key
    assert document["data"] == {**p2_document["data"], "source": f"HyeonSang/{experiment_id}",
                                "filter": {**p2_document["data"]["filter"], "task_ids": _task_ids(experiment_id)}}
    experiment, p2_experiment = document["experiment"], p2_document["experiment"]
    assert set(experiment) == set(p2_experiment) == {"id", "name", "description", "author", "created_at"}
    assert (experiment["id"], experiment["author"], experiment["created_at"]) == (
        experiment_id, p2_experiment["author"], "2026-12-19")
    assert experiment["description"].endswith("Approved 2026-12-19.")
    # The header says what was approved, by whom and when, and the money as the registries hold it.
    header = _prose(text.split("\nexperiment:")[0])
    ceiling, grading_reserve, _attempt, budget, admit = CAPS[experiment_id]
    for phrase in ("Approved 2026-12-19", 'Owner decision 2026-12-19 ("P2B도 진행이라고", about 18:00 UTC)',
                   f"USD {ceiling} for the solve and its grade together",
                   f"cap USD {ceiling} = {budget} solve + {grading_reserve} grading",
                   f"booked solve spend <= {admit}", f"1,190 / {JUDGED_ITEMS[p2]:,}",
                   "docs/astra-preregistration-amendment-6.md"):
        assert phrase in header, phrase
    assert "NOT approved" not in text and "approved=" not in text
    if experiment_id == EXP051:
        assert "gpt-6" not in text.lower()


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_each_config_is_its_p2_counterparts_with_its_own_identity(experiment_id, config_name):
    p2_config = controls.RUNS[P2_OF[experiment_id]].grading_config_name
    text = (GRADING_CONFIGS / f"{config_name}.yaml").read_text(encoding="utf-8")
    p2_text = (GRADING_CONFIGS / f"{p2_config}.yaml").read_text(encoding="utf-8")
    template = (BATCH_RUNNER / grading.TEMPLATE).read_text(encoding="utf-8")
    body = text[text.index("\njudge:"):]
    assert body == p2_text[p2_text.index("\njudge:"):] == template[template.index("\njudge:"):]
    config, p2_parsed, parsed = yaml.safe_load(text), yaml.safe_load(p2_text), yaml.safe_load(template)
    rest = set(config) - {"config_name", "description"}
    assert set(config) == set(p2_parsed)
    assert {key: config[key] for key in rest} == {key: p2_parsed[key] for key in rest}
    assert all(config[block] == parsed[block] for block in grading.TEMPLATE_BLOCKS)
    assert config["config_name"] == config_name == controls.RUNS[experiment_id].grading_config_name
    assert config["judge"]["model"] == config["judge"]["deployment"] == grading.SOL_JUDGE == "gpt-5.6-sol"
    assert config["judge"]["reasoning"]["effort"] == "max"
    # No pinned subset: the grade covers every published task.
    assert "rerun_identity" not in config
    # The approval lives in the registries: step 8 hashes the config into the grade.
    assert experiment_id in config["description"] and "sol_batch_grading.APPROVALS" in config["description"]
    if experiment_id == EXP051:
        assert "gpt-6" not in text.lower()


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_each_pair_fits_the_name_budget(monkeypatch, experiment_id, config_name):
    monkeypatch.chdir(BATCH_RUNNER)
    assert len(experiment_id) + len(config_name) <= grading.NAME_BUDGET_CHARACTERS == 36
    path = f"grading_configs/{config_name}.yaml"
    out = grading.check_name_budget(step8, _yaml(BATCH_RUNNER / path), path, experiment_id, INFERENCE_SHA)
    assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


# -- approved, and refused before anything without the approval -----------------------


@pytest.mark.parametrize("experiment_id", [EXP050, EXP051])
def test_install_refuses_a_p2b_run_without_its_approval_before_anything(tmp_path, monkeypatch, experiment_id):
    _withdrawn(monkeypatch, experiment_id)
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP050, EXP051])
def test_install_gets_past_the_approval_and_still_refuses_drift_before_anything(tmp_path, experiment_id):
    # Approved, so the refusal is no longer sol_batch_run_not_approved: these bare settings are not the
    # provider settings, and install() still stops before it makes anything.
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP050, EXP051])
def test_each_run_installs_with_its_catalog_and_its_money(tmp_path, monkeypatch, unit_runner, ledgers,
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
    assert (registered["approval"], registered["grading_config_name"], registered["ordered_task_ids_sha256"],
            registered["task_count"]) == (run.approval, run.grading_config_name, EXTENSION_SHA, 25)
    ceiling, grading_reserve, attempt, budget, admit = CAPS[experiment_id]
    usd = header["usd"]
    assert {key: usd[key] for key in ("ceiling", "grading_reserve", "attempt_reserve", "solve_budget",
                                      "admit_while_spend_at_most", "booking_basis")} == {
        "ceiling": f"{ceiling}.00000000", "grading_reserve": f"{grading_reserve}.00000000",
        "attempt_reserve": f"{attempt}.00000000", "solve_budget": f"{budget}.00000000",
        "admit_while_spend_at_most": f"{admit}.00000000", "booking_basis": run.booking_basis}
    assert header["requested"] == {"model": run.model, "reasoning_effort": "max", "model_context_window": 1_000_000}
    # One model in the catalog Codex is handed, so no sub-agent on another model.
    assert header["catalog"]["slugs"] == [run.model]
    provider = executor.runner.provider
    if experiment_id == EXP051:
        assert type(provider) is controls.SolSingleSlugProviderSettings
        assert header["catalog"]["path"] == controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE
        assert registered["catalog"] == controls.CATALOG_SOL_SINGLE_SLUG
    else:
        assert type(provider) is controls.SolLongContextProviderSettings
        assert header["catalog"]["path"] == controls.ASTRA_CATALOG_RELATIVE


@pytest.mark.parametrize("experiment_id, config_name", PAIRS)
def test_the_preflight_refuses_a_p2b_pair_without_its_approval_before_any_download(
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
def test_the_preflight_admits_each_p2b_pair_past_the_approval_check(monkeypatch, experiment_id, config_name):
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
    for experiment_id, config_name in ((EXP048, "exp050_v2_sol_max"), (EXP050, "exp048_v2_sol_max"),
                                       (EXP050, "exp051_v2_sol_max"), (EXP051, "exp049_v2_sol_max")):
        with pytest.raises(grading.CombinedUsdRefused, match="only grade each other"):
            grading.approval_for(experiment_id, f"grading_configs/{config_name}.yaml")
