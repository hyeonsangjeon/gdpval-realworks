"""scripts/compose_full220.py: one dashboard entry from the names of the runs that solved a model's 220.

Offline and model-free. Sol's published composite (exp042) comes out byte for
byte from its four run names alone, and so does every other committed
composite from its own. The rest is held on a made-up gpt-6-astra 220
(``astra220_tree.py``: the registered task lists, filled from Sol's rows): what
the entry says, and every set of runs the builder must refuse.
"""
from __future__ import annotations

import dataclasses
import io
import json
import shutil
import subprocess
from fractions import Fraction
from pathlib import Path
from types import SimpleNamespace

import pytest

import astra220_tree as tree
from test_compose_sol220_report import compose as sol

REPO_ROOT = Path(__file__).resolve().parents[2]
builder = sol.FULL220
SOL = builder.Composition("exp042_sol_full220", ("exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97"),
                          "exp041_sol_retry10", tree.SOL_RECORD, builder="scripts/compose_sol220_report.py",
                          schema_version="composed-report-v1")
ASTRA = builder.Composition(tree.COMPOSED_ID, tree.FIRST, tree.RETRY, tree.RECORD)
#: The entry as it will be published, set beside Sol's. Its bootstrap takes seconds, so one fixture composes it.
BESIDE_SOL = dataclasses.replace(ASTRA, compare_with=tree.SOL, drift_from=tree.P2_READOUT)
RETRIED = ["be830ca0", "61f546a8", "99ac6944", "24d1e93f"]


@pytest.fixture(scope="module")
def made(tmp_path_factory) -> Path:
    """The made-up 220 with its two readouts. Tests that change it take a copy (``changed``)."""
    root = tree.build(tmp_path_factory.mktemp("astra220"), builder)
    with pytest.MonkeyPatch.context() as monkeypatch:
        tree.register(monkeypatch, builder, tree.retried_tasks(tree.LOST))
        builder.write_readouts(ASTRA, root)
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
        payload, spec = builder.compose(BESIDE_SOL, made)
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
    # No pin, no name and no text of exp042's is handed over: four run names, its record, its builder's path and the
    # version it was published in.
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


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not installed")
def test_the_dashboards_aggregator_accepts_what_the_builder_writes(entry, tmp_path):
    # The other half of composed-report-v2: aggregate-reports.mjs stops the build on what the page could not print.
    payload = tmp_path / "report_data.json"
    tree.write_json(payload, entry[0])
    check = ("import { readFileSync } from 'node:fs';"
             "import { validateComposedReport, withProjectedCost } from './scripts/aggregate-reports.mjs';"
             "const report = JSON.parse(readFileSync(process.argv[1], 'utf8'));"
             "validateComposedReport(withProjectedCost(report), 'local');"
             "console.log(report.meta.composition.schema_version);")
    done = subprocess.run(["node", "--input-type=module", "-e", check, str(payload)], cwd=REPO_ROOT,
                          capture_output=True, text=True, timeout=60)
    assert (done.returncode, done.stdout.strip()) == (0, "composed-report-v2"), done.stderr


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


def test_booked_amounts_stay_on_their_own_basis(entry, made):
    payload, _spec = entry
    composition = payload["meta"]["composition"]
    runs = [*tree.FIRST, tree.RETRY]
    assert composition["booking_bases"] == {"astra_list_20261216": runs}
    assert {part["booking_basis"] for part in payload["meta"]["parts"]} == {"astra_list_20261216"}
    # 224 solve attempts at 4.75 and half a dollar for each of the 211 judged rows, on two bases and never one sum.
    assert composition["booked"] == [
        {"what": "solving", "basis": "astra_list_20261216", "usd": 1064.0, "runs": runs},
        {"what": "judging", "basis": tree.TENANT, "usd": 105.5, "runs": runs}]
    readout = json.loads((made / tree.RECORD / "with_retry.json").read_text("utf-8"))
    assert readout["summary"]["usd"]["solve"] is readout["summary"]["usd"]["grading"] is None


