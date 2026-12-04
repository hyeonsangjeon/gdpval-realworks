"""The exp043 capture extracts keep only what may be published.

ghcp-ahp-live-fixed5.yml keeps its artifacts for 30 days, so GitHub deletes the exp043 ones on 2026-12-30.
batch-runner/docs/ghcp_live_capture_extracts_20261204/exp043/ keeps an extract of each capture that holds a
handshake, written by ghcp_capture_extracts.py, and the digests of the nine artifacts that no other record in
this repository holds. The folder does not copy the full captures or the receipts.

These tests check the committed files against the allowlist written out below, not against the module's own
copy, pin each committed extract's sha256, and check the module on made-up captures. With GHCP_CAPTURE_ZIPS set to
a folder that holds the seven capture zips, they also rebuild each extract from its zip and compare the bytes.
"""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
from typing import NamedTuple
import zipfile

import pytest

import ghcp_ahp_auth_publication as auth
import ghcp_ahp_live_publish as publish
import ghcp_capture_extracts as extracts

REPO = Path(__file__).resolve().parents[2]
DOCS = REPO / "batch-runner" / "docs"
FOLDER = DOCS / "ghcp_live_capture_extracts_20261204" / "exp043"
PROBE_RECORDS = DOCS / "ghcp_live_probe_records_20261130" / "manifest.json"
UUID = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
SECRET_SHAPES = ("gh[opsu]_", "github_pat_", "Bearer ", "-----BEGIN", "/subscriptions/", "tenant")
LEDGER_WORDS = ("usage", "credit", "cost", "ledger", "token", "price", "pricing", "budget", "tariff", "estimat",
                "premium", "quota", "billing", "tenant", "subscription")
DROPPED_KEYS = re.compile(r"client_?id|instance_?id|ur[il]s?$|^frames$|^channels?$", re.IGNORECASE)
URI = re.compile(r"\b[A-Za-z][A-Za-z0-9+.-]*:/")
ALIAS = re.compile(r"\b(thread|turn|call|request|session|id)-([1-9][0-9]*)\b")
ALIAS_KEYS = {"thread_id": "thread", "turn_id": "turn", "tool_call_id": "call", "request_id": "request",
              "session_id": "session"}
MAX_EXTRACT_BYTES = 32 * 1024


class Extract(NamedTuple):
    artifact_id: int
    artifact_digest: str
    capture_json_sha256: str
    sha256: str
    size: int
    mode: str
    status: str
    outcome: str


#: (run, task) -> the capture artifact's id and GitHub digest and the sha256 of its capture.json, as listed on
#: 2026-12-03; then the sha256 and size of the committed extract; then the capture's mode, status and outcome.
EXTRACTS = {
    ("46417124300", "3baa0009-5a60-4ae8-ae99-4955cb328ff3"): Extract(
        15377248105, "422b3352e659197c1dd692934477c600b46515f8c0a9988eb6d280a7d37023f8",
        "7d3920e9dc46939e43293075271ac736b771af75bb33d33a8f0c3bc58a7dc1d3",
        "3a68342eead8dc3705906cb6cb20d8c01c6979bc56d1f32e2b8eb78d9953d267", 7138,
        "rehearsal", "rehearsed", "task_recorded"),
    ("46418344555", "3baa0009-5a60-4ae8-ae99-4955cb328ff3"): Extract(
        15379015251, "41e2e449ea1c3ead80867d74dff8d52958f735944902b524318b899e8abd0e73",
        "cb5f12bc53577f95beb358243946aa8fa7a0ad2919923c6d378c136da35b91ea",
        "9f1498c033b704bd2c16dc4bf2521c03ee4166f892a59dfe4a1998844634a11e", 8298,
        "paid", "stopped", "systemic_stop"),
    ("46440087303", "3baa0009-5a60-4ae8-ae99-4955cb328ff3"): Extract(
        15388804506, "d4cd72fd7257926a1efc9629aedd6d0949f695e711d31b30d179849b3f9f2cac",
        "79c82edf983795aadcc7c6c699b91011ae566a64f154bd3d545c254956a07503",
        "775af5ada1e10db6164308005847154b81a477ce5cb491dfa1e33b71c52ff37f", 8129,
        "paid", "completed", "task_recorded"),
    ("46442104272", "0112fc9b-c3b2-4084-8993-5a4abb1f54f1"): Extract(
        15391377634, "7aae489023f6b4f8069b4f43e073f70581aca7b67c2137196dfbea8d0f82794a",
        "9d98b875806e6249f08a4a74458ca6f8c3d76bfc532e65533c02434906fd584d",
        "d114d1fb1f5945688dfca2f967113d889dbe5c4f228e097433ad519727fc1f39", 8136,
        "paid", "completed", "task_recorded"),
    ("46442104272", "02aa1805-c658-4069-8a6a-02dec146063a"): Extract(
        15395675213, "04e709571b91148281c6d985621fdbd6748f03cef25c5487e171e58580bd431f",
        "e49713f5443ab474fb30913cbdc7164e2bf3233b92ce8ea13177c43e958f1ff7",
        "4ffbe812912e72186b42487dad364ec6c6c9524f19e2ae8afe1bf5fbebb4a512", 8127,
        "paid", "completed", "task_recorded"),
    ("46442104272", "0818571f-5ff7-4d39-9d2c-ced5ae44299e"): Extract(
        15392128895, "82d58fcc36b9f2fdf12cfe8b5e6b78521d54d36fcbbe3b35d90f64f4f5a9327d",
        "4d3494e93e47459ae7fb8309f33f0b1936fafb52ba506b01b9eb96b5fad3a64d",
        "d5ff1f67159874c2b16e0d096b6b6861282d4fc04f36a7f759ef1b4d542df52b", 8299,
        "paid", "completed", "task_recorded"),
    ("46442104272", "2ea2e5b5-257f-42e6-a7dc-93763f28b19d"): Extract(
        15392717727, "44986dadb12111a26a7afb0acde3f7715bf99d63e11d89720e594591cd38febc",
        "39eff54bcd73d9bffbf138b0fc0747831b17b242274bfd660855b902c462372c",
        "8670cd2cf4d48b454a4c8c11e82b30ae125d72340391dc2a1773e60d770b29c1", 8299,
        "paid", "completed", "task_recorded"),
}
#: The nine artifacts no other record holds: name -> (artifact id, bytes, GitHub digest, expiry), as listed on
#: 2026-12-03.
DIGESTS = {
    "ghcp-ahp-live-capture-46398656135-3baa0009-5a60-4ae8-ae99-4955cb328ff3":
        (15369237988, 459, "8cb0bab7d2f6f0db24d83eb39f36a14797097076af66707d326716d3b3bfb97b",
         "2026-12-30T10:24:36Z"),
    "ghcp-ahp-live-receipt-46398656135-3baa0009-5a60-4ae8-ae99-4955cb328ff3":
        (15369272865, 463, "ff8dae6d7d0b8668225103fce427622ab191f35d79b2187c03639fceb8a590bf",
         "2026-12-30T10:24:38Z"),
    "ghcp-ahp-live-receipt-46417124300-3baa0009-5a60-4ae8-ae99-4955cb328ff3":
        (15376933358, 886, "538a39f7ca8dd5aa71e8468857489fe19827498912a9b3f5fd5fc92511570a28",
         "2026-12-30T12:23:14Z"),
    "ghcp-ahp-live-receipt-46418344555-3baa0009-5a60-4ae8-ae99-4955cb328ff3":
        (15377854271, 921, "39f39a818e2e0bb7c5e6fe01f063074768d20c100587577ed76689a49ecc8503",
         "2026-12-30T12:34:25Z"),
    "ghcp-ahp-live-receipt-46440087303-3baa0009-5a60-4ae8-ae99-4955cb328ff3":
        (15388009899, 2205, "ffa24705e427a699d1b5526491d25cccfdce99e2e89e4f153d1f651acb9eb096",
         "2026-12-30T14:42:16Z"),
    "ghcp-ahp-live-receipt-46442104272-0112fc9b-c3b2-4084-8993-5a4abb1f54f1":
        (15391257866, 2647, "65d0056af406243c243ff4593e202ba74778245a5ca0e0f31927ecbd385317e9",
         "2026-12-30T15:00:58Z"),
    "ghcp-ahp-live-receipt-46442104272-02aa1805-c658-4069-8a6a-02dec146063a":
        (15394373630, 2203, "76b368884a378c7e02a00e1ce1b1b1c11922c8ff932fff91f4db14da4ec1e973",
         "2026-12-30T15:39:49Z"),
    "ghcp-ahp-live-receipt-46442104272-0818571f-5ff7-4d39-9d2c-ced5ae44299e":
        (15392318749, 3761, "86fc0eba5ab5b6f3acb56ae1701d73104438c684c096faf6fe35de31c25f13fe",
         "2026-12-30T15:31:12Z"),
    "ghcp-ahp-live-receipt-46442104272-2ea2e5b5-257f-42e6-a7dc-93763f28b19d":
        (15392242059, 3135, "333f196cc682aedee4bc2252ac089ce975e6473ef7b1502fad459bfd004301f4",
         "2026-12-30T15:18:45Z"),
}
DIGEST_KEYS = {"artifact_id", "artifact_name", "size_in_bytes", "digest", "expires_at"}
#: The named counters and limits an extract may hold: the ones the exp043 captures hold.
HANDSHAKE_COUNTS = ("denials_sent", "events", "host_notifications", "input_answers_sent", "max_queue_depth",
                    "ping_errors", "ping_replies", "pings_sent", "reverse_request_errors", "reverse_requests",
                    "root_frames")
