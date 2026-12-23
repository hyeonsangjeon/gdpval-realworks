"""A run registered for gpt-6.2-astra solves on the second Azure address, every other run on the first.

The registration decides (``sol_batch_controls.SOLVE_ADDRESS_BY_MODEL``), and
three places hold it: ``scripts/solve_address.py`` hands the second address
out or refuses, batch-run.yml's two solve steps are the only ones that take
it, and ``install()`` refuses a run that arrives with the other one. These
tests run all three rather than read them.

No run on main is registered for gpt-6.2-astra yet, so the registration here is
test-local, and so is the pin: every host is a fixture. Nothing reaches a model
or the network. test_workflow_ubuntu_runner_pins.py proves that no existing
step's environment moved.
"""

from __future__ import annotations

import dataclasses
import json
import os
import re
import stat
import subprocess
import sys
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import pytest
import yaml

import sol_batch_controls as controls
from core.azure_ai_clients import AzureAIRouteSettings, preflight_routes
from core.codex_runtime_config import resolve_endpoint_setting
from scripts import solve_address
from scripts.diagnose_codex_foundry_connection import host_fingerprint

from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    ENDPOINT,
    _executor,
    _install_kwargs,
    _made,
    _patch_run,
    _settings,
    fixed_auth,
    ledgers,
    offline,
    unit_runner,
)
from .test_workflow_ubuntu_runner_pins import restore_pre_second_solve_address_bytes

BATCH_RUNNER = Path(__file__).resolve().parents[1]
WORKFLOW = BATCH_RUNNER.parent / ".github/workflows/batch-run.yml"
MODEL = "gpt-6.2-astra"
ACCOUNT = "second-fixture"
HOST = f"{ACCOUNT}.openai.azure.com"
SECOND = f"https://{HOST}/openai/v1/"
STEP = "Put the solve on its registered second address"
SOLVE_STEPS = ("Validate restored checkpoint identity", "Step 2a: Run inference (condition_a)")


@pytest.fixture
def registered(monkeypatch) -> controls.SolRun:
    """exp036's entry as a gpt-6.2-astra run on a copy of 6.0's profile, with the fixture host pinned."""
    profile = dataclasses.replace(controls.ASTRA_PROFILE, slug=MODEL)
    monkeypatch.setattr(controls, "PROFILES", MappingProxyType({**controls.PROFILES, MODEL: profile}))
    _patch_run(monkeypatch, model=MODEL, booking_basis=controls.BASIS_ASTRA_LIST_20261216,
               attempt_reserve_usd=Decimal("60"))
    monkeypatch.setattr(controls, "EASTUS_HOST_FINGERPRINT", host_fingerprint(SECOND))
    assert controls.registry_problems() == []
    return controls.RUNS["exp036_sol_fixed5"]


@pytest.fixture
def experiment(tmp_path) -> Path:
    """exp036's experiment file, asking for gpt-6.2-astra."""
    text = (BATCH_RUNNER / "experiments/exp036_sol_fixed5.yaml").read_text(encoding="utf-8")
    path = tmp_path / "exp036_sol_fixed5.yaml"
    path.write_text(text.replace('"gpt-5.6-sol"', f'"{MODEL}"'), encoding="utf-8")
    return path


def _hand_out(monkeypatch, experiment: Path, secret: str | None = SECOND) -> Path:
    """Run the script as the workflow step does; the file it writes for the solve steps."""
    if secret is None:
        monkeypatch.delenv(solve_address.SECRET, raising=False)
    else:
        monkeypatch.setenv(solve_address.SECRET, secret)
    env_file = experiment.parent / "solve-address.env"
    solve_address.main([str(experiment), "--env-file", str(env_file)])
    return env_file


def _names_no_host(text: str) -> bool:
    """Whether a log names the second resource anywhere but in the commands that mask it."""
    return ACCOUNT not in "".join(line for line in text.splitlines() if not line.startswith("::add-mask::"))


# -- the registration decides ------------------------------------------------


def test_the_model_a_run_is_registered_for_names_its_address():
    assert dict(controls.SOLVE_ADDRESS_BY_MODEL) == {MODEL: "eastus"}
    for run in controls.RUNS.values():
        assert controls.solve_address(run) == ("eastus" if run.model == MODEL else "first"), run.experiment_id
    assert controls.solve_address(None) == "first"