# -- beside Sol's 220 --------------------------------------------------------------


def test_the_statistic_is_the_preregistrations_on_decembers_own_records():
    # The secondary comparators P2 and P2b published (gpt-6-astra minus exp042), from their stage readouts.
    records = REPO_ROOT / "batch-runner/docs/run_records"
    rows = [task for relative in ("astra_p2_readout_20261219/stage_readouts/exp048_astra_head20.readout.json",
                                  "astra_p2b_readout_20261220/stage_readouts/exp050_astra_ext25.readout.json")
            for task in json.loads((records / relative).read_text("utf-8"))["tasks"]]
    theirs = json.loads((REPO_ROOT / tree.SOL_RECORD / "with_retry.json").read_text("utf-8"))["tasks"]
    for count, published in ((20, "astra_p2_readout_20261219/p2_readout.json"),
                             (45, "astra_p2b_readout_20261220/p2b_readout.json")):
        secondary = json.loads((records / published).read_text("utf-8"))["secondary"]
        mine = builder.paired(rows[:count], theirs, [task["task_id"] for task in rows[:count]])
        assert (mine["tasks"], mine["mean_difference_exact"], mine["lower_bound_exact"]) == (
            secondary["n"], secondary["mean_exact"], secondary["lb_exact"])
        assert (f"{mine['mean_difference']:.2f}", f"{mine['lower_bound']:.2f}") == (secondary["mean"], secondary["lb"])


def test_the_comparison_shows_both_ways_of_counting_and_the_tasks_judged_for_both(entry, made):
    payload, _spec = entry
    comparison = payload["meta"]["composition"]["comparison"]
    assert (comparison["with"], comparison["model"]) == (tree.SOL, "gpt-5.6-sol")
    assert comparison["solved"] == {"first": "2026-11-10", "last": "2026-11-27"}
    mine = {name: json.loads((made / tree.RECORD / f"{name}.json").read_text("utf-8"))
            for name in ("first_attempt", "with_retry")}
    for name, sols in (("first_attempt", (79.63, 86.3, 203)), ("with_retry", (83.71, 86.46, 213))):
        judged = [Fraction(str(task["pct"])) for task in mine[name]["tasks"] if task["cause"] == "judged"]
        both = comparison[name]
        only = both["judged_only"]
        assert (both["unjudged_as_zero"]["other"], only["other"], only["other_tasks"]) == sols
        assert only["this_tasks"] == len(judged) and only["this"] == round(float(sum(judged) / len(judged)), 2)
        zero = both["unjudged_as_zero"]
        assert zero["this"] == round(float(sum(judged) / 220), 2)
        assert abs(zero["this"] - zero["other"] - zero["difference"]) < 0.0101
    # The mean difference, counted here from the two readouts' rows: every task judged in both, no other.
    sol = {task["task_id"]: task for task in json.loads(
        (REPO_ROOT / tree.SOL_RECORD / "with_retry.json").read_text("utf-8"))["tasks"]}
    deltas = [Fraction(str(task["pct"])) - Fraction(str(sol[task["task_id"]]["pct"]))
              for task in mine["with_retry"]["tasks"]
              if task["cause"] == "judged" and sol[task["task_id"]]["cause"] == "judged"]
    both = comparison["judged_for_both"]
    assert both["tasks"] == len(deltas) == 211 == both["higher"] + both["lower"] + both["equal"]
    assert Fraction(both["mean_difference_exact"]) == sum(deltas) / len(deltas)
    assert abs(both["this"] - both["other"] - both["mean_difference"]) < 0.0101
    assert both["lower_bound"] < both["mean_difference"]
    assert (both["seed"], both["resamples"], both["rule"]) == (20261217, 100_000, "docs/astra-preregistration.md")
    # Section 11: exp048's controls records are committed (P2's record), so it was checked; the made-up rest was not.
    assert comparison["served_model"] == {"checked": [tree.FIRST[0]], "not_checked": [*tree.FIRST[1:], tree.RETRY]}
    # Section 5: the judge's drift, printed beside the difference.
    assert comparison["judge_drift"] == {"tasks": 20, "mean": 0.62, "record": tree.P2_READOUT}


