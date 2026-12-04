"""The pinned agent host server: pin file, preseed, checks and records.

No network, host or model. The server archive is a small synthetic tar with
the real layout; /proc is a fake directory.
"""

import ast
import copy
import errno
import functools
import hashlib
import io
import json
import os
from pathlib import Path
import tarfile
import threading

import pytest
import yaml

import ghcp_ahp_live_host_pin as host_pin
import ghcp_ahp_probe as probe
from ghcp_ahp_probe import ROOT_CHANNEL, Refused

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/ghcp-ahp-live-fixed5.yml"
MANIFEST_SHA256 = "cd5ff8f2e1ad1f140892febdc75f288adfe8e3c96bd4d3b8e9a4078a90ef5049"
PIN_COMMIT = "661626d0e72f97806550790a98fb87116c9db825"
CLI_COMMIT = "2c33b50b16c472efe58357d1d2a8a5414bc23fbf"
#: The 148 key: the public 1.148.0 server archive and four of its members, measured 2026-12-03.
KEY_148 = {
    "version": "1.148.0", "commit": PIN_COMMIT, "quality": "stable",
    "url": ("https://vscode.download.prss.microsoft.com/dbazure/download/stable/" + PIN_COMMIT
            + "/vscode-server-linux-x64.tar.gz"),
    "bytes": 245257683, "sha256": "4d1e2a075a35c177e583625196c7ce18271fe18a6f138f6bec5ad76b4cb4ec9e",
    "maximum_bytes": 272629760, "hash_source": "measured 2026-12-03",
    "files": {
        "product.json": {"bytes": 68062, "sha256": "c4a883f6ceb0b8242bb77f58cb5a54c6a6c6a6b89301025ec0a509f663b0810d"},
        "node": {"bytes": 126879696, "sha256": "568c51430d6597b3d379f6b886082abe7e05cef0bbf9fda2f34ddcf0f8c8154d"},
        "bin/code-server": {"bytes": 911, "sha256": "ee2d5f97c1dbc39fc28f66383e173ffae55420512ec0f420ff46758e2f1111c9"},
        "out/vs/platform/agentHost/node/agentHostMain.js": {
            "bytes": 5827243, "sha256": "1a8ec8314838354f4c6abf5ff5f8161683e3cbdeadc735ff3d04041a4409d6df"}},
}
SDK_TEMPLATE = "https://main.vscode-cdn.net/agent-sdk/codex/0.163.0/{sdkTarget}.tgz"
IDENTITY = {"github_sha": "f" * 40}
PRESEED = host_pin.preseed  # main() calls the module global; tests swap in a partial of this one.


def _sha(raw):
    return hashlib.sha256(raw).hexdigest()


# --- a synthetic prepared tree and server archive --------------------------------
def product(**changes):
    value = {"commit": PIN_COMMIT, "version": "1.148.0", "quality": "stable", "nameShort": "synthetic",
             "agentSdks": {"codex": {"version": "0.163.0", "urlTemplate": SDK_TEMPLATE}}}
    value.update(changes)
    return value


def members(product_value=None):
    return {"product.json": json.dumps(product_value or product()).encode(),
            "node": b"synthetic node, never executed",
            "bin/code-server": b"#!/usr/bin/env sh\n# synthetic\n",
            "out/vs/platform/agentHost/node/agentHostMain.js": b"// synthetic agent host main\n"}


def make_archive(files=None, *, extra=None, root=host_pin.ARCHIVE_ROOT):
    """A .tgz with the server layout; ``extra(tar)`` adds more members."""
    files = members() if files is None else files
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w:gz") as tar:
        directories = sorted({str(Path(root, name).parent) for name in files} | {root})
        for directory in directories:
            info = tarfile.TarInfo(directory)
            info.type, info.mode = tarfile.DIRTYPE, 0o755
            tar.addfile(info)
        for name, raw in files.items():
            info = tarfile.TarInfo(f"{root}/{name}")
            info.size, info.mode = len(raw), 0o755
            tar.addfile(info, io.BytesIO(raw))
        if extra is not None:
            extra(tar)
    return stream.getvalue()


def synthetic_pin(archive, files=None):
    """The real pin file with the synthetic archive's size, hash and member hashes."""
    files = members() if files is None else files
    pin = json.loads(host_pin.PIN_FILE.read_text())
    pin["server"]["sha256"], pin["server"]["bytes"] = _sha(archive), len(archive)
    pin["server"]["files"] = {name: {"bytes": len(raw), "sha256": _sha(raw)} for name, raw in files.items()}
    return pin


def fake_download(raw):
    def download(artifact, target):
        with Path(target).open("xb") as stream:
            stream.write(raw)
        return {"sha256": _sha(raw), "bytes": len(raw), "url": artifact["url"], "hash_source": artifact["hash_source"]}
    return download