HANDSHAKE_LIMITS = ("event_queue", "host_log_tail_bytes", "message_bytes", "ping_seconds", "port_seconds",
                    "startup_seconds", "task_seconds")
CLIENT_COUNTS = ("admitted_or_observed_turns", "answered_inputs", "denied_approvals", "frames_with_lone_surrogates",
                 "model_requests", "observed_tool_calls", "observed_turns", "wire_bytes_unredacted", "wire_frames")
#: The key paths an extract may hold, under "capture". "[]" is any list item, "*" any key.
ALLOWED = (
    "schema", "task_id", "mode", "status", "outcome", "reason_codes[]", "catalog",
    "run.run_id", "run.run_attempt", "run.github_sha",
    "input_identity.task_id", "input_identity.bundle_sha256", "input_identity.developer_instructions_sha256",
    "input_identity.plan_sha256", "input_identity.prompt_sha256", "input_identity.prompt_delivery",
    "input_identity.reference_sha256.*",
    "timing.controller_started_epoch", "timing.host_ready_monotonic", "timing.host_stopped_monotonic",
    "timing.job_seconds_left_at_start", "timing.job_seconds_left_at_turn",
    "toolchain.native_binary_sha256", "toolchain.probe_passed",
    "toolchain.observed.home_writable", "toolchain.observed.python",
    "toolchain.observed.imports.*", "toolchain.observed.optional_imports.*",
    "toolchain.observed.soffice.pdf", "toolchain.observed.soffice.returncode",
    "toolchain.observed.soffice.stderr_tail",
    "toolchain.observed.soffice_bare.pdf", "toolchain.observed.soffice_bare.returncode",
    "toolchain.observed.soffice_bare.stderr_tail",
    "thread_policy.fields[]", "thread_policy.reasons[]", "thread_policy.results_observed",
    "thread_policy.turn_starts_observed",
    "served_settings.verified", "served_settings.reason_codes[]", "served_settings.mismatches[].reason",
    "served_settings.request_count",
    "served_settings.thread_starts[].approval", "served_settings.thread_starts[].approvals_reviewer",
    "served_settings.thread_starts[].permissions", "served_settings.thread_starts[].sandbox",
    "served_settings.thread_starts[].sequence",
    "served_settings.thread_start_results[].method", "served_settings.thread_start_results[].approval",
    "served_settings.thread_start_results[].permission_profile",
    "served_settings.thread_start_results[].sandbox.type", "served_settings.thread_start_results[].sandbox.network",
    "served_settings.thread_start_results[].sandbox.exclude_slash_tmp",
    "served_settings.thread_start_results[].sandbox.exclude_tmpdir_env_var",
    "served_settings.thread_start_results[].sandbox.writable_roots",
    "served_settings.thread_start_results[].sequence", "served_settings.thread_start_results[].error",
    "served_settings.thread_start_results[].thread_id",
    "served_settings.thread_resumes[].approval", "served_settings.thread_resumes[].approvals_reviewer",
    "served_settings.thread_resumes[].permissions", "served_settings.thread_resumes[].sandbox",
    "served_settings.thread_resumes[].sequence", "served_settings.thread_resumes[].thread_id",
    "served_settings.turn_starts[].approval", "served_settings.turn_starts[].approvals_reviewer",
    "served_settings.turn_starts[].permissions", "served_settings.turn_starts[].sandbox_policy",
    "served_settings.turn_starts[].sequence", "served_settings.turn_starts[].thread_id",
    "served_settings.native_launches[].kind", "served_settings.native_launches[].sequence",
    "served_settings.native_launches[].override_keys[]",
    *("handshake.counts." + key for key in HANDSHAKE_COUNTS), "handshake.host_notification_methods.*",
    *("handshake.limits." + key for key in HANDSHAKE_LIMITS),
    "handshake.requested_session_policy.*", "handshake.resolved_session_config.values.*",
    "handshake.client_turns_sent", "handshake.idle_read_timeouts",
    *("client.counts." + key for key in CLIENT_COUNTS),
    "client.approvals_denied.count", "client.inputs_answered.count",
    "client.inputs_answered.questions", "client.reason_codes[]", "client.status", "client.elapsed_seconds",
    "final_answer.bytes", "final_answer.sha256", "transcript.bytes", "transcript.sha256",
    "outputs.bytes", "outputs.files", "outputs.phase",
)
TASK = "0818571f-5ff7-4d39-9d2c-ced5ae44299e"
THREADS = ("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", "fafafafa-bcbc-4dad-9ece-fbfbfbfbfbfb")
TURN = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff"
CALL = "cafecafe-cafe-4afe-8afe-cafecafecafe"
OTHER_TASK = "3baa0009-5a60-4ae8-ae99-4955cb328ff3"
#: Made-up values in the shapes the dataset publisher refuses (publish.SECRET, auth.ASSIGNMENT, auth.BEARER).
PUBLISHER_SHAPED = ("ghp_" + "a" * 36, "ghr_" + "a" * 36, "github_pat_" + "a" * 30, "sk-" + "abcdefghijklmnop",
                    "hf_" + "a" * 34, "eyJhbGciOiJub25lIn0" + ".eyJzdWIiOiJ4In0" + ".c2lnbmF0dXJl",
                    "OPENAI_API_KEY=" + "abc123def456", "X_API_KEY=" + "abc123", "authorization: x", "Bearer abc")


