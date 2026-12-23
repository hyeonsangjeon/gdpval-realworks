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
* the analyzer's calls per task and pass (AUDIO_SAMPLE_CALLS), from the committed file sizes and the analyzer's
  own batching rule;
* PREPROCESSING_CALL_BOUND_USD, gpt-audio-1.5's worst call: the audio stand-in, the analyzer's output cap, the
  SDK's retries and step 2's typed client checked at their sources; the 128,000-token request limit is Foundry's
  published one (amendment 10 cites it), checked here only as the constant;
* the gate: each task's audio pass goes out whole only while booked spend plus its calls' bounds is within the
  admission line (install() puts the ledger's preprocessing reservations behind
  SolBatchSession.admit_preprocessing), a refused pass sends nothing, a settled call books its measured bound and
  any other row the full bound, the record lists every decision with its booking and, per attempt, the analyses
  that reached its prompt (``audio_heard``: a call that failed at the provider shows there, not in step 2's
  ``success``), and install() lets the pinned list through for these two runs only and refuses them without it;
  driven through step 2's preprocessing path on both its client branches, the runner, the real analyzer and
  metering, and a worst-case sequence of passes and parent turns (no sub-agent threads) that never takes booked
  spend past the solve budget;
* the two RUNS entries and their sol_batch_grading twins: the owner-approved USD 305 and USD 260, checked to be
  at least what the formula gives from committed records (the grading journals, the file sizes, P2 and P2b's
  records). exp055's approval was withdrawn on 2026-12-22, before it ran
  (docs/astra-preregistration-amendment-12.md, section 7): the registries carry none, and the tests of the gate
  put its approved figures back in a test-local registry (:func:`_as_approved`).

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import hashlib
import inspect
import json
import os
import socket
import struct
import wave
from decimal import ROUND_CEILING, Decimal
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest
import yaml

import gpt56_pilot_usd_budget as usd_budget
import sol_batch_controls as controls
import sol_batch_grading as grading
from core import audio_analyzer, azure_ai_clients, cost_metering, llm_client
from core.codex_runner import CodexAgentRunner
from core.cost_metering import CostRecorder
from core.cost_receipts import STAGE_GENERATION, STAGE_PREPROCESSING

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
#: Every reference file's byte size, committed for the v2 run (inputs.per_stage.full_220).
SIZES = REPO_ROOT / "tasks/0822_saturday/v2_run_preregistration.json"
#: The Sol 220's Sol-judge grade of each task: its stage's combined USD journal for the run that graded it.
JOURNALS = {
    "38889c3b": "exp037_sol_first25/run-42850641369-1.combined_usd.jsonl",
    "ff85ee58": "exp040_sol_last97/run-45741590293-1.combined_usd.jsonl",
    "4b894ae3": "exp039_sol_next98/run-45429416564-1.combined_usd.jsonl",
    "75401f7c": "exp039_sol_next98/run-45492421884-1.combined_usd.jsonl",
}
#: (ceiling, grading reserve, attempt reserve, solve budget, admit line), as amendment 10 records.
CAPS = {EXP054: ("305", "20", "60", "285", "225"), EXP055: ("260", "20", "30", "240", "210")}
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


def _audio_sizes() -> dict[str, list[int]]:
    """Each task's audio reference files' byte sizes, matched to the catalogue's paths."""
    rows = json.loads(SIZES.read_text(encoding="utf-8"))["inputs"]["per_stage"]["full_220"][
        "files_too_large_for_the_workspace"]
    catalog = _catalog()
    sizes = {}
    for task in TASKS:
        by_path = {row["path"]: row["size_bytes"] for row in rows if row["task_id"] == task}
        audio = _audio_files(catalog[task])
        assert audio and set(audio) <= set(by_path), task
        sizes[task[:8]] = [by_path[path] for path in audio]
    return sizes


def _analyzer_calls(tmp_path: Path, monkeypatch) -> dict[str, int]:
    """How many requests core/audio_analyzer.analyze_audio_files sends per task, from the real batching rule.

    Sparse files of the committed sizes stand in for the audio, and ``_analyze_batch`` (one request) is
    counted instead of called.
    """
    sent: list[int] = []
    monkeypatch.setattr(audio_analyzer, "_analyze_batch",
                        lambda client, model, system, paths, *rest: sent.append(len(paths)) or "")
    calls = {}
    for key, sizes in _audio_sizes().items():
        folder = tmp_path / key
        folder.mkdir()
        paths = []
        for index, size in enumerate(sizes):
            path = folder / f"{index}.wav"
            with open(path, "wb") as handle:
                handle.truncate(size)
            paths.append(str(path))
        before = len(sent)
        audio_analyzer.analyze_audio_files(client=None, model_deployment="gpt-audio-1.5", system_prompt="x",
                                           audio_paths=paths)
        calls[key] = len(sent) - before
    return calls


def _sol220_grading(tasks: list[str] = TASKS) -> tuple[Decimal, Decimal]:
    """The tasks' Sol 220 grading from the journals: ``(settled, booked)``.

    Booked adds what each abandoned (failed) request booked as spent.
    """
    settled = booked = Decimal(0)
    root = REPO_ROOT / "data/grades/_combined_usd"
    for key, name in ((task[:8], JOURNALS[task[:8]]) for task in tasks):
        rows = [json.loads(line) for line in (root / name).read_text(encoding="utf-8").splitlines() if line]
        tickets = {row["ticket"]: row for row in rows
                   if row["event"] == "reserve" and row["task_id"].startswith(key)}
        assert tickets, key
        for row in rows:
            if row.get("ticket") in tickets and row["event"] == "settle":
                settled += Decimal(row["spent_usd"])
                booked += Decimal(row["spent_usd"])
            elif row.get("ticket") in tickets and row["event"] == "abandon":
                booked += Decimal(row["spent_usd"])
    return settled, booked


