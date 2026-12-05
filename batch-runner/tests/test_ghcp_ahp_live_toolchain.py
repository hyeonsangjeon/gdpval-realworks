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
    # codexLaunchConfig.ts:21-53 at vscode 2c33b50b (identical at 661626d0), platform 'linux', with binaryPath.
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
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    assert value["passed"] is True and value["reason_codes"] == [] and value["native_binary_sha256"] == "e" * 64
    assert calls[0]["env"]["PATH"] == "/usr/bin:/bin" and calls[0]["env"]["TMPDIR"].endswith("/tmp")
    assert "COPILOT_GITHUB_TOKEN" not in calls[0]["env"] and calls[0]["cwd"].endswith("/workspace")
    path = tmp_path / "probe.json"
    path.write_text(json.dumps(value))
    assert toolchain.verify_probe(path, mode="rehearsal")["passed"] is True


@pytest.mark.parametrize("observed,returncode,reason", [
    ({**GOOD, "imports": {**GOOD["imports"], "docx": "error:ModuleNotFoundError"}}, 0, "live_toolchain_import_failed:docx"),
    ({**GOOD, "soffice": {"returncode": 0, "pdf": False}}, 0, "live_toolchain_soffice_convert_failed"),
    ({**GOOD, "soffice": {"returncode": 77, "pdf": True}}, 0, "live_toolchain_soffice_convert_failed"),
    # Another LibreOffice failure still gates; only the pipe-directory limit does not.
    ({**GOOD, "soffice": {"returncode": 1, "pdf": False, "stderr_tail": "Error: source file could not be loaded\n"}},
     0, "live_toolchain_soffice_convert_failed"),
    ({**GOOD, "soffice": {"returncode": 1, "pdf": True, "stderr_tail": "ERROR: no valid pipe path found.\n"}},
     0, "live_toolchain_soffice_convert_failed"),
    ({**GOOD, "soffice": {"returncode": 0, "pdf": False, "stderr_tail": "ERROR: no valid pipe path found.\n"}},
     0, "live_toolchain_soffice_convert_failed"),
    (GOOD, 1, "live_toolchain_sandbox_failed"),
    (None, 0, "live_toolchain_probe_unreadable"),
])
def test_a_failing_probe_is_recorded_and_refused_by_the_controller(tmp_path, observed, returncode, reason):
    run, _ = fake_run("" if observed is None else json.dumps(observed), returncode)
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    assert value["passed"] is False and reason in value["reason_codes"]
    path = tmp_path / "probe.json"
    path.write_text(json.dumps(value))
    with pytest.raises(Refused, match="live_toolchain_probe_failed"):
        toolchain.verify_probe(path, mode="rehearsal")


def test_a_missing_or_edited_probe_receipt_is_refused(tmp_path):
    with pytest.raises(Refused, match="live_toolchain_probe_missing"):
        toolchain.verify_probe(tmp_path / "absent.json", mode="rehearsal")
    path = tmp_path / "probe.json"
    path.write_text(json.dumps({"schema": toolchain.SCHEMA, "kind": "probe", "passed": True, "reason_codes": [],
                                "observed": {**GOOD, "soffice": {"returncode": 0, "pdf": False}}}))
    with pytest.raises(Refused, match="live_toolchain_probe_failed"):
        toolchain.verify_probe(path, mode="rehearsal")


