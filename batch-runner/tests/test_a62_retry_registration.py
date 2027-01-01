"""The one retry round of gpt-6.2-astra's 220: exp064_a62_retry, final since 1 January 2027.

It solves every task once more that exp060, exp061 or exp062 lost through Azure or our own setup
(docs/astra62-preregistration-amendment-2.md, section 4). docs/astra62-preregistration-amendment-3.md names them.

All three runs are solved, so the list is whole. Each task of it stands in four places, and this file holds them
together: the proof that it was lost (its entry in docs/astra-lost-tasks.json, or the record of the part), the run file,
the entry in sol_batch_controls.RUNS, and the note. If one is behind, the test says what has to stand there.

``DRAFT`` is read from the two registries. It was true until the change that fixed the ceiling. While neither holds an approval:

* no money stands anywhere, and the solve and the judging are refused before anything;
* the note has places marked [OPEN: ...]. The test that wants none of them is expected to fail, and fails for good if
  the last one goes while the run has no approval.

Once an approval is recorded, the same tests ask for a note without open places, for the records of all three runs, for
the grades of exp061 and exp062 with their stage readouts, and for the ceiling that these two runs leave.

A run that is stopped for good may end without a judging, and then it has no journal that says what it booked. The final
test does not know that case. What it asks for has to change with the owner's decision about that run.

Model-free and offline.
"""

from __future__ import annotations

import copy
import dataclasses
import hashlib
import importlib.util
import json
import re
import sys
from decimal import ROUND_FLOOR, Decimal
from functools import lru_cache
from types import MappingProxyType, SimpleNamespace

import pytest

import sol_batch_controls as controls
import sol_batch_grading as grading
import step8_grade as step8
from core.experiment_config import ExperimentConfig

from .test_astra62_batch_profile import pin_the_fixture_host
from .test_astra62_head45_registration import FIRST as FIRST_PART
from .test_astra62_rest175_registration import (
    BASIS, EXP060, EXP060_GRADE_SOURCE, EXP061, EXP062, HEAD45, MODEL, _booked, _judged_items, _solved,
)
from .test_astra_panel_registration import (
    BATCH_RUNNER, EXPERIMENTS, GRADES, GRADING_CONFIGS, INFERENCE_SHA, REPO_ROOT, _install, _never, _preflight_argv,
    _task_ids, _withdrawn, _yaml,
)
from .test_audio_sample_registration import _catalog, _up5, offline  # noqa: F401 - offline is a fixture
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

D = Decimal
EXP064, CONFIG = "exp064_a62_retry", "exp064_v2_sol_max"
#: The three runs of the 220, in the order in which their lost tasks stand here.
RUNS = (EXP060, EXP061, EXP062)
NOTE = REPO_ROOT / "docs/astra62-preregistration-amendment-3.md"
RULES = REPO_ROOT / "docs/astra62-preregistration-amendment-2.md"
LOST_TASKS = REPO_ROOT / "docs/astra-lost-tasks.json"
#: The whole list: one task of each run, in the order of the runs.
LIST = ("be830ca0-b352-4658-a5bd-57139d6780ba", "68d8d901-dd0b-4a7e-bf9a-1074fddf1a96",
        "94925f49-36bc-42da-b45b-61078d329300")
#: What the owner approved on 27 December 2026 for both solves, both judgings and this round.
TOTAL = D("1500")
#: What one attempt can have cost at the most, and how many refused attempts the note plans for.
ATTEMPT, REFUSED = D("48"), 4
#: The files that close the answer key while the model works, as they were when exp061's first part ran.
LOCK = {"solver_key_lock.py": "cfa783b1ff28bde48c68a5cd54c440ca39a31a47c51b51e94e10d82a73827753",
        "solver_key_search.py": "930826de4f04729c82f6b1af2192b97eb7adc731165040a9c4accec048e29b86",
        "solver_key_probe_inner.py": "d5ee31671da8a43a5faed4afcb3edb630356ad37f1c5ef5875b2e0579c8926ad"}
DRAFT = controls.RUNS[EXP064].approval is None and grading.EXP064_A62_RETRY.approved is None


def _signs():
    """scripts/stop_signs.py, by path: it reads whose loss a task is, by the rules of the registration."""
    name = "_a62_retry_registration_stop_signs"
    if name not in sys.modules:
        spec = importlib.util.spec_from_file_location(name, REPO_ROOT / "scripts/stop_signs.py")
        # Its dataclasses resolve their (postponed) annotations through sys.modules.
        sys.modules[name] = module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
    return sys.modules[name]


# -- what was lost ----------------------------------------------------------------------------


@dataclasses.dataclass(frozen=True)
class Loss:
    """One task that a run lost, by what is committed."""

    run: str
    task: str
    whose: str               # azure, setup or model
    part: str                # the GitHub run
    at: str                  # to the second, UTC
    says: str                # the log line, or how it starts when only the part's record is there
    category: str | None = None     # the cause, where the run recorded it itself and the list has no entry


