"""Where a model may work: after the answer key is closed and proved closed, and before it is put back.

The first half holds batch-run.yml's order and shows that it notices a step that breaks it. The second half holds the
list of every workflow that signs in to a model provider, so a new one has to be looked at before it can be merged.
"""

from __future__ import annotations

import copy
import os
import re
import shutil
import subprocess
from collections import Counter
from pathlib import Path

import pytest
import yaml

import solver_key_lock as lock

from .test_a_batch_dispatch_can_open_the_codex_gate import _run_mode_script

ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github/workflows"
BATCH = WORKFLOWS / "batch-run.yml"
CHECK = WORKFLOWS / "solver-key-lock-check.yml"
DOC = ROOT / "batch-runner/docs/solver_key_lock.md"
COMMAND = "python3 solver_key_lock.py "

#: Every step of the batch job, in order. A new or renamed step fails until somebody has looked at it and put it here;
#: a changed one moves the file's hash in test_workflow_ubuntu_runner_pins.py. "": it holds no provider's address or key
#: and starts nothing that can call a model. "check": it could, and calls none. "solve": models with commands, behind the
#: lock. "narrative": one request without tools, after the solve.
STEPS = {
    "Refuse a runner outside Azure": "",
    "Checkout": "",
    "Verify exact checkout": "",
    "Pin pipeline source to the first leg": "",
    "Setup Python": "",
    "Install system dependencies": "",
    "Install dependencies": "",
    "Verify runtime environment": "",
    "Validate experiment YAML exists": "",
    "Validate full experiment config": "",
    "Extract experiment name from YAML": "",
    "Read experiment config flags": "",
    "Block agentic modes in credentialed general workflow": "",
    "Block unconfirmed codex_foundry in credentialed general workflow": "",
    "Codex: install bubblewrap": "",
    "Codex: refuse to continue unless the pinned runtime is installed": "",
    "Codex: refuse to continue unless this host can isolate": "",
    "Codex: preserve pre-call sandbox evidence": "",
    "Validate Azure OIDC identity before remote access": "check",
    "Validate Azure AI routes before remote writes": "check",
    "Put the solve on its registered second address": "check",
    "Install LibreOffice & Noto Sans fonts": "",
    "Restore checkpoint (relay run)": "",
    "Step 0: Bootstrap submission repo": "",
    "Verify result dataset write access": "",
    "Step 1: Prepare tasks": "",
    "Validate restored checkpoint identity": "check",
    "Sandbox: pull & verify image": "",
    "Azure Login (OIDC)": "check",
    "Verify Azure OIDC session identity": "",
    "Verify Azure AI token before model calls": "check",
    "Answer key: close everything a solve does not need": "",
    "Answer key: refuse to continue if a model command can read any of it": "",
    "Step 2a: Run inference (condition_a)": "solve",
    "Answer key: put everything back": "",
    "Check relay status": "",
    "Verify Step 2a success": "",
    "Checkpoint: Upload to HuggingFace": "",
    "Retrigger relay run": "",
    "Step 3: Format results": "",
    "Step 4: Fill parquet": "",
    "Check if smoke test": "",
    "Step 5: Validate dataset": "",
    "Step 6: Generate experiment report": "narrative",
    "Ensure model-free experiment report": "check",
    "Create Pull Request with results": "",
    "Verify result PR outputs and contract": "",
    "Step 7: Upload to HuggingFace": "check",
    "Cleanup relay checkpoint": "",
    "Verify publication finality": "check",
    "Recheck result PR head after upload": "",
    "Dispatch exact result PR validation": "",
    "Show summary": "",
    "Keep the answers when the key stayed closed": "",
    "Upload artifacts": "",
}
OTHER_JOBS = {"inspect-mode", "reject-agentic", "reject-unconfirmed-codex", "reject-exposed-key", "placement-reroll",
              "result-pr-checks", "comparison-admission"}
#: The two secrets no model provider takes.
_HARMLESS = re.compile(r"\bsecrets\.(GITHUB_TOKEN|HF_TOKEN)\b")
_ENTRY = re.compile(r"\b(step2_run_inference|step6_report|step8_grade|run_agentic\w*|ghcp_\w+|codex_budget\w*|"
                    r"copilot|codex exec)\b")
#: "cmd &", and the words that do the same.
_BACKGROUND = re.compile(r"(?<![&>])&(?![&>\d])|\b(nohup|setsid|disown|coproc)\b")