def _solve_rates() -> tuple[Decimal, Decimal]:
    """Booked solve per task over the 45 P2 and P2b tasks: ``(gpt-6-astra, gpt-5.6-sol)``."""
    solve, _spent, _judged = zip(*(ASTRA_MEASURED[name] for name in ("exp048_astra_head20", EXP050)))
    # Sol: exp049's and exp051's booked solve, from their committed controls records.
    records = REPO_ROOT / "batch-runner/docs/run_records"
    exp049 = _spend_after(records / "astra_p2_readout_20261219/controls_records/"
                                    "exp049_sol_ctl20.run-50462984638-1.sol_batch_controls_condition_a.json")
    exp051 = _spend_after(records / "astra_p2b_readout_20261220/controls_records/"
                                    "exp051_sol_ctl25.run-50590578793-1.sol_batch_controls_condition_a.json")
    assert (exp049, exp051) == (Decimal("38.31708846"), Decimal("55.03937817"))
    return sum(Decimal(value) for value in solve) / 45, (exp049 + exp051) / 45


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
    files = {task[:8]: len(_audio_files(catalog[task])) for task in TASKS}
    assert files == {"38889c3b": 1, "ff85ee58": 3, "4b894ae3": 5, "75401f7c": 1}
    assert sum(catalog[task]["rubric_item_count"] for task in TASKS) == 128


def test_one_pass_sends_seven_requests_and_hears_two_of_4b894ae3s_five_files(tmp_path, monkeypatch):
    assert _audio_sizes() == {"38889c3b": [33_554_432], "ff85ee58": [22_031_470, 1_094_950, 32_140_902],
                              "4b894ae3": [33_554_432, 58_752_102, 58_752_102, 33_554_432, 58_752_102],
                              "75401f7c": [5_302_229]}
    calls = _analyzer_calls(tmp_path, monkeypatch)
    assert calls == {"38889c3b": 1, "ff85ee58": 3, "4b894ae3": 2, "75401f7c": 1}
    assert sum(calls.values()) == 7
    # The gate's pinned pass sizes are these, keyed by full task id in the run's order.
    assert list(controls.AUDIO_SAMPLE_CALLS) == TASKS
    assert {task[:8]: count for task, count in controls.AUDIO_SAMPLE_CALLS.items()} == calls
    for name in (EXP054, EXP055):
        assert controls.RUNS[name].preprocessing_calls is controls.AUDIO_SAMPLE_CALLS
    assert {name for name, run in controls.RUNS.items() if run.preprocessing_calls} == {EXP054, EXP055}


# -- the preprocessors list and the two experiment files ---------------------------------------


def test_both_files_carry_exp013s_audio_preprocessor_and_the_registry_pins_it():
    expected = _yaml(EXPERIMENTS / f"{EXP013}.yaml")["condition_a"]["preprocessors"]
    assert [entry["type"] for entry in expected] == ["audio_analyzer"]
    assert expected[0]["model"] == {"provider": "azure", "deployment": controls.PREPROCESSING_MODEL}
    for name in (EXP054, EXP055):
        listed = _yaml(EXPERIMENTS / f"{name}.yaml")["condition_a"]["preprocessors"]
        assert listed == expected
        assert controls.preprocessors_sha256(listed) == PREPROCESSORS_SHA256
        assert controls.RUNS[name].preprocessors_sha256 == PREPROCESSORS_SHA256

    def reversed_keys(value):
        if isinstance(value, dict):
            return {key: reversed_keys(value[key]) for key in reversed(list(value))}
        if isinstance(value, list):
            return [reversed_keys(item) for item in value]
        return value

    # Step 1 hands step 2 the list as JSON; the mappings' key order does not move the digest.
    flipped = reversed_keys(expected)
    assert list(flipped[0]) == list(reversed(list(expected[0]))) and list(flipped[0]) != list(expected[0])
    assert controls.preprocessors_sha256(json.loads(json.dumps(flipped))) == PREPROCESSORS_SHA256
    changed = json.loads(json.dumps(expected))
    changed[0]["model"]["deployment"] = "gpt-6-astra"
    assert controls.preprocessors_sha256(changed) != PREPROCESSORS_SHA256
    assert controls.preprocessors_sha256(float("nan")) is None
    # Every other run carries no list.
    assert {name for name, run in controls.RUNS.items() if run.preprocessors_sha256 is not None} == {EXP054, EXP055}


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_each_file_is_its_sources_with_its_tasks_identity_and_the_list(experiment_id):
    source = _yaml(EXPERIMENTS / f"{SOURCES[experiment_id]}.yaml")
    mine = _yaml(EXPERIMENTS / f"{experiment_id}.yaml")
    assert mine["experiment"]["id"] == experiment_id and mine["data"]["source"] == f"HyeonSang/{experiment_id}"
    assert mine["experiment"]["created_at"] == "2026-12-21"
    # Against the same model's no-audio solve of these tasks: Astra's (exp050, exp052) share exp054's setup;
    # the Sol 220 ran with the eight-model catalog, exp055 with exp051's single-slug one.
    changed = ["preprocessors"] if controls.RUNS[experiment_id].catalog is None else ["preprocessors", "codex_catalog"]
    assert changed == {EXP054: ["preprocessors"], EXP055: ["preprocessors", "codex_catalog"]}[experiment_id]
    assert mine["control"]["changed"] == changed
    # The source's fixed list, plus what the audio comparison also holds (the source compared across it).
    added = {EXP054: ["model"], EXP055: ["tasks"]}[experiment_id]
    assert [item for item in mine["control"]["fixed"] if item not in added] == source["control"]["fixed"]
    assert all(item in mine["control"]["fixed"] and item not in source["control"]["fixed"] for item in added)
    assert controls.RUNS[experiment_id].catalog == controls.RUNS[SOURCES[experiment_id]].catalog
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


def test_the_call_bound_is_gpt_audio_15s_worst_call():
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
    # Foundry's published request limit for gpt-audio-1.5 (amendment 10, section 4); no repo source holds it.
    assert controls.PREPROCESSING_REQUEST_INPUT_TOKENS_MAX == 128_000
    assert controls.PREPROCESSING_CALL_BOUND_USD == Decimal("16.34304") == 3 * (
        Decimal(128_000) * 40 + Decimal(4_096) * 80) / Decimal(1_000_000)