@lru_cache(maxsize=None)
def _losses(run: str) -> tuple[Loss, ...]:
    """The tasks that ``run`` lost, in its order. Without its parts' records only the list of lost tasks says so."""
    signs = _signs()
    listed = {entry["task_id"]: entry for entry in json.loads(LOST_TASKS.read_text(encoding="utf-8"))["tasks"]
              if entry["experiment_id"] == run}
    records = signs.RUNS.part_records(run, REPO_ROOT)
    if not records:
        whose = {"azure_fault": "azure", "azure_timeout": "azure", "our_setup": "setup", "not_azure": "model"}
        found = {task: Loss(run, task, whose[entry["verdict"]], entry["run_id"], entry["logged_at"][:19],
                            entry["log_line"]) for task, entry in listed.items()}
        return tuple(found[task] for task in _task_ids(run) if task in found)
    read = signs.so_far(run, [], records, signs.RUNS.find_record(f"stage_readouts/{run}.readout.json", REPO_ROOT))
    unclear = [task.task_id for task in read.tasks if task.lost in signs.RUNS.LOOK_UP]
    assert not unclear, f"look these up in {run}'s job logs and name them in {LOST_TASKS.name} first: {unclear}"
    last = {row["task_id"]: row for row in read.attempts}
    losses = []
    for ended in read.tasks:
        whose = None if ended.lost is None else signs.RUNS.LOSSES[ended.lost][0]
        if whose in ("azure", "setup", "model"):
            row, entry = last[ended.task_id], listed.get(ended.task_id)
            losses.append(Loss(run, ended.task_id, whose, ended.part, row["at_utc"][:19], (
                f"[sol-batch] {ended.task_id[:8]} attempt {row['task_attempt']}: booked {row['booked_usd']} "
                f"({row['basis']}); " if entry is None else entry["log_line"]),
                row["error_category"] if entry is None else None))
    return tuple(losses)


def _due() -> list[Loss]:
    """Every loss of Azure's or our setup's, in the order of the runs."""
    return [loss for run in RUNS for loss in _losses(run) if loss.whose != "model"]


def _let_join() -> list[tuple[str, str]]:
    """(run, task) of the note's entries for tasks that never started and that the owner let join."""
    runs = {run[:6]: run for run in RUNS}
    return [(runs[run], task) for task, run in re.findall(
        r"^- `([0-9a-f-]{36})`, never started in (exp\d+)\. The owner let it join on \d+ \w+ 202\d\.$", _text(),
        flags=re.MULTILINE)]


def _to_solve() -> list[str]:
    """What the round has to solve, in the order of the runs: the losses, and whatever the owner let join."""
    wanted = {(loss.run, loss.task) for loss in _due()} | set(_let_join())
    return [task for run in RUNS for task in _task_ids(run) if (run, task) in wanted]


def _without_a_score(run: str) -> list[str]:
    """The answers that our grader gave no score, once the run's grade and its stage readout are in the repository."""
    runs = _signs().RUNS
    if not runs.find_record(f"stage_readouts/{run}.readout.json", REPO_ROOT):
        return []
    return [name for name, task in runs.read_run(run, REPO_ROOT, None)[1].items()
            if task.lost and runs.LOSSES[task.lost][0] == "judge"]


def _text() -> str:
    return NOTE.read_text(encoding="utf-8")


def _flat(text: str) -> str:
    return " ".join(text.split())


def _entries() -> list[tuple[str, ...]]:
    """The note's lost tasks: (task, run, GitHub run, the run in the link, time, log line) of each entry."""
    found = re.findall(
        r"^- `([0-9a-f-]{36})`, lost in (exp\d+), GitHub run\s+\[(\d+)\]\(https://github\.com/hyeonsangjeon/"
        r"gdpval-realworks/actions/runs/(\d+)\),\s+(\S+)\s+UTC\.\n(?:  [^`\n]+\n)+\n  ```\n  (.+)\n  ```$",
        _text(), flags=re.MULTILINE)
    assert len(found) + len(_let_join()) == len(_named()), (
        "an entry of the note does not have the form of the others. For a task that never started it is: "
        "- `<task id>`, never started in exp062. The owner let it join on 5 January 2027.")
    return found


def _named() -> list[str]:
    """Every task that has an entry in section 1 of the note, in its order."""
    return re.findall(r"^- `([0-9a-f-]{36})`", _text(), flags=re.MULTILINE)


def _behind(due: list[str], listed: list[str], count: int, digest: str, named: list[str]) -> list[str]:
    """What each place has to say, for the places that do not hold the tasks in ``due``."""
    right = controls.ordered_task_ids_sha256(due)
    return [*([] if listed == due else [
                f"batch-runner/experiments/{EXP064}.yaml: data.filter.task_ids has to be {due}, and it is {listed}"]),
            *([] if (count, digest) == (len(due), right) else [
                f"batch-runner/sol_batch_controls.py: RUNS[{EXP064!r}] has to have task_count={len(due)} and "
                f"ordered_task_ids_sha256=\"{right}\", and it has {count} and \"{digest}\""]),
            *([] if named == due else [f"docs/{NOTE.name}: section 1 has to name {due}, and it names {named}"])]


