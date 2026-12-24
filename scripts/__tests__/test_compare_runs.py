"""scripts/compare_runs.py: sections 5 and 6 of docs/astra62-preregistration.md.

* The proof: on December's 45 tasks it gives every figure of the two tables of
  section 6, which are read from the document here.
* The three sentences section 6 allows, each on both sides of its rule, and
  that no pair of gaps gets a stronger one.
* Whose a loss is, for every row of section 5's table.
* Every refusal.
* A made-up exp060 (``astra62_run.py``) through scripts/sol_stage_readout.py and
  then this script, with the commands the real one was read with
  (test_astra62_head45_report.py holds that one).

December's inputs are the committed files, its grades the four that exp060 was compared with. Model-free and offline.
"""
from __future__ import annotations

import importlib.util
import json
import random
import re
import sys
from fractions import Fraction
from pathlib import Path

import pytest

import astra62_run as made
from astra62_run import ORDER, RUN, Made, Try, fails, look_up, not_started, refused_for_rate

REPO_ROOT = Path(__file__).resolve().parents[2]
DOC_PATH = REPO_ROOT / "docs/astra62-preregistration.md"
DOC = DOC_PATH.read_text("utf-8")
ASTRA, SOL = ("exp048_astra_head20", "exp050_astra_ext25"), ("exp049_sol_ctl20", "exp051_sol_ctl25")


