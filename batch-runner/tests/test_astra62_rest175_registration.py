"""gpt-6.2-astra on the other 175 tasks: exp061_a62_rest88 and exp062_a62_rest87, registered on 2026-12-28.

The model solved 45 of the 220 tasks in exp060_a62_head45. These two runs solve the rest
(docs/astra62-preregistration-amendment-2.md). This file holds:

* the 175 tasks: the base corpus order without exp060's 45, split as gpt-6-astra's exp052 and exp053 split them, so that
  the three runs give each of the 220 tasks once;
* the two registry entries on both sides, and that the solve and the grade are refused before anything while there is
  no approval;
* the money, recomputed from exp060's committed records. While it is not in the registry it is held as the figures that
  the owner is asked for, and the gate is tried with them;
* the files: exp060's but for the fields named here, and names and descriptions that do not mention the answer key;
* what the head of each run file says about sending the parts and about red jobs, against the workflow's own steps;
* that the lock takes the work which a later part brings back.

``YES`` is the one switch. The change that records the owner's answer sets it, and the tests then ask for the approval.

Model-free and offline.
"""

from __future__ import annotations

import copy
import dataclasses
import json
import math
import re
import shutil
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest

import sol_batch_controls as controls
import sol_batch_grading as grading
import solver_key_lock
import step8_grade as step8

from .test_a_relay_leg_runs_the_source_it_started_with import _contract
from .test_astra62_batch_profile import pin_the_fixture_host
from .test_astra62_head45_registration import (
    FIRST, FIRST_RUN_ID, READ, RESTORE, SAVE, SEND, SOURCE_SHA, STATUS, _Part,
)
from .test_astra_220_registration import _base_order
from .test_astra_panel_registration import (
    BATCH_RUNNER, EXPERIMENTS, GRADES, GRADING_CONFIGS, INFERENCE_SHA, REPO_ROOT, _install, _never, _newline_sha,
    _preflight_argv, _task_ids, _withdrawn, _yaml,
)
from .test_audio_sample_registration import _audio_files, _catalog, _up5, offline  # noqa: F401 - offline is a fixture
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)
from .test_solver_key_lock import CHECKLIST, FACTS, SEALED, _job, _list, _lock, _zip_bytes

D = Decimal
MODEL, BASIS = "gpt-6.2-astra", "astra62_list_20261222"
EXP048, EXP050, EXP052, EXP053 = "exp048_astra_head20", "exp050_astra_ext25", "exp052_astra_rest88", "exp053_astra_rest87"
EXP060, EXP061, EXP062 = "exp060_a62_head45", "exp061_a62_rest88", "exp062_a62_rest87"
RUNS = (EXP061, EXP062)
#: The owner's yes as (date, time, words), or None while the runs are registered and not approved.
YES: tuple[str, str, str] | None = ("2026-12-27", "15:12 UTC", "보내")


@dataclasses.dataclass(frozen=True)
class Part:
    """What is fixed for one of the two runs."""

    config: str
    twin: str                # gpt-6-astra's run on the same tasks
    which: str
    tasks: int
    items: int               # checklist items
    ordered: str
    newline: str
    caps: tuple[str, ...]    # ceiling, solve budget, grading reserve, attempt reserve, admission line
    figures: tuple[str, ...]  # solve with its margin, the sum for the solve, grading: to the cent
    legs: int                # how many parts gpt-6-astra took


PARTS = {
    EXP061: Part("exp061_v2_sol_max", EXP052, "first 88", 88, 4240,
                 "08d42dd64c2bde9d96dc6c12c2edde23a89bde86186d7ca2ffdb2f8b08fac442",
                 "8c3705b8cc3b07735a5a7aac426d90d96002f4175d0e0264a75f0730d9de7e1f",
                 ("755", "515", "240", "48", "467"), ("321.97", "513.97", "237.15"), 7),
    EXP062: Part("exp062_v2_sol_max", EXP053, "last 87", 87, 4046,
                 "d1be17dce4912ce6574775f0c0d00ad957a3d64f3a0de4d93010598a3ac32c31",
                 "923a016b255eaa24c8677627268be496ee72890226bd55a4419b0ebb80b8e396",
                 ("745", "515", "230", "48", "467"), ("318.31", "510.31", "226.39"), 6),
}
#: What the owner is asked for, for all that is left of the model's 220.
TOTAL = D("1500")
TWINS = {EXP061: grading.EXP061_A62_REST88, EXP062: grading.EXP062_A62_REST87}
DOC = REPO_ROOT / "docs/astra62-preregistration-amendment-2.md"
RECORDS = BATCH_RUNNER / "docs/run_records"
HEAD45 = RECORDS / "astra62_head45_readout_20261224"
WORKFLOW = REPO_ROOT / ".github/workflows/batch-run.yml"
#: exp060's grade by its grader source, so that a later regrade does not move the test.
EXP060_GRADE_SOURCE = "071963eaba940b21"
both = pytest.mark.parametrize("run", RUNS)


