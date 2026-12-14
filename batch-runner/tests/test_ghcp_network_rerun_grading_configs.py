"""The network-rerun experiments' grading files: exp043's, with only their identity changed.

One row per experiment in ``ROWS``. Each experiment YAML and grading config is
exp043_ghcp_fixed5's, with only the experiment's own identity changed: its id,
name, description, date, dataset and condition name, and the config's name,
description, experiment id and inference revision. The judge, rubric, grader,
tpm_guard, prompt and output blocks stay exp043's byte for byte, so the grade
is made by the judge and rubric exp043 and exp036 were graded with.

exp044 is published on the private grading route
(``ghcp_ahp_live_publish.EXP044_PRIVATE_GRADING``): its ``data.source`` is the
private graded copy, which only grade-run's paid job can read (its download
step has the HF_TOKEN secret; the dry-run job has none). exp045 and exp046 are
published as recorded to their public datasets, which grade-run's dry-run job
can read too, and withhold nothing. One test drives the publisher's build and
upload into grade-run's download step with a token, then into step 8's
loaders, and for a private route shows the same download without a token is
refused.

No network: every hub call goes to the publisher tests' fake hub.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pytest
import yaml

BATCH = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))

import ghcp_ahp_live_publish as publish  # noqa: E402
import sol_batch_controls  # noqa: E402
import sol_batch_grading  # noqa: E402
import step8_grade  # noqa: E402
import test_ghcp_ahp_live_publish as fx  # noqa: E402

#: (experiment id, grading config file name, the dataset grade-run downloads from).
ROWS = [
    ("exp044_ghcp_net5", "exp044_v2_sol_max.yaml", "HyeonSang/exp044_ghcp_net5_private"),
    ("exp045_ghcp_off5", "exp045_v2_sol_max.yaml", "HyeonSang/exp045_ghcp_off5"),
    ("exp046_ghcp_net5b", "exp046_v2_sol_max.yaml", "HyeonSang/exp046_ghcp_net5b"),
]
BASE_EXPERIMENT = BATCH / "experiments" / "exp043_ghcp_fixed5.yaml"
BASE_CONFIG = BATCH / "grading_configs" / "exp043_v2_sol_max.yaml"
DOWNLOADER = BATCH / "scripts" / "download_inference_from_hf.py"
RUBRIC_SHA = "11e7900cdcac61bc4daf59e65feb238acda98fbf"
FILLED = "0123456789abcdef0123456789abcdef01234567"
OTHER = "fedcba9876543210fedcba9876543210fedcba98"
REVISION_LINE = re.compile(r'^  inference_revision: "([^"\n]*)"$', re.MULTILINE)
FULL_LOWER_SHA = re.compile(r"[0-9a-f]{40}")
#: The experiment-YAML keys that name the experiment; everything else is exp043's.
EXPERIMENT_IDENTITY = ("experiment", ("data", "source"), ("condition_a", "name"))
#: The config keys that name the experiment and its dataset revision; everything else is exp043's.
CONFIG_IDENTITY = ("config_name", "description", ("rerun_identity", "experiment_id"),
                   ("rerun_identity", "inference_revision"))


def _paths(experiment, config_name):
    return BATCH / "experiments" / f"{experiment}.yaml", BATCH / "grading_configs" / config_name


def _with_revision(config_path: Path, value: str) -> str:
    text, count = REVISION_LINE.subn(f'  inference_revision: "{value}"', config_path.read_text(encoding="utf-8"))
    assert count == 1
    return text


def _drop(document: dict, keys) -> dict:
    document = json.loads(json.dumps(document))
    for key in keys:
        if isinstance(key, tuple):
            document[key[0]].pop(key[1])
        else:
            document.pop(key)
    return document


def _downloader():
    return publish._downloader()


@pytest.fixture(params=ROWS, ids=[row[0] for row in ROWS])
def row(request):
    return request.param


def test_the_revision_is_one_line_holding_a_full_sha(row):
    experiment, config_name, _ = row
    _, config_path = _paths(experiment, config_name)
    values = REVISION_LINE.findall(config_path.read_text(encoding="utf-8"))
    assert len(values) == 1
    assert FULL_LOWER_SHA.fullmatch(values[0]), values[0]


def test_configs_differ_from_exp043_only_in_identity(row):
    experiment, config_name, dataset = row
    experiment_path, config_path = _paths(experiment, config_name)
    mine = yaml.safe_load(experiment_path.read_text(encoding="utf-8"))
    base = yaml.safe_load(BASE_EXPERIMENT.read_text(encoding="utf-8"))
    assert _drop(mine, EXPERIMENT_IDENTITY) == _drop(base, EXPERIMENT_IDENTITY)
    assert mine["experiment"]["id"] == experiment and mine["data"]["source"] == dataset
    assert set(mine["experiment"]) == set(base["experiment"])
    assert "execution" not in mine

    config = yaml.safe_load(config_path.read_text(encoding="utf-8"))
    base_config = yaml.safe_load(BASE_CONFIG.read_text(encoding="utf-8"))
    assert _drop(config, CONFIG_IDENTITY) == _drop(base_config, CONFIG_IDENTITY)
    assert config["config_name"] == config_path.stem
    assert config["rerun_identity"]["experiment_id"] == experiment
    assert config["rerun_identity"]["task_ids"] == mine["data"]["filter"]["task_ids"]
    assert list(sol_batch_controls.FIXED_TASK_IDS) == mine["data"]["filter"]["task_ids"]
    # The copied blocks are exp043's bytes, not only equal once parsed.
    block = re.compile(r"^judge:\n.*?^rerun_identity:\n", re.MULTILINE | re.DOTALL)
    assert block.search(config_path.read_text(encoding="utf-8")).group(0) == \
        block.search(BASE_CONFIG.read_text(encoding="utf-8")).group(0)


def test_inference_revision_is_a_full_sha_accepted_by_step8(row, monkeypatch):
    experiment, config_name, _ = row
    _, config_path = _paths(experiment, config_name)
    monkeypatch.chdir(BATCH)
    with pytest.raises(ValueError, match=r"rerun_identity\.inference_revision is invalid"):
        step8_grade.validate_grading_config(yaml.safe_load(_with_revision(config_path, "not-a-revision")))
    config = yaml.safe_load(_with_revision(config_path, FILLED))
    step8_grade.validate_grading_config(config)
    module = _downloader()
    assert module.resolve_legacy_missing_provenance_allowance(
        config, experiment_id=experiment, requested_revision=FILLED, resolved_revision=FILLED) is True
    with pytest.raises(ValueError, match="requested revision mismatch"):
        module.resolve_legacy_missing_provenance_allowance(
            config, experiment_id=experiment, requested_revision=OTHER, resolved_revision=OTHER)
    step8_grade._validate_pinned_rerun_identity(
        config, experiment_id=step8_grade.load_experiment_yaml(experiment).experiment_id,
        task_ids=list(sol_batch_controls.FIXED_TASK_IDS), rubric_commit_sha=RUBRIC_SHA, inference_revision=FILLED)


def test_name_budget_and_no_usd_approval(row, monkeypatch):
    experiment, config_name, _ = row
    _, config_path = _paths(experiment, config_name)
    monkeypatch.chdir(BATCH)
    config = yaml.safe_load(_with_revision(config_path, FILLED))
    path = f"grading_configs/{config_name}"
    assert sol_batch_grading.approval_for(experiment, path) is None
    assert len(experiment) + len(config["config_name"]) <= sol_batch_grading.NAME_BUDGET_CHARACTERS
    out = sol_batch_grading.check_name_budget(step8_grade, config, path, experiment, FILLED)
    assert len(out.stem.encode("utf-8")) + sol_batch_grading.CHECKPOINT_TMP_EXTRA <= sol_batch_grading.NAME_MAX


def test_resolve_repo_id_maps_each_experiment_to_its_graded_dataset(row, monkeypatch):
    experiment, _, dataset = row
    monkeypatch.chdir(BATCH)
    module = _downloader()
    assert module.resolve_repo_id(experiment) == dataset
    assert module.resolve_experiment_id(experiment) == experiment
    assert publish.graded_repo(publish.PROFILES[experiment]) == dataset
    route = publish.private_grading(publish.PROFILES[experiment])
    assert bool(route) == (dataset != publish.PROFILES[experiment]["repo_id"])


def _stage(tmp_path: Path, experiment: str, config_name: str, revision: str) -> Path:
    root = (tmp_path / "batch-runner").resolve()
    (root / "grading_configs").mkdir(parents=True)
    (root / "experiments").mkdir()
    experiment_path, config_path = _paths(experiment, config_name)
    (root / "grading_configs" / config_name).write_text(_with_revision(config_path, revision), encoding="utf-8")
    (root / "experiments" / experiment_path.name).write_bytes(experiment_path.read_bytes())
    return root


def _grade_run_argv(experiment: str, config_name: str, revision: str) -> list[str]:
    """grade-run.yml's download step, both jobs."""
    return ["scripts/download_inference_from_hf.py", "--experiment", experiment,
            "--output", "workspace/step2_inference_results.json",
            "--grading-config", f"grading_configs/{config_name}", "--revision", revision]


