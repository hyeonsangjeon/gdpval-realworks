"""A $0 read that lands outside Azure stops at once and is sent again, as a batch job does.

azure-deployment-capacity.yml and codex-foundry-connection-diagnostic.yml log
in to Azure like batch-run.yml, so a job GitHub placed on AWS stopped at Azure
Login (AADSTS53003) and waited for a person. Both now run batch-run.yml's #810
guard as their first step and send the same dispatch again from a job whose
token can dispatch and nothing else. The properties pinned for the batch job
(test_a_batch_job_off_azure_is_sent_again) are pinned here for both.

The diagnostic also refuses, before anything is checked out, a paid call to
any deployment not on its hand-kept allowlist: gpt-5.6-sol and gpt-6-astra
(whose own source guards follow) and the legacy gpt-5.4. A model profile in
sol_batch_controls does not lift it; only a reviewed change to the allowlist
does. A tool probe on any deployment but those two native diagnostic models,
or off the native-only path, is refused at the same point, plan or paid.
"""

import re
import subprocess
from pathlib import Path

import pytest
import yaml

from .test_a_batch_job_off_azure_is_sent_again import AWS, AZURE, CEILING, GUARD, RESEND, RESEND_JOB


ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"
BATCH_WORKFLOW = WORKFLOWS / "batch-run.yml"
PLACED = " && steps.placement.outcome == 'success'"
#: workflow file -> (job, the status steps the guard's suffix is added to, what the job does first).
READS = {
    "azure-deployment-capacity.yml": (
        "measure", ["Keep the redacted record", "Confirm no model call was made"], "Checkout repository"),
    "codex-foundry-connection-diagnostic.yml": (
        "diagnose",
        ["Preserve pre-call sandbox evidence", "Confirm the record names no resource and carries no token",
         "Keep the record", "Say that the record was withheld", "Summary", "Native-only summary"],
        "Reject incompatible native-only inputs"),
}
#: Values each input is sent again with, as `${{ inputs.<name> }}` renders them.
SENT = {"deployment": "gpt-5.6-sol", "emit_json": "false", "expected_source_sha": "a" * 40,
        "native_only": "true", "send_request": "true", "send_valid_request": "false",
        "send_closing_sweep": "false", "prompt": "connectivity"}
PAID_MODEL = "Refuse a paid call to a model not on the paid allowlist"
SOL_GUARD = "Guard paid Sol source and native-only scope"
ASTRA_GUARD = "Guard paid Astra source and native-only scope"


def _load(name):
    return yaml.safe_load((WORKFLOWS / name).read_text(encoding="utf-8"))


def _inputs(workflow):
    # `on` parses as the boolean True.
    return workflow[True]["workflow_dispatch"]["inputs"]


def _steps(workflow, name):
    return workflow["jobs"][READS[name][0]]["steps"]


def _resend(workflow):
    (step,) = workflow["jobs"][RESEND_JOB]["steps"]
    assert step["name"] == RESEND
    return step


def _written(path):
    if not path.exists():
        return {}
    return dict(line.split("=", 1) for line in path.read_text().splitlines() if "=" in line)


def _guard(script, tmp_path, *, vendor, asset_tag, kernel, run_attempt=None):
    """The guard's own script, against a stand-in DMI directory and uname."""
    dmi = tmp_path / "dmi"
    dmi.mkdir()
    for name, value in (("sys_vendor", vendor), ("chassis_asset_tag", asset_tag)):
        if value is not None:
            (dmi / name).write_text(value + "\n")
    tools = tmp_path / "bin"
    tools.mkdir()
    uname = tools / "uname"
    uname.write_text(f"#!/bin/sh\necho '{kernel}'\n")
    uname.chmod(0o755)
    assert script.count("/sys/class/dmi/id/") == 2
    script = script.replace("/sys/class/dmi/id/", f"{dmi}/")
    output, summary = tmp_path / "output", tmp_path / "summary"
    env = {"PATH": f"{tools}:/usr/bin:/bin", "GITHUB_OUTPUT": str(output), "GITHUB_STEP_SUMMARY": str(summary)}
    if run_attempt is not None:
        env["GITHUB_RUN_ATTEMPT"] = run_attempt
    result = subprocess.run(["bash", "-c", script], capture_output=True, text=True, env=env)
    return result, _written(output)