def _head(run: str) -> str:
    """The run file's comment block on one line."""
    text = (EXPERIMENTS / f"{run}.yaml").read_text(encoding="utf-8").split("\nexperiment:")[0]
    return " ".join(text.replace("\n#", "\n").lstrip("#").split())


# -- the tasks --------------------------------------------------------------------------------


def test_the_two_lists_and_exp060s_give_each_of_the_220_tasks_once():
    order, done = _base_order(), _task_ids(EXP060)
    rest = [task for task in order if task not in set(done)]
    assert (len(done), len(rest)) == (45, 175)
    assert _task_ids(EXP061) == rest[:88] == _task_ids(EXP052)
    assert _task_ids(EXP062) == rest[88:] == _task_ids(EXP053)
    every = [task for run in (EXP060, *RUNS) for task in _task_ids(run)]
    assert len(every) == len(set(every)) == 220 and set(every) == set(order)


@both
def test_each_list_has_the_digests_and_the_items_that_are_fixed_here(run):
    part, tasks, catalog = PARTS[run], _task_ids(run), _catalog()
    entry = controls.RUNS[run]
    assert len(tasks) == part.tasks == entry.task_count
    assert controls.ordered_task_ids_sha256(tasks) == part.ordered == entry.ordered_task_ids_sha256
    assert part.ordered == controls.RUNS[part.twin].ordered_task_ids_sha256
    assert _newline_sha(tasks) == part.newline
    assert sum(catalog[task]["rubric_item_count"] for task in tasks) == part.items
    # The model hears nothing. Three of the tasks come with sound files, all in exp061's list.
    assert [task[:8] for task in tasks if _audio_files(catalog[task])] == (
        ["38889c3b", "ff85ee58", "75401f7c"] if run == EXP061 else [])


# -- the registry entries ---------------------------------------------------------------------


def _money(run: str) -> dict[str, Decimal]:
    """The money fields of the run's entry as the owner is asked for them."""
    ceiling, _budget, reserve, attempt, _line = map(D, PARTS[run].caps)
    return dict(ceiling_usd=ceiling, grading_reserve_usd=reserve, attempt_reserve_usd=attempt,
                narrative_allowance_usd=D("2.00"))


def _approval(run: str) -> tuple[str | None, str | None]:
    """The approval as each side has to hold it."""
    if YES is None:
        return None, None
    (date, at, words), part = YES, PARTS[run]
    ceiling, budget, reserve, _attempt, _line = part.caps
    return (f'owner {date} ("{words}", {at}: the other 175 of the 220 tasks on {MODEL} with one retry round, USD 1,500'
            f" for all of it; this is the {part.which}, USD {ceiling} = {budget} solve + {reserve} grading)",
            f'{date} owner ("{words}", {at}): the other 175 of the 220 tasks on {MODEL} with one retry round, USD 1,500'
            f" for all of it; solve the {part.which} and grade them, USD {ceiling} for the solve and its grade together")


@both
def test_each_run_is_registered_exactly_on_both_sides(run):
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    part, entry, twin = PARTS[run], controls.RUNS[run], TWINS[run]
    solve, grade = _approval(run)
    # Every other field at its default: its profile's catalog, no preprocessor, no notes and no earlier spend.
    assert entry == controls.SolRun(
        experiment_id=run, grading_config_name=part.config, task_count=part.tasks, ordered_task_ids_sha256=part.ordered,
        approval=solve, booking_basis=BASIS, model=MODEL, **(_money(run) if YES else {}))
    assert dataclasses.asdict(twin) == {
        **dataclasses.asdict(grading.EXP060_A62_HEAD45), "experiment_id": run, "config_name": part.config,
        "ceiling_usd": D(part.caps[0]) if YES else None, "approved": grade}
    assert [other for other in grading.APPROVALS
            if other.experiment_id == run and other not in grading.REPAIR] == [twin]
    # At the end of the list, because other tests count from the front.
    assert grading.APPROVALS[27:29] == (TWINS[EXP061], TWINS[EXP062])
    assert controls.solve_address(entry) == controls.SOLVE_ADDRESS_EASTUS


