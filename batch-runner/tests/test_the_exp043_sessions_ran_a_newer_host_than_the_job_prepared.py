"""The exp043 sessions ran VS Code agent host 1.148.0, not the 1.144.0 build their jobs prepared.

ghcp-ahp-live-fixed5.yml keeps its capture artifacts for 30 days (retention-days: 30), so GitHub deletes
them on 2026-12-30. The host build that each session, the rehearsal and the paid canary reported in their
initialize response is kept in
batch-runner/docs/ghcp_live_host_build_records_20261130/host_build_records.json. Every run recorded there
also has an evidence zip in batch-runner/docs/ghcp_live_probe_records_20261130/, whose prepared.json says
what the job prepared. These tests check the records against those zips, against the update service dates
kept with them, and against the table in the records' README.
"""

from __future__ import annotations

import json
import re
import zipfile
from datetime import datetime
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs"
FOLDER = DOCS / "ghcp_live_host_build_records_20261130"
EVIDENCE = DOCS / "ghcp_live_probe_records_20261130"
REPORTED = ("1.148.0", "661626d0e72f97806550790a98fb87116c9db825")
PREPARED = ("1.144.0", "2c33b50b16c472efe58357d1d2a8a5414bc23fbf")
NEXT_STABLE = ("1.149.0", "fd90a6deb021003d28f232fd2199a70348aa3d28")
#: (run, task, mode, status, outcome) of every capture artifact that holds an initialize response.
SESSIONS = {
    ("46417124300", "3baa0009-5a60-4ae8-ae99-4955cb328ff3", "rehearsal", "rehearsed", "task_recorded"),
    ("46418344555", "3baa0009-5a60-4ae8-ae99-4955cb328ff3", "paid", "stopped", "systemic_stop"),
    ("46440087303", "3baa0009-5a60-4ae8-ae99-4955cb328ff3", "paid", "completed", "task_recorded"),
    ("46442104272", "0112fc9b-c3b2-4084-8993-5a4abb1f54f1", "paid", "completed", "task_recorded"),
    ("46442104272", "02aa1805-c658-4069-8a6a-02dec146063a", "paid", "completed", "task_recorded"),
    ("46442104272", "0818571f-5ff7-4d39-9d2c-ced5ae44299e", "paid", "completed", "task_recorded"),
    ("46442104272", "2ea2e5b5-257f-42e6-a7dc-93763f28b19d", "paid", "completed", "task_recorded"),
}
OBSERVED = {"CODEX_VERSION", "VSCODE_AGENT_HOST_CODEX_SDK_ROOT", "VSCODE_CLI_DATA_DIR", "VSCODE_NLS_CONFIG",
            "CODEX_SANDBOX_NETWORK_DISABLED", "VSCODE_AGENT_HOST_LAUNCH_KIND"}


def _records():
    return json.loads((FOLDER / "host_build_records.json").read_text(encoding="utf-8"))


def _utc(text):
    return datetime.strptime(text, "%Y-%m-%dT%H:%M:%SZ")


def test_the_folder_holds_the_records_and_their_readme_only():
    assert sorted(path.name for path in FOLDER.iterdir()) == ["README.md", "host_build_records.json"]


def test_each_capture_artifact_is_listed_once_with_a_well_formed_digest_size_and_expiry():
    doc = _records()
    assert doc["schema"] == "ghcp-live-host-build-records-v1"
    records = doc["records"]
    assert {(r["run_id"], r["task_id"], r["mode"], r["status"], r["outcome"]) for r in records} == SESSIONS
    assert len(records) == len(SESSIONS)
    assert len({r["artifact"]["id"] for r in records}) == len(SESSIONS)
    for record in records:
        artifact = record["artifact"]
        assert artifact["name"] == f"ghcp-ahp-live-capture-{record['run_id']}-{record['task_id']}"
        assert re.fullmatch(r"sha256:[0-9a-f]{64}", artifact["digest"])
        assert isinstance(artifact["size_in_bytes"], int) and artifact["size_in_bytes"] > 0
        assert re.fullmatch(r"2026-11-30T\d\d:\d\d:\d\dZ", artifact["created_at"])
        assert re.fullmatch(r"2026-12-30T\d\d:\d\d:\d\dZ", artifact["expires_at"])
        assert re.fullmatch(r"[0-9a-f]{64}", record["capture_json_sha256"])


