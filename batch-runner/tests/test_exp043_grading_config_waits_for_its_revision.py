"""exp043's grading config pins the revision the publisher uploaded, and nothing else.

``grading_configs/exp043_v2_sol_max.yaml`` pins ``rerun_identity.inference_revision``
to the Hugging Face commit ``ghcp_ahp_live_publish.py`` uploaded. Before that
upload the line held one named placeholder, and these tests hold three things:

  * a value that is not a full lowercase SHA, such as that placeholder, is
    refused by the code grade-run.yml runs, before any
    download or any model call: ``step8_grade.validate_grading_config`` (the
    paid job's "Determine renderer requirement" step and step 8 itself) and
    ``scripts/download_inference_from_hf.py`` invoked with grade-run's own
    arguments (the download step of both the dry run and the paid job);
  * replacing that one line with a full lowercase SHA is all the config needs:
    the same validators accept it, the downloader's legacy-provenance allowance
    holds only at that revision, and the grade file name fits;
  * the filled config downloads, from ``HyeonSang/exp043_ghcp_fixed5``, the
    part of the publisher's upload that grading reads
    (``step2_inference_results.json`` and ``deliverable_files/<task>/**``, no
    ``inference_provenance.json``); the README.md and
    ``transcripts/<task>.json`` the publisher also uploads are not fetched.

They also hold the two files' comments to what the code checks, before and
after the fill-in. Both files are grading inputs (GRADING_INPUT_PATHS), and the
config's bytes are hashed into exp043's grade identity, so a later wording fix
to the config would move that identity. The publisher's own build and upload
are driven through the same path in
``test_exp043_grades_what_the_publisher_uploads.py``.

Every test substitutes the revision itself rather than reading the value the
shipped file holds, except the first, which checks that value is a full SHA.
No network: the hub calls are replaced, and a stray one fails the test.
"""

from __future__ import annotations

import fnmatch
import importlib.util
import json
import re
import shutil
import sys
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
import yaml
from huggingface_hub.errors import RemoteEntryNotFoundError

import sol_batch_controls
import sol_batch_grading
import step8_grade


BATCH = Path(__file__).resolve().parents[1]
CONFIG_NAME = "exp043_v2_sol_max.yaml"
CONFIG = BATCH / "grading_configs" / CONFIG_NAME
EXPERIMENT_NAME = "exp043_ghcp_fixed5"
EXPERIMENT = BATCH / "experiments" / f"{EXPERIMENT_NAME}.yaml"
EXP036_EXPERIMENT = BATCH / "experiments" / "exp036_sol_fixed5.yaml"
EXP036_CONFIG = BATCH / "grading_configs" / "exp036_v2_sol_max.yaml"
DOWNLOADER = BATCH / "scripts" / "download_inference_from_hf.py"

#: The one value the shipped line held before the publisher ran.
PLACEHOLDER = "PLACEHOLDER-exp043-inference-revision-not-yet-published"
#: A well-formed revision standing in for the one the upload prints.
FILLED = "0123456789abcdef0123456789abcdef01234567"
OTHER = "fedcba9876543210fedcba9876543210fedcba98"
REPO_ID = "HyeonSang/exp043_ghcp_fixed5"
RUBRIC_SHA = "11e7900cdcac61bc4daf59e65feb238acda98fbf"
TASK_IDS = [
    "02aa1805-c658-4069-8a6a-02dec146063a",
    "0112fc9b-c3b2-4084-8993-5a4abb1f54f1",
    "2ea2e5b5-257f-42e6-a7dc-93763f28b19d",
    "3baa0009-5a60-4ae8-ae99-4955cb328ff3",
    "0818571f-5ff7-4d39-9d2c-ced5ae44299e",
]
REVISION_LINE = re.compile(r'^  inference_revision: "([^"\n]*)"$', re.MULTILINE)
FULL_LOWER_SHA = re.compile(r"[0-9a-f]{40}")


def _shipped_text() -> str:
    return CONFIG.read_text(encoding="utf-8")


def _with_revision(value: str) -> str:
    """The shipped file with only its inference_revision line set to ``value``."""
    text, count = REVISION_LINE.subn(f'  inference_revision: "{value}"', _shipped_text())
    assert count == 1
    return text