def _send(workflow, tmp_path, *, attempt, run_attempt="1"):
    """The re-send script, with gh and sleep recorded instead of run."""
    tools = tmp_path / "bin"
    tools.mkdir()
    calls = tmp_path / "calls"
    for name in ("gh", "sleep"):
        tool = tools / name
        tool.write_text(f'#!/bin/sh\nprintf "%s\\n" "{name} $*" >> "{calls}"\n')
        tool.chmod(0o755)
    step = _resend(workflow)
    env = {name: value for name, value in step["env"].items() if not value.startswith("${{")}
    for variable, value in step["env"].items():
        match = re.fullmatch(r"\$\{\{ inputs\.([a-z_]+) \}\}", value)
        if match and match[1] != "placement_attempt":
            env[variable] = SENT[match[1]]
    env.update({
        "PATH": f"{tools}:/usr/bin:/bin", "GITHUB_RUN_ATTEMPT": run_attempt,
        "GITHUB_REPOSITORY": "owner/repo", "GITHUB_STEP_SUMMARY": str(tmp_path / "summary"),
        "GH_TOKEN": "not-a-token", "PLACEMENT_ATTEMPT_INPUT": attempt,
    })
    result = subprocess.run(["bash", "-c", step["run"]], capture_output=True, text=True, env=env)
    return result, calls.read_text().splitlines() if calls.exists() else []


# -- The guard -----------------------------------------------------------------


@pytest.mark.parametrize("name", READS)
def test_the_guard_is_batch_runs_and_the_first_step(name):
    workflow = _load(name)
    steps = _steps(workflow, name)
    guard = steps[0]
    assert guard["name"] == GUARD and guard["id"] == "placement"
    assert set(guard) == {"name", "id", "run"}
    assert "${{" not in guard["run"] and "secrets." not in guard["run"]
    batch_guard = yaml.safe_load(BATCH_WORKFLOW.read_text(encoding="utf-8"))["jobs"]["batch-run"]["steps"][0]
    assert batch_guard["name"] == GUARD and guard["run"] == batch_guard["run"]
    assert steps[1]["name"] == READS[name][2]


@pytest.mark.parametrize("name", READS)
def test_the_verdict_leaves_the_job_even_when_the_job_fails(name):
    job = _load(name)["jobs"][READS[name][0]]
    assert job["outputs"]["placement"] == "${{ steps.placement.outputs.verdict }}"


@pytest.mark.parametrize("name", READS)
def test_off_azure_no_later_step_runs(name):
    """Every status step also asks that the guard passed, right after always()."""
    guarded = []
    for step in _steps(_load(name), name)[1:]:
        condition = str(step.get("if", ""))
        if re.search(r"\b(always|failure|cancelled)\(\)", condition):
            assert condition.startswith("always()" + PLACED) and condition.count(PLACED) == 1, step.get("name")
            guarded.append(step["name"])
    assert guarded == READS[name][1]


@pytest.mark.parametrize("name", READS)
@pytest.mark.parametrize("signs,verdict,code", [(AZURE, "azure", 0), (AWS, "off-azure", 1)],
                         ids=["azure", "aws"])
def test_only_an_aws_runner_is_refused(name, tmp_path, signs, verdict, code):
    result, written = _guard(_steps(_load(name), name)[0]["run"], tmp_path, **signs)
    assert written == {"verdict": verdict}
    assert result.returncode == code, result.stderr
    if verdict == "off-azure":
        assert "::error::" in result.stdout
        assert "Runner outside Azure" in (tmp_path / "summary").read_text()


@pytest.mark.parametrize("name", READS)
def test_a_rerun_is_refused_before_any_verdict(name, tmp_path):
    result, written = _guard(_steps(_load(name), name)[0]["run"], tmp_path, **AZURE, run_attempt="2")
    assert result.returncode == 1, result.stderr
    assert written == {}
    assert "::error::This is a re-run" in result.stdout


# -- The dispatch input --------------------------------------------------------


@pytest.mark.parametrize("name", READS)
def test_the_count_starts_at_one_and_is_internal(name):
    setting = _inputs(_load(name))["placement_attempt"]
    assert (setting["type"], setting["default"], setting["required"]) == ("number", 1, False)
    assert setting["description"].startswith("Internal, set by placement-reroll")


