"""Toolchain probe command and verdicts; the sandbox run itself is injected (no codex binary here)."""

import json
from pathlib import Path

import pytest

import ghcp_ahp_live_toolchain as toolchain
from ghcp_ahp_probe import Refused

BINARY = "/opt/prepared/codex-sdk/node_modules/@openai/codex-linux-x64/vendor/codex/codex"
GOOD = {"python": "3.12.3", "imports": {name: "1.0" for name in toolchain.REQUIRED_IMPORTS},
        "optional_imports": {}, "soffice": {"returncode": 0, "pdf": True, "stderr_tail": ""}}


def test_permission_overrides_match_the_host_linux_profile_byte_for_byte():
    # codexLaunchConfig.ts:21-53 at vscode 2c33b50b, platform 'linux', with binaryPath.
    filesystem = ('{ ":minimal" = "read", ":workspace_roots" = { "." = "write", ".git" = "read", '
                  '".agents" = "read", ".codex" = "read" }, ":tmpdir" = "write", ":slash_tmp" = "read", '
                  f'"{BINARY}" = "read" }}')
    assert toolchain.host_permission_overrides(BINARY) == [
        'default_permissions="vscode-workspace"',
        f"permissions.vscode-runtime={{ filesystem = {filesystem}, network = {{ enabled = false }} }}",
        'permissions.vscode-workspace={ extends = "vscode-runtime" }',
        'permissions.vscode-workspace-network={ extends = "vscode-workspace", network = { enabled = true } }',
        'permissions.vscode-workspace-read-only={ extends = "vscode-workspace", '
        'filesystem = { ":workspace_roots" = { "." = "read" } } }',
    ]


def test_the_probe_runs_inside_codex_sandbox_with_only_those_overrides():
    command = toolchain.probe_command(BINARY)
    assert command[:2] == [BINARY, "sandbox"]
    separator = command.index("--")
    flags = command[2:separator]
    assert flags[0::2] == ["-c"] * 5 and flags[1::2] == toolchain.host_permission_overrides(BINARY)
    assert command[separator + 1:separator + 4] == ["/usr/bin/python3", "-I", "-c"]
    assert "--full-auto" not in command and "danger" not in " ".join(command)
    assert json.loads(command[-3]) == list(toolchain.REQUIRED_IMPORTS) and command[-1] == "/usr/bin/soffice"
    assert "--convert-to" in toolchain.PROBE_SCRIPT and "-env:UserInstallation=" in toolchain.PROBE_SCRIPT


def fake_run(stdout, returncode=0):
    calls = []

    def run(command, *, cwd=None, env=None, timeout):
        calls.append({"command": command, "cwd": cwd, "env": env})
        return {"returncode": returncode, "stdout": stdout, "stderr": ""}
    return run, calls


def test_a_passing_probe_is_recorded_and_accepted(tmp_path):
    run, calls = fake_run(json.dumps(GOOD) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s")
    assert value["passed"] is True and value["reason_codes"] == [] and value["native_binary_sha256"] == "e" * 64
    assert calls[0]["env"]["PATH"] == "/usr/bin:/bin" and calls[0]["env"]["TMPDIR"].endswith("/tmp")
    assert "COPILOT_GITHUB_TOKEN" not in calls[0]["env"] and calls[0]["cwd"].endswith("/workspace")
    path = tmp_path / "probe.json"
    path.write_text(json.dumps(value))
    assert toolchain.verify_probe(path)["passed"] is True


@pytest.mark.parametrize("observed,returncode,reason", [
    ({**GOOD, "imports": {**GOOD["imports"], "docx": "error:ModuleNotFoundError"}}, 0, "live_toolchain_import_failed:docx"),
    ({**GOOD, "soffice": {"returncode": 0, "pdf": False}}, 0, "live_toolchain_soffice_convert_failed"),
    ({**GOOD, "soffice": {"returncode": 77, "pdf": True}}, 0, "live_toolchain_soffice_convert_failed"),
    (GOOD, 1, "live_toolchain_sandbox_failed"),
    (None, 0, "live_toolchain_probe_unreadable"),
])
def test_a_failing_probe_is_recorded_and_refused_by_the_controller(tmp_path, observed, returncode, reason):
    run, _ = fake_run("" if observed is None else json.dumps(observed), returncode)
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s")
    assert value["passed"] is False and reason in value["reason_codes"]
    path = tmp_path / "probe.json"
    path.write_text(json.dumps(value))
    with pytest.raises(Refused, match="live_toolchain_probe_failed"):
        toolchain.verify_probe(path)


def test_a_missing_or_edited_probe_receipt_is_refused(tmp_path):
    with pytest.raises(Refused, match="live_toolchain_probe_missing"):
        toolchain.verify_probe(tmp_path / "absent.json")
    path = tmp_path / "probe.json"
    path.write_text(json.dumps({"schema": toolchain.SCHEMA, "kind": "probe", "passed": True, "reason_codes": [],
                                "observed": {**GOOD, "soffice": {"returncode": 0, "pdf": False}}}))
    with pytest.raises(Refused, match="live_toolchain_probe_failed"):
        toolchain.verify_probe(path)


def test_the_record_keeps_pip_freeze_and_the_soffice_version():
    def run(command, *, cwd=None, env=None, timeout):
        if command[-2:] == ["freeze", "--all"]:
            return {"returncode": 0, "stdout": "pandas==2.3.3\nPyPDF2==3.0.1\n", "stderr": ""}
        if command[-1] == "--version" and command[0].endswith("soffice"):
            return {"returncode": 0, "stdout": "LibreOffice 24.2.7.2 420(Build:2)\n", "stderr": ""}
        return {"returncode": 0, "stdout": "Python 3.12.3\n", "stderr": ""}
    value = toolchain.record_toolchain(run)
    assert value["pip_freeze"] == ["PyPDF2==3.0.1", "pandas==2.3.3"]
    assert value["soffice_version"].startswith("LibreOffice") and value["python"] == "Python 3.12.3"
