"""Write the public extract of one GHCP live task capture.

`.github/workflows/ghcp-ahp-live-fixed5.yml` uploads one capture artifact per task,
`ghcp-ahp-live-capture-<run>-<task>`, and GitHub deletes it after 30 days. Its
`capture.json` also holds what these extracts leave out: the run's budget and soft-cap
ledger fields (`budget`, `receipt`, `ledger_reasons`, `usage_rows`), the agent host's
handshake frames and initialize response, client and instance ids, and channel URIs.

The extract keeps only the key paths in ALLOWLIST: the task's status and reason codes,
the run and input identity, timing, the toolchain probe, the thread policy, the
served-settings rows that show the sandbox and approval policy, the named handshake and
client counts, and the size and sha256 of the final answer, the transcript and the
outputs. It also drops, wherever they are:

- every key that `INTERNAL_KEY` in `ghcp_ahp_live_publish.py` matches, and every key
  that names usage, tokens, cost, credits, premium requests, a ledger, a price, a
  quota, billing, a tenant or a subscription (LEDGER_KEY);
- client ids, instance ids, URI and URL keys, frames and channels (DROP_KEY);
- every string that holds a URI (URI).

Every UUID except the task id becomes an alias. A UUID under `thread_id`, `turn_id`,
`tool_call_id`, `request_id` or `session_id` becomes `thread-1`, `turn-1`, `call-1`,
`request-1` or `session-1`, and any other UUID becomes `id-1`. Each kind is numbered in
the order the sorted extract first shows it, so the same capture always gives the same
bytes. The extract carries the sha256 of the capture's `capture.json` and the
artifact's digest, so it can be checked against the artifact while GitHub still serves
it.

A capture zip holds the soft-cap ledger figures. Keep it outside the repository.

Usage, from a capture zip (only `capture.json` is read; nothing is extracted):

    python3 -I ghcp_capture_extracts.py ghcp-ahp-live-capture-<run>-<task>.zip \\
        --artifact-id <id> --output <artifact name>.extract.json

or from a `capture.json`, with the artifact's digest:

    python3 -I ghcp_capture_extracts.py capture.json --artifact-id <id> \\
        --artifact-digest sha256:<hex> --output <artifact name>.extract.json

Exit codes: 0 written; 2 refused, with {"status": "refused", "reason_codes": [...]} on
stdout. Nothing here prints a value from the capture.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import re
import sys
import zipfile
import zlib

SCHEMA = "ghcp-capture-extract-v1"
CAPTURE_SCHEMA = "ghcp-ahp-live-task-capture-v1"
MAX_ZIP_BYTES = 256 * 1024 * 1024
MAX_CAPTURE_BYTES = 64 * 1024 * 1024
MAX_EXTRACT_BYTES = 32 * 1024
UUID = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
URI = re.compile(r"\b[A-Za-z][A-Za-z0-9+.-]*:/")
#: The words of INTERNAL_KEY in ghcp_ahp_live_publish.py, plus the other words of a usage or billing figure.
LEDGER_KEY = re.compile(r"token_ledger|pricing|tariff|budget|estimat|credit"
                        r"|usage|token|cost|ledger|price|premium|quota|billing|tenant|subscription", re.IGNORECASE)
DROP_KEY = re.compile(r"client_?id|instance_?id|ur[il]s?$|^frames$|^channels?$", re.IGNORECASE)
#: Token, key and cloud-account shapes that must never appear in an extract: the shapes the dataset publisher
#: refuses (TOKEN in ghcp_ahp_auth_publication.py, and hf_ tokens), a Bearer word, a private key, a subscription
#: path, a tenant, and the assignment form of ASSIGNMENT in ghcp_ahp_auth_publication.py. They are copied here so
#: that the module runs on the standard library alone.
SECRET = re.compile(r"gh[opsur]_|github_pat_|\bsk-[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+"
                    r"|\bhf_[A-Za-z0-9]{30,}|\bBearer\b|-----BEGIN|/subscriptions/|tenant"
                    r"|\b(?:authorization|[a-z_]*token|[a-z_]*api_key|[a-z_]*password|client_secret)\s*[:=]",
                    re.IGNORECASE)
DIGEST = re.compile(r"sha256:[0-9a-f]{64}")
RUN_ID = re.compile(r"[1-9][0-9]{0,19}")
ARTIFACT_NAME = re.compile(r"ghcp-ahp-live-capture-([1-9][0-9]{0,19})-(" + UUID.pattern + r")")
#: The alias prefix of a UUID, by the key it sits under; any other key gives "id".
ALIAS_KIND = {"thread_id": "thread", "turn_id": "turn", "tool_call_id": "call", "request_id": "request",
              "session_id": "session"}
#: What a key in ALIAS_KIND may hold besides None: an alias of its kind, or a marker the capture writes in place
#: of a value (`not_reported`, `[NON_SCALAR]`, ...).
ALIAS_VALUE = {key: re.compile(kind + r"-[1-9][0-9]*|not_reported|\[[A-Z_]+\]") for key, kind in ALIAS_KIND.items()}
#: The named counters and limits the extract keeps: the ones the exp043 captures hold. A new one is dropped
#: until it is added here.
HANDSHAKE_COUNTS = ("denials_sent", "events", "host_notifications", "input_answers_sent", "max_queue_depth",
                    "ping_errors", "ping_replies", "pings_sent", "reverse_request_errors", "reverse_requests",
                    "root_frames")
HANDSHAKE_LIMITS = ("event_queue", "host_log_tail_bytes", "message_bytes", "ping_seconds", "port_seconds",
                    "startup_seconds", "task_seconds")
CLIENT_COUNTS = ("admitted_or_observed_turns", "answered_inputs", "denied_approvals", "frames_with_lone_surrogates",
                 "model_requests", "observed_tool_calls", "observed_turns", "wire_bytes_unredacted", "wire_frames")

#: Key paths of capture.json the extract keeps. "[]" is any list item, "*" any key.
ALLOWLIST = (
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
    *(f"handshake.counts.{key}" for key in HANDSHAKE_COUNTS), "handshake.host_notification_methods.*",
    *(f"handshake.limits.{key}" for key in HANDSHAKE_LIMITS),
    "handshake.requested_session_policy.*", "handshake.resolved_session_config.values.*",
    "handshake.client_turns_sent", "handshake.idle_read_timeouts",
    *(f"client.counts.{key}" for key in CLIENT_COUNTS),
    "client.approvals_denied.count", "client.inputs_answered.count",
    "client.inputs_answered.questions", "client.reason_codes[]", "client.status", "client.elapsed_seconds",
    "final_answer.bytes", "final_answer.sha256", "transcript.bytes", "transcript.sha256",
    "outputs.bytes", "outputs.files", "outputs.phase",
)
SOURCE_KEYS = ("schema", "source_artifact_id", "source_artifact_digest", "source_capture_json_sha256")


class Refused(ValueError):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def require(condition, code):
    if not condition:
        raise Refused(code)


def _segments(pattern):
    out = []
    for part in pattern.split("."):
        while part.endswith("[]"):
            part = part[:-2]
            if part:
                out.append(part)
            out.append("[]")
            part = ""
        if part:
            out.append(part)
    return tuple(out)


PATTERNS = tuple(_segments(pattern) for pattern in ALLOWLIST)


def _trie(patterns):
    root = {}
    for pattern in patterns:
        node = root
        for segment in pattern:
            node = node.setdefault(segment, {})
    return root


TRIE = _trie(PATTERNS)


def _matches(path, pattern):
    return len(path) == len(pattern) and all(p == "*" or p == s for s, p in zip(path, pattern))


def _prefix_of_pattern(path):
    return any(len(path) < len(pattern) and _matches(path, pattern[:len(path)]) for pattern in PATTERNS)


def leaf_paths(value, path=()):
    """Every (path, value) leaf: scalars, and empty lists and objects."""
    if type(value) is dict and value:
        for key in sorted(value):
            yield from leaf_paths(value[key], (*path, key))
    elif type(value) is list and value:
        for item in value:
            yield from leaf_paths(item, (*path, "[]"))
    else:
        yield path, value


def allowlisted(path, value):
    """A scalar leaf on ALLOWLIST, or an empty object or list on the way to one."""
    if type(value) in (dict, list):
        return _prefix_of_pattern(path)
    return _scalar(value) and any(_matches(path, pattern) for pattern in PATTERNS)


# --- building the extract ---------------------------------------------------
def _scalar(value):
    if type(value) is float:
        return math.isfinite(value)
    return value is None or type(value) in (str, int, bool)


def _keep(value, node):
    """(kept?, the part of value that the trie node allows)."""
    if not node:
        return (True, value) if _scalar(value) else (False, None)
    if type(value) is dict and any(segment != "[]" for segment in node):
        kept = {}
        for key, item in value.items():
            child = node.get(key, node.get("*")) if type(key) is str and key != "[]" else None
            if child is None:
                continue
            ok, picked = _keep(item, child)
            if ok:
                kept[key] = picked
        return True, kept
    if type(value) is list and "[]" in node:
        kept = []
        for item in value:
            ok, picked = _keep(item, node["[]"])
            if ok:
                kept.append(picked)
        return True, kept
    return False, None


def _drop(value):
    """Drop ledger, id, URI and frame keys and every string that holds a URI, wherever they are."""
    if type(value) is dict:
        kept = {}
        for key, item in value.items():
            if LEDGER_KEY.search(key) or DROP_KEY.search(key) or URI.search(key):
                continue
            if type(item) is str and URI.search(item):
                continue
            kept[key] = _drop(item)
        return kept
    if type(value) is list:
        return [_drop(item) for item in value if not (type(item) is str and URI.search(item))]
    return value


class _Aliases:
    def __init__(self, task_id):
        self.task_id = task_id.lower()
        self.names = {}
        self.counts = {}

    def kinds(self, value, kind="id"):
        """Name the UUIDs under an ALIAS_KIND key first, so a thread id is a thread alias wherever else it shows."""
        if type(value) is dict:
            for key in sorted(value):
                self.kinds(value[key], ALIAS_KIND.get(key, "id"))
        elif type(value) is list:
            for item in value:
                self.kinds(item, kind)
        elif type(value) is str and kind != "id":
            for found in UUID.findall(value):
                self.name(found, kind)

    def name(self, found, kind):
        key = found.lower()
        if key == self.task_id:
            return found
        if key not in self.names:
            self.counts[kind] = self.counts.get(kind, 0) + 1
            self.names[key] = f"{kind}-{self.counts[kind]}"
        return self.names[key]

    def text(self, text, kind):
        return UUID.sub(lambda match: self.name(match.group(0), kind), text)

    def apply(self, value, kind="id"):
        if type(value) is dict:
            # Sorted, so aliases are numbered in the order the written (sorted) extract shows them.
            return {self.text(key, "id"): self.apply(value[key], ALIAS_KIND.get(key, "id")) for key in sorted(value)}
        if type(value) is list:
            return [self.apply(item, kind) for item in value]
        if type(value) is str:
            return self.text(value, kind)
        return value


def _counted(client):
    """client with its denial and answered-input lists replaced by counts."""
    if type(client) is not dict:
        return client
    client = dict(client)
    denied = client.get("approvals_denied")
    if type(denied) is list:
        client["approvals_denied"] = {"count": len(denied)}
    answered = client.get("inputs_answered")
    if type(answered) is list:
        questions = [row.get("questions") for row in answered if type(row) is dict]
        client["inputs_answered"] = {"count": len(answered),
                                     "questions": sum(q for q in questions if type(q) is int)}
    return client


def build(capture, *, capture_json_sha256, artifact_digest, artifact_id):
    """The extract (a dict) of one parsed capture.json. Raises Refused."""
    require(type(capture) is dict and capture.get("schema") == CAPTURE_SCHEMA, "capture_extract_schema")
    task_id = capture.get("task_id")
    require(type(task_id) is str and UUID.fullmatch(task_id) is not None, "capture_extract_task_id")
    run = capture.get("run")
    if run is not None:
        require(type(run) is dict and type(run.get("run_id")) is str and RUN_ID.fullmatch(run["run_id"]),
                "capture_extract_run_id")
    require(type(capture_json_sha256) is str and re.fullmatch(r"[0-9a-f]{64}", capture_json_sha256),
            "capture_extract_capture_sha256")
    require(type(artifact_digest) is str and DIGEST.fullmatch(artifact_digest), "capture_extract_artifact_digest")
    require(type(artifact_id) is int and artifact_id > 0, "capture_extract_artifact_id")
    source = dict(capture)
    if "client" in source:
        source["client"] = _counted(source["client"])
    _, kept = _keep(source, TRIE)
    kept = _drop(kept)
    aliases = _Aliases(task_id)
    aliases.kinds(kept)
    kept = aliases.apply(kept)
    extract = {"schema": SCHEMA, "source_artifact_id": artifact_id, "source_artifact_digest": artifact_digest,
               "source_capture_json_sha256": capture_json_sha256, "capture": kept}
    check(extract)
    return extract


def encode(extract):
    return (json.dumps(extract, sort_keys=True, indent=2, ensure_ascii=True, allow_nan=False) + "\n").encode("ascii")


def check(extract):
    """Refuse an extract that holds anything this module does not keep."""
    require(type(extract) is dict and sorted(extract) == sorted([*SOURCE_KEYS, "capture"]), "capture_extract_keys")
    require(extract["schema"] == SCHEMA, "capture_extract_schema")
    capture = extract["capture"]
    require(type(capture) is dict, "capture_extract_keys")
    task_id = capture.get("task_id")
    require(type(task_id) is str and UUID.fullmatch(task_id) is not None, "capture_extract_task_id")
    for path, value in leaf_paths(capture):
        require(allowlisted(path, value), "capture_extract_path_not_allowlisted")
        require(not (type(value) is str and URI.search(value)), "capture_extract_uri")
    _check_keys(capture)
    raw = encode(extract)
    require(len(raw) <= MAX_EXTRACT_BYTES, "capture_extract_too_large")
    text = raw.decode("ascii")
    require(SECRET.search(text) is None, "capture_extract_secret_shape")
    require({found.lower() for found in UUID.findall(text)} <= {task_id.lower()}, "capture_extract_uuid_not_aliased")


def _check_keys(value):
    if type(value) is dict:
        for key, item in value.items():
            require(not LEDGER_KEY.search(key), "capture_extract_ledger_key")
            require(not DROP_KEY.search(key), "capture_extract_dropped_key")
            require(not URI.search(key), "capture_extract_uri")
            if key in ALIAS_VALUE:
                require(item is None or (type(item) is str and ALIAS_VALUE[key].fullmatch(item) is not None),
                        "capture_extract_id_not_aliased")
            _check_keys(item)
    elif type(value) is list:
        for item in value:
            _check_keys(item)


# --- reading a capture ------------------------------------------------------
def _no_duplicates(pairs):
    keys = [key for key, _ in pairs]
    require(len(keys) == len(set(keys)), "capture_extract_duplicate_key")
    return dict(pairs)


def _constant(name):
    raise Refused("capture_extract_not_json")


def parse(raw):
    require(len(raw) <= MAX_CAPTURE_BYTES, "capture_extract_capture_too_large")
    try:
        return json.loads(raw.decode("utf-8"), object_pairs_hook=_no_duplicates, parse_constant=_constant)
    except Refused:
        raise
    except (UnicodeDecodeError, ValueError, RecursionError):
        raise Refused("capture_extract_not_json") from None


def _read_member(raw):
    """The bytes of the zip's one capture.json member, read in memory."""
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            members = [info for info in archive.infolist() if info.filename == "capture.json"]
            require(len(members) == 1, "capture_extract_capture_missing")
            member = members[0]
            require(member.file_size <= MAX_CAPTURE_BYTES, "capture_extract_capture_too_large")
            # Stored or deflated, as actions/upload-artifact writes it.
            require(member.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED),
                    "capture_extract_capture_unreadable")
            data = archive.read(member)
    except Refused:
        raise
    except (zipfile.BadZipFile, zipfile.LargeZipFile, zlib.error, EOFError, OSError, ValueError, RuntimeError,
            NotImplementedError):
        raise Refused("capture_extract_capture_unreadable") from None
    require(len(data) == member.file_size, "capture_extract_capture_size")
    return data


