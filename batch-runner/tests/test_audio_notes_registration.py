"""The audio rerun: exp057_astra_notes3 and exp058_sol_notes3, approved on 2026-12-22 at USD 150 and USD 80.

Both models solve three of the four audio tasks once more with a saved listening note in front of each task prompt:
what gpt-audio-1.5 wrote about the task's own clips in the listening test of 2026-12-22
(docs/astra-preregistration-amendment-12.md). This file holds:

* the note files, rebuilt from the committed report by the amendment's rule, and their sha256, one table for both runs;
* the experiment files, which are exp050's and exp051's with their own identity, tasks and nothing else, and the
  grading configs;
* the owner's approval on both sides with the same ceiling, and both runs refused on the solve and the grade side
  when it is removed;
* a run whose entry lost its notes, and a note that is missing, changed, linked or another task's, refuse the run
  before anything starts, a task without a note is refused before any request, every attempt gets its note in front of
  its prompt and the controls record names it, and the pinned Codex sends it;
* what rate refusals at the start of a turn do at the caps, on the pinned Codex: one leaves room, two close the gate;
* the caps, the earlier scores, their second reading and the spread that amendment 12 states, from committed records.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import hashlib
import json
import shutil
import statistics
from contextlib import contextmanager
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest

import sol_batch_controls as controls
import sol_batch_grading as grading
from core.codex_runner import CodexAgentRunner
from core.codex_runtime_config import LoopbackCodexProvider, requested_model_config_overrides

from .test_astra_panel_registration import (
    BATCH_RUNNER, EXPERIMENTS, GRADES, GRADING_CONFIGS, REPO_ROOT, _composite, _install, _never, _preflight_argv,
    _task_ids, _withdrawn, _yaml,
)
from .test_audio_sample_registration import (  # noqa: F401 - offline is a fixture
    ASTRA_MEASURED, BASE_ORDER_REFERENCE, EXP050, EXP051, EXP054, EXP055, JOURNALS, TASKS as FOUR, _audio_files,
    _catalog, _sol220_grading, _solve_rates, _up5, offline,
)
from .test_codex_runtime_end_to_end import _RUNTIME_PROBLEM, ScriptedResponses, refuses, says
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _made, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

EXP057, EXP058 = "exp057_astra_notes3", "exp058_sol_notes3"
#: Each run, the run whose setup it copies, and the audio sample's run it follows.
SOURCES = {EXP057: (EXP050, EXP054), EXP058: (EXP051, EXP055)}
TASKS = [task for task in FOUR if not task.startswith("ff85ee58")]
ORDERED_SHA256 = "20a4b0dd56ab36d2d8430bddf0c123680f4e8cf6470197968305831e9902fc82"
#: (approved cap, solve budget, grading reserve, attempt reserve, admit line), as amendment 12 gives them.
CAPS = {EXP057: ("150", "140", "10", "60", "80"), EXP058: ("80", "70", "10", "30", "40")}
#: The caps the formula alone gives, which amendment 12 first gave: without the one more attempt reserve.
FORMULA_CAPS = {EXP057: "90", EXP058: "50"}
#: The owner's words on 2026-12-22, for the rerun and for its two caps.
RERUN_WORDS, CAP_WORD, APPROVED_AT = "다시 더 올려.", "보내", "about 15:50 UTC"
SENTENCE = ("Notes from another model that listened to this task's audio files: times are approximate, and exact "
            "positions must be measured in the files.")
DOC12 = REPO_ROOT / "docs/astra-preregistration-amendment-12.md"
REPORT = json.loads((BATCH_RUNNER / "docs/run_records/audio_listening_test_20261222/report.json").read_text("utf-8"))
#: The root grade of each earlier solve without audio, by grader source, so a later regrade does not move the test.
GRADE_SOURCES = {"exp037_sol_first25": "87edec6c804a433a", "exp039_sol_next98": "f5fce752e314d028",
                 "exp049_sol_ctl20": "4ffa218163766c55", EXP050: "c16b60c598dce88a", EXP051: "137f59dc5579e72a"}
#: The earlier scores amendment 12, section 4 names: (task, model, run, score, second reading).
EARLIER = [("38889c3b", "gpt-5.6-sol", "exp037_sol_first25", "76.61", "87.45"),
           ("4b894ae3", "gpt-5.6-sol", "exp039_sol_next98", "80.82", "76.56"),
           ("4b894ae3", "gpt-5.6-sol", EXP051, "71.73", "76.56"),
           ("75401f7c", "gpt-5.6-sol", "exp039_sol_next98", "64.10", "80.19"),
           ("4b894ae3", "gpt-6-astra", EXP050, "74.04", "76.50")]


def _doc() -> str:
    """Amendment 12 on one line, so a figure is found across a line break."""
    return " ".join(DOC12.read_text(encoding="utf-8").split())


def _note(task: str) -> str:
    return (controls.LISTENING_NOTES_PATH / f"{task}.txt").read_text(encoding="utf-8")


def _changed(monkeypatch, experiment_id: str, **changes) -> controls.SolRun:
    """The approved run with some fields changed, in a test-local registry."""
    run = dataclasses.replace(controls.RUNS[experiment_id], **changes)
    monkeypatch.setattr(controls, "RUNS", MappingProxyType({**controls.RUNS, experiment_id: run}))
    return run


def _installed(tmp_path: Path, ledgers, experiment_id: str):
    """step 2's executor and install() on ``experiment_id``: ``(executor, ledger, session)``."""
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=controls.RUNS[experiment_id].model))
    session = controls.install(executor, **_install_kwargs(
        settings, ledger, tmp_path, experiment_id=experiment_id, task_ids=_task_ids(experiment_id)))
    return executor, ledger, session