def test_every_place_holds_the_same_tasks_and_they_are_the_losses_of_azure_and_our_setup():
    run = controls.RUNS[EXP064]
    behind = _behind(_to_solve(), _task_ids(EXP064), run.task_count, run.ordered_task_ids_sha256, _named())
    assert not behind, "\n".join(behind)
    for name, task in _let_join():
        records = _signs().RUNS.part_records(name, REPO_ROOT)
        assert records and not [row for path in records for row in json.loads(path.read_text("utf-8"))["attempts"]
                                if row["task_id"] == task and row["admitted"]], f"{task} started in {name}"


def test_a_task_that_never_started_joins_by_the_owners_word_alone(monkeypatch):
    """Amendment 2, section 4. The note's entry says so, and then every other place has to hold the task."""
    task, text = next(task for task in reversed(_task_ids(EXP062)) if task not in _named()), _text()
    entry = f"- `{task}`, never started in exp062. The owner let it join on 5 January 2027.\n"
    monkeypatch.setitem(globals(), "_text", lambda: text.replace("**Not solved again:**", f"{entry}\n**Not solved"
                                                                                         " again:**"))
    assert _let_join()[-1] == (EXP062, task) and task in _to_solve() and _named()[-1] == task
    assert len(_entries()) == len(_named()) - len(_let_join())
    monkeypatch.setitem(globals(), "_text", lambda: text.replace("**Not solved again:**", f"- `{task}`, it joins.\n"
                                                                                         "\n**Not solved again:**"))
    with pytest.raises(AssertionError, match="does not have the form of the others"):
        _entries()


@pytest.mark.parametrize("ahead", ["the proof", "the run file", "the registry", "the note"])
def test_a_task_that_joins_in_one_place_only_is_noticed(ahead):
    now, more = _to_solve(), [*_to_solve(), _task_ids(EXP062)[-1]]
    pick = {name: more if name == ahead else now for name in ("the proof", "the run file", "the registry", "the note")}
    behind = _behind(pick["the proof"], pick["the run file"], len(pick["the registry"]),
                     controls.ordered_task_ids_sha256(pick["the registry"]), pick["the note"])
    assert [line.split(":")[0].rsplit("/", 1)[-1] for line in behind] == {
        "the proof": [f"{EXP064}.yaml", "sol_batch_controls.py", NOTE.name], "the run file": [f"{EXP064}.yaml"],
        "the registry": ["sol_batch_controls.py"], "the note": [NOTE.name]}[ahead]
    # The same tasks in another order are another list.
    assert len(_behind(now, now[::-1], len(now), controls.ordered_task_ids_sha256(now[::-1]), now[::-1])) == 3


def test_what_was_lost():
    """Read from the records of the three runs."""
    assert tuple(loss.task for loss in _due()) == LIST
    assert [(loss.run, loss.task[:8], loss.whose) for run in RUNS for loss in _losses(run)] == [
        (EXP060, "be830ca0", "azure"), (EXP060, "4c18ebae", "model"),
        (EXP061, "22c0809b", "model"), (EXP061, "68d8d901", "azure"),
        (EXP062, "e4f664ea", "model"), (EXP062, "94925f49", "azure"), (EXP062, "1bff4551", "model")]


def test_the_note_gives_each_task_with_its_run_and_its_line_in_the_job_log():
    for loss, (task, run, part, link, at, line) in zip(_due(), _entries(), strict=True):
        assert (task, run, part, link, at) == (loss.task, loss.run[:6], loss.part, loss.part, loss.at)
        assert line == loss.says or line.startswith(loss.says) and loss.says.endswith("; "), task
        # The words after the cross name a cause of Azure's or our setup's, or the one that the run recorded itself.
        said = line.split("✗ ", 1)[1]
        if loss.category is None:
            assert _signs().verdict_of(said) != _signs().SSR.NOT_AZURE, task
        else:
            # The words of a refusal for rate do not always say so. Its status code does, and it is not in the log.
            assert _signs().category_of(said) in {loss.category, *(
                ("turn_failed",) if loss.category == "rate_limited" else ())}, task
    # exp060 recorded the cause of its loss itself, so that line stands in the notes on the run and not on the list.
    line, at = _entries()[0][5], _entries()[0][4]
    assert f"| {at} | `{line}` |" in (HEAD45 / "commands.md").read_text(encoding="utf-8")


@pytest.mark.parametrize("category, says", [
    ("runtime_start_failed", "the Codex runtime would not start: no space"),
    ("session_start_failed", "the Codex session would not open: no reply"),
    ("turn_start_failed", "the Codex turn would not start: no reply"),
    ("transport_error", "the Codex turn failed: Transport error: network error: error decoding response body")])