def test_a_placeholder_is_never_taken_for_an_approval():
    """Both states are whole: nothing approved anywhere, or a dated answer everywhere."""
    places = [controls.RUNS[run].approval for run in RUNS] + [TWINS[run].approved for run in RUNS]
    heads = [_head(run) for run in RUNS]
    if YES is None:
        assert places == [None] * 4
        for run, head in zip(RUNS, heads):
            assert "# Approved: not yet\n" in (EXPERIMENTS / f"{run}.yaml").read_text(encoding="utf-8")
            assert "Money (asked for, not approved)" in head and "The owner is asked for USD 1,500 for all" in head
        return
    date, at, words = YES
    assert re.fullmatch(r"202[67]-\d\d-\d\d", date) and re.fullmatch(r"\d\d:\d\d UTC", at)
    assert words and words == words.strip()
    for text in [*places, *heads]:
        assert date in text and at in text and f'"{words}"' in text and not re.search(r"<(DATE|TIME|ANSWER)", text)
    for head in heads:
        assert f"Approved {date}" in head and f"Money (approved {date})" in head and "not yet" not in head
        assert "not approved" not in head


@both
def test_without_an_approval_the_solve_and_the_grade_are_refused_before_anything(run, tmp_path, monkeypatch, capsys):
    if YES is not None:
        _withdrawn(monkeypatch, run)
        monkeypatch.setattr(grading, "APPROVALS", tuple(
            dataclasses.replace(entry, approved=None, ceiling_usd=None) if entry.experiment_id == run else entry
            for entry in grading.APPROVALS))
        assert grading.approval_problems() == []
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, run)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch", "preflight"):
        monkeypatch.setattr(grading, name, _never(name))
    assert grading.main(_preflight_argv(run, PARTS[run].config)) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED
    assert "registered but not approved for spending" in refusal["detail"]


@pytest.fixture
def with_the_money(monkeypatch):
    """Both registries as the owner's yes leaves them: in this test only while there is none."""
    if YES is None:
        monkeypatch.setattr(controls, "RUNS", MappingProxyType({
            name: dataclasses.replace(entry, approval="a test's stand-in", **_money(name)) if name in RUNS else entry
            for name, entry in controls.RUNS.items()}))
        monkeypatch.setattr(grading, "APPROVALS", tuple(
            dataclasses.replace(entry, approved="a test's stand-in", ceiling_usd=D(PARTS[entry.experiment_id].caps[0]))
            if entry.experiment_id in RUNS else entry for entry in grading.APPROVALS))
    assert controls.registry_problems() == [] and grading.approval_problems() == []


@both
def test_with_the_approval_the_solve_and_the_grade_get_past_that_check(run, tmp_path, monkeypatch, with_the_money):
    # These bare settings are not the provider settings, so install() still stops before it makes anything.
    prepared = _prepared(tmp_path)
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(SimpleNamespace(runner=object()), tmp_path, run)
    assert list(tmp_path.iterdir()) == [prepared]
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))
    monkeypatch.setattr(grading, "preflight", _never("the preflight itself"))
    with pytest.raises(AssertionError, match="the preflight itself"):
        grading.main(_preflight_argv(run, PARTS[run].config))
    # Neither run is graded by the other's config, nor by exp060's.
    for config in {PARTS[other].config for other in RUNS if other != run} | {"exp060_v2_sol_max"}:
        with pytest.raises(grading.CombinedUsdRefused, match="only grade each other"):
            grading.approval_for(run, f"grading_configs/{config}.yaml")


# -- the money --------------------------------------------------------------------------------


def _booked(run: str) -> Decimal:
    """What the judge's work on this run booked, over all chunks of its grade."""
    spent = D(0)
    paths = sorted((GRADES / "_combined_usd" / run).glob("run-*.combined_usd.jsonl"))
    for path in paths:
        events = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
        opened, closed = events[0], events[-1]
        assert (opened["event"], closed["event"], closed["pending_usd"]) == ("open", "close", "0.00000000")
        # Each chunk starts from what the ones before it booked. Exit 7 asks for another chunk.
        assert D(opened["prior_grading_usd"]) == spent and closed["step8_exit"] == (0 if path == paths[-1] else 7)
        spent += D(closed["spent_usd"])
    return spent