def test_a_task_another_model_may_have_answered_holds_the_comparison(changed):
    # exp050's committed records, with one notification that a different model took over.
    source = REPO_ROOT / "batch-runner/docs/run_records/astra_p2b_readout_20261220/controls_records"
    target = changed / tree.RECORD / "controls_records"
    target.mkdir()
    for path in source.glob("exp050_astra_ext25.run-*.json"):
        shutil.copy(path, target)
    runs = builder.load(ASTRA, changed)
    first_attempt, with_retry = builder.read_readouts(ASTRA, changed)
    served = builder._served(runs, first_attempt, with_retry, changed)
    assert served["checked"] == ["exp048_astra_head20", "exp050_astra_ext25"]
    first, last = builder.controls_records("exp050_astra_ext25", changed)
    edit(last, lambda value: value["attempts"][0].update(model_reroutes={"count": 1, "unreadable": 0, "pairs": [
        {"from_model": "gpt-6-astra", "to_model": "gpt-5.2", "count": 1, "dated_form_of_requested": False}]}))
    with pytest.raises(SystemExit, match="exp050_astra_ext25: another model may have answered .*holds the readout"):
        builder._served(runs, first_attempt, with_retry, changed)
    # A relay leg left out would leave its tasks unchecked.
    last.unlink()
    with pytest.raises(SystemExit, match="have no admitted attempt in the controls records given"):
        builder._served(runs, first_attempt, with_retry, changed)


def test_a_run_of_gpt_6_2_astra_is_checked_against_its_own_codex_entry(tmp_path):
    # Its records name another Codex entry than December's two models, and P2b's reader refused them for it.
    name = "exp060_a62_head45"
    record = REPO_ROOT / "batch-runner/docs/run_records/astra62_head45_readout_20261224"
    target = tmp_path / tree.RECORD / "controls_records"
    target.mkdir(parents=True)
    for path in (record / "controls_records").glob(f"{name}.run-*.json"):
        shutil.copy(path, target)
    readout = json.loads((record / "stage_readouts" / f"{name}.readout.json").read_text("utf-8"))
    order = [task["task_id"] for task in readout["tasks"]]
    runs = {name: SimpleNamespace(report={"meta": {"ordered_task_ids": order}}, part=SimpleNamespace(role="first"))}
    assert builder._served(runs, readout, readout, tmp_path) == {"checked": [name], "not_checked": []}
    # Another entry than the registered one still refuses.
    edit(builder.controls_records(name, tmp_path)[0],
         lambda value: value["header"]["catalog"].update(sha256="0" * 64))
    with pytest.raises(SystemExit, match="exp060_a62_head45 leg 1: catalog.sha256 is '0000"):
        builder._served(runs, readout, readout, tmp_path)


def test_gpt_6_2_astras_entry_also_has_the_interval_that_its_own_rules_fix():
    """Amendment 2 to its registration, section 6: two-sided, from the draws of the one-sided bound."""
    def both(composed_id: str) -> dict:
        path = REPO_ROOT / "batch-runner/results" / composed_id / "report/report_data.json"
        return json.loads(path.read_text("utf-8"))["meta"]["composition"]["comparison"]["judged_for_both"]

    found = both("exp065_a62_full220")
    figures = json.loads((REPO_ROOT / "batch-runner/docs/run_records/astra62_220_readout_20270102/figures/as_it_is.json")
                         .read_text("utf-8"))["gaps"]["main"]["gaps"]["a"]
    assert found["interval"] == {"low": -2.5, "high": 0.74, "low_exact": figures["exact"]["low"],
                                 "high_exact": figures["exact"]["high"],
                                 "rule": "docs/astra62-preregistration-amendment-2.md"}
    assert (found["tasks"], found["mean_difference_exact"]) == (figures["tasks"], figures["exact"]["gap"])
    assert found["interval"]["low"] < found["lower_bound"] < found["mean_difference"] < found["interval"]["high"]
    assert "interval" not in both("exp059_astra_full220")