def synthetic_prepared(tmp_path):
    """ghcp_ahp_probe.prepare's layout, inert bytes only: (prepared, evidence, prepared.json dict)."""
    manifest = probe.load_manifest()
    root, evidence = tmp_path / "prepared", tmp_path / "evidence"
    server = f"cli-data/servers/Stable-{manifest['vscode_commit']}/server"
    files = {"cli": "cli/code", "node": server + "/node", "server_launcher": server + "/bin/code-server"}
    for name, relative in files.items():
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(("inert bytes, never execute " + name).encode())
    (root / "downloads").mkdir()
    (root / "codex-sdk").mkdir()
    probe.save_json(root / "cli-data/servers/lru.json", ["Stable-" + manifest["vscode_commit"]])
    probe.save_json(evidence / "source-evidence.json", {"status": "synthetic_only"})
    record = {"vscode_commit": manifest["vscode_commit"], "runner": dict(IDENTITY), "artifacts": manifest["artifacts"],
              "source_evidence_sha256": probe.digest(evidence / "source-evidence.json"),
              "binary_sha256": {name: {"relative_path": path, "sha256": probe.digest(root / path)}
                                for name, path in files.items()}}
    probe.save_json(evidence / "prepared.json", record)
    return root, evidence, record


@pytest.fixture
def runner(monkeypatch):
    monkeypatch.setattr(host_pin, "require_runner", lambda: dict(IDENTITY))


def preseeded(tmp_path, *, files=None, extra=None, **kwargs):
    """A synthetic prepared tree with the pinned server preseeded: (prepared, evidence, record, pin)."""
    prepared, evidence, record = synthetic_prepared(tmp_path)
    files = members() if files is None else files
    archive = make_archive(files, extra=extra)
    pin = synthetic_pin(archive, files)
    host_pin.preseed(prepared, evidence, pin=pin, download=fake_download(archive),
                     placement_reader=lambda: {"cloud": "azure"}, **kwargs)
    return prepared, evidence, record, pin


def evidence_record(evidence):
    return json.loads((evidence / host_pin.EVIDENCE_FILE).read_text())


def run_main(monkeypatch, capsys, prepared, evidence, **fixed):
    monkeypatch.setattr(host_pin, "preseed", functools.partial(PRESEED, **fixed))
    code = host_pin.main(["preseed", "--prepared", str(prepared), "--evidence", str(evidence)])
    return code, json.loads(capsys.readouterr().out)


# --- the pin file --------------------------------------------------------------
def test_pin_file_matches_the_measured_1_148_0_archive():
    pin = host_pin.load_pin()
    assert pin["schema"] == host_pin.SCHEMA
    assert pin["server"] == KEY_148
    assert pin["cli"] == {"version": "1.144.0", "commit": CLI_COMMIT} and pin["codex_sdk_version"] == "0.163.0"
    assert pin["env"] == {"VSCODE_CLI_INITIAL_AH_VERSION": PIN_COMMIT} == host_pin.env()
    assert tuple(pin["server"]["files"]) == host_pin.HASHED_FILES
    assert host_pin.PIN_FILE.read_text().endswith("\n")


def test_cli_and_server_commits_are_separate_and_the_manifest_is_unchanged():
    pin, manifest = host_pin.load_pin(), probe.load_manifest()
    assert (pin["cli"]["version"], pin["cli"]["commit"]) == (manifest["vscode_version"], manifest["vscode_commit"])
    assert pin["server"]["commit"] != manifest["vscode_commit"]
    assert pin["codex_sdk_version"] == manifest["codex_sdk_version"]
    assert _sha(probe.MANIFEST.read_bytes()) == MANIFEST_SHA256


@pytest.mark.parametrize("change", [
    lambda pin: pin["env"].update(VSCODE_CLI_INITIAL_AH_VERSION="0" * 40),
    lambda pin: pin["server"].update(url=pin["server"]["url"].replace("https://", "http://")),
    lambda pin: pin["server"].update(url=pin["server"]["url"].replace("prss.microsoft.com", "example.com")),
    lambda pin: pin["server"].update(url=pin["server"]["url"].replace(PIN_COMMIT, CLI_COMMIT)),
    lambda pin: pin["server"].update(commit=CLI_COMMIT),
    lambda pin: pin["server"].update(bytes=pin["server"]["maximum_bytes"] + 1),
    lambda pin: pin["server"]["files"].pop("node"),
    lambda pin: pin.update(extra=True),
    lambda pin: pin["server"].update(quality="insider"),
])
def test_a_changed_pin_is_refused(change):
    pin = host_pin.load_pin()
    change(pin)
    with pytest.raises(Refused, match="^live_host_pin_refused$"):
        host_pin.env(pin)


# --- preseed -------------------------------------------------------------------
def test_preseed_places_the_server_under_stable_commit_and_writes_host_pin_json(tmp_path, runner):
    prepared, evidence, record, pin = preseeded(tmp_path)
    servers = prepared / host_pin.SERVERS
    manifest_entry = "Stable-" + record["vscode_commit"]
    assert (servers / f"Stable-{PIN_COMMIT}/server/product.json").is_file()
    assert json.loads((servers / "lru.json").read_text()) == [manifest_entry, "Stable-" + PIN_COMMIT]
    assert sorted(os.listdir(servers)) == sorted([manifest_entry, "Stable-" + PIN_COMMIT, "lru.json"])
    value = evidence_record(evidence)
    assert value["refused"] is None and value["failed_phase"] is None
    assert value["placement"] == {"cloud": "azure"}
    assert value["cli_commit"] == CLI_COMMIT and value["server_commit"] == PIN_COMMIT
    assert value["pin_sha256"] == host_pin.pin_sha256(pin)
    assert value["members"] == pin["server"]["files"]
    assert value["download"]["file"] == "downloads/server-661626d0.tgz"
    assert value["product"]["codex_url"] == probe.load_manifest()["artifacts"]["codex_sdk"]["url"]
    assert set(value["phases"]) == set(host_pin.PHASES) and value["limit_seconds"] == 240
    assert value["servers"]["locks"] is False and value["servers"]["staging"] == []
    assert host_pin.verify(prepared, evidence, pin=pin)["entries"] == sorted(os.listdir(servers))