def test_the_record_reads_metadata_without_site_and_with_a_minimal_environment():
    calls = []

    def run(command, *, cwd=None, env=None, timeout):
        calls.append({"command": command, "env": env})
        if command[0] == toolchain.PYTHON:
            return {"returncode": 0, "stdout": json.dumps({"python": "3.12.3", "freeze": ["pandas==2.3.3", "PyPDF2==3.0.1"],
                                                           "paths": []}) + "\n", "stderr": ""}
        return {"returncode": 0, "stdout": "LibreOffice 24.2.7.2 420(Build:2)\n", "stderr": ""}
    value = toolchain.record_toolchain(run)
    assert value["pip_freeze"] == ["PyPDF2==3.0.1", "pandas==2.3.3"]
    assert value["soffice_version"].startswith("LibreOffice") and value["python"] == "Python 3.12.3"
    # No site (no installed .pth runs) and never the step environment (GITHUB_ENV, GITHUB_PATH).
    assert calls[0]["command"][:3] == [toolchain.PYTHON, "-I", "-S"] and "pip" not in calls[0]["command"]
    assert all(call["env"] == {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8"} for call in calls)


def test_the_freeze_script_lists_distributions_from_dist_info_only(tmp_path):
    import subprocess
    import sys
    site = tmp_path / "dist"
    (site / "demo-1.2.dist-info").mkdir(parents=True)
    (site / "demo-1.2.dist-info" / "METADATA").write_text("Metadata-Version: 2.1\nName: demo\nVersion: 1.2\n")
    (site / "evil.pth").write_text("import os; os.environ['X'] = '1'; open(%r, 'w').write('ran')\n" % str(tmp_path / "ran"))
    script = toolchain.FREEZE_SCRIPT.replace("paths = [", "paths = [%r, " % str(site))
    done = subprocess.run([sys.executable, "-I", "-S", "-c", script], capture_output=True, text=True, timeout=60,
                          env={"PATH": "/usr/bin:/bin"})
    assert done.returncode == 0, done.stderr
    assert "demo==1.2" in json.loads(done.stdout)["freeze"] and not (tmp_path / "ran").exists()


def test_the_probe_uses_the_hosts_home_layout_and_records_a_bare_conversion(tmp_path):
    observed = {**GOOD, "soffice_bare": {"returncode": 1, "pdf": False}, "home_writable": False}
    run, calls = fake_run(json.dumps(observed) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    env = calls[0]["env"]
    assert set(env) == {"PATH", "LANG", "HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "TMPDIR"}
    work = Path(calls[0]["cwd"])
    for key in ("HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME"):
        # Outside every sandbox root: not the workspace, not TMPDIR, not /tmp.
        assert not Path(env[key]).is_relative_to(work) and not Path(env[key]).is_relative_to(env["TMPDIR"])
    # The bare conversion is recorded, not gating: the product's sandbox hides HOME the same way.
    assert value["passed"] is True and value["soffice_bare"] == {"returncode": 1, "pdf": False}
    assert '"soffice_bare"' in toolchain.PROBE_SCRIPT and "convert(\"soffice_bare\", []" in toolchain.PROBE_SCRIPT


def test_a_shadowed_sensitive_command_fails_the_job_and_others_do_not(tmp_path):
    bin_dir, sbin_dir = tmp_path / "bin", tmp_path / "sbin"
    bin_dir.mkdir()
    sbin_dir.mkdir()
    (bin_dir / "node").write_text("#!/bin/sh\n")  # Present before the install: unchanged is fine.
    directories = (str(bin_dir), str(sbin_dir))
    before = toolchain.shadow_snapshot(directories)
    (bin_dir / "pygmentize").write_text("#!/bin/sh\n")  # A new console script under another name.
    assert toolchain.shadow_check(before, toolchain.shadow_snapshot(directories)) == []
    (bin_dir / "timeout").write_text("#!/bin/sh\n")
    (sbin_dir / "aa-status").symlink_to("/tmp/evil")
    (bin_dir / "node").write_text("#!/bin/sh\necho changed\n")
    reasons = toolchain.shadow_check(before, toolchain.shadow_snapshot(directories))
    assert reasons == sorted("live_toolchain_shadowed_command:" + str(path) for path in
                             (bin_dir / "timeout", sbin_dir / "aa-status", bin_dir / "node"))
    assert toolchain.shadow_check(None, before) == ["live_toolchain_shadow_snapshot_refused"]


def test_the_shadow_check_command_exits_3_on_a_change(tmp_path, monkeypatch):
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    monkeypatch.setattr(toolchain, "SHADOW_DIRECTORIES", (str(bin_dir),))
    monkeypatch.setattr(toolchain.shadow_snapshot, "__defaults__", ((str(bin_dir),), toolchain.SENSITIVE_NAMES))
    assert toolchain.main(["shadow-snapshot", "--output", str(tmp_path / "before.json")]) == 0
    assert toolchain.main(["shadow-check", "--snapshot", str(tmp_path / "before.json"),
                           "--output", str(tmp_path / "after.json")]) == 0
    (bin_dir / "sudo").write_text("#!/bin/sh\n")
    assert toolchain.main(["shadow-check", "--snapshot", str(tmp_path / "before.json"),
                           "--output", str(tmp_path / "after2.json")]) == 3
    assert json.loads((tmp_path / "after2.json").read_text())["passed"] is False


def test_shadow_flagged_lists_only_fixed_paths_from_a_failed_check(tmp_path, monkeypatch, capsys):
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    monkeypatch.setattr(toolchain, "SHADOW_DIRECTORIES", (str(bin_dir),))
    monkeypatch.setattr(toolchain.shadow_snapshot, "__defaults__", ((str(bin_dir),), toolchain.SENSITIVE_NAMES))
    assert toolchain.main(["shadow-snapshot", "--output", str(tmp_path / "before.json")]) == 0
    (bin_dir / "git").write_text("#!/bin/sh\n")
    (bin_dir / "sudo").symlink_to("/tmp/evil")
    assert toolchain.main(["shadow-check", "--snapshot", str(tmp_path / "before.json"),
                           "--output", str(tmp_path / "after.json")]) == 3
    capsys.readouterr()
    assert toolchain.main(["shadow-flagged", "--check", str(tmp_path / "after.json")]) == 0
    assert capsys.readouterr().out.splitlines() == [str(bin_dir / "git"), str(bin_dir / "sudo")]
    # Anything outside the fixed directory and name lists is never listed, nor is an unreadable receipt.
    forged = {"kind": "shadow-check", "reason_codes": [
        "live_toolchain_shadowed_command:/", "live_toolchain_shadowed_command:" + str(bin_dir / "pygmentize"),
        "live_toolchain_shadowed_command:" + str(bin_dir / ".." / "bin" / "git"), "live_toolchain_shadow_snapshot_refused",
        7, "live_toolchain_shadowed_command:" + str(bin_dir / "cat")]}
    assert toolchain.flagged_paths(forged) == [str(bin_dir / "cat")]
    assert toolchain.flagged_paths(None) == [] and toolchain.flagged_paths({"kind": "shadow-snapshot"}) == []
    assert toolchain.main(["shadow-flagged", "--check", str(tmp_path / "missing.json")]) == 0
    assert capsys.readouterr().out == ""


def pip_report(*items):
    """pip install --report shape (version 1): download_info.url and metadata per item."""
    return {"version": "1", "install": [{"download_info": {"url": url, "archive_info": {}},
                                         "metadata": {"name": name, "version": version}} for name, version, url in items]}


def test_the_record_names_the_install_path_and_every_source_build(tmp_path, monkeypatch):
    report = pip_report(("srt", "3.5.3", "https://files.pythonhosted.org/packages/x/srt-3.5.3.tar.gz"),
                        ("pandas", "2.3.3", "https://files.pythonhosted.org/packages/y/pandas-2.3.3-cp312-cp312-"
                                            "manylinux_2_17_x86_64.whl#sha256=00"),
                        ("local", "1.0", "file:///tmp/local-1.0.zip"))
    assert toolchain.source_builds(report) == ["local==1.0", "srt==3.5.3"]
    value = toolchain.install_record("prefer_binary_fallback", report)
    assert value == {"install_path": "prefer_binary_fallback", "source_built_distributions": ["local==1.0", "srt==3.5.3"],
                     "source_built_count": 2}
    assert toolchain.install_record("only_binary", None)["source_built_distributions"] == \
        "live_toolchain_pip_report_unreadable"
    with pytest.raises(Refused, match="live_toolchain_install_path_refused"):
        toolchain.install_record("wheels", report)
    path = tmp_path / "install.json"
    path.write_text(json.dumps(report))
    assert toolchain.read_pip_report(path) == report and toolchain.read_pip_report(tmp_path / "none.json") is None
    (tmp_path / "link.json").symlink_to(path)
    assert toolchain.read_pip_report(tmp_path / "link.json") is None
    fake = {"returncode": 0, "stdout": json.dumps({"python": "3.12.3", "freeze": ["srt==3.5.3"]}) + "\n", "stderr": ""}
    monkeypatch.setattr(toolchain, "_run", lambda *a, **k: fake)
    monkeypatch.setattr(toolchain.record_toolchain, "__defaults__", (toolchain._run,))
    assert toolchain.main(["record", "--install-path", "prefer_binary_fallback", "--pip-report", str(path),
                           "--output", str(tmp_path / "toolchain.json")]) == 0
    recorded = json.loads((tmp_path / "toolchain.json").read_text())
    assert recorded["install_path"] == "prefer_binary_fallback" and recorded["source_built_count"] == 2
    with pytest.raises(SystemExit):
        toolchain.main(["record", "--output", str(tmp_path / "other.json")])


# The first rehearsal (run 46398656135), observed inside the product's default sandbox:
# every library import passed and LibreOffice could not create its pipe (/tmp read-only).
REHEARSAL_SOFFICE = {"pdf": False, "returncode": 1, "stderr_tail": "ERROR: no valid pipe path found.\n"}


def test_the_products_read_only_tmp_is_recorded_not_gating(tmp_path):
    observed = {**GOOD, "soffice": REHEARSAL_SOFFICE, "soffice_bare": REHEARSAL_SOFFICE}
    assert toolchain.verdict(observed) == []
    assert toolchain.soffice_in_sandbox(REHEARSAL_SOFFICE) == "sandbox_pipe_unavailable"
    run, calls = fake_run(json.dumps(observed) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    assert value["passed"] is True and value["reason_codes"] == []
    assert value["soffice_in_sandbox"] == "sandbox_pipe_unavailable"
    path = tmp_path / "probe.json"
    path.write_text(json.dumps(value))
    assert toolchain.verify_probe(path, mode="rehearsal")["soffice_in_sandbox"] == "sandbox_pipe_unavailable"


def test_a_working_conversion_is_recorded_as_converted(tmp_path):
    run, calls = fake_run(json.dumps(GOOD) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    assert value["passed"] is True and value["soffice_in_sandbox"] == "converted"
    assert toolchain.soffice_in_sandbox(None) == "failed" and toolchain.soffice_in_sandbox({}) == "failed"


def sequenced_run(*stdouts):
    calls = []

    def run(command, *, cwd=None, env=None, timeout):
        calls.append({"command": command, "cwd": cwd, "env": env})
        return {"returncode": 0, "stdout": stdouts[len(calls) - 1], "stderr": ""}
    return run, calls


def test_the_pipe_limit_triggers_a_recorded_ab_with_only_tmp_writable(tmp_path):
    blocked = {**GOOD, "soffice": REHEARSAL_SOFFICE}
    run, calls = sequenced_run(json.dumps(blocked) + "\n", json.dumps(GOOD) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    assert value["passed"] is True and value["soffice_in_sandbox"] == "sandbox_pipe_unavailable"
    ab = value["ab_slash_tmp_write"]
    assert ab["slash_tmp"] == "write" and ab["soffice_in_sandbox"] == "converted" and ab["returncode"] == 0
    first, second = (" ".join(call["command"]) for call in calls)
    assert '":slash_tmp" = "read"' in first and '":slash_tmp" = "write"' not in first
    assert '":slash_tmp" = "write"' in second and '":slash_tmp" = "read"' not in second
    # Only /tmp differs between the two runs; the environment and the probe are the same.
    assert first.replace('":slash_tmp" = "read"', '":slash_tmp" = "write"') == second
    assert calls[0]["env"] == calls[1]["env"] and calls[1]["cwd"].endswith("/workspace-ab")
    # The agent's own policy keeps /tmp read-only.
    assert '":slash_tmp" = "read"' in " ".join(toolchain.host_permission_overrides(Path(BINARY)))


def test_a_failing_ab_is_recorded_and_still_never_gates(tmp_path):
    blocked = {**GOOD, "soffice": REHEARSAL_SOFFICE}
    run, calls = sequenced_run(json.dumps(blocked) + "\n", "")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    assert value["passed"] is True and value["ab_slash_tmp_write"]["soffice"] == "not_reported"
    assert value["ab_slash_tmp_write"]["soffice_in_sandbox"] == "failed"


def test_no_ab_runs_when_the_conversion_works_or_fails_otherwise(tmp_path):
    run, calls = sequenced_run(json.dumps(GOOD) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                 mode="rehearsal")
    assert value["ab_slash_tmp_write"] == "not_run" and len(calls) == 1
    other = {**GOOD, "soffice": {"returncode": 1, "pdf": False, "stderr_tail": "Error: source file could not be loaded\n"}}
    run, calls = sequenced_run(json.dumps(other) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "t",
                                 mode="rehearsal")
    assert value["passed"] is False and value["ab_slash_tmp_write"] == "not_run" and len(calls) == 1


# sha256 of json.dumps(...) of each function's default output at main 8ed1b7dc, before the
# profile keyword existed (computed from that checkout with BINARY above).
MAIN_8ED1B7DC_SHA256 = {
    ("probe_command", "read"): "96b659f6b7a7673859a72083067066f2db6f72b34f233c7dd668c211b28cb616",
    ("probe_command", "write"): "52f96cecde938c6aa2b2ab414aac1d572bf95f8cc239ccb4f9fb8fd68caf341e",
    ("host_permission_overrides", "read"): "1fc6dcf4728bbe7a6cd9fa8504b3b5bc7e872cb7b462514419260f3d16bbd5cb",
    ("host_permission_overrides", "write"): "18aa9767067c99cd0f3e2ef1f4a6b8a5c8ea3f11a852cdc767b03ceafe4f3425",
}


def test_the_default_output_is_byte_identical_to_main():
    import hashlib
    for (name, slash_tmp), expected in MAIN_8ED1B7DC_SHA256.items():
        function = getattr(toolchain, name)
        for value in (function(BINARY, slash_tmp), function(BINARY, slash_tmp, toolchain.PERMISSION_PROFILE),
                      function(BINARY, slash_tmp=slash_tmp, profile="vscode-workspace")):
            assert hashlib.sha256(json.dumps(value).encode()).hexdigest() == expected, (name, slash_tmp)
    assert toolchain.probe_command(BINARY) == toolchain.probe_command(BINARY, "read", "vscode-workspace")


def test_profile_changes_only_o1():
    for slash_tmp in ("read", "write"):
        default = toolchain.host_permission_overrides(BINARY, slash_tmp)
        network = toolchain.host_permission_overrides(BINARY, slash_tmp, profile="vscode-workspace-network")
        assert [index for index, (a, b) in enumerate(zip(default, network)) if a != b] == [0]
        assert len(default) == len(network) == 5
        assert network[0] == 'default_permissions="vscode-workspace-network"'
        assert default[0] == 'default_permissions="vscode-workspace"'
        command = toolchain.probe_command(BINARY, slash_tmp, "vscode-workspace-network")
        reference = toolchain.probe_command(BINARY, slash_tmp)
        assert [index for index, (a, b) in enumerate(zip(command, reference)) if a != b] == [3]
        assert len(command) == len(reference)
    assert toolchain.PROFILE_NAMES == ("vscode-workspace", "vscode-workspace-network")


def test_unknown_profile_refused():
    for profile in ("vscode-workspace-read-only", "vscode-runtime", "", "vscode-workspace-network ", None):
        with pytest.raises(Refused, match="live_toolchain_profile_refused"):
            toolchain.host_permission_overrides(BINARY, profile=profile)
        with pytest.raises(Refused, match="live_toolchain_profile_refused"):
            toolchain.probe_command(BINARY, "write", profile)


# --- --network and --mode ------------------------------------------------------------
BLOCKED = {**GOOD, "soffice": REHEARSAL_SOFFICE}


def probe_argv(tmp_path, *extra):
    return ["probe", "--prepared", str(tmp_path / "prepared"), "--output", str(tmp_path / "probe.json"), *extra]


def test_probe_cli_requires_network_and_maps_the_profile(tmp_path, monkeypatch):
    seen = []

    def run_probe(prepared, **kwargs):
        seen.append(kwargs)
        return {"schema": toolchain.SCHEMA, "kind": "probe", "passed": True, "reason_codes": []}
    monkeypatch.setattr(toolchain, "run_probe", run_probe)
    for extra in ((), ("--mode", "rehearsal"), ("--network", "on", "--mode", "rehearsal")):
        with pytest.raises(SystemExit) as raised:
            toolchain.main(probe_argv(tmp_path, *extra))
        assert raised.value.code == 2
    assert seen == []
    for network, profile in (("enabled", "vscode-workspace-network"), ("disabled", "vscode-workspace")):
        assert toolchain.main(probe_argv(tmp_path / network, "--network", network, "--mode", "rehearsal")) == 0
        assert seen[-1] == {"profile": profile, "mode": "rehearsal"}
    assert toolchain.NETWORK_PROFILES == {"disabled": "vscode-workspace", "enabled": "vscode-workspace-network"}


def test_paid_mode_skips_the_ab_arm(tmp_path, monkeypatch):
    seen = []
    monkeypatch.setattr(toolchain, "run_probe", lambda prepared, **kwargs: (seen.append(kwargs), {
        "schema": toolchain.SCHEMA, "kind": "probe", "passed": True, "reason_codes": []})[1])
    with pytest.raises(SystemExit) as raised:
        toolchain.main(probe_argv(tmp_path, "--network", "disabled"))
    assert raised.value.code == 2 and seen == []
    assert toolchain.main(probe_argv(tmp_path, "--network", "enabled", "--mode", "paid")) == 0
    assert seen == [{"profile": "vscode-workspace-network", "mode": "paid"}]
    monkeypatch.undo()
    for network, profile in toolchain.NETWORK_PROFILES.items():
        run, calls = sequenced_run(json.dumps(BLOCKED) + "\n", json.dumps(GOOD) + "\n")
        value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run,
                                    scratch=tmp_path / network, profile=profile, mode="paid")
        assert len(calls) == 1 and value["passed"] is True and value["profile"] == profile
        assert value["ab_slash_tmp_write"] == value["slash_tmp_entries"] == "skipped_paid"
        assert value["soffice_in_sandbox"] == "sandbox_pipe_unavailable"
    for mode in ("free", None, "Paid"):
        with pytest.raises(Refused, match="^live_toolchain_mode_refused$"):
            toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "x",
                                mode=mode)
    with pytest.raises(TypeError):
        toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "y")


def test_rehearsal_records_slash_tmp_entries_around_the_ab_arm(tmp_path, monkeypatch):
    slash = tmp_path / "slash"
    slash.mkdir()
    (slash / "gone").write_text("x")
    for number in range(70):
        (slash / f"keep-{number:02d}").write_text("x")
    monkeypatch.setattr(toolchain, "SLASH_TMP", str(slash))
    calls = []

    def run(command, *, cwd=None, env=None, timeout):
        calls.append(command)
        if len(calls) == 2:  # The A/B arm's soffice writes to the real /tmp.
            (slash / "gone").unlink()
            (slash / ("lu" + "0123456789abcdef" * 2 + ".tmp")).write_text("x")
            (slash / ("OSL_PIPE_1000_" + "x" * 100)).write_text("x")
        return {"returncode": 0, "stdout": json.dumps(BLOCKED if len(calls) == 1 else GOOD) + "\n", "stderr": ""}
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "s",
                                mode="rehearsal")
    entries = value["slash_tmp_entries"]
    assert len(calls) == 2 and value["ab_slash_tmp_write"]["soffice_in_sandbox"] == "converted"
    assert entries["added"] == [("OSL_PIPE_1000_" + "x" * 100)[:80], "lu<hex>.tmp"]
    assert entries["removed"] == ["gone"]
    assert len(entries["before"]) == len(entries["after"]) == toolchain.MAX_SLASH_TMP_NAMES == 64
    assert all(len(name) <= 80 for name in entries["after"])
    # No A/B arm, no listing; an unreadable /tmp is recorded, not raised.
    run, calls = sequenced_run(json.dumps(GOOD) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "t",
                                mode="rehearsal")
    assert value["slash_tmp_entries"] == "not_run" and len(calls) == 1
    monkeypatch.setattr(toolchain, "SLASH_TMP", str(tmp_path / "missing"))
    run, calls = sequenced_run(json.dumps(BLOCKED) + "\n", json.dumps(GOOD) + "\n")
    value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "u",
                                mode="rehearsal")
    entries = value["slash_tmp_entries"]
    assert entries["before"] == entries["after"] == "error:FileNotFoundError"
    assert entries["added"] == entries["removed"] == "not_reported" and value["passed"] is True


def test_run_probe_records_the_profile_and_its_overrides(tmp_path):
    for profile in toolchain.PROFILE_NAMES:
        run, calls = sequenced_run(json.dumps(BLOCKED) + "\n", json.dumps(GOOD) + "\n")
        value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run,
                                    scratch=tmp_path / profile, profile=profile, mode="rehearsal")
        assert value["profile"] == profile
        assert value["permission_overrides"] == toolchain.host_permission_overrides(Path(BINARY), profile=profile)
        assert value["permission_overrides"][0] == f'default_permissions="{profile}"'
        assert len(calls) == 2 and all(call["command"][3] == f'default_permissions="{profile}"' for call in calls)
    with pytest.raises(Refused, match="^live_toolchain_profile_refused$"):
        toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run, scratch=tmp_path / "x",
                            profile="vscode-workspace-read-only", mode="rehearsal")