def _name(run, task):
    return f"ghcp-ahp-live-capture-{run}-{task}"


def _patterns():
    return [tuple(part for part in re.split(r"\.|(?=\[\])|(?<=\[\])", pattern) if part) for pattern in ALLOWED]


PATTERNS = _patterns()


def _fits(path, pattern):
    return len(path) == len(pattern) and all(p in ("*", s) for s, p in zip(path, pattern))


def _leaves(value, path=()):
    if isinstance(value, dict) and value:
        for key, item in value.items():
            yield from _leaves(item, (*path, key))
    elif isinstance(value, list) and value:
        for item in value:
            yield from _leaves(item, (*path, "[]"))
    else:
        yield path, value


def _on_allowlist(path, value):
    if isinstance(value, (dict, list)):
        # An empty object or list is allowed only on the way to an allowlisted leaf.
        return any(len(path) < len(p) and _fits(path, p[:len(path)]) for p in PATTERNS)
    return any(_fits(path, p) for p in PATTERNS)


def _keys(value):
    if isinstance(value, dict):
        for key, item in value.items():
            yield key
            yield from _keys(item)
    elif isinstance(value, list):
        for item in value:
            yield from _keys(item)


def _strings(value):
    if isinstance(value, dict):
        for key, item in value.items():
            yield key
            yield from _strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _strings(item)
    elif isinstance(value, str):
        yield value


def _committed():
    for (run, task), expected in sorted(EXTRACTS.items()):
        path = FOLDER / (_name(run, task) + ".extract.json")
        raw = path.read_bytes()
        yield (run, task), expected, raw, json.loads(raw)


def _problems(extract, raw):
    """What would make an extract unfit to publish; an empty list when it is fit."""
    problems = []
    capture = extract.get("capture")
    if not isinstance(capture, dict):
        return ["no capture"]
    if sorted(extract) != ["capture", "schema", "source_artifact_digest", "source_artifact_id",
                           "source_capture_json_sha256"]:
        problems.append("top-level keys")
    for path, value in _leaves(capture):
        if not _on_allowlist(path, value):
            problems.append("path " + ".".join(path))
    for key in _keys(capture):
        if publish.INTERNAL_KEY.search(key) or any(word in key.lower() for word in LEDGER_WORDS):
            problems.append("ledger key " + key)
        if DROPPED_KEYS.search(key):
            problems.append("dropped key " + key)
    for text in _strings(capture):
        if URI.search(text):
            problems.append("uri")
        if "REDACTED" in text and not re.fullmatch(r"\[REDACTED(?:_[A-Z]+)?\]", text):
            problems.append("altered redaction")
    task = capture.get("task_id", "")
    found = {value.lower() for value in UUID.findall(raw.decode("ascii"))}
    if not found <= {task.lower()}:
        problems.append("uuid not aliased")
    for shape in SECRET_SHAPES:
        if re.search(shape, raw.decode("ascii"), re.IGNORECASE):
            problems.append("secret shape " + shape)
    if len(raw) > MAX_EXTRACT_BYTES:
        problems.append("size")
    return problems


# --- the committed files ----------------------------------------------------
def test_the_folder_holds_the_seven_extracts_the_digest_list_and_a_readme():
    names = sorted(path.name for path in FOLDER.iterdir())
    expected = sorted([*(_name(run, task) + ".extract.json" for run, task in EXTRACTS), "artifact_digests.json",
                       "README.md"])
    assert names == expected


def test_each_extract_names_its_artifact_and_its_capture_json():
    for (run, task), pinned, raw, extract in _committed():
        # The committed bytes are the ones rebuilt from the artifact on 2026-12-04.
        assert (hashlib.sha256(raw).hexdigest(), len(raw)) == (pinned.sha256, pinned.size)
        assert extract["schema"] == extracts.SCHEMA
        assert extract["source_artifact_id"] == pinned.artifact_id
        assert extract["source_artifact_digest"] == "sha256:" + pinned.artifact_digest
        assert extract["source_capture_json_sha256"] == pinned.capture_json_sha256
        capture = extract["capture"]
        assert (capture["run"]["run_id"], capture["task_id"], capture["input_identity"]["task_id"]) == (run, task, task)
        assert (capture["mode"], capture["status"], capture["outcome"]) == (pinned.mode, pinned.status, pinned.outcome)
        assert capture["schema"] == extracts.CAPTURE_SCHEMA
        # Written by the module: sorted keys, two-space indent, ASCII, one trailing newline.
        assert extracts.encode(extract) == raw


def test_every_key_path_is_on_the_allowlist():
    assert extracts.ALLOWLIST == ALLOWED
    for _, _, _, extract in _committed():
        off = [".".join(path) for path, value in _leaves(extract["capture"]) if not _on_allowlist(path, value)]
        assert off == []