def test_preseed_refuses_a_size_or_sha256_mismatch(tmp_path, runner, monkeypatch, capsys):
    archive = make_archive()
    pin = synthetic_pin(archive)
    for name, raw in (("longer", archive + b"x"), ("other", archive[:-1] + bytes([archive[-1] ^ 1]))):
        prepared, evidence, _ = synthetic_prepared(tmp_path / name)
        code, out = run_main(monkeypatch, capsys, prepared, evidence, pin=pin, download=fake_download(raw))
        assert (code, out) == (3, {"refused": "live_host_pin_archive_mismatch"})
        value = evidence_record(evidence)
        assert value["refused"] == "live_host_pin_archive_mismatch" and value["failed_phase"] == "download"
        assert not (prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}").exists()


def _symlink(name, target):
    def add(tar):
        info = tarfile.TarInfo(f"{host_pin.ARCHIVE_ROOT}/{name}")
        info.type, info.linkname = tarfile.SYMTYPE, target
        tar.addfile(info)
    return add


def _special(name, kind, linkname=""):
    def add(tar):
        info = tarfile.TarInfo(f"{host_pin.ARCHIVE_ROOT}/{name}")
        info.type, info.linkname = kind, linkname
        tar.addfile(info)
    return add


@pytest.mark.parametrize("extra", [
    _symlink("in-tree", "node"), _symlink("escape", "../../../../etc/passwd"), _symlink("absolute", "/etc/passwd"),
    _special("hard", tarfile.LNKTYPE, f"{host_pin.ARCHIVE_ROOT}/node"), _special("device", tarfile.CHRTYPE),
    _special("fifo", tarfile.FIFOTYPE)])
def test_preseed_refuses_unsafe_archive_members(tmp_path, runner, monkeypatch, capsys, extra):
    archive = make_archive(extra=extra)
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    code, out = run_main(monkeypatch, capsys, prepared, evidence, pin=synthetic_pin(archive),
                         download=fake_download(archive))
    assert (code, out) == (3, {"refused": "live_host_pin_archive_member_refused"})
    assert evidence_record(evidence)["refused"] == "live_host_pin_archive_member_refused"
    assert not (prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}").exists()


def test_preseed_passes_extract_archives_own_refusal_through(tmp_path, runner, monkeypatch, capsys):
    def escape(tar):
        info = tarfile.TarInfo("../x")
        info.size = 1
        tar.addfile(info, io.BytesIO(b"x"))
    archive = make_archive(extra=escape)
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    code, out = run_main(monkeypatch, capsys, prepared, evidence, pin=synthetic_pin(archive),
                         download=fake_download(archive))
    assert (code, out) == (3, {"refused": "unsafe_archive_member"})
    value = evidence_record(evidence)
    assert value["refused"] == "unsafe_archive_member" and value["failed_phase"] == "extract"


@pytest.mark.parametrize("error", [tarfile.AbsoluteLinkError, tarfile.LinkOutsideDestinationError])
def test_preseed_maps_tarfile_filter_errors(tmp_path, runner, monkeypatch, capsys, error):
    archive = make_archive()

    def extract(path, destination):
        member = tarfile.TarInfo("vscode-server-linux-x64/link")
        raise error(member) if error is tarfile.AbsoluteLinkError else error(member, "/outside")
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    code, out = run_main(monkeypatch, capsys, prepared, evidence, pin=synthetic_pin(archive),
                         download=fake_download(archive), extract=extract)
    assert (code, out) == (3, {"refused": "live_host_pin_archive_member_refused"})
    assert evidence_record(evidence)["failed_phase"] == "extract"


def test_placement_error_never_refuses_the_preseed(tmp_path, runner, monkeypatch, capsys):
    archive = make_archive()
    prepared, evidence, _ = synthetic_prepared(tmp_path)

    def broken():
        raise OSError("no dmi")
    code, out = run_main(monkeypatch, capsys, prepared, evidence, pin=synthetic_pin(archive),
                         download=fake_download(archive), placement_reader=broken)
    assert code == 0 and out["refused"] is None and out["server_commit"] == PIN_COMMIT
    value = evidence_record(evidence)
    assert value["placement"] == {"error": "OSError"} and value["refused"] is None


@pytest.mark.parametrize("change", [{"commit": CLI_COMMIT}, {"version": "1.149.0"}, {"quality": "insider"},
                                    {"agentSdks": {"codex": {"version": "0.164.0", "urlTemplate": SDK_TEMPLATE}}},
                                    {"agentSdks": {"codex": {"version": "0.163.0",
                                                             "urlTemplate": SDK_TEMPLATE.replace("0.163.0", "x")}}}])