@pytest.mark.parametrize("state", ["reserved", "settled", "refused", "abandoned"])
def test_a_preprocessing_row_books_its_measured_bound_once_settled_and_the_full_bound_otherwise(state):
    rates = controls.load_booking_rates(controls.BASIS_TENANT_20261126)
    row = {"stage": "preprocessing", "state": state, "input_tokens": 5_000, "cached_input_tokens": 0,
           "output_tokens": 300, "reasoning_tokens": 0, "requested_model": controls.PREPROCESSING_MODEL}
    expected = ((Decimal("1.58304"), controls.PREPROCESSING_SETTLED_BASIS) if state == "settled" else
                (controls.PREPROCESSING_CALL_BOUND_USD, controls.PREPROCESSING_BASIS))
    assert controls.book_row(row, rates=rates, reserve=Decimal("30")) == expected
    # 3 requests x (5,000 x 40 + 4,096 x 80) / 1e6: a retry resends the same input; none writes past 4,096.
    assert Decimal("1.58304") == 3 * (5_000 * Decimal(40) + 4_096 * Decimal(80)) / Decimal(1_000_000)
    # A settled row without counts books the full bound.
    assert controls.book_row({**row, "state": "settled", "input_tokens": None}, rates=rates,
                             reserve=Decimal("30")) == (controls.PREPROCESSING_CALL_BOUND_USD,
                                                        controls.PREPROCESSING_BASIS)
    # A generation row with the same counts books at the basis, far under the bound.
    generation = {**row, "stage": "generation", "state": "settled"}
    amount, basis = controls.book_row(generation, rates=rates, reserve=Decimal("30"))
    assert basis == "settled" and amount < Decimal("1")


def _as_approved(monkeypatch, experiment_id: str) -> controls.SolRun:
    """The run as the owner approved it on 2026-12-21; exp055's withdrawn approval comes back for one test."""
    run = controls.RUNS[experiment_id]
    if run.approval is None:
        ceiling, grading_reserve, attempt = (Decimal(value) for value in CAPS[experiment_id][:3])
        run = dataclasses.replace(run, approval="owner 2026-12-21 (withdrawn 2026-12-22)", ceiling_usd=ceiling,
                                  grading_reserve_usd=grading_reserve, attempt_reserve_usd=attempt,
                                  narrative_allowance_usd=Decimal("2.00"))
        monkeypatch.setattr(controls, "RUNS", MappingProxyType({**controls.RUNS, experiment_id: run}))
    return run


def _session(tmp_path, monkeypatch, ledgers, experiment_id=EXP055):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run = _as_approved(monkeypatch, experiment_id)
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=run.model))
    _prepared(tmp_path, condition_a={"preprocessors": _pinned_list()})
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=experiment_id,
                                                           task_ids=TASKS))
    assert session is not None and session.run is run
    session.test_executor = executor
    return session, ledger


def _pp(ledger, call_id, task=TASKS[1]):
    return ledger.reserve(call_id=call_id, task_id=task, stage=STAGE_PREPROCESSING, retry_kind="none",
                          provider="azure", requested_model=controls.PREPROCESSING_MODEL)


def _pass(ledger, session, task, label):
    """One audio pass of ``task`` as the analyzer makes it; then its attempt reaches the runner.

    Returns how many calls went out.
    """
    sent = 0
    for index in range(controls.AUDIO_SAMPLE_CALLS[task]):
        try:
            _pp(ledger, f"pp-{label}-{index}", task)
            sent += 1
        except controls.PreprocessingRefused:
            pass
    session.end_preprocessing_pass(task)
    return sent


def test_the_session_counts_preprocessing_rows_in_spend_task_budget_and_the_record(
        tmp_path, monkeypatch, unit_runner, ledgers):
    from core.cost_receipts import CallUsage

    session, ledger = _session(tmp_path, monkeypatch, ledgers)
    assert session.spend_usd() == 0
    for index in range(3):
        call = _pp(ledger, f"pp-{index}")
        if index == 0:
            ledger.settle(call, usage=CallUsage(input_tokens=2_000, output_tokens=300))
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    settled = 3 * (2_000 * Decimal(40) + 4_096 * Decimal(80)) / Decimal(1_000_000)
    assert session.spend_usd() == 2 * bound + settled
    assert session.task_budget(TASKS[1]) == {"conservative_cost_usd": controls.fmt(2 * bound + settled),
                                             "usage_complete": False}
    assert session.task_budget(TASKS[0])["conservative_cost_usd"] == controls.fmt(Decimal(0))
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    assert record["header"]["preprocessors_sha256"] == PREPROCESSORS_SHA256
    assert record["header"]["usd"]["preprocessing_call_bound"] == controls.fmt(bound)
    assert [(row["call_id"], row["pass_call"], row["pass_calls"], row["refused"])
            for row in record["preprocessing"]] == [("pp-0", 1, 3, None), ("pp-1", 2, 3, None), ("pp-2", 3, 3, None)]
    # An unreadable ledger books every admitted call at the bound, never at zero.
    with monkeypatch.context() as patch:
        patch.setattr(session, "_rows", lambda *args, **kwargs: (_ for _ in ()).throw(OSError("gone")))
        assert session.task_budget(TASKS[1])["conservative_cost_usd"] == controls.fmt(
            session.run.attempt_reserve_usd + 3 * bound)
    # The closed leg books each entry from its row; the leg's spend is its attempts' plus its audio calls'.
    session.finish()
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    assert [(row["booked_usd"], row["basis"]) for row in record["preprocessing"]] == [
        (controls.fmt(settled), controls.PREPROCESSING_SETTLED_BASIS),
        (controls.fmt(bound), controls.PREPROCESSING_BASIS), (controls.fmt(bound), controls.PREPROCESSING_BASIS)]
    assert record["summary"]["preprocessing_usd"] == record["summary"]["this_leg_spend_usd"] == controls.fmt(
        2 * bound + settled)