# -- the notes and the files -------------------------------------------------------------------


def _rebuilt(task: str) -> str:
    """A task's note by amendment 12, section 3: its own clips' answers as they came, under their file names."""
    (row,) = [row for row in REPORT["results"] if row["task"] == task[:8] and row.get("outcome") == "passed"]
    own = [clip for clip in row["clips"] if clip["own"]]
    assert all(clip["right"] for clip in own)
    reply = json.loads(row["reply"])
    notes = {clip["file"]: reply[f"clip_{clip['clip']}"] for clip in own}
    return f"[AUDIO ANALYSIS]\n{SENTENCE}\n{json.dumps(notes, indent=2, ensure_ascii=False)}\n[/AUDIO ANALYSIS]\n"


def test_each_note_is_the_models_answer_on_the_tasks_own_files_and_both_runs_read_the_same():
    assert list(controls.LISTENING_NOTES) == TASKS
    assert {name for name, run in controls.RUNS.items() if run.listening_notes} == {EXP057, EXP058}
    assert all(controls.RUNS[name].listening_notes is controls.LISTENING_NOTES for name in SOURCES)
    assert sorted(path.name for path in controls.LISTENING_NOTES_PATH.iterdir()) == sorted(f"{t}.txt" for t in TASKS)
    text, catalog = DOC12.read_text(encoding="utf-8"), _catalog()
    for task in TASKS:
        note = _note(task)
        assert note == _rebuilt(task), task
        digest = hashlib.sha256(note.encode("utf-8")).hexdigest()
        assert digest == controls.LISTENING_NOTES[task]
        assert f"| {len(note):,} | `{digest}` |" in text, task
        notes = json.loads(note.removeprefix(f"[AUDIO ANALYSIS]\n{SENTENCE}\n").removesuffix("\n[/AUDIO ANALYSIS]\n"))
        # Every audio file the solver finds in its working directory has a note, under the name it has there.
        assert set(notes) == {Path(path).name for path in _audio_files(catalog[task])}, task
    assert SENTENCE in _doc()


@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_each_file_is_its_sources_with_its_own_identity_and_tasks(experiment_id):
    source, sample = (_yaml(EXPERIMENTS / f"{name}.yaml") for name in SOURCES[experiment_id])
    mine = _yaml(EXPERIMENTS / f"{experiment_id}.yaml")
    run = controls.RUNS[experiment_id]
    assert mine["experiment"]["id"] == experiment_id and mine["data"]["source"] == f"HyeonSang/{experiment_id}"
    order = _yaml(BASE_ORDER_REFERENCE)["rerun_identity"]["task_ids"]
    assert mine["data"]["filter"]["task_ids"] == TASKS == [task for task in order if task in TASKS]
    assert controls.ordered_task_ids_sha256(TASKS) == ORDERED_SHA256 == run.ordered_task_ids_sha256
    assert run.task_count == 3 and sum(_catalog()[task]["rubric_item_count"] for task in TASKS) == 92
    # The source's whole condition: no preprocessor, so nothing here asks gpt-audio-1.5 again.
    for key in ("condition_a", "execution", "output"):
        assert mine[key] == source[key], key
    # The control block is the audio sample's, with the notes where its preprocessor was.
    assert mine["control"]["fixed"] == sample["control"]["fixed"]
    assert mine["control"]["changed"] == [
        "listening_notes" if item == "preprocessors" else item for item in sample["control"]["changed"]]
    for field in ("model", "booking_basis", "catalog", "wall_timeout_minutes"):
        assert getattr(run, field) == getattr(controls.RUNS[SOURCES[experiment_id][0]], field), field
    header = (EXPERIMENTS / f"{experiment_id}.yaml").read_text(encoding="utf-8").split("\nexperiment:")[0]
    prose = " ".join(header.replace("\n#", "\n").split())
    ceiling, budget, grading_reserve, _attempt, admit = CAPS[experiment_id]
    for phrase in ("amendment-12", RERUN_WORDS, f'the owner answered "{CAP_WORD}" (send it, {APPROVED_AT})',
                   "sol_batch_controls.RUNS and sol_batch_grading.APPROVALS carry the approval.",
                   f"USD {ceiling} = {budget} solve + {grading_reserve} grading",
                   f"attempts start while booked solve spend <= {admit}."):
        assert phrase in prose, phrase
    assert "NOT approved" not in header and "asked for the cap" not in header
    # The grading config: exp054's judge block and everything after it, byte for byte.
    text, exp054 = ((GRADING_CONFIGS / f"{name}.yaml").read_text(encoding="utf-8")
                    for name in (run.grading_config_name, "exp054_v2_sol_max"))
    assert text[text.index("\njudge:"):] == exp054[exp054.index("\njudge:"):]
    assert text.startswith(f'schema_version: "2.0"\nconfig_name: "{run.grading_config_name}"\n')


