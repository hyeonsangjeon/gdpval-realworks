"""The Astra 220's one retry round: exp056_astra_retry, registered under the completion's approval of 2026-12-21.

Amendment 9 promised one retry round for gpt-6-astra's 220, for the first attempts that Azure ended, at what exp052 and
exp053 leave of USD 1,750. docs/astra-preregistration-amendment-15.md fixes its tasks and its ceiling. This file holds:

* the twelve tasks, in the first attempts' order, with both digests and the 608 rubric items. The four committed grades
  say which 20 tasks delivered no file, and docs/astra-lost-tasks.json says why for eight of them. The causes of the
  other twelve are typed in here from the runs' published reports, which scripts/compose_full220.py --retry-list reads.
  The thirteen other tasks without a score are not on the list;
* the sol_batch_controls.RUNS entry and its sol_batch_grading twin at USD 610, recomputed from exp052's and exp053's
  last committed USD journals and the completion's rate per rubric item, with the owner's answers as amendments 9, 13
  and 14 quote them;
* the experiment file as exp053_astra_rest87's with its own tasks and identity, and its config as exp053's;
* install() and the grade preflight: approved, refused before anything without the approval, and refused for a list that
  leaves a task out or adds one; and that a second dispatch would start from 0, as the amendment says;
* what an attempt that Azure refuses books, and the call counts behind exp053's red grade run.

Model-free and offline.
"""

from __future__ import annotations

import dataclasses
import json
import re
import socket
import statistics
from decimal import ROUND_CEILING, ROUND_FLOOR, Decimal
from types import SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
import sol_batch_grading as grading
import step8_grade as step8
from core.cost_receipts import STATE_ABANDONED, STATE_RESERVED
from core.experiment_config import ExperimentConfig

from .test_astra_220_registration import COMPLETION_CEILING, MEASURED, _base_order, _catalog
from .test_astra_panel_registration import (
    BATCH_RUNNER, EXPERIMENTS, GRADING_CONFIGS, INFERENCE_SHA, REPO_ROOT, _install, _never, _newline_sha,
    _preflight_argv, _task_ids, _withdrawn, _yaml,
)
from .test_astra_p2b_registration import _prose, _twin
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

EXP048, EXP050 = "exp048_astra_head20", "exp050_astra_ext25"
EXP052, EXP053 = "exp052_astra_rest88", "exp053_astra_rest87"
EXP056, CONFIG = "exp056_astra_retry", "exp056_v2_sol_max"
#: The four first-attempt runs, in the composition's order.
FIRST = (EXP048, EXP050, EXP052, EXP053)
DOC15 = REPO_ROOT / "docs/astra-preregistration-amendment-15.md"
GRADES = REPO_ROOT / "data/grades"
ORDERED_SHA256 = "2f83cdd179e2b7e9eb70dfbc2d8733e3ad886e059c5277a44b08d1cea978838f"
NEWLINE_SHA256 = "681a53fb0e767e9b4bab010564adc247e9161185bcb2c98f00f49ebd819a347c"
ITEMS = 608
#: The losses whose own run recorded the cause: ``transport_error`` in its published report. Typed in: no committed file
#: says it for all four.
TRANSPORT_ERROR = {"be830ca0": EXP048, "61f546a8": EXP050, "99ac6944": EXP052, "2fa8e956": EXP052}
#: The other tasks without a deliverable: the model's zeros, which no retry takes. Typed in from the runs' reports too.
NO_FILE_AND_NOT_AZURES = {
    "d025a41c": EXP052, "3a4c347c": EXP052, "5e2b6aab": EXP052, "ef8719da": EXP053, "0e386e32": EXP053,  # our limit
    "e4f664ea": EXP053, "1bff4551": EXP053,  # the content filter
    "2696757c": EXP052,  # no file was delivered
}
#: The grader's zeros: files were delivered, and the grade says why none was judged.
GRADER_SIDE = {"8079e27d": "selection_error", "46fc494e": "selection_error", "8077e700": "selection_error",
               "7de33b48": "selection_error", "5d0feb24": "all_items_score_excluded"}