def test_every_uuid_is_aliased_except_the_task_id():
    for (_, task), _, raw, extract in _committed():
        assert {value.lower() for value in UUID.findall(raw.decode("ascii"))} == {task}
        numbers = {}
        for text in _strings(extract["capture"]):
            for kind, number in ALIAS.findall(text):
                numbers.setdefault(kind, set()).add(int(number))
        for kind, seen in numbers.items():
            assert seen == set(range(1, len(seen) + 1)), kind
        for key, kind in ALIAS_KEYS.items():
            for row in _rows_with(extract["capture"], key):
                assert re.fullmatch(kind + r"-[1-9][0-9]*", row[key])


def _rows_with(value, key):
    if isinstance(value, dict):
        if key in value:
            yield value
        for item in value.values():
            yield from _rows_with(item, key)
    elif isinstance(value, list):
        for item in value:
            yield from _rows_with(item, key)


def test_no_file_in_the_folder_holds_a_token_key_or_cloud_account_shape():
    for path in sorted(FOLDER.iterdir()):
        raw = path.read_bytes()
        text = raw.decode("utf-8")
        for shape in SECRET_SHAPES:
            assert re.search(shape, text, re.IGNORECASE) is None, (path.name, shape)
        for pattern in (auth.TOKEN, auth.ASSIGNMENT, auth.BEARER, extracts.SECRET):
            assert pattern.search(text) is None, (path.name, pattern.pattern[:24])
        assert publish.SECRET.search(raw) is None, path.name


def test_no_extract_holds_an_internal_key_a_dropped_key_or_a_uri():
    for _, _, raw, extract in _committed():
        capture = extract["capture"]
        for key in ("budget", "receipt", "ledger_reasons", "usage_rows", "deliverable_files", "inputs",
                    "skipped_files", "run_order"):
            assert key not in capture
        for key in ("frames", "initialize_response", "advertised", "sol_catalog_entry", "host_notification_samples",
                    "session_create_requests"):
            assert key not in capture["handshake"]
        assert _problems(extract, raw) == []


def test_redacted_values_are_kept_unchanged():
    for _, _, _, extract in _committed():
        for text in _strings(extract["capture"]):
            assert "REDACTED" not in text or re.fullmatch(r"\[REDACTED(?:_[A-Z]+)?\]", text)


def test_each_extract_is_under_the_size_cap():
    assert extracts.MAX_EXTRACT_BYTES == MAX_EXTRACT_BYTES
    for _, _, raw, _ in _committed():
        assert len(raw) <= MAX_EXTRACT_BYTES


def test_the_digest_list_names_exactly_the_nine_artifacts_no_other_record_holds():
    doc = json.loads((FOLDER / "artifact_digests.json").read_text(encoding="utf-8"))
    assert sorted(doc) == ["artifacts", "repository", "schema"]
    assert doc["schema"] == "ghcp-live-artifact-digests-v1"
    assert doc["repository"] == "hyeonsangjeon/gdpval-realworks"
    rows = doc["artifacts"]
    assert len(rows) == 9 and [row["artifact_name"] for row in rows] == sorted(DIGESTS)
    for row in rows:
        assert set(row) == DIGEST_KEYS
        artifact_id, size, digest, expires_at = DIGESTS[row["artifact_name"]]
        assert (row["artifact_id"], row["size_in_bytes"], row["digest"], row["expires_at"]) == (
            artifact_id, size, "sha256:" + digest, expires_at)
    # The eight receipts are those of the eight jobs whose evidence zips main keeps.
    jobs = {(record["run_id"], record["task_id"])
            for record in json.loads(PROBE_RECORDS.read_text(encoding="utf-8"))["records"]}
    named = re.compile(r"ghcp-ahp-live-(capture|receipt)-([0-9]+)-(" + UUID.pattern + ")")
    kinds = [named.fullmatch(row["artifact_name"]).groups() for row in rows]
    assert {(run, task) for kind, run, task in kinds if kind == "receipt"} == jobs
    # The one capture listed is the job with no extract; the other seven captures have one.
    captures = {(run, task) for kind, run, task in kinds if kind == "capture"}
    assert captures == {("46398656135", OTHER_TASK)} and captures | set(EXTRACTS) == jobs
    listed = {row["artifact_id"] for row in rows}
    assert not listed & {pinned.artifact_id for pinned in EXTRACTS.values()}


README_ROW = re.compile(r"^\| \[([0-9]+)\]\(https://github\.com/hyeonsangjeon/gdpval-realworks/actions/runs/\1\) "
                        r"\| ([0-9a-f]{8}) \| ([a-z]+) \| ([^|]+?) \| ([0-9]+) \|$", re.MULTILINE)


def test_the_readme_table_matches_the_extracts():
    text = (FOLDER / "README.md").read_text(encoding="utf-8")
    assert "2026-12-30" in text
    rows = README_ROW.findall(text)
    expected = set()
    for (run, task), pinned in EXTRACTS.items():
        # A run that did not record its task names its outcome, such as "stopped (`systemic_stop`)".
        status = pinned.status if pinned.outcome == "task_recorded" else f"{pinned.status} (`{pinned.outcome}`)"
        expected.add((run, task[:8], pinned.mode, status, str(pinned.artifact_id)))
    assert len(rows) == len(EXTRACTS) and set(rows) == expected


def test_the_rebuild_steps_keep_the_zips_outside_the_repository():
    text = (FOLDER / "README.md").read_text(encoding="utf-8")
    assert "zips=$(mktemp -d)" in text
    downloads = [line for line in text.splitlines() if line.startswith("gh api ") and "/zip" in line]
    assert downloads and all(line.endswith('> "$zips/$name.zip"') for line in downloads)
    assert '--output "$zips/rebuilt.json"' in text
    ignored = (REPO / ".gitignore").read_text(encoding="utf-8").splitlines()
    assert "ghcp-ahp-live-capture-*.zip" in ignored and "ghcp-ahp-live-receipt-*.zip" in ignored


@pytest.mark.skipif(not os.environ.get("GHCP_CAPTURE_ZIPS"), reason="GHCP_CAPTURE_ZIPS names no folder of capture zips")
def test_each_extract_rebuilds_from_its_artifact_byte_for_byte():
    folder = Path(os.environ["GHCP_CAPTURE_ZIPS"])
    for (run, task), pinned, raw, _ in _committed():
        found = sorted(folder.rglob(_name(run, task) + ".zip"))
        assert len(found) == 1, _name(run, task)
        assert hashlib.sha256(found[0].read_bytes()).hexdigest() == pinned.artifact_digest
        rebuilt = extracts.extract_source(found[0], artifact_id=pinned.artifact_id)
        assert rebuilt["source_capture_json_sha256"] == pinned.capture_json_sha256
        assert extracts.encode(rebuilt) == raw