def _judged_items(run: str, source: str = "*") -> int:
    """The checklist items of the tasks that the judge was asked about."""
    (path,) = GRADES.glob(f"{run}__judge_gpt-5_6-sol__*__src_{source}__v2.2.json")
    catalog, rows = _catalog(), json.loads(path.read_text(encoding="utf-8"))["tasks"]
    assert [row["task_id"] for row in rows] == _task_ids(run)
    return sum(catalog[row["task_id"]]["rubric_item_count"] for row in rows if row["judge_call_count"])


def _solved() -> tuple[Decimal, list[int]]:
    """exp060's booked solve, and how many attempts each of its parts made."""
    parts = [json.loads(path.read_text(encoding="utf-8"))
             for path in sorted((HEAD45 / "controls_records").glob(f"{EXP060}.run-*.json"))]
    rows = [row for part in parts for row in part["attempts"]]
    assert [row["task_id"] for row in rows] == _task_ids(EXP060)
    booked = sum(D(row["booked_usd"]) for row in rows)
    assert booked == D(parts[-1]["summary"]["solve_spend_usd"])
    return booked, [len(part["attempts"]) for part in parts]


@both
def test_the_figures_follow_from_exp060s_committed_records(run):
    part, (solved, _parts) = PARTS[run], _solved()
    graded, judged = _booked(EXP060), _judged_items(EXP060, EXP060_GRADE_SOURCE)
    assert (solved, graded, judged) == (D("131.71314072"), D("114.35869050"), 2062)
    ceiling, budget, reserve, attempt, line = map(D, part.caps)
    # An attempt without tokens books the attempt reserve, and there is room for three of them.
    assert controls.PROFILES[MODEL].solve_bases[BASIS].attempt_reserve_usd == attempt == 48
    solve = solved / 45 * part.tasks * D("1.25")
    grade = graded / judged * part.items + D("2.00")
    assert (budget, reserve) == (_up5(solve + 3 * attempt + attempt), _up5(grade))
    assert (ceiling, line) == (budget + reserve, budget - attempt)
    assert solve + 3 * attempt <= line
    assert tuple(str(round(figure, 2)) for figure in (solve, solve + 4 * attempt, grade)) == part.figures
    assert (round(solved, 2), round(solved / 45, 2), round(graded, 2), round(graded / judged, 4)) == (
        D("131.71"), D("2.93"), D("114.36"), D("0.0555"))
    # The words of the run file.
    head = _head(run)
    for phrase in (
            f"131.71 booked for 45 tasks = 2.93 per task, x {part.tasks} tasks x 1.25 for tasks that need more = "
            f"{part.figures[0]}. Plus 144 for three attempts",
            f"held back for the attempt that is running = {part.figures[1]}, so {budget}.",
            f"114.36 booked for the 2,062 checklist items judged = 0.0555 per item, x {part.items:,} items + the 2.00 "
            f"narrative = {part.figures[2]}, so {reserve}.",
            f"USD {ceiling} = {budget} solve + {reserve} grading. Attempts start while booked solve spend <= {line}."):
        assert phrase in head, phrase


@both
def test_the_grade_needs_no_margin(run):
    """An item cost less to judge on these tasks than on the 45, for the one model that has been judged on both."""
    items = {name: _judged_items(name) for name in (EXP048, EXP050, PARTS[run].twin)}
    before = (_booked(EXP048) + _booked(EXP050)) / (items[EXP048] + items[EXP050])
    less = 1 - _booked(PARTS[run].twin) / items[PARTS[run].twin] / before
    share, words = {EXP061: (D("0.24"), "a quarter"), EXP062: (D("0.30"), "30%")}[run]
    assert round(less, 2) == share
    assert (f"gpt-6-astra's answers to these {PARTS[run].tasks} tasks cost about {words} less per item to judge than its "
            "answers to exp060's 45") in _head(run)


