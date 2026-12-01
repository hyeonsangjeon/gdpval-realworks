"""Structure of .github/workflows/ghcp-ahp-live-card.yml."""

from pathlib import Path
import re

import pytest
import yaml

import ghcp_ahp_live_publish as publish

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/ghcp-ahp-live-card.yml"
PUBLISH = ROOT / ".github/workflows/ghcp-ahp-live-publish.yml"
GATE = ROOT / ".github/workflows/agentic-v2-ghcp-sol-gate.yml"


@pytest.fixture(scope="module")
def text():
    return WORKFLOW.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def workflow(text):
    return yaml.safe_load(text)


@pytest.fixture(scope="module")
def steps(workflow):
    return workflow["jobs"]["card"]["steps"]


def _step(steps, needle):
    found = [step for step in steps if needle in step.get("name", "")]
    assert len(found) == 1, needle
    return found[0]


def test_dispatch_only_with_no_inputs(workflow):
    trigger = workflow.get("on", workflow.get(True))
    assert list(trigger) == ["workflow_dispatch"]
    assert not (trigger["workflow_dispatch"] or {}).get("inputs")


def test_contents_read_only_no_environment_and_the_publish_concurrency_group(workflow):
    assert workflow["permissions"] == {"contents": "read"}
    assert list(workflow["jobs"]) == ["card"]
    job = workflow["jobs"]["card"]
    assert "environment" not in job and "permissions" not in job
    assert job["runs-on"] == "ubuntu-24.04" and job["timeout-minutes"] <= 30
    assert "refs/heads/main" in job["if"] and "workflow_dispatch" in job["if"]
    publish_group = yaml.safe_load(PUBLISH.read_text(encoding="utf-8"))["concurrency"]
    assert workflow["concurrency"] == publish_group == {"group": "ghcp-ahp-live-publish", "cancel-in-progress": False}


def test_hf_token_is_the_only_secret_and_only_the_upload_step_has_it(text, steps):
    assert re.findall(r"secrets\.[A-Za-z_]+", text) == ["secrets.HF_TOKEN"]
    assert "github.token" not in text and "GH_TOKEN" not in text
    holders = [step["name"] for step in steps if "HF_TOKEN" in yaml.safe_dump(step)]
    assert holders == ["Upload the card in one commit to Hugging Face"]
    upload = _step(steps, "Upload the card")
    assert upload["env"] == {"HF_TOKEN": "${{ secrets.HF_TOKEN }}"}
    assert "ghcp_ahp_live_publish.py upload-card" in upload["run"]


def test_card_upload_verify_run_in_order_and_the_reads_are_anonymous(steps):
    order = [command for step in steps for command in ("card", "upload-card", "verify-card")
             if f"ghcp_ahp_live_publish.py {command} " in step.get("run", "")]
    assert order == ["card", "upload-card", "verify-card"]
    for needle in ("Build the corrected card", "Download both revisions anonymously"):
        step = _step(steps, needle)
        assert "env" not in step
        assert "export HF_HUB_DISABLE_IMPLICIT_TOKEN=1" in step["run"] and "export HF_HOME=" in step["run"]
    commands = [command for step in steps
                for command in re.findall(r"ghcp_ahp_live_publish\.py (\S+)", step.get("run", ""))]
    assert commands == ["card", "upload-card", "verify-card"]


def test_actions_are_pinned_to_the_gate_shas(text):
    gate = GATE.read_text(encoding="utf-8")
    uses = re.findall(r"uses: (\S+)", text)
    assert uses
    for item in uses:
        name, _, ref = item.partition("@")
        assert re.fullmatch(r"[0-9a-f]{40}", ref), item
        assert f"uses: {item}" in gate, item


def test_the_dataset_and_base_revision_are_hard_coded_not_inputs(text):
    assert publish.REPO_ID == "HyeonSang/exp043_ghcp_fixed5"
    assert publish.CARD_BASE_REVISION == "059429fa2dda7d1be909140bad4d83096344d520"
    assert "inputs." not in text and "--repo-id" not in text and "--revision" not in text


def test_only_the_pinned_gate_requirements_are_installed_wheels_only(text, steps):
    install = _step(steps, "Install only the pinned publisher dependencies")
    assert install["env"] == {"PIP_CONFIG_FILE": "/dev/null"}
    assert install["run"] == ("python -m pip install --disable-pip-version-check --only-binary=:all: "
                              "-r batch-runner/requirements-ghcp-sol-gate.txt")
    assert [step["name"] for step in steps if "pip install" in step.get("run", "")] == [install["name"]]
    python = [step for step in steps if str(step.get("uses", "")).startswith("actions/setup-python@")]
    assert len(python) == 1 and python[0]["with"] == {"python-version": "3.12.11"}
    checkout = [step for step in steps if str(step.get("uses", "")).startswith("actions/checkout@")]
    assert len(checkout) == 1 and checkout[0]["with"] == {"persist-credentials": False}


def test_the_receipts_are_kept(steps):
    kept = _step(steps, "Retain the card")
    assert kept["if"] == "always()"
    assert kept["with"]["path"].splitlines() == [
        "${{ runner.temp }}/ghcp-live-card/card/card.json",
        "${{ runner.temp }}/ghcp-live-card/card/README.md",
        "${{ runner.temp }}/ghcp-live-card/upload.json",
        "${{ runner.temp }}/ghcp-live-card/verify/verify.json"]