#: What the last committed USD journal of each run closes at: its solve, the narrative and its grade.
COMMITTED = {EXP052: "607.53144564", EXP053: "532.43671651"}
CEILING, GRADING, ATTEMPT, BUDGET, ADMIT = (Decimal(value) for value in ("610", "50", "60", "560", "500"))
#: The owner's answers: the amendment that quotes each, and the words both registries repeat.
ANSWERS = {9: "보내", 13: "다시 푸는 게 나을 것 같아. 애저에서 끄는 거니까.", 14: "둘 다 추천. 1번 추천, 2번 추천."}


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in registration tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


def _graded(experiment_id: str) -> list[dict]:
    """The rows of a first-attempt run's one final Sol-judge grade, in the run's order."""
    config = controls.RUNS[experiment_id].grading_config_name
    paths = sorted(GRADES.glob(f"{experiment_id}__judge_gpt-5_6-sol__{config}__*.json"))
    assert len(paths) == 1, paths
    grade = json.loads(paths[0].read_text(encoding="utf-8"))
    assert grade["run_status"] == "final"
    assert [task["task_id"] for task in grade["tasks"]] == _task_ids(experiment_id)
    return grade["tasks"]


def _looked_up() -> dict[str, dict]:
    """docs/astra-lost-tasks.json's entries for these four runs, by the first eight characters of the task id."""
    entries = json.loads((REPO_ROOT / "docs/astra-lost-tasks.json").read_text(encoding="utf-8"))["tasks"]
    return {entry["task_id"][:8]: entry for entry in entries if entry["experiment_id"] in FIRST}


def _doc() -> str:
    return " ".join(DOC15.read_text(encoding="utf-8").split())


# -- the twelve tasks ---------------------------------------------------------------------


def test_the_list_is_every_azure_loss_of_the_four_runs_and_nothing_else():
    looked_up = _looked_up()
    assert {entry["verdict"] for entry in looked_up.values()} == {"azure_fault", "azure_timeout"}
    azures = {**TRANSPORT_ERROR, **{task: entry["experiment_id"] for task, entry in looked_up.items()}}
    assert len(azures) == len(TRANSPORT_ERROR) + len(looked_up) == 12
    # Every task of the 220 that delivered no file is Azure's loss or a named zero, never both and never neither.
    without_file = {row["task_id"][:8]: run for run in FIRST for row in _graded(run) if row["error"] == "no_deliverables"}
    assert not set(azures) & set(NO_FILE_AND_NOT_AZURES)
    assert without_file == {**azures, **NO_FILE_AND_NOT_AZURES} and len(without_file) == 20
    # In the first attempts' order: run by run, and each run's own order.
    assert _task_ids(EXP056) == [task for run in FIRST for task in _task_ids(run) if task[:8] in azures]


def test_the_thirteen_other_zeros_stay_and_the_amendment_names_each():
    rows = {row["task_id"][:8]: row for run in FIRST for row in _graded(run)}
    assert len(rows) == 220
    retried = {task[:8] for task in _task_ids(EXP056)}
    judged = {task for task, row in rows.items() if row["error"] is None}
    assert {task: rows[task]["error"] for task in set(rows) - judged - retried - set(NO_FILE_AND_NOT_AZURES)} == (
        GRADER_SIDE)
    assert len(judged) + len(retried) + len(NO_FILE_AND_NOT_AZURES) + len(GRADER_SIDE) == 220
    # 5d0feb24: the one file it delivered could not be opened for the judge, on every rubric item.
    unread = [task for run in FIRST for task in _graded(run) if task["task_id"].startswith("5d0feb24")][0]["items"]
    assert len(unread) == 46 and all(item["evidence"].startswith("required_visual_render_failed:") for item in unread)
    # The amendment's second table names exactly these thirteen.
    text = DOC15.read_text(encoding="utf-8")
    table = text[text.index("| Why | Tasks |"):text.index("Section 6 files the last five")]
    named = re.findall(r"\b[0-9a-f]{8}\b", table)
    assert len(named) == 13 and set(named) == set(NO_FILE_AND_NOT_AZURES) | set(GRADER_SIDE)