# --- the module, on made-up captures ----------------------------------------
def _capture():
    sandbox = {"type": "workspaceWrite", "network": False, "exclude_slash_tmp": True, "exclude_tmpdir_env_var": False,
               "writable_roots": 0}
    usage = {"inputTokens": 9191919, "outputTokens": 8282828, "cacheReadTokens": 7373737}
    return {
        "schema": "ghcp-ahp-live-task-capture-v1", "task_id": TASK, "mode": "paid", "status": "completed",
        "outcome": "task_recorded", "reason_codes": ["completed"], "catalog": "held-1m",
        "run": {"run_id": "46442104272", "run_attempt": "1", "github_sha": "c" * 40},
        "run_order": [OTHER_TASK, TASK],
        "budget": {"spent_credits": "999.999", "remaining_microcredits": 4242424242, "allowance_credits": 31337},
        "receipt": {"known_estimated_credits": "777.777", "tariff": {"x": 161616}, "usage_events": [{"usage": usage}]},
        "ledger_reasons": ["token_ledger_task_limit"],
        "usage_rows": [{"server_seq": 4, "turn_id": "chat:" + TURN, "usage": usage,
                        "pricing": {"estimated_credits": "888.888", "tier": "made-up"}}],
        "input_identity": {"task_id": TASK, "bundle_sha256": "a" * 64, "prompt_sha256": "b" * 64,
                           "plan_sha256": "c" * 64, "developer_instructions_sha256": "d" * 64,
                           "prompt_delivery": "exact", "reference_sha256": {"reference_files/x/a.pdf": "e" * 64}},
        "timing": {"controller_started_epoch": 1796052203.5, "host_ready_monotonic": 3.25,
                   "host_stopped_monotonic": 9.5, "job_seconds_left_at_start": 2950.5,
                   "job_seconds_left_at_turn": 2940.5},
        "toolchain": {"native_binary_sha256": "f" * 64, "probe_passed": True,
                      "observed": {"home_writable": True, "python": "3.12.3", "imports": {"docx": "1.2.0"},
                                   "optional_imports": {"pptx": "1.0.2"},
                                   "soffice": {"pdf": False, "returncode": 1, "stderr_tail": "[REDACTED]"},
                                   "soffice_bare": {"pdf": False, "returncode": 1, "stderr_tail": "pipe\n"}}},
        "thread_policy": {"fields": ["approval"], "reasons": [], "results_observed": 2, "turn_starts_observed": 1},
        "served_settings": {
            "schema": "ghcp-ahp-live-served-v1", "verified": True, "reason_codes": [], "request_count": 3,
            "mismatches": [{"reason": "served_context_window_invalid",
                            "evidence": {"request": {"usage": usage, "body_sha256": "0" * 64}}}],
            "thread_starts": [{"kind": "ipc_thread_start", "approval": "on-request", "approvals_reviewer": "user",
                               "permissions": "vscode-workspace", "sandbox": "not_reported", "sequence": 3,
                               "pid": 51, "process": "live-51.jsonl", "model": "gpt-5.6-sol"}],
            "thread_start_results": [
                {"method": "thread/start", "approval": "on-request", "permission_profile": "vscode-workspace",
                 "sandbox": dict(sandbox), "sequence": 4, "error": False, "thread_id": THREADS[0], "pid": 51},
                {"method": "thread/start", "approval": "on-request", "permission_profile": "[REDACTED]",
                 "sandbox": dict(sandbox), "sequence": 7, "error": False, "thread_id": THREADS[1]}],
            "thread_resumes": [{"kind": "ipc_thread_resume", "stream": "s", "id": 5, "thread_id": THREADS[0],
                                "model": "gpt-5.6-sol", "model_provider": "p", "approval": "on-request",
                                "approvals_reviewer": "user", "sandbox": "workspace-write",
                                "permissions": "not_reported", "context_window": 1, "sequence": 5, "pid": 51}],
            "turn_starts": [{"approval": "on-request", "approvals_reviewer": "user", "permissions": "not_reported",
                             "sandbox_policy": "not_reported", "sequence": 8, "thread_id": THREADS[1]}],
            "native_launches": [{"kind": "native_started", "sequence": 2, "pid": 51, "command": "codex",
                                 "process": "live-51.jsonl", "override_keys": ["model", "otel.exporter"],
                                 "config_overrides": ['model_providers.p.base_url="https://example.test/v1"']}],
            "native_usage": [{"thread_id": THREADS[1], "turn_id": TURN, "last": usage, "total": usage}],
            "sol_responses": [{"response": {"usage": usage}}],
        },
        "handshake": {
            "schema_version": "ghcp-ahp-live-handshake-v1",
            "frames": [{"message": {"params": {"clientId": "client-" + THREADS[0], "channel": "ahp-chat:/" + TURN,
                                               "token": "gho_" + "x" * 36}}}],
            "initialize_response": {"_meta": {"vscode": {"githubEnvironment": {"instanceId": CALL}}}},
            "advertised": {"models": ["gpt-5.6-sol"]}, "sol_catalog_entry": {"id": "gpt-5.6-sol"},
            "host_notification_samples": [{"method": "root/sessionAdded", "params": {"uri": "ahp-session:/x"}}],
            "session_create_requests": 1,
            "counts": {"events": 10, "pings_sent": 2}, "host_notification_methods": {"ping": 2},
            "limits": {"task_seconds": 1800}, "requested_session_policy": {},
            "resolved_session_config": {"schema": {"properties": {"pullRequestUrl": {"type": "string"}}},
                                        "values": {"mode": "interactive", "isolation": "folder"}},
            "client_turns_sent": 1, "idle_read_timeouts": 4,
        },
        "client": {
            "status": "completed", "reason_codes": ["completed"], "elapsed_seconds": 12.5,
            "counts": {"denied_approvals": 2, "answered_inputs": 1, "model_requests": "not_reported"},
            "approvals_denied": [{"turn_id": "chat:" + TURN, "tool_call_id": "call:" + CALL,
                                  "confirmation_title": "May I fetch https://example.test with Bearer abcdef?"},
                                 {"turn_id": "chat:" + TURN, "tool_call_id": "call:" + THREADS[0],
                                  "confirmation_title": "Run shell command"}],
            "inputs_answered": [{"request_id": CALL, "questions": 2}],
            "reported": {"model_id": "not_reported"}, "first_turn_attestation": "x", "limits": {"turns": 1},
        },
        "final_answer": {"file": "final.md", "bytes": 10, "sha256": "1" * 64},
        "transcript": {"file": "transcript.json", "bytes": 20, "sha256": "2" * 64},
        "outputs": {"bytes": 30, "files": 2, "phase": "complete", "tmpdir": {"bytes": 1}, "profile": "p",
                    "inputs": {"unchanged": ["reference_files/x/a.pdf"]}},
        "deliverable_files": [{"path": "out.docx", "sha256": "3" * 64, "bytes": 30}],
        "inputs": {"unchanged": []}, "skipped_files": [],
    }


