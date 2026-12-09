"""The live controller's real captures through the publisher (no network, no process).

The captures come from ghcp_ahp_live.execute() driven by the controller's own
fixture harness (tests/test_ghcp_ahp_live_controller.py). Skipped only while
the live controller and its workflow are not in this tree.
"""

import json
import shutil
import socket
import subprocess

import pytest

import ghcp_ahp_live_publish as publish
from tests import test_ghcp_ahp_live_publish as ptests

if not (ptests.LIVE_MODULE.is_file() or ptests.LIVE_WORKFLOW_FILE.is_file()):
    pytest.skip("the live controller and its workflow are not in this tree", allow_module_level=True)

import ghcp_ahp_live as live  # noqa: E402
import ghcp_sol_execution_adapter as adapter  # noqa: E402
import ghcp_sol_paid_gate as paid_gate  # noqa: E402
from tests import test_ghcp_ahp_live_controller as harness  # noqa: E402

RUN = "4242"
T_02AA, T_0112, T_2EA2, T_3BAA, T_0818 = publish.TASK_IDS
INTERNAL_KEYS = ("token_ledger", "estimated", "microcredits", "tariff", "budget")
#: Reason codes may name the ledger (a stop the ledger caused); they never carry a figure.
REASON_FIELDS = ("error", "reason_codes")


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("attempted a real process or network")
    monkeypatch.setattr(subprocess, "Popen", forbidden)
    monkeypatch.setattr(socket, "create_connection", forbidden)
    monkeypatch.setattr(socket.socket, "connect", forbidden)
    monkeypatch.setattr(paid_gate, "task_materials", harness.fake_materials)
    # Fixture captures are not the audited exp044 build: its manifest pin is off here.
    monkeypatch.setitem(publish.EXP044_PRIVATE_GRADING, "audited_manifest_sha256", None)


def _capture(tmp_path, monkeypatch, runs, task, scenario, name, network="disabled"):
    if network == "enabled":
        scenario = {**harness.NETWORK_SCENARIO, **scenario}
    code, record, args, _, _ = harness.execute(tmp_path / name, monkeypatch, scenario=scenario, task=task,
                                               network=network)
    target = runs / RUN / publish.CAPTURE_ARTIFACT.format(run_id=RUN, task_id=task)
    shutil.copytree(args.output / task, target)
    return code, record


def _five(tmp_path, monkeypatch, scenarios=None, network="disabled"):
    runs = tmp_path / "runs"
    runs.mkdir()
    chosen = {T_02AA: {}, T_0112: {}, T_2EA2: {},
              T_3BAA: {"files": {"chart.jpg": b"\xff\xd8synthetic", "sub/article.pdf": b"%PDF-1.7 x"}},
              T_0818: {"files": {}}}
    chosen.update(scenarios or {})
    ptests.add_run(runs, RUN, sha="a" * 40)
    results = {task: _capture(tmp_path, monkeypatch, runs, task, chosen[task], f"t{index}", network)
               for index, task in enumerate(publish.TASK_IDS)}
    ptests._list_artifacts(runs, RUN)
    return runs, results


def _keys_and_values(value, path=""):
    if isinstance(value, dict):
        for key, item in value.items():
            yield "key", f"{path}.{key}", key
            yield from _keys_and_values(item, f"{path}.{key}")
    elif isinstance(value, list):
        for item in value:
            yield from _keys_and_values(item, f"{path}[]")
    elif isinstance(value, str):
        yield "value", path, value


