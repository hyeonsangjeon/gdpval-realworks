"""scripts/compose_full220.py: one dashboard entry from the names of the runs that solved a model's 220.

Offline and model-free. Sol's published composite (exp042) comes out byte for
byte from its four run names alone, and so does every other committed
composite from its own. The rest is held on a made-up gpt-6-astra 220
(``astra220_tree.py``: the registered task lists, filled from Sol's rows): what
the entry says, and every set of runs the builder must refuse.
"""
from __future__ import annotations

import dataclasses
import json
import shutil
from pathlib import Path

import pytest

import astra220_tree as tree
from test_compose_sol220_report import compose as sol

REPO_ROOT = Path(__file__).resolve().parents[2]
builder = sol.FULL220
SOL = builder.Composition("exp042_sol_full220", ("exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97"),
                          "exp041_sol_retry10", tree.SOL_RECORD, builder="scripts/compose_sol220_report.py")
ASTRA = builder.Composition(tree.COMPOSED_ID, tree.FIRST, tree.RETRY, tree.RECORD)
RETRIED = ["be830ca0", "61f546a8", "99ac6944", "24d1e93f"]


@pytest.fixture(scope="module")
def made(tmp_path_factory) -> Path:
    """The made-up 220 with its two readouts. Tests that change it take a copy (``changed``)."""
    root = tree.build(tmp_path_factory.mktemp("astra220"), builder)
    with pytest.MonkeyPatch.context() as monkeypatch:
        tree.register(monkeypatch, builder, tree.retried_tasks(tree.LOST))
        tree.write_readouts(root, builder)
    return root


@pytest.fixture(autouse=True)
def registered(monkeypatch):
    tree.register(monkeypatch, builder, tree.retried_tasks(tree.LOST))


@pytest.fixture
def changed(made, tmp_path) -> Path:
    root = tmp_path / "tree"
    shutil.copytree(made, root, symlinks=True)
    return root


@pytest.fixture(scope="module")
def entry(made) -> tuple[dict, dict]:
    with pytest.MonkeyPatch.context() as monkeypatch:
        tree.register(monkeypatch, builder, tree.retried_tasks(tree.LOST))
        payload, spec = builder.compose(ASTRA, made)
    return json.loads(payload), json.loads(spec)


def edit(path: Path, change) -> None:
    value = json.loads(path.read_text(encoding="utf-8"))
    change(value)
    tree.write_json(path, value)


def grade(root: Path, run: str) -> Path:
    return root / "data/grades" / tree.grade_name(run)


def refusal(root: Path, composition=ASTRA) -> str:
    with pytest.raises(SystemExit) as refused:
        builder.compose(composition, root)
    return str(refused.value)


# -- published composites ----------------------------------------------------------


def test_sols_published_composite_comes_out_byte_for_byte_from_its_run_names():
    # No pin, no name and no text of exp042's is handed over: four run names, its record and its builder's path.
    payload, spec = builder.compose(SOL, REPO_ROOT)
    assert payload == (REPO_ROOT / SOL.payload).read_bytes()
    assert spec == (REPO_ROOT / SOL.grade_spec).read_bytes()


def test_every_committed_composite_is_rebuilt_from_its_own_run_names(monkeypatch, capsys):
    monkeypatch.undo()  # with the registry as it is: a published entry's retry run is registered, not made up
    specs = sorted((REPO_ROOT / builder.SPECS).glob("*.json"))
    assert (REPO_ROOT / SOL.grade_spec) in specs
    assert builder.committed(REPO_ROOT / SOL.grade_spec) == SOL
    assert builder.main(["--check"]) == 0
    assert capsys.readouterr().out.count("= ") == 2 * len(specs)