# -- the gate in front of each audio pass ------------------------------------------------------


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_a_task_pass_goes_out_whole_only_while_spend_plus_its_bounds_is_within_the_line(
        tmp_path, monkeypatch, unit_runner, ledgers, experiment_id, capsys):
    session, ledger = _session(tmp_path, monkeypatch, ledgers, experiment_id)
    run = session.run
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    task = TASKS[1]  # ff85ee58: three calls a pass
    assert "reserve" in vars(ledger)  # the instance's own reserve, step 2's ledger object
    # Exactly room for the pass: all three go out, and spend lands on the line.
    session.seed_usd = run.admit_while_at_most_usd - 3 * bound
    assert _pass(ledger, session, task, "a") == 3
    assert session.spend_usd() == run.admit_while_at_most_usd
    out = capsys.readouterr().out
    assert "ff85ee58 audio pass admitted: 3 calls; solve spend at most " + controls.fmt(
        run.admit_while_at_most_usd) in out
    assert (f"each task's audio pass (1/3/2/1 calls) goes out whole only while booked spend + calls × "
            f"{controls.fmt(bound)} (gpt-audio-1.5's worst call) ≤ {run.admit_while_at_most_usd:.2f}; a later call "
            f"of an admitted pass is refused only on an unreadable ledger, a window mismatch, or past the "
            f"{run.solve_budget_usd} solve budget") in out
    # One cent short of room for the pass: nothing goes out, no row is written, even if spend falls mid-pass.
    session.seed_usd -= 3 * bound - Decimal("0.01")
    rows_before = len(ledger.calls_for(task))
    with pytest.raises(controls.PreprocessingRefused, match=f"^{controls.PREPROCESSING_REFUSED}$"):
        _pp(ledger, "b-0", task)
    session.seed_usd -= 100
    for index in (1, 2):
        with pytest.raises(controls.PreprocessingRefused):
            _pp(ledger, f"b-{index}", task)
    session.end_preprocessing_pass(task)
    assert len(ledger.calls_for(task)) == rows_before
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    assert [row["refused"] for row in record["preprocessing"]] == [None] * 3 + [controls.USD_CEILING_REACHED] * 3
    assert record["preprocessing"][3]["admit_while_spend_at_most_usd"] == controls.fmt(run.admit_while_at_most_usd)
    assert "ff85ee58 audio pass of 3 calls not sent (usd_ceiling_reached)" in capsys.readouterr().out
    # A later call of an admitted pass is refused on its own only past the solve budget.
    session.seed_usd = run.admit_while_at_most_usd - 3 * bound - session.spend_usd() + session.seed_usd
    _pp(ledger, "c-0", task)
    session.seed_usd += run.solve_budget_usd - session.spend_usd() - bound + Decimal("0.01")
    with pytest.raises(controls.PreprocessingRefused):
        _pp(ledger, "c-1", task)
    session.end_preprocessing_pass(task)
    assert _record(tmp_path / "sol_batch_controls_condition_a.json")["preprocessing"][-1]["refused"] == (
        controls.USD_CEILING_REACHED)
    assert "ff85ee58 audio call 2 of 3 not sent (usd_ceiling_reached)" in capsys.readouterr().out
    # Any other stage passes the hook unchanged, over the line or not (the attempt gate decides those).
    ledger.reserve(call_id="turn", task_id=task, stage=STAGE_GENERATION, retry_kind="none", provider="azure",
                   requested_model=run.model)
    assert any(row["call_id"] == "turn" for row in ledger.calls_for(task))


def _block(analyses: dict | None = None, *, one: str | None = None) -> str:
    """The text the analyzer returns: one analysis, or the per-file object keyed by file name."""
    inner = one if one is not None else json.dumps(analyses, indent=2, ensure_ascii=False)
    return f"[AUDIO ANALYSIS]\n{inner}\n[/AUDIO ANALYSIS]"


def test_audio_analyses_heard_counts_what_reached_the_prompt():
    heard = controls.audio_analyses_heard
    three = _block({"0.wav": {"tempo_bpm": 120}, "1.mp3": {"key": "C"}, "2.wav": "plain text"})
    two = _block({"0.wav": {"tempo_bpm": 120}, "2.wav": {"key": "C"}})
    single = _block(one='{"tempo_bpm": 120, "note": "x\n[AUDIO ANALYSIS] inside"}')
    digest = lambda text: hashlib.sha256(text.encode("utf-8")).hexdigest()  # noqa: E731
    assert heard("the task", 1) == heard("the task", 3) == (0, None)
    assert heard(None, 1) == (0, None)
    # The first close marker ends the block, so an instruction that quotes the marker changes nothing.
    assert heard(three + "\n\nthe task quotes\n[/AUDIO ANALYSIS]\nhere", 3) == (3, digest(three))
    assert heard(two + "\n\nthe task", 3) == (2, digest(two))
    assert heard(two + "\n\nthe task", 2) == (2, digest(two))
    assert heard(single + "\n\nthe task", 1) == (1, digest(single))
    # Text that is not the per-file object counts one analysis, short of a multi-call task's count.
    assert heard(single + "\n\nthe task", 3) == (1, digest(single))
    # Valid JSON from one call over several files: its keys name no audio file, so it is one analysis.
    one_call = _block({"tempo_bpm": 120, "key": "C", "instruments": ["piano"]})
    assert heard(one_call + "\n\nthe task", 3) == (1, digest(one_call))
    assert heard(_block({"0.wav": {}, "notes": "x"}) + "\n\nthe task", 3)[0] == 1
    # A one-call reply that quotes the close marker is cut there: still one analysis, but not step 2's digest.
    quoting = _block(one='{"note": "a"}\n[/AUDIO ANALYSIS]\n{"more": 1}')
    count, cut = heard(quoting + "\n\nthe task", 1)
    assert count == 1 and cut != digest(quoting)
    assert heard(_block(one="   ") + "\n\nthe task", 1)[0] == 0
    assert heard("[AUDIO ANALYSIS]\nno end marker", 1) == (0, None)
    assert heard("preamble\n" + three, 3) == (0, None)


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_the_runner_closes_a_task_pass_and_records_what_its_attempt_heard(
        tmp_path, monkeypatch, unit_runner, ledgers, experiment_id, capsys):
    """Through SolBatchCodexRunner.run: a pass that sent one of its three calls is closed when the attempt
    reaches the runner, the attempt's prompt is counted, and the next pass starts afresh."""
    session, ledger = _session(tmp_path, monkeypatch, ledgers, experiment_id)
    run = session.run
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    task = TASKS[1]
    turns: list[str] = []
    monkeypatch.setattr(CodexAgentRunner, "run",
                        lambda self, task_prompt, **kwargs: turns.append(task_prompt) or {
                            "success": True, "text": "", "files": []})
    runner = session.test_executor.runner
    assert isinstance(runner, controls.SolBatchCodexRunner)
    session.seed_usd = run.admit_while_at_most_usd - 3 * bound
    _pp(ledger, "first-0", task)  # the analyzer stopped after one call
    prompt = _block({"0.wav": {"tempo_bpm": 120}}) + "\n\nthe task"
    runner.run(prompt, model=run.model, task_id=task)
    assert turns == [prompt]
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    assert [{key: value for key, value in row.items() if key != "at_utc"} for row in record["audio_heard"]] == [
        {"task_id": task, "attempt": 1, "analyses_expected": 3, "analyses_heard": 1,
                                      "complete": False,
                                      "analysis_sha256": controls.audio_analyses_heard(prompt, 3)[1]}]
    assert "ff85ee58 attempt 1: audio heard on 1 of 3 analyses (partial or no audio)" in capsys.readouterr().out
    # Spend now leaves room for one more call but not a pass of three: the next call opens a new pass,
    # refused whole, where an unclosed pass would have let it out as call 2.
    session.seed_usd += run.admit_while_at_most_usd - 3 * bound - session.spend_usd() + Decimal("0.01")
    assert session.spend_usd() + bound <= run.admit_while_at_most_usd
    with pytest.raises(controls.PreprocessingRefused):
        _pp(ledger, "second-0", task)
    entry = _record(tmp_path / "sol_batch_controls_condition_a.json")["preprocessing"][-1]
    assert (entry["attempt"], entry["pass_call"], entry["refused"]) == (2, 1, controls.USD_CEILING_REACHED)
    runner.run("the task", model=run.model, task_id=task)  # attempt 2 reaches the runner with no audio
    # A complete hearing prints nothing and reads complete.
    session.seed_usd = Decimal(0) - session.spend_usd() + session.seed_usd
    for index in range(3):
        _pp(ledger, f"third-{index}", task)
    full = _block({"0.wav": {}, "1.mp3": {}, "2.wav": {}}) + "\n\nthe task"
    runner.run(full, model=run.model, task_id=task)
    heard = _record(tmp_path / "sol_batch_controls_condition_a.json")["audio_heard"]
    assert [(row["attempt"], row["analyses_heard"], row["complete"]) for row in heard] == [
        (1, 1, False), (2, 0, False), (3, 3, True)]
    assert "attempt 3: audio heard" not in capsys.readouterr().out
    # An attempt the gate refuses is listed too, before its refusal.
    session.seed_usd += run.admit_while_at_most_usd - session.spend_usd() + Decimal("0.01")
    result = runner.run("the task", model=run.model, task_id=task)
    assert result["success"] is False and len(turns) == 3
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    assert (record["audio_heard"][-1]["attempt"], record["audio_heard"][-1]["analyses_heard"]) == (4, 0)
    assert record["attempts"][-1]["admitted"] is False
    assert all(row["at_utc"] for row in record["audio_heard"])