def _internal_hits(dataset, allow_reason_codes=False):
    hits = []
    for path in sorted(dataset.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(dataset).as_posix()
        if path.suffix == ".json":
            for kind, where, text in _keys_and_values(json.loads(path.read_text(encoding="utf-8"))):
                field = where.rsplit(".", 1)[-1].replace("[]", "")
                if kind == "value" and allow_reason_codes and field in REASON_FIELDS:
                    continue
                hits += [(relative, kind, where, word) for word in INTERNAL_KEYS if word in text.lower()]
        else:
            text = path.read_bytes().lower()
            if allow_reason_codes and relative == publish.README:
                # The README's task table repeats each error row's reason codes.
                text = b"\n".join(line for line in text.splitlines() if not line.startswith(b"| `"))
            hits += [(relative, "bytes", "", word) for word in INTERNAL_KEYS if word.encode() in text]
    return hits


def test_completed_controller_captures_publish_no_internal_ledger_and_keep_both_hashes(tmp_path, monkeypatch):
    runs, results = _five(tmp_path, monkeypatch)
    assert all(code == live.EXIT_RECORDED for code, _ in results.values())
    for task in publish.TASK_IDS:
        source = json.loads((runs / RUN / publish.CAPTURE_ARTIFACT.format(run_id=RUN, task_id=task)
                             / "transcript.json").read_text())
        assert "known_estimated_credits" in source["capture"]["token_ledger"]  # what the controller wrote
    record = publish.build(runs, [RUN], tmp_path / "build")
    dataset = tmp_path / "build/dataset"
    payload = json.loads((dataset / publish.MANIFEST).read_text())
    assert [row["status"] for row in payload["results"]] == ["success"] * 5
    assert _internal_hits(dataset) == []
    assert "is not a bill and is not published" in (dataset / publish.README).read_text()
    for item in record["transcripts"]:
        folder = runs / RUN / publish.CAPTURE_ARTIFACT.format(run_id=RUN, task_id=item["task_id"])
        capture = json.loads((folder / "capture.json").read_text())
        assert (item["source_sha256"], item["source_bytes"]) == (capture["transcript"]["sha256"],
                                                                 capture["transcript"]["bytes"])
        published = (dataset / item["path"]).read_bytes()
        assert item["published_sha256"] == ptests._sha(published) and item["published_bytes"] == len(published)
        assert "capture.token_ledger" in item["removed"]
        value = json.loads(published)
        source = json.loads((folder / "transcript.json").read_text())
        assert value["wire"] == source["wire"]
        # GitHub Copilot-reported token counts stay, in the transcript and in the row.
        reported = [row["usage"] for row in value["capture"]["ghcp_reported_usage"]]
        assert reported == [event["usage"] for event in source["capture"]["token_ledger"]["usage_events"]]
        assert reported and all(type(usage["inputTokens"]) is int for usage in reported)
    row = {item["task_id"]: item for item in payload["results"]}[T_02AA]
    assert row["ghcp_reported_tokens"] == {"input_tokens": 30000, "output_tokens": 1500,
                                           "cached_input_tokens": 24000, "usage_reports": 3}


def test_stopped_controller_captures_carry_no_internal_figure(tmp_path, monkeypatch):
    runs, results = _five(tmp_path, monkeypatch, {
        T_0112: {"frames": lambda turn: harness.normal_turn(turn, prompts=9)},
        T_2EA2: {"response_model": "gpt-5.6-sol-fast"},
        T_0818: {"files": {"leak.txt": b"token=" + harness.CANARY.encode()}}})
    assert "approval_denial_limit" in results[T_0112][1]["reason_codes"]
    assert results[T_2EA2][0] == live.EXIT_SYSTEMIC
    assert "authentication_secret_exposure_refused" in results[T_0818][1]["reason_codes"]
    publish.build(runs, [RUN], tmp_path / "build")
    dataset = tmp_path / "build/dataset"
    rows = {row["task_id"]: row for row in json.loads((dataset / publish.MANIFEST).read_text())["results"]}
    assert [rows[task]["status"] for task in publish.TASK_IDS] == ["success", "error", "error", "success", "error"]
    assert "authentication_secret_exposure_refused" in rows[T_0818]["reason_codes"]
    assert _internal_hits(dataset, allow_reason_codes=True) == []
    assert harness.CANARY.encode() not in b"".join(p.read_bytes() for p in dataset.rglob("*") if p.is_file())


def test_a_minimal_credential_stop_capture_from_the_controller_is_an_error_row(tmp_path, monkeypatch):
    runs, _ = _five(tmp_path, monkeypatch)
    folder = runs / RUN / publish.CAPTURE_ARTIFACT.format(run_id=RUN, task_id=T_2EA2)
    full = json.loads((folder / "capture.json").read_text())
    (folder / "capture.json").unlink()
    # The full record trips the credential guard, so the controller writes its minimal record.
    exporter = live.Exporter(folder, adapter._CredentialGuard(harness.CANARY))
    record = {**full, "handshake": {"echo": harness.CANARY}}
    live._write_capture(record, exporter)
    minimal = json.loads((folder / "capture.json").read_text())
    assert minimal.keys() == publish.MINIMAL_CAPTURE_KEYS and "run" not in minimal
    assert "authentication_secret_exposure_refused" in minimal["reason_codes"]
    build = publish.build(runs, [RUN], tmp_path / "build")
    dataset = tmp_path / "build/dataset"
    rows = {row["task_id"]: row for row in json.loads((dataset / publish.MANIFEST).read_text())["results"]}
    assert rows[T_2EA2]["status"] == "error" and rows[T_2EA2]["transcript_file"] is None
    assert rows[T_2EA2]["reason_codes"] == [code for code in minimal["reason_codes"] if code != "completed"]
    assert not (dataset / f"transcripts/{T_2EA2}.json").exists()
    assert [rows[task]["status"] for task in publish.TASK_IDS if task != T_2EA2] == ["success"] * 4
    assert [item["minimal_capture"] for item in build["tasks"]] == [task == T_2EA2 for task in publish.TASK_IDS]


def _published_none(tmp_path, experiment):
    """published-run-ids for ``experiment`` when no other dataset exists yet."""
    path = tmp_path / f"published-{experiment}.json"
    value = publish.published_run_ids(experiment, downloader=ptests.FakeHub(tmp_path / "hub").download,
                                      environ={"HF_HUB_DISABLE_IMPLICIT_TOKEN": "1"})
    path.write_text(json.dumps(value))
    return path


@pytest.mark.parametrize("network, experiment, other", [("enabled", "exp044_ghcp_net5", "exp045_ghcp_off5"),
                                                        ("disabled", "exp045_ghcp_off5", "exp046_ghcp_net5b")])
def test_pinned_controller_captures_publish_under_their_own_profile_only(tmp_path, monkeypatch, network, experiment,
                                                                         other):
    runs, results = _five(tmp_path, monkeypatch, network=network)
    assert all(code == live.EXIT_RECORDED for code, _ in results.values())
    publish.build(runs, [RUN], tmp_path / "build", experiment=experiment,
                  published_run_ids=_published_none(tmp_path, experiment))
    dataset = tmp_path / "build/dataset"
    payload = json.loads((dataset / publish.MANIFEST).read_text())
    assert payload["experiment_id"] == experiment and [row["status"] for row in payload["results"]] == ["success"] * 5
    for row in payload["results"]:
        assert row["live_capture"]["network"] == network
        assert row["live_capture"]["host_build"] == {"server_version": "1.148.0",
                                                     "build_commit": "661626d0e72f97806550790a98fb87116c9db825"}
    assert _internal_hits(dataset) == []
    with pytest.raises(publish.Refused, match="live_publish_capture_network_mismatch"):
        publish.build(runs, [RUN], tmp_path / "other", experiment=other,
                      published_run_ids=_published_none(tmp_path, other))