# -- approved on both sides, and refused without the approval ----------------------------------------


def test_the_two_runs_are_approved_on_both_sides_with_the_same_ceiling():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    # Counted from the front, so a run registered later does not move them.
    assert grading.APPROVALS[22:24] == (grading.EXP057_ASTRA_NOTES3, grading.EXP058_SOL_NOTES3)
    for name, twin in zip(SOURCES, grading.APPROVALS[22:24]):
        run = controls.RUNS[name]
        ceiling, budget, grading_reserve, attempt, admit = CAPS[name]
        assert (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd, run.narrative_allowance_usd) == (
            Decimal(ceiling), Decimal(grading_reserve), Decimal(attempt), Decimal("2.00"))
        assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (Decimal(budget), Decimal(admit))
        assert run.prior_lineage_spend_usd == 0 and dict(run.lost_booking_usd) == {}
        # The owner's words, the date and the split, on both sides.
        assert run.approval == (f'owner 2026-12-22 ("{RERUN_WORDS}"; cap "{CAP_WORD}", {APPROVED_AT}: the audio rerun on'
                                f" {run.model}, USD {ceiling} = {budget} solve + {grading_reserve} grading)")
        assert twin.approved == (f'2026-12-22 owner ("{RERUN_WORDS}"; cap "{CAP_WORD}", {APPROVED_AT}): the audio rerun,'
                                 f" solve three audio tasks on {run.model} with saved listening notes in front of each"
                                 f" prompt and grade them; USD {ceiling} for the solve and its grade together")
        assert dataclasses.asdict(twin) == dict(
            experiment_id=name, config_name=run.grading_config_name, ceiling_usd=run.ceiling_usd,
            solve_seed=grading.SOLVE_SEED_SOL_BATCH, exclusive_experiment=True, inference_revision=None,
            task_ids_sha256=None, approved=twin.approved, booking_basis=grading.BASIS_TENANT_20261126,
            solve_booking_basis=grading.BASIS_ASTRA_LIST_20261216 if name == EXP057 else None, run_ordinal=None,
            judge_model=grading.SOL_JUDGE)
        grading.check_run_ordinal(twin, 1)
        assert [approval for approval in grading.APPROVALS if approval.experiment_id == name] == [twin]


@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_the_solve_and_the_grade_are_refused_before_anything_without_the_approval(
        tmp_path, monkeypatch, capsys, experiment_id):
    config_name = controls.RUNS[experiment_id].grading_config_name
    _withdrawn(monkeypatch, experiment_id)
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        dataclasses.replace(approval, approved=None, ceiling_usd=None)
        if approval.experiment_id == experiment_id else approval for approval in grading.APPROVALS))
    assert grading.approval_problems() == []
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch", "preflight"):
        monkeypatch.setattr(grading, name, _never(name))
    assert grading.main(_preflight_argv(experiment_id, config_name)) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED
    assert "registered but not approved for spending" in refusal["detail"]


@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_with_the_approval_the_solve_and_the_grade_get_past_that_check(tmp_path, monkeypatch, experiment_id):
    # These bare settings are not the provider settings, so install() still stops before it makes anything.
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(executor, tmp_path, experiment_id)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))

    class Reached(Exception):
        pass

    def preflight(*args, **kwargs):
        raise Reached
    monkeypatch.setattr(grading, "preflight", preflight)
    with pytest.raises(Reached):
        grading.main(_preflight_argv(experiment_id, controls.RUNS[experiment_id].grading_config_name))