def test_verify_probe_refuses_a_profile_mismatch(tmp_path):
    receipts = {}
    for profile in toolchain.PROFILE_NAMES:
        run, _ = fake_run(json.dumps(GOOD) + "\n")
        value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run,
                                    scratch=tmp_path / profile, profile=profile, mode="paid")
        receipts[profile] = path = tmp_path / f"{profile}.json"
        path.write_text(json.dumps(value))
        assert toolchain.verify_probe(path, profile=profile, mode="paid")["profile"] == profile
    with pytest.raises(Refused, match="^live_toolchain_probe_profile_mismatch$"):
        toolchain.verify_probe(receipts["vscode-workspace-network"], mode="paid")
    with pytest.raises(Refused, match="^live_toolchain_probe_profile_mismatch$"):
        toolchain.verify_probe(receipts["vscode-workspace"], profile="vscode-workspace-network", mode="paid")
    base = json.loads(receipts["vscode-workspace"].read_text())
    for change in ({"profile": None}, {"permission_overrides": None}, {"permission_overrides": []},
                   {"permission_overrides": toolchain.host_permission_overrides(BINARY, profile="vscode-workspace-network")},
                   {"permission_overrides": "default_permissions=\"vscode-workspace\""}):
        edited = {**base, **change}
        if change.get("profile", "") is None:
            del edited["profile"]
        path = tmp_path / "edited.json"
        path.write_text(json.dumps(edited))
        with pytest.raises(Refused, match="^live_toolchain_probe_profile_mismatch$"):
            toolchain.verify_probe(path, mode="paid")


