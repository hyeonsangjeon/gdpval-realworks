"""The R1/R2 rehearsal and exp044 to exp046 GHCP records still match their artifacts.

GitHub deletes the Actions artifacts of these eight runs between 2027-01-04 and 2027-01-13.
batch-runner/docs/ghcp_live_records_20261222/ keeps every evidence zip byte for byte and an
extract of each of the 15 exp044 to exp046 task captures GitHub still held on 2026-12-22. This
file recomputes the manifest's evidence entries from the zips, pins the manifest, checks the
README's T1 and T2 rows against every lo-diag.json, runs the extractor's own check on every
extract, checks the README's run and extract tables, and checks that the folder and the digest
list together account for every artifact of the runs.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import zipfile
from pathlib import Path

import pytest

import ghcp_capture_extracts as extracts

REPO = Path(__file__).resolve().parents[2]
FOLDER = REPO / "batch-runner" / "docs" / "ghcp_live_records_20261222"
UUID = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
NAME = re.compile(rf"ghcp-ahp-live-(capture|evidence|receipt)-([1-9][0-9]*)-({UUID})")
TASKS = {"0112fc9b-c3b2-4084-8993-5a4abb1f54f1", "02aa1805-c658-4069-8a6a-02dec146063a",
         "0818571f-5ff7-4d39-9d2c-ced5ae44299e", "2ea2e5b5-257f-42e6-a7dc-93763f28b19d",
         "3baa0009-5a60-4ae8-ae99-4955cb328ff3"}
RUNS = {
    "47509619801": ("R1", "5b203d2433f7d3c2aa200c6559f09b57058f0801"),
    "47512317430": ("R2", "5b203d2433f7d3c2aa200c6559f09b57058f0801"),
    "47543077442": ("exp044", "5b203d2433f7d3c2aa200c6559f09b57058f0801"),
    "47760821176": ("exp044", "5b203d2433f7d3c2aa200c6559f09b57058f0801"),
    "47838591227": ("exp044", "5b203d2433f7d3c2aa200c6559f09b57058f0801"),
    "48868618917": ("exp045", "1201a59ee21fba727e1eabc9efeced39579f0090"),
    "49212831483": ("exp045", "1201a59ee21fba727e1eabc9efeced39579f0090"),
    "49217532539": ("exp046", "1201a59ee21fba727e1eabc9efeced39579f0090"),
}
REHEARSALS = {"47509619801", "47512317430"}
#: The tasks each run's jobs started, as the Actions API listed their artifacts on 2026-12-22.
STARTED = {
    "47509619801": TASKS, "47512317430": TASKS,
    "47543077442": {"3baa0009-5a60-4ae8-ae99-4955cb328ff3"},
    "47760821176": {"0112fc9b-c3b2-4084-8993-5a4abb1f54f1", "2ea2e5b5-257f-42e6-a7dc-93763f28b19d"},
    "47838591227": {"02aa1805-c658-4069-8a6a-02dec146063a", "0818571f-5ff7-4d39-9d2c-ced5ae44299e",
                    "2ea2e5b5-257f-42e6-a7dc-93763f28b19d"},
    "48868618917": {"0112fc9b-c3b2-4084-8993-5a4abb1f54f1", "2ea2e5b5-257f-42e6-a7dc-93763f28b19d",
                    "3baa0009-5a60-4ae8-ae99-4955cb328ff3"},
    "49212831483": {"02aa1805-c658-4069-8a6a-02dec146063a", "0818571f-5ff7-4d39-9d2c-ced5ae44299e",
                    "3baa0009-5a60-4ae8-ae99-4955cb328ff3"},
    "49217532539": TASKS,
}
#: The exp045 job that stopped in prepare: an evidence zip only, with the failure record.
STOPPED_IN_PREPARE = ("48868618917", "3baa0009-5a60-4ae8-ae99-4955cb328ff3")
DELETED = {"artifact_id": 16069719251,
           "artifact_name": "ghcp-ahp-live-capture-47838591227-0818571f-5ff7-4d39-9d2c-ced5ae44299e",
           "deleted_at": "2026-12-09T02:27:24Z"}
EVIDENCE_MEMBERS = {"host-pin.json", "prepared.json", "runner-userns-cleanup.json", "runner-userns.json",
                    "runner.json", "source-evidence.json", "toolchain-probe.json", "toolchain-shadow-before.json",
                    "toolchain-shadow-install.json", "toolchain-shadow.json", "toolchain.json"}
FAILURE_MEMBERS = {"failure-prepare.json", "runner.json", "toolchain-shadow-before.json",
                   "toolchain-shadow-install.json", "toolchain-shadow.json", "toolchain.json"}
ARTIFACT_KEYS = {"artifact_id", "artifact_name", "size_in_bytes", "digest", "expires_at"}
#: Shapes of a real token, key or cloud account path. source-evidence.json quotes VS Code and Codex source
#: lines such as "token: [REDACTED]", so the assignment form is not searched in the zips.
SECRET_SHAPES = re.compile(r"gh[opsur]_[A-Za-z0-9]{20,}|github_pat_|\bsk-[A-Za-z0-9_-]{16,}"
                           r"|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.|\bhf_[A-Za-z0-9]{30,}|\bBearer [A-Za-z0-9]"
                           r"|-----BEGIN|/subscriptions/[0-9a-f]|tenant", re.IGNORECASE)
NSCD = 'sun_path="/var/run/nscd/socket"'
#: Once GitHub has deleted the artifacts, nothing else can confirm the ids, sizes, digests and expiry dates.
MANIFEST_SHA256 = "982cba4f90e3ec093ad24687a6d30526b26f3f5ab620ecfa85b8da1e7b54a732"


@pytest.fixture(scope="module")
def manifest():
    return json.loads((FOLDER / "manifest.json").read_text(encoding="utf-8"))


def _split(name):
    kind, run_id, task_id = NAME.fullmatch(name).groups()
    return kind, run_id, task_id


def test_the_folder_holds_what_the_manifest_lists_and_nothing_else(manifest):
    files = sorted(str(path.relative_to(FOLDER)) for path in FOLDER.rglob("*") if path.is_file())
    listed = sorted(record["file"] for record in [*manifest["evidence"], *manifest["capture_extracts"]])
    assert files == sorted([*listed, "README.md", "manifest.json"])
    assert len(manifest["evidence"]) == 27 and len(manifest["capture_extracts"]) == 15
    assert len(manifest["not_held"]) == 36
    assert manifest["deleted_before_this_copy"] == [DELETED]
    assert manifest["runs"] == {run_id: {"label": label, "head_sha": sha} for run_id, (label, sha) in RUNS.items()}


def test_the_manifest_is_the_one_checked_against_github_on_2026_12_22():
    assert hashlib.sha256((FOLDER / "manifest.json").read_bytes()).hexdigest() == MANIFEST_SHA256


def test_every_evidence_entry_is_recomputed_from_its_zip(manifest):
    for record in manifest["evidence"]:
        path = FOLDER / record["file"]
        raw = path.read_bytes()
        kind, run_id, task_id = _split(record["artifact_name"])
        assert kind == "evidence" and record["file"] == "evidence/" + record["artifact_name"] + ".zip"
        assert (record["run_id"], record["task_id"]) == (run_id, task_id) and run_id in RUNS
        assert record["artifact_digest"] == "sha256:" + hashlib.sha256(raw).hexdigest()
        assert record["zip_bytes"] == len(raw)
        with zipfile.ZipFile(path) as archive:
            members = {name: hashlib.sha256(archive.read(name)).hexdigest() for name in sorted(archive.namelist())}
            texts = [archive.read(name).decode("utf-8") for name in sorted(members)]
        assert record["members"] == members
        if (run_id, task_id) == STOPPED_IN_PREPARE:
            assert set(members) == FAILURE_MEMBERS
        elif run_id in REHEARSALS:
            assert set(members) == EVIDENCE_MEMBERS | {"lo-diag.json"}
        else:
            assert set(members) == EVIDENCE_MEMBERS
        assert not any(SECRET_SHAPES.search(text) for text in texts), record["file"]


README_ARM = re.compile(r"^\| (T[0-9]) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$", re.MULTILINE)
COUNT = {1: "one", 2: "two"}


def _arm_rows(rows):
    """The README's T1 and T2 table rows, built from one lo-diag.json."""
    built = []
    for arm in ("T1", "T2"):
        processes = rows[arm]["soffice_bin"]
        denied = [process["first_denied"] for process in processes]
        if arm == "T1":
            target = re.search(r'sun_path="([^"]+)"', denied[0]["args"]).group(1)
            first = f"`{denied[0]['call']}` to `{target}`, {denied[0]['errno']}"
        else:
            assert denied[0] is None
            first = f"none in the first; an `{denied[1]['call']}` check, {denied[1]['errno']}, in the second"
        exits = " then ".join(f"exit {process['exit']}" for process in processes)
        built.append((arm, f"{COUNT[len(processes)]}, {exits}", first, ", ".join(rows[arm]["osl_pipe_binds"])))
    return built