@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_each_run_installs_with_its_catalog_and_its_money(tmp_path, monkeypatch, unit_runner, ledgers, experiment_id):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run = controls.RUNS[experiment_id]
    executor, _ledger, session = _installed(tmp_path, ledgers, experiment_id)
    assert session.run is run and type(executor.runner) is controls.SolBatchCodexRunner
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    registered = header["registered_run"]
    assert (registered["approval"], registered["grading_config_name"], registered["ordered_task_ids_sha256"],
            registered["task_count"]) == (run.approval, run.grading_config_name, ORDERED_SHA256, 3)
    ceiling, budget, grading_reserve, attempt, admit = CAPS[experiment_id]
    assert {key: header["usd"][key] for key in ("ceiling", "grading_reserve", "attempt_reserve", "solve_budget",
                                                "admit_while_spend_at_most", "booking_basis")} == {
        "ceiling": f"{ceiling}.00000000", "grading_reserve": f"{grading_reserve}.00000000",
        "attempt_reserve": f"{attempt}.00000000", "solve_budget": f"{budget}.00000000",
        "admit_while_spend_at_most": f"{admit}.00000000", "booking_basis": run.booking_basis}
    assert header["requested"] == {"model": run.model, "reasoning_effort": "max", "model_context_window": 1_000_000}
    assert header["catalog"]["slugs"] == [run.model]


# -- no attempt without its note -------------------------------------------------------------------


@pytest.mark.parametrize("shape", ["copy", "missing", "changed_byte", "symlink", "another_tasks"])
@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_a_note_that_is_not_the_pinned_file_refuses_the_run(
        tmp_path, monkeypatch, unit_runner, ledgers, capsys, experiment_id, shape):
    run = controls.RUNS[experiment_id]
    folder, workspace = tmp_path / "notes", tmp_path / "workspace"
    shutil.copytree(controls.LISTENING_NOTES_PATH, folder)
    workspace.mkdir()
    monkeypatch.setattr(controls, "LISTENING_NOTES_PATH", folder)
    note, other = (folder / f"{task}.txt" for task in TASKS[:2])
    if shape == "copy":  # The control: the same bytes elsewhere are the pinned file.
        assert _installed(workspace, ledgers, experiment_id)[2].run is run
        return
    if shape == "changed_byte":
        note.write_text(note.read_text(encoding="utf-8").replace("100", "140"), encoding="utf-8")
    elif shape == "another_tasks":
        note.write_bytes(other.read_bytes())
    else:
        note.unlink()
        if shape == "symlink":
            note.symlink_to(controls.ROOT / controls.LISTENING_NOTES_RELATIVE / note.name)
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=run.model))
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_listening_notes_unverified$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace, experiment_id=experiment_id,
                                                     task_ids=TASKS))
    assert executor.runner is runner and _made(workspace) == [] and ledger.task_ids() == []
    assert capsys.readouterr().out == ""


@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_a_run_whose_entry_lost_its_notes_is_refused_and_not_solved_with_bare_prompts(
        tmp_path, monkeypatch, unit_runner, ledgers, experiment_id):
    assert controls.LISTENING_NOTES_RUNS == set(SOURCES)
    run, ledger, workspace = _changed(monkeypatch, experiment_id, listening_notes={}), ledgers(), tmp_path / "work"
    workspace.mkdir()
    executor, settings = _executor(ledger, _settings(model=run.model))
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_registry_invalid$"):
        controls.install(executor, **_install_kwargs(settings, ledger, workspace, experiment_id=experiment_id,
                                                     task_ids=TASKS))
    assert executor.runner is runner and _made(workspace) == [] and ledger.task_ids() == []
    assert "(`sol_batch_registry_invalid`)" in _doc()


def test_the_registry_refuses_notes_that_are_not_one_sha256_per_task_in_order():
    run, pins = controls.RUNS[EXP057], dict(controls.LISTENING_NOTES)
    for notes in ({}, dict(list(pins.items())[:2]), dict(reversed(pins.items())), {**pins, TASKS[0]: "x" * 64},
                  {**pins, FOUR[1]: "a" * 64}):
        changed = dataclasses.replace(run, listening_notes=notes)
        assert controls.registry_problems({EXP057: changed}) == [
            f"{EXP057}: listening_notes must give one sha256 per task, in the run's order"]