@pytest.mark.parametrize("name", READS)
def test_top_level_permissions_and_trigger_are_unchanged(name):
    workflow = _load(name)
    assert workflow["permissions"] == {"contents": "read", "id-token": "write"}
    assert set(workflow[True]) == {"workflow_dispatch"}
    assert workflow["concurrency"]["cancel-in-progress"] is False


# -- The re-send ---------------------------------------------------------------


@pytest.mark.parametrize("name", READS)
def test_the_resend_runs_only_after_a_refused_placement(name):
    job_name = READS[name][0]
    job = _load(name)["jobs"][RESEND_JOB]
    assert job["needs"] == job_name
    assert job["if"] == (
        f"${{{{ !cancelled() && needs.{job_name}.result == 'failure' && "
        f"needs.{job_name}.outputs.placement == 'off-azure' }}}}"
    )
    assert job["runs-on"] == "ubuntu-24.04"
    assert job["timeout-minutes"] == 10
    assert job["permissions"] == {"actions": "write"}
    text = yaml.safe_dump(job)
    assert re.findall(r"secrets\.\w+", text) == ["secrets.GITHUB_TOKEN"]
    assert all("uses" not in step for step in job["steps"])
    assert "azure/login" not in text and "HF_TOKEN" not in text
    assert _resend(_load(name))["env"]["MAX_PLACEMENTS"] == str(CEILING)


@pytest.mark.parametrize("name", READS)
def test_the_resend_is_the_same_dispatch_with_one_more_attempt(name):
    workflow = _load(name)
    step = _resend(workflow)
    sent = dict(re.findall(r'-f ([a-z_]+)="\$([A-Z_]+)"', step["run"]))
    assert set(sent) == set(_inputs(workflow))
    assert sent.pop("placement_attempt") == "NEXT_ATTEMPT"
    for input_name, variable in sent.items():
        assert step["env"][variable] == f"${{{{ inputs.{input_name} }}}}", input_name
    assert f'gh workflow run {name} --repo "$GITHUB_REPOSITORY" --ref main' in step["run"]
    assert "${{ inputs." not in step["run"]


@pytest.mark.parametrize("name", READS)
@pytest.mark.parametrize("attempt,wait", [("1", 30), ("4", 120), ("6", 180), (str(CEILING - 1), 180)])
def test_the_resend_waits_then_sends_the_next_attempt(name, tmp_path, attempt, wait):
    workflow = _load(name)
    result, calls = _send(workflow, tmp_path, attempt=attempt)
    assert result.returncode == 0, result.stderr
    slept = int(calls[0].removeprefix("sleep "))
    assert wait <= slept <= wait + 14
    (dispatch,) = calls[1:]
    forwarded = "".join(f" -f {key}={SENT[key]}" for key in _inputs(workflow) if key != "placement_attempt")
    assert dispatch == (f"gh workflow run {name} --repo owner/repo --ref main{forwarded}"
                        f" -f placement_attempt={int(attempt) + 1}")


@pytest.mark.parametrize("name", READS)
@pytest.mark.parametrize("attempt,run_attempt", [
    (str(CEILING), "1"), ("0", "1"), ("21", "1"), ("x", "1"), ("", "1"), ("1", "2"),
])
def test_the_resend_refuses_past_the_ceiling_a_bad_count_or_a_rerun(name, tmp_path, attempt, run_attempt):
    result, calls = _send(_load(name), tmp_path, attempt=attempt, run_attempt=run_attempt)
    assert result.returncode != 0
    assert calls == []


# -- A paid diagnostic needs a deployment on the paid allowlist ------------------


def _paid_model_step():
    steps = _steps(_load("codex-foundry-connection-diagnostic.yml"), "codex-foundry-connection-diagnostic.yml")
    names = [step.get("name") for step in steps]
    assert names.index(PAID_MODEL) < names.index(SOL_GUARD) < names.index("Check out")
    assert names.index(PAID_MODEL) + 1 == names.index(SOL_GUARD)
    # Astra's source guard follows Sol's, before anything is checked out.
    assert names.index(SOL_GUARD) + 1 == names.index(ASTRA_GUARD) < names.index("Check out")
    step = steps[names.index(PAID_MODEL)]
    assert "if" not in step and "continue-on-error" not in step
    assert step["env"] == {key.upper(): f"${{{{ inputs.{key} }}}}" for key in (
        "deployment", "send_request", "send_valid_request", "send_closing_sweep")}
    return step