def test_a_cause_that_a_run_recorded_itself_has_these_words(category, says):
    """So the entry of such a loss passes the test above. They are Azure's or our setup's, and the list has no entry."""
    signs = _signs()
    assert signs.category_of(f"{says}, mem=211MB") == category
    row = {"cause": signs.SSR.CAUSES.zero_cause_of("no_deliverables", category), "error_category": category}
    assert signs.RUNS.LOSSES[signs.RUNS.how_lost(row, None, 1800, True)][0] in ("azure", "setup")


def test_the_note_names_every_task_that_is_not_solved_again():
    """Every loss that counts as the model's, for the runs whose records are here, and at the end the grader's zeros."""
    text = _flat(_text())
    said = text[text.index("**Not solved again:**"):text.index("**Where the lines are kept.**")]
    models = {loss.task[:8]: loss.run[:6] for run in RUNS for loss in _losses(run) if loss.whose == "model"}
    zeros = {task[:8]: run[:6] for run in RUNS for task in _without_a_score(run)}
    named = set(re.findall(r"\b[0-9a-f]{8}\b", said))
    assert set(models) <= named <= {*models, *zeros}, f"the note has to name {models}, and may name {zeros}"
    assert DRAFT or named == {*models, *zeros}, f"the final note has to name {zeros} too"
    assert "4c18ebae of exp060 and 22c0809b of exp061. Azure's content filter stopped both answers" in said


def test_the_note_says_where_the_line_of_every_loss_is():
    """A loss whose cause the run recorded itself is not on the list of lost tasks, and the note does not say so."""
    text = _flat(_text())
    said = text[text.index("**Where the lines are kept.**"):text.index("## 2. When it is sent")]
    on_the_list = {loss.task[:8] for run in RUNS for loss in _losses(run) if loss.says in {
        entry["log_line"] for entry in json.loads(LOST_TASKS.read_text(encoding="utf-8"))["tasks"]}}
    every = {loss.task[:8] for run in RUNS for loss in _losses(run)}
    assert set(re.findall(r"\b[0-9a-f]{8}\b", said.split("[the list of lost tasks]")[0])) == on_the_list, (
        f"the note has to say that the lines of {sorted(on_the_list)}, and no others, are on the list of lost tasks")
    assert set(re.findall(r"\b[0-9a-f]{8}\b", said)) == every, f"the note has to say where {sorted(every)} have theirs"
    # The one that is neither there nor in exp060's notes.
    (path,) = _signs().RUNS.find_record(f"stop_signs/{EXP061}.after-part-7.json", REPO_ROOT)
    (lost,) = [task for task in json.loads(path.read_text(encoding="utf-8"))["lost_tasks"]
               if task["task_id"].startswith("22c0809b")]
    assert "reason: content_filter" in lost["log_line"] and path.name in said
    assert "content_filter" in next(line for line in (HEAD45 / "commands.md").read_text("utf-8").splitlines()
                                    if "[sol-batch] 4c18ebae" in line and "gpt-6.2-astra" in line)


# -- a draft, or final ------------------------------------------------------------------------


def _open_places() -> list[str]:
    return [_flat(place) for place in re.findall(r"\[OPEN: [^\]]+\]", _text())]


@pytest.mark.xfail(DRAFT, strict=True, reason="a draft: the note has places marked [OPEN: ...], and no approval stands")
def test_the_note_has_no_open_place():
    assert _open_places() == [] and "[OPEN" not in _text()


def test_while_it_is_a_draft_no_approval_and_no_money_stands_anywhere():
    run, twin = controls.RUNS[EXP064], grading.EXP064_A62_RETRY
    money = (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd, run.narrative_allowance_usd)
    if DRAFT:
        assert money == (None,) * 4 and twin.ceiling_usd is None
        # One place waits for the ceiling, and one says that this is a draft. The others may be filled in one by one.
        places = _open_places()
        assert places.count("[OPEN: the ceiling]") == 1
        assert sum(place.startswith("[OPEN: this is a draft") for place in places) == 1
        return
    ceiling, solve, judging, line = _shares(_task_ids(EXP064), _left()[0])
    assert money == (ceiling, judging, ATTEMPT, D("2.00")) and twin.ceiling_usd == ceiling
    assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (solve, line)
    # Whatever the answer is, both sides hold it with its day and the same money.
    assert f"USD {ceiling} = {solve} solve + {judging} grading" in run.approval and f"USD {ceiling}" in twin.approved
    assert re.match(r"owner 202[67]-\d\d-\d\d ", run.approval) and re.match(r"202[67]-\d\d-\d\d owner ", twin.approved)