@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_every_attempt_gets_its_note_in_front_and_the_record_names_it(
        tmp_path, monkeypatch, unit_runner, ledgers, capsys, experiment_id):
    run = controls.RUNS[experiment_id]
    prompts: list[str] = []
    monkeypatch.setattr(CodexAgentRunner, "run", lambda self, task_prompt, **kwargs: prompts.append(task_prompt) or {
        "success": True, "text": "", "files": []})
    executor, ledger, session = _installed(tmp_path, ledgers, experiment_id)
    # Each task once, and the second one again, as after an infrastructure failure.
    order = [TASKS[0], TASKS[1], TASKS[1], TASKS[2]]
    for task in order:
        executor.runner.run(f"the words of {task}", model=run.model, task_id=task)
    # Where step 2 puts a preprocessor's analysis: a blank line, then the task's own words.
    assert prompts == [_note(task) + f"\nthe words of {task}" for task in order]
    assert "38889c3b: listening note 5df1705f3d52 (993 characters) in front of the prompt" in capsys.readouterr().out
    # A task without a note, and one the gate refuses, start nothing and name no note.
    session.note_texts.pop(TASKS[2])
    assert executor.runner.run("x", model=run.model, task_id=TASKS[2])["error_category"] == (
        controls.LISTENING_NOTE_MISSING)
    session.seed_usd = run.solve_budget_usd
    executor.runner.run("x", model=run.model, task_id=TASKS[0])
    assert len(prompts) == len(order) and ledger.task_ids() == []
    record = _record(tmp_path / "sol_batch_controls_condition_a.json")
    named = [(row["task_id"], row["admitted"], row.get("listening_note_sha256"), row.get("listening_note_characters"))
             for row in record["attempts"]]
    assert named == [(task, True, controls.LISTENING_NOTES[task], len(_note(task))) for task in order] + [
        (TASKS[2], False, None, None), (TASKS[0], False, None, None)]
    assert [row["refusal"] for row in record["attempts"][-2:]] == [
        controls.LISTENING_NOTE_MISSING, controls.USD_CEILING_REACHED]
    assert {path: sha for path, sha in record["header"]["sources"].items() if "listening_notes" in path} == {
        f"{controls.LISTENING_NOTES_RELATIVE}/{task}.txt": sha for task, sha in controls.LISTENING_NOTES.items()}


def test_a_run_without_notes_keeps_its_prompt_and_its_record(tmp_path, monkeypatch, unit_runner, ledgers):
    prompts: list[str] = []
    monkeypatch.setattr(CodexAgentRunner, "run", lambda self, task_prompt, **kwargs: prompts.append(task_prompt) or {
        "success": True, "text": "", "files": []})
    executor, _ledger, _session = _installed(tmp_path, ledgers, EXP051)
    executor.runner.run("the words", model=controls.SOL_MODEL, task_id=TASKS[1])
    text = (tmp_path / "sol_batch_controls_condition_a.json").read_text(encoding="utf-8")
    assert prompts == ["the words"] and "listening_note" not in text


needs_codex = pytest.mark.skipif(_RUNTIME_PROBLEM is not None,
                                 reason=f"the pinned Codex runtime is not installed: {_RUNTIME_PROBLEM}")


@contextmanager
def _pinned_codex(tmp_path, ledgers, run: controls.SolRun, *script, **options):
    """The run's gate and runner on the pinned Codex, answered by a local server: ``(runner, server)``."""
    class Loopback(LoopbackCodexProvider):
        def config_overrides(self) -> tuple[str, ...]:
            return controls.sol_overrides((*super().config_overrides(), *requested_model_config_overrides(
                reasoning_effort="max", model_context_window=1_000_000)), profile=controls.PROFILES[run.model],
                catalog=run.catalog)

    ledger = ledgers(run_id="codex-e2e")
    session = controls.SolBatchSession(
        run=run, ledger=ledger, rates=controls.load_booking_rates(run.booking_basis), record_path=tmp_path / "r.json",
        seed_usd=Decimal(0), prior_legs_usd=Decimal(0), window_mismatch=False, header={},
        note_texts=controls.held_listening_notes(run))
    with ScriptedResponses(list(script), **options) as server:
        runner = controls.SolBatchCodexRunner(
            Loopback(port=server.port, model=run.model), session=session, timeout=180, cost_ledger=ledger,
            run_id="codex-e2e", condition_name="condition_a")
        try:
            yield runner, server
        finally:
            runner.close()


@needs_codex
def test_the_pinned_codex_sends_the_note_in_front_of_the_task(tmp_path, native_hosted_runner, ledgers):
    run = controls.RUNS[EXP058]
    with _pinned_codex(tmp_path, ledgers, run, says("done")) as (runner, server):
        result = runner.run("Fix the bass.", model=run.model, task_id=TASKS[1])
        (body,) = server.request_bodies()
    assert result["success"] is True, result.get("error")
    sent = [part["text"] for item in body["input"] for part in item.get("content") or () if "text" in part]
    assert sum(_note(TASKS[1]) + "\nFix the bass." in text for text in sent) == 1
    assert "audio" not in {tool.get("type") for tool in body.get("tools") or ()}