def test_the_two_ceilings_are_the_whole_of_what_is_asked_for():
    """So the retry round gets what the two runs leave, and no figure of its own is promised."""
    assert sum(D(PARTS[run].caps[0]) for run in RUNS) == TOTAL
    for run in RUNS:
        assert re.search(r"USD 1,500 for all that is left of the model's 220: the solves and the grades of exp061 and "
                         r"exp062,( and)? one retry round[,.]", _head(run))
        # No earlier run of the same tasks is counted in.
        assert (controls.RUNS[run].prior_lineage_spend_usd, dict(controls.RUNS[run].lost_booking_usd)) == (0, {})


@both
def test_attempts_start_through_the_line_and_a_refusal_of_everything_books_480(
        run, tmp_path, monkeypatch, unit_runner, ledgers, with_the_money):
    pin_the_fixture_host(monkeypatch)
    entry, ledger = controls.RUNS[run], ledgers()
    executor, settings = _executor(ledger, _settings(model=MODEL))
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=run,
                                                           task_ids=_task_ids(run)))
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    assert header["requested"] == {"model": MODEL, "reasoning_effort": "max", "model_context_window": 1_000_000}
    assert header["catalog"]["slugs"] == [MODEL]
    assert [header["usd"][key] for key in ("ceiling", "solve_budget", "grading_reserve", "attempt_reserve",
                                           "admit_while_spend_at_most")] == [
        f"{value}.00000000" for value in PARTS[run].caps]
    for spent, refusal in ((entry.admit_while_at_most_usd, None),
                           (entry.admit_while_at_most_usd + D("0.00000001"), controls.USD_CEILING_REACHED)):
        session.seed_usd = spent
        assert session.admit("t")[0] == refusal
    # Every attempt refused by Azure books 48: how many start.
    starts = 0
    while True:
        session.seed_usd = 48 * D(starts)
        if session.admit("t")[0] is not None:
            break
        starts += 1
    assert (starts, 48 * starts) == (10, 480)
    assert "If Azure refused every request, ten attempts would start and book 480." in _head(run)


# -- the files --------------------------------------------------------------------------------


@both
def test_the_run_file_is_exp060s_but_for_the_fields_named_here(run):
    mine, expected = _yaml(EXPERIMENTS / f"{run}.yaml"), copy.deepcopy(_yaml(EXPERIMENTS / f"{EXP060}.yaml"))
    expected["data"]["source"] = f"HyeonSang/{run}"
    expected["data"]["filter"]["task_ids"] = _task_ids(PARTS[run].twin)
    # Against gpt-6-astra's run of the same tasks, as exp060's list is against exp048 and exp050.
    expected["control"]["changed"] = ["model", "azure_region", "answer_key_access"]
    identity, old = mine.pop("experiment"), expected.pop("experiment")
    assert mine == expected
    assert set(identity) == set(old)
    assert (identity["id"], identity["author"], identity["created_at"]) == (run, old["author"], "2026-12-28")
    assert mine["execution"]["relay_max_runs"] == 0


@both
def test_the_name_and_the_description_are_neutral(run):
    """Step 1 copies the two into a file that stays open to the model. Nothing else of the run file gets there."""
    identity = _yaml(EXPERIMENTS / f"{run}.yaml")["experiment"]
    words = f"{identity['name']} {identity['description']}"
    assert not re.search(r"\b(lock\w*|keys?|clos\w+|checklists?|rubrics?|answers?|gold|official|marked|hidden|open|"
                         r"approv\w+|usd|budget|retry|second try|search\w*)\b", words, flags=re.IGNORECASE)
    assert f"gpt-6.2-astra on the {PARTS[run].which} of the other 175 tasks" in identity["name"]
    other = next(name for name in RUNS if name != run)
    assert f"With exp060 and {other} it covers all 220 tasks." in identity["description"]
    step1 = (BATCH_RUNNER / "step1_prepare_tasks.py").read_text(encoding="utf-8")
    assert '"experiment_name": config.name' in step1 and '"description": config.description' in step1
    assert "neither of them mentions the answer key" in _head(run)


@both
def test_the_grading_config_is_exp060s_with_its_own_identity(run, monkeypatch):
    name = PARTS[run].config
    text, exp060 = ((GRADING_CONFIGS / f"{config}.yaml").read_text(encoding="utf-8")
                    for config in (name, "exp060_v2_sol_max"))
    assert text[text.index("\njudge:"):] == exp060[exp060.index("\njudge:"):]
    config, old = _yaml(GRADING_CONFIGS / f"{name}.yaml"), _yaml(GRADING_CONFIGS / "exp060_v2_sol_max.yaml")
    assert set(config) == set(old)
    assert {key for key in config if config[key] != old[key]} == {"config_name", "description"}
    assert config["config_name"] == name == controls.RUNS[run].grading_config_name
    # The approval is not written here: step 8 hashes this file into the grade.
    assert run in config["description"] and "sol_batch_grading.APPROVALS, not here" in config["description"]
    monkeypatch.chdir(BATCH_RUNNER)
    assert len(run) + len(name) <= grading.NAME_BUDGET_CHARACTERS
    out = grading.check_name_budget(step8, config, f"grading_configs/{name}.yaml", run, INFERENCE_SHA)
    assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