def test_the_gate_refuses_audio_on_an_unreadable_ledger_or_a_window_mismatch(
        tmp_path, monkeypatch, unit_runner, ledgers):
    session, ledger = _session(tmp_path, monkeypatch, ledgers, EXP054)
    run = session.run
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    task = TASKS[1]

    def unreadable(*args, **kwargs):
        raise OSError("gone")

    def entries():
        return _record(tmp_path / "sol_batch_controls_condition_a.json")["preprocessing"]

    # A pass's first call, and a later call of an admitted pass, on an unreadable ledger.
    for label in ("first", "later"):
        if label == "later":
            _pp(ledger, "later-0", task)
        rows = len(ledger.calls_for(task))
        with monkeypatch.context() as patch:
            patch.setattr(session, "_rows", unreadable)
            with pytest.raises(controls.PreprocessingRefused):
                _pp(ledger, f"{label}-1", task)
        assert len(ledger.calls_for(task)) == rows
        assert entries()[-1]["refused"] == controls.GATE_UNVERIFIED and entries()[-1]["spend_before_usd"] is None
        session.end_preprocessing_pass(task)
    # The same on a window mismatch.
    for label in ("first", "later"):
        if label == "later":
            _pp(ledger, "mismatch-later-0", task)
        session.window_mismatch = True
        with pytest.raises(controls.PreprocessingRefused):
            _pp(ledger, f"mismatch-{label}", task)
        session.window_mismatch = False
        assert entries()[-1]["refused"] == controls.WINDOW_MISMATCH
        session.end_preprocessing_pass(task)
    # A later call of an admitted pass goes out past the line, up to the solve budget.
    session.seed_usd = run.admit_while_at_most_usd - 3 * bound - session.spend_usd() + session.seed_usd
    _pp(ledger, "budget-0", task)
    session.seed_usd += run.admit_while_at_most_usd - session.spend_usd() + Decimal("1")
    assert run.admit_while_at_most_usd < session.spend_usd() and session.spend_usd() + bound <= run.solve_budget_usd
    _pp(ledger, "budget-1", task)
    assert entries()[-1]["refused"] is None


def test_the_closed_leg_reconciles_attempts_and_audio_calls(tmp_path, monkeypatch, unit_runner, ledgers):
    from core.cost_receipts import CallUsage

    session, ledger = _session(tmp_path, monkeypatch, ledgers, EXP055)
    run = session.run
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    task = TASKS[0]  # 38889c3b: one call a pass

    def turn(self, task_prompt, **kwargs):
        call = ledger.reserve(call_id="turn-1", task_id=task, stage=STAGE_GENERATION, retry_kind="none",
                              provider="azure", requested_model=run.model)
        ledger.settle(call, usage=CallUsage(input_tokens=40_000, output_tokens=2_000))
        return {"success": True, "text": "", "files": []}

    monkeypatch.setattr(CodexAgentRunner, "run", turn)
    # A refused pass, then an admitted one that settles, then its attempt.
    session.seed_usd = run.admit_while_at_most_usd - bound + Decimal("0.01")
    with pytest.raises(controls.PreprocessingRefused):
        _pp(ledger, "refused-0", task)
    session.end_preprocessing_pass(task)
    session.seed_usd = Decimal(0)
    ledger.settle(_pp(ledger, "heard-0", task), usage=CallUsage(input_tokens=3_000, output_tokens=200))
    session.test_executor.runner.run(_block(one="{}") + "\n\nthe task", model=run.model, task_id=task)
    # The fallback counts the admitted call only.
    with monkeypatch.context() as patch:
        patch.setattr(session, "_rows", lambda *args, **kwargs: (_ for _ in ()).throw(OSError("gone")))
        assert session.task_budget(task)["conservative_cost_usd"] == controls.fmt(run.attempt_reserve_usd + bound)
    session.finish()
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    settled = 3 * (3_000 * Decimal(40) + 4_096 * Decimal(80)) / Decimal(1_000_000)
    assert [(row["call_id"], row["refused"], row["booked_usd"], row["basis"]) for row in record["preprocessing"]] == [
        ("refused-0", controls.USD_CEILING_REACHED, None, None),
        ("heard-0", None, controls.fmt(settled), controls.PREPROCESSING_SETTLED_BASIS)]
    attempts = [Decimal(row["booked_usd"]) for row in record["attempts"] if row.get("admitted")]
    assert len(attempts) == 1 and attempts[0] > 0
    summary = record["summary"]
    assert Decimal(summary["preprocessing_usd"]) == settled
    assert Decimal(summary["this_leg_spend_usd"]) == attempts[0] + settled