def _takes_a_secret(part: object) -> bool:
    """True when a part of a workflow is handed a secret that could open a model's door, however it is written."""
    text = part if isinstance(part, str) else str(part)
    asked = " ".join(re.findall(r"\$\{\{(.*?)\}\}", text, re.DOTALL))
    return bool(re.search(r"\bsecrets\b", _HARMLESS.sub("", asked)) or re.search(r"\bsecrets'?: *'?inherit\b", text))


def _load(path: Path) -> dict:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def _steps(workflow: dict) -> list[dict]:
    return workflow["jobs"]["batch-run"]["steps"]


def _touches_a_model(step: dict) -> bool:
    return bool(_takes_a_secret(step) or _ENTRY.search(str(step.get("run", ""))))


def problems(workflow: dict) -> list[str]:
    """What is wrong with the batch job's order; empty when a model can only work behind the lock."""
    steps = _steps(workflow)
    found = [f"unknown step: {step.get('name') or step.get('uses')}" for step in steps if step.get("name") not in STEPS]
    names = Counter(step.get("name") for step in steps)
    found += [f"step named twice: {name}" for name, count in names.items() if count > 1]
    found += [f"step that can call a model: {step['name']}" for step in steps
              if _touches_a_model(step) and STEPS.get(step.get("name")) == ""]
    if _takes_a_secret(workflow.get("env")) or _takes_a_secret(workflow["jobs"]["batch-run"].get("env")):
        found.append("a secret for every step")
    where = {word: [index for index, step in enumerate(steps) if COMMAND + word + "\n" in step.get("run", "") + "\n"]
             for word in ("lock", "probe", "unlock")}
    solves = [index for index, step in enumerate(steps) if STEPS.get(step.get("name")) == "solve"]
    if [len(where[word]) for word in where] != [1, 1, 1] or not solves:
        return [*found, "not exactly one lock, one probe, one unlock and a solve"]
    (closed,), (proved,), (opened,) = where.values()
    if not closed < proved < min(solves) <= max(solves) < opened:
        found.append("wrong order")
    between = {index for index in range(closed, opened + 1)} - {closed, proved, opened, *solves}
    found += [f"step inside the lock: {steps[index].get('name')}" for index in sorted(between)]
    for index in (closed, proved):
        if set(steps[index]) & {"if", "continue-on-error"}:
            found.append("the lock or the probe can be skipped or ignored")
    if not str(steps[opened].get("if", "")).startswith("always() && "):
        found.append("the key is not always put back")
    for index in solves:
        run = steps[index]["run"]
        if COMMAND + "require || exit 1\n" not in run or run.index(COMMAND) > run.index("step2_run_inference.sh"):
            found.append("a solve does not ask for the proof first")
        if _BACKGROUND.search(re.sub(r"(?m)^\s*#.*", "", run)):
            found.append("a solve may outlive its step")
    for name, job in workflow["jobs"].items():
        if name == "batch-run":
            continue
        # The workflow as a whole may ask for a sign-in token, so every other job has to name its own rights.
        if (name not in OTHER_JOBS or "id-token" in job.get("permissions", {"id-token": "inherited"})
                or _takes_a_secret(job) or any(map(_touches_a_model, job.get("steps", ())))):
            found.append(f"job that could call a model: {name}")
    return found


def test_the_batch_job_solves_only_behind_the_lock():
    workflow = _load(BATCH)
    assert problems(workflow) == []
    names = [step.get("name") for step in _steps(workflow)]
    solve = names.index("Step 2a: Run inference (condition_a)")
    assert names[solve - 2:solve + 2] == [
        "Answer key: close everything a solve does not need",
        "Answer key: refuse to continue if a model command can read any of it",
        "Step 2a: Run inference (condition_a)", "Answer key: put everything back"]
    # Nothing that needs a closed place comes before the key is back.
    assert names.index("Check relay status") == solve + 2
    assert names == list(STEPS)