def _left() -> tuple[Decimal, dict[str, Decimal]]:
    """What exp061 and exp062 leave of the 1,500, and what each booked, as its last combined journal closes."""
    booked = {}
    for run in RUNS[1:]:
        journals = [[json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
                    for path in (GRADES / "_combined_usd" / run).glob("run-*.combined_usd.jsonl")]
        assert journals, f"{run} has no combined journal, so it is not judged"
        last = max(journals, key=lambda events: events[0]["opened_at"])[-1]
        assert (last["event"], last["step8_exit"], last["pending_usd"]) == ("close", 0, "0.00000000"), run
        booked[run] = D(last["committed_usd"])
    return TOTAL - sum(booked.values()), booked


@pytest.mark.skipif(DRAFT, reason="a draft: exp062 is not solved, and neither run is judged")
def test_the_final_list_and_ceiling_rest_on_three_whole_runs_and_on_what_they_left():
    signs, section = _signs(), _flat(_text()).split("## 1. The tasks")[1].split("## 2. When it is sent")[0]
    for run in RUNS:
        records = signs.RUNS.part_records(run, REPO_ROOT)
        assert records, f"{run}'s own records are not in the repository, so the list may lack a task"
        read = signs.so_far(run, [], records, signs.RUNS.find_record(f"stage_readouts/{run}.readout.json", REPO_ROOT))
        doubtful = [ended.task_id for ended in read.tasks if ended.may_be]
        assert not doubtful, (f"nothing here says whether {len(doubtful)} answers of {run} hold a file, so one may be "
                              "the model's loss: its stage readout has to be in the repository first")
        silent = [task for task in _task_ids(run) if task not in read.started and task[:8] not in section]
        assert not silent, f"never started in {run}, and section 1 does not say what the owner decided: {silent}"
    left, booked = _left()
    least, ceiling = _least(_task_ids(EXP064))[0], _shares(_task_ids(EXP064), left)[0]
    assert ceiling >= least, "the owner has to be asked before the round is sent (amendment 2, section 9)"
    for phrase in (f"**The ceiling is USD {ceiling}, for solving and judging together.**",
                   f"exp061 booked {booked[EXP061].quantize(D('0.01'))} and exp062 "
                   f"{booked[EXP062].quantize(D('0.01'))}.",
                   f"That leaves {left.quantize(D('0.01'), rounding=ROUND_FLOOR)}."):
        assert phrase in _flat(_text()), phrase


def test_the_solve_and_the_judging_are_refused_before_anything_without_an_approval(tmp_path, monkeypatch, capsys):
    if not DRAFT:
        _withdrawn(monkeypatch, EXP064)
        monkeypatch.setattr(grading, "APPROVALS", tuple(
            dataclasses.replace(entry, approved=None, ceiling_usd=None) if entry.experiment_id == EXP064 else entry
            for entry in grading.APPROVALS))
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, EXP064)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch", "preflight"):
        monkeypatch.setattr(grading, name, _never(name))
    assert grading.main(_preflight_argv(EXP064, CONFIG)) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED
    assert "registered but not approved for spending" in refusal["detail"]


def test_an_approval_without_its_money_is_refused_too(monkeypatch):
    """An approval needs every money field of its own side.

    No code compares the two sides before the solve: it looks at sol_batch_controls.RUNS alone. The first test of
    test_sol_batch_runs.py holds the two alike.
    """
    half = dataclasses.replace(
        controls.RUNS[EXP064], approval="a test's stand-in", ceiling_usd=None, grading_reserve_usd=None)
    assert controls.registry_problems({EXP064: half}) == [f"{EXP064}: an approved run needs every money field above 0"]
    twin = dataclasses.replace(grading.EXP064_A62_RETRY, approved="a test's stand-in", ceiling_usd=None)
    assert grading.approval_problems([twin]) != []


# -- the money --------------------------------------------------------------------------------


@lru_cache(maxsize=None)
def _rates() -> tuple[Decimal, Decimal]:
    """Booked per task of exp061's solve, and per checklist item of exp060's judging."""
    records = [json.loads(path.read_text(encoding="utf-8")) for path in _signs().RUNS.part_records(EXP061, REPO_ROOT)]
    booked = sum(D(row["booked_usd"]) for record in records for row in record["attempts"])
    assert booked == D(records[-1]["summary"]["solve_spend_usd"]) == D("275.14851126")
    return booked / 88, _booked(EXP060) / _judged_items(EXP060, EXP060_GRADE_SOURCE)


def _items(tasks: list[str]) -> int:
    catalog = _catalog()
    return sum(catalog[task]["rubric_item_count"] for task in tasks)


def _least(tasks: list[str]) -> tuple[Decimal, Decimal, Decimal]:
    """(the sum, solving, judging): what the round needs at the least, by the table in section 3 of the note."""
    per_task, per_item = _rates()
    solve = _up5(per_task * len(tasks) * D("1.25") + REFUSED * ATTEMPT + ATTEMPT)
    judging = _up5(per_item * _items(tasks) + D("2.00"))
    return solve + judging, solve, judging