REFUSED_PAID = ("GPT-5.6-SOL", "gpt-6.2-astra", "gpt-5.4-mini", "gpt-6-astra-2026-09-03", "GPT-6-ASTRA")
SEND_FLAGS = ({"SEND_REQUEST": "true"}, {"SEND_VALID_REQUEST": "true"}, {"SEND_CLOSING_SWEEP": "true"})


@pytest.mark.parametrize("deployment,flags,code", [
    *[(deployment, flags, 2) for deployment in REFUSED_PAID for flags in SEND_FLAGS],
    *[(deployment, {}, 0) for deployment in (*REFUSED_PAID, "gpt-6-astra")],
    *[("gpt-6-astra", flags, 0) for flags in SEND_FLAGS],
    ("gpt-5.6-sol", {"SEND_REQUEST": "true"}, 0),
    ("gpt-5.4", {"SEND_REQUEST": "true"}, 0),
])
def test_a_paid_diagnostic_needs_an_allowlisted_deployment(deployment, flags, code):
    env = {"PATH": "/usr/bin:/bin", "DEPLOYMENT": deployment, "SEND_REQUEST": "false",
           "SEND_VALID_REQUEST": "false", "SEND_CLOSING_SWEEP": "false", **flags}
    result = subprocess.run(["bash", "-c", _paid_model_step()["run"]], capture_output=True, text=True, env=env)
    assert result.returncode == code, result.stdout + result.stderr
    if code:
        assert ("::error::Paid diagnostics are limited to the paid allowlist: gpt-5.6-sol, gpt-6-astra "
                "and the legacy gpt-5.4.") in result.stdout


# -- A tool probe needs a native diagnostic model, before any credential ---------

TOOL_PROBE = "Refuse a tool probe outside the native diagnostic path"


def _tool_probe_step():
    steps = _steps(_load("codex-foundry-connection-diagnostic.yml"), "codex-foundry-connection-diagnostic.yml")
    names = [step.get("name") for step in steps]
    # Right after Astra's source guard, before anything is checked out or signed in.
    assert names.index(ASTRA_GUARD) + 1 == names.index(TOOL_PROBE) < names.index("Check out")
    assert names.index(TOOL_PROBE) < names.index("Azure Login (OIDC)")
    step = steps[names.index(TOOL_PROBE)]
    assert "if" not in step and "continue-on-error" not in step
    assert step["env"] == {key.upper(): f"${{{{ inputs.{key} }}}}" for key in (
        "deployment", "native_only", "prompt")}
    return step


@pytest.mark.parametrize("prompt,deployment,native_only,code", [
    # connectivity is never this step's business, on any deployment.
    *[("connectivity", deployment, native_only, 0)
      for deployment in ("gpt-5.6-sol", "gpt-6-astra", "gpt-5.4", "gpt-5.4-mini")
      for native_only in ("true", "false")],
    ("tool-probe", "gpt-5.6-sol", "true", 0),
    ("tool-probe", "gpt-6-astra", "true", 0),
    # Off the native path, or on any deployment without a native diagnostic.
    ("tool-probe", "gpt-5.6-sol", "false", 2),
    ("tool-probe", "gpt-6-astra", "false", 2),
    *[("tool-probe", deployment, "true", 2)
      for deployment in ("gpt-5.4", "gpt-5.4-mini", "GPT-6-ASTRA", "gpt-6-astra-2026-09-03", "")],
    # Neither of the two prompts.
    ("", "gpt-6-astra", "true", 2),
    ("Tool-Probe", "gpt-6-astra", "true", 2),
])
def test_a_tool_probe_is_refused_before_checkout_off_the_native_diagnostic_path(prompt, deployment, native_only, code):
    env = {"PATH": "/usr/bin:/bin", "DEPLOYMENT": deployment, "NATIVE_ONLY": native_only, "PROMPT": prompt}
    result = subprocess.run(["bash", "-c", _tool_probe_step()["run"]], capture_output=True, text=True, env=env)
    assert result.returncode == code, result.stdout + result.stderr
    if code:
        assert "::error::" in result.stdout