def test_the_list_has_the_digests_items_and_causes_amendment_15_gives():
    tasks, text = _task_ids(EXP056), DOC15.read_text(encoding="utf-8")
    assert len(tasks) == len(set(tasks)) == controls.RUNS[EXP056].task_count == 12
    assert controls.ordered_task_ids_sha256(tasks) == controls.RUNS[EXP056].ordered_task_ids_sha256 == ORDERED_SHA256
    assert _newline_sha(tasks) == NEWLINE_SHA256
    assert f"`{ORDERED_SHA256}`" in text and f"`{NEWLINE_SHA256}`" in text
    assert sum(_catalog()[task]["rubric_item_count"] for task in tasks) == ITEMS
    assert f"Catalogue rubric items: {ITEMS}." in text and set(tasks) <= set(_base_order())
    # Each row of the first table: the task, its run, and the words of its log line or its recorded cause.
    rows = re.findall(r"^\| (\d+) \| `([0-9a-f-]{36})` \| (exp\d+) \| (.+?) \| (.+?) \|$", text, flags=re.MULTILINE)
    assert [int(number) for number, *_rest in rows] == list(range(1, 13)) and [row[1] for row in rows] == tasks
    said = {"HTTP 408": "unexpected status 408", "request timed out": "✗ the Codex turn failed: request timed out",
            "high demand": "high demand", "stream disconnected, idle timeout": "idle timeout waiting for SSE"}
    looked_up = _looked_up()
    for _number, task, run, cause, basis in rows:
        if cause == "`transport_error`":
            assert TRANSPORT_ERROR[task[:8]][:6] == run and basis == "section 6"
            continue
        entry = looked_up[task[:8]]
        assert entry["experiment_id"][:6] == run and said[cause] in entry["log_line"], task
        assert (entry["verdict"] == "azure_timeout") == basis.startswith("amendment"), task
    assert [row[4] for row in rows].count("amendments 13 and 14") == [row[3] for row in rows].count("HTTP 408") == 2


# -- the registry entry -------------------------------------------------------------------


def test_the_run_is_registered_exactly_and_approved_with_the_owners_own_words():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    run, twin, exp053 = controls.RUNS[EXP056], grading.EXP056_ASTRA_RETRY, controls.RUNS[EXP053]
    # exp053's entries, apart from the identity, the tasks and the money.
    assert run == dataclasses.replace(
        exp053, experiment_id=EXP056, grading_config_name=CONFIG, task_count=12,
        ordered_task_ids_sha256=ORDERED_SHA256, approval=run.approval, ceiling_usd=CEILING, grading_reserve_usd=GRADING)
    assert (run.attempt_reserve_usd, run.solve_budget_usd, run.admit_while_at_most_usd) == (ATTEMPT, BUDGET, ADMIT)
    assert (run.prior_lineage_spend_usd, dict(run.lost_booking_usd)) == (Decimal(0), {})
    assert _twin(EXP056) is twin is grading.APPROVALS[25]
    assert twin == dataclasses.replace(
        _twin(EXP053), experiment_id=EXP056, config_name=CONFIG, ceiling_usd=CEILING, approved=twin.approved)
    grading.check_run_ordinal(twin, 1)
    # The words are the amendments', and both sides quote the same three answers and no other.
    for text in (run.approval, twin.approved):
        assert re.findall(r'"([^"]+)"', text) == list(ANSWERS.values())
        assert "USD 1,750" in text and f"USD {CEILING}" in text and "one retry round" in text
    assert run.approval.startswith("owner 2026-12-21 (") and twin.approved.startswith("2026-12-21 owner (")
    assert f"USD {CEILING} = {BUDGET} solve + {GRADING} grading" in run.approval
    for number, words in ANSWERS.items():
        quoted = (REPO_ROOT / f"docs/astra-preregistration-amendment-{number}.md").read_text(encoding="utf-8")
        assert words in " ".join(quoted.split()) and words in _doc(), number