def test_a_failed_audio_booking_keeps_the_legs_figures(tmp_path, monkeypatch, unit_runner, ledgers):
    session, ledger = _session(tmp_path, monkeypatch, ledgers, EXP055)
    _pp(ledger, "pp-0", TASKS[0])
    monkeypatch.setattr(session, "_book_preprocessing", lambda: (_ for _ in ()).throw(KeyError("row")))
    session.finish()
    summary = _record(tmp_path / "sol_batch_controls_condition_a.json")["summary"]
    assert summary["this_leg_spend_usd"] == controls.fmt(controls.PREPROCESSING_CALL_BOUND_USD)
    assert (summary["preprocessing_usd"], summary["preprocessing_error"]) == (None, "KeyError")


def test_a_run_without_preprocessors_keeps_the_ledger_untouched(tmp_path, monkeypatch, unit_runner, ledgers):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run = controls.RUNS[EXP051]
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=run.model))
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP051,
                                                           task_ids=_task_ids(EXP051)))
    assert session is not None and "reserve" not in vars(ledger)
    session.finish()
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    assert "preprocessing" not in record and "preprocessing_usd" not in record["summary"]


class _Completions:
    def __init__(self, usage):
        self.usage = usage
        self.calls: list[dict] = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content='{"tempo_bpm": 120}', audio=None))],
            usage=self.usage, model=controls.PREPROCESSING_MODEL)


def _usage(input_tokens: int = 5_000):
    return SimpleNamespace(prompt_tokens=input_tokens, completion_tokens=300,
                           prompt_tokens_details=SimpleNamespace(cached_tokens=0, audio_tokens=input_tokens - 200),
                           completion_tokens_details=SimpleNamespace(reasoning_tokens=0, audio_tokens=0))


def _tiny_wav(path: Path) -> str:
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(8_000)
        handle.writeframes(struct.pack("<800h", *([0] * 800)))
    return str(path)


def test_the_gate_holds_the_real_analyzer_and_metering_path(tmp_path, monkeypatch, unit_runner, ledgers):
    """core/audio_analyzer through core/cost_metering's metered client, as step 2 wires them."""
    session, ledger = _session(tmp_path, monkeypatch, ledgers)
    completions = _Completions(_usage())
    client = SimpleNamespace(chat=SimpleNamespace(completions=completions))
    recorder = CostRecorder(ledger)
    metered = recorder.meter(client, provider="azure", model=controls.PREPROCESSING_MODEL, stage=STAGE_PREPROCESSING)
    audio = _tiny_wav(tmp_path / "a.wav")

    def analyze():
        with recorder.attributed(task_id=TASKS[0], stage=STAGE_GENERATION):
            return audio_analyzer.analyze_audio_files(client=metered, model_deployment=controls.PREPROCESSING_MODEL,
                                                      system_prompt="x", audio_paths=[audio],
                                                      redact_provider_errors=True)

    assert analyze().startswith("[AUDIO ANALYSIS]")
    rows = ledger.calls_for(TASKS[0])
    assert [(row["stage"], row["state"], row["input_tokens"]) for row in rows] == [
        (STAGE_PREPROCESSING, "settled", 5_000)]
    assert session.spend_usd() == Decimal("1.58304") and len(completions.calls) == 1
    # Closed: the analyzer gets an error, returns no analysis, and no request or row goes out.
    session.seed_usd = session.run.admit_while_at_most_usd
    assert analyze() == ""
    assert len(completions.calls) == 1 and len(ledger.calls_for(TASKS[0])) == 1
    assert [row["refused"] for row in _record(tmp_path / "sol_batch_controls_condition_a.json")["preprocessing"]] == [
        None, controls.USD_CEILING_REACHED]
    # The hook sees what step 2's metered client sends: keyword arguments, stage and call id included.
    source = inspect.getsource(cost_metering.MeteredClient)
    assert "recorder.ledger.reserve(\n            call_id=call_id,\n            task_id=attribution.task_id,\n" \
           "            stage=attribution.stage," in source