def _shares(tasks: list[str], left: Decimal) -> tuple[Decimal, Decimal, Decimal, Decimal]:
    """(ceiling, solving, judging, the line up to which attempts start) when ``left`` is what there is."""
    ceiling, judging = (left / 5).to_integral_value(rounding=ROUND_FLOOR) * 5, _least(tasks)[2]
    return ceiling, ceiling - judging, judging, ceiling - judging - ATTEMPT


def test_the_ceiling_is_all_that_is_left():
    """Amendment 2: "The retry round gets what the runs leave of it." So a longer list gets no less for its solves."""
    tasks = _task_ids(EXP064)
    assert "**The retry round gets what the runs leave of it,**" in _flat(RULES.read_text(encoding="utf-8"))
    assert "It is what exp061 and exp062 leave of USD 1,500, down to the next 5." in _flat(_text())
    least, solve, judging = _least(tasks)
    assert _shares(tasks, least + D("4.99")) == (least, solve, judging, solve - ATTEMPT)
    assert _shares(tasks, least + 200)[:3] == (least + 200, solve + 200, judging)


def test_the_notes_table_is_the_rule_for_the_tasks_above_it():
    per_task, per_item = _rates()
    tasks = _task_ids(EXP064)
    least, solve, judging = _least(tasks)
    text, items = _text(), _items(tasks)
    exact = per_task * len(tasks) * D("1.25"), per_item * items + D("2.00")
    behind = [row for row in (
            f"| | For any list | For the {len(tasks)} tasks above, with {items} items |",
            f"| Solving: exp061's {per_task * 88:.2f} booked for 88 tasks, x the tasks x 1.25 | "
            f"{per_task * D('1.25'):.2f} per task | {exact[0]:.2f} |",
            f"| + four attempts that Azure refuses at the first request, at {ATTEMPT} each | {REFUSED * ATTEMPT}.00 | "
            f"{REFUSED * ATTEMPT}.00 |",
            f"| + {ATTEMPT} held back for one attempt | {ATTEMPT}.00 | {ATTEMPT}.00 |",
            f"| Together, up to the next 5 | | **{solve}** |",
            f"| Judging: exp060's {_booked(EXP060):.2f} booked for {_judged_items(EXP060, EXP060_GRADE_SOURCE):,} "
            f"items, x the items, + 2.00 for a short text about the run | {per_item:.4f} per item + 2.00 | "
            f"{exact[1]:.2f} |",
            f"| Up to the next 5 | | **{judging}** |", f"| The least that the round needs | | **{least}** |",
            f"At the rates in the table the {len(tasks)} tasks above book about "
            f"{per_task * len(tasks) + exact[1]:.0f}: {per_task * len(tasks):.2f} for solving and {exact[1]:.2f} for "
            "judging.") if row not in _flat(text)]
    assert not behind, "section 3 of the note has to say:\n" + "\n".join(behind)
    assert controls.PROFILES[MODEL].solve_bases[BASIS].attempt_reserve_usd == ATTEMPT
    # The total and what it is for are amendment 2's.
    assert ("**The ceiling is USD 1,500 for everything that is left: both solves, both judgings and the retry "
            "round.**") in _flat(RULES.read_text(encoding="utf-8"))


@pytest.mark.parametrize("count", range(1, 14))
def test_every_task_starts_even_if_azure_refuses_one_of_them_four_times(count):
    """The note's reason for planning with four. The others book a quarter more than exp061's average."""
    line, each = _least(_task_ids(EXP061)[:count])[1] - ATTEMPT, _rates()[0] * D("1.25")
    assert controls.MAX_RETRIES + 1 == REFUSED
    assert REFUSED * ATTEMPT + (count - 1) * each <= line             # the refused one first, then the others
    assert (count - 1) * each + (REFUSED - 1) * ATTEMPT <= line       # the refused one last, up to its fourth attempt


@pytest.fixture
def shares(monkeypatch):
    """Both registries as an approval leaves them, and the money in them. A draft gets the least that it needs."""
    given = _shares(_task_ids(EXP064), _least(_task_ids(EXP064))[0] if DRAFT else _left()[0])
    if DRAFT:
        ceiling, _solve, judging, _line = given
        monkeypatch.setattr(controls, "RUNS", MappingProxyType({**controls.RUNS, EXP064: dataclasses.replace(
            controls.RUNS[EXP064], approval="a test's stand-in", ceiling_usd=ceiling, grading_reserve_usd=judging,
            attempt_reserve_usd=ATTEMPT, narrative_allowance_usd=D("2.00"))}))
        monkeypatch.setattr(grading, "APPROVALS", tuple(
            dataclasses.replace(entry, approved="a test's stand-in", ceiling_usd=ceiling)
            if entry.experiment_id == EXP064 else entry for entry in grading.APPROVALS))
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    return given