def _committed(experiment_id: str) -> Decimal:
    """What the run's last USD journal closes at, checked against the solve and every grading journal it adds up."""
    folder = GRADES / "_combined_usd" / experiment_id
    journals = [[json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
                for path in folder.glob("run-*.combined_usd.jsonl")]
    journals.sort(key=lambda events: events[0]["opened_at"])
    assert {(events[0]["event"], events[0]["experiment_id"], events[-1]["event"], events[-1]["pending_usd"])
            for events in journals} == {("open", experiment_id, "close", "0.00000000")}
    last = journals[-1]
    assert last[-1]["step8_exit"] == 0 and {events[0]["solve_usd"] for events in journals} == {last[0]["solve_usd"]}
    parts = [Decimal(last[0]["solve_usd"]), Decimal(last[0]["narrative_allowance_usd"]),
             *(Decimal(events[-1]["spent_usd"]) for events in journals)]
    assert sum(parts) == Decimal(last[-1]["committed_usd"])
    return Decimal(last[-1]["committed_usd"])


def test_the_ceiling_is_what_exp052_and_exp053_left_of_the_approved_1750():
    run = controls.RUNS[EXP056]
    committed = {name: _committed(name) for name in (EXP052, EXP053)}
    assert committed == {name: Decimal(value) for name, value in COMMITTED.items()}
    left = COMPLETION_CEILING - sum(committed.values())
    assert left == Decimal("610.03183785")
    assert run.ceiling_usd == (left / 5).to_integral_value(rounding=ROUND_FLOOR) * 5 == CEILING <= left
    # The grading reserve is the completion's own rule (amendment 9, section 3) over this run's rubric items.
    graded = sum(Decimal(figures[1]) for figures in MEASURED.values())
    judged = sum(figures[2] for figures in MEASURED.values())
    figure = graded / judged * ITEMS * Decimal("1.15") + run.narrative_allowance_usd
    assert figure.quantize(Decimal("0.01")) == Decimal("47.86")
    assert run.grading_reserve_usd == (figure / 5).to_integral_value(rounding=ROUND_CEILING) * 5 == GRADING
    # All the rest is the solve budget, less one attempt reserve at the admission line.
    assert run.solve_budget_usd == CEILING - GRADING == BUDGET
    assert run.admit_while_at_most_usd == BUDGET - controls.PROFILES[run.model].solve_bases[
        run.booking_basis].attempt_reserve_usd == ADMIT
    text = DOC15.read_text(encoding="utf-8")
    for row in (f"| exp052_astra_rest88 committed | {COMMITTED[EXP052]} |",
                f"| exp053_astra_rest87 committed | {COMMITTED[EXP053]} |", f"| Left | {left} |",
                f"| **Ceiling, down to the USD 5 below** | **{CEILING}** |",
                f"0.06559 x {ITEMS} x 1.15 + 2.00 = 47.86, up to the next USD 5 | {GRADING} |",
                f"| Solve budget: all the rest | {BUDGET} |", f"(one attempt reserve of {ATTEMPT} less) | {ADMIT} |"):
        assert row in text, row
    # Under the plan's USD 3,000: what amendment 9 says was booked before it, these two runs, and this ceiling.
    assert "about USD 846" in " ".join((REPO_ROOT / "docs/astra-preregistration-amendment-9.md").read_text(
        encoding="utf-8").split())
    total = 846 + sum(committed.values()) + CEILING
    assert f"about {total.quantize(Decimal(1)):,}" in _doc() and total < 3000


def test_a_refused_first_request_books_60_each_time_and_an_attempt_that_never_began_nothing():
    run = controls.RUNS[EXP056]
    rates = controls.load_booking_rates(run.booking_basis)
    # The prompt is the one item of a turn whose first request was refused (test_astra62_codex_loopback.py).
    refused = {"error_category": "rate_limited", "items_seen": 1}
    booked = [controls.book_row({"state": state}, rates=rates, reserve=run.attempt_reserve_usd, evidence=refused)[0]
              for state in (STATE_RESERVED, STATE_ABANDONED)]
    assert booked == [ATTEMPT, Decimal(0)]
    attempts = _yaml(EXPERIMENTS / f"{EXP056}.yaml")["execution"]["max_retries"] + 1
    assert attempts == 4 and f"four times books {attempts * ATTEMPT}." in _doc()
    assert "four attempts at most, as in every run (section 3). An attempt that never began books nothing." in _doc()


def test_no_call_of_exp053s_red_grade_run_is_missing_from_the_money():
    (ledger,) = GRADES.glob(f"{EXP053}__*.cost_ledger.jsonl")
    calls = [json.loads(line)["task_id"][:8] for line in ledger.read_text(encoding="utf-8").splitlines()]
    settled = sum(json.loads(line)["event"] == "settle"
                  for path in (GRADES / "_combined_usd" / EXP053).glob("run-*.combined_usd.jsonl")
                  for line in path.read_text(encoding="utf-8").splitlines())
    row = next(row for row in _graded(EXP053) if row["task_id"].startswith("552b7dd0"))
    counted = row["judge_call_count"] + row["perception_call_count"]
    assert (counted, calls.count("552b7dd0"), len(calls), settled) == (162, 161, 9844, 9844)
    assert f"the grade counts {counted} calls for task 552b7dd0, and its cost ledger holds 161." in _doc()
    assert f"the ledger holds {settled:,} calls, and so do the run's three USD journals together" in _doc()


def test_the_averages_amendment_15_was_written_with_are_the_committed_grades():
    rows = [row for run in FIRST for row in _graded(run)]
    judged = [row["pct"] for row in rows if row["error"] is None]
    average, with_zeros = statistics.mean(judged), sum(row["pct"] for row in rows) / 220
    assert (len(judged), f"{average:.2f}", f"{with_zeros:.2f}") == (195, "84.62", "75.01")
    assert (f"{len(judged)} of the 220 first attempts have a score. They average {average:.2f}, and {with_zeros:.2f} "
            f"with the other {220 - len(judged)} as 0.") in _doc()
    assert f"by at most {12 / 220 * 100:.2f} points (12 of 220)" in _doc()


# -- the files ----------------------------------------------------------------------------


def test_the_experiment_file_is_exp053s_with_its_own_tasks():
    text = (EXPERIMENTS / f"{EXP056}.yaml").read_text(encoding="utf-8")
    exp053_text = (EXPERIMENTS / f"{EXP053}.yaml").read_text(encoding="utf-8")
    document, exp053 = yaml.safe_load(text), yaml.safe_load(exp053_text)
    # Byte for byte: what is fixed and what changes, then everything from the condition on.
    assert text[text.index("\ncondition_a:\n"):] == exp053_text[exp053_text.index("\ncondition_a:\n"):]
    assert text[text.index("\ncontrol:\n"):text.index("\ndata:\n")] == (
        exp053_text[exp053_text.index("\ncontrol:\n"):exp053_text.index("\ndata:\n")])
    assert set(document) == set(exp053)
    assert document["data"] == {**exp053["data"], "source": f"HyeonSang/{EXP056}",
                                "filter": {**exp053["data"]["filter"], "task_ids": _task_ids(EXP056)}}
    experiment = document["experiment"]
    assert set(experiment) == set(exp053["experiment"]) and experiment["author"] == exp053["experiment"]["author"]
    assert (experiment["id"], experiment["created_at"]) == (EXP056, "2026-12-24")
    assert experiment["description"].endswith("Approved 2026-12-21.")
    # batch-run.yml's own checks of the file and its title.
    config = ExperimentConfig.from_yaml(str(EXPERIMENTS / f"{EXP056}.yaml"))
    assert config.validate() == [] and config.experiment_id == EXP056 and len(experiment["name"]) <= 200
    header = _prose(text.split("\nexperiment:")[0])
    for phrase in ('Owner decision 2026-12-21 ("보내"', "USD 1,750", *(f'"{words}"' for words in ANSWERS.values()),
                   COMMITTED[EXP052], COMMITTED[EXP053], f"{ITEMS} catalogue rubric items",
                   f"USD {CEILING} = {BUDGET} solve + {GRADING} grading", f"booked solve spend <= {ADMIT}",
                   f"USD {CEILING} for this run's solve and its grade together", "there is no second round",
                   "four attempts at most", "that they are solved again",
                   "docs/astra-preregistration-amendment-15.md"):
        assert phrase in header, phrase
    assert ORDERED_SHA256[:8] in text


def test_the_relay_legs_cover_twelve_turns_at_our_own_limit():
    execution = _yaml(EXPERIMENTS / f"{EXP056}.yaml")["execution"]
    assert (execution["relay_max_runs"] + 1) * execution["wall_timeout"] >= 12 * execution["timeout"] / 60


def test_the_config_is_exp053s_with_its_own_identity(monkeypatch):
    text = (GRADING_CONFIGS / f"{CONFIG}.yaml").read_text(encoding="utf-8")
    exp053_text = (GRADING_CONFIGS / "exp053_v2_sol_max.yaml").read_text(encoding="utf-8")
    template = (BATCH_RUNNER / grading.TEMPLATE).read_text(encoding="utf-8")
    assert text[text.index("\njudge:"):] == exp053_text[exp053_text.index("\njudge:"):] == (
        template[template.index("\njudge:"):])
    config = yaml.safe_load(text)
    assert set(config) == set(yaml.safe_load(exp053_text)) and config["config_name"] == CONFIG
    assert EXP056 in config["description"] and "sol_batch_grading.APPROVALS" in config["description"]
    monkeypatch.chdir(BATCH_RUNNER)
    path = f"grading_configs/{CONFIG}.yaml"
    out = grading.check_name_budget(step8, config, path, EXP056, INFERENCE_SHA)
    assert len(out.stem.encode("utf-8")) + grading.CHECKPOINT_TMP_EXTRA <= grading.NAME_MAX


# -- approved, and refused before anything otherwise --------------------------------------


def test_install_refuses_the_retry_without_its_approval_before_anything(tmp_path, monkeypatch):
    _withdrawn(monkeypatch, EXP056)
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, EXP056)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]


