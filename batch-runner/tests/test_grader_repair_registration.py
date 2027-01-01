"""The twelve repeats of the grader repair (docs/grader-repair-20270102.md), as they are registered.

Each config pins exactly the answers that the public list names for its run, at the revision that the published grade
read, and copies every judging block from the template. Until the owner approves them none of them opens.
"""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path

import pytest
import yaml

import sol_batch_grading as grading
import step8_grade as step8

BATCH_RUNNER = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER.parent
LIST = json.loads((BATCH_RUNNER / "docs/run_records/grader_repair_20270102/list.json").read_text(encoding="utf-8"))
RUNS = [row[0] for row in grading.REPAIR_RUNS]
ENTRY = dict(zip(RUNS, grading.REPAIR))


def _config(run: str) -> tuple[dict, str]:
    text = (BATCH_RUNNER / f"grading_configs/{ENTRY[run].config_name}.yaml").read_text(encoding="utf-8")
    return yaml.safe_load(text), text


def _listed(run: str) -> set[str]:
    return {answer["task_id"] for answer in LIST["judged_again"] if answer["run"] == run}


def test_the_list_is_what_the_rules_say():
    text = (REPO_ROOT / "docs/grader-repair-20270102.md").read_text(encoding="utf-8")
    again = LIST["judged_again"]
    assert len(again) == 68 and sum(answer["lines"] for answer in again) == 3283
    assert len({(answer["entry"], answer["task_id"]) for answer in again}) == 68
    for entry, model in (("exp042_sol_full220", "gpt-5.6-sol"), ("exp059_astra_full220", "gpt-6-astra"),
                         ("exp065_a62_full220", "gpt-6.2-astra")):
        rows = [answer for answer in again if answer["entry"] == entry]
        counts = [sum(reason in answer["because"] for answer in rows) for reason in ("files", "text", "results")]
        assert f"| `{entry}` | {model} | {len(rows)} | {' | '.join(map(str, counts))} |" in text
    assert sum(len(answer["because"]) > 1 for answer in again) == 3
    assert len(LIST["only_helper_files_set_aside"]) == 34
    listed = {(answer["entry"], answer["task_id"]) for answer in again}
    assert not listed & {(a["entry"], a["task_id"]) for a in LIST["only_helper_files_set_aside"]}
    # Nobody opens the answers to this one.
    assert all(not task.startswith("0818571f") for _entry, task in listed)


def test_the_repeats_are_the_runs_on_the_list_and_nothing_else():
    assert RUNS == sorted({answer["run"] for answer in LIST["judged_again"]}) and len(RUNS) == 12
    assert grading.REPAIR == grading.APPROVALS[-12:]
    assert grading.approval_problems() == []
    assert sum(Decimal(row[2]) for row in grading.REPAIR_RUNS) == 400


@pytest.mark.parametrize("run", RUNS)
def test_each_config_pins_the_listed_answers_and_copies_the_judge(run):
    config, text = _config(run)
    entry, template = ENTRY[run], (BATCH_RUNNER / grading.TEMPLATE).read_text(encoding="utf-8")
    assert config["config_name"] == entry.config_name == f"{run.split('_')[0]}_repair"
    assert text[text.index("\njudge:\n"):] == template[template.index("\njudge:\n"):]
    pinned = config["rerun_identity"]
    ids = pinned["task_ids"]
    assert pinned["experiment_id"] == entry.experiment_id == run
    assert pinned["expected_task_count"] == len(ids) and set(ids) == _listed(run)
    assert pinned["inference_revision"] == entry.inference_revision
    assert step8._ordered_task_ids_sha256(ids) == entry.task_ids_sha256
    experiment = yaml.safe_load((BATCH_RUNNER / f"experiments/{run}.yaml").read_text(encoding="utf-8"))
    order = experiment["data"]["filter"]["task_ids"]
    assert ids == [task for task in order if task in set(ids)]
    assert entry.run_ordinal == 3 and entry.judge_model == grading.SOL_JUDGE
    assert grading.journal_directory("", run, entry) == grading.JOURNAL_DIR / run / "_repeats/run-003"


@pytest.mark.parametrize("run", RUNS)
def test_each_reads_the_answers_that_the_published_grade_read(run):
    found = list((REPO_ROOT / "data/grades").glob(f"{run}__*.json"))
    if not found:
        pytest.skip("the published grades are not in this checkout")
    (path,) = found
    grade = json.loads(path.read_text(encoding="utf-8"))
    assert grade["source_inference_revision"] == ENTRY[run].inference_revision
    assert _listed(run) <= {task["task_id"] for task in grade["tasks"]}
    lines = {task["task_id"]: len(task["items"]) for task in grade["tasks"]}
    assert all(answer["lines"] == lines[answer["task_id"]] for answer in LIST["judged_again"] if answer["run"] == run)


@pytest.mark.parametrize("run", RUNS)
def test_none_opens_before_the_owner_approves_it(run, monkeypatch):
    monkeypatch.chdir(BATCH_RUNNER)
    config = f"grading_configs/{ENTRY[run].config_name}.yaml"
    if grading.REPAIR_APPROVED is None:
        assert ENTRY[run].ceiling_usd is None
        with pytest.raises(grading.CombinedUsdRefused, match="registered but not approved for spending"):
            grading.approval_for(run, config)
    else:
        assert grading.approval_for(run, config) is ENTRY[run]
        assert ENTRY[run].ceiling_usd == Decimal(next(row[2] for row in grading.REPAIR_RUNS if row[0] == run))
