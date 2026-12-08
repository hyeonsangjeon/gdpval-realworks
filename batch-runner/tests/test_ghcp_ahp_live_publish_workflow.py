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


def test_dispatch_only_with_run_ids_and_an_experiment_choice(workflow):
    trigger = workflow.get("on", workflow.get(True))
    assert list(trigger) == ["workflow_dispatch"]
    inputs = trigger["workflow_dispatch"]["inputs"]
    assert inputs.keys() == {"run_ids", "experiment"}
    assert inputs["run_ids"]["required"] is True
    experiment = inputs["experiment"]
    assert experiment["type"] == "choice" and experiment["required"] is True and "default" not in experiment
    assert experiment["options"] == list(publish.PUBLISHABLE)
    # exp043_ghcp_fixed5 is already published and is never offered again.
    assert publish.EXPERIMENT_ID not in experiment["options"]
    assert workflow["jobs"]["publish"]["name"] == "Publish ${{ inputs.experiment }} once"


def test_read_only_permissions_and_no_environment(workflow):
    assert workflow["permissions"] == {"actions": "read", "contents": "read"}
    assert list(workflow["jobs"]) == ["publish"]
    job = workflow["jobs"]["publish"]
    assert "environment" not in job and "permissions" not in job
    assert job["runs-on"] == "ubuntu-24.04" and job["timeout-minutes"] <= 60
    assert "refs/heads/main" in job["if"] and "workflow_dispatch" in job["if"]
    assert workflow["concurrency"] == {"group": "ghcp-ahp-live-publish", "cancel-in-progress": False}


PRIVATE = "${{ steps.route.outputs.private == 'true' }}"
PUBLIC = "${{ steps.route.outputs.private == 'false' }}"


def test_hf_token_is_the_only_secret_and_only_the_upload_steps_and_the_private_check_have_it(text, steps):
    assert re.findall(r"secrets\.[A-Za-z_]+", text) == ["secrets.HF_TOKEN"] * 3
    holders = [step["name"] for step in steps if "HF_TOKEN" in yaml.safe_dump(step)]
    assert holders == ["Upload one commit to Hugging Face",
                       "Check the private graded copy with the token after an anonymous read is refused",
                       "Upload the public copy without the withheld tasks"]
    for name in holders:
        assert _step(steps, name)["env"] == {"HF_TOKEN": "${{ secrets.HF_TOKEN }}"}
    upload = _step(steps, "Upload one commit")
    assert "ghcp_ahp_live_publish.py upload" in upload["run"] and "if" not in upload
    # Only a private grading route's steps besides the first upload see the token.
    for name in holders[1:]:
        assert _step(steps, name)["if"] == PRIVATE
        assert "HF_HUB_DISABLE_IMPLICIT_TOKEN" not in _step(steps, name)["run"]


def test_the_route_step_reads_the_profile_and_gates_both_routes(steps):
    route = _step(steps, "Read the publication route")
    assert route["id"] == "route" and "env" not in route
    assert "ghcp_ahp_live_publish.py route --experiment '${{ inputs.experiment }}'" in route["run"]
    assert '"$private" != true && "$private" != false' in route["run"] and "exit 2" in route["run"]
    assert 'echo "private=$private" >> "$GITHUB_OUTPUT"' in route["run"]
    assert steps.index(route) < steps.index(_step(steps, "Check the run ids"))
    assert _step(steps, "Download the revision anonymously")["if"] == PUBLIC
    gated = [step["name"] for step in steps if "if" in step]
    assert gated == ["Download the revision anonymously and check it again",
                     "Check the private graded copy with the token after an anonymous read is refused",
                     "Upload the public copy without the withheld tasks",
                     "Download the public copy anonymously and check it",
                     "Retain the run-id and artifact checks and the build, upload and verify receipts"]
    assert _step(steps, "Download the public copy anonymously")["if"] == PRIVATE
    public = _step(steps, "Upload the public copy")["run"]
    assert 'upload --build "$root/build"' in public
    assert '--public-after "$root/verify/verify.json" --receipt "$root/upload-public.json"' in public
    private = _step(steps, "Check the private graded copy")["run"]
    assert '--upload-receipt "$root/upload.json" --output "$root/verify"' in private
    anonymous = _step(steps, "Download the public copy anonymously")["run"]
    assert '--upload-receipt "$root/upload-public.json" --output "$root/verify-public"' in anonymous


def test_the_github_token_only_reads_runs_and_artifacts(steps):
    holders = [step["name"] for step in steps if "github.token" in yaml.safe_dump(step)]
    assert holders == ["Fetch the run records and capture artifacts (read-only Actions API)"]
    fetch = _step(steps, "Fetch the run records")
    commands = [line.strip().split()[0:2] for line in fetch["run"].splitlines()
                if line.strip().startswith("gh ")]
    assert commands == [["gh", "api"], ["gh", "api"], ["gh", "run"]]
    assert "gh run download" in fetch["run"] and "-X" not in fetch["run"] and "--method" not in fetch["run"]


