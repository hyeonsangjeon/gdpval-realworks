"""The DNS check changes one thing per arm, and its README says what its 15 records say."""

from __future__ import annotations

import json
from pathlib import Path
import re
import subprocess
import sys

import pytest
import yaml

import ghcp_ahp_dns_check as check
import ghcp_ahp_live_toolchain as toolchain

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/ghcp-ahp-dns-check.yml"
FOLDER = ROOT / "batch-runner/docs/ghcp_dns_check_20261222"
BINARY = Path("/x/codex")
RECORDS = {tuple(map(int, path.stem.split("-"))): json.loads(path.read_text())
           for path in sorted((FOLDER / "records").glob("*.json"))}


def overrides(name):
    argv = check.arm_command(name, BINARY)
    return [value for flag, value in zip(argv, argv[1:argv.index("--")]) if flag == "-c"]


@pytest.mark.parametrize("name, profile", [("network_on", "vscode-workspace-network"),
                                           ("network_off", "vscode-workspace")])
def test_the_as_shipped_arms_use_the_agent_hosts_own_settings(name, profile):
    assert overrides(name) == toolchain.host_permission_overrides(BINARY, profile=profile)


@pytest.mark.parametrize("name, path", [("network_on_resolve_dir", check.RESOLVE_DIR),
                                        ("network_on_stub_file", check.STUB_FILE)])
def test_an_added_arm_differs_from_network_on_by_one_read_entry(name, path):
    changed = [(old, new) for old, new in zip(overrides("network_on"), overrides(name)) if old != new]
    assert len(changed) == 1
    old, new = changed[0]
    assert new.replace(f', "{path}" = "read"', "") == old


def test_only_the_network_on_arm_may_create_the_missing_file_and_never_the_runner():
    last = {name: check.arm_command(name, BINARY)[-1] for name in check.ARMS}
    assert last == {name: "supply" if name == "network_on" else "observe" for name in check.ARMS}
    assert "sandbox" not in check.arm_command("no_sandbox", BINARY)


def _record(**changes):
    paths = {path: {"read": "ok"} for path in (check.RESOLVE_DIR, check.STUB_FILE)}
    arms = {name: {"returncode": 0, "observed": {"paths": dict(paths)}} for name in check.ARMS}
    for name, path in (("network_on_resolve_dir", check.RESOLVE_DIR), ("network_on_stub_file", check.STUB_FILE)):
        arms[name].update(requested_read=[path], entry_visible=True)
    for name, change in changes.items():
        arms[name].update(change)
    return {"arms": arms}


def test_a_record_is_incomplete_when_an_arm_did_not_run_or_an_entry_was_not_mounted():
    assert check.complete(_record())
    assert not check.complete(_record(network_off={"returncode": 1}))
    assert not check.complete(_record(network_on={"observed": None}))
    assert not check.complete(_record(network_on_stub_file={"entry_visible": False}))
    # A runner without the file cannot have it mounted: that is a result.
    absent = {"observed": {"paths": {check.STUB_FILE: {"read": "ENOENT"}, check.RESOLVE_DIR: {"read": "ok"}}}}
    assert check.complete(_record(no_sandbox=absent, network_on_stub_file={"entry_visible": False}))