def test_a_committed_composite_that_was_edited_fails_the_check(made, tmp_path, capsys):
    root = tmp_path / "tree"
    shutil.copytree(made, root, symlinks=True)
    payload, spec = builder.compose(ASTRA, root)
    (root / ASTRA.grade_spec).write_bytes(spec)
    (root / ASTRA.payload).parent.mkdir(parents=True)
    (root / ASTRA.payload).write_bytes(payload)
    assert builder.main([ASTRA.composed_id, "--check", "--repo-root", str(root)]) == 0
    edit(root / ASTRA.payload, lambda value: value["summary"].update(success_count=220))
    assert builder.main([ASTRA.composed_id, "--check", "--repo-root", str(root)]) == 1
    assert "differs from a rebuild: first at .summary.success_count" in capsys.readouterr().err


# -- the made-up gpt-6-astra 220 ---------------------------------------------------


def test_the_entry_names_its_runs_and_where_each_score_comes_from(entry):
    payload, spec = entry
    meta, composition = payload["meta"], payload["meta"]["composition"]
    assert meta["experiment_id"] == spec["id"] == spec["experiment_id"] == "exp059_astra_full220"
    assert meta["experiment_name"] == ("GPT-6 Astra, all 220 tasks: exp048 + exp050 + exp052 + exp053, with exp056's "
                                       "retry of the 4 Azure-side failures (five runs, not one)")
    assert spec["label"] == "GPT-6 Astra · 220 tasks (exp048 + exp050 + exp052 + exp053, retry exp056)"
    assert spec["written_by"] == composition["builder"] == "scripts/compose_full220.py"
    assert [(p["experiment_id"], p["role"]) for p in spec["parts"]] == [
        *((run, "first_attempt") for run in tree.FIRST), (tree.RETRY, "retry")]
    # Each part is pinned to the bytes it was read at, and its rows say which run they are from.
    for part in meta["parts"]:
        run = part["experiment_id"]
        assert part["revision"] == tree.RUNS[run].revision and part["grade_id"] == tree.grade_name(run)[:-5]
        assert part["rows_used"] == sum(row["part"] == run for row in payload["task_results"])
    assert [(p["rows_used"], p["rows_superseded"]) for p in meta["parts"]] == [
        (19, 1), (24, 1), (86, 2), (87, 0), (4, 0)]
    assert len({row["task_id"] for row in payload["task_results"]}) == len(payload["task_results"]) == 220
    assert [s["task_id"][:8] for s in payload["superseded_attempts"]] == RETRIED
    assert [(r["task_id"][:8], r["replaced_part"], r["replaced_cause"]) for r in spec["retry_replaces"]] == [
        ("be830ca0", "exp048_astra_head20", "infrastructure"), ("61f546a8", "exp050_astra_ext25", "infrastructure"),
        ("99ac6944", "exp052_astra_rest88", "infrastructure"),
        ("24d1e93f", "exp052_astra_rest88", "unclassified_failure")]
    assert composition["retry_replaces"] == spec["retry_replaces"]
    assert composition["attempt_rows"] == 224 and composition["superseded_attempt_rows"] == 4


def test_the_figures_are_recounted_over_the_220_not_added_up(entry):
    payload, _spec = entry
    # Sol's five content-filter stops stand in this made-up set, one more is added, and one turn hit our own limit.
    assert payload["summary"]["error_count"] == 7 and payload["summary"]["success_count"] == 213
    assert payload["meta"]["composition"]["first_attempt"]["error_count"] == 11
    assert len(payload["error_tasks"]) == 7
    assert sum(sector["total"] for sector in payload["sector_breakdown"]) == 220
    assert payload["meta"]["date"] == "2026-12-24" and payload["meta"]["duration"] == "2979m 25s"
    problem = payload["cost_summary"]["problem_solving_cost"]
    assert problem["total_tasks"] == 224 and problem["failed_task_count"] == 11
    assert payload["file_generation"]["composition"]["retry"]["part"] == tree.RETRY


