"""exp065 is a composition number, not a run, and nothing may take it.

``exp065_a62_full220`` is the dashboard entry for gpt-6.2-astra's 220 tasks,
composed offline from its three first-attempt runs (exp060 + exp061 + exp062)
and one retry run (exp064) by ``scripts/compose_full220.py``. Amendment 2 to the
model's registration kept the number for it. As for exp059
(``test_exp059_is_a_composition_not_a_run.py``), an ``exp065_*`` YAML, grading
config, registry entry or grade file would put a second meaning on it.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import sol_batch_controls as controls
import sol_batch_grading as grading

BATCH_RUNNER = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER.parent
COMPOSED_ID = "exp065_a62_full220"
FIRST_ATTEMPT = ["exp060_a62_head45", "exp061_a62_rest88", "exp062_a62_rest87"]
PAYLOAD = BATCH_RUNNER / "results" / COMPOSED_ID / "report" / "report_data.json"
PARTS_FILE = REPO_ROOT / "data" / "grades" / "_composite" / f"{COMPOSED_ID}.json"


def test_no_experiment_or_grading_config_claims_exp065():
    claimed = [
        str(path.relative_to(REPO_ROOT))
        for base in (BATCH_RUNNER / "experiments", BATCH_RUNNER / "grading_configs")
        for path in base.rglob("*")
        if path.name.startswith("exp065")
    ]
    assert claimed == [], f"exp065 is the composition of gpt-6.2-astra's 220, not a run: {claimed}"


def test_exp065_is_registered_nowhere_that_could_run_it():
    assert controls.registered_run(COMPOSED_ID) is None
    assert [key for key in controls.RUNS if key.startswith("exp065")] == []
    assert [a.experiment_id for a in grading.APPROVALS if a.experiment_id.startswith("exp065")] == []
    # Its first attempts are registered runs, and together they are the 220 tasks.
    assert sum(controls.RUNS[part].task_count for part in FIRST_ATTEMPT) == 220


def test_no_grade_file_claims_exp065():
    grades = REPO_ROOT / "data" / "grades"
    assert [path.name for path in grades.glob("*.json") if path.name.startswith("exp065")] == []


def test_the_entry_is_committed_whole():
    folders = [path.name for path in (BATCH_RUNNER / "results").iterdir()
               if path.is_dir() and re.match(r"^exp065", path.name)]
    assert folders == [COMPOSED_ID] and PAYLOAD.is_file() and PARTS_FILE.is_file()
    report, spec = json.loads(PAYLOAD.read_text("utf-8")), json.loads(PARTS_FILE.read_text("utf-8"))
    assert report["meta"]["experiment_id"] == spec["id"] == COMPOSED_ID
    assert report["meta"]["publication_plan"] == "composed_from_parts"
    for parts in (report["meta"]["parts"], spec["parts"]):
        assert [part["experiment_id"] for part in parts if part["role"] == "first_attempt"] == FIRST_ATTEMPT
        assert [part["role"] for part in parts] == ["first_attempt"] * 3 + ["retry"]
    assert not (PAYLOAD.parent / "derived_cost.json").exists()
    assert not (PAYLOAD.parent / "report.md").exists()
