"""exp042 is a composition number, not a run, and nothing may take it.

``exp042_sol_full220`` is the dashboard entry for GPT-5.6 Sol's 220 tasks,
composed offline from four published runs (exp037 + exp039 + exp040, with
exp041's retry) by ``scripts/compose_sol220_report.py``. No experiment YAML,
grading config, ``sol_batch_controls`` RUNS entry, grading approval or
HuggingFace dataset exists for it, so nothing can dispatch it and step 0 can
never create a dataset under its name. These tests keep it that way: a later
``exp042_*`` YAML, grading config, results folder or grade file would put a
second meaning on the number the dashboard already shows
(``batch-runner/docs/run_records/README.md``).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import sol_batch_controls as controls
import sol_batch_grading as grading

BATCH_RUNNER = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER.parent
COMPOSED_ID = "exp042_sol_full220"


def _short_id(name: str) -> str | None:
    match = re.match(r"^(exp\d+[a-z]*)", name)
    return match.group(1) if match else None


def test_no_experiment_or_grading_config_claims_exp042():
    claimed = [
        str(path.relative_to(REPO_ROOT))
        for base in (BATCH_RUNNER / "experiments", BATCH_RUNNER / "grading_configs")
        for path in base.rglob("*")
        if path.name.startswith("exp042")
    ]
    assert claimed == [], f"exp042 is the Sol 220 composition, not a run: {claimed}"
    # Teeth: both trees are where a run's configuration lives.
    assert any((BATCH_RUNNER / "experiments").glob("exp041*.yaml"))
    assert any((BATCH_RUNNER / "grading_configs").glob("exp041*.yaml"))


def test_exp042_is_registered_nowhere_that_could_run_it():
    assert controls.registered_run(COMPOSED_ID) is None
    assert [key for key in controls.RUNS if key.startswith("exp042")] == []
    assert [a.experiment_id for a in grading.APPROVALS if a.experiment_id.startswith("exp042")] == []
    # The parts are registered runs; the composition is not one of them.
    for part in ("exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97", "exp041_sol_retry10"):
        assert controls.registered_run(part) is not None, part


def test_exp042_is_one_results_folder_and_it_is_composed():
    folders = [p.name for p in (BATCH_RUNNER / "results").iterdir()
               if p.is_dir() and _short_id(p.name) == "exp042"]
    assert folders == [COMPOSED_ID]
    report_dir = BATCH_RUNNER / "results" / COMPOSED_ID / "report"
    report = json.loads((report_dir / "report_data.json").read_text("utf-8"))
    assert report["meta"]["experiment_id"] == COMPOSED_ID
    assert report["meta"]["publication_plan"] == "composed_from_parts"
    assert report["meta"]["parts"], "a composed report names the runs it was read from"
    assert not (report_dir / "derived_cost.json").exists()
    assert not (report_dir / "report.md").exists()


def test_no_grade_file_claims_exp042():
    grades = REPO_ROOT / "data" / "grades"
    assert [p.name for p in grades.glob("*.json") if p.name.startswith("exp042")] == []
    assert (grades / "_composite" / f"{COMPOSED_ID}.json").is_file()