@needs_codex
@pytest.mark.parametrize("starts", [2, 1], ids=["approved_cap", "formulas_cap"])
@pytest.mark.parametrize("experiment_id", [EXP057, EXP058])
def test_a_rate_refusal_at_the_start_books_the_whole_reserve_and_the_approved_cap_has_room_for_one(
        tmp_path, monkeypatch, native_hosted_runner, ledgers, experiment_id, starts):
    # Codex completes one item before its first request, the prompt itself, so the cheaper booking for a refusal
    # before any item never applies to a turn that started. At the approved cap the attempt after one such refusal
    # starts and the attempt after two does not; at the formula's own cap the first one already closes the gate.
    run, attempt = controls.RUNS[experiment_id], Decimal(CAPS[experiment_id][3])
    if starts == 1:
        run = _changed(monkeypatch, experiment_id, ceiling_usd=Decimal(FORMULA_CAPS[experiment_id]))
    with _pinned_codex(tmp_path, ledgers, run, refuses(429, "Too many requests"), repeat_last=True) as (runner, server):
        # The task's retry, then the next task.
        results = [runner.run("Fix the bass.", model=run.model, task_id=task)
                   for task in (TASKS[0], TASKS[0], TASKS[1])[:starts + 1]]
        assert len(server.request_bodies()) == starts
    rows = _record(tmp_path / "r.json")["attempts"]
    assert [row["admitted"] for row in rows] == [True] * starts + [False]
    for result, row in zip(results[:starts], rows):
        assert (result["error_category"], result["codex_diagnostics"]["items_seen"]) == ("rate_limited", 1)
        assert (row["booked_usd"], row["basis"]) == (controls.fmt(attempt), "usage_unreported")
    assert results[-1]["error_category"] == rows[-1]["refusal"] == controls.USD_CEILING_REACHED


# -- the figures of amendment 12 --------------------------------------------------------------------


def _november_requests_at_the_new_rates() -> tuple[Decimal, int]:
    """The three tasks' settled Sol 220 judge requests as the new grades book them, and how many asked gpt-audio-1.5."""
    rates, total, heard = controls.load_booking_rates(controls.BASIS_TENANT_20261126), Decimal(0), 0
    for task in TASKS:
        text = (REPO_ROOT / "data/grades/_combined_usd" / JOURNALS[task[:8]]).read_text(encoding="utf-8")
        rows = [json.loads(line) for line in text.splitlines()]
        assert "booking_basis" not in rows[0]  # list_long_context
        models = {row["ticket"]: row["model"] for row in rows if row["event"] == "reserve" and row["task_id"] == task}
        for row in (row for row in rows if row["event"] == "settle" and row["ticket"] in models):
            if models[row["ticket"]] == controls.PREPROCESSING_MODEL:  # The audio stand-in, the same on every basis.
                total, heard = total + Decimal(row["spent_usd"]), heard + 1
            else:
                total += controls.booked_price_usd(
                    **{key: row[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens",
                                                 "reasoning_tokens")},
                    request_input_tokens=row["input_tokens"], rates=rates)
    return total, heard


def test_the_caps_are_the_formulas_sum_plus_one_more_attempt_reserve():
    text, doc = DOC12.read_text(encoding="utf-8"), _doc()
    settled, booked = _sol220_grading(TASKS)
    failed = booked - settled
    assert (booked, failed) == (Decimal("9.5162495"), Decimal("0.40806") + Decimal("0.34794"))
    at_new_rates, heard = _november_requests_at_the_new_rates()
    grade = at_new_rates + failed
    grading_figure = grade * Decimal("1.3") + Decimal("2.00")
    assert (round(at_new_rates, 4), round(grade, 2), round(grading_figure, 2)) == (
        Decimal("3.5750"), Decimal("4.33"), Decimal("7.63"))
    assert f"grades of these three tasks booked {booked.normalize()} at November's list prices" in doc
    assert ("the same settled requests come to 3.5750. Two failed requests on 38889c3b stay at what they booked then "
            "(0.40806 and 0.34794), so the sum is 4.33. That x 1.3 + 2.00 = 7.63, so 10 for each run.") in doc
    assert f"grades of these three tasks sent it {heard} requests" in doc
    # Amendment 9's rate: P2 and P2b's Sol-judge grading per judged rubric item.
    _solve, spent, judged = zip(*(ASTRA_MEASURED[name] for name in ("exp048_astra_head20", EXP050)))
    per_item = sum(Decimal(value) for value in spent) / sum(judged)
    by_item = per_item * 92 * Decimal("1.3") + Decimal("2.00")
    assert f"{per_item:.5f} x 92 x 1.3 + 2.00 = {by_item:.2f}." in doc and _up5(by_item) == _up5(grading_figure)
    expected, narratives, with_one_lost, solves = 2 * grade, Decimal(0), [], []
    booked_solves = (("95.85844753", "118.13552368"), ("38.31708846", "55.03937817"))
    for name, rate, (panel, extension) in zip(SOURCES, _solve_rates(), booked_solves):
        assert rate == (Decimal(panel) + Decimal(extension)) / 45
        assert f"({panel} + {extension}) / 45 = {rate:.4f}" in doc
        run = controls.RUNS[name]
        ceiling, budget, grading_reserve, attempt, admit = (Decimal(value) for value in CAPS[name])
        basis = controls.PROFILES[run.model].solve_bases[run.booking_basis]
        assert attempt == basis.attempt_reserve_usd and grading_reserve == _up5(grading_figure)
        solve = rate * 3 * Decimal("1.3")
        formula = solve + attempt + grading_reserve
        assert _up5(formula) == Decimal(FORMULA_CAPS[name])
        assert run.ceiling_usd == ceiling == _up5(formula + attempt)
        assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (budget, admit)
        assert (f"| {name} | {solve:.2f} | {formula:.2f} | {formula + attempt:.2f} | USD {ceiling} | {budget} "
                f"| {grading_reserve} | {attempt} | {admit} |") in text
        # One attempt without usage, even beside the whole solve figure, leaves the gate open; a second closes it.
        # At the formula's own cap the first one closes it.
        assert solve + attempt <= admit < 2 * attempt
        assert Decimal(FORMULA_CAPS[name]) - grading_reserve - attempt < attempt
        with_one_lost.append(solve + attempt)
        # Three sub-agent threads alone pass the whole cap.
        assert basis.sub_agent_usd_per_thread == attempt and 2 * attempt < ceiling < 3 * attempt
        solves.append(rate * 3)
        expected += rate * 3
        narratives += run.narrative_allowance_usd
    assert (f"**The expected booking is about USD {expected:.0f}:** {solves[0]:.2f} and {solves[1]:.2f} for the solves "
            f"and {grade:.2f} for each grade. Each grade also books the narrative allowance of 2.00, which makes about "
            f"USD {expected + narratives:.0f}.") in doc
    assert f"**The two caps come to USD {sum(controls.RUNS[name].ceiling_usd for name in CAPS)}.**" in doc
    assert "A cap is still not a hard stop." in doc
    assert "one attempt with three threads books more than its run's whole cap" in doc
    first_lines = [Decimal(FORMULA_CAPS[name]) - Decimal(CAPS[name][2]) - Decimal(CAPS[name][3]) for name in CAPS]
    assert (f"The formula alone gives USD {FORMULA_CAPS[EXP057]} and USD {FORMULA_CAPS[EXP058]}. With those, attempts "
            f"start only while booked solve is at most {first_lines[0]} and {first_lines[1]}, so one such attempt, or one "
            "sub-agent thread, would have closed the gate.") in doc
    assert (f"it books {with_one_lost[0]:.2f} and {with_one_lost[1]:.2f}, still within the lines of {CAPS[EXP057][4]} "
            f"and {CAPS[EXP058][4]}.") in doc