def test_the_six_tasks_judged_by_ear_are_named(entry):
    payload, _spec = entry
    listening = payload["meta"]["composition"]["listening"]
    assert listening["model"] == "gpt-audio-1.5"
    assert (REPO_ROOT / listening["evidence"]).is_file()
    # Counted from the grades of both entries. 57 rubric items, 21 of them without a verdict, on Sol's side.
    heard = [(task["task_id"][:8], task["other_items"], task["other_without_verdict"]) for task in listening["tasks"]]
    assert heard == [
        ("38889c3b", 7, 2), ("4b894ae3", 6, 4), ("75401f7c", 12, 1), ("c94452e4", 5, 1), ("e222075d", 5, 1),
        ("ff85ee58", 22, 12)]
    # The made-up set holds Sol's rows, so it was heard on the same items.
    assert all((task["items"], task["without_verdict"]) == (task["other_items"], task["other_without_verdict"])
               for task in listening["tasks"])
    assert listening["tasks"][0]["occupation"] == "Audio and Video Technicians"


def test_the_tasks_without_a_score_say_whose_loss_they_are(entry, made):
    payload, _spec = entry
    unscored = payload["meta"]["composition"]["unscored"]
    readout = json.loads((made / tree.RECORD / "with_retry.json").read_text("utf-8"))
    assert [task["task_id"] for task in unscored] == [
        task["task_id"] for task in readout["tasks"] if task["cause"] != "judged"]
    # Sol's rows fill the made-up set: its five content-filter stops and the two answers its grader gave no score. One
    # more content-filter stop and one turn at our own limit are made up, and those two tasks have a score in exp042.
    assert sorted((task["outcome"], task["other_scored"]) for task in unscored) == [
        *[("content_filter", False)] * 5, ("content_filter", True), *[("grader_side", False)] * 2, ("timeout", True)]


def test_an_entry_beside_nothing_and_exp042_carry_no_comparison(made):
    payload, _spec = builder.compose(ASTRA, made)
    composition = json.loads(payload)["meta"]["composition"]
    assert composition["schema_version"] == "composed-report-v2" and composition["comparison"] is None
    assert composition["judge"] == {"model": "gpt-5.6-sol", "reasoning_effort": "max"}
    assert "other_items" not in composition["listening"]["tasks"][0]
    assert all(set(task) == {"task_id", "outcome"} for task in composition["unscored"])
    exp042 = json.loads((REPO_ROOT / SOL.payload).read_text("utf-8"))["meta"]["composition"]
    assert not {"judge", "booked", "listening", "unscored", "comparison"} & set(exp042)


def test_a_comparison_needs_the_same_tasks_and_the_same_judge(changed):
    readout = changed / tree.RECORD / "with_retry.json"
    kept = readout.read_text("utf-8")
    edit(readout, lambda value: value["summary"]["graders"][0]["judge"].update(prompt_version="v3"))
    assert "were not marked by the same judge, prompt and rubric" in refusal(changed, BESIDE_SOL)
    readout.write_text(kept, "utf-8")
    assert "exp035_codex_foundry_full220 is not a committed composite" in refusal(
        changed, dataclasses.replace(ASTRA, compare_with="exp035_codex_foundry_full220"))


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
    assert "with_retry.json is missing: --readouts writes it" in refusal(changed)
    (changed / "kept.json").rename(changed / tree.RECORD / "with_retry.json")
    # A grade that moved after the readout was made.
    edit(grade(changed, "exp048_astra_head20"), lambda value: value["tasks"][0].update(pct=12.5))
    assert "with retry b7a5912e-0e63-41f5-8c22-9cdb8f46ab01 score: expected" in refusal(changed)
    edit(changed / tree.RECORD / "with_retry.json", lambda value: value["summary"].update(
        one_grader=False, one_grader_problems=["the stages differ in judge"]))
    assert refusal(changed) == "the runs were not marked by one grader: the stages differ in judge"