def test_the_rehearsal_rows_match_every_lo_diag_record(manifest):
    rehearsal = [record for record in manifest["evidence"] if record["run_id"] in REHEARSALS]
    assert sorted((record["run_id"], record["task_id"]) for record in rehearsal) == sorted(
        (run_id, task) for run_id in REHEARSALS for task in TASKS)
    for record in rehearsal:
        with zipfile.ZipFile(FOLDER / record["file"]) as archive:
            data = json.loads(archive.read("lo-diag.json"))
        assert data["schema"] == "ghcp-ahp-live-lo-diag-v1"
        assert data["run"]["github_run_id"] == record["run_id"] and data["run"]["task_id"] == record["task_id"]
        rows = {arm: {"soffice_bin": data["arms"][arm]["strace"]["soffice_bin"],
                      "osl_pipe_binds": [bind["result"] for bind in data["arms"][arm]["strace"]["osl_pipe_binds"]]}
                for arm in ("T1", "T2")}
        assert record["lo_diag"] == rows
        # T1: the default profile, /tmp writable. One soffice.bin, exit 1, denied the nscd connect first.
        (t1,) = rows["T1"]["soffice_bin"]
        assert t1["exit"] == 1
        assert (t1["first_denied"]["call"], t1["first_denied"]["errno"]) == ("connect", "EPERM")
        assert NSCD in t1["first_denied"]["args"]
        assert rows["T1"]["osl_pipe_binds"] == ["EPERM"]
        # T2: the network-enabled profile, /tmp writable. Exit 81 on the fresh profile, then 0.
        first, second = rows["T2"]["soffice_bin"]
        assert (first["exit"], first["first_denied"]) == (81, None)
        assert second["exit"] == 0 and (second["first_denied"]["call"], second["first_denied"]["errno"]) == (
            "access", "EACCES")
        assert rows["T2"]["osl_pipe_binds"] == ["0", "0"]
        # The order the README states: both denied connects, then the denied bind, in the one soffice.bin.
        calls = [(call["call"], call["result"] if "result" in call else call.get("errno"))
                 for call in data["arms"]["T1"]["strace"]["pids"][t1["pid"]]["unix"] if call["call"] != "socket"]
        assert calls == [("connect", "EPERM"), ("connect", "EPERM"), ("bind", "EPERM")]
        assert [arm for arm, value in data["arms"].items() if "skipped" in value] == ["D4"] and len(data["arms"]) == 19
        assert data["arms"]["D4"] == {"skipped": "condition"}
        assert _arm_rows(rows) == README_ARM.findall((FOLDER / "README.md").read_text(encoding="utf-8"))
    assert not [record for record in manifest["evidence"] if record["run_id"] not in REHEARSALS and "lo_diag" in record]