@both
def test_the_public_files_name_no_address_and_no_private_place(run):
    for path in (EXPERIMENTS / f"{run}.yaml", GRADING_CONFIGS / f"{PARTS[run].config}.yaml"):
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"https?://|azure\.com|/Users/|@", text), path.name


# -- how the parts are sent, and what a red job means -----------------------------------------


def _command(run: str) -> dict[str, str]:
    """The inputs of the command in the run file's head, with the first part's run id and commit filled in."""
    head = _head(run)
    command = head[head.index("gh workflow run"):head.index("relay_run is 2 for the part after that")]
    command = command.replace("<GitHub run id of the first part>", FIRST_RUN_ID)
    command = command.replace("<the commit the first part ran on>", SOURCE_SHA)
    assert command.startswith("gh workflow run batch-run.yml --ref main ") and "<" not in command
    return dict(re.findall(r"-f (\w+)=(\S+)", command))


@both
def test_a_part_saves_its_work_and_stops_and_the_command_in_the_head_picks_it_up(run, tmp_path, monkeypatch):
    hub, tasks = tmp_path / "hub", _task_ids(run)
    hub.mkdir()
    first = _Part(tmp_path / "first", hub, FIRST_RUN_ID, experiment_yaml=run, **FIRST)
    assert first.step(READ).returncode == 0
    assert {key: first.known[f"steps.read_config.outputs.{key}"]
            for key in ("relay_max_runs", "wall_timeout", "source_repo", "uses_codex_foundry")} == {
        "relay_max_runs": "0", "wall_timeout": "170", "source_repo": f"HyeonSang/{run}", "uses_codex_foundry": "true"}
    assert first.solve(monkeypatch, tasks, done=15) == 42 and first.step(STATUS).returncode == 0
    saved, stopped = first.step(SAVE), first.step(SEND)
    assert saved.returncode == 0, saved.stderr
    # Red, and nothing sent.
    assert (stopped.returncode, stopped.stdout.strip(), first.sent()) == (
        1, "Max relay runs reached (0). Manual intervention needed.", [])
    inputs = _command(run)
    assert inputs == {**FIRST, "experiment_yaml": run, "relay_run": "1", "relay_lineage_id": f"{run}:{FIRST_RUN_ID}:1",
                      "source_sha": SOURCE_SHA}
    assert "The first part is the same command without relay_run, relay_lineage_id and source_sha." in _head(run)
    second = _Part(tmp_path / "second", hub, "51200000001", **inputs)
    restored = [second.step(name) for name in (READ, RESTORE)]
    assert [step.returncode for step in restored] == [0, 0], restored[-1].stderr
    assert second.progress.read_bytes() == first.progress.read_bytes()
    # The workflow takes up to ten more parts, and the head says so.
    given = {name.upper(): second.known[f"inputs.{name}"] for name in (
        "wall_timeout", "relay_run", "relay_lineage_id", "source_sha", "sandbox_image_digest", "placement_attempt")}
    assert [_contract(tmp_path, **{**given, "RELAY_RUN": str(number)}).returncode for number in (1, 2, 10)] == [0] * 3
    (contract,) = [step["run"] for step in _yaml(WORKFLOW)["jobs"]["inspect-mode"]["steps"]
                   if step.get("name") == "Verify dispatch contract"]
    assert "(( 10#$RELAY_RUN <= 10 ))" in contract
    assert "relay_run is 2 for the part after that, and so on, up to 10." in _head(run)