def _build(capture=None, **overrides):
    raw = json.dumps(capture or _capture()).encode()
    arguments = {"capture_json_sha256": hashlib.sha256(raw).hexdigest(), "artifact_digest": "sha256:" + "9" * 64,
                 "artifact_id": 42}
    arguments.update(overrides)
    extract = extracts.build(json.loads(raw), **arguments)
    return extract, extracts.encode(extract)


def test_a_full_capture_keeps_only_allowlisted_paths():
    extract, raw = _build()
    assert _problems(extract, raw) == []
    capture = extract["capture"]
    assert set(capture) == {"schema", "task_id", "mode", "status", "outcome", "reason_codes", "catalog", "run",
                            "input_identity", "timing", "toolchain", "thread_policy", "served_settings",
                            "handshake", "client", "final_answer", "transcript", "outputs"}
    assert capture["client"]["approvals_denied"] == {"count": 2}
    assert capture["client"]["inputs_answered"] == {"count": 1, "questions": 2}
    assert capture["served_settings"]["mismatches"] == [{"reason": "served_context_window_invalid"}]
    assert capture["served_settings"]["thread_resumes"] == [
        {"approval": "on-request", "approvals_reviewer": "user", "permissions": "not_reported",
         "sandbox": "workspace-write", "sequence": 5, "thread_id": "thread-1"}]
    assert capture["served_settings"]["native_launches"] == [
        {"kind": "native_started", "sequence": 2, "override_keys": ["model", "otel.exporter"]}]
    assert capture["handshake"]["resolved_session_config"] == {"values": {"mode": "interactive", "isolation": "folder"}}
    assert capture["outputs"] == {"bytes": 30, "files": 2, "phase": "complete"}
    text = raw.decode("ascii")
    for gone in ("credit", "Tokens", "tariff", "pricing", "gho_", "Bearer", "example.test", "ahp-chat", "clientId",
                 "instanceId", "base_url=", "confirmation_title", "May I", "live-51", "pid", "out.docx"):
        assert gone not in text, gone


def test_every_uuid_but_the_task_id_becomes_a_stable_alias():
    extract, raw = _build()
    served = extract["capture"]["served_settings"]
    assert [row["thread_id"] for row in served["thread_start_results"]] == ["thread-1", "thread-2"]
    assert served["turn_starts"][0]["thread_id"] == "thread-2"
    assert served["thread_resumes"][0]["thread_id"] == "thread-1"
    assert extract["capture"]["task_id"] == TASK
    assert {value.lower() for value in UUID.findall(raw.decode("ascii"))} == {TASK}
    # Case does not matter: the same UUID in capitals keeps its alias.
    capture = _capture()
    capture["served_settings"]["turn_starts"][0]["thread_id"] = THREADS[1].upper()
    assert _build(capture)[0]["capture"]["served_settings"]["turn_starts"][0]["thread_id"] == "thread-2"
    # A UUID inside a kept string is aliased in place. A thread id keeps its thread alias there, even where the
    # sorted extract shows it first, and each kind is numbered on its own.
    capture = _capture()
    capture["reason_codes"] = ["stopped-" + THREADS[1], "again-" + THREADS[1], "other-" + OTHER_TASK, "more-" + CALL]
    extract, _ = _build(capture)
    assert extract["capture"]["reason_codes"] == ["stopped-thread-2", "again-thread-2", "other-id-1", "more-id-2"]
    served = extract["capture"]["served_settings"]
    assert [row["thread_id"] for row in served["thread_start_results"]] == ["thread-1", "thread-2"]
    assert served["turn_starts"][0]["thread_id"] == "thread-2"


def test_ledger_keys_tokens_ids_and_uris_are_dropped_even_under_kept_paths():
    capture = _capture()
    # Under the named counters and limits, a key that is not named is dropped.
    capture["handshake"]["counts"].update({"estimated_credits": 515151, "token_count": 919191, "usage_rows": 111311,
                                        "cost": 212121, "spent_units": 987654, "channel": 3})
    capture["handshake"]["limits"].update({"budget_seconds": 616161, "cumulative_cap": 717171})
    capture["client"]["counts"].update({"pricing_rows": 313131, "premium_requests": 414141,
                                        "totalPremiumRequests": 424242})
    # Under a map of any keys, ledger, id, URI and channel keys are dropped by name.
    capture["handshake"]["requested_session_policy"] = {"clientId": "c1", "instance_id": "i1", "mode": "x",
                                                        "tenantName": "t", "subscription": "s", "quota": 141414,
                                                        "premiumRequests": 151515, "channel": "c"}
    capture["toolchain"]["observed"]["imports"]["callback_url"] = "1.0"
    capture["toolchain"]["observed"]["soffice"]["stderr_tail"] = "see https://example.test/log"
    capture["served_settings"]["native_launches"][0]["override_keys"].append("file:///home/runner/x")
    capture["input_identity"]["reference_sha256"]["https://example.test/a.pdf"] = "e" * 64
    extract, raw = _build(capture)
    assert _problems(extract, raw) == []
    handshake = extract["capture"]["handshake"]
    assert handshake["counts"] == {"events": 10, "pings_sent": 2}
    assert handshake["limits"] == {"task_seconds": 1800}
    assert handshake["requested_session_policy"] == {"mode": "x"}
    assert extract["capture"]["client"]["counts"] == {"denied_approvals": 2, "answered_inputs": 1,
                                                      "model_requests": "not_reported"}
    assert extract["capture"]["toolchain"]["observed"]["imports"] == {"docx": "1.2.0"}
    assert "stderr_tail" not in extract["capture"]["toolchain"]["observed"]["soffice"]
    assert extract["capture"]["served_settings"]["native_launches"][0]["override_keys"] == ["model", "otel.exporter"]
    assert list(extract["capture"]["input_identity"]["reference_sha256"]) == ["reference_files/x/a.pdf"]


def test_the_module_drops_every_key_the_publisher_treats_as_internal():
    for word in publish.INTERNAL_KEY.pattern.split("|"):
        assert extracts.LEDGER_KEY.search(word), word
    for word in LEDGER_WORDS:
        assert extracts.LEDGER_KEY.search(word), word