def test_every_extract_passes_the_extractor_check_and_names_its_artifact(manifest):
    for record in manifest["capture_extracts"]:
        raw = (FOLDER / record["file"]).read_bytes()
        kind, run_id, task_id = _split(record["artifact_name"])
        assert kind == "capture" and RUNS[run_id][0].startswith("exp")
        assert record["file"] == "capture_extracts/" + record["artifact_name"] + ".extract.json"
        assert (record["run_id"], record["task_id"]) == (run_id, task_id)
        assert record["extract_sha256"] == hashlib.sha256(raw).hexdigest()
        extract = extracts.parse(raw)
        extracts.check(extract)
        assert extracts.encode(extract) == raw
        assert extract["source_artifact_id"] == record["artifact_id"]
        assert extract["source_artifact_digest"] == record["artifact_digest"]
        assert extract["capture"]["task_id"] == task_id and extract["capture"]["run"]["run_id"] == run_id
        assert extract["capture"]["run"]["github_sha"] == RUNS[run_id][1]
        text = raw.decode("ascii")
        assert {found.lower() for found in re.findall(UUID, text, re.IGNORECASE)} <= {task_id}
        assert not SECRET_SHAPES.search(text) and not re.search(r"\b[A-Za-z][A-Za-z0-9+.-]*:/", text)