def _config(value: str) -> dict:
    return yaml.safe_load(_with_revision(value))


def _load_downloader():
    spec = importlib.util.spec_from_file_location("exp043_grade_run_downloader", DOWNLOADER)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def _grade_run_argv(revision: str) -> list[str]:
    """The download step's command line in grade-run.yml, both jobs."""
    return [
        "scripts/download_inference_from_hf.py",
        "--experiment", EXPERIMENT_NAME,
        "--output", "workspace/step2_inference_results.json",
        "--grading-config", f"grading_configs/{CONFIG_NAME}",
        "--revision", revision,
    ]


def _stage_batch_root(tmp_path: Path, revision_value: str) -> Path:
    """A batch-runner root holding the shipped experiment and the config with ``revision_value``."""
    root = (tmp_path / "batch-runner").resolve()
    (root / "grading_configs").mkdir(parents=True)
    (root / "experiments").mkdir()
    (root / "grading_configs" / CONFIG_NAME).write_text(
        _with_revision(revision_value), encoding="utf-8"
    )
    shutil.copyfile(EXPERIMENT, root / "experiments" / EXPERIMENT.name)
    return root


def _deny(*args, **kwargs):
    raise AssertionError("a hub call was made before the config was refused")


# -- the line -----------------------------------------------------------------


def test_the_revision_is_one_line_holding_a_full_sha():
    values = REVISION_LINE.findall(_shipped_text())
    assert len(values) == 1
    assert FULL_LOWER_SHA.fullmatch(values[0]), values[0]

    before = _shipped_text().splitlines()
    after = _with_revision(FILLED).splitlines()
    assert len(before) == len(after)
    changed = [index for index, (old, new) in enumerate(zip(before, after)) if old != new]
    assert len(changed) <= 1
    assert yaml.safe_load(_with_revision(FILLED))["rerun_identity"]["inference_revision"] == FILLED


# -- the placeholder is refused -----------------------------------------------


def test_step8s_config_validator_refuses_the_placeholder(monkeypatch):
    """grade-run's paid job calls this before the Azure login; step 8 calls it again."""
    monkeypatch.chdir(BATCH)
    with pytest.raises(ValueError, match=r"rerun_identity\.inference_revision is invalid"):
        step8_grade.validate_grading_config(_config(PLACEHOLDER))


@pytest.mark.parametrize("dispatched_revision", [FILLED, ""], ids=["pinned-input", "blank-input"])
def test_grade_runs_download_step_refuses_the_placeholder_before_any_download(
    monkeypatch, tmp_path, dispatched_revision
):
    """The dry run's first refusal, with grade-run's exact arguments.

    grade-run.yml only accepts a blank or 40-character lowercase
    ``inference_revision`` input, so those are the two cases. Either way the
    legacy-provenance allowance refuses the placeholder before the manifest,
    the sidecar or any deliverable is requested.
    """
    module = _load_downloader()
    root = _stage_batch_root(tmp_path, PLACEHOLDER)

    class MainOnlyApi:
        def __init__(self, token=None):
            pass

        def dataset_info(self, repo_id, revision):
            assert (repo_id, revision) == (REPO_ID, "main")
            return SimpleNamespace(sha=FILLED)

    monkeypatch.chdir(root)
    monkeypatch.delenv("HF_TOKEN", raising=False)
    monkeypatch.delenv("HUGGING_FACE_HUB_TOKEN", raising=False)
    monkeypatch.delenv("GRADE_SHARD_COUNT", raising=False)
    monkeypatch.setattr(module, "BATCH_RUNNER_ROOT", root)
    monkeypatch.setattr(module, "HfApi", MainOnlyApi)
    monkeypatch.setattr(module, "hf_hub_download", _deny)
    monkeypatch.setattr(module, "snapshot_download", _deny)
    monkeypatch.setattr(sys, "argv", _grade_run_argv(dispatched_revision))

    with pytest.raises(ValueError, match="requires a pinned lowercase SHA"):
        module.main()

    assert not (root / "workspace").exists()


# -- a full SHA is accepted ---------------------------------------------------