def _deny(*args, **kwargs):
    raise AssertionError("HfApi was called although the revision is pinned")


def test_the_grader_reads_what_the_publisher_builds(row, monkeypatch, tmp_path):
    experiment, config_name, dataset = row
    # Fixture captures are not the audited exp044 build: its manifest pin is off here.
    monkeypatch.setitem(publish.EXP044_PRIVATE_GRADING, "audited_manifest_sha256", None)
    runs = tmp_path / "runs"
    runs.mkdir()
    fx.add_run(runs, "300")
    for task in publish.TASK_IDS:
        fx.add_pinned(runs, "300", task, network=publish.PROFILES[experiment]["network"])
    hub = fx.FakeHub(tmp_path)
    fx.build_profile(runs, tmp_path, hub, experiment)
    receipt = publish.upload(tmp_path / "build", tmp_path / "upload.json", token="fake-test-token", hub=hub.hub())
    revision = receipt["revision"]
    assert (receipt["repo_id"], receipt["target"]) == (dataset, "graded")
    assert hub.repos[dataset]["private"] is bool(publish.private_grading(publish.PROFILES[experiment]))

    def download(environ):
        module = _downloader()
        root = _stage(tmp_path / environ.get("HF_TOKEN", "anonymous"), experiment, config_name, revision)
        monkeypatch.chdir(root)
        for name in ("HF_TOKEN", "HUGGING_FACE_HUB_TOKEN", "GRADE_SHARD_COUNT", "GRADE_SHARD_INDEX"):
            monkeypatch.delenv(name, raising=False)
        for name, value in environ.items():
            monkeypatch.setenv(name, value)
        monkeypatch.setattr(module, "BATCH_RUNNER_ROOT", root)
        monkeypatch.setattr(module, "HfApi", _deny)
        monkeypatch.setattr(module, "hf_hub_download", hub.download)
        monkeypatch.setattr(module, "snapshot_download", hub.snapshot)
        monkeypatch.setattr(sys, "argv", _grade_run_argv(experiment, config_name, revision))
        return module, root

    # The paid job's download step: the repository's HF_TOKEN is in its environment.
    calls = len(hub.calls)
    module, root = download({"HF_TOKEN": "fake-test-token"})
    assert module.main() == 0
    reads = [call for call in hub.calls[calls:] if call[0] in ("download", "snapshot")]
    assert reads and {(call[1], call[-1]) for call in reads} == {(dataset, "fake-test-token")}
    payload = json.loads((root / "workspace/step2_inference_results.json").read_text(encoding="utf-8"))
    assert (payload["experiment_id"], payload["source_repo_id"], payload["source_revision"]) == (
        experiment, dataset, revision)
    assert payload["azure_ai_provenance_status"] == "legacy-missing"
    assert [row["task_id"] for row in payload["results"]] == list(publish.TASK_IDS)

    config = yaml.safe_load((root / "grading_configs" / config_name).read_text(encoding="utf-8"))
    with monkeypatch.context() as inside_batch:
        inside_batch.chdir(BATCH)  # the config's prompt paths are batch-runner-relative
        step8_grade.validate_grading_config(config)
    loaded = step8_grade.load_local_inference_results()
    assert step8_grade.resolve_source_inference_identity(loaded, "2.0") == (dataset, revision)
    tasks, scope = step8_grade.filter_tasks_for_config(loaded, config, tasks_csv=None, limit=0)
    assert [task["task_id"] for task in tasks] == list(publish.TASK_IDS) and scope == "complete"
    step8_grade.validate_local_deliverables(tasks, Path("workspace/upload"))
    step8_grade._validate_pinned_rerun_identity(
        config, experiment_id=experiment, task_ids=[task["task_id"] for task in tasks],
        rubric_commit_sha=RUBRIC_SHA, inference_revision=revision)

    # The dry-run job's download step has no token: a private graded copy is refused before any file is read,
    # and a public one is read as the paid job reads it.
    module, root = download({})
    if publish.private_grading(publish.PROFILES[experiment]):
        with pytest.raises(fx.RepositoryNotFoundError):
            module.main()
        assert not (root / "workspace/upload").exists()
    else:
        assert module.main() == 0
        anonymous = json.loads((root / "workspace/step2_inference_results.json").read_text(encoding="utf-8"))
        assert anonymous == payload


def test_the_grade_withholds_what_the_publisher_withheld(row):
    """grade-run's "Resolve withheld tasks" step names the tasks the private route withheld.

    scripts/withheld_tasks.py decides which rows grade-run rewrites before it
    commits or uploads anything. For this experiment and grading config it must
    name exactly the tasks the publisher kept out of the public copy, matched
    through the dataset this config grades from.
    """
    from scripts import withheld_tasks

    experiment, config_name, repo_id = row
    names, ids = withheld_tasks.withheld_for_dispatch(experiment, config_name)
    assert repo_id in names
    private = publish.private_grading(publish.PROFILES[experiment])
    if private:
        assert repo_id == private["repo_id"]
        assert ids == tuple(private["withheld"])
    else:
        # Published as recorded: grade-run's withheld steps stay inactive.
        assert repo_id == publish.PROFILES[experiment]["repo_id"]
        assert ids == ()