@pytest.mark.parametrize("name, change, reason", [
    # Readouts made with --denominator 200: every row is right and the average is not.
    ("with_retry", lambda v: v["summary"].update(score_fixed_denominator=91.99),
     "with retry score_fixed_denominator: expected "),
    ("first_attempt", lambda v: v["summary"].update(score_judged_only=99.0),
     "first attempt score_judged_only: expected "),
    # Our own 30-minute limit, called a fault of Azure's.
    ("first_attempt", lambda v: next(t for t in v["tasks"] if t["task_id"].startswith("d025a41c")).update(
        cause="infrastructure"), "cause: expected infrastructure, found turn_timeout"),
])
def test_a_readouts_causes_and_averages_are_counted_again(changed, name, change, reason):
    edit(changed / tree.RECORD / f"{name}.json", change)
    assert reason in refusal(changed)


def test_a_run_solved_with_notes_from_an_audio_model_is_no_part_of_a_220(changed, monkeypatch):
    # exp054, exp055, exp057 and exp058, by their registry entries: before a grade or a report is looked for.
    for run in ("exp054_astra_audio4", "exp055_sol_audio4", "exp057_astra_notes3", "exp058_sol_notes3"):
        assert builder._read_grade(run, REPO_ROOT)[3] == [
            "it was solved with notes from an audio model, which no other run of a 220 had"]
    # And as the retry run, with exactly the tasks the first attempts lost.
    controls = builder._readout_tool()._batch_runner_module("sol_batch_controls")
    run = dataclasses.replace(controls.RUNS[tree.RETRY], listening_notes={"a": "0" * 64})
    monkeypatch.setattr(controls, "RUNS", {**controls.RUNS, tree.RETRY: run})
    assert "  - exp056_astra_retry: it was solved with notes from an audio model" in refusal(changed)


def test_the_retry_takes_every_azure_loss_and_nothing_else(tmp_path, monkeypatch):
    # One loss left out of the retry round would read as the model's own zero.
    root = tree.build(tmp_path / "short", builder, retried=tree.retried_tasks(tree.LOST)[1:])
    tree.register(monkeypatch, builder, tree.retried_tasks(tree.LOST)[1:])
    builder.write_readouts(ASTRA, root)
    assert refusal(root) == ("exp056_astra_retry does not retry 1 of the 4 tasks it should: "
                             "be830ca0-b352-4658-a5bd-57139d6780ba (exp048_astra_head20, infrastructure)")
    # A turn that reached our own 30-minute limit is a zero, and no retry may take it: the readout says so first.
    tasks = tree.retried_tasks(tree.LOST, also=("d025a41c",))
    root = tree.build(tmp_path / "limit", builder, retried=tasks)
    tree.register(monkeypatch, builder, tasks)
    with pytest.raises(SystemExit, match="exp052_astra_rest88's d025a41c-.* is turn_timeout"):
        builder.write_readouts(ASTRA, root)


def test_the_command_writes_the_two_files_and_asks_for_all_of_its_names(made, tmp_path, capsys):
    root = tmp_path / "tree"
    shutil.copytree(made, root, symlinks=True)
    argv = [ASTRA.composed_id, "--first", *tree.FIRST, "--retry", tree.RETRY, "--record", tree.RECORD + "/",
            "--repo-root", str(root)]
    assert builder.main(argv) == 0
    payload, spec = builder.compose(ASTRA, root)
    assert (root / ASTRA.payload).read_bytes() == payload and (root / ASTRA.grade_spec).read_bytes() == spec
    # The two files say how they were composed, which is all --check needs.
    assert builder.committed(root / ASTRA.grade_spec, root) == ASTRA
    printed = capsys.readouterr().out
    assert "with the retry 213 of 220" in printed
    assert "booked for solving: USD 1,064.00 on astra_list_20261216" in printed
    with pytest.raises(SystemExit, match="is composed with its retry run, and none is named"):
        builder.main([ASTRA.composed_id, "--first", *tree.FIRST, "--record", tree.RECORD, "--repo-root", str(root)])
    with pytest.raises(SystemExit):
        builder.main([ASTRA.composed_id, "--record", tree.RECORD])
    assert "name the entry, --first and --record, or pass --check" in capsys.readouterr().err