def test_a_full_sha_passes_the_config_validators(monkeypatch):
    monkeypatch.chdir(BATCH)
    config = _config(FILLED)

    step8_grade.validate_grading_config(config)

    module = _load_downloader()
    assert module.resolve_legacy_missing_provenance_allowance(
        config,
        experiment_id=EXPERIMENT_NAME,
        requested_revision=FILLED,
        resolved_revision=FILLED,
    ) is True
    # The allowance is the pin, not a blanket switch: any other revision,
    # including a blank dispatch input that resolves elsewhere, is refused.
    with pytest.raises(ValueError, match="requested revision mismatch"):
        module.resolve_legacy_missing_provenance_allowance(
            config, experiment_id=EXPERIMENT_NAME,
            requested_revision=OTHER, resolved_revision=OTHER,
        )
    with pytest.raises(ValueError, match="requested revision mismatch"):
        module.resolve_legacy_missing_provenance_allowance(
            config, experiment_id=EXPERIMENT_NAME,
            requested_revision="", resolved_revision=FILLED,
        )

    step8_grade._validate_pinned_rerun_identity(
        config,
        experiment_id=step8_grade.load_experiment_yaml(EXPERIMENT_NAME).experiment_id,
        task_ids=TASK_IDS,
        rubric_commit_sha=RUBRIC_SHA,
        inference_revision=FILLED,
    )
    with pytest.raises(ValueError, match="inference_revision"):
        step8_grade._validate_pinned_rerun_identity(
            config, experiment_id=EXPERIMENT_NAME, task_ids=TASK_IDS,
            rubric_commit_sha=RUBRIC_SHA, inference_revision=OTHER,
        )


def test_no_usd_approval_claims_this_pair_and_its_grade_file_name_fits(monkeypatch):
    monkeypatch.chdir(BATCH)
    config_path = f"grading_configs/{CONFIG_NAME}"

    config = _config(FILLED)

    assert sol_batch_grading.approval_for(EXPERIMENT_NAME, config_path) is None
    assert len(EXPERIMENT_NAME) + len(config["config_name"]) <= sol_batch_grading.NAME_BUDGET_CHARACTERS
    out = sol_batch_grading.check_name_budget(
        step8_grade, config, config_path, EXPERIMENT_NAME, FILLED
    )
    longest = len(out.stem.encode("utf-8")) + sol_batch_grading.CHECKPOINT_TMP_EXTRA
    assert longest <= sol_batch_grading.NAME_MAX


# -- identity: dataset, experiment, task order, copied blocks ------------------


def test_the_experiment_names_the_dataset_the_publisher_writes(monkeypatch):
    monkeypatch.chdir(BATCH)
    module = _load_downloader()
    config = _config(FILLED)
    experiment = yaml.safe_load(EXPERIMENT.read_text(encoding="utf-8"))
    exp036 = yaml.safe_load(EXP036_EXPERIMENT.read_text(encoding="utf-8"))

    assert module.resolve_repo_id(EXPERIMENT_NAME) == REPO_ID
    assert module.resolve_experiment_id(EXPERIMENT_NAME) == EXPERIMENT_NAME
    assert module.resolve_inference_source(EXPERIMENT_NAME) == "submission"
    assert config["rerun_identity"]["experiment_id"] == EXPERIMENT_NAME
    assert config["config_name"] == CONFIG.stem

    assert experiment["data"]["filter"]["task_ids"] == TASK_IDS
    assert exp036["data"]["filter"]["task_ids"] == TASK_IDS
    assert list(sol_batch_controls.FIXED_TASK_IDS) == TASK_IDS
    assert config["rerun_identity"]["task_ids"] == TASK_IDS
    assert config["rerun_identity"]["expected_task_count"] == len(TASK_IDS)
    assert config["rerun_identity"]["allow_legacy_missing_provenance"] is True

    model = experiment["condition_a"]["model"]
    assert (model["provider"], model["deployment"], model["reasoning_effort"]) == (
        "github_copilot", "gpt-5.6-sol", "max"
    )
    assert "execution" not in experiment


def test_the_copied_blocks_are_exp036s_and_the_templates():
    config = _config(FILLED)
    exp036 = yaml.safe_load(EXP036_CONFIG.read_text(encoding="utf-8"))
    template = yaml.safe_load((BATCH / sol_batch_grading.TEMPLATE).read_text(encoding="utf-8"))

    for block in sol_batch_grading.TEMPLATE_BLOCKS:
        assert config[block] == exp036[block], block
        assert config[block] == template[block], block
    assert config["rerun_identity"]["rubric_commit_sha"] == config["rubric"]["revision"] == RUBRIC_SHA
    assert set(config) == set(exp036) | {"rerun_identity"}