def test_the_retry_installs_with_its_money_and_the_astra_catalog(tmp_path, monkeypatch, unit_runner, ledgers):
    for name in ("GITHUB_RUN_ID", "GDPVAL_RELAY_LINEAGE_ID"):
        monkeypatch.delenv(name, raising=False)
    run, ledger = controls.RUNS[EXP056], ledgers()
    executor, settings = _executor(ledger, _settings(model=run.model))
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP056,
                                                           task_ids=_task_ids(EXP056)))
    assert session.run is run
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    assert (header["registered_run"]["approval"], header["registered_run"]["ordered_task_ids_sha256"],
            header["registered_run"]["task_count"]) == (run.approval, ORDERED_SHA256, 12)
    assert {key: Decimal(header["usd"][key]) for key in (
        "ceiling", "grading_reserve", "attempt_reserve", "solve_budget", "admit_while_spend_at_most")} == {
        "ceiling": CEILING, "grading_reserve": GRADING, "attempt_reserve": ATTEMPT, "solve_budget": BUDGET,
        "admit_while_spend_at_most": ADMIT}
    # A second dispatch would start from here again: nothing carries this run's spend over (the amendment, section 6).
    assert {key: Decimal(header["usd"][key]) for key in ("prior_lineage_spend_usd", "prior_legs_spend_usd")} == {
        "prior_lineage_spend_usd": Decimal(0), "prior_legs_spend_usd": Decimal(0)}
    assert "Nothing in the code stops a second dispatch.** It would start its count at 0" in _doc()
    assert header["catalog"]["path"] == controls.ASTRA_CATALOG_RELATIVE
    assert header["requested"] == {"model": run.model, "reasoning_effort": "max", "model_context_window": 1_000_000}