@pytest.mark.parametrize("field, value", [
    *(("status", value) for value in PUBLISHER_SHAPED),
    ("status", "-----BEGIN PRIVATE KEY-----"), ("catalog", "x/subscriptions/0000"), ("catalog", "tenant-a"),
    ("status", "bearer abc"), ("status", "GHP_" + "a" * 36), ("catalog", "Tenant-a"),
])
def test_a_secret_shaped_value_under_a_kept_path_is_refused(field, value):
    capture = _capture()
    capture[field] = value
    with pytest.raises(extracts.Refused) as caught:
        _build(capture)
    assert caught.value.code == "capture_extract_secret_shape"


def test_every_shape_the_publisher_refuses_is_refused_here():
    for value in PUBLISHER_SHAPED:
        refused = publish.SECRET.search(value.encode()) or auth.ASSIGNMENT.search(value) or auth.BEARER.search(value)
        assert refused, value
        assert extracts.SECRET.search(value), value


def test_redacted_values_pass_through_unchanged():
    extract, _ = _build()
    assert extract["capture"]["toolchain"]["observed"]["soffice"]["stderr_tail"] == "[REDACTED]"
    assert extract["capture"]["served_settings"]["thread_start_results"][1]["permission_profile"] == "[REDACTED]"
    capture = _capture()
    capture["client"]["reason_codes"] = ["[REDACTED_STREAM]", "completed"]
    extract, _ = _build(capture)
    assert extract["capture"]["client"]["reason_codes"] == ["[REDACTED_STREAM]", "completed"]


def test_the_same_capture_gives_the_same_bytes_whatever_its_key_order():
    capture = _capture()
    shuffled = json.loads(json.dumps(capture), object_pairs_hook=lambda pairs: dict(reversed(pairs)))
    # The capture.json bytes differ with the key order, so both carry the same sha256 here.
    same = "5" * 64
    assert _build(capture, capture_json_sha256=same)[1] == _build(shuffled, capture_json_sha256=same)[1]
    assert _build(capture)[1] == _build(capture)[1]


def test_the_minimal_stop_record_gives_a_minimal_extract():
    capture = {"schema": "ghcp-ahp-live-task-capture-v1", "task_id": OTHER_TASK, "mode": "rehearsal",
               "status": "refused", "outcome": "systemic_stop", "reason_codes": ["live_toolchain_probe_failed"]}
    extract, raw = _build(capture)
    assert extract["capture"] == capture
    assert _problems(extract, raw) == []


@pytest.mark.parametrize("change, code", [
    (lambda c: c.update(schema="other"), "capture_extract_schema"),
    (lambda c: c.update(task_id="not-a-uuid"), "capture_extract_task_id"),
    (lambda c: c["run"].update(run_id="12ab"), "capture_extract_run_id"),
])
def test_a_capture_it_cannot_read_is_refused(change, code):
    capture = _capture()
    change(capture)
    with pytest.raises(extracts.Refused) as caught:
        _build(capture)
    assert caught.value.code == code


@pytest.mark.parametrize("override, code", [
    ({"artifact_id": 0}, "capture_extract_artifact_id"),
    ({"artifact_digest": "sha256:xyz"}, "capture_extract_artifact_digest"),
    ({"capture_json_sha256": "0" * 63}, "capture_extract_capture_sha256"),
])
def test_the_build_refuses_a_bad_source_header(override, code):
    with pytest.raises(extracts.Refused) as caught:
        _build(**override)
    assert caught.value.code == code


def test_the_check_refuses_what_the_build_never_writes():
    extract, _ = _build()
    cases = [
        (lambda e: e["capture"].update(budget={"spent": 1}), "capture_extract_path_not_allowlisted"),
        (lambda e: e["capture"].update(handshake=7), "capture_extract_path_not_allowlisted"),
        (lambda e: e["capture"]["client"].update(status={}), "capture_extract_path_not_allowlisted"),
        (lambda e: e["capture"]["handshake"]["counts"].update(spent_units=987654),
         "capture_extract_path_not_allowlisted"),
        (lambda e: e["capture"]["handshake"]["limits"].update(cumulative_cap=1),
         "capture_extract_path_not_allowlisted"),
        (lambda e: e["capture"]["client"]["counts"].update(premium_requests=1),
         "capture_extract_path_not_allowlisted"),
        (lambda e: _policy(e).update(estimated_credits=515151), "capture_extract_ledger_key"),
        (lambda e: _policy(e).update(premium_requests=1), "capture_extract_ledger_key"),
        (lambda e: _policy(e).update(clientId=1), "capture_extract_dropped_key"),
        (lambda e: _policy(e).update(channel=1), "capture_extract_dropped_key"),
        (lambda e: e["capture"].update(catalog="ahp-chat:/x"), "capture_extract_uri"),
        (lambda e: e["capture"]["input_identity"]["reference_sha256"].update({"https://example.test/a.pdf": "e" * 64}),
         "capture_extract_uri"),
        (lambda e: _turn(e).update(thread_id=THREADS[0]), "capture_extract_id_not_aliased"),
        (lambda e: _turn(e).update(thread_id="thr_0123456789abcdef"), "capture_extract_id_not_aliased"),
        (lambda e: _turn(e).update(thread_id="turn-1"), "capture_extract_id_not_aliased"),
        (lambda e: _turn(e).update(thread_id=7), "capture_extract_id_not_aliased"),
        (lambda e: e["capture"].update(reason_codes=["stopped-" + THREADS[0]]), "capture_extract_uuid_not_aliased"),
        (lambda e: e["capture"]["toolchain"]["observed"]["imports"].update(pad="x" * MAX_EXTRACT_BYTES),
         "capture_extract_too_large"),
        (lambda e: e.update(extra=1), "capture_extract_keys"),
    ]
    for change, code in cases:
        broken = json.loads(json.dumps(extract))
        change(broken)
        with pytest.raises(extracts.Refused) as caught:
            extracts.check(broken)
        assert caught.value.code == code
    # A thread id may also be missing, or a marker the capture writes in place of a value.
    for value in (None, "not_reported", "[NON_SCALAR]"):
        fine = json.loads(json.dumps(extract))
        _turn(fine).update(thread_id=value)
        extracts.check(fine)


def _policy(extract):
    return extract["capture"]["handshake"]["requested_session_policy"]


def _turn(extract):
    return extract["capture"]["served_settings"]["turn_starts"][0]


def _zip(path, capture, members=None):
    with zipfile.ZipFile(path, "w") as archive:
        if capture is not None:
            archive.writestr("capture.json", json.dumps(capture))
        for name, data in (members or {"final.md": "answer", "transcript.json": "{}"}).items():
            archive.writestr(name, data)
    return path