def test_the_pin_is_empty_or_the_fingerprint_the_diagnostic_prints():
    assert controls.host_fingerprint(SECOND) == host_fingerprint(SECOND)
    assert re.fullmatch(r"(sha256:[0-9a-f]{16})?", controls.EASTUS_HOST_FINGERPRINT)


# -- the script hands the address out, or refuses ------------------------------


def test_a_registered_run_gets_the_second_address_and_the_log_does_not_name_it(
        monkeypatch, capsys, registered, experiment):
    env_file = _hand_out(monkeypatch, experiment)
    assert env_file.read_text(encoding="utf-8") == (
        "unset FOUNDRY_PROJECT_ENDPOINT\n"
        f"export AZURE_OPENAI_V1_ENDPOINT={SECOND}\n"
        f"export AZURE_AI_EXPECTED_DIRECT_ACCOUNT={ACCOUNT}\n")
    assert stat.S_IMODE(env_file.stat().st_mode) == 0o600
    out, err = capsys.readouterr()
    assert out.splitlines()[:3] == [
        f"::add-mask::{HOST}", f"::add-mask::{ACCOUNT}", f"measured host fingerprint: {host_fingerprint(SECOND)}"]
    assert _names_no_host(out) and err == ""


@pytest.mark.parametrize("secret, reason", [
    (None, "secret is missing"),
    (" ", "secret is missing"),
    (f"https://{HOST}/", "must end in /openai/v1/"),
    (f"https://{ACCOUNT}.services.ai.azure.com/api/projects/p", "must end in /openai/v1/"),
    (f"http://{HOST}/openai/v1/", "is not usable"),
    (f"{SECOND}\n", "is not usable"),
    # A well-formed address of another resource, and the pinned account under its other host name.
    (ENDPOINT, "is not the pinned host"),
    (f"https://{ACCOUNT}.services.ai.azure.com/openai/v1/", "is not the pinned host"),
])
def test_a_missing_malformed_or_other_secret_is_refused(monkeypatch, capsys, registered, experiment, secret, reason):
    with pytest.raises(SystemExit, match=reason) as refused:
        _hand_out(monkeypatch, experiment, secret)
    assert _names_no_host(capsys.readouterr().out + str(refused.value))
    assert not (experiment.parent / "solve-address.env").exists()


def test_an_empty_pin_refuses_and_prints_the_value_to_pin(monkeypatch, capsys, registered, experiment):
    monkeypatch.setattr(controls, "EASTUS_HOST_FINGERPRINT", "")
    with pytest.raises(SystemExit, match="EASTUS_HOST_FINGERPRINT is empty"):
        _hand_out(monkeypatch, experiment)
    assert f"measured host fingerprint: {host_fingerprint(SECOND)}" in capsys.readouterr().out
    assert not (experiment.parent / "solve-address.env").exists()


@pytest.mark.parametrize("change", ["other_model", "not_registered", "other_mode", "preprocessors"])
def test_a_run_its_registration_does_not_put_there_is_refused(monkeypatch, capsys, registered, experiment, change):
    document = yaml.safe_load(experiment.read_text(encoding="utf-8"))
    if change == "other_model":
        _patch_run(monkeypatch, model=controls.ASTRA_MODEL)
    elif change == "not_registered":
        document["experiment"]["id"] = "exp990_unregistered"
    elif change == "other_mode":
        # install() never sees this one, so the address would reach requests ungated.
        document["execution"]["mode"] = "subprocess"
    else:
        # Step 2 would send gpt-audio-1.5's calls to the solve's address too.
        audio = yaml.safe_load((BATCH_RUNNER / "experiments/exp054_astra_audio4.yaml").read_text(encoding="utf-8"))
        document["condition_a"]["preprocessors"] = audio["condition_a"]["preprocessors"]
    experiment.write_text(yaml.safe_dump(document), encoding="utf-8")
    reason = "names preprocessors" if change == "preprocessors" else "is not a codex_foundry run registered for it"
    with pytest.raises(SystemExit, match=reason):
        _hand_out(monkeypatch, experiment)
    assert capsys.readouterr().out == "" and not (experiment.parent / "solve-address.env").exists()


# -- only the solve steps take it ----------------------------------------------


def _steps(data: bytes) -> dict[str, dict]:
    return {step.get("name"): step for step in yaml.safe_load(data)["jobs"]["batch-run"]["steps"]}


def _bash(block: str, cwd: Path, env: dict[str, str]) -> subprocess.CompletedProcess:
    return subprocess.run(["bash", "-e", "-c", block], cwd=cwd, env=env, capture_output=True, text=True, timeout=60)