@pytest.mark.parametrize("branch", ["typed", "untyped"])
@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_step_2s_preprocessing_sends_a_task_pass_whole_or_not_at_all(
        tmp_path, monkeypatch, unit_runner, ledgers, experiment_id, branch):
    """step2._run_preprocessors on ff85ee58's three files at their committed sizes: one request per file.

    ``typed`` is production's branch (batch-run.yml routes Azure through a factory): the typed Azure client,
    its route check and redacted errors; ``untyped`` is the provider-client branch.
    """
    import step2_run_inference as step2

    session, ledger = _session(tmp_path, monkeypatch, ledgers, experiment_id)
    run = session.run
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    task = TASKS[1]
    folder = tmp_path / "reference_files"
    folder.mkdir()
    paths = []
    for index, size in enumerate(_audio_sizes()["ff85ee58"]):
        path = folder / f"{index}{'.mp3' if size < 2_000_000 else '.wav'}"
        with open(path, "wb") as handle:
            handle.truncate(size)
        paths.append(str(path))
    completions = _Completions(_usage())
    fake = SimpleNamespace(chat=SimpleNamespace(completions=completions), close=lambda: None)
    built: list[str] = []
    factory = None
    if branch == "typed":
        factory = object()
        monkeypatch.setattr(step2, "_canonical_planned_deployment", lambda workload, deployment, plan: deployment)
        monkeypatch.setattr(step2, "create_typed_azure_client",
                            lambda workload, deployment, factory: built.append(deployment) or fake)
        monkeypatch.setattr(step2, "_verify_managed_azure_ai_client",
                            lambda client, workload, deployment, plan: {"runtime_fingerprint": "probe"})
    monkeypatch.setattr(step2, "create_provider_client",
                        lambda *args, **kwargs: built.append("untyped") or fake)
    monkeypatch.setattr(step2, "close_provider_client", lambda *args, **kwargs: None)
    recorder = CostRecorder(ledger)
    condition = {"preprocessors": _pinned_list()}

    def attempt():
        observations: list[dict] = []
        with recorder.attributed(task_id=task, stage=STAGE_GENERATION):
            text = step2._run_preprocessors(condition, paths, "the task", observations,
                                            azure_ai_factory=factory, azure_ai_route_plan=[], cost_recorder=recorder)
        session.end_preprocessing_pass(task)
        return text, observations

    # Room for the pass: one request per file, every row filed under preprocessing.
    session.seed_usd = run.admit_while_at_most_usd - 3 * bound
    text, observations = attempt()
    assert built == ([controls.PREPROCESSING_MODEL] if branch == "typed" else ["untyped"])
    assert len(completions.calls) == 3 and text.startswith("[AUDIO ANALYSIS]\n")
    # The analyzer merges the per-file analyses, keyed by file name: all three were heard.
    heard = json.loads(text.removeprefix("[AUDIO ANALYSIS]\n").removesuffix("\n[/AUDIO ANALYSIS]"))
    assert sorted(heard) == sorted(Path(path).name for path in paths)
    assert controls.audio_analyses_heard(text + "\n\nthe task", 3) == (
        3, hashlib.sha256(text.encode("utf-8")).hexdigest())
    assert [(obs["type"], obs["status"], obs["matched_file_count"]) for obs in observations] == [
        ("audio_analyzer", "success", 3)]
    assert observations[0]["analysis_sha256"] == hashlib.sha256(text.encode("utf-8")).hexdigest()
    assert [(row["stage"], row["retry_kind"], row["state"]) for row in ledger.calls_for(task)] == [
        (STAGE_PREPROCESSING, "none", "settled")] * 3
    # An admitted call that fails at the provider: step 2 still says success, the prompt holds two analyses.
    session.seed_usd += run.admit_while_at_most_usd - 3 * bound - session.spend_usd()
    original = completions.create
    sent = len(completions.calls)

    def second_fails(**kwargs):
        if len(completions.calls) == sent + 1:
            completions.calls.append(kwargs)
            raise TimeoutError("provider timed out")
        return original(**kwargs)

    completions.create = second_fails
    text, observations = attempt()
    completions.create = original
    assert [(obs["status"], obs["matched_file_count"]) for obs in observations] == [("success", 3)]
    assert controls.audio_analyses_heard(text + "\n\nthe task", 3)[0] == 2
    # One cent short: no request, no row, and the observation says no analysis arrived.
    rows = len(ledger.calls_for(task))
    sent = len(completions.calls)
    session.seed_usd += run.admit_while_at_most_usd - 3 * bound - session.spend_usd() + Decimal("0.01")
    text, observations = attempt()
    assert len(completions.calls) == sent and text == "" and len(ledger.calls_for(task)) == rows
    assert [(obs["status"], obs["matched_file_count"]) for obs in observations] == [("empty_result", 3)]
    assert controls.audio_analyses_heard("the task", 3)[0] == 0


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_no_sequence_of_audio_passes_and_parent_turns_books_past_the_solve_budget(
        tmp_path, monkeypatch, unit_runner, ledgers, experiment_id):
    """Worst case throughout, for parent turns without sub-agent threads: every audio row stays reserved
    (full bound), every admitted attempt books the whole reserve (usage never reported), and every task is
    retried three times and runs a pass for each."""
    session, ledger = _session(tmp_path, monkeypatch, ledgers, experiment_id)
    run = session.run
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    whole = refused = admitted = 0
    for round_ in range(6):
        for task in TASKS:
            for attempt in range(1 + controls.MAX_RETRIES):
                calls = controls.AUDIO_SAMPLE_CALLS[task]
                before = session.spend_usd()
                sent = _pass(ledger, session, task, f"{round_}-{task[:8]}-{attempt}")
                # Whole or nothing, and an admitted pass never takes spend past the line.
                assert sent in (0, calls)
                if sent:
                    whole += 1
                    assert before + calls * bound <= run.admit_while_at_most_usd
                    assert session.spend_usd() <= run.admit_while_at_most_usd
                else:
                    refused += 1
                    assert before + calls * bound > run.admit_while_at_most_usd
                code, _decision = session.admit(task)
                if code is None:
                    admitted += 1
                    ledger.reserve(call_id=f"turn-{round_}-{task[:8]}-{attempt}", task_id=task,
                                   stage=STAGE_GENERATION, retry_kind="none", provider="azure",
                                   requested_model=run.model)
                assert session.spend_usd() <= run.solve_budget_usd
    assert whole and refused and admitted
    assert session.spend_usd() + run.grading_reserve_usd <= run.ceiling_usd


# -- install(): the pinned list for these two runs only ----------------------------------------


def _pinned_list() -> list:
    return _yaml(EXPERIMENTS / f"{EXP054}.yaml")["condition_a"]["preprocessors"]


@pytest.mark.parametrize("experiment_id", [EXP054, EXP055])
def test_install_lets_the_pinned_list_through_and_still_refuses_drift(tmp_path, monkeypatch, experiment_id):
    _as_approved(monkeypatch, experiment_id)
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
                                           "exp036_sol_fixed5", "exp057_astra_notes3", "exp058_sol_notes3"])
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
@pytest.mark.parametrize("preprocessors", [None, []])
def test_install_refuses_these_runs_without_the_list(tmp_path, experiment_id, preprocessors):
    # A run registered with audio would otherwise solve without it under a record naming the list.
    prepared = _prepared(tmp_path) if preprocessors is None else _prepared(
        tmp_path, condition_a={"preprocessors": preprocessors})
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_preprocessors_missing$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


# -- the registry: money and approvals ---------------------------------------------------------