@pytest.mark.skipif(sys.platform != "linux", reason="the observer reads /proc")
def test_the_observer_prints_one_json_record_and_leaves_a_readable_resolv_conf_alone():
    done = subprocess.run([sys.executable, "-I", "-S", "-c", check.OBSERVER, "localhost", "observe"],
                          capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr
    record = json.loads(done.stdout)
    assert "supplied_file" not in record
    assert set(record["lookups"]) == {"getaddrinfo", "getent", "curl"}


def test_the_workflow_runs_by_hand_with_no_secret_and_a_read_only_token():
    text = WORKFLOW.read_text()
    workflow = yaml.safe_load(text)
    assert workflow[True] == {"workflow_dispatch": None}
    assert workflow["permissions"] == {"contents": "read"}
    assert "secrets." not in text and "id-token" not in text
    assert all("permissions" not in job for job in workflow["jobs"].values())


# --- the records of 2026-12-22 ---

def _lookups(observed):
    if "lookups" in observed:
        return observed["lookups"]
    return {"getaddrinfo": observed["getaddrinfo"], "getent": observed["commands"][2], "curl": observed["commands"][3]}


def _verdict(lookups):
    row = (lookups["getaddrinfo"]["result"], lookups["getent"]["returncode"], lookups["curl"]["returncode"])
    return {("ok", 0, 0): "works", ("EAI_AGAIN", 2, 6): "fails"}[row]


def _runner(record):
    return (record["arms"].get("no_sandbox") or record["arms"]["host"])["observed"]


def _row(run, machine, record):
    arms, runner, shipped = record["arms"], _runner(record), record["arms"]["network_on"]["observed"]
    supplied = shipped.get("supplied_file")
    return [str(run), str(machine), record["placement"]["cloud"],
            "link" if runner["paths"]["/etc/resolv.conf"]["lstat"] == "symlink" else "ordinary file",
            _verdict(_lookups(runner)), _verdict(_lookups(shipped)),
            "not run" if supplied is None else
            f"{_verdict(supplied['with_file'])}, then {_verdict(supplied['without_file'])}",
            _verdict(_lookups(arms["network_on_resolve_dir"]["observed"])),
            _verdict(_lookups(arms["network_on_stub_file"]["observed"]))]


def test_the_readme_table_is_what_the_records_say():
    text = (FOLDER / "README.md").read_text()
    table = [[cell.strip() for cell in line.strip("|").split("|")] for line in text.splitlines()
             if re.match(r"\| \d{11} \|", line)]
    assert table == [_row(run, machine, RECORDS[run, machine]) for run, machine in sorted(RECORDS)]
    assert len(table) == 15


def test_the_link_decides_whether_names_resolve_in_the_shipped_sandbox():
    linked = {key for key, record in RECORDS.items()
              if _runner(record)["paths"]["/etc/resolv.conf"]["lstat"] == "symlink"}
    assert len(linked) == 14
    for key, record in RECORDS.items():
        shipped = record["arms"]["network_on"]["observed"]
        assert _verdict(_lookups(_runner(record))) == "works"
        assert _verdict(_lookups(shipped)) == ("fails" if key in linked else "works")
        assert shipped["paths"]["/etc/resolv.conf"]["read"] == ("ENOENT" if key in linked else "ok")
        assert shipped["paths"]["/run"]["lstat"] == "ENOENT"
        for arm in ("network_on_resolve_dir", "network_on_stub_file"):
            assert _verdict(_lookups(record["arms"][arm]["observed"])) == "works"
        # The network itself works from inside the shipped sandbox, on every machine.
        assert shipped["tcp_1.1.1.1_443"] == "ok"
        assert shipped["udp_dns"]["127.0.0.53"]["result"] == "answered"
        assert shipped["udp_dns"]["127.0.0.53"]["rcode"] == 0 and shipped["udp_dns"]["127.0.0.53"]["answers"] >= 1
        assert shipped["udp_dns"]["127.0.0.1"]["result"] == "ECONNREFUSED"
        assert _verdict(_lookups(record["arms"]["network_off"]["observed"])) == "fails"
        assert record["model_calls"] == 0


def test_the_second_run_supplied_the_file_on_ten_machines_and_changed_no_rule():
    second = [record for (run, _), record in RECORDS.items() if run == 50991390100]
    assert len(second) == 10
    for record in second:
        supplied = record["arms"]["network_on"]["observed"]["supplied_file"]
        assert supplied["path"] == check.STUB_FILE
        assert (_verdict(supplied["with_file"]), _verdict(supplied["without_file"])) == ("works", "fails")
        assert check.complete(record)
        assert record["arms"]["network_on"]["permission_overrides"][0] == \
            'default_permissions="vscode-workspace-network"'
        assert not any("/run/systemd" in value for value in record["arms"]["network_on"]["permission_overrides"])


def test_the_records_name_one_image_one_codex_and_the_two_scripts():
    assert {record["run"]["imageversion"] for record in RECORDS.values()} == {"20261129.29.1"}
    assert {record["codex"]["version"] for record in RECORDS.values()} == {"0.163.0"}
    assert {(run, record["run"]["github_sha"][:8]) for (run, _), record in RECORDS.items()} == {
        (50988438810, "bc992398"), (50991390100, "3a719d96")}