# -- the filled config downloads what the publisher uploads ---------------------


def _publisher_shaped_dataset(root: Path) -> dict:
    """A dataset tree in ghcp_ahp_live_publish.build()'s layout.

    Top-level manifest keys and row keys follow build_payload() and _row(): one
    completed task with two files, the rest error rows. No
    inference_provenance.json, as the publisher writes none.
    """
    done = TASK_IDS[2]
    files = [f"deliverable_files/{done}/report.docx", f"deliverable_files/{done}/sub/data.csv"]
    rows = []
    for task in TASK_IDS:
        common = {
            "usage": None, "ghcp_reported_tokens": None, "usd_cost": None,
            "usd_cost_status": "not available", "live_capture": None, "transcript_file": None,
        }
        if task == done:
            rows.append({"task_id": task, "status": "success", "content": "Done.", "deliverable_text": "Done.",
                         "deliverable_files": files, "error": None, "reason_codes": [], **common})
        else:
            rows.append({"task_id": task, "status": "error", "content": None, "deliverable_text": "",
                         "deliverable_files": [], "error": "live_capture_missing",
                         "reason_codes": ["live_capture_missing"], **common})
    manifest = {
        "record_version": "ghcp-ahp-live-step2-v1", "experiment_id": EXPERIMENT_NAME, "source": REPO_ID,
        "model": "gpt-5.6-sol", "reasoning_effort": "max", "route": "github_copilot_agent_host",
        "catalog": "held-1m", "model_free": False, "inference_performed": True,
        "owner_authorized_on": "2026-11-29", "usd_cost_status": "not available",
        "source_runs": [{"run_id": "100", "github_sha": "a" * 40}], "results": rows,
    }
    root.mkdir(parents=True)
    (root / "step2_inference_results.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    (root / "README.md").write_text("card\n", encoding="utf-8")
    (root / "transcripts").mkdir()
    (root / "transcripts" / f"{done}.json").write_text("{}", encoding="utf-8")
    for relative in files:
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(relative.encode("utf-8"))
    return manifest


def test_the_filled_config_downloads_what_the_publisher_uploads(monkeypatch, tmp_path):
    module = _load_downloader()
    dataset = tmp_path / "hub" / REPO_ID
    published = _publisher_shaped_dataset(dataset)
    root = _stage_batch_root(tmp_path, FILLED)
    requested: list[str] = []

    def fake_hf_hub_download(*, repo_id, repo_type, filename, revision, token=None):
        assert (repo_id, repo_type, revision) == (REPO_ID, "dataset", FILLED)
        requested.append(filename)
        path = dataset / filename
        if not path.is_file():
            raise RemoteEntryNotFoundError(
                filename,
                response=httpx.Response(404, request=httpx.Request("GET", "https://huggingface.invalid/x")),
            )
        return str(path)

    def fake_snapshot_download(*, repo_id, repo_type, local_dir, allow_patterns, revision, token=None):
        assert (repo_id, repo_type, revision) == (REPO_ID, "dataset", FILLED)
        requested.append(tuple(allow_patterns))
        for path in sorted(dataset.rglob("*")):
            relative = path.relative_to(dataset).as_posix()
            if path.is_file() and any(fnmatch.fnmatch(relative, pattern) for pattern in allow_patterns):
                target = Path(local_dir) / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, target)
        return str(local_dir)

    monkeypatch.chdir(root)
    monkeypatch.delenv("HF_TOKEN", raising=False)
    monkeypatch.delenv("HUGGING_FACE_HUB_TOKEN", raising=False)
    monkeypatch.delenv("GRADE_SHARD_COUNT", raising=False)
    monkeypatch.setattr(module, "BATCH_RUNNER_ROOT", root)
    monkeypatch.setattr(module, "HfApi", _deny)
    monkeypatch.setattr(module, "hf_hub_download", fake_hf_hub_download)
    monkeypatch.setattr(module, "snapshot_download", fake_snapshot_download)
    monkeypatch.setattr(sys, "argv", _grade_run_argv(FILLED))

    assert module.main() == 0

    assert requested == [
        "step2_inference_results.json",
        "inference_provenance.json",
        tuple(f"deliverable_files/{task}/**" for task in TASK_IDS),
    ]
    payload = json.loads((root / "workspace/step2_inference_results.json").read_text(encoding="utf-8"))
    assert payload == {
        **published,
        "source_repo_id": REPO_ID,
        "source_revision": FILLED,
        "azure_ai_routes": [],
        "azure_ai_provenance_status": "legacy-missing",
    }
    upload = root / "workspace/upload"
    on_disk = sorted(p.relative_to(upload).as_posix() for p in upload.rglob("*") if p.is_file())
    assert on_disk == sorted(published["results"][2]["deliverable_files"])
    for relative in on_disk:
        assert (upload / relative).read_bytes() == (dataset / relative).read_bytes()

    # Step 8's own loaders on what came back, with the filled config.
    config = yaml.safe_load((root / "grading_configs" / CONFIG_NAME).read_text(encoding="utf-8"))
    loaded = step8_grade.load_local_inference_results()
    assert step8_grade.resolve_source_inference_identity(loaded, "2.0") == (REPO_ID, FILLED)
    tasks, scope = step8_grade.filter_tasks_for_config(loaded, config, tasks_csv=None, limit=0)
    assert [task["task_id"] for task in tasks] == TASK_IDS
    assert scope == "complete"
    step8_grade.validate_local_deliverables(tasks, Path("workspace/upload"))
    step8_grade._validate_pinned_rerun_identity(
        config, experiment_id=EXPERIMENT_NAME, task_ids=[task["task_id"] for task in tasks],
        rubric_commit_sha=RUBRIC_SHA, inference_revision=FILLED,
    )


