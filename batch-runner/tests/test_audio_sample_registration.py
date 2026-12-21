"""The audio sample: exp054_astra_audio4 and exp055_sol_audio4, registered together.

Four of the 220 base-corpus tasks give the solver audio reference files. gpt-6-astra and gpt-5.6-sol take
text and images on Foundry, not audio, so every Codex solve since exp033 met those files only as bytes in its
working directory. The owner asked on 2026-12-21 to run both models once more on those tasks with gpt-audio-1.5
in front, as exp012-exp027 did on other execution modes, and compare (docs/astra-preregistration-amendment-10.md).
This file holds:

* the four tasks, re-derived from the committed catalogue as the base-corpus tasks with an audio reference file
  (core/audio_analyzer.AUDIO_EXTENSIONS), in the base corpus order, in both experiment files, with their digest;
* the one preprocessors list both files carry, exp013's byte for byte, and its sha256, which both RUNS entries pin;
* each experiment file as exp050's (Astra) or exp051's (Sol) with its tasks, identity and that list, and each
  grading config as theirs with its own identity;
* PREPROCESSING_CALL_BOUND_USD, gpt-audio-1.5's worst call, from the sources it names: the audio stand-in, the
  analyzer's output cap, the SDK's retries and step 2's typed client;
* the gate: a preprocessing row books that bound whatever its state, the attempt reserve covers one attempt's
  calls, and install() lets the pinned list through for these two runs only;
* the two RUNS entries and their sol_batch_grading twins at USD 305 and USD 260, each split recomputed from
  committed records.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import inspect
import json
import socket
from decimal import ROUND_CEILING, Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest
import yaml

import gpt56_pilot_usd_budget as usd_budget
import sol_batch_controls as controls
import sol_batch_grading as grading
from core import audio_analyzer, azure_ai_clients, llm_client

from .test_astra_220_registration import MEASURED as ASTRA_MEASURED
from .test_astra_panel_registration import (
    EXPERIMENTS, GRADING_CONFIGS, REPO_ROOT, _install, _task_ids, _withdrawn, _yaml,
)
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

EXP013 = "exp013_GPT54_reasoning_high"
EXP050, EXP051 = "exp050_astra_ext25", "exp051_sol_ctl25"
EXP054, EXP055 = "exp054_astra_audio4", "exp055_sol_audio4"
#: Each sample run and the run it copies.
SOURCES = {EXP054: EXP050, EXP055: EXP051}
CONFIGS = {EXP054: "exp054_v2_sol_max", EXP055: "exp055_v2_sol_max"}
DOC10 = REPO_ROOT / "docs/astra-preregistration-amendment-10.md"
BASE_ORDER_REFERENCE = GRADING_CONFIGS / "regrade_exp003_v2_sol_max_score_excluded.yaml"
CATALOGUE = EXPERIMENTS / "execution_envelope/gdpval_task_catalog.json"
TASKS = ["38889c3b-e3d4-49c8-816a-3cc8e5313aba", "ff85ee58-bc9f-4aa2-806d-87edeabb1b81",
         "4b894ae3-1f23-4560-b13d-07ed1132074e", "75401f7c-396d-406d-b08e-938874ad1045"]
ORDERED_SHA256 = "cf28e606290cd800e31ce485b56bd3671b51276832cc47a80af33afc5e9f6951"
PREPROCESSORS_SHA256 = "390b2be25785e5cdcd84253cf212d46aaccb13da8b254f1d48a7f4d8f3f426dd"
#: The calls the analyzer makes per task, from the reference files' byte sizes on the Hub (amendment 10,
#: section 4): batched when the base64 total is at most 50 MB, else one call per file of at most 50 MB.
CALLS = {"38889c3b": 1, "ff85ee58": 3, "4b894ae3": 2, "75401f7c": 1}
#: (ceiling, grading reserve, attempt reserve, solve budget, admit line), as amendment 10 records.
CAPS = {EXP054: ("305", "20", "142", "285", "143"), EXP055: ("260", "20", "112", "240", "128")}
#: The Sol 220's Sol-judge grading of the four tasks, from its committed combined USD journals.
SOL220_GRADING = Decimal("11.854784")
OWNER_QUOTE = "오디오를 붙였을 때의 점수만 파이프라인 하나 돌려보자"


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in registration tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _catalog() -> dict:
    return {task["task_id"]: task for task in json.loads(CATALOGUE.read_text(encoding="utf-8"))["tasks"]}


def _audio_files(task: dict) -> list[str]:
    return [path for path in task["reference_file_paths"]
            if Path(path).suffix.lower() in audio_analyzer.AUDIO_EXTENSIONS]


def _up5(value: Decimal) -> Decimal:
    return (value / 5).to_integral_value(rounding=ROUND_CEILING) * 5


def _cents(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_CEILING)


def _spend_after(record: Path) -> Decimal:
    attempts = json.loads(record.read_text(encoding="utf-8"))["attempts"]
    return max(Decimal(row["spend_after_usd"]) for row in attempts if row.get("spend_after_usd"))


# -- the four tasks ----------------------------------------------------------------------


def test_the_four_are_the_base_corpus_tasks_with_audio_in_base_order():
    order = _yaml(BASE_ORDER_REFERENCE)["rerun_identity"]["task_ids"]
    catalog = _catalog()
    assert len(order) == 220 and set(order) <= set(catalog)
    with_audio = [task for task in order if _audio_files(catalog[task])]
    assert with_audio == TASKS
    assert controls.ordered_task_ids_sha256(TASKS) == ORDERED_SHA256
    for name in (EXP054, EXP055):
        assert _task_ids(name) == TASKS
        run = controls.RUNS[name]
        assert (run.task_count, run.ordered_task_ids_sha256) == (4, ORDERED_SHA256)
    # Each task's analyzer calls are at most its audio files; 4b894ae3's five are the most.
    files = {task[:8]: len(_audio_files(catalog[task])) for task in TASKS}
    assert files == {"38889c3b": 1, "ff85ee58": 3, "4b894ae3": 5, "75401f7c": 1}
    assert all(CALLS[key] <= files[key] for key in CALLS) and sum(CALLS.values()) == 7
    assert sum(catalog[task]["rubric_item_count"] for task in TASKS) == 128


# -- the preprocessors list and the two experiment files ---------------------------------------


def test_both_files_carry_exp013s_audio_preprocessor_and_the_registry_pins_it():
    expected = _yaml(EXPERIMENTS / f"{EXP013}.yaml")["condition_a"]["preprocessors"]
    assert [entry["type"] for entry in expected] == ["audio_analyzer"]
    assert expected[0]["model"] == {"provider": "azure", "deployment": controls.PREPROCESSING_MODEL}
    for name in (EXP054, EXP055):
        listed = _yaml(EXPERIMENTS / f"{name}.yaml")["condition_a"]["preprocessors"]
        assert listed == expected
        assert controls.preprocessors_sha256(listed) == PREPROCESSORS_SHA256
        run = controls.RUNS[name]
        assert (run.preprocessors_sha256, run.preprocessing_calls_per_attempt) == (PREPROCESSORS_SHA256, 5)
    # Step 1 hands step 2 the list as JSON; key order and the YAML spelling do not move the digest.
    assert controls.preprocessors_sha256(json.loads(json.dumps(expected[::-1][::-1]))) == PREPROCESSORS_SHA256
    changed = json.loads(json.dumps(expected))
    changed[0]["model"]["deployment"] = "gpt-6-astra"
    assert controls.preprocessors_sha256(changed) != PREPROCESSORS_SHA256
    assert controls.preprocessors_sha256(float("nan")) is None
    # Every other run carries no list.
    assert {name for name, run in controls.RUNS.items() if run.preprocessors_sha256 is not None} == {EXP054, EXP055}
    assert all(run.preprocessing_calls_per_attempt == 0 for name, run in controls.RUNS.items()
               if name not in (EXP054, EXP055))


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_each_file_is_its_sources_with_its_tasks_identity_and_the_list(experiment_id):
    source = _yaml(EXPERIMENTS / f"{SOURCES[experiment_id]}.yaml")
    mine = _yaml(EXPERIMENTS / f"{experiment_id}.yaml")
    assert mine["experiment"]["id"] == experiment_id and mine["data"]["source"] == f"HyeonSang/{experiment_id}"
    assert mine["experiment"]["created_at"] == "2026-12-21"
    assert mine["control"]["changed"] == ["preprocessors"] and mine["control"]["fixed"] == source["control"]["fixed"]
    assert mine["data"]["filter"]["task_ids"] == TASKS
    condition = dict(mine["condition_a"])
    assert condition.pop("preprocessors")
    assert condition == source["condition_a"]
    for key in ("execution", "output"):
        assert mine[key] == source[key], key
    for key in set(source) | set(mine):
        if key not in ("experiment", "control", "data", "condition_a", "execution", "output"):
            assert mine.get(key) == source.get(key), key
    # One leg of 170 minutes covers four tasks at the source's per-task minutes x 1.25.
    assert mine["execution"]["wall_timeout"] == 170
    text = (EXPERIMENTS / f"{experiment_id}.yaml").read_text(encoding="utf-8")
    assert OWNER_QUOTE in text and "amendment-10" in text


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_each_grading_config_is_its_sources_with_its_own_identity(experiment_id):
    source = _yaml(GRADING_CONFIGS / f"{SOURCES[experiment_id][:6]}_v2_sol_max.yaml")
    mine = _yaml(GRADING_CONFIGS / f"{CONFIGS[experiment_id]}.yaml")
    assert mine["config_name"] == CONFIGS[experiment_id] == controls.RUNS[experiment_id].grading_config_name
    assert experiment_id in mine["description"]
    assert {key: value for key, value in mine.items() if key not in ("config_name", "description")} == {
        key: value for key, value in source.items() if key not in ("config_name", "description")}
    assert len(experiment_id) + len(CONFIGS[experiment_id]) <= controls.NAME_BUDGET_CHARACTERS


def test_the_model_guard_refuses_a_registered_file_whose_list_drifts(tmp_path, monkeypatch):
    from . import test_sol_batch_runs as runs

    root = runs._copied_experiments(tmp_path, monkeypatch)
    runs.test_no_experiment_yaml_names_an_unprofiled_or_ungated_model()
    document = _yaml(root / f"{EXP054}.yaml")
    document["condition_a"]["preprocessors"][0]["system"] += "Also transcribe every word.\n"
    (root / f"{EXP054}.yaml").write_text(yaml.safe_dump(document, sort_keys=False, allow_unicode=True),
                                          encoding="utf-8")
    with pytest.raises(AssertionError):
        runs.test_no_experiment_yaml_names_an_unprofiled_or_ungated_model()


# -- what one preprocessing call books -----------------------------------------------------


def test_the_call_bound_is_gpt_audio_15s_worst_call_from_its_sources():
    # The audio stand-in the grade side books gpt-audio calls at.
    assert controls.PREPROCESSING_USD_PER_MILLION == {
        "input": usd_budget.AUDIO_STAND_IN_USD_PER_MILLION["input"],
        "output": usd_budget.AUDIO_STAND_IN_USD_PER_MILLION["output"]}
    assert usd_budget.AUDIO_STAND_IN_USD_PER_MILLION["cache_write"] == 0
    # The analyzer's output cap, on both of its entry points.
    for function in (audio_analyzer.analyze_audio_files, audio_analyzer._analyze_batch):
        default = inspect.signature(function).parameters["max_completion_tokens"].default
        assert default == controls.PREPROCESSING_REQUEST_OUTPUT_TOKENS_MAX == 4_096
    # Step 2 builds the preprocessor's client without max_retries, so the SDK's default stands: 2 retries.
    import openai

    assert openai.DEFAULT_MAX_RETRIES == 2 == controls.PREPROCESSING_REQUESTS_PER_CALL - 1
    assert inspect.signature(llm_client.create_typed_azure_client).parameters["max_retries"].default is None
    factory = inspect.getsource(azure_ai_clients)
    assert 'if max_retries is not None:\n            common["max_retries"] = max_retries' in factory
    step2 = (REPO_ROOT / "batch-runner/step2_run_inference.py").read_text(encoding="utf-8")
    assert ("managed_pp_client = create_typed_azure_client(\n"
            "                        AzureAIWorkload.INFERENCE,\n"
            "                        pp_deployment,\n"
            "                        factory=azure_ai_factory,\n"
            "                    )") in step2
    assert controls.PREPROCESSING_REQUEST_INPUT_TOKENS_MAX == 128_000
    assert controls.PREPROCESSING_CALL_BOUND_USD == Decimal("16.34304") == 3 * (
        Decimal(128_000) * 40 + Decimal(4_096) * 80) / Decimal(1_000_000)


@pytest.mark.parametrize("state", ["reserved", "settled", "refused", "abandoned"])
def test_a_preprocessing_row_books_the_bound_whatever_its_state(state):
    rates = controls.load_booking_rates(controls.BASIS_TENANT_20261126)
    row = {"stage": "preprocessing", "state": state, "input_tokens": 300, "cached_input_tokens": 0,
           "output_tokens": 40, "reasoning_tokens": 0, "requested_model": controls.PREPROCESSING_MODEL}
    assert controls.book_row(row, rates=rates, reserve=Decimal("112")) == (
        controls.PREPROCESSING_CALL_BOUND_USD, controls.PREPROCESSING_BASIS)
    # A generation row with the same counts books at the basis, far under it.
    generation = {**row, "stage": "generation", "state": "settled"}
    amount, basis = controls.book_row(generation, rates=rates, reserve=Decimal("112"))
    assert basis == "settled" and amount < Decimal("0.01")


def test_the_session_counts_preprocessing_rows_in_spend_and_task_budget(tmp_path, monkeypatch, unit_runner,
                                                                       ledgers):
    from core.cost_receipts import CallUsage

    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run = controls.RUNS[EXP055]
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=run.model))
    _prepared(tmp_path, condition_a={"preprocessors": _yaml(EXPERIMENTS / f"{EXP055}.yaml")["condition_a"][
        "preprocessors"]})
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP055,
                                                           task_ids=TASKS))
    assert session.spend_usd() == 0
    for index in range(3):
        call = ledger.reserve(call_id=f"pp-{index}", task_id=TASKS[1], stage="preprocessing", retry_kind="none",
                              provider="azure", requested_model=controls.PREPROCESSING_MODEL)
        if index == 0:
            ledger.settle(call, usage=CallUsage(input_tokens=2_000, output_tokens=300))
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    assert session.spend_usd() == 3 * bound
    assert session.task_budget(TASKS[1]) == {"conservative_cost_usd": controls.fmt(3 * bound), "usage_complete": False}
    assert session.task_budget(TASKS[0])["conservative_cost_usd"] == controls.fmt(Decimal(0))
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    assert header["preprocessors_sha256"] == PREPROCESSORS_SHA256
    assert header["usd"]["preprocessing_call_bound"] == controls.fmt(bound)


# -- install(): the pinned list for these two runs only ----------------------------------------


def _pinned_list() -> list:
    return _yaml(EXPERIMENTS / f"{EXP054}.yaml")["condition_a"]["preprocessors"]


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_install_lets_the_pinned_list_through_and_still_refuses_drift(tmp_path, experiment_id):
    prepared = _prepared(tmp_path, condition_a={"preprocessors": _pinned_list()})
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    # Past the preprocessor check: these bare settings are not the provider settings.
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_install_refuses_any_other_list_on_these_runs(tmp_path, experiment_id):
    changed = _pinned_list()
    changed[0]["system"] = "You are an audio analysis agent."
    for preprocessors in (changed, _pinned_list() * 2, [{"type": "video_analyzer", "model": {
            "provider": "azure", "deployment": "gpt-6-astra"}}]):
        prepared = _prepared(tmp_path, condition_a={"preprocessors": preprocessors})
        executor = SimpleNamespace(runner=object())
        with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_preprocessors_refused$"):
            _install(executor, tmp_path, experiment_id)
        assert list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", ["exp050_astra_ext25", "exp052_astra_rest88", "exp051_sol_ctl25",
                                           "exp036_sol_fixed5"])
def test_install_refuses_the_pinned_list_on_every_other_run(tmp_path, experiment_id):
    prepared = _prepared(tmp_path, condition_a={"preprocessors": _pinned_list()})
    executor = SimpleNamespace(runner=object())
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_preprocessors_refused$"):
        _install(executor, tmp_path, experiment_id)
    assert list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_install_refuses_the_pinned_list_without_the_approval(tmp_path, monkeypatch, experiment_id):
    _withdrawn(monkeypatch, experiment_id)
    prepared = _prepared(tmp_path, condition_a={"preprocessors": _pinned_list()})
    executor = SimpleNamespace(runner=object())
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_preprocessors_refused$"):
        _install(executor, tmp_path, experiment_id)
    assert list(tmp_path.iterdir()) == [prepared]


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_install_without_preprocessors_reaches_the_same_drift_check(tmp_path, experiment_id):
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(executor, tmp_path, experiment_id)
    assert list(tmp_path.iterdir()) == [prepared]


# -- the registry: money and approvals ---------------------------------------------------------


def test_the_registry_checks_the_preprocessing_fields():
    run = controls.RUNS[EXP054]
    cases = {
        "small reserve": (dataclasses.replace(run, attempt_reserve_usd=Decimal("60")),
                          "the attempt reserve is below gpt-6-astra's in-flight bound plus 5 preprocessing call bounds"),
        "no calls": (dataclasses.replace(run, preprocessing_calls_per_attempt=0),
                     "preprocessors need preprocessing_calls_per_attempt of at least 1"),
        "bad digest": (dataclasses.replace(run, preprocessors_sha256="x" * 64),
                       "preprocessors_sha256 must be 64 hex characters"),
        "calls without list": (dataclasses.replace(run, preprocessors_sha256=None),
                               "preprocessing_calls_per_attempt needs preprocessors_sha256"),
    }
    for label, (changed, problem) in cases.items():
        assert controls.registry_problems({EXP054: changed}) == [f"{EXP054}: {problem}"], label
    assert controls.registry_problems({EXP054: run}) == []


def test_the_caps_are_recomputed_from_committed_records():
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    preprocessing = sum(CALLS.values()) * bound
    assert preprocessing == Decimal("114.40128")
    # Grading: the Sol 220's Sol-judge grades of the four tasks, x 1.3 + 2.00.
    grading_figure = SOL220_GRADING * Decimal("1.3") + Decimal("2.00")
    assert _cents(grading_figure) == Decimal("17.42") and _up5(grading_figure) == Decimal("20")
    # Astra: P2 and P2b's booked solve per task.
    solve, _spent, _judged = zip(*(ASTRA_MEASURED[name] for name in ("exp048_astra_head20", EXP050)))
    astra_rate = sum(Decimal(value) for value in solve) / 45
    # Sol: exp049's and exp051's booked solve, from their committed controls records.
    records = REPO_ROOT / "batch-runner/docs/run_records"
    exp049 = _spend_after(records / "astra_p2_readout_20261219/controls_records/"
                                    "exp049_sol_ctl20.run-50462984638-1.sol_batch_controls_condition_a.json")
    exp051 = _spend_after(records / "astra_p2b_readout_20261220/controls_records/"
                                    "exp051_sol_ctl25.run-50590578793-1.sol_batch_controls_condition_a.json")
    assert (exp049, exp051) == (Decimal("38.31708846"), Decimal("55.03937817"))
    sol_rate = (exp049 + exp051) / 45
    for name, rate in ((EXP054, astra_rate), (EXP055, sol_rate)):
        run = controls.RUNS[name]
        basis = controls.PROFILES[run.model].solve_bases[run.booking_basis]
        reserve = (basis.in_flight_max_usd + 5 * bound).to_integral_value(rounding=ROUND_CEILING)
        solve_figure = rate * 4 * Decimal("1.3") + preprocessing
        ceiling = _up5(solve_figure + reserve + _up5(grading_figure))
        ceiling_text, grading_text, attempt_text, budget_text, admit_text = CAPS[name]
        assert (reserve, ceiling) == (Decimal(attempt_text), Decimal(ceiling_text)), name
        assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd, run.narrative_allowance_usd) == (
            Decimal(ceiling_text), Decimal(grading_text), Decimal(attempt_text), Decimal("2.00"))
        assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal(budget_text), Decimal(admit_text))
        # Every planned attempt fits: the projected solve is under the admit line.
        assert solve_figure <= run.admit_while_at_most_usd, name
        assert run.prior_lineage_spend_usd == 0 and dict(run.lost_booking_usd) == {}
    assert (controls.RUNS[EXP054].booking_basis, controls.RUNS[EXP054].model, controls.RUNS[EXP054].catalog) == (
        controls.BASIS_ASTRA_LIST_20261216, controls.ASTRA_MODEL, None)
    assert (controls.RUNS[EXP055].booking_basis, controls.RUNS[EXP055].model, controls.RUNS[EXP055].catalog) == (
        controls.BASIS_TENANT_20261126, controls.SOL_MODEL, controls.CATALOG_SOL_SINGLE_SLUG)


def test_the_two_runs_are_approved_with_their_twins():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    assert grading.APPROVALS[-2:] == (grading.EXP054_ASTRA_AUDIO4, grading.EXP055_SOL_AUDIO4)
    for name, twin in ((EXP054, grading.EXP054_ASTRA_AUDIO4), (EXP055, grading.EXP055_SOL_AUDIO4)):
        run = controls.RUNS[name]
        assert run.approval is not None and run.approval.startswith("owner 2026-12-21 (") and OWNER_QUOTE in run.approval
        assert twin.approved is not None and twin.approved.startswith("2026-12-21 owner (") and OWNER_QUOTE in twin.approved
        assert (twin.experiment_id, twin.config_name, twin.ceiling_usd) == (name, run.grading_config_name,
                                                                          run.ceiling_usd)
        assert (twin.solve_seed, twin.exclusive_experiment, twin.inference_revision, twin.task_ids_sha256,
                twin.run_ordinal, twin.judge_model) == (grading.SOLVE_SEED_SOL_BATCH, True, None, None, None,
                                                        grading.SOL_JUDGE)
        assert twin.booking_basis == grading.BASIS_TENANT_20261126
        grading.check_run_ordinal(twin, 1)
        assert [approval for approval in grading.APPROVALS if approval.experiment_id == name] == [twin]
    assert grading.EXP054_ASTRA_AUDIO4.solve_booking_basis == grading.BASIS_ASTRA_LIST_20261216
    assert grading.EXP055_SOL_AUDIO4.solve_booking_basis is None


def test_amendment_10_records_the_tasks_list_bound_and_caps():
    text = DOC10.read_text(encoding="utf-8")
    for needle in (OWNER_QUOTE, ORDERED_SHA256, PREPROCESSORS_SHA256, "16.34304", "114.40128", "11.854784",
                   "USD 305", "USD 260", "USD 565", EXP054, EXP055, *(task[:8] for task in TASKS)):
        assert needle in text, needle
    for name, (ceiling, grading_reserve, attempt, budget, admit) in CAPS.items():
        assert f"| {name} | {ceiling} | {budget} | {grading_reserve} | {attempt} | {admit} |" in text, name
