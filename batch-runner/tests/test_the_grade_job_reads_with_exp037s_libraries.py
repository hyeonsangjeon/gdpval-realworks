"""Every stage of the Sol 220 is graded with the libraries exp037 was graded with.

requirements.txt and requirements-renderer.txt only give lower bounds, so the
grade job used to install whatever was newest that day: exp035 rendered PDFs
with PyMuPDF 1.28.2, exp036 and exp037 with 2.1, and exp037's two chunks even
differed in trimesh. The grade job and its free dry run now install under
grading_constraints/exp037_grade_environment.txt, the versions exp037's final
chunk installed. That file sits outside the grader source hash on purpose, so
exp039 and exp040 keep exp037's grader identity, and inside GRADING_INPUT_PATHS,
so changing it mid-lineage still refuses a chunk. Model-free and offline.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path

import pytest
import yaml

import step8_grade

REPO_ROOT = Path(__file__).resolve().parents[2]
BATCH_ROOT = REPO_ROOT / "batch-runner"
WORKFLOW = REPO_ROOT / ".github/workflows/grade-run.yml"
CONSTRAINTS = "grading_constraints/exp037_grade_environment.txt"
EXP037_GRADE = sorted((REPO_ROOT / "data/grades").glob(
    "exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__*__v2.2.json"))

#: What exp037's grade job reported installing for the libraries the judge's
#: read_deliverable tools and the renderer use to see a deliverable.
EXP037_RENDERERS = {"PyMuPDF": "2.1", "openpyxl": "3.1.5", "python-pptx": "1.0.2",
                    "python-docx": "1.2.0", "Pillow": "13.0.0"}


def _pins() -> dict[str, str]:
    pins = {}
    for line in (BATCH_ROOT / CONSTRAINTS).read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        match = re.fullmatch(r"([A-Za-z0-9][A-Za-z0-9._-]*)==([0-9][A-Za-z0-9.+!_-]*)", line)
        assert match, f"not an exact pin: {line!r}"
        assert match[1].lower() not in {name.lower() for name in pins}, f"pinned twice: {match[1]}"
        pins[match[1]] = match[2]
    return pins


def _install_step(job: str) -> str:
    steps = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))["jobs"][job]["steps"]
    (step,) = [s for s in steps if s.get("name") == "Install dependencies"]
    return step["run"]


@pytest.mark.parametrize("job", ["grade-dry-run", "grade"])
def test_the_paid_grade_and_its_dry_run_install_under_the_constraints(job):
    run = _install_step(job)
    assert f"pip install -r requirements.txt -c {CONSTRAINTS}" in run


def test_the_constraints_hold_exp037s_renderer_versions():
    pins = _pins()
    for name, version in EXP037_RENDERERS.items():
        assert pins.get(name) == version, name
    # Every package requirements-renderer.txt declares is pinned, so none of
    # them can move under a later stage.
    declared = [re.split(r"[<>=!~ ]", line, maxsplit=1)[0]
                for line in (BATCH_ROOT / "requirements-renderer.txt").read_text(encoding="utf-8").splitlines()
                if line.strip() and not line.startswith("#")]
    assert declared and {name.lower() for name in declared} <= {name.lower() for name in pins}


def _exp037_hash(batch_root: Path, config: dict, monkeypatch=None, seen=None) -> str:
    cwd = os.getcwd()
    try:
        os.chdir(batch_root)
        if seen is not None:
            # Record the closure the hash reads, through step8's own checks.
            checked = step8_grade._checked_grader_source_file
            checked_config = step8_grade._checked_repository_config_file

            def grader_file(root, path):
                result = checked(root, path)
                seen.append(result[0])
                return result

            def config_file(root, path):
                result = checked_config(root, path)
                seen.append(result[0])
                return result

            monkeypatch.setattr(step8_grade, "_checked_grader_source_file", grader_file)
            monkeypatch.setattr(step8_grade, "_checked_repository_config_file", config_file)
        return step8_grade.compute_grader_source_hash(
            "grading_configs/exp037_v2_sol_max.yaml", config, batch_root=batch_root)
    finally:
        os.chdir(cwd)
        if monkeypatch is not None:
            monkeypatch.undo()


def test_the_constraints_are_outside_the_grader_identity(tmp_path, monkeypatch):
    from .test_astra_pr_b_overlay import restore_pre_astra_pr_b_bytes
    from .test_grader_repair_overlay import ADDED_BY_THE_REPAIR, CHANGED_BY_THE_REPAIR, before_the_repair

    assert len(EXP037_GRADE) == 1, EXP037_GRADE
    grade = json.loads(EXP037_GRADE[0].read_text(encoding="utf-8"))
    assert grade["grader_source_hash"].startswith("87edec6c804a433a")
    config_path = BATCH_ROOT / "grading_configs/exp037_v2_sol_max.yaml"
    config = yaml.safe_load(config_path.read_text(encoding="utf-8"))
    closure_files: list[str] = []
    this_tree = _exp037_hash(BATCH_ROOT, config, monkeypatch, closure_files)
    # PR-B moves the grader identity once: its one-line core/codex_runner.py
    # change is in the closure. exp037's published grade keeps its hash and
    # name; regrades after PR-B get new src_ names. The grader repair of
    # 2027-01-02 moves it a second time.
    assert this_tree != grade["grader_source_hash"]
    # The grader exp037 was graded with is this tree's grader with PR-B's
    # exact hunks and the repair taken off: nothing else in the closure moved,
    # and the constraints file changed what installs, not the grader's identity.
    # step8 names every closure file relative to the repository root.
    copy = tmp_path / "batch-runner"
    differing = set()
    assert ADDED_BY_THE_REPAIR < set(closure_files)
    for relative in closure_files:
        if relative in ADDED_BY_THE_REPAIR:
            continue
        data = (REPO_ROOT / relative).read_bytes()
        restored = restore_pre_astra_pr_b_bytes(relative, before_the_repair(relative, data))
        if restored != data:
            differing.add(relative)
        target = tmp_path / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(restored)
    assert differing == {"batch-runner/core/codex_runner.py"} | CHANGED_BY_THE_REPAIR
    assert _exp037_hash(copy, config) == grade["grader_source_hash"]
    closure = step8_grade._requirements_closure(BATCH_ROOT, BATCH_ROOT / "requirements.txt")
    assert BATCH_ROOT / CONSTRAINTS not in {Path(p) for p in closure}
    assert "batch-runner/" + CONSTRAINTS not in closure_files


def test_a_change_to_the_constraints_between_dispatch_and_checkout_refuses_the_chunk():
    text = WORKFLOW.read_text(encoding="utf-8")
    blocks = [block.split(")", 1)[0] for block in text.split("GRADING_INPUT_PATHS=(")[1:]]
    assert len(blocks) == 2
    for block in blocks:
        assert "batch-runner/grading_constraints" in block.split()
