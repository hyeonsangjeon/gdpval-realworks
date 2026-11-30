"""exp043's grade-run path on the publisher's own output, not a hand-built copy of it.

``test_exp043_grading_config_waits_for_its_revision.py`` builds a dataset in
the publisher's layout by hand. This file feeds ``ghcp_ahp_live_publish.build()``
and ``upload()`` (to the publisher tests' fake hub) into grade-run's download
step, with grade-run's own arguments and the config filled with the commit the
upload returned, and then into step 8's loaders. A later change to the
publisher's manifest or row layout fails here.

No network: every hub call goes to the fake hub, and ``HfApi`` is refused.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pytest
import yaml

BATCH = Path(__file__).resolve().parents[1]

import ghcp_ahp_live_publish as publish  # noqa: E402
import step8_grade  # noqa: E402
from core.rubric_loader import RubricItem  # noqa: E402
from tests.test_exp043_grading_config_waits_for_its_revision import (  # noqa: E402
    CONFIG_NAME,
    EXPERIMENT_NAME,
    REPO_ID,
    RUBRIC_SHA,
    TASK_IDS,
    _deny,
    _grade_run_argv,
    _load_downloader,
    _stage_batch_root,
)
from tests.test_ghcp_ahp_live_publish import (  # noqa: E402
    T_0112,
    T_0818,
    T_02AA,
    T_2EA2,
    T_3BAA,
    FakeHub,
    add_capture,
    add_run,
)
from tests.test_grader import _make_grader, _task  # noqa: E402


def _five_completed(runs: Path) -> dict:
    add_run(runs, "100")
    for task in publish.TASK_IDS:
        add_capture(runs, "100", task, files={} if task == T_0818 else None)
    return {task: "success" for task in publish.TASK_IDS}


def _one_missing_and_nested(runs: Path) -> dict:
    add_run(runs, "100")
    add_capture(runs, "100", T_02AA, files={"a/b/deep.xlsx": b"x" * 10, "top.pdf": b"%PDF-1"})
    add_capture(runs, "100", T_0112)
    add_capture(runs, "100", T_2EA2)
    add_capture(runs, "100", T_0818, files={})
    return {T_02AA: "success", T_0112: "success", T_2EA2: "success", T_3BAA: "error", T_0818: "success"}


SCENARIOS = {"five_completed": _five_completed, "one_missing_and_nested": _one_missing_and_nested}


def test_the_publisher_writes_exp043s_dataset_in_exp043s_order():
    assert publish.REPO_ID == REPO_ID
    assert publish.EXPERIMENT_ID == EXPERIMENT_NAME
    assert list(publish.TASK_IDS) == TASK_IDS


@pytest.mark.parametrize("scenario", sorted(SCENARIOS))
def test_grade_run_downloads_and_step8_loads_the_publishers_upload(monkeypatch, tmp_path, scenario):
    runs = tmp_path / "runs"
    runs.mkdir()
    expected = SCENARIOS[scenario](runs)
    record = publish.build(runs, ["100"], tmp_path / "build")
    assert [(row["task_id"], row["status"]) for row in record["tasks"]] == [
        (task, expected[task]) for task in TASK_IDS
    ]
    hub = FakeHub(tmp_path)
    receipt = publish.upload(tmp_path / "build", tmp_path / "upload.json", token="fake-test-token", hub=hub.hub())
    revision = receipt["revision"]
    assert re.fullmatch(r"[0-9a-f]{40}", revision)
    assert json.loads((tmp_path / "upload.json").read_text(encoding="utf-8"))["revision"] == revision

    # grade-run's download step, with the config's one line set to the upload's commit.
    module = _load_downloader()
    root = _stage_batch_root(tmp_path, revision)
    monkeypatch.chdir(root)
    for name in ("HF_TOKEN", "HUGGING_FACE_HUB_TOKEN", "GRADE_SHARD_COUNT", "GRADE_SHARD_INDEX"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(module, "BATCH_RUNNER_ROOT", root)
    monkeypatch.setattr(module, "HfApi", _deny)
    monkeypatch.setattr(module, "hf_hub_download", hub.download)
    monkeypatch.setattr(module, "snapshot_download", hub.snapshot)
    monkeypatch.setattr(sys, "argv", _grade_run_argv(revision))
    assert module.main() == 0

    downloads = [call for call in hub.calls if call[0] == "download"]
    assert [call[2] for call in downloads] == ["step2_inference_results.json", "inference_provenance.json"]
    assert all(call[3] == revision and call[-1] is None for call in downloads)
    payload = json.loads((root / "workspace/step2_inference_results.json").read_text(encoding="utf-8"))
    assert payload["experiment_id"] == EXPERIMENT_NAME
    assert payload["source_repo_id"] == REPO_ID
    assert payload["source_revision"] == revision
    assert payload["azure_ai_provenance_status"] == "legacy-missing"
    assert [(row["task_id"], row["status"]) for row in payload["results"]] == [
        (task, expected[task]) for task in TASK_IDS
    ]

    upload = root / "workspace/upload"
    on_disk = sorted(p.relative_to(upload).as_posix() for p in upload.rglob("*") if p.is_file())
    assert on_disk == sorted(path for row in payload["results"] for path in row["deliverable_files"])

    # Step 8's own loaders, with the filled config.
    config = yaml.safe_load((root / "grading_configs" / CONFIG_NAME).read_text(encoding="utf-8"))
    with monkeypatch.context() as inside_batch:
        inside_batch.chdir(BATCH)  # the config's prompt paths are batch-runner-relative
        step8_grade.validate_grading_config(config)
    loaded = step8_grade.load_local_inference_results()
    assert step8_grade.resolve_source_inference_identity(loaded, "2.0") == (REPO_ID, revision)
    tasks, scope = step8_grade.filter_tasks_for_config(loaded, config, tasks_csv=None, limit=0)
    assert [task["task_id"] for task in tasks] == TASK_IDS
    assert scope == "complete"
    step8_grade.validate_local_deliverables(tasks, Path("workspace/upload"))
    step8_grade._validate_pinned_rerun_identity(
        config, experiment_id=EXPERIMENT_NAME, task_ids=[task["task_id"] for task in tasks],
        rubric_commit_sha=RUBRIC_SHA, inference_revision=revision,
    )

    # A row with no file grades as no_deliverables whatever its status, so the
    # gate counts failures from the manifest's status, not the grade's error.
    (tmp_path / "grader").mkdir()
    grader = _make_grader(monkeypatch, tmp_path / "grader")
    rubric = _task(RubricItem("r1", "file basename is 'Sample'", 2, None))
    for row in payload["results"]:
        if row["deliverable_files"]:
            continue
        grade = grader.grade_task(rubric, step8_grade.resolve_deliverable_dir(row))
        assert grade.error == "no_deliverables", row["task_id"]
        assert grade.judge_call_count == 0
    assert grader._fake_client.calls == 0
    failed = [row["task_id"] for row in payload["results"] if row["status"] == "error"]
    assert failed == [task for task in TASK_IDS if expected[task] == "error"]
    assert T_0818 not in failed