def test_the_checkpoint_and_the_answers_do_not_depend_on_the_unlock():
    steps = {step.get("id") or step.get("name"): step for step in _steps(_load(BATCH))}
    assert steps["key_unlock"]["continue-on-error"] is True
    # The upload checks itself by a download, and the usual cache is one of the closed places.
    assert steps["Checkpoint: Upload to HuggingFace"]["env"]["HF_HOME"] == "${{ runner.temp }}/checkpoint-hub"
    (again,) = [step for step in steps.values() if "$NEXT_RELAY" in step.get("run", "")]
    assert "gh workflow run batch-run.yml" in again["run"]
    assert again["env"]["GH_REPO"] == "${{ github.repository }}"  # else gh asks git, and .git is closed
    kept = steps["Keep the answers when the key stayed closed"]
    assert kept["if"] == ("always() && steps.placement.outcome == 'success' && steps.key_lock.outcome == 'success' && "
                          "steps.key_unlock.outcome != 'success'")
    assert kept["uses"] == steps["Upload artifacts"]["uses"]
    folder, *left_out = kept["with"]["path"].split()
    assert folder == "batch-runner/workspace/" and left_out == [f"!{name}" for name in lock.ONLY_AT_THE_START]
    for name in ("check_relay", "Checkpoint: Upload to HuggingFace"):
        assert "scripts/relay_checkpoint.py" in steps[name]["run"]
    closed = {path.relative_to(ROOT).as_posix() for path in lock.closed_paths(
        ROOT, lock.OPEN_IN_CHECKOUT, lock.CLOSED_IN_CHECKOUT)}
    assert "batch-runner/scripts/check_grader_hash_freeze.py" in closed
    assert "batch-runner/scripts/relay_checkpoint.py" not in closed and "batch-runner/scripts" not in closed
    assert not [name for name in lock.CLOSED_IN_CHECKOUT
                if name.startswith("batch-runner/workspace") and name not in lock.ONLY_AT_THE_START]


def _new_step(name: str, **fields) -> dict:
    return {"name": name, **fields}


@pytest.mark.parametrize("change,problem", [
    ("second_solve_before", "unknown step"), ("second_solve_after", "unknown step"),
    ("other_provider", "unknown step"), ("other_job", "job that could call a model: extra"),
    ("new_script", "unknown step"), ("codex_inline", "unknown step"), ("local_action", "unknown step: ./.github/x"),
    ("under_an_old_name", "step named twice"), ("key_in_a_plain_step", "step that can call a model"),
    ("key_for_the_job", "a secret for every step"), ("solve_in_the_background", "a solve may outlive its step"),
    ("solve_detached", "a solve may outlive its step"),
    ("job_with_a_sign_in", "job that could call a model: reject-agentic"),
    ("solve_first", "wrong order"), ("probe_first", "wrong order"), ("no_probe", "not exactly one lock"),
    ("unlock_early", "wrong order"), ("step_inside", "step inside the lock"), ("probe_ignored", "skipped or ignored"),
    ("lock_conditional", "skipped or ignored"), ("unlock_on_success", "not always put back"),
    ("solve_without_proof", "does not ask for the proof"), ("proof_ignored", "does not ask for the proof"),
])
def test_a_step_that_calls_a_model_without_the_lock_is_noticed(change, problem):
    workflow = copy.deepcopy(_load(BATCH))
    steps = _steps(workflow)
    at = {step.get("id"): index for index, step in enumerate(steps)}
    if change == "second_solve_before":
        steps.insert(at["key_lock"], _new_step("Step 2b", run="bash step2_run_inference.sh condition_b\n"))
    elif change == "second_solve_after":
        steps.append(_new_step("Try once more", run="python3 step2_run_inference.py --condition condition_a\n"))
    elif change == "other_provider":
        steps.insert(3, _new_step("Ask", run="python3 ask.py\n", env={"KEY": "${{ secrets.OPENAI_API_KEY }}"}))
    elif change == "new_script":
        steps.append(_new_step("Ask", run="python3 ask.py\n"))
    elif change == "codex_inline":
        steps.insert(at["key_lock"], _new_step("Warm up", run="python3 -c 'from core.codex_runner import x; x()'\n"))
    elif change == "local_action":
        steps.insert(at["key_lock"], {"uses": "./.github/x"})
    elif change == "under_an_old_name":
        steps.append(_new_step("Show summary", run="python3 ask.py\n"))
    elif change == "key_in_a_plain_step":
        steps[-1]["env"] = {"KEY": "${{ secrets['FOUNDRY_API_KEY'] }}"}
    elif change == "key_for_the_job":
        workflow["jobs"]["batch-run"]["env"]["ADDRESS"] = "${{ secrets.FOUNDRY_PROJECT_ENDPOINT }}"
    elif change == "solve_in_the_background":
        steps[at["step2a"]]["run"] = steps[at["step2a"]]["run"].replace("condition_a\n", "condition_a &\n")
    elif change == "solve_detached":
        steps[at["step2a"]]["run"] = steps[at["step2a"]]["run"].replace("bash step2", "setsid -f bash step2")
    elif change == "job_with_a_sign_in":
        del workflow["jobs"]["reject-agentic"]["permissions"]
    elif change == "other_job":
        workflow["jobs"]["extra"] = {"steps": [_new_step("x", run="bash step2_run_inference.sh condition_a\n")]}
    elif change == "solve_first":
        steps.insert(at["key_lock"], steps.pop(at["step2a"]))
    elif change == "probe_first":
        steps.insert(at["key_lock"], steps.pop(at["key_probe"]))
    elif change == "no_probe":
        del steps[at["key_probe"]]
    elif change == "unlock_early":
        steps.insert(at["step2a"], steps.pop(at["key_unlock"]))
    elif change == "step_inside":
        steps.insert(at["step2a"], _new_step("Fetch", run="git fetch\n"))
    elif change == "probe_ignored":
        steps[at["key_probe"]]["continue-on-error"] = True
    elif change == "lock_conditional":
        steps[at["key_lock"]]["if"] = "inputs.dry_run != true"
    elif change == "unlock_on_success":
        steps[at["key_unlock"]]["if"] = "success()"
    else:
        run = steps[at["step2a"]]["run"]
        steps[at["step2a"]]["run"] = run.replace(
            COMMAND + "require || exit 1\n", "" if change == "solve_without_proof" else COMMAND + "require || true\n")
    assert any(problem in found for found in problems(workflow)), problems(workflow)


