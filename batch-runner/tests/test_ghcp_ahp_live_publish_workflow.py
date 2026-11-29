"""Structure of .github/workflows/ghcp-ahp-live-publish.yml."""

from pathlib import Path
import re

import pytest
import yaml

import ghcp_ahp_live_publish as publish

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/ghcp-ahp-live-publish.yml"
GATE = ROOT / ".github/workflows/agentic-v2-ghcp-sol-gate.yml"


@pytest.fixture(scope="module")
def text():
    return WORKFLOW.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def workflow(text):
    return yaml.safe_load(text)


@pytest.fixture(scope="module")
def steps(workflow):
    return workflow["jobs"]["publish"]["steps"]


def _step(steps, needle):
    found = [step for step in steps if needle in step.get("name", "")]
    assert len(found) == 1, needle
    return found[0]


def test_dispatch_only_with_one_run_ids_input(workflow):
    trigger = workflow.get("on", workflow.get(True))
    assert list(trigger) == ["workflow_dispatch"]
    assert trigger["workflow_dispatch"]["inputs"].keys() == {"run_ids"}
    assert trigger["workflow_dispatch"]["inputs"]["run_ids"]["required"] is True


def test_read_only_permissions_and_no_environment(workflow):
    assert workflow["permissions"] == {"actions": "read", "contents": "read"}
    assert list(workflow["jobs"]) == ["publish"]
    job = workflow["jobs"]["publish"]
    assert "environment" not in job and "permissions" not in job
    assert job["runs-on"] == "ubuntu-24.04" and job["timeout-minutes"] <= 60
    assert "refs/heads/main" in job["if"] and "workflow_dispatch" in job["if"]
    assert workflow["concurrency"] == {"group": "ghcp-ahp-live-publish", "cancel-in-progress": False}


def test_hf_token_is_the_only_secret_and_only_the_upload_step_has_it(text, steps):
    assert re.findall(r"secrets\.[A-Za-z_]+", text) == ["secrets.HF_TOKEN"]
    holders = [step["name"] for step in steps if "HF_TOKEN" in yaml.safe_dump(step)]
    assert holders == ["Upload one commit to Hugging Face"]
    upload = _step(steps, "Upload one commit")
    assert upload["env"] == {"HF_TOKEN": "${{ secrets.HF_TOKEN }}"}
    assert "ghcp_ahp_live_publish.py upload" in upload["run"]


def test_the_github_token_only_reads_runs_and_artifacts(steps):
    holders = [step["name"] for step in steps if "github.token" in yaml.safe_dump(step)]
    assert holders == ["Fetch the run records and capture artifacts (read-only Actions API)"]
    fetch = _step(steps, "Fetch the run records")
    commands = [line.strip().split()[0:2] for line in fetch["run"].splitlines()
                if line.strip().startswith("gh ")]
    assert commands == [["gh", "api"], ["gh", "api"], ["gh", "run"]]
    assert "gh run download" in fetch["run"] and "-X" not in fetch["run"] and "--method" not in fetch["run"]


def test_the_steps_run_in_order_and_verify_is_anonymous(steps):
    order = [command for step in steps for command in ("run-ids", "artifacts", "build", "upload", "verify")
             if f"ghcp_ahp_live_publish.py {command}" in step.get("run", "")]
    assert order == ["run-ids", "artifacts", "build", "upload", "verify"]
    verify = _step(steps, "Download the revision anonymously")
    assert "env" not in verify
    assert "export HF_HUB_DISABLE_IMPLICIT_TOKEN=1" in verify["run"] and "export HF_HOME=" in verify["run"]
    build = _step(steps, "Build the dataset")
    assert "env" not in build


def test_actions_are_pinned_to_the_gate_shas(text):
    gate = GATE.read_text(encoding="utf-8")
    uses = re.findall(r"uses: (\S+)", text)
    assert uses
    for item in uses:
        name, _, ref = item.partition("@")
        assert re.fullmatch(r"[0-9a-f]{40}", ref), item
        assert f"uses: {item}" in gate, item


def test_the_dataset_name_is_hard_coded_not_an_input(text):
    assert publish.REPO_ID == "HyeonSang/exp043_ghcp_fixed5"
    assert "inputs.repo" not in text and "--repo-id" not in text
    assert "--run-ids \"$RUN_IDS\"" in text