def test_the_command_writes_the_same_extract_from_the_zip_and_from_capture_json(tmp_path, capsys):
    zipped = _zip(tmp_path / (_name("46442104272", TASK) + ".zip"), _capture())
    digest = "sha256:" + hashlib.sha256(zipped.read_bytes()).hexdigest()
    assert extracts.main([str(zipped), "--artifact-id", "42", "--output", str(tmp_path / "a.json")]) == 0
    with zipfile.ZipFile(zipped) as archive:
        inner = archive.read("capture.json")
    (tmp_path / "loose").mkdir()
    (tmp_path / "loose" / "capture.json").write_bytes(inner)
    assert extracts.main([str(tmp_path / "loose" / "capture.json"), "--artifact-id", "42", "--artifact-digest",
                          digest, "--output", str(tmp_path / "b.json")]) == 0
    first, second = (tmp_path / "a.json").read_bytes(), (tmp_path / "b.json").read_bytes()
    assert first == second
    extract = json.loads(first)
    assert extract["source_artifact_digest"] == digest
    assert extract["source_capture_json_sha256"] == hashlib.sha256(inner).hexdigest()
    assert extract["source_artifact_id"] == 42
    # Nothing from the zip was written to disk, and nothing from the capture was printed.
    assert sorted(path.name for path in tmp_path.iterdir()) == sorted([zipped.name, "a.json", "b.json", "loose"])
    printed = capsys.readouterr().out
    assert TASK not in printed and THREADS[0] not in printed and "credit" not in printed


@pytest.mark.parametrize("case, code", [
    ("wrong digest", "capture_extract_artifact_digest_mismatch"),
    ("loose without digest", "capture_extract_artifact_digest"),
    ("output exists", "capture_extract_output_exists"),
    ("no capture.json", "capture_extract_capture_missing"),
    ("name of another task", "capture_extract_artifact_name_mismatch"),
    ("name of another run", "capture_extract_artifact_name_mismatch"),
    ("duplicate key", "capture_extract_duplicate_key"),
    ("symlink", "capture_extract_source_missing"),
    ("two capture.json", "capture_extract_capture_missing"),
    ("zip too large", "capture_extract_source_too_large"),
    ("member too large", "capture_extract_capture_too_large"),
    ("loose capture.json too large", "capture_extract_capture_too_large"),
    ("corrupt member", "capture_extract_capture_unreadable"),
    ("lzma member", "capture_extract_capture_unreadable"),
    ("deep nesting", "capture_extract_not_json"),
])
def test_the_command_refuses_without_printing_a_value(tmp_path, capsys, monkeypatch, case, code):
    output = tmp_path / "out.json"
    zipped = _zip(tmp_path / "capture.zip", _capture())
    argv = [str(zipped), "--artifact-id", "42", "--output", str(output)]
    loose = tmp_path / "capture.json"
    if case == "wrong digest":
        argv += ["--artifact-digest", "sha256:" + "0" * 64]
    elif case == "loose without digest":
        loose.write_text(json.dumps(_capture()), encoding="utf-8")
        argv[0] = str(loose)
    elif case == "output exists":
        output.write_text("keep", encoding="utf-8")
    elif case == "no capture.json":
        argv[0] = str(_zip(tmp_path / "empty.zip", None))
    elif case == "name of another task":
        argv[0] = str(_zip(tmp_path / (_name("46442104272", OTHER_TASK) + ".zip"), _capture()))
    elif case == "name of another run":
        # The made-up capture is run 46442104272's.
        argv[0] = str(_zip(tmp_path / (_name("46440087303", TASK) + ".zip"), _capture()))
    elif case == "duplicate key":
        with zipfile.ZipFile(tmp_path / "dup.zip", "w") as archive:
            archive.writestr("capture.json", '{"schema": "a", "schema": "b"}')
        argv[0] = str(tmp_path / "dup.zip")
    elif case == "symlink":
        (tmp_path / "link.zip").symlink_to(zipped)
        argv[0] = str(tmp_path / "link.zip")
    elif case == "two capture.json":
        with zipfile.ZipFile(tmp_path / "two.zip", "w") as archive:
            archive.writestr("capture.json", json.dumps(_capture()))
            with pytest.warns(UserWarning, match="Duplicate name"):
                archive.writestr("capture.json", "{}")
        argv[0] = str(tmp_path / "two.zip")
    elif case == "zip too large":
        monkeypatch.setattr(extracts, "MAX_ZIP_BYTES", 64)
    elif case == "member too large":
        monkeypatch.setattr(extracts, "MAX_CAPTURE_BYTES", 64)
    elif case == "loose capture.json too large":
        loose.write_text(json.dumps(_capture()), encoding="utf-8")
        monkeypatch.setattr(extracts, "MAX_CAPTURE_BYTES", 64)
        argv[0] = str(loose)
        argv += ["--artifact-digest", "sha256:" + "0" * 64]
    elif case == "corrupt member":
        with zipfile.ZipFile(tmp_path / "crc.zip", "w", zipfile.ZIP_STORED) as archive:
            archive.writestr("capture.json", json.dumps(_capture()))
        data = (tmp_path / "crc.zip").read_bytes()
        at = data.index(b'{"schema"')
        (tmp_path / "crc.zip").write_bytes(data[:at] + b"[" + data[at + 1:])
        argv[0] = str(tmp_path / "crc.zip")
    elif case == "lzma member":
        with zipfile.ZipFile(tmp_path / "lzma.zip", "w", zipfile.ZIP_LZMA) as archive:
            archive.writestr("capture.json", json.dumps(_capture()))
        argv[0] = str(tmp_path / "lzma.zip")
    elif case == "deep nesting":
        loose.write_text("[" * 100000 + "]" * 100000, encoding="utf-8")
        argv[0] = str(loose)
        argv += ["--artifact-digest", "sha256:" + "0" * 64]
    assert extracts.main(argv) == 2
    assert json.loads(capsys.readouterr().out) == {"status": "refused", "reason_codes": [code]}
    if case == "output exists":
        assert output.read_text(encoding="utf-8") == "keep"
    else:
        assert not output.exists()


def test_the_command_reads_the_zip_without_writing_its_members(tmp_path, monkeypatch, capsys):
    work = tmp_path / "work"
    work.mkdir()
    with zipfile.ZipFile(work / "capture.zip", "w") as archive:
        archive.writestr("capture.json", json.dumps(_capture()))
        archive.writestr("../escape.txt", "x")
        archive.writestr("deliverable_files/out.docx", "x")
    monkeypatch.chdir(work)
    assert extracts.main(["capture.zip", "--artifact-id", "42", "--output", "out.json"]) == 0
    assert sorted(path.name for path in tmp_path.rglob("*")) == ["capture.zip", "out.json", "work"]
    assert json.loads(capsys.readouterr().out)["status"] == "written"
