"""The preserved GHCP live probe artifacts still say what the dataset card says.

GitHub deletes Actions artifacts after 30 days. The eight evidence artifacts behind the
exp043 card's LibreOffice line are copied into batch-runner/docs/ghcp_live_probe_records_20261130/.
This file recomputes the manifest from the committed zips, so neither can drift from the other,
and checks the card's own runs against the probe arms they hold.
"""

from __future__ import annotations

import hashlib
import json
import re
import zipfile
from pathlib import Path

import pytest

import ghcp_ahp_live_publish as publish

FOLDER = Path(__file__).resolve().parents[1] / "docs" / "ghcp_live_probe_records_20261130"
NAME = re.compile(r"ghcp-ahp-live-evidence-(\d+)-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")
MEMBERS = {"prepared.json", "runner-userns-cleanup.json", "runner-userns.json", "runner.json", "source-evidence.json",
           "toolchain-probe.json", "toolchain-shadow-before.json", "toolchain-shadow-install.json",
           "toolchain-shadow.json", "toolchain.json"}
PIPE_ERROR = "ERROR: no valid pipe path found.\n"
JAVALDX = "Warning: failed to launch javaldx - java may not function correctly\n"


@pytest.fixture(scope="module")
def manifest():
    return json.loads((FOLDER / "manifest.json").read_text(encoding="utf-8"))


def _arm(value):
    return {key: value[key] for key in ("returncode", "pdf", "stderr_tail")}


def _derived(path):
    raw = path.read_bytes()
    with zipfile.ZipFile(path) as archive:
        members = {name: hashlib.sha256(archive.read(name)).hexdigest() for name in sorted(archive.namelist())}
        probe = json.loads(archive.read("toolchain-probe.json"))
        runner = json.loads(archive.read("runner.json"))
    second = probe.get("ab_slash_tmp_write")
    return raw, members, runner, {
        "passed": probe["passed"], "soffice_in_sandbox": probe.get("soffice_in_sandbox"),
        "slash_tmp_read": _arm(probe["observed"]["soffice"]),
        "slash_tmp_write": ({"soffice_in_sandbox": second["soffice_in_sandbox"], **_arm(second["soffice"])}
                            if isinstance(second, dict) else "not_run"),
    }


def test_the_folder_holds_the_zips_the_manifest_lists_and_nothing_else(manifest):
    files = sorted(path.name for path in FOLDER.iterdir())
    listed = sorted(record["file"] for record in manifest["records"])
    assert files == sorted([*listed, "README.md", "manifest.json"])
    assert len(listed) == 8 and len(set(record["artifact_id"] for record in manifest["records"])) == 8


def test_every_record_is_recomputed_from_its_zip(manifest):
    for record in manifest["records"]:
        raw, members, runner, probe = _derived(FOLDER / record["file"])
        run_id, task_id = NAME.fullmatch(record["artifact_name"]).groups()
        assert record["file"] == record["artifact_name"] + ".zip"
        assert (record["run_id"], record["task_id"]) == (run_id, task_id)
        assert record["artifact_digest"] == "sha256:" + hashlib.sha256(raw).hexdigest()
        assert record["zip_bytes"] == len(raw)
        assert record["members"] == members and set(members) == MEMBERS
        assert record["runner"] == {key: runner[key] for key in ("image_version", "runner_name")}
        assert record["probe"] == probe
        assert re.fullmatch(r"[0-9a-f]{40}", record["run_head_sha"])


def test_the_runs_the_dataset_card_cites_show_what_the_card_says(manifest):
    cited = re.search(r"\(runs (\d+) and (\d+)\)", publish.LIBREOFFICE_DEVIATION).groups()
    records = [record for record in manifest["records"] if record["run_id"] in cited]
    assert {record["run_id"] for record in records} == set(cited)
    assert sorted(record["task_id"] for record in records) == sorted(publish.TASK_IDS)
    for record in records:
        assert record["probe"]["slash_tmp_read"] == {"returncode": 1, "pdf": False, "stderr_tail": PIPE_ERROR}
        assert record["probe"]["slash_tmp_write"] == {"soffice_in_sandbox": "failed", "returncode": 1, "pdf": False,
                                                      "stderr_tail": JAVALDX}


def test_no_record_shows_a_conversion_that_worked(manifest):
    for record in manifest["records"]:
        arms = [record["probe"]["slash_tmp_read"], record["probe"]["slash_tmp_write"]]
        for arm in arms:
            assert arm == "not_run" or (arm["returncode"] != 0 and arm["pdf"] is False)