def test_a_solve_and_its_judging_on_two_bases_name_the_solves_basis(entry):
    payload, _spec = entry
    assert payload["meta"]["composition"]["booking_bases"] == {"astra_list_20261216": [*tree.FIRST, tree.RETRY]}
    assert {part["booking_basis"] for part in payload["meta"]["parts"]} == {"astra_list_20261216"}


# -- what it refuses ---------------------------------------------------------------


def test_an_incomplete_set_is_refused_with_everything_that_is_missing(changed):
    # As the real set stood on 2026-12-23: one grade partial, one run not graded, the retry not registered.
    edit(grade(changed, "exp052_astra_rest88"),
         lambda value: value.update(run_status="partial", tasks=value["tasks"][:41]))
    grade(changed, "exp053_astra_rest87").unlink()
    (changed / tree.RECORD / "self_reports/exp053_astra_rest87.self_report.json").unlink()
    composition = builder.Composition(ASTRA.composed_id, ASTRA.first_attempt, "exp056_not_registered", ASTRA.record)
    message = refusal(changed, composition)
    assert message.startswith("exp059_astra_full220 cannot be composed:\n")
    for line in ("exp052_astra_rest88: its grade is partial, not final (41 of 88 tasks)",
                 "exp053_astra_rest87: it has no grade in data/grades",
                 "exp056_not_registered: it is not registered in sol_batch_controls.RUNS"):
        assert f"  - {line}" in message
    assert message.count("  - ") == 3


@pytest.mark.parametrize("change, reason", [
    (lambda g: g["judge"].update(model="gpt-6.3-astra"), "judged by gpt-6.3-astra at max, not by gpt-5.6-sol at max"),
    (lambda g: g["judge"].update(reasoning_effort="high"), "judged by gpt-5.6-sol at high, not by gpt-5.6-sol at max"),
    (lambda g: g["judge"].update(config_name="exp050_other"),
     "graded under config exp050_other, not exp050_v2_sol_max"),
    (lambda g: g.update(inference_model="gpt-5.6-sol"), "grades gpt-5.6-sol's answers, not gpt-6-astra's"),
    (lambda g: g.update(experiment_id="exp048_astra_head20"), "its grade file grades exp048_astra_head20"),
    (lambda g: g.update(source_inference_revision="f" * 40), "which its file name does not"),
    (lambda g: g.update(run_status="diagnostic"), "its grade is diagnostic, not final"),
    (lambda g: g["tasks"].pop(), "its grade does not hold its 25 registered tasks in order (it has 24)"),
    (lambda g: g["tasks"].reverse(), "its grade does not hold its 25 registered tasks in order (it has 25)"),
    (lambda g: g["tasks"].__setitem__(1, g["tasks"][0]), "its grade holds 76418a2c-a3c0-4894-b89d-2493369135d9 more"),
])
def test_a_grade_that_is_not_the_runs_own_is_refused(changed, change, reason):
    edit(grade(changed, "exp050_astra_ext25"), change)
    message = refusal(changed)
    assert "  - exp050_astra_ext25: " in message and reason in message


def test_two_grades_of_one_run_are_refused(changed):
    path = grade(changed, "exp048_astra_head20")
    shutil.copy(path, path.with_name(path.name.replace("__src_0__", "__src_1__")))
    assert "exp048_astra_head20: it has 2 grades in data/grades, and a composition reads one" in refusal(changed)