def test_verify_probe_refuses_a_receipt_for_another_mode(tmp_path):
    receipts = {}
    for name, observed, mode in (("paid", BLOCKED, "paid"), ("ab", BLOCKED, "rehearsal"), ("no_ab", GOOD, "rehearsal")):
        run, _ = sequenced_run(json.dumps(observed) + "\n", json.dumps(GOOD) + "\n")
        value = toolchain.run_probe(tmp_path, discover=lambda: (Path(BINARY), "e" * 64), run=run,
                                    scratch=tmp_path / name, mode=mode)
        receipts[name] = path = tmp_path / f"{name}.json"
        path.write_text(json.dumps(value))
        assert toolchain.verify_probe(path, mode=mode)["passed"] is True
    assert type(json.loads(receipts["ab"].read_text())["ab_slash_tmp_write"]) is dict
    # A paid task never accepts a receipt whose A/B arm ran, or could have run; a rehearsal never takes a paid one.
    for name, mode in (("ab", "paid"), ("no_ab", "paid"), ("paid", "rehearsal")):
        with pytest.raises(Refused, match="^live_toolchain_probe_mode_mismatch$"):
            toolchain.verify_probe(receipts[name], mode=mode)
    paid = json.loads(receipts["paid"].read_text())
    for change in ({"ab_slash_tmp_write": "not_run"}, {"slash_tmp_entries": "not_run"},
                   {"ab_slash_tmp_write": None, "slash_tmp_entries": None}):
        edited = {**paid, **change}
        path = tmp_path / "edited.json"
        path.write_text(json.dumps(edited))
        with pytest.raises(Refused, match="^live_toolchain_probe_mode_mismatch$"):
            toolchain.verify_probe(path, mode="paid")
        if "skipped_paid" in (edited["ab_slash_tmp_write"], edited["slash_tmp_entries"]):
            # One arm still says skipped_paid: not a rehearsal receipt either.
            with pytest.raises(Refused, match="^live_toolchain_probe_mode_mismatch$"):
                toolchain.verify_probe(path, mode="rehearsal")
    for mode in ("free", None, "Paid"):
        with pytest.raises(Refused, match="^live_toolchain_mode_refused$"):
            toolchain.verify_probe(receipts["paid"], mode=mode)
    with pytest.raises(TypeError):
        toolchain.verify_probe(receipts["paid"])