@both
def test_what_the_head_says_of_a_red_job_is_how_the_workflow_works(run, tmp_path):
    head, steps = _head(run), _yaml(WORKFLOW)["jobs"]["batch-run"]["steps"]
    order = [step["name"] for step in steps]
    # In this order: outside Azure, the two steps of the lock, the solve, the saved work, the wait.
    named = ("Refuse a runner outside Azure", "Answer key: close everything a solve does not need",
             "Answer key: refuse to continue if a model command can read any of it",
             "Step 2a: Run inference (condition_a)", SAVE, SEND)
    assert sorted(map(order.index, named)) == [order.index(name) for name in named] and order.index(named[0]) == 0
    for name in named:
        assert f'"{name}"' in head, name
    # A stop at the lock's two steps ends the job there, before step 2a.
    assert not any("continue-on-error" in steps[order.index(name)] for name in named[1:3])
    # In step 2a the lock's own check stands before the solve, and ends the step.
    script = steps[order.index(named[3])]["run"]
    check = "python3 solver_key_lock.py require || exit 1"
    assert script.index(check) < script.index("bash step2_run_inference.sh")
    assert '[key-lock] {options.command} stopped: {refusal}' in Path(solver_key_lock.__file__).read_text(encoding="utf-8")
    assert '"[key-lock] require stopped" and has no "[sol-batch]" line: it spent nothing.' in head
    # That does not end the job. The step that looks for the exit code finds none, and is the red one.
    assert steps[order.index(named[3])]["continue-on-error"] is True
    part = _Part(tmp_path / "part", tmp_path / "hub", FIRST_RUN_ID, experiment_yaml=run, **FIRST)
    part.known["steps.step2a.outputs.exit_code"] = ""
    assert part.step(STATUS).returncode == 1 and f'The red step is "{STATUS}"' in head
    # Outside Azure, a job of its own sends the same part again. Red means that it did not: 20 times, or a fault.
    again = _yaml(WORKFLOW)["jobs"]["placement-reroll"]
    assert "needs.batch-run.outputs.placement == 'off-azure'" in again["if"]
    assert "gh workflow run batch-run.yml" in again["steps"][0]["run"] and "exit 1" in again["steps"][0]["run"]
    assert 'in its job "placement-reroll". Send nothing. If that job is red as well, it has not' in head
    # First of all: is the next run there already?
    look = "look first whether the next run is already queued or running."
    assert head.index(look) < head.index(f'It stopped at "{named[0]}"') and "gh run list --workflow batch-run.yml" in head
    assert head.count("The same part may be sent again.") == 2
    assert "Anything else: what it spent may be in no total. Nothing is sent until the owner has decided." in head


@both
def test_a_repair_of_the_lock_reaches_a_first_part_only(run):
    head, steps = _head(run), {step["name"]: step for step in _yaml(WORKFLOW)["jobs"]["batch-run"]["steps"]}
    # Every later part gets the first part's batch-runner/, and the lock lies in it.
    pin = steps["Pin pipeline source to the first leg"]
    assert pin["if"] == "inputs.relay_run > 0" and 'git checkout "$SOURCE_SHA_INPUT" -- batch-runner' in pin["run"]
    assert Path(solver_key_lock.__file__).resolve().parent == BATCH_RUNNER
    assert "a repair on main cannot reach this run, and the run cannot go on." in head
    assert f'what the parts have booked into RUNS["{run}"].prior_lineage_spend_usd' in head
    assert "It needs the owner's yes" in head
    exp036 = (EXPERIMENTS / "exp036_sol_fixed5.yaml").read_text(encoding="utf-8")
    assert "prior_lineage_spend_usd" in exp036 and 'exp036_sol_fixed5.yaml, "Relay legs", says how much.' in head
    assert "# Relay legs" in exp036 and "plus attempt_reserve_usd (51.00)" in exp036
    assert f"Its attempt reserve of 51.00 is {PARTS[run].caps[3]} here." in head
    assert "so that the 175 tasks have one setup." in head