def test_how_often_an_attempt_booked_a_whole_reserve():
    rows = [(json.loads(path.read_text(encoding="utf-8"))["header"]["requested"]["model"], row)
            for path in sorted((BATCH_RUNNER / "docs/run_records").glob("astra_p*_readout_*/controls_records/*.json"))
            for row in json.loads(path.read_text(encoding="utf-8"))["attempts"]]
    assert len(rows) == 95
    assert all(row["basis"] in ("settled", "settled_partial") and row["sub_agent_usd"] is None for _, row in rows)
    largest = {model: max(Decimal(row["booked_usd"]) for name, row in rows if name == model) for model, _ in rows}
    assert {model: round(value, 2) for model, value in largest.items()} == {
        "gpt-6-astra": Decimal("11.00"), "gpt-5.6-sol": Decimal("5.47")}
    assert ("Neither an attempt without usage nor a sub-agent thread occurred in the 95 attempts of P1 to P2b, whose "
            "largest bookings were 11.00 (gpt-6-astra) and 5.47 (gpt-5.6-sol).") in _doc()
    # The Sol 220's first attempts, one per task, at their 51 reserve.
    readout = BATCH_RUNNER / "docs/run_records/sol220_readout_20261128"
    reports = [readout / f"self_reports/{name}.self_report.json"
               for name in ("exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97")]
    first = {row["task_id"][:8]: row["observability"]
             for path in reports for row in json.loads(path.read_text(encoding="utf-8"))["task_results"]}
    whole = sorted(task for task, seen in first.items()
                   if Decimal(str(seen["budget_metrics"]["conservative_cost_usd"])) == Decimal("51"))
    assert len(first) == 220 and whole == ["f1be6436", "f3351922", "f5d428fd"]
    table = readout.with_suffix(".md").read_text(encoding="utf-8").splitlines()
    assert all(sum(f"| {task} | exp040" in line and "피크 부하 거절" in line for line in table) == 1 for task in whole)
    assert ("In the Sol 220, 3 of the 220 first attempts booked the whole reserve, all three refused at peak "
            "load.") in _doc()


def _graded(experiment_id: str) -> dict[str, dict]:
    (path,) = GRADES.glob(f"{experiment_id}__judge_gpt-5_6-sol__*__src_{GRADE_SOURCES[experiment_id]}__v2.2.json")
    return {row["task_id"]: row for row in json.loads(path.read_text(encoding="utf-8"))["tasks"]}


def _score(row: dict, without=frozenset()) -> str:
    items = [item for item in row["items"] if not item["score_excluded"] and item["rubric_item_id"] not in without]
    return f"{100 * sum(item['awarded_score'] for item in items) / sum(item['max_score'] for item in items):.2f}"