# -- the comments stay true after the fill-in -----------------------------------
#
# Both files are grading inputs: the config's bytes are hashed into the grade's
# cfg_ and grader source hash, so a comment fixed after the grade exists moves
# exp043's grade identity. The text has to be true before and after the one-line
# edit, and has to say only what the code checks.

REPO = BATCH.parent
CHANGELOG = REPO / "CHANGELOG.md"
BATCH_RUN = REPO / ".github" / "workflows" / "batch-run.yml"


def _exp043_changelog_bullet() -> str:
    text = CHANGELOG.read_text(encoding="utf-8")
    start = text.index("- 2026-12-01: `exp043_ghcp_fixed5` has an experiment file")
    end = text.index("\n- ", start + 1)
    return text[start:end]


def _comment_lines(text: str) -> str:
    return "\n".join(line for line in text.splitlines() if line.lstrip().startswith("#"))


def test_nothing_but_the_value_speaks_of_a_placeholder():
    """After the fill-in, no line of the config or its CHANGELOG bullet says the revision is pending."""
    filled = _with_revision(FILLED)
    assert "placeholder" not in filled.lower()
    stale = ("does not exist", "until then", "until that", "not yet published", "named placeholder")
    for phrase in stale:
        assert phrase not in filled.lower(), phrase
        assert phrase not in _exp043_changelog_bullet().lower(), phrase
    assert "placeholder" not in _exp043_changelog_bullet().lower()


def test_the_comments_name_the_checks_that_run():
    experiment = _comment_lines(EXPERIMENT.read_text(encoding="utf-8"))
    config = _shipped_text()
    # Claims that described checks no code makes.
    for phrase in (
        "and with the published manifest's",
        "batch-run's step 1",
        "the order a pinned grading config",
    ):
        assert phrase not in experiment, phrase
    assert "the pinned revision and the pinned task list" not in config
    # What does run.
    assert '"Validate full experiment config"' in experiment
    assert "filter_tasks_for_config" in experiment
    assert "_validate_pinned_rerun_identity" in experiment
    assert "step 8\n  enforces that list's membership and order" in config