def test_every_session_reported_host_1_148_0_at_661626d0():
    doc = _records()
    measured = doc["measured_2026_12_03"]
    product = measured["server_product_json"]
    assert (product["version"], product["commit"], product["quality"]) == (*REPORTED, "stable")
    assert product["agentSdks"]["codex"]["version"] == doc["pinned"]["codex_sdk_version"]
    assert f"/stable/{REPORTED[1]}/" in measured["server_archive_url"]
    build = {"commit": REPORTED[1], "date": product["date"], "quality": "stable"}
    for record in doc["records"]:
        assert record["server_info"] == {"name": "vscode-agent-host", "version": REPORTED[0]}
        assert record["protocol_version"] == "1.1.0"
        assert record["vscode_build"] == build
        assert record["snapshot_host_build"]
        assert all(host == {**build, "version": REPORTED[0]} for host in record["snapshot_host_build"])


def test_the_same_jobs_prepared_1_144_0_at_2c33b50b():
    doc = _records()
    pinned = doc["pinned"]
    assert (pinned["vscode_version"], pinned["vscode_commit"]) == PREPARED
    manifest = json.loads((EVIDENCE / "manifest.json").read_text(encoding="utf-8"))
    evidence = {(entry["run_id"], entry["task_id"]): entry for entry in manifest["records"]}
    assert {record["run_commit"] for record in doc["records"]} == set(pinned["manifest_commits"])
    for record in doc["records"]:
        entry = evidence[(record["run_id"], record["task_id"])]
        assert entry["run_head_sha"] == record["run_commit"]
        with zipfile.ZipFile(EVIDENCE / entry["file"]) as archive:
            prepared = json.loads(archive.read("prepared.json"))
        assert (prepared["vscode_version"], prepared["vscode_commit"]) == PREPARED
        assert prepared["codex_sdk_version"] == pinned["codex_sdk_version"]


def test_1_148_0_was_the_latest_stable_build_when_every_run_started():
    service = _records()["measured_2026_12_03"]["update_service"]
    builds = {(b["version"], b["commit"]): _utc(b["timestamp_utc"]) for b in service["stable_builds"]}
    assert set(builds) == {REPORTED, NEXT_STABLE}
    assert service["commits_list_starts_with"] == [NEXT_STABLE[1], REPORTED[1]]
    for record in _records()["records"]:
        assert builds[REPORTED] < _utc(record["controller_started_utc"]) < builds[NEXT_STABLE]


def test_the_session_that_printed_its_environment_ran_the_1_148_0_server_and_the_pinned_codex():
    doc = _records()
    printed = [record for record in doc["records"] if "observed_environment" in record]
    assert [(r["run_id"], r["task_id"][:8]) for r in printed] == [("46442104272", "0112fc9b")]
    values = printed[0]["observed_environment"]["values"]
    assert set(values) == OBSERVED
    messages = json.loads(values["VSCODE_NLS_CONFIG"])["defaultMessagesFile"]
    assert messages.startswith(values["VSCODE_CLI_DATA_DIR"] + f"/servers/Stable-{REPORTED[1]}/server/")
    assert values["VSCODE_CLI_DATA_DIR"].endswith("/prepared/cli-data")
    assert values["VSCODE_AGENT_HOST_CODEX_SDK_ROOT"].endswith("/prepared/codex-sdk")
    assert values["CODEX_VERSION"] == doc["pinned"]["codex_sdk_version"]


def test_the_readme_table_lists_the_same_records():
    readme = (FOLDER / "README.md").read_text(encoding="utf-8")
    rows = []
    for line in readme.splitlines():
        if not line.startswith("| ["):
            continue
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        run = re.fullmatch(r"\[(\d+)\]\(https://github\.com/hyeonsangjeon/gdpval-realworks/actions/runs/\1\)", cells[0])
        assert run, cells[0]
        rows.append((run.group(1), cells[1].strip("`"), cells[2], cells[3].split(" ")[0].rstrip(","), int(cells[4]),
                     cells[5], cells[6]))
    expected = []
    for record in _records()["records"]:
        mode = "rehearsal" if record["mode"] == "rehearsal" else "paid"
        expected.append((record["run_id"], record["run_commit"][:8], record["task_id"][:8], mode,
                         record["artifact"]["id"], f"{PREPARED[0]}, `{PREPARED[1][:8]}`",
                         f"{record['server_info']['version']}, `{record['vscode_build']['commit'][:8]}`"))
    assert rows == expected