def read_source(path, artifact_digest=None):
    """(capture.json bytes, artifact digest) from a capture zip or a capture.json."""
    path = Path(path)
    require(path.is_file() and not path.is_symlink(), "capture_extract_source_missing")
    require(path.stat().st_size <= MAX_ZIP_BYTES, "capture_extract_source_too_large")
    raw = path.read_bytes()
    if not zipfile.is_zipfile(io.BytesIO(raw)):
        require(artifact_digest is not None, "capture_extract_artifact_digest")
        return raw, artifact_digest
    digest = "sha256:" + hashlib.sha256(raw).hexdigest()
    require(artifact_digest is None or artifact_digest == digest, "capture_extract_artifact_digest_mismatch")
    data = _read_member(raw)
    match = ARTIFACT_NAME.fullmatch(path.name[:-4]) if path.name.endswith(".zip") else None
    if match:
        capture = parse(data)
        require(type(capture) is dict and (capture.get("task_id"), (capture.get("run") or {}).get("run_id"))
                == (match.group(2), match.group(1)), "capture_extract_artifact_name_mismatch")
    return data, digest


def extract_source(path, *, artifact_id, artifact_digest=None):
    data, digest = read_source(path, artifact_digest)
    return build(parse(data), capture_json_sha256=hashlib.sha256(data).hexdigest(), artifact_digest=digest,
                 artifact_id=artifact_id)


# --- command line -----------------------------------------------------------
class _Parser(argparse.ArgumentParser):
    def error(self, message):
        # Never echo a supplied value back.
        self.exit(2, '{"status": "refused", "reason_codes": ["capture_extract_arguments"]}\n')


def main(argv=None):
    parser = _Parser(description=__doc__.splitlines()[0])
    parser.add_argument("source", type=Path)
    parser.add_argument("--artifact-id", type=int, required=True)
    parser.add_argument("--artifact-digest")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        raw = encode(extract_source(args.source, artifact_id=args.artifact_id, artifact_digest=args.artifact_digest))
        try:
            with open(args.output, "xb") as handle:
                handle.write(raw)
        except FileExistsError:
            raise Refused("capture_extract_output_exists") from None
        except OSError:
            raise Refused("capture_extract_output_refused") from None
    except Refused as error:
        print(json.dumps({"status": "refused", "reason_codes": [error.code]}))
        return 2
    print(json.dumps({"status": "written", "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