def test_the_folder_and_the_digest_list_account_for_every_artifact_of_the_runs(manifest):
    held = {record["artifact_name"] for record in [*manifest["evidence"], *manifest["capture_extracts"]]}
    not_held = {entry["artifact_name"] for entry in manifest["not_held"]}
    assert not held & not_held
    for entry in manifest["not_held"]:
        assert set(entry) == ARTIFACT_KEYS and re.fullmatch(r"sha256:[0-9a-f]{64}", entry["digest"])
        kind, run_id, _ = _split(entry["artifact_name"])
        assert kind == "receipt" or (kind == "capture" and run_id in REHEARSALS)
    expected = set()
    for run_id, tasks in STARTED.items():
        for task in tasks:
            kinds = ("evidence",) if (run_id, task) == STOPPED_IN_PREPARE else ("capture", "evidence", "receipt")
            expected |= {f"ghcp-ahp-live-{kind}-{run_id}-{task}" for kind in kinds}
    assert held | not_held | {DELETED["artifact_name"]} == expected
    ids = [record["artifact_id"] for record in [*manifest["evidence"], *manifest["capture_extracts"]]]
    ids += [entry["artifact_id"] for entry in manifest["not_held"]]
    assert len(ids) == len(set(ids)) == 78


README_RUN = re.compile(r"^\| \[([0-9]+)\]\(https://github\.com/hyeonsangjeon/gdpval-realworks/actions/runs/\1\) "
                        r"\| (R1|R2|exp04[4-6]) \| `([0-9a-f]{8})` \|", re.MULTILINE)
README_EXTRACT = re.compile(r"^\| \[([0-9]+)\]\(https://github\.com/hyeonsangjeon/gdpval-realworks/actions/runs/\1\) "
                            r"\| (exp04[4-6]) \| ([0-9a-f]{8}) \| `(vscode-workspace(?:-network)?)` \| (\w+) \|$",
                            re.MULTILINE)


def test_the_readme_tables_match_the_manifest_and_the_extracts(manifest):
    text = (FOLDER / "README.md").read_text(encoding="utf-8")
    assert README_RUN.findall(text) == [(run_id, label, sha[:8]) for run_id, (label, sha) in RUNS.items()]
    rows = []
    for record in sorted(manifest["capture_extracts"], key=lambda r: (r["run_id"], r["task_id"])):
        capture = json.loads((FOLDER / record["file"]).read_bytes())["capture"]
        starts = capture["served_settings"]["thread_start_results"]
        second = starts[1]
        assert second["sandbox"]["network"] is (second["permission_profile"] == "vscode-workspace-network")
        assert all(start["sandbox"]["exclude_slash_tmp"] is True for start in starts)
        rows.append((record["run_id"], RUNS[record["run_id"]][0], record["task_id"][:8],
                     second["permission_profile"], capture["status"]))
    assert README_EXTRACT.findall(text) == rows
    # findall skips a row that does not fit its pattern, so count them too.
    assert len([line for line in text.splitlines() if line.startswith("| [")]) == len(RUNS) + len(rows)
    name = re.search(r"^name=(\S+)$", text, re.MULTILINE).group(1)
    ids = {record["artifact_name"]: str(record["artifact_id"]) for record in manifest["capture_extracts"]}
    assert set(re.findall(r"actions/artifacts/([0-9]+)/zip|--artifact-id ([0-9]+)", text)) == {
        (ids[name], ""), ("", ids[name])}
    assert "zips=$(mktemp -d)" in text
    downloads = [line for line in text.splitlines() if line.startswith("gh api ") and "/zip" in line]
    assert downloads and all(line.endswith('> "$zips/$name.zip"') for line in downloads)


@pytest.mark.skipif(not os.environ.get("GHCP_CAPTURE_ZIPS"), reason="GHCP_CAPTURE_ZIPS names no folder of capture zips")
def test_each_extract_rebuilds_from_its_artifact_byte_for_byte(manifest):
    folder = Path(os.environ["GHCP_CAPTURE_ZIPS"])
    for record in manifest["capture_extracts"]:
        found = sorted(folder.rglob(record["artifact_name"] + ".zip"))
        assert len(found) == 1, record["artifact_name"]
        assert "sha256:" + hashlib.sha256(found[0].read_bytes()).hexdigest() == record["artifact_digest"]
        rebuilt = extracts.extract_source(found[0], artifact_id=record["artifact_id"])
        assert extracts.encode(rebuilt) == (FOLDER / record["file"]).read_bytes()