def test_a_solve_stops_before_step_2_when_the_proof_is_missing(tmp_path):
    # The step's own shell: a python3 that refuses, and a step 2 that must not run.
    (solve,) = [step for step in _steps(_load(BATCH)) if step.get("id") == "step2a"]
    tools = tmp_path / "bin"
    (tmp_path / "batch-runner").mkdir()
    tools.mkdir()
    (tools / "python3").write_text("#!/bin/sh\necho asked \"$@\"\nexit 1\n", encoding="utf-8")
    (tools / "python3").chmod(0o755)
    (tmp_path / "batch-runner/step2_run_inference.sh").write_text("touch started\n", encoding="utf-8")
    ran = subprocess.run(["bash", "-e", "-c", solve["run"]], cwd=tmp_path, capture_output=True, text=True, timeout=60, env={
        "PATH": f"{tools}:/usr/bin:/bin", "RUNNER_TEMP": str(tmp_path), "WALL_TIMEOUT_INPUT": "170",
        "CONFIG_WALL_TIMEOUT": "0", "GITHUB_OUTPUT": str(tmp_path / "output")})
    assert ran.returncode == 1 and "asked solver_key_lock.py require" in ran.stdout
    assert not (tmp_path / "batch-runner/started").exists()


# -- which modes may start --------------------------------------------------------------


def _experiments() -> list[str]:
    root = ROOT / "batch-runner/experiments"
    return sorted(path.relative_to(root).with_suffix("").as_posix() for path in [
        *root.glob("exp*.yaml"), *(root / "execution_envelope").glob("exp*.yaml")])


@pytest.mark.skipif(shutil.which("ruby") is None, reason="no ruby interpreter on this host")
@pytest.mark.parametrize("name", _experiments())
def test_the_credential_free_job_and_the_lock_refuse_the_same_experiments(name):
    workflow = _load(BATCH)
    execution = _load(ROOT / f"batch-runner/experiments/{name}.yaml").get("execution") or {}
    finished, written = _run_mode_script(workflow, name, "true")
    assert finished.returncode == 0, finished.stderr
    if written["uses_agentic"] == "true":
        assert written["key_exposed"] == "false"  # refused by reject-agentic
        return
    try:
        lock.refuse_mode(str(execution.get("mode") or "subprocess"), execution)
        refused = False
    except lock.KeyLockRefused:
        refused = True
    assert written["key_exposed"] == str(refused).lower()
    if execution.get("mode") == "codex_foundry":
        assert not refused