def test_with_an_approval_the_registered_list_installs_with_exp062s_settings(
        tmp_path, monkeypatch, unit_runner, ledgers, shares):  # noqa: F811
    pin_the_fixture_host(monkeypatch)
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=MODEL))
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP064,
                                                           task_ids=_task_ids(EXP064)))
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    assert header["requested"] == {"model": MODEL, "reasoning_effort": "max", "model_context_window": 1_000_000}
    assert header["catalog"]["slugs"] == [MODEL]
    ceiling, solve, judging, line = shares
    assert [D(header["usd"][key]) for key in (
        "ceiling", "solve_budget", "grading_reserve", "attempt_reserve", "admit_while_spend_at_most")] == [
        ceiling, solve, judging, ATTEMPT, line]
    for spent, refusal in ((line, None), (line + D("0.00000001"), controls.USD_CEILING_REACHED)):
        session.seed_usd = spent
        assert session.admit("t")[0] == refusal
    # A list with a task more or less is not the registered one.
    other = tmp_path / "other"
    other.mkdir()
    executor, settings = _executor(ledger, _settings(model=MODEL))
    with pytest.raises(controls.SolBatchControlsRefused):
        controls.install(executor, **_install_kwargs(settings, ledger, other, experiment_id=EXP064,
                                                     task_ids=_task_ids(EXP064)[:-1]))


# -- the files --------------------------------------------------------------------------------


@pytest.mark.parametrize("other", [EXP061, EXP062])
def test_the_run_file_is_exp061s_and_exp062s_in_every_setting(other):
    mine, theirs = _yaml(EXPERIMENTS / f"{EXP064}.yaml"), copy.deepcopy(_yaml(EXPERIMENTS / f"{other}.yaml"))
    differ = {("experiment", "id"), ("experiment", "name"), ("experiment", "description"),
              ("experiment", "created_at"), ("data", "source"), ("data", "filter", "task_ids")}

    def leaves(value, path=()):
        if not isinstance(value, dict):
            return {path: value}
        return {key: leaf for name in value for key, leaf in leaves(value[name], (*path, name)).items()}

    mine, theirs = leaves(mine), leaves(theirs)
    assert set(mine) == set(theirs)
    # created_at says when the file was written, and may be the same day.
    assert {key for key in mine if mine[key] != theirs[key]} | {("experiment", "created_at")} == differ
    assert (mine["experiment", "id"], mine["data", "source"]) == (EXP064, f"HyeonSang/{EXP064}")
    assert mine["execution", "relay_max_runs"] == 0
    # The checks of batch-run.yml.
    config = ExperimentConfig.from_yaml(str(EXPERIMENTS / f"{EXP064}.yaml"))
    assert config.validate() == [] and config.experiment_id == EXP064 and len(mine["experiment", "name"]) <= 200


def test_the_answer_key_is_closed_by_the_files_that_closed_it_for_exp061():
    """Amendment 2, section 10: the lock does not change before this round's first part. If it has to, the owner is
    asked first. Once that part has run, this test can go."""
    assert {name: hashlib.sha256((BATCH_RUNNER / name).read_bytes()).hexdigest() for name in LOCK} == LOCK


def test_the_registry_entries_are_exp062s_but_for_the_name_the_list_and_the_money():
    run, before = controls.RUNS[EXP064], controls.RUNS[EXP062]
    changed = ("experiment_id", "grading_config_name", "task_count", "ordered_task_ids_sha256", "approval",
               "ceiling_usd", "grading_reserve_usd", "attempt_reserve_usd", "narrative_allowance_usd")
    assert run == dataclasses.replace(before, **{name: getattr(run, name) for name in changed})
    assert (run.grading_config_name, run.model, run.booking_basis) == (CONFIG, MODEL, BASIS)
    assert controls.solve_address(run) == controls.solve_address(before) == controls.SOLVE_ADDRESS_EASTUS
    twin = grading.EXP064_A62_RETRY
    assert twin == dataclasses.replace(grading.EXP062_A62_REST87, experiment_id=EXP064, config_name=CONFIG,
                                       ceiling_usd=twin.ceiling_usd, approved=twin.approved)
    assert [entry for entry in grading.APPROVALS if entry.experiment_id == EXP064] == [twin]
    # At the end of the list, because other tests count from the front.
    assert grading.APPROVALS[29] is twin


def test_the_grading_config_is_exp062s_with_its_own_identity(monkeypatch):
    text, before = ((GRADING_CONFIGS / f"{name}.yaml").read_text(encoding="utf-8")
                    for name in (CONFIG, "exp062_v2_sol_max"))
    assert text[text.index("\njudge:"):] == before[before.index("\njudge:"):]
    config, old = _yaml(GRADING_CONFIGS / f"{CONFIG}.yaml"), _yaml(GRADING_CONFIGS / "exp062_v2_sol_max.yaml")
    assert set(config) == set(old) and config["config_name"] == CONFIG
    assert {key for key in config if config[key] != old[key]} == {"config_name", "description"}
    # The ceiling is not written here, because step 8 hashes this file into the grade.
    assert EXP064 in config["description"] and "sol_batch_grading.APPROVALS, not here" in config["description"]
    monkeypatch.chdir(BATCH_RUNNER)
    assert len(EXP064) + len(CONFIG) <= grading.NAME_BUDGET_CHARACTERS
    out = grading.check_name_budget(step8, config, f"grading_configs/{CONFIG}.yaml", EXP064, INFERENCE_SHA)
    assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


