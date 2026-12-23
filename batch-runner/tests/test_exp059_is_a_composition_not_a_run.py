"""exp059 is a composition number, not a run, and nothing may take it.

``exp059_astra_full220`` is the dashboard entry for gpt-6-astra's 220 tasks,
composed offline from its four first-attempt runs (exp048 + exp050 + exp052 +
exp053) and one retry run by ``scripts/compose_full220.py``. The number is
reserved from 2026-12-23, before the last runs are graded, so these tests hold
both before the entry is committed and after. As for exp042
(``test_exp042_is_a_composition_not_a_run.py``), an ``exp059_*`` YAML, grading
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
COMPOSED_ID = "exp059_astra_full220"
FIRST_ATTEMPT = ["exp048_astra_head20", "exp050_astra_ext25", "exp052_astra_rest88", "exp053_astra_rest87"]
PAYLOAD = BATCH_RUNNER / "results" / COMPOSED_ID / "report" / "report_data.json"
PARTS_FILE = REPO_ROOT / "data" / "grades" / "_composite" / f"{COMPOSED_ID}.json"


def test_no_experiment_or_grading_config_claims_exp059():
    claimed = [
        str(path.relative_to(REPO_ROOT))
        for base in (BATCH_RUNNER / "experiments", BATCH_RUNNER / "grading_configs")
        for path in base.rglob("*")
        if path.name.startswith("exp059")
    ]
    assert claimed == [], f"exp059 is the Astra 220 composition, not a run: {claimed}"


def test_exp059_is_registered_nowhere_that_could_run_it():
    assert controls.registered_run(COMPOSED_ID) is None
    assert [key for key in controls.RUNS if key.startswith("exp059")] == []
    assert [a.experiment_id for a in grading.APPROVALS if a.experiment_id.startswith("exp059")] == []
    # Its first attempts are registered runs, and together they are the 220 tasks.
    assert sum(controls.RUNS[part].task_count for part in FIRST_ATTEMPT) == 220


def test_no_grade_file_claims_exp059():
    grades = REPO_ROOT / "data" / "grades"
    assert [path.name for path in grades.glob("*.json") if path.name.startswith("exp059")] == []


def test_the_entry_is_committed_whole_or_not_at_all():
    folders = [path.name for path in (BATCH_RUNNER / "results").iterdir()
               if path.is_dir() and re.match(r"^exp059", path.name)]
    assert folders in ([], [COMPOSED_ID])
    assert PAYLOAD.is_file() == PARTS_FILE.is_file() == bool(folders)
    if not folders:
        return
    report, spec = json.loads(PAYLOAD.read_text("utf-8")), json.loads(PARTS_FILE.read_text("utf-8"))
    assert report["meta"]["experiment_id"] == spec["id"] == COMPOSED_ID
    assert report["meta"]["publication_plan"] == "composed_from_parts"
    for parts in (report["meta"]["parts"], spec["parts"]):
        assert [part["experiment_id"] for part in parts if part["role"] == "first_attempt"] == FIRST_ATTEMPT
        assert [part["role"] for part in parts] == ["first_attempt"] * 4 + ["retry"]
    assert not (PAYLOAD.parent / "derived_cost.json").exists()
    assert not (PAYLOAD.parent / "report.md").exists()