def test_preseed_refuses_a_product_json_mismatch(tmp_path, runner, change):
    files = members(product(**change))
    archive = make_archive(files)
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    with pytest.raises(Refused, match="^live_host_pin_product_mismatch$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(archive, files), download=fake_download(archive))
    assert evidence_record(evidence)["failed_phase"] == "check_product"


def test_preseed_records_phase_durations_and_rewrites_atomically(tmp_path, runner, monkeypatch):
    archive = make_archive()
    pin = synthetic_pin(archive)
    pin["server"]["files"]["node"]["sha256"] = "0" * 64
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    replaced = []
    original = os.replace
    monkeypatch.setattr(host_pin.os, "replace", lambda source, target: (replaced.append(Path(target).name),
                                                                        original(source, target)))
    with pytest.raises(Refused, match="^live_host_pin_member_mismatch$"):
        host_pin.preseed(prepared, evidence, pin=pin, download=fake_download(archive))
    value = evidence_record(evidence)
    assert set(value["phases"]) == {"download", "extract", "check_product"}
    assert all(isinstance(seconds, float) for seconds in value["phases"].values())
    assert value["refused"] == "live_host_pin_member_mismatch" and value["failed_phase"] == "hash"
    assert replaced.count(host_pin.EVIDENCE_FILE) >= 5 and "lru.json" in replaced
    assert sorted(os.listdir(evidence)) == ["host-pin.json", "prepared.json", "source-evidence.json"]


def test_preseed_refuses_a_cache_that_is_not_fresh_and_an_existing_record(tmp_path, runner):
    archive = make_archive()
    prepared, evidence, _ = synthetic_prepared(tmp_path / "one")
    (prepared / host_pin.SERVERS / "Stable-other").mkdir()
    with pytest.raises(Refused, match="^live_host_pin_cache_not_fresh$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(archive), download=fake_download(archive))
    with pytest.raises(Refused, match="^live_host_pin_evidence_refused$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(archive), download=fake_download(archive))
    assert evidence_record(evidence)["refused"] == "live_host_pin_cache_not_fresh"


@pytest.mark.parametrize("lru", [[], ["Stable-other"]])
def test_preseed_refuses_an_lru_json_that_is_not_fresh(tmp_path, runner, lru):
    archive = make_archive()
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    (prepared / host_pin.SERVERS / host_pin.LRU_FILE).write_text(json.dumps(lru))  # the listing stays fresh
    with pytest.raises(Refused, match="^live_host_pin_cache_not_fresh$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(archive), download=fake_download(archive))


@pytest.mark.parametrize("change", [lambda pin: pin.update(codex_sdk_version="0.164.0"),
                                    lambda pin: pin["cli"].update(version="1.145.0")])
def test_preseed_refuses_a_pin_for_another_cli_or_codex_before_any_download(tmp_path, runner, change):
    archive = make_archive()
    pin = synthetic_pin(archive)
    change(pin)
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    calls = []
    with pytest.raises(Refused, match="^live_host_pin_manifest_mismatch$"):
        host_pin.preseed(prepared, evidence, pin=pin,
                         download=lambda artifact, target: calls.append(target))
    assert calls == [] and evidence_record(evidence)["failed_phase"] == "identity"


def test_preseed_maps_a_download_error_to_its_own_code(tmp_path, runner):
    def broken(artifact, target):
        raise OSError("synthetic network failure")
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    with pytest.raises(Refused, match="^live_host_pin_download_failed$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(make_archive()), download=broken)
    value = evidence_record(evidence)
    assert value["refused"] == "live_host_pin_download_failed" and value["failed_phase"] == "download"


@pytest.mark.parametrize("case", ["stale_archive", "symlinked_downloads"])
def test_preseed_refuses_a_downloads_folder_it_cannot_trust(tmp_path, runner, case):
    archive = make_archive()
    pin = synthetic_pin(archive)
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    downloads = prepared / "downloads"
    if case == "stale_archive":
        (downloads / host_pin.ARCHIVE_NAME.format(short=PIN_COMMIT[:8])).write_bytes(b"stale")
    else:
        downloads.rename(tmp_path / "elsewhere")
        downloads.symlink_to(tmp_path / "elsewhere")
    calls = []
    with pytest.raises(Refused, match="^live_host_pin_download_refused$"):
        host_pin.preseed(prepared, evidence, pin=pin, download=lambda artifact, target: calls.append(target))
    assert calls == [] and evidence_record(evidence)["failed_phase"] == "download"


def test_preseed_refuses_an_archive_that_is_not_a_tar(tmp_path, runner):
    raw = b"not a gzip stream at all" * 4  # the pin matches its size and sha256
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    with pytest.raises(Refused, match="^live_host_pin_archive_refused$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(raw), download=fake_download(raw))
    assert evidence_record(evidence)["failed_phase"] == "extract"
    assert not (prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}").exists()


def test_preseed_refuses_an_extra_top_level_archive_member(tmp_path, runner):
    def extra(tar):
        info = tarfile.TarInfo("top-level-extra.txt")
        info.size = 1
        tar.addfile(info, io.BytesIO(b"x"))
    archive = make_archive(extra=extra)
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    with pytest.raises(Refused, match="^live_host_pin_archive_layout_refused$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(archive), download=fake_download(archive))
    assert evidence_record(evidence)["failed_phase"] == "extract"


def test_preseed_refuses_an_lru_json_other_than_the_one_it_wrote(tmp_path, runner, monkeypatch):
    archive = make_archive()
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    original = host_pin._write_json

    def short_lru(path, value):
        return original(path, value[:1] if Path(path).name == host_pin.LRU_FILE else value)
    monkeypatch.setattr(host_pin, "_write_json", short_lru)
    with pytest.raises(Refused, match="^live_host_cache_lru_refused$"):
        host_pin.preseed(prepared, evidence, pin=synthetic_pin(archive), download=fake_download(archive))
    value = evidence_record(evidence)
    assert value["refused"] == "live_host_cache_lru_refused" and value["failed_phase"] == "record"


def test_any_other_preseed_error_exits_3_with_the_reason_code_only(tmp_path, runner, monkeypatch, capsys):
    archive = make_archive()
    prepared, evidence, _ = synthetic_prepared(tmp_path)

    def full_disk(path, destination):
        raise OSError(errno.ENOSPC, "No space left on device", str(destination))
    code, out = run_main(monkeypatch, capsys, prepared, evidence, pin=synthetic_pin(archive),
                         download=fake_download(archive), extract=full_disk)
    assert (code, out) == (3, {"refused": "live_host_pin_preseed_failed"})
    value = evidence_record(evidence)
    assert value["refused"] == "live_host_pin_preseed_failed" and value["failed_phase"] == "extract"


def test_preseed_seconds_matches_the_workflow_timeout():
    steps = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))["jobs"]["task"]["steps"]
    names = [step.get("name", "") for step in steps]
    index = [i for i, name in enumerate(names) if name.startswith("Preseed and verify the pinned agent host")]
    assert len(index) == 1
    step = steps[index[0]]
    assert f"--kill-after=10s {host_pin.PRESEED_SECONDS}s" in step["run"] and host_pin.PRESEED_SECONDS == 240
    assert "ghcp_ahp_live_host_pin.py preseed" in step["run"]
    assert names[index[0] - 1].startswith("Prepare only the unchanged pinned vendor release")
    assert steps[index[0] + 1].get("id") == "runner-userns"


# --- before launch -------------------------------------------------------------
def _extra_stable(prepared):
    (prepared / host_pin.SERVERS / ("Stable-" + "e" * 40)).mkdir()


def _locks(prepared):
    (prepared / host_pin.SERVERS / ".locks").mkdir()


def _staging(prepared):
    (prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}.staging-1234").mkdir()


def _member(prepared):
    path = prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}/server/node"
    path.write_bytes(path.read_bytes() + b"!")


def _missing(prepared):
    path = prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}/server/bin/code-server"
    path.unlink()


def _symlinked_entry(prepared):
    entry = prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}"
    moved = prepared.parent / "entry-elsewhere"
    entry.rename(moved)
    entry.symlink_to(moved)


def _symlinked_member(prepared):
    # A relative link to a copy inside server/: resolve() stays inside, so only the link walk sees it.
    server = prepared / host_pin.SERVERS / f"Stable-{PIN_COMMIT}/server"
    (server / "node").rename(server / "node.real")
    (server / "node").symlink_to("node.real")


@pytest.mark.parametrize("drift, code", [
    (_extra_stable, "live_host_cache_extra_entry"), (_locks, "live_host_cache_download"),
    (_staging, "live_host_cache_download"), (_member, "live_host_pin_member_mismatch"),
    (_missing, "live_host_pin_member_mismatch"), (_symlinked_entry, "live_host_pin_member_mismatch"),
    (_symlinked_member, "live_host_pin_member_mismatch"), ("record", "live_host_pin_record_refused"),
    ("refused", "live_host_pin_record_refused"), ("server_commit", "live_host_pin_record_refused"),
    ("cli_commit", "live_host_pin_record_refused"), ("pin", "live_host_pin_record_refused"),
    ("pin_cli", "live_host_pin_manifest_mismatch")])
def test_verify_refuses_drift_after_preseed(tmp_path, runner, drift, code):
    prepared, evidence, _, pin = preseeded(tmp_path)
    if drift == "record":
        value = evidence_record(evidence)
        value["members"]["node"]["bytes"] += 1
        (evidence / host_pin.EVIDENCE_FILE).write_text(json.dumps(value))
    elif drift == "refused":
        value = evidence_record(evidence)
        value["refused"] = "live_host_pin_download_failed"
        (evidence / host_pin.EVIDENCE_FILE).write_text(json.dumps(value))
    elif drift in ("server_commit", "cli_commit"):
        value = evidence_record(evidence)
        value[drift] = "e" * 40
        (evidence / host_pin.EVIDENCE_FILE).write_text(json.dumps(value))
    elif drift == "pin_cli":
        pin = copy.deepcopy(pin)
        pin["cli"]["commit"] = "e" * 40
    elif drift == "pin":
        pin = copy.deepcopy(pin)
        pin["server"]["hash_source"] = "another measurement"
    else:
        drift(prepared)
    with pytest.raises(Refused, match=f"^{code}$"):
        host_pin.verify(prepared, evidence, pin=pin)


def test_verify_refuses_a_missing_record(tmp_path):
    prepared, evidence, _ = synthetic_prepared(tmp_path)
    with pytest.raises(Refused, match="^live_host_pin_record_refused$"):
        host_pin.verify(prepared, evidence)


def test_cache_reasons_name_each_kind_of_drift_once():
    fresh = ["Stable-" + CLI_COMMIT, "Stable-" + PIN_COMMIT, "lru.json"]

    def reasons(entries, **flags):
        listing = {"entries": entries, "locks": False, "staging": [], **flags}
        return host_pin.cache_reasons(listing, manifest_commit=CLI_COMMIT, pin_commit=PIN_COMMIT)
    assert reasons(fresh) == []
    # A download's leftovers are a download by their names alone, and never also an extra entry.
    assert reasons(fresh + [f"Stable-{PIN_COMMIT}.staging-1234"]) == ["live_host_cache_download"]
    assert reasons(fresh + [".locks"]) == ["live_host_cache_download"]
    assert reasons(fresh, locks=True) == ["live_host_cache_download"]
    assert reasons(fresh + ["Stable-" + "e" * 40]) == ["live_host_cache_extra_entry"]
    assert reasons(fresh[1:]) == ["live_host_cache_missing_entry"]


# --- at the handshake ----------------------------------------------------------
def recorded_initialize(**changes):
    """The 1.148.0 initialize result's build fields as run 46442104272 recorded them (redacted elsewhere)."""
    build = {"commit": PIN_COMMIT, "date": "2026-11-24T11:26:34+01:00", "quality": "stable"}
    value = {"protocolVersion": "1.1.0",
             "serverInfo": {"name": "vscode-agent-host", "title": "VS Code Agent [REDACTED]", "version": "1.148.0"},
             "_meta": {"vscode.build": dict(build), "vscode.upgradeMethod": "_vscodeUpgrade"},
             "snapshots": [{"resource": ROOT_CHANNEL, "state": {
                 "_meta": {"hostBuild": {**build, "version": "1.148.0"}, "vscode.remoteSessions": True},
                 "agents": [], "config": {"values": {}}}}]}
    for path, item in changes.items():
        target = value
        *parents, last = path.split("/")
        for part in parents:
            target = target[int(part)] if part.isdigit() else target[part]
        if item is KeyError:
            del target[last]
        else:
            target[last] = item
    return value


def test_check_handshake_accepts_the_exp043_shape():
    build = host_pin.check_handshake(recorded_initialize())
    assert build == {"server_version": "1.148.0", "build_commit": PIN_COMMIT, "build_quality": "stable",
                     "root_host_build": {"commit": PIN_COMMIT, "version": "1.148.0", "quality": "stable",
                                         "date": "2026-11-24T11:26:34+01:00"}}
    assert host_pin.observed_build(recorded_initialize()) == build


@pytest.mark.parametrize("changes", [
    {"serverInfo/version": "1.149.0"}, {"_meta/vscode.build": KeyError},
    {"snapshots/0/state/_meta/hostBuild/commit": CLI_COMMIT},
    {"snapshots/0/state/_meta/hostBuild/version": "1.144.0"},
    {"snapshots/0/state/_meta/hostBuild/quality": "insider"}, {"snapshots/0/state/_meta": KeyError},
    {"serverInfo": KeyError}, {"snapshots": []}])
def test_check_handshake_refuses_mismatches(changes):
    with pytest.raises(Refused, match="^live_host_build_mismatch$"):
        host_pin.check_handshake(recorded_initialize(**changes))


@pytest.mark.parametrize("build", [{"commit": CLI_COMMIT, "quality": "stable"},
                                   {"commit": PIN_COMMIT, "quality": "insider"}])
def test_check_handshake_refuses_another_vscode_build(build):
    value = recorded_initialize()
    value["_meta"]["vscode.build"] = build
    with pytest.raises(Refused, match="^live_host_build_mismatch$"):
        host_pin.check_handshake(value)


def test_check_handshake_refuses_a_doubled_root_snapshot():
    value = recorded_initialize()
    value["snapshots"].append(copy.deepcopy(value["snapshots"][0]))
    assert host_pin.observed_build(value)["root_host_build"] == "root_snapshots:2"
    with pytest.raises(Refused, match="^live_host_build_mismatch$"):
        host_pin.check_handshake(value)


def test_observed_build_never_raises():
    assert host_pin.observed_build(None)["server_version"] is None
    assert host_pin.observed_build({"serverInfo": [], "_meta": "x", "snapshots": {}})["root_host_build"] == \
        "root_snapshots:0"


# --- record-only ---------------------------------------------------------------
def test_override_logged_reads_both_streams():
    line = host_pin.OVERRIDE_LOG + PIN_COMMIT.encode() + b"\n"
    assert host_pin.override_logged({"stdout": bytearray(b"x" + line), "stderr": bytearray()}) is True
    assert host_pin.override_logged({"stdout": bytearray(), "stderr": bytearray(line)}) is True
    other = host_pin.OVERRIDE_LOG + CLI_COMMIT.encode()
    assert host_pin.override_logged({"stdout": bytearray(other), "stderr": bytearray(b"")}) is False


class _Unreadable:
    def __bytes__(self):
        raise RuntimeError("copy failed")


def test_override_logged_never_raises_and_holds_no_view():
    assert host_pin.override_logged({"stdout": _Unreadable(), "stderr": bytearray()}) == "error:RuntimeError"
    buffer, errors, stop = bytearray(b"x" * 4096), [], threading.Event()

    def writer():
        # TailProcess._read's pattern: extend, then trim from the front.
        while not stop.is_set():
            try:
                buffer.extend(b"y" * 512)
                del buffer[:512]
            except BufferError as error:
                errors.append(error)
                return
    thread = threading.Thread(target=writer, daemon=True)
    thread.start()
    try:
        results = {host_pin.override_logged({"stdout": buffer, "stderr": bytearray()}) for _ in range(3000)}
    finally:
        stop.set()
        thread.join(timeout=10)
    assert results == {False} and errors == []


def test_cache_after_flags_a_download_a_switch_or_a_changed_cli(tmp_path, runner):
    prepared, evidence, record, _ = preseeded(tmp_path)
    clean = host_pin.after(prepared, record)
    assert clean["reasons"] == [] and clean["cli_sha256_matches"] is True
    assert clean["lru"] == ["Stable-" + record["vscode_commit"], "Stable-" + PIN_COMMIT]
    _locks(prepared)
    _extra_stable(prepared)
    (prepared / "cli/code").write_bytes(b"another cli")
    changed = host_pin.after(prepared, record)
    assert changed["reasons"] == ["live_host_cache_download", "live_host_cache_extra_entry"]
    assert changed["cli_sha256_matches"] is False and changed["listing"]["locks"] is True


def test_after_records_each_field_on_its_own(tmp_path, runner, monkeypatch):
    prepared, evidence, record, _ = preseeded(tmp_path)

    def broken(_):
        raise OSError("listing failed")
    monkeypatch.setattr(host_pin, "cache_listing", broken)
    value = host_pin.after(prepared, record)
    assert value["listing"] == value["reasons"] == "error:OSError"
    assert value["cli_sha256_matches"] is True and value["lru"][-1] == "Stable-" + PIN_COMMIT
    assert host_pin.after(prepared, {})["cli_sha256_matches"] == "error:KeyError"


def test_after_checks_the_cli_entry_by_its_path(tmp_path, runner):
    prepared, evidence, record, _ = preseeded(tmp_path)
    moved = copy.deepcopy(record)
    moved["binary_sha256"]["cli"] = dict(moved["binary_sha256"]["node"])  # another file, its own correct hash
    assert host_pin.after(prepared, moved)["cli_sha256_matches"] is False


# --- the running Codex binary ------------------------------------------------------
class FakeProcFs:
    """A fake /proc: <pid>/comm, <pid>/cmdline and an exe symlink (or none)."""

    def __init__(self, root):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def add(self, pid, comm, argv0, exe=None):
        folder = self.root / str(pid)
        folder.mkdir()
        (folder / "comm").write_text(comm + "\n")
        (folder / "cmdline").write_bytes(argv0.encode() + b"\0--flag\0")
        if exe is not None:
            os.symlink(exe, folder / "exe")


def _binary(path, raw):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(raw)
    return path


def test_codex_processes_hash_exe_or_argv0_once_per_inode(tmp_path, monkeypatch):
    real = tmp_path / "real-sdk"
    codex = _binary(real / "node_modules/@openai/codex/vendor/x86_64/codex/codex", b"codex binary")
    prepared = tmp_path / "prepared"
    prepared.mkdir()
    os.symlink(real, prepared / "codex-sdk")  # The SDK root is itself a symlink.
    outside = _binary(tmp_path / "elsewhere/codex", b"codex binary")
    proc = FakeProcFs(tmp_path / "proc")
    proc.add(10, "codex", str(codex), exe=codex)
    proc.add(11, "codex", str(codex), exe=codex)                 # the same inode
    proc.add(12, "codex", str(codex))                            # exe unreadable: argv[0] under the root
    proc.add(13, "codex", str(outside))                          # exe unreadable: argv[0] outside the root
    proc.add(14, "node", "/usr/bin/node")                        # not selected
    calls = []
    digest = host_pin._digest
    monkeypatch.setattr(host_pin, "_digest", lambda path: (calls.append(str(path)), digest(path))[1])
    readlink = os.readlink

    def denied(path, *args, **kwargs):
        if Path(path).parent.name in {"12", "13"}:
            raise PermissionError(errno.EACCES, "denied")
        return readlink(path, *args, **kwargs)
    monkeypatch.setattr(host_pin.os, "readlink", denied)
    rows = host_pin.codex_processes(tmp_path / "proc", sdk_root=prepared / "codex-sdk",
                                    expected_sha256=_sha(b"codex binary"))
    by_pid = {row["pid"]: row for row in rows}
    assert sorted(by_pid) == [10, 11, 12, 13]
    assert by_pid[10]["source"] == by_pid[11]["source"] == "exe" and by_pid[10]["matches"] is True
    assert by_pid[12]["source"] == "argv0" and by_pid[12]["exe"] == "unreadable:EACCES"
    assert by_pid[12]["matches"] is True
    assert by_pid[13]["sha256"] is None and by_pid[13]["matches"] is None and by_pid[13]["source"] is None
    assert len(calls) == 1  # pids 10, 11 and 12 share one inode
    assert host_pin.codex_binary_reasons(rows) == []


def test_other_sdk_executables_are_listed_without_a_verdict(tmp_path):
    sdk = tmp_path / "prepared/codex-sdk"
    codex = _binary(sdk / "vendor/codex/codex", b"codex binary")
    bwrap = _binary(sdk / "vendor/codex-resources/bwrap", b"vendored bwrap")
    proc = FakeProcFs(tmp_path / "proc")
    proc.add(20, "codex", str(codex), exe=codex)
    proc.add(21, "bwrap", str(bwrap), exe=bwrap)
    rows = host_pin.codex_processes(tmp_path / "proc", sdk_root=sdk, expected_sha256=_sha(b"codex binary"))
    assert [row["kind"] for row in rows] == ["codex", "sdk_other"]
    assert rows[1]["sha256"] == _sha(b"vendored bwrap") and "matches" not in rows[1]
    assert host_pin.codex_binary_reasons(rows) == []
    stray = _binary(tmp_path / "elsewhere/codex", b"another codex")
    proc.add(22, "codex", str(stray), exe=stray)
    rows = host_pin.codex_processes(tmp_path / "proc", sdk_root=sdk, expected_sha256=_sha(b"codex binary"))
    assert host_pin.codex_binary_reasons(rows) == ["live_codex_binary_mismatch"]


def test_codex_is_selected_by_argv0_or_by_an_sdk_exe_named_codex(tmp_path):
    sdk = tmp_path / "prepared/codex-sdk"
    codex = _binary(sdk / "vendor/codex/codex", b"codex binary")
    outside = _binary(tmp_path / "elsewhere/codex", b"codex binary")
    proc = FakeProcFs(tmp_path / "proc")
    proc.add(30, "tokio-runtime-w", str(outside), exe=outside)  # only argv[0]'s basename says codex
    proc.add(31, "node", "node", exe=codex)                      # only the exe under the SDK root is codex
    rows = host_pin.codex_processes(tmp_path / "proc", sdk_root=sdk, expected_sha256=_sha(b"codex binary"))
    assert [(row["kind"], row["pid"], row["source"], row["matches"]) for row in rows] == [
        ("codex", 30, "exe", True), ("codex", 31, "exe", True)]
    assert host_pin.codex_binary_reasons(rows) == []


def test_codex_processes_never_raises_and_stops_at_the_limit(tmp_path):
    assert host_pin.codex_processes(tmp_path / "missing", sdk_root=tmp_path, expected_sha256="0" * 64) == [
        {"kind": "error", "error": "FileNotFoundError"}]
    codex = _binary(tmp_path / "sdk/codex", b"codex binary")
    proc = FakeProcFs(tmp_path / "proc")
    for pid in range(100, 104):
        proc.add(pid, "codex", str(codex), exe=codex)
    rows = host_pin.codex_processes(tmp_path / "proc", sdk_root=tmp_path / "sdk", expected_sha256="0" * 64, limit=2)
    assert [row["kind"] for row in rows] == ["codex", "codex", "truncated"]


def test_codex_binary_reasons():
    match = {"kind": "codex", "sha256": "a" * 64, "matches": True}
    other = {"kind": "codex", "sha256": "b" * 64, "matches": False}
    unhashed = {"kind": "codex", "sha256": None, "matches": None}
    sdk_other = {"kind": "sdk_other", "sha256": "c" * 64}
    assert host_pin.codex_binary_reasons([match, sdk_other]) == []
    assert host_pin.codex_binary_reasons([match, other]) == ["live_codex_binary_mismatch"]
    # A hashed row that does not say it matches counts as a mismatch, whatever else it says.
    for odd in (None, "true", 1):
        row = {"kind": "codex", "sha256": "a" * 64, "matches": odd}
        assert host_pin.codex_binary_reasons([match, row]) == ["live_codex_binary_mismatch"]
    assert host_pin.codex_binary_reasons([unhashed, sdk_other]) == ["live_codex_binary_unobserved"]
    assert host_pin.codex_binary_reasons([]) == ["live_codex_binary_unobserved"]


# --- only the transport starts the host -------------------------------------------
def test_only_the_live_transport_starts_agent_host_in_live_modules():
    builders = []
    for path in sorted(host_pin.PIN_FILE.parent.glob("ghcp_ahp_live*.py")):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, (ast.List, ast.Tuple)):
                words = [item.value for item in node.elts if isinstance(item, ast.Constant)]
                if any(words[i:i + 2] == ["agent", "host"] for i in range(len(words))):
                    builders.append(path.name)
    assert builders == ["ghcp_ahp_live_transport.py"]