@pytest.mark.parametrize("change", ["one_left_out", "one_of_our_own_timeouts_added", "another_order"])
def test_the_retry_takes_its_own_twelve_tasks_only(tmp_path, monkeypatch, unit_runner, ledgers, change):
    tasks = _task_ids(EXP056)
    own_limit = next(task for task in _task_ids(EXP052) if task.startswith("d025a41c"))
    asked = {"one_left_out": tasks[:-1], "one_of_our_own_timeouts_added": [*tasks, own_limit],
             "another_order": tasks[::-1]}[change]
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings(model=controls.ASTRA_MODEL))
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_task_set_drift$"):
        controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=EXP056,
                                                     task_ids=asked))
    assert executor.runner is runner


def test_the_preflight_refuses_without_the_approval_and_admits_with_it(monkeypatch, capsys):
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))

    class Reached(Exception):
        pass

    def preflight(*args, **kwargs):
        raise Reached
    monkeypatch.setattr(grading, "preflight", preflight)
    assert grading.approval_for(EXP056, f"grading_configs/{CONFIG}.yaml") is _twin(EXP056)
    with pytest.raises(Reached):
        grading.main(_preflight_argv(EXP056, CONFIG))
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        dataclasses.replace(approval, approved=None, ceiling_usd=None) if approval.experiment_id == EXP056
        else approval for approval in grading.APPROVALS))
    assert grading.approval_problems() == []
    capsys.readouterr()
    assert grading.main(_preflight_argv(EXP056, CONFIG)) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED
    assert "registered but not approved for spending" in refusal["detail"]


@pytest.mark.parametrize("experiment_id, config_name", [
    (EXP056, "exp053_v2_sol_max"), (EXP053, CONFIG), (EXP048, CONFIG), (EXP056, "exp060_v2_sol_max")])
def test_the_config_grades_the_retry_only(monkeypatch, experiment_id, config_name):
    monkeypatch.chdir(BATCH_RUNNER)
    with pytest.raises(grading.CombinedUsdRefused, match="only grade each other"):
        grading.approval_for(experiment_id, f"grading_configs/{config_name}.yaml")