# -- the steps around it -----------------------------------------------------------


def test_the_first_attempts_alone_give_the_retry_rounds_task_list(changed, capsys):
    before = builder.Composition(ASTRA.composed_id, ASTRA.first_attempt, None, ASTRA.record)
    for name in builder.READOUTS:
        (changed / tree.RECORD / name).unlink()
    argv = [ASTRA.composed_id, "--first", *tree.FIRST, "--record", tree.RECORD, "--repo-root", str(changed)]
    assert builder.main([*argv, "--readouts"]) == 0
    assert (changed / tree.RECORD / "first_attempt.json").is_file()
    assert not (changed / tree.RECORD / "with_retry.json").exists()
    capsys.readouterr()
    assert builder.main([*argv, "--retry-list"]) == 0
    lines = capsys.readouterr().out.splitlines()
    controls = builder._readout_tool()._batch_runner_module("sol_batch_controls")
    tasks = tree.retried_tasks(tree.LOST)
    assert lines[1] == f"# ordered_task_ids_sha256 {controls.ordered_task_ids_sha256(tasks)}"
    assert [line.split('"')[1] for line in lines if line.startswith("      - ")] == tasks
    assert lines[2] == f'      - "{tasks[0]}"  # exp048_astra_head20: infrastructure (transport_error)'
    # The turn that reached our own limit, and the content filter's stop, are not on it.
    assert not any("d025a41c" in line or "74d6e8b0" in line for line in lines)
    assert lines[-1].startswith("# exp053_astra_rest87: ") and lines[-1].endswith(" of its 830.0 committed")
    assert before.runs == tree.FIRST


def test_each_report_is_fetched_at_the_revision_its_final_grade_names(changed, monkeypatch, capsys):
    asked = []

    def urlopen(request, timeout):
        asked.append(request.full_url)
        return io.BytesIO(b'{"meta": {}}')

    monkeypatch.setattr(builder.urllib.request, "urlopen", urlopen)
    argv = [ASTRA.composed_id, "--first", *tree.FIRST, "--retry", tree.RETRY, "--record", "new", "--repo-root",
            str(changed), "--fetch"]
    assert builder.main(argv) == 0
    hub = "https://huggingface.co/datasets/HyeonSang"
    assert asked == [f"{hub}/{run}/resolve/{tree.RUNS[run].revision}/self_report.json"
                     for run in (*tree.FIRST, tree.RETRY)]
    assert sorted(path.name for path in (changed / "new/self_reports").iterdir()) == sorted(
        f"{run}.self_report.json" for run in (*tree.FIRST, tree.RETRY))
    # A copy that is already there is kept, and one that differs is never overwritten.
    assert builder.main(argv) == 0
    (changed / "new/self_reports/exp050_astra_ext25.self_report.json").write_text("{}", "utf-8")
    assert builder.main(argv) == 1
    assert "refusing to overwrite" in capsys.readouterr().err
    # Nothing is asked for while a grade is partial.
    asked.clear()
    edit(grade(changed, "exp053_astra_rest87"), lambda value: value.update(run_status="partial"))
    with pytest.raises(SystemExit, match="exp053_astra_rest87: its grade is partial"):
        builder.main(argv)
    assert asked == []


def test_the_parts_are_printed_as_the_dashboards_hide_list_holds_them(capsys):
    assert builder.main([SOL.composed_id, "--scope"]) == 0
    scope = (REPO_ROOT / "src/lib/officialExperimentScope.js").read_text("utf-8")
    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 4 and all(line in scope for line in lines)
    with pytest.raises(SystemExit, match="exp990_nothing.json is not there yet: compose the entry first"):
        builder.main(["exp990_nothing", "--scope"])