def test_an_exposed_mode_is_refused_where_there_are_no_credentials():
    jobs = _load(BATCH)["jobs"]
    reject = jobs["reject-exposed-key"]
    assert reject["needs"] == "inspect-mode" and reject["permissions"] == {"contents": "read"}
    assert reject["if"] == "needs.inspect-mode.outputs.key_exposed == 'true'"
    assert all("uses" not in step for step in reject["steps"]) and "exit 1" in reject["steps"][-1]["run"]
    assert jobs["batch-run"]["if"].endswith(" && needs.inspect-mode.outputs.key_exposed != 'true'")


# -- every workflow that signs in ---------------------------------------------------------

LOCKED = {"batch-run.yml"}
#: What to run, and with which inputs, to see a paid start refused before anything else happens.
REFUSED = {
    "ghcp-ahp-live-fixed5.yml": ("offline", 0, {"MODE": "paid", "CATALOG": "held-1m", "NETWORK": "disabled",
                                                "GITHUB_REF": "refs/heads/main", "GITHUB_RUN_ATTEMPT": "1"}),
    "agentic-v2-ghcp-sol-gate.yml": ("paid-task", 0, {}),
    "codex-budget-pilot-ci-cell.yml": ("cell", 0, {"EXECUTE_REQUESTED": "true"}),
    "codex-retention-first-cell.yml": ("retention-prepare", 0, {
        "EXECUTE_REQUESTED": "true", "PREPARE_REQUESTED": "false", "READ_RESULT_ONLY": "false",
        "OBSERVE_LOCATOR_ONLY": "false", "OBSERVE_TERMINAL_ONLY": "false", "OBSERVE_BUDGET_ONLY": "false",
        "SELECTED_CELL": "x", "GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_RUN_ATTEMPT": "1",
        **dict.fromkeys(("REVIEWED_SOURCE_SHA", "GITHUB_SHA", "RETENTION_WORKFLOW_SHA"), "a" * 40)}),
    "gpt54-time-budget-first-codex.yml": (None, 1, {}),
}
#: The model has no command that runs on the runner, gets no task, or is the judge.
CANNOT_READ_OR_MUST = {
    "agentic-v2-stage-a-probe.yml", "agentic-v2-stage-run.yml", "gpt54-time-budget-first-v2.yml",
    "codex-foundry-connection-diagnostic.yml", "ghcp-ahp-auth-zero-turn-smoke.yml",
    "gpt54-time-budget-native-task3-grade.yml", "grade-run.yml",
    "audio-accuracy-probe.yml", "audio-format-diagnostic.yml", "audio-listening-probe.yml",
    "foundry-endpoint-check.yml", "azure-boot-host-survey.yml", "azure-deployment-capacity.yml",
    "azure-rbac-diagnostic.yml", "deploy.yml",
}
#: A right to sign in somewhere, or to ask GitHub's own models.
_SIGNS_IN = re.compile(r"(?m)\bid-token:\s*write\b|\bwrite-all\b|^\s*models:\s*(read|write)\b|"
                       r"\bstep2_run_inference\.(py|sh)\b")


def _can_sign_in(text: str) -> bool:
    return bool(_takes_a_secret(text) or _SIGNS_IN.search(text))


@pytest.mark.parametrize("text,signs_in", [
    ("env: {T: '${{ secrets.HF_TOKEN }}', G: '${{ secrets.GITHUB_TOKEN }}'}", False),
    ("permissions: {contents: read}", False), ("permissions:\n  id-token: write", True),
    ("run: az login --service-principal -p ${{ secrets.AZURE_PASSWORD }}", True),
    ("KEY: ${{ secrets.FOUNDRY_API_KEY }}", True), ("KEY: ${{ secrets[\"X_KEY\"] }}", True), ("secrets: inherit", True),
    ("ALL: ${{ toJSON(secrets) }}", True), ("# It reads no secrets.\nname: x", False),
    ("permissions:\n  models: read", True), ("permissions: write-all", True)])
def test_a_workflow_that_could_reach_a_model_is_noticed(text, signs_in):
    assert _can_sign_in(text) is signs_in


def test_every_workflow_that_signs_in_has_been_looked_at():
    signing = {path.name for path in WORKFLOWS.glob("*.y*ml") if _can_sign_in(path.read_text(encoding="utf-8"))}
    # backend-tests.yml and others only name the files; they are caught here if they ever start one.
    assert signing == LOCKED | set(REFUSED) | CANNOT_READ_OR_MUST
    text = DOC.read_text(encoding="utf-8")
    assert not [name for name in signing if f"`{name}`" not in text]