def test_batch_runs_validate_step_refuses_the_experiment_before_any_credential():
    from core.experiment_config import ExperimentConfig

    workflow = yaml.safe_load(BATCH_RUN.read_text(encoding="utf-8"))
    found = []
    for job_name, job in workflow["jobs"].items():
        steps = job.get("steps", [])
        for index, step in enumerate(steps):
            if step.get("name") == "Validate full experiment config":
                found.append((job_name, index, step))
    assert len(found) == 1
    job_name, index, step = found[0]
    assert "config.validate()" in step["run"] and "raise SystemExit" in step["run"]
    earlier = workflow["jobs"][job_name]["steps"][:index]
    assert not any("secrets." in json.dumps(previous) for previous in earlier)
    needs = workflow["jobs"][job_name].get("needs") or []
    for upstream in [needs] if isinstance(needs, str) else needs:
        assert "secrets." not in json.dumps(workflow["jobs"][upstream]), upstream

    errors = ExperimentConfig.from_yaml(str(EXPERIMENT)).validate()
    assert any("condition_a.model.provider must be one of" in error for error in errors), errors


def test_the_downloader_checks_only_that_a_list_is_pinned_and_step8_enforces_it(monkeypatch):
    """The downloader's allowance does not read the order; step 8 refuses a reordered or foreign pin."""
    monkeypatch.chdir(BATCH)
    module = _load_downloader()
    reordered = _config(FILLED)
    reordered["rerun_identity"]["task_ids"] = list(reversed(TASK_IDS))
    assert module.resolve_legacy_missing_provenance_allowance(
        reordered, experiment_id=EXPERIMENT_NAME, requested_revision=FILLED, resolved_revision=FILLED,
    ) is True

    manifest = {"results": [{"task_id": task, "status": "success"} for task in TASK_IDS]}
    with pytest.raises(ValueError, match="canonical source order"):
        step8_grade.filter_tasks_for_config(manifest, reordered, tasks_csv=None, limit=0)
    tasks, scope = step8_grade.filter_tasks_for_config(manifest, _config(FILLED), tasks_csv=None, limit=0)
    assert [task["task_id"] for task in tasks] == TASK_IDS and scope == "complete"

    # experiment.id is compared with rerun_identity.experiment_id, not with the manifest.
    with pytest.raises(ValueError, match="experiment mismatch"):
        module.resolve_legacy_missing_provenance_allowance(
            _config(FILLED), experiment_id="exp036_sol_fixed5",
            requested_revision=FILLED, resolved_revision=FILLED,
        )
    with pytest.raises(ValueError, match="experiment_id"):
        step8_grade._validate_pinned_rerun_identity(
            _config(FILLED), experiment_id="exp036_sol_fixed5", task_ids=TASK_IDS,
            rubric_commit_sha=RUBRIC_SHA, inference_revision=FILLED,
        )


# -- a completed text-only task and an error row grade alike --------------------


def test_the_grade_cannot_tell_a_text_only_completion_from_an_error_row(monkeypatch, tmp_path):
    """So the gate counts failures from the manifest's status, as the config's comment says."""
    from core.rubric_loader import RubricItem
    from tests.test_grader import _make_grader, _task

    grader = _make_grader(monkeypatch, tmp_path)
    task = _task(RubricItem("r1", "file basename is 'Sample'", 2, None))
    # A completed task with no file gets an empty folder; an error row may get none.
    empty = tmp_path / "upload" / "deliverable_files" / "completed-text-only"
    empty.mkdir(parents=True)
    completed = grader.grade_task(task, str(empty))
    errored = grader.grade_task(task, str(tmp_path / "upload" / "deliverable_files" / "error-row"))
    assert completed.error == errored.error == "no_deliverables"
    assert completed.judge_call_count == errored.judge_call_count == 0
    assert grader._fake_client.calls == 0

    # exp036's committed grade records its 0818571f the same way: a solve the
    # content filter ended with no text and no file, which is the error-row case.
    exp036_grade = next((REPO / "data" / "grades").glob(
        "exp036_sol_fixed5__judge_gpt-5_6-sol__exp036_v2_sol_max__*__src_6f8811acb9de0b81__v2.2.json"
    ))
    rows = {row["task_id"]: row for row in json.loads(exp036_grade.read_text(encoding="utf-8"))["tasks"]}
    assert rows[TASK_IDS[4]]["error"] == "no_deliverables"
    assert rows[TASK_IDS[4]]["judge_call_count"] == 0

    comment = _comment_lines(_shipped_text())
    assert "step2_inference_results.json" in comment
    assert 'results[].status is "error"' in comment
    assert "count error rows itself" not in comment