def _load(name: str):
    spec = importlib.util.spec_from_file_location(name, REPO_ROOT / "scripts" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


RUNS = _load("compare_runs")
READOUT = RUNS.SSR


def run_it(tmp_path: Path, *sides: tuple[str, ...], tasks: Path = DOC_PATH, root: Path,
           record: Path | None = None) -> dict:
    out = tmp_path / "out.json"
    argv = ["--tasks", str(tasks), "--repo-root", str(root), "--json", str(out)]
    for side in sides:
        argv += ["--side", *side]
    assert RUNS.main(argv + ([] if record is None else ["--record", str(record)])) == 0
    return json.loads(out.read_text("utf-8"))


@pytest.fixture(scope="module")
def december(tmp_path_factory) -> dict:
    folder = tmp_path_factory.mktemp("december")
    return run_it(folder, ASTRA, SOL, root=made.tree(folder / "tree"))


@pytest.fixture
def root(tmp_path, monkeypatch) -> Path:
    # The hash of the grader's sources is not the subject here, and the tree has links in their place.
    monkeypatch.setattr(READOUT._batch_runner_module("step8_grade"), "compute_grader_source_hash",
                        lambda relative, config, batch_root=None: "5" * 64)
    return made.tree(tmp_path / "tree")


def _table(after: str) -> list[list[str]]:
    """The rows of the document's next table after ``after``."""
    rows = [line for line in DOC.split(after, 1)[1].split("\n\n| ", 1)[1].split("\n\n", 1)[0].splitlines()][2:]
    return [[cell.strip() for cell in row.strip("| ").split("|")] for row in rows]


# -- December's figures ----------------------------------------------------------------


def test_december_gives_every_figure_of_section_6(december):
    scores = _table("The other two models' scores are the ones published in December:")
    assert [[side["side"], ", ".join(name[:6] for name in (run["run"] for run in side["runs"])),
             str(side["tasks_with_a_score"]), side["average_of_those"], side["average_over_all_listed"]]
            for side in december["sides"]] == scores == [
        ["gpt-6-astra", "exp048, exp050", "43", "80.06", "76.50"],
        ["gpt-5.6-sol", "exp049, exp051", "44", "78.07", "76.34"]]
    (pair,) = december["comparisons"]
    assert pair["gap_is"] == "gpt-6-astra minus gpt-5.6-sol"
    gaps = _table("In December the choice mattered. gpt-6-astra minus gpt-5.6-sol was:")
    assert [[entry["gap"], f"{entry['low']} to {entry['high']}"] for entry in pair["gaps"].values()] == [
        row[1:] for row in gaps] == [
        ["+1.32", "-1.68 to +4.12"], ["+0.17", "-6.25 to +6.61"], ["+2.55", "-0.96 to +6.25"],
        ["+1.32", "-5.42 to +8.09"]]
    assert [entry["tasks"] for entry in pair["gaps"].values()] == [42, 45, 42, 45]
    # The whole main figure as amendment 8 gives it, exactly.
    assert pair["gaps"]["scored_for_both"]["exact"]["gap"] == "2771/2100"
    assert pair["sentence"] == ("These 45 tasks do not show a gap between gpt-6-astra and gpt-5.6-sol. That does not "
                                "prove that there is none.")
    assert december["before_reporting"] == []


def test_the_list_is_the_registered_one(december):
    digest = "431445866c61a815b0562268ad7324d68580ecc24c1732a2c873c27eb7b0ea71"
    assert december["tasks"] == {"count": 45, "source": DOC_PATH.name, "ordered_task_ids_sha256": digest}
    experiment = REPO_ROOT / f"batch-runner/experiments/{RUN}.yaml"
    assert RUNS.task_list(DOC_PATH) == RUNS.task_list(experiment) == ORDER


def test_decembers_losses_and_what_was_used(december):
    astra, sol = december["sides"]
    assert [(task["task_id"][:8], task["whose"], task["how"]) for task in astra["lost_tasks"]] == [
        ("be830ca0", "azure", "azure"), ("61f546a8", "azure", "azure")]
    assert [(task["task_id"][:8], task["whose"], task["how"]) for task in sol["lost_tasks"]] == [
        ("4c18ebae", "model", "content_filter")]
    # Section 8: gpt-6-astra's tokens per task on these 45. Section 7: its 11.5 minutes.
    used = astra["used"]
    assert used["tokens_per_task"] == {"new_input": 81_053, "cached_input": 1_143_315, "output": 40_352}
    assert "gpt-6-astra used 81,053 new input, 1,143,315 cached input and 40,352 output tokens per task" in DOC
    assert (used["tasks_started"], used["minutes_per_task"]) == (45, "11.50")
    assert "gpt-6-astra's 11.5" in DOC
    # Section 8: the judgings of exp048 and exp050 booked 133.34. Solving and judging have rates of their own.
    assert used["booked_judging_usd"]["total"] == "133.34" and "booked 133.34" in DOC
    assert (used["booked_solving_usd"]["basis"], used["booked_judging_usd"]["basis"]) == (
        "astra_list_20261216", "tenant_observed_20261126")
    both = december["comparisons"][0]["used_on_tasks_with_a_score_for_both"]
    assert {name: figures["tasks_started"] for name, figures in both.items()} == {"gpt-6-astra": 42, "gpt-5.6-sol": 42}


def test_the_table_says_what_a_booked_dollar_is(root, tmp_path, capsys):
    # gpt-6-astra's 4.76 is at the list price, and gpt-5.6-sol's 2.07 at the lower rates that Azure billed.
    run_it(tmp_path, ASTRA, SOL, root=root)
    out = capsys.readouterr().out
    assert "gpt-6-astra: solving is booked at Azure's list price plus 5% (astra_list_20261216), judging at the " in out
    assert "gpt-5.6-sol: solving is booked at the rates Azure billed us plus 5% (tenant_observed_20261126), " in out
    assert "The sides' solving dollars are booked at two kinds of rates." in out
    assert "(digest of the list 431445866c61)" in out


def test_the_other_way_round_is_the_mirror_image(december, root, tmp_path):
    (there,), (back,) = december["comparisons"], run_it(tmp_path, SOL, ASTRA, root=root)["comparisons"]
    for name, entry in there["gaps"].items():
        mirrored = back["gaps"][name]["exact"]
        assert {key: -Fraction(value) for key, value in entry["exact"].items()} == {
            "gap": Fraction(mirrored["gap"]), "low": Fraction(mirrored["high"]), "high": Fraction(mirrored["low"])}


def test_the_interval_is_drawn_as_section_6_says():
    differences = [310, -40, 0, 1200, -900, 75, 60, -333, 415]
    rng, averages = random.Random(20261217), []
    for _ in range(100_000):
        averages.append(Fraction(sum(differences[rng.randrange(9)] for _ in range(9)), 900))
    averages.sort()
    drawn = RUNS.gap(differences)
    assert drawn["_"] == {"gap": Fraction(sum(differences), 900), "low": averages[2_499], "high": averages[97_500]}
    # In the order of the list: another order draws other tasks.
    assert RUNS.gap(differences[::-1])["exact"] != drawn["exact"]
    for piece in ("100,000 times", "the 2,500th smallest to the 2,500th largest", "random.Random(20261217)",
                  "one `randrange(n)` per draw"):
        assert piece in " ".join(DOC.split())
    assert RUNS.gap([]) is None


# -- the sentence ------------------------------------------------------------------------


def _figures(gap: str, low: str, high: str, tasks: int = 42) -> dict:
    values = {"gap": Fraction(gap), "low": Fraction(low), "high": Fraction(high)}
    return {"tasks": tasks, **{name: RUNS.signed(value) for name, value in values.items()}, "_": values}


NO_GAP = "These 45 tasks do not show a gap between A and B. That does not prove that there is none."
HIGHER = ("On the 42 tasks that have a score for both, the setup with {} scored higher than the one with {}: A minus B "
          "is {} points (95% interval {} to {}), and over all 45 tasks, where a lost task counts 0, it is {}.")
NEITHER = ("Neither setup is called higher: on the 42 tasks that have a score for both, A minus B is {}, and over all "
           "45 tasks it is {}.")


@pytest.mark.parametrize("main, everywhere, said", [
    (("2", "-0.01", "4"), "2", NO_GAP),
    (("2", "0", "4"), "2", NO_GAP),                                      # an interval that ends on 0 includes it
    (("-2", "-4", "0"), "-2", NO_GAP),
    (("2", "-1", "5"), "-3", NO_GAP),                                    # the interval decides first
    (("2", "0.01", "4"), "0.5", HIGHER.format("A", "B", "+2.00", "+0.01", "+4.00", "+0.50")),
    (("-2", "-4", "-0.01"), "-9", HIGHER.format("B", "A", "-2.00", "-4.00", "-0.01", "-9.00")),
    (("2", "1", "4"), "-0.5", NEITHER.format("+2.00", "-0.50")),
    (("-2", "-4", "-1"), "0.5", NEITHER.format("-2.00", "+0.50")),
    (("2", "1", "4"), "0", NEITHER.format("+2.00", "+0.00")),            # 0 points no way
    (("-2", "-4", "-1"), "0", NEITHER.format("-2.00", "+0.00")),
])
def test_the_sentence(main, everywhere, said):
    assert RUNS.sentence("A", "B", _figures(*main), _figures(everywhere, "-9", "9", 45)) == said


def test_no_pair_of_gaps_gets_a_stronger_sentence():
    rng = random.Random(1)
    seen = set()
    for _ in range(3_000):
        low, gap, high = sorted(Fraction(rng.randrange(-500, 501), 100) for _ in range(3))
        over = Fraction(rng.randrange(-500, 501), 100)
        said = RUNS.sentence("A", "B", _figures(str(gap), str(low), str(high)), _figures(str(over), "-9", "9", 45))
        allowed = not low <= 0 <= high and gap * over > 0
        assert ("scored higher" in said) == allowed
        assert not re.search(r"better|beats|wins|signific|220|proves", said)
        if allowed:
            assert (f"the setup with {'A' if gap > 0 else 'B'} scored higher" in said) and RUNS.signed(over) in said
        seen.add(said.split()[0])
    assert seen == {"These", "On", "Neither"}
    assert RUNS.sentence("A", "B", None, _figures("1", "0", "2", 45)).startswith("No task has a score for both")


# -- whose loss ---------------------------------------------------------------------------


def _row(category: str | None = None, seconds: float = 700, grade_error: str = "no_deliverables",
         entry: dict | None = None, status: str = "error") -> dict:
    return {"error_category": category, "grade_error": grade_error, "solve_seconds": seconds, "status": status,
            "cause": READOUT._cause({"error": grade_error}, {"observability": {"error_category": category}}, entry)}


@pytest.mark.parametrize("category, verdict, seconds, began, whose", [
    ("transport_error", None, 700, True, "azure"), ("rate_limited", None, 5, True, "azure"),
    ("task_attempt_budget_exhausted", None, 5, True, "azure"),
    ("turn_failed", "azure_fault", 700, True, "azure"), ("timeout", "azure_fault", 1900, True, "azure"),
    ("permission_error", "azure_fault", 5, True, "azure"),
    ("timeout", "azure_timeout", 1212, True, "azure"), ("turn_failed", "azure_timeout", 641, True, "azure"),
    ("turn_failed", "our_setup", 5, True, "setup"), ("permission_error", "our_setup", 5, True, "setup"),
    *((category, None, 5, True, "setup") for category in sorted(RUNS.SETUP_CATEGORIES)),
    ("timeout", None, 1800, True, "model"), ("timeout", None, 1212, True, "model"),
    ("timeout", "not_azure", 1212, True, "model"), ("turn_failed", None, 700, True, "model"),
    ("turn_failed", "not_azure", 700, True, "model"), ("permission_error", None, 5, True, "model"),
    ("content_filtered", None, 60, True, "model"), ("value_error", None, 700, True, "model"),
    ("usd_ceiling_reached", None, 0, False, "nobody"), ("usd_ceiling_reached", None, 0, True, "azure"),
    ("sol_batch_context_window_mismatch", None, 0, False, "nobody"), ("usd_ceiling_reached", None, 0, None, "unknown"),
])
def test_whose_loss_by_section_5(category, verdict, seconds, began, whose):
    entry = None if verdict is None else {"verdict": verdict}
    how = RUNS.how_lost(_row(category, seconds, entry=entry), entry, 1800, began)
    assert RUNS.LOSSES[how][0] == whose
    # Only a time-out or a failure without a cause that nobody looked up asks for the job log.
    assert (how in RUNS.LOOK_UP) == (verdict is None and (category, seconds) in {
        ("timeout", 1212), ("turn_failed", 700), ("permission_error", 5)})


@pytest.mark.parametrize("status, answered, seconds, line, how", [
    ("success", None, 700, None, "no_file"),                             # step 2 calls an answer without files this,
    ("error", True, 700, None, "no_file"),                               # or that when the task asks for a file
    ("error", True, 0, None, "not_looked_up"),                           # step 2 failed on the answer, and took no time
    ("error", False, 700, None, "not_looked_up"),                        # the attempt failed, and says no more
    ("error", None, 700, None, "not_looked_up"),                         # and here its record is not there
    ("error", False, 700, made.RUNNER_ERROR, "no_cause"), ("error", None, 700, made.NO_FILE, "no_file"),
])
def test_a_row_without_a_category(status, answered, seconds, line, how):
    entry = None if line is None else {"verdict": "not_azure", "log_line": f"✗ {line}"}
    assert RUNS.how_lost(_row(None, seconds, status=status), entry, 1800, True, answered) == how
    assert RUNS.LOSSES[how][0] == "model"


def test_the_judges_losses_and_a_score():
    assert RUNS.LOSSES[RUNS.how_lost(_row(grade_error="all_items_score_excluded"), None, 1800, True)][0] == "judge"
    assert RUNS.how_lost(_row(grade_error="selection_error"), None, 1800, True) == "grader"
    assert RUNS.how_lost({"cause": "judged"}, None, 1800, True) is None


def test_a_refusal_of_our_settings_or_our_sign_in_has_a_verdict_of_its_own(root):
    def read(says: str) -> dict:
        made.write_list(root, look_up(0, "our_setup", says))
        return READOUT.lost_tasks(root)[RUN][ORDER[0]]

    http_404 = made.HTTP_401.replace("401 Unauthorized", "404 Not Found")
    for says in (made.HTTP_400, made.HTTP_401, made.HTTP_403, http_404):
        entry = read(says)
        # It is a zero that a retry may take, whatever word step 2 filed it under.
        for category in ("turn_failed", "permission_error"):
            assert READOUT._cause({"error": "no_deliverables"}, {"observability": {"error_category": category}},
                                  entry) == "infrastructure"
        assert "infrastructure" in READOUT.RETRY_REPLACES
        # The row must be such a failure, in the GitHub run that the entry names.
        def check(cause: str, category: str | None, status: str = "error") -> None:
            seen = {"error_category": category, "runner_evidence": {"observation": {"run_id": made.PARTS[0]}}}
            READOUT._check_lost_task(entry, {"status": status, "latency_ms": 5_000, "observability": seen}, cause, 1800)

        check("unclassified_failure", "turn_failed")
        check("model_other", "permission_error")
        # An answer without files is no such failure, whether step 2 called it a success or an error.
        for cause, category, status, row in (
                ("content_filter", "content_filtered", "error", "content_filter"),
                ("model_other", None, "success", "model_other"), ("model_other", None, "error", "no_category"),
                ("model_other", "value_error", "error", "model_other")):
            with pytest.raises(SystemExit, match=f"as our_setup, and its row is {row}, not unclassified_failure or "
                                                 "turn_timeout or permission_error"):
                check(cause, category, status)
    # A 400 about the conversation or its content is not about our settings, and neither is any other status.
    for says in (made.HTTP_400.replace("max is not supported", "Your input exceeds the context window of this model."),
                 made.HTTP_400.replace("invalid_request_error", "content_filter"), made.HTTP_400_PROMPT, made.HTTP_408,
                 made.BUSY, made.NO_ROOM, made.HTTP_401.replace("401 Unauthorized", "500 Internal Server Error")):
        with pytest.raises(SystemExit, match="does not show that Azure refused our settings or our sign-in"):
            read(says)


# -- refusals ------------------------------------------------------------------------------


def refusal(root: Path, tmp_path: Path, *sides: tuple[str, ...], tasks: Path = DOC_PATH,
            record: Path | None = None) -> str:
    with pytest.raises(SystemExit) as refused:
        run_it(tmp_path, *sides, tasks=tasks, root=root, record=record)
    return str(refused.value)


def _change_grade(root: Path, run: str, change) -> Path:
    """Put a changed copy of a committed grade in the tree in the place of the link."""
    (path,) = (root / "data/grades").glob(f"{run}__*.json")
    grade = json.loads(path.read_text("utf-8"))
    path.unlink()
    change(grade)
    return made.write(path, grade)


@pytest.mark.parametrize("sides, message", [
    ((ASTRA, ("exp049_sol_ctl20",)), "exp049_sol_ctl20 do not hold the 45 listed tasks: 25 missing, 76418a2c-"),
    ((ASTRA, (*SOL, "exp051_sol_ctl25")), "exp051_sol_ctl25 is named twice"),
    ((ASTRA, ASTRA), "exp048_astra_head20 is named twice"),
    ((("exp048_astra_head20", "exp049_sol_ctl20"), SOL[1:]), "a side holds every task once"),
    ((ASTRA,), "a comparison needs two sides or more"),
    ((ASTRA, ("exp049_sol_ctl20", "exp999_nothing")), "it is not registered in sol_batch_controls.RUNS"),
    (((RUN,), ASTRA), f"{RUN} cannot be compared:\n  - it has no grade in data/grades"),
    ((("exp048_astra_head20", "exp051_sol_ctl25"), ("exp049_sol_ctl20", "exp050_astra_ext25")),
     "exp048_astra_head20 and exp051_sol_ctl25 are runs of different models"),
])
def test_sides_that_are_refused(root, tmp_path, sides, message):
    assert message in refusal(root, tmp_path, *sides)


def test_a_task_that_is_not_on_the_list_and_a_list_that_is_not_one(root, tmp_path):
    short = made.write(tmp_path / "short.txt", "\n".join(ORDER[:-1]))
    assert "1 not on the list, ec591973-" in refusal(root, tmp_path, ASTRA, SOL, tasks=short)
    twice = made.write(tmp_path / "twice.txt", "\n".join([*ORDER, ORDER[3]]))
    assert f"lists {ORDER[3]} more than once" in refusal(root, tmp_path, ASTRA, SOL, tasks=twice)
    assert "has no task id" in refusal(root, tmp_path, ASTRA, SOL, tasks=made.write(tmp_path / "none.txt", "a\n"))


@pytest.mark.parametrize("change", [sorted, lambda ids: [*ids[:7], ids[8], ids[7], *ids[9:]],
                                    lambda ids: [*ids[20:], *ids[:20]][::-1]])
def test_a_list_in_another_order_is_refused(root, tmp_path, change):
    # The same 45 tasks, and other intervals: section 6 draws them in the order of the list.
    other = made.write(tmp_path / "other.txt", "\n".join(change(ORDER)))
    assert "the list is in no side's registered order" in refusal(root, tmp_path, ASTRA, SOL, tasks=other)


def test_the_runs_of_a_side_may_be_named_in_any_order(december, root, tmp_path):
    assert run_it(tmp_path, ASTRA[::-1], SOL, root=root)["comparisons"] == december["comparisons"]


def test_runs_of_one_side_at_different_rates_are_refused(root, tmp_path, monkeypatch):
    read = RUNS.read_run

    def at_another_rate(run: str, *rest) -> tuple:
        about, *found = read(run, *rest)
        return ({**about, "solve_basis": "list_long_context"} if run == ASTRA[1] else about, *found)
    monkeypatch.setattr(RUNS, "read_run", at_another_rate)
    assert "were booked at different rates, which are not one sum" in refusal(root, tmp_path, ASTRA, SOL)


@pytest.mark.parametrize("change, message", [
    (lambda g: g["judge"].update(model="gpt-6.3-astra"), "it was judged by gpt-6.3-astra at max"),
    (lambda g: g["judge"].update(reasoning_effort="high"), "it was judged by gpt-5.6-sol at high"),
    (lambda g: g["judge"].update(config_name="exp049_v2_sol_max"), "graded under config exp049_v2_sol_max, not exp051"),
    (lambda g: g.update(run_status="partial"), "its grade is partial, not final"),
    # Called final, with a task gone, given twice, or in another order.
    (lambda g: g["tasks"].pop(), "does not hold its 25 registered tasks in order (it has 24)"),
    (lambda g: g["tasks"].__setitem__(1, g["tasks"][0]), "holds 76418a2c-a3c0-4894-b89d-2493369135d9 more than once"),
    (lambda g: g["tasks"].reverse(), "does not hold its 25 registered tasks in order"),
    (lambda g: g.update(experiment_id="exp049_sol_ctl20"), "its grade file grades exp049_sol_ctl20"),
    (lambda g: g.update(inference_model="gpt-6-astra"), "grades gpt-6-astra's answers, not gpt-5.6-sol's"),
    # A score that the readout does not have: the file or the readout was changed.
    (lambda g: g["tasks"][0].update(pct=99.0), "the stage readout and the grade file disagree"),
    (lambda g: g["tasks"][0].update(pct_full_denominator=1.0), "and the grade do not say the same"),
])
def test_a_grade_that_is_not_the_runs_final_one_is_refused(root, tmp_path, change, message):
    _change_grade(root, "exp051_sol_ctl25", change)
    assert message in refusal(root, tmp_path, ASTRA, SOL)


def test_two_grades_of_one_run_are_refused(root, tmp_path):
    (path,) = (root / "data/grades").glob("exp051_sol_ctl25__*.json")
    made.write(path.with_name(path.name.replace("cfg_", "cfg_0")), path.read_text("utf-8"))
    assert "it has 2 grades in data/grades" in refusal(root, tmp_path, ASTRA, SOL)


def test_a_record_in_two_places_is_refused(tmp_path):
    name = "stage_readouts/exp051_sol_ctl25.readout.json"
    first, second = (made.write(tmp_path / f"batch-runner/docs/run_records/{place}/{name}", "{}") for place in "ab")
    with pytest.raises(SystemExit, match=f"{name} is in a and b: say which with --record"):
        RUNS.find_record(name, tmp_path)
    assert RUNS.find_record(name, tmp_path, first.parents[1]) == [first]
    second.unlink()
    assert RUNS.find_record(name, tmp_path) == [first]


def _record_of(root: Path, tmp_path: Path, run: str, change) -> Path:
    """A --record folder with a changed copy of a run's committed readout."""
    (path,) = made.RECORDS.glob(f"*/stage_readouts/{run}.readout.json")
    readout = json.loads(path.read_text("utf-8"))
    change(readout)
    made.write(tmp_path / f"record/stage_readouts/{run}.readout.json", readout)
    return tmp_path / "record"


def test_another_judge_prompt_or_checklist_on_one_side_is_refused(root, tmp_path):
    for change in (lambda r: r["summary"]["graders"][0]["judge"].update(prompt_version="v2.3"),
                   lambda r: r["summary"]["graders"][0]["judge"].update(rubric_commit="0" * 40),
                   lambda r: r["summary"]["graders"][0].update(template_blocks_sha256="0" * 64)):
        record = _record_of(root, tmp_path, "exp051_sol_ctl25", change)
        assert "the sides were not judged alike" in refusal(root, tmp_path, ASTRA, SOL, record=record)
    # Another renderer does not stop the comparison, but it is to be said.
    record = _record_of(root, tmp_path, "exp051_sol_ctl25", lambda r: r["summary"]["graders"][0].update(
        renderer_fingerprint={"libreoffice_version": "25"}))
    (line,) = run_it(tmp_path, ASTRA, SOL, root=root, record=record)["before_reporting"]
    assert "rendered by different versions" in line


def _task(readout: dict, task: str) -> dict:
    return next(row for row in readout["tasks"] if row["task_id"].startswith(task))


@pytest.mark.parametrize("change, message", [
    (lambda r: _task(r, "76418a2c").update(solve_usd=55.0), "has 55.00000000 booked dollars and the ending None, and"),
    # Without its category a broken connection would read as an answer without files.
    (lambda r: _task(r, "61f546a8").update(error_category=None, cause="model_other"),
     "and the ending None, and the parts' own records have 8.37261863 and transport_error"),
    (lambda r: r["summary"]["measures"]["timeouts"].update(attempts=24), "read other controls records than these"),
])
def test_a_readout_that_the_parts_records_contradict_is_refused(root, tmp_path, change, message):
    record = _record_of(root, tmp_path, ASTRA[1], change)
    assert message in refusal(root, tmp_path, ASTRA, SOL, record=record)


def test_a_part_record_that_lost_an_attempt_is_refused(root, tmp_path):
    for path in made.RECORDS.glob(f"*/controls_records/{ASTRA[0]}.run-*.json"):
        record = json.loads(path.read_text("utf-8"))
        if len(record["attempts"]) == 4:                                 # the second part, whose summary still says 4
            record["attempts"].pop(1)
        made.write(tmp_path / "record/controls_records" / path.name, record)
    said = refusal(root, tmp_path, ASTRA, SOL, record=tmp_path / "record")
    assert "exp048_astra_head20's part 2 is not whole: it closed with 4 attempts admitted, 0 refused and" in said


def test_a_missing_part_record_is_refused_and_no_record_is_said(root, tmp_path):
    (first,) = made.RECORDS.glob("*/controls_records/exp051_sol_ctl25.run-50575365114-*.json")
    record = tmp_path / "record"
    made.write(record / "controls_records" / first.name, first.read_text("utf-8"))
    said = refusal(root, tmp_path, ASTRA, SOL, record=record)
    assert "have no admitted attempt in the controls records given" in said


# -- a made-up exp060, with the commands of the real one ---------------------------------------


def _judged(root: Path, run: Made, change=None) -> Path:
    """Judge a made-up exp060 with gpt-6-astra's marks and write its readout; returns the --record folder.

    ``change(task, row)`` edits a grade row. A task that left no file has no marks.
    """
    marks = {}
    for name in ASTRA:
        (path,) = (root / "data/grades").glob(f"{name}__*.json")
        grade = json.loads(path.read_text("utf-8"))
        marks.update({task["task_id"]: task for task in grade["tasks"]})
    report = run.self_report()
    handed_in = {row["task_id"] for row in report["task_results"] if row["deliverable_files"]}
    tasks = []
    for task in ORDER:
        row = json.loads(json.dumps(marks[task]))
        if task not in handed_in:
            row.update(error="no_deliverables", pct=0.0, pct_full_denominator=0.0, items=[], score_excluded_items=0)
        elif row["error"]:                                               # gpt-6-astra lost it, and this run did not
            row.update(error=None, pct=70.0, pct_full_denominator=70.0)
        if change is not None:
            change(task, row)
        tasks.append(row)
    grade.update(experiment_id=RUN, inference_model=made.MODEL, source_inference_experiment_id=RUN,
                 source_inference_revision=made.REVISION, tasks=tasks, expected_ordered_task_ids_sha256=None,
                 judge={**grade["judge"], "config_name": made.CONFIG},
                 runner_evidence={"observation": {"run_id": "61000000001", "run_attempt": "1"}})
    path = made.write(root / "data/grades" / (f"{RUN}__judge_gpt-5_6-sol__{made.CONFIG}__cfg_0__inference_"
                                              f"{made.REVISION}__src_0__v2.2.json"), grade)
    controls = made._registry()
    tenant = "tenant_observed_20261126"
    lines = [{"event": "open", "schema": "sol-batch-grading-journal-v1", "experiment_id": RUN,
              "config_name": made.CONFIG, "booking_basis": tenant,
              "booking_rates_sha256": controls.booking_source_sha256(tenant)}]
    for number, task in enumerate(sorted(handed_in)):
        lines += [{"event": "reserve", "ticket": f"g{number}", "task_id": task, "reserve_usd": "4.00000000"},
                  {"event": "settle", "ticket": f"g{number}", "spent_usd": "3.00000000"}]
    made.write(root / f"data/grades/_combined_usd/{RUN}/run-61000000001-1.combined_usd.jsonl",
               "".join(json.dumps({**line, "seq": seq}) + "\n" for seq, line in enumerate(lines)))
    record = root / "record"
    argv = ["--repo-root", str(root), "--measures", "--stage", RUN, str(path),
            str(made.write(record / "self_reports" / f"{RUN}.self_report.json", report)),
            "--json", str(record / f"stage_readouts/{RUN}.readout.json")]
    (record / "stage_readouts").mkdir(parents=True, exist_ok=True)
    for number in range(len(run.parts)):
        name = f"{RUN}.run-{made.PARTS[number]}-1.sol_batch_controls_condition_a.json"
        argv += ["--controls-record", RUN, str(made.write(record / "controls_records" / name, run.record(number)))]
    assert READOUT.main(argv) == 0
    return record


def _parts(*changes: Try) -> Made:
    """45 answers in three parts, with some attempts changed; several for one task stand in their order."""
    own: dict[int, list[Try]] = {}
    for step in changes:
        own.setdefault(step.place, []).append(step)
    steps = [own.get(place, [Try(place)]) for place in range(45)]
    return Made([[step for group in steps[start:start + 15] for step in group] for start in (0, 15, 30)])


def test_exp060_against_both_models(root, tmp_path, december, capsys):
    record = _judged(root, _parts())
    document = run_it(tmp_path, (RUN,), ASTRA, SOL, root=root, record=record)
    new, astra, sol = document["sides"]
    # The other two sides are what they were in December, whatever stands beside them.
    assert [astra, sol] == december["sides"]
    assert (new["side"], new["tasks_with_a_score"], new["lost_tasks"]) == ("gpt-6.2-astra", 45, [])
    assert new["used"] == {
        "tasks_started": 45, "minutes_per_task": "10.00", "tokens_not_computed": None, "tokens_per_task_at_least": None,
        "tokens_per_task": {"new_input": 81_000, "cached_input": 1_143_000, "output": 40_000},
        "booked_solving_usd": {"per_task": "3.00", "total": "135.00", "basis": "astra62_list_20261222"},
        "booked_judging_usd": {"per_task": "3.00", "total": "135.00", "basis": "tenant_observed_20261126"}}
    # It has gpt-6-astra's own marks, and 70 on the two tasks gpt-6-astra lost.
    to_astra, to_sol = document["comparisons"]
    assert [entry["gap"] for entry in to_astra["gaps"].values()] == ["+0.00", "+3.11", "+0.00", "+3.11"]
    assert [pair["gaps"]["scored_for_both"]["tasks"] for pair in (to_astra, to_sol)] == [43, 44]
    assert to_sol["gap_is"] == "gpt-6.2-astra minus gpt-5.6-sol"
    assert document["before_reporting"] == []
    out = capsys.readouterr().out
    assert "gpt-6.2-astra | exp060_a62_head45" in out and "Gap: gpt-6.2-astra minus gpt-6-astra" in out
    assert str(root) not in json.dumps(document)


def test_exp060_with_every_kind_of_loss(root, tmp_path):
    record = _judged(root, _parts(
        fails(0, made.BROKEN, "transport_error"), fails(1, made.TIMED_OUT, "timeout", seconds=1212.0),
        fails(2, made.TIMED_OUT, "timeout", seconds=900.0), fails(3, made.OWN_LIMIT, "timeout", seconds=1800.9),
        fails(4, made.HTTP_403, "permission_error"), Try(5, files=0), refused_for_rate(43, again=True), not_started(43),
        not_started(44)))
    # Before the list names anything, both time-outs and the refused sign-in count as the model's.
    first = run_it(tmp_path, (RUN,), ASTRA, root=root, record=record)
    assert first["sides"][0]["lost"] == {"azure": 2, "setup": 0, "model": 5, "judge": 0, "nobody": 1}
    assert len(first["before_reporting"]) == 3 and all("in the job log" in line for line in first["before_reporting"])
    named = [look_up(1, "azure_timeout", made.TIMED_OUT), look_up(4, "our_setup", made.HTTP_403)]
    made.write_list(root, *named)
    # A readout from before the list named them is refused: its rows still say the model.
    assert "make it again with scripts/sol_stage_readout.py" in refusal(root, tmp_path, (RUN,), ASTRA, record=record)
    record = _judged(root, _parts(
        fails(0, made.BROKEN, "transport_error"), fails(1, made.TIMED_OUT, "timeout", seconds=1212.0),
        fails(2, made.TIMED_OUT, "timeout", seconds=900.0), fails(3, made.OWN_LIMIT, "timeout", seconds=1800.9),
        fails(4, made.HTTP_403, "permission_error"), Try(5, files=0), refused_for_rate(43, again=True), not_started(43),
        not_started(44)))
    document = run_it(tmp_path, (RUN,), ASTRA, root=root, record=record)
    side = document["sides"][0]
    assert side["lost"] == {"azure": 3, "setup": 1, "model": 3, "judge": 0, "nobody": 1}
    assert {task["task_id"]: (task["how"], task.get("github_run")) for task in side["lost_tasks"]} == {
        ORDER[0]: ("azure", None), ORDER[1]: ("azure_timeout", made.PARTS[0]), ORDER[2]: ("unnamed_timeout", None),
        ORDER[3]: ("own_limit", None), ORDER[4]: ("setup_refusal", made.PARTS[0]), ORDER[5]: ("no_file", None),
        ORDER[43]: ("cut_by_cost_check", None), ORDER[44]: ("cost_check", None)}
    assert [line.split(":")[0] for line in document["before_reporting"]] == [f"{RUN} {ORDER[2]}"]
    # Whose a loss is changes no gap. The one attempt without tokens keeps the averages from being computed.
    assert document["comparisons"][0]["gaps"] == first["comparisons"][0]["gaps"]
    assert (side["used"]["tasks_started"], side["used"]["tokens_per_task"]) == (44, None)
    assert side["used"]["tokens_not_computed"] == "an attempt reported no tokens (1 of 44 tasks)"
    assert side["used"]["tokens_per_task_at_least"]["output"] < 40_000


def test_exp060_without_its_parts_records_has_no_tokens(root, tmp_path):
    record = _judged(root, _parts())
    for path in (record / "controls_records").iterdir():
        path.unlink()
    document = run_it(tmp_path, (RUN,), ASTRA, root=root, record=record)
    used = document["sides"][0]["used"]
    assert (used["tokens_per_task"], used["tokens_not_computed"]) == (
        None, "the parts' own records are not there (45 of 45 tasks)")
    assert used["booked_solving_usd"]["total"] == "135.00"
    # Nor can anybody see whether another model answered.
    assert document["before_reporting"] == [
        f"{RUN}: whether another model answered cannot be read. The parts' own records are not there"]


def test_exp060_with_failures_that_only_the_log_explains(root, tmp_path):
    parts = _parts(fails(0, made.RUNNER_ERROR, None), fails(1, made.HTTP_504, "timeout", seconds=1212.0),
                   fails(2, made.AT_CAPACITY, "turn_failed"), Try(3, says=made.NO_FILE, files=0))
    record = _judged(root, parts)
    document = run_it(tmp_path, (RUN,), ASTRA, root=root, record=record)

    def lost(document: dict) -> dict[str, tuple[str, str]]:
        return {task["task_id"]: (task["whose"], task["how"]) for task in document["sides"][0]["lost_tasks"]}

    assert lost(document) == {ORDER[0]: ("model", "not_looked_up"), ORDER[1]: ("model", "unnamed_timeout"),
                              ORDER[2]: ("model", "not_looked_up"), ORDER[3]: ("model", "no_file")}
    assert [line.split(":")[0] for line in document["before_reporting"]] == [f"{RUN} {task}" for task in ORDER[:3]]
    made.write_list(root, look_up(0, "not_azure", made.RUNNER_ERROR), look_up(1, "azure_fault", made.HTTP_504),
                    look_up(2, "azure_fault", made.AT_CAPACITY))
    record = _judged(root, parts)
    document = run_it(tmp_path, (RUN,), ASTRA, root=root, record=record)
    assert lost(document) == {ORDER[0]: ("model", "no_cause"), ORDER[1]: ("azure", "azure"),
                              ORDER[2]: ("azure", "azure"), ORDER[3]: ("model", "no_file")}
    assert document["before_reporting"] == []
    # A retry may take the two that are Azure's, and the timeout is no longer counted as one of our limit.
    readout = json.loads((record / f"stage_readouts/{RUN}.readout.json").read_text("utf-8"))
    causes = {row["task_id"]: row["cause"] for row in readout["tasks"]}
    assert [causes[task] in READOUT.RETRY_REPLACES for task in ORDER[:4]] == [False, True, True, False]
    measures = readout["summary"]["measures"]
    assert (measures["timeouts"]["timeouts"], measures["outcome_classes"]["timeout"]) == (0, 0)
    assert (measures["outcome_classes"]["azure_side"], measures["outcome_classes"]["unclassified"]) == (1, 1)


@pytest.mark.parametrize("points, asks", [(4.99, False), (5.0, True), (-4.99, False), (-5.0, True)])
def test_the_one_check_that_reads_the_score(root, tmp_path, points, asks):
    # Every answer is the same number of points from gpt-6-astra's, up or down, and out of 0 to 100 if need be.
    def moved(_task: str, row: dict) -> None:
        for key in ("pct", "pct_full_denominator"):
            row[key] = round(row[key] + points, 2)

    record = _judged(root, _parts(), moved)
    document = run_it(tmp_path, (RUN,), ASTRA, SOL, root=root, record=record)
    assert document["comparisons"][0]["gaps"]["scored_for_both"]["gap"] == f"{points:+.2f}"
    assert document["before_reporting"] == [
        f"gpt-6.2-astra minus gpt-6-astra is {points:+.2f}, 5 points or more: look for a fault in the files and the "
        "tool calls first (section 7)"] * asks
    # The check is made whichever side comes first, and also when a third model does.
    for sides, sign in (((ASTRA, (RUN,)), -1), ((SOL, (RUN,), ASTRA), 1)):
        found = RUNS.before_reporting(RUNS.read_sides(sides, ORDER, root, record))
        assert [f"is {sign * points:+.2f}, 5 points or more" in line for line in found] == [True] * asks
    # Every task moved alike, so the interval leaves 0 out and one setup is called higher.
    higher = "gpt-6.2-astra" if points > 0 else "gpt-6-astra"
    assert f"the setup with {higher} scored higher" in document["comparisons"][0]["sentence"]


def test_a_task_another_model_may_have_answered_goes_to_the_owner(root, tmp_path):
    record = _judged(root, _parts(Try(7, reroute=("gpt-6-astra", False)), Try(8, reroute=(
        "gpt-6.2-astra-2026-11-17", True))))
    (line,) = run_it(tmp_path, (RUN,), ASTRA, root=root, record=record)["before_reporting"]
    assert line == f"gpt-6.2-astra: another model may have answered {ORDER[7]}. Ask the owner"