def test_the_steps_run_in_order_and_verify_is_anonymous(steps):
    # Whole subcommand words: "published-run-ids" also contains "run-ids".
    order = [match for step in steps
             for match in re.findall(r"ghcp_ahp_live_publish\.py ([a-z-]+)", step.get("run", ""))]
    assert order == ["route", "run-ids", "published-run-ids", "artifacts", "build", "upload", "verify", "verify",
                     "upload", "verify"]
    for needle in ("Read the run ids already published", "Download the revision anonymously",
                   "Download the public copy anonymously"):
        step = _step(steps, needle)
        assert "env" not in step
        assert "export HF_HUB_DISABLE_IMPLICIT_TOKEN=1" in step["run"] and "export HF_HOME=" in step["run"]
    published = _step(steps, "Read the run ids already published")
    assert ("published-run-ids --experiment '${{ inputs.experiment }}'" in published["run"]
            and '--output "$root/published-run-ids.json"' in published["run"])
    homes = re.findall(r'export HF_HOME="([^"]+)"', "\n".join(step.get("run", "") for step in steps))
    assert len(homes) == len(set(homes)) == 6
    build = _step(steps, "Build the dataset")
    assert "env" not in build
    assert "build --experiment '${{ inputs.experiment }}'" in build["run"]
    assert '--published-run-ids "$root/published-run-ids.json"' in build["run"]
    verify = _step(steps, "Download the revision anonymously")
    assert 'print(json.load(open(sys.argv[1]))["repo_id"])' in verify["run"]
    assert 'echo "Published $repo at revision $revision"' in verify["run"]
    assert "exp043_ghcp_fixed5" not in verify["run"]


def test_actions_are_pinned_to_the_gate_shas(text):
    gate = GATE.read_text(encoding="utf-8")
    uses = re.findall(r"uses: (\S+)", text)
    assert uses
    for item in uses:
        name, _, ref = item.partition("@")
        assert re.fullmatch(r"[0-9a-f]{40}", ref), item
        assert f"uses: {item}" in gate, item


def test_the_dataset_name_comes_from_the_profile_not_an_input(text, workflow):
    assert publish.REPO_ID == "HyeonSang/exp043_ghcp_fixed5"
    options = workflow.get("on", workflow.get(True))["workflow_dispatch"]["inputs"]["experiment"]["options"]
    for option in options:
        assert publish.PROFILES[option]["repo_id"] == f"HyeonSang/{option}"
    assert "inputs.repo" not in text and "--repo-id" not in text
    assert "--run-ids \"$RUN_IDS\"" in text


def test_only_the_pinned_gate_requirements_are_installed_wheels_only(text, steps):
    install = _step(steps, "Install only the pinned publisher dependencies")
    assert install["env"] == {"PIP_CONFIG_FILE": "/dev/null"}
    assert install["run"] == ("python -m pip install --disable-pip-version-check --only-binary=:all: "
                              "-r batch-runner/requirements-ghcp-sol-gate.txt")
    installs = [step["name"] for step in steps if "pip install" in step.get("run", "")]
    assert installs == [install["name"]]
    assert "requirements.txt" not in text.replace("requirements-ghcp-sol-gate.txt", "")
    python = [step for step in steps if str(step.get("uses", "")).startswith("actions/setup-python@")]
    assert len(python) == 1 and python[0]["with"] == {"python-version": "3.12.11"}
    upload = _step(steps, "Upload one commit")
    assert steps.index(install) < steps.index(upload)


def test_a_refused_run_ids_or_artifacts_check_is_shown_and_kept(steps):
    for needle, output in (("Check the run ids", '"$RUNNER_TEMP/ghcp-live-publish/run-ids.txt"'),
                           ("Fetch the run records", '"$root/names-$id.txt"')):
        run = _step(steps, needle)["run"]
        assert f"> {output}; then" in run and f"cat {output} >&2" in run and "exit 2" in run
    kept = _step(steps, "Retain the run-id and artifact checks")
    assert kept["if"] == "always()"
    paths = kept["with"]["path"].splitlines()
    assert paths == ["${{ runner.temp }}/ghcp-live-publish/run-ids.txt",
                     "${{ runner.temp }}/ghcp-live-publish/names-*.txt",
                     "${{ runner.temp }}/ghcp-live-publish/published-run-ids.json",
                     "${{ runner.temp }}/ghcp-live-publish/build/retained.json",
                     "${{ runner.temp }}/ghcp-live-publish/upload.json",
                     "${{ runner.temp }}/ghcp-live-publish/verify/verify.json",
                     "${{ runner.temp }}/ghcp-live-publish/upload-public.json",
                     "${{ runner.temp }}/ghcp-live-publish/verify-public/verify.json"]


def test_the_hub_client_is_quiet_and_every_hub_step_has_its_own_cache(workflow, steps):
    # Progress bars and retry warnings print repository paths, and this repository's job logs are public.
    assert workflow["jobs"]["publish"]["env"] == {"HF_HUB_DISABLE_PROGRESS_BARS": "1", "HF_HUB_VERBOSITY": "error"}
    homes = {step.get("name"): re.findall(r'export HF_HOME="([^"]+)"', step.get("run", "")) for step in steps}
    # The public copy's upload must not reuse the cache the graded copy's upload filled.
    assert homes["Upload one commit to Hugging Face"] == ["$root/hf-upload"]
    assert homes["Upload the public copy without the withheld tasks"] == ["$root/hf-upload-public"]
    for step in steps:
        if re.search(r"ghcp_ahp_live_publish\.py (published-run-ids|upload|verify)\b", step.get("run", "")):
            assert len(homes[step["name"]]) == 1, step["name"]