@both
def test_the_work_a_later_part_brings_back_does_not_stop_it_at_the_lock(run, tmp_path, monkeypatch):
    """No later part has run behind the lock on GitHub yet, and one that the lock refuses cannot be mended.

    The workflow's own steps save and restore here. Then the lock closes a machine like a hosted one that holds the
    restored work, and searches every file that it left open. Root and the sandbox are not in this test.
    """
    hub, tasks = tmp_path / "hub", _task_ids(run)
    hub.mkdir()
    first = _Part(tmp_path / "first", hub, FIRST_RUN_ID, experiment_yaml=run, **FIRST)
    assert first.step(READ).returncode == 0 and first.solve(monkeypatch, tasks, done=3) == 42
    # An answer with a sentence of a checklist, and two that the search cannot open.
    for task, content in zip(tasks, (CHECKLIST.encode(), SEALED, _zip_bytes("a.pack", b"PACK\0\0\0\2" + b"\0" * 40))):
        (first.workspace / f"upload/deliverable_files/{task}/answer.txt").write_bytes(content)
    assert [first.step(name).returncode for name in (STATUS, SAVE)] == [0, 0]
    second = _Part(tmp_path / "second", hub, "51200000001", **_command(run))
    assert [second.step(name).returncode for name in (READ, RESTORE)] == [0, 0]

    job = _job(tmp_path)
    workspace = job["checkout"] / "batch-runner/workspace"
    shutil.copytree(second.workspace, workspace, dirs_exist_ok=True)
    public = _lock(job, tmp_path)
    closed = {Path(place["path"]) for place in public["places"]}
    left_open = {path for path in job["home"].rglob("*") if path.is_file() and not closed & {path, *path.parents}}
    brought_back = {workspace / path.relative_to(second.workspace)
                    for path in second.workspace.rglob("*") if path.is_file()}
    assert len(brought_back) == 6 and brought_back <= left_open
    _list(job["runner_temp"] / solver_key_lock.EXCHANGE_NAME, *left_open)
    found = solver_key_lock.search_listing(runner_temp=job["runner_temp"], state=tmp_path / "state", workers=1,
                                           system=-1)
    assert (found["own_answers_with_shared_text"], found["not_opened"]["own_answers"]) == (1, 2)
    assert solver_key_lock.reasons_to_stop(public, {**FACTS, "locked_tried": len(closed)}, found, sandboxed=True) == []


def test_exp062s_solve_waits_for_the_end_of_exp061s():
    assert "It is sent only after exp061's solve has ended, because both use the one deployment" in _head(EXP062)
    assert "It is sent when no other solve of gpt-6.2-astra is under way." in _head(EXP061)


@both
def test_eleven_parts_cover_the_work(run):
    part, head = PARTS[run], _head(run)
    rows = json.loads((HEAD45 / f"stage_readouts/{EXP060}.readout.json").read_text(encoding="utf-8"))["tasks"]
    minutes = sum(row["solve_seconds"] for row in rows) / 60 / 45
    judged = [row for row in rows if row["cause"] == "judged"]
    per_item = sum(row["grading_seconds"] for row in judged) / sum(row["items"] for row in judged)
    hours = part.items * per_item / 3600
    assert (f"{minutes:.1f}", f"{per_item:.1f}", math.ceil(part.tasks * minutes / 170)) == ("11.2", "17.1", 6)
    names = {6: "six", 7: "seven"}
    taken = len(list((RECORDS / "astra220_readout_20261224/controls_records").glob(f"{part.twin}.run-*.json")))
    assert taken == part.legs
    assert f"gpt-6-astra took {names[taken]} parts for these {part.tasks} tasks." in head
    assert "gpt-6.2-astra took 11.2 minutes per attempt in exp060. At that pace they take six." in head
    assert "Eleven parts are the most the workflow accepts, 1,870 minutes, enough for 21 minutes per task." in head
    assert 11 * 170 == 1870 and math.floor(1870 / part.tasks) == 21
    assert f"{part.items:,} checklist items at exp060's 17.1 s per item are about {hours:.0f} hours, four chunks" in head
    assert math.ceil(hours * 60 / 338) == 4


# -- the document -----------------------------------------------------------------------------


@pytest.mark.skipif(not DOC.exists(), reason=f"{DOC.name} is not written yet: it fixes the rules for these two runs")
def test_the_amendment_names_the_same_runs_lists_and_figures():
    text = DOC.read_text(encoding="utf-8")
    flat = " ".join(text.split())
    for run, part in PARTS.items():
        ceiling, _budget, _reserve, _attempt, _line = part.caps
        for phrase in (run, part.ordered, f"{part.items:,}", ceiling):
            assert phrase in flat, (run, phrase)
    assert "1,500" in flat
    # scripts/compare_runs.py reads a run's tasks from the lines that hold an id and nothing else.
    listed = re.findall(r"^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$", text, flags=re.MULTILINE)
    assert listed == _task_ids(EXP061) + _task_ids(EXP062)
    assert not re.search(r"azure\.com|/Users/", text)
    if YES is not None:
        assert YES[2] in flat and YES[0] in flat