@pytest.mark.parametrize("name", REFUSED)
def test_a_path_that_cannot_be_closed_yet_refuses_to_start(tmp_path, name):
    job_name, index, environment = REFUSED[name]
    jobs = _load(WORKFLOWS / name)["jobs"]
    job = jobs[job_name] if job_name else next(iter(jobs.values()))
    step = job["steps"][index]
    ran = subprocess.run(["bash", "-c", step["run"]], cwd=tmp_path, capture_output=True, text=True, timeout=60,
                         env={"PATH": "/usr/bin:/bin", **environment})
    assert ran.returncode == 1, ran.stderr
    assert "::error::answer_key_not_locked: the model of" in ran.stdout
    # Up to the refusal nothing signs in, checks out or installs.
    assert all("uses" not in before and "secrets." not in str(before) for before in job["steps"][:index + 1])
    if name == "codex-retention-first-cell.yml":
        assert jobs["retention-execute"]["steps"][0] == step  # the execution job starts with the same step
    if name == "ghcp-ahp-live-fixed5.yml":
        assert jobs["plan"]["needs"] == "offline" and jobs["task"]["needs"] == "plan"


# -- the free check --------------------------------------------------------------------------


def test_the_free_check_runs_the_same_commands_and_can_do_nothing_else():
    workflow = _load(CHECK)
    assert list(workflow[True]) == ["workflow_dispatch"] and workflow["permissions"] == {"contents": "read"}
    text = CHECK.read_text(encoding="utf-8")
    assert "secrets." not in text and "id-token" not in text and "azure/login" not in text
    (job,) = workflow["jobs"].values()
    steps = {step.get("id"): step for step in job["steps"]}
    order = [step.get("id") for step in job["steps"] if step.get("id")]
    assert order == ["key_lock", "key_probe", "key_unlock"]
    assert COMMAND + "lock --all-tasks\n" in steps["key_lock"]["run"]
    assert COMMAND + "probe --whole-disk\n" in steps["key_probe"]["run"]
    assert COMMAND + "unlock\n" in steps["key_unlock"]["run"]
    assert steps["key_unlock"]["if"] == "always() && steps.key_lock.outcome != 'skipped'"
    # Between the proof and the unlock it leaves a process running, and afterwards it looks for it.
    names = [step.get("name") for step in job["steps"]]
    left = names.index("Leave a process running, as a cancelled solve does")
    assert job["steps"].index(steps["key_probe"]) < left < job["steps"].index(steps["key_unlock"]) < names.index(
        "Show that nothing was left running and the checkout is as it was")
    batch = {step.get("name"): step for step in _steps(_load(BATCH))}
    mine = {step.get("name"): step for step in job["steps"]}
    assert mine["Checkout, with the history a solve has"]["uses"] == batch["Checkout"]["uses"]
    assert mine["Checkout, with the history a solve has"]["with"] == batch["Checkout"]["with"]
    packages = re.compile(r"(?m)^ +((?:lib|fonts-|ffmpeg|tesseract|poppler|wkhtml|ghostscript|graphviz)[\w. -]*?) ?(?:\\|\|\|)")
    office = set(" ".join(packages.findall(batch["Install LibreOffice & Noto Sans fonts"]["run"])).split())
    brought = set(mine["Install the system packages a solve has, and bubblewrap"]["run"].replace("\\", " ").split())
    assert len(office) > 15 and office <= brought
    from core.repo_bootstrapper import SOURCE_REVISION
    assert SOURCE_REVISION in mine["Fetch the public dataset table without a token"]["run"]


def test_the_document_names_no_run_and_no_task():
    text = DOC.read_text(encoding="utf-8")
    prose = re.sub(r"`[^`\n]*`", "", text)  # workflow and module names carry model names of their own
    assert not re.search(r"\bexp0\d\d|\bgpt-?\d|\bastra\b|\bsol\b", prose, re.IGNORECASE)
    assert not re.search(r"\b[0-9a-f]{8}\b", text)
    assert os.path.basename(lock.__file__) in text and "SOLVER_KEY_LOCK_SANDBOX_MUST_RUN" in text