def test_a_missing_run_leaves_tasks_out_and_a_double_task_is_refused(changed, monkeypatch):
    without = builder.Composition(ASTRA.composed_id, tree.FIRST[:3], ASTRA.retry, ASTRA.record)
    assert "its first attempts leave out 87 of the 220 tasks, 0112fc9b" in refusal(changed, without)
    twice = builder.Composition(ASTRA.composed_id, (*tree.FIRST, tree.FIRST[0]), ASTRA.retry, ASTRA.record)
    assert "a run is named twice" in refusal(changed, twice)
    # exp050 registered, solved and graded with one of exp048's tasks in place of its own first.
    borrowed = [tree.tasks_of("exp048_astra_head20")[0], *tree.tasks_of("exp050_astra_ext25")[1:]]
    controls = builder._readout_tool()._batch_runner_module("sol_batch_controls")
    run = dataclasses.replace(controls.RUNS["exp050_astra_ext25"],
                              ordered_task_ids_sha256=controls.ordered_task_ids_sha256(borrowed))
    monkeypatch.setattr(controls, "RUNS", {**controls.RUNS, run.experiment_id: run})
    lost = tree.LOST["exp050_astra_ext25"]
    tree.write_json(grade(changed, run.experiment_id), tree.grade_of(run.experiment_id, borrowed, lost))
    tree.write_json(changed / tree.RECORD / "self_reports/exp050_astra_ext25.self_report.json",
                    tree.report_of(builder, run.experiment_id, borrowed, lost))
    message = refusal(changed)
    assert f"{borrowed[0]} is in exp048_astra_head20 and exp050_astra_ext25; a composition counts every task" in message
    assert "its first attempts leave out 1 of the 220 tasks, 76418a2c" in message


def test_the_readouts_must_be_of_these_grades_and_marked_by_one_grader(changed):
    (changed / tree.RECORD / "with_retry.json").rename(changed / "kept.json")
    assert "with_retry.json is missing: run scripts/sol_stage_readout.py" in refusal(changed)
    (changed / "kept.json").rename(changed / tree.RECORD / "with_retry.json")
    # A grade that moved after the readout was made.
    edit(grade(changed, "exp048_astra_head20"), lambda value: value["tasks"][0].update(pct=12.5))
    assert "with retry b7a5912e-0e63-41f5-8c22-9cdb8f46ab01 score: expected" in refusal(changed)
    edit(changed / tree.RECORD / "with_retry.json", lambda value: value["summary"].update(
        one_grader=False, one_grader_problems=["the stages differ in judge"]))
    assert refusal(changed) == "the runs were not marked by one grader: the stages differ in judge"


def test_the_retry_takes_every_azure_loss_and_nothing_else(tmp_path, monkeypatch):
    # One loss left out of the retry round would read as the model's own zero.
    root = tree.build(tmp_path / "short", builder, retried=tree.retried_tasks(tree.LOST)[1:])
    tree.register(monkeypatch, builder, tree.retried_tasks(tree.LOST)[1:])
    tree.write_readouts(root, builder)
    assert refusal(root) == ("exp056_astra_retry does not retry 1 of the 4 tasks it should: "
                             "be830ca0-b352-4658-a5bd-57139d6780ba (exp048_astra_head20, infrastructure)")
    # A turn that reached our own 30-minute limit is a zero, and no retry may take it: the readout says so first.
    tasks = tree.retried_tasks(tree.LOST, also=("d025a41c",))
    root = tree.build(tmp_path / "limit", builder, retried=tasks)
    tree.register(monkeypatch, builder, tasks)
    with pytest.raises(SystemExit, match="exp052_astra_rest88's d025a41c-.* is turn_timeout"):
        tree.write_readouts(root, builder)


def test_the_command_writes_the_two_files_and_asks_for_all_of_its_names(made, tmp_path, capsys):
    root = tmp_path / "tree"
    shutil.copytree(made, root, symlinks=True)
    argv = [ASTRA.composed_id, "--first", *tree.FIRST, "--retry", tree.RETRY, "--record", tree.RECORD + "/",
            "--repo-root", str(root)]
    assert builder.main(argv) == 0
    payload, spec = builder.compose(ASTRA, root)
    assert (root / ASTRA.payload).read_bytes() == payload and (root / ASTRA.grade_spec).read_bytes() == spec
    capsys.readouterr()
    with pytest.raises(SystemExit):
        builder.main([ASTRA.composed_id, "--first", *tree.FIRST, "--record", tree.RECORD])
    assert "name the entry, --first, --retry and --record, or pass --check" in capsys.readouterr().err