def test_the_registry_checks_the_preprocessing_fields():
    run = controls.RUNS[EXP054]
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    calls = dict(run.preprocessing_calls)
    cases = {
        "bad digest": (dataclasses.replace(run, preprocessors_sha256="x" * 64),
                       "preprocessors_sha256 must be 64 hex characters"),
        "no calls": (dataclasses.replace(run, preprocessing_calls=MappingProxyType({})),
                     "preprocessors need preprocessing_calls of at least 1 per task"),
        "zero calls": (dataclasses.replace(run, preprocessing_calls=MappingProxyType({**calls, TASKS[0]: 0})),
                       "preprocessors need preprocessing_calls of at least 1 per task"),
        "other order": (dataclasses.replace(run, preprocessing_calls=MappingProxyType(dict(reversed(calls.items())))),
                        "preprocessing_calls must name the run's tasks in its order"),
        "no room": (dataclasses.replace(run, attempt_reserve_usd=run.solve_budget_usd - 3 * bound + Decimal("0.01")),
                    "the admission line leaves no room for one task's preprocessing pass"),
        "calls without list": (dataclasses.replace(run, preprocessors_sha256=None),
                               "preprocessing_calls needs preprocessors_sha256"),
    }
    for label, (changed, problem) in cases.items():
        assert f"{EXP054}: {problem}" in controls.registry_problems({EXP054: changed}), label
    assert controls.registry_problems({EXP054: run}) == []
    # A run without a pinned list may keep any admission line.
    plain = controls.RUNS[EXP050]
    plain = dataclasses.replace(plain, attempt_reserve_usd=plain.solve_budget_usd - bound + Decimal("0.01"))
    assert not any("preprocessing" in problem for problem in controls.registry_problems({EXP050: plain}))


def test_the_approved_caps_hold_what_committed_records_give(tmp_path, monkeypatch):
    bound = controls.PREPROCESSING_CALL_BOUND_USD
    calls = sum(_analyzer_calls(tmp_path, monkeypatch).values())
    preprocessing = calls * bound
    assert preprocessing == Decimal("114.40128")
    # Grading: what the Sol 220's Sol-judge grades of the four tasks booked (settled rows, plus two failed
    # requests on 38889c3b booked as spent), x 1.3 + 2.00.
    settled, booked = _sol220_grading()
    assert (settled, booked) == (Decimal("11.854784"), Decimal("12.610784"))
    grading_figure = booked * Decimal("1.3") + Decimal("2.00")
    assert _cents(grading_figure) == Decimal("18.40") and _up5(grading_figure) == Decimal("20")
    astra_rate, sol_rate = _solve_rates()
    formula = {}
    for name, rate in ((EXP054, astra_rate), (EXP055, sol_rate)):
        run = _as_approved(monkeypatch, name)
        basis = controls.PROFILES[run.model].solve_bases[run.booking_basis]
        solve_figure = rate * 4 * Decimal("1.3") + preprocessing
        formula[name] = _up5(solve_figure + basis.attempt_reserve_usd + _up5(grading_figure))
        ceiling_text, grading_text, attempt_text, budget_text, admit_text = CAPS[name]
        assert basis.attempt_reserve_usd == Decimal(attempt_text), name
        assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd, run.narrative_allowance_usd) == (
            Decimal(ceiling_text), Decimal(grading_text), Decimal(attempt_text), Decimal("2.00"))
        assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal(budget_text), Decimal(admit_text))
        assert run.admit_while_at_most_usd == run.solve_budget_usd - run.attempt_reserve_usd
        # One clean pass fits under the admit line, with room for at least five more audio calls.
        assert solve_figure + 5 * bound <= run.admit_while_at_most_usd, name
        assert run.prior_lineage_spend_usd == 0 and dict(run.lost_booking_usd) == {}
    # The approved caps (USD 305 and 260) stand above the formula's (220 and 180): the room left funds
    # infra retries' audio passes, which the admission line bounds pass by pass.
    assert formula == {EXP054: Decimal("220"), EXP055: Decimal("180")}
    assert all(Decimal(CAPS[name][0]) >= formula[name] for name in formula)
    assert (controls.RUNS[EXP054].booking_basis, controls.RUNS[EXP054].model, controls.RUNS[EXP054].catalog) == (
        controls.BASIS_ASTRA_LIST_20261216, controls.ASTRA_MODEL, None)
    assert (controls.RUNS[EXP055].booking_basis, controls.RUNS[EXP055].model, controls.RUNS[EXP055].catalog) == (
        controls.BASIS_TENANT_20261126, controls.SOL_MODEL, controls.CATALOG_SOL_SINGLE_SLUG)


def test_exp054_is_approved_and_exp055s_approval_is_withdrawn_on_both_sides():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    # Counted from the front, so a run registered later does not move them.
    assert grading.APPROVALS[20:22] == (grading.EXP054_ASTRA_AUDIO4, grading.EXP055_SOL_AUDIO4)
    run, twin = controls.RUNS[EXP054], grading.EXP054_ASTRA_AUDIO4
    assert run.approval is not None and run.approval.startswith("owner 2026-12-21 (") and OWNER_QUOTE in run.approval
    assert twin.approved is not None and twin.approved.startswith("2026-12-21 owner (") and OWNER_QUOTE in twin.approved
    # Withdrawn before it ran: no approval, no money, and no committed journal that would lose its owner.
    run, twin = controls.RUNS[EXP055], grading.EXP055_SOL_AUDIO4
    assert (run.approval, run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd,
            run.narrative_allowance_usd, twin.approved, twin.ceiling_usd) == (None,) * 7
    assert not (REPO_ROOT / grading.JOURNAL_DIR / EXP055).exists()
    text = (EXPERIMENTS / f"{EXP055}.yaml").read_text(encoding="utf-8")
    assert "withdrawn, do not dispatch" in text and "carry the approval" not in text
    for name, twin in ((EXP054, grading.EXP054_ASTRA_AUDIO4), (EXP055, grading.EXP055_SOL_AUDIO4)):
        run = controls.RUNS[name]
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
                   "12.610784", "USD 305", "USD 260", "USD 565", "admit_preprocessing", "AUDIO_SAMPLE_CALLS",
                   "exp047_astra_fixed5", "sol_single_slug", "codex_catalog", "sol_batch_preprocessors_missing",
                   "preprocessing_usd", "partial audio", EXP054, EXP055, *(task[:8] for task in TASKS)):
        assert needle in text, needle
    for name, (ceiling, grading_reserve, attempt, budget, admit) in CAPS.items():
        assert f"| {name} | {ceiling} | {budget} | {grading_reserve} | {attempt} | {admit} |" in text, name