def test_the_earlier_scores_and_their_second_reading_are_the_published_grades():
    text, doc = DOC12.read_text(encoding="utf-8"), _doc()
    rows = {(task, run): _graded(run)[next(full for full in TASKS if full.startswith(task))]
            for task, _model, run, *_ in EARLIER}
    heard: dict[str, set[str]] = {}
    unjudged: dict[str, set[str]] = {}
    for (task, _run), row in rows.items():
        heard.setdefault(task, set()).update(
            item["rubric_item_id"] for item in row["items"] if "audio_judge" in item["tools_used"])
        unjudged.setdefault(task, set()).update(
            item["rubric_item_id"] for item in row["items"] if item["score_excluded"])
    assert {task: len(items) for task, items in heard.items()} == {"38889c3b": 7, "4b894ae3": 6, "75401f7c": 12}
    assert {task: len(unjudged[task] - heard[task]) for task in heard} == {"38889c3b": 2, "4b894ae3": 1, "75401f7c": 0}
    assert ("So far the judge heard 7 of 38889c3b's 35 items, 6 of 4b894ae3's 17 and 12 of 75401f7c's 40, and gave no "
            "verdict on 2 more items of 38889c3b and 1 more of 4b894ae3.") in doc
    left = {task: heard[task] | unjudged[task] for task in heard}
    for task, model, run, score, second in EARLIER:
        row = rows[task, run]
        assert (f"{row['pct']:.2f}", _score(row), _score(row, left[task])) == (score, score, second), (task, run)
        assert f"| {task} | {model} | {run} | {score} | {second} |" in text
    # The two verdicts that make 4b894ae3's gap.
    two = {item for item in heard["4b894ae3"] if item[:8] in ("a48a6056", "343647c5")}
    assert len(two) == 2
    without = [_score(rows["4b894ae3", run], two) for run in ("exp039_sol_next98", EXP050, EXP051)]
    assert ("without the items a48a6056 and 343647c5 the scores are {} (exp039), {} (exp050) and {} (exp051)"
            .format(*without)) in doc
    # What one of its 2-point items is worth, in either reading of any of the three.
    worth = [200 / sum(item["max_score"] for item in row["items"]
                       if not item["score_excluded"] and item["rubric_item_id"] not in out)
             for (task, _run), row in rows.items() if task == "4b894ae3" for out in (frozenset(), left[task])]
    assert f"In 4b894ae3 one 2-point item is {min(worth):.0f} to {max(worth):.0f} points." in doc
    # Astra's other two are exp052's, which has no grade yet.
    assert {TASKS[0], TASKS[2]} <= set(_task_ids("exp052_astra_rest88"))


def test_sols_spread_over_two_solves_is_the_one_the_reading_rule_states():
    sol220 = _composite()[0]
    pairs = [(row, sol220[task]) for run in ("exp049_sol_ctl20", EXP051) for task, row in _graded(run).items()]
    apart = sorted(abs(new["pct"] - old["pct"]) for new, old in pairs if not new["error"] and not old["error"])
    assert (len(pairs), len(apart), sum(value <= 10 for value in apart)) == (45, 44, 40)
    assert (round(statistics.median(apart), 1), round(apart[-1])) == (2.7, 33)
    assert [(new["task_id"][:8], new["error"], old["error"]) for new, old in pairs
            if new["error"] or old["error"]] == [("4c18ebae", "no_deliverables", None)]
    assert ("One pair is left out, because exp051 delivered no file for 4c18ebae. Of the 44 that have both scores, "
            "half differ by 2.7 points or less, 40 by 10 or less, and one by 33.") in _doc()


def test_amendment_12_records_the_test_the_owners_words_and_the_withdrawal():
    text = DOC12.read_text(encoding="utf-8")
    ceilings = {name: controls.RUNS[name].ceiling_usd for name in SOURCES}
    for needle in ("51037238329", "21 of 25", "15 of 15", "1 of 5 on silence", RERUN_WORDS, "다시 돌려", ORDERED_SHA256,
                   # The approval came after the registration, at the caps both registries carry.
                   "registered on that reading without an approval",
                   f"caps of USD {ceilings[EXP057]} (gpt-6-astra) and USD {ceilings[EXP058]} (gpt-5.6-sol), USD "
                   f"{sum(ceilings.values())} together, with an expected booking of about USD 33",
                   f'The owner answered "{CAP_WORD}" ("send it") on 2026-12-22 at {APPROVED_AT}.',
                   "it confirms the reading", "Without it, `install()` and the grade preflight refuse either run",
                   "sol_batch_listening_notes_unverified", controls.LISTENING_NOTE_MISSING, "no pooled statistic",
                   "exp056 is kept", EXP054, EXP055, "is withdrawn", "USD 260",
                   "all in the same direction, in both readings"):
        assert needle in _doc(), needle
    assert "/Users/" not in text and "@" not in text