def _environment_step_2_gets(tmp_path: Path, name: str, step: dict) -> dict[str, str]:
    """Run a solve step's own shell block with its own env block; what step 2 finds in its environment.

    One key is added, ``hand-out``: whether the file with the address is still on disk as step 2 starts.
    """
    fixtures = {
        "FOUNDRY_PROJECT_ENDPOINT": "https://first-fixture.services.ai.azure.com/api/projects/p",
        "AZURE_AI_ROUTE_PROFILE": "direct-v1", "AZURE_AI_EXPECTED_DIRECT_ACCOUNT": "first-fixture",
        "CONFIG_WALL_TIMEOUT": "0",
    }
    tools, seen = tmp_path / "bin", tmp_path / "seen.json"
    (tmp_path / "batch-runner").mkdir(exist_ok=True)
    tools.mkdir(exist_ok=True)
    # Stands in for step 2 under both spellings the workflow uses.
    (tools / "python3").write_text(
        f"#!{sys.executable}\nimport json, os\nleft = os.path.exists({str(tmp_path / 'solve-address.env')!r})\n"
        f"json.dump({{**os.environ, 'hand-out': left}}, open({str(seen)!r}, 'w'))\n",
        encoding="utf-8")
    (tools / "python3").chmod(0o755)
    (tmp_path / "batch-runner/step2_run_inference.sh").write_text("python3 step2_run_inference.py\n", encoding="utf-8")
    ran = _bash(step["run"], tmp_path, {
        **{key: fixtures.get(key, "" if "${{" in str(value) else str(value)) for key, value in step["env"].items()},
        "PATH": f"{tools}:/usr/bin:/bin", "RUNNER_TEMP": str(tmp_path), "WALL_TIMEOUT_INPUT": "170",
        "GITHUB_OUTPUT": str(tmp_path / "output")})
    assert ran.returncode == 0, (name, ran.stderr)
    return json.loads(seen.read_text(encoding="utf-8"))


def test_the_step_sits_before_any_write_and_no_other_step_can_take_the_address():
    data = WORKFLOW.read_bytes()
    steps = _steps(data)
    names = list(steps)
    assert names.index("Validate Azure AI routes before remote writes") < names.index(STEP) < min(
        names.index("Restore checkpoint (relay run)"), names.index("Step 0: Bootstrap submission repo"))
    # The model in the condition is the one the registry maps, and no dispatch input takes part.
    assert steps[STEP]["if"] == (
        f"contains(steps.read_config.outputs.condition_a_deployment, '{next(iter(controls.SOLVE_ADDRESS_BY_MODEL))}')")
    assert "inputs." not in str(steps[STEP])
    # A refusal ends the job, and the address goes into no file the runner hands to later steps.
    assert set(steps[STEP]) == {"name", "if", "env", "run"}
    assert "GITHUB_" not in steps[STEP]["run"] + Path(solve_address.__file__).read_text(encoding="utf-8")
    assert [name for name, step in steps.items() if "solve-address.env" in str(step)] == [STEP, *SOLVE_STEPS]
    assert data.count(b"secrets.FOUNDRY_ENDPOINT_EASTUS") == 1


@pytest.mark.parametrize("name", SOLVE_STEPS)
def test_every_other_run_gives_step_2_the_environment_it_had(tmp_path, name):
    data = WORKFLOW.read_bytes()
    before = _environment_step_2_gets(tmp_path, name, _steps(restore_pre_second_solve_address_bytes(data))[name])
    assert _environment_step_2_gets(tmp_path, name, _steps(data)[name]) == before
    assert resolve_endpoint_setting({"endpoint_from_route": True}, before) == (
        "https://first-fixture.services.ai.azure.com/openai/v1/")


def test_the_workflow_step_refuses_a_run_registered_for_the_first_address(tmp_path):
    # The step's own shell and the real registry: exp053 solves on the first address.
    ran = _bash(_steps(WORKFLOW.read_bytes())[STEP]["run"], BATCH_RUNNER.parent, {
        "PATH": f"{Path(sys.executable).parent}:/usr/bin:/bin", "RUNNER_TEMP": str(tmp_path),
        "EXPERIMENT_YAML_INPUT": "exp053_astra_rest87", solve_address.SECRET: SECOND,
        "PYTHONDONTWRITEBYTECODE": "1"})
    assert ran.returncode == 1 and ran.stdout == "" and list(tmp_path.iterdir()) == []
    assert "exp053_astra_rest87 is not a codex_foundry run registered for it" in ran.stderr