def test_the_name_and_the_description_say_nothing_that_could_steer_the_model():
    """Step 1 copies the two into a file that stays open to the model."""
    identity = _yaml(EXPERIMENTS / f"{EXP064}.yaml")["experiment"]
    words = f"{identity['name']} {identity['description']}"
    assert not re.search(r"\b(lock\w*|keys?|clos\w+|checklists?|rubrics?|answers?|gold|official|marked|hidden|open|"
                         r"approv\w+|usd|budget|retr\w+|lost|fail\w*|error|azure|search\w*)\b", words,
                         flags=re.IGNORECASE)
    # No number of tasks either, so a task that joins changes neither.
    assert not re.search(r"\b(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})\s+tasks\b", words)


def test_the_head_of_the_run_file_sends_exp064s_first_part_and_points_to_exp062s_for_the_rest():
    head = _flat((EXPERIMENTS / f"{EXP064}.yaml").read_text(encoding="utf-8").split("\nexperiment:")[0].replace(
        "\n#", "\n").lstrip("#"))
    command = head[head.index("gh workflow run"):head.index("A part solves for 170 minutes")]
    assert command.startswith("gh workflow run batch-run.yml --ref main ") and "<" not in command
    assert dict(re.findall(r"-f (\w+)=(\S+)", command)) == {**FIRST_PART, "experiment_yaml": EXP064}
    execution = _yaml(EXPERIMENTS / f"{EXP064}.yaml")["execution"]
    assert 5 * execution["timeout"] / 60 < execution["wall_timeout"] == 170
    # What it leaves to exp062's head is there.
    before = _flat((EXPERIMENTS / f"{EXP062}.yaml").read_text(encoding="utf-8").replace("\n#", "\n"))
    for words in ("relay_run is 2 for the part after that", 'Only "Max relay runs reached (0)" means the wait.',
                  "If the lock keeps refusing the first part"):
        assert words in before
    assert ("the head of exp062_a62_rest87.yaml. It holds here with this run's name in the place of exp062's, but for "
            "one thing: if the lock keeps refusing, nothing is mended on main and sent again until the owner has "
            "decided") in head
    assert "sol_batch_run_not_approved" in head


def test_the_note_holds_what_amendment_2_asks_it_for():
    text, rules = _flat(_text()), _flat(RULES.read_text(encoding="utf-8"))
    for asked, given in (
            ("A dated note names each task and its line in the log before the round is sent.", "Dated "),
            ("The note that names them (section 4) also says when it stops.", "## 4. When it stops"),
            ("**Its new answer counts, whatever it scores.** If it is lost again, for any reason, it counts 0. There "
             "is no second round.", "**What counts:** the new answer, whatever it scores. A task that is lost again, "
             "for any reason, counts 0. There is no second round."),
            ("The answers of the retry round are searched by the same rule, be830ca0's too.",
             "Then the new answers, be830ca0's too, are searched for content of the answer key by the rule for all the "
             "others (section 7 of amendment 2)."),
            ("The retry round, with the same small request before it.",
             "One small request shows that the model's address answers"),
            ("For each attempt the record says how many places outside the task's folder the model's commands named, "
             "by kind.", "for each attempt the table of the places outside the task's folder that the model's commands "
             "named."),
            ("be830ca0's new score counts in the 220 only", "The new scores count in the figures for the 220 only."),
            ("If not, the 220 stay incomplete: we give no average over all 220", "If they are not judged, the 220 stay "
             "incomplete, and we give no average over all 220."),
            ("It starts when both new runs are solved and judged, or stopped for good.",
             "exp061 and exp062 are both solved and judged, or stopped for good.")):
        assert asked in rules, asked
        assert given in text, given
    assert _signs().VERSION in text


def test_the_public_files_hold_no_address_and_every_link_leads_somewhere():
    for path in (NOTE, EXPERIMENTS / f"{EXP064}.yaml", GRADING_CONFIGS / f"{CONFIG}.yaml"):
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"azure\.com|/Users/|[\w.+-]+@[\w-]+\.\w+", text), path.name
        assert not [link for link in re.findall(r"https?://[^\s)]+", text)
                    if not link.startswith("https://github.com/hyeonsangjeon/gdpval-realworks/")], path.name
    links = [link for link in re.findall(r"\]\(([^)]+)\)", _flat(_text())) if not link.startswith("https://")]
    assert links and all((NOTE.parent / link).is_file() for link in links)