# -- install() has the last look -----------------------------------------------


@pytest.mark.parametrize("name", SOLVE_STEPS)
def test_the_secret_reaches_the_gate_through_the_real_pieces(
        tmp_path, monkeypatch, unit_runner, ledgers, registered, experiment, name):
    _hand_out(monkeypatch, experiment)
    environment = _environment_step_2_gets(tmp_path, name, _steps(WORKFLOW.read_bytes())[name])
    # The checkpoint check leaves the file for step 2a, and step 2a deletes it before Codex can start.
    assert environment["hand-out"] == (name == SOLVE_STEPS[0])

    # Step 2's own route code: strict on the account, and with no first address left to use.
    assert "FOUNDRY_PROJECT_ENDPOINT" not in environment
    settings = AzureAIRouteSettings.from_env(environment)
    assert settings.direct_v1.url == SECOND and settings.project is None
    assert [record["profile"] for record in preflight_routes([("inference", MODEL)], settings=settings)] == [
        "direct-v1"]
    endpoint = resolve_endpoint_setting({"endpoint_from_route": True}, environment)

    # 6.2 has no held catalog before its own pull request, so 6.0's stands in here.
    monkeypatch.setattr(controls, "_held_catalog", lambda profile, catalog=None: (
        controls.ASTRA_CATALOG_PATH, controls.ASTRA_CATALOG_SHA256))
    ledger, workspace = ledgers(), tmp_path / "workspace"
    workspace.mkdir()
    executor, codex_settings = _executor(ledger, _settings(model=MODEL, endpoint=endpoint))
    monkeypatch.delenv(solve_address.SECRET)  # only the step that hands the address out has it
    for variable in ("AZURE_OPENAI_V1_ENDPOINT", "AZURE_AI_EXPECTED_DIRECT_ACCOUNT"):
        monkeypatch.setenv(variable, environment[variable])
    session = controls.install(executor, **_install_kwargs(codex_settings, ledger, workspace))
    assert session.run is registered and executor.runner.provider.endpoint == SECOND
    assert ACCOUNT not in session.record_path.read_text(encoding="utf-8")
    # Codex starts from a copy of this environment, so nothing in it may name the account.
    assert [variable for variable, value in os.environ.items() if ACCOUNT in value] == []


def test_install_leaves_the_environment_of_a_first_address_run_alone(tmp_path, monkeypatch, unit_runner, ledgers):
    monkeypatch.setenv("FOUNDRY_PROJECT_ENDPOINT", "https://fixture-host.services.ai.azure.com/api/projects/p")
    monkeypatch.setenv("AZURE_OPENAI_V1_ENDPOINT", ENDPOINT)
    monkeypatch.setenv("AZURE_AI_EXPECTED_DIRECT_ACCOUNT", "fixture-host")
    before, ledger, workspace = dict(os.environ), ledgers(), tmp_path / "workspace"
    workspace.mkdir()
    executor, codex_settings = _executor(ledger)
    assert controls.install(executor, **_install_kwargs(codex_settings, ledger, workspace)) is not None
    assert dict(os.environ) == before


@pytest.mark.parametrize("model, endpoint, pinned", [
    (MODEL, ENDPOINT, True), (MODEL, SECOND, False), ("gpt-5.6-sol", SECOND, True),
    # The pinned account under its other host name.
    ("gpt-5.6-sol", f"https://{ACCOUNT}.services.ai.azure.com/openai/v1/", True)])
def test_install_refuses_a_run_that_arrives_with_the_other_address(
        tmp_path, capsys, monkeypatch, registered, model, endpoint, pinned):
    if model != MODEL:
        _patch_run(monkeypatch, model=model, booking_basis=controls.BASIS_LIST_LONG)
    if not pinned:
        monkeypatch.setattr(controls, "EASTUS_HOST_FINGERPRINT", "")
    executor = SimpleNamespace(runner=object())
    runner, workspace = executor.runner, tmp_path / "workspace"
    workspace.mkdir()
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_solve_address_refused$"):
        controls.install(executor, **_install_kwargs(_settings(model=model, endpoint=endpoint), None, workspace))
    assert executor.runner is runner and _made(workspace) == [] and capsys.readouterr().out == ""
