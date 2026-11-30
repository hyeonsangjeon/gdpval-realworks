"""Live workspace export with Foundry's rules; owned temporary files only, no host or model."""

import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess

import pytest

import ghcp_ahp_live_outputs as outputs
from ghcp_ahp_probe import Refused

STAGED = "reference_files/abc/input.xlsx"
INPUT = b"SYNTHETIC staged input\n"


@pytest.fixture(autouse=True)
def offline_only(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("outputs fixture attempted a real process or network")
    monkeypatch.setattr(subprocess, "Popen", forbidden)
    monkeypatch.setattr(socket, "create_connection", forbidden)


class Clock:
    def __init__(self, step=0.0):
        self.value, self.step = 0.0, step

    def __call__(self):
        self.value += self.step
        return self.value


class Transport:
    def __init__(self, synthetic=True, answer=None):
        self.synthetic, self.answer, self.holds = synthetic, answer, []

    def hold_outputs(self, *, binding, timeout):
        self.holds.append(binding)
        if self.answer is not None:
            return self.answer
        return {"binding": binding, "writers_stopped": True, "cleanup_held": True, "synthetic": self.synthetic}


def layout(tmp_path):
    state = tmp_path / "state"
    (state / "workspace" / "reference_files" / "abc").mkdir(parents=True, mode=0o700)
    (state / "tmp").mkdir(mode=0o700)
    (state / "workspace" / STAGED).write_bytes(INPUT)
    private = tmp_path / "private"
    private.mkdir(mode=0o700)
    return state, state / "workspace", private


def bound(tmp_path, **kwargs):
    state, work, private = layout(tmp_path)
    value = outputs.LiveOutputs(state, private / "outputs", {STAGED: hashlib.sha256(INPUT).hexdigest()},
                                synthetic=True, **kwargs)
    return value, state, work, private


def seal(value, transport=None):
    value.collect_and_seal(transport or Transport(), lambda text: text)
    return value.manifest()


def test_foundry_rules_collect_outputs_and_skip_litter_and_inputs(tmp_path):
    value, state, work, private = bound(tmp_path)
    (work / "report.pdf").write_bytes(b"%PDF-1.7 synthetic")
    (work / "charts").mkdir()
    (work / "charts" / "q1.png").write_bytes(b"PNG")
    (work / "notes:v2.md").write_text("renamed for NTFS")
    (work / ".hidden").write_text("hidden")
    (work / ".codex").mkdir()
    (work / ".codex" / "state.json").write_text("{}")
    (work / "__pycache__").mkdir()
    (work / "__pycache__" / "x.cpython-312.pyc").write_bytes(b"pyc")
    (work / "make.pyc").write_bytes(b"pyc")
    (work / "node_modules").mkdir()
    (work / "node_modules" / "x.js").write_text("js")
    (work / "elsewhere").mkdir()
    (work / "elsewhere" / "input.xlsx").write_text("same name as a staged input")
    (state / "tmp" / "scratch.bin").write_bytes(b"x" * 10)
    manifest = seal(value)
    names = {row["source_path"]: row for row in manifest["files"]}
    assert set(names) == {"report.pdf", "charts/q1.png", "notes:v2.md"}
    assert names["notes:v2.md"]["path"] == "notes_v2.md" and names["notes:v2.md"]["renamed"] is True
    copied = private / "outputs" / outputs.FILES_DIRECTORY
    assert (copied / "report.pdf").read_bytes() == b"%PDF-1.7 synthetic"
    assert names["report.pdf"]["sha256"] == hashlib.sha256(b"%PDF-1.7 synthetic").hexdigest()
    assert manifest["skipped"] == [] and manifest["inputs"]["unchanged"] == [STAGED]
    assert manifest["tmpdir"] == {"files": 1, "bytes": 10, "other_entries": 0, "complete": True}
    assert not (copied / "scratch.bin").exists()
    assert value.phase == "sealed" and value.summary()["files"] == 3


def test_a_symlink_and_a_socket_are_skipped_and_listed_not_fatal(tmp_path):
    value, state, work, private = bound(tmp_path)
    (work / "ok.txt").write_text("deliverable")
    os.symlink("/etc/hostname", work / "link.txt")
    server = socket.socket(socket.AF_UNIX)
    try:
        server.bind(str(work / "agent.sock"))
        os.mkfifo(work / "pipe")
        manifest = seal(value)
    finally:
        server.close()
    assert [row["source_path"] for row in manifest["files"]] == ["ok.txt"]
    skipped = {row["path"]: row["reason"] for row in manifest["skipped"]}
    assert skipped == {"link.txt": "symlink", "agent.sock": "special_file", "pipe": "special_file"}
    assert not (private / "outputs" / outputs.FILES_DIRECTORY / "link.txt").exists()


def test_three_hundred_files_are_all_collected(tmp_path):
    value, state, work, private = bound(tmp_path)
    (work / "parts").mkdir()
    for number in range(300):
        (work / "parts" / f"part-{number:03d}.csv").write_text(f"row,{number}\n")
    manifest = seal(value)
    assert len(manifest["files"]) == 300 and manifest["skipped"] == []


def test_a_modified_input_is_excluded_by_name_and_recorded(tmp_path):
    value, state, work, private = bound(tmp_path)
    (work / STAGED).write_bytes(b"the agent overwrote the input")
    (work / "answer.xlsx").write_bytes(b"new file")
    manifest = seal(value)
    assert [row["source_path"] for row in manifest["files"]] == ["answer.xlsx"]
    assert manifest["inputs"] == {"unchanged": [], "modified": [STAGED], "missing": []}


def test_a_deleted_input_is_recorded_missing(tmp_path):
    value, state, work, private = bound(tmp_path)
    (work / STAGED).unlink()
    (work / "out.txt").write_text("x")
    assert seal(value)["inputs"]["missing"] == [STAGED]


def test_oversize_and_hardlinked_files_are_skipped_and_listed(tmp_path, monkeypatch):
    monkeypatch.setattr(outputs, "MAX_FILE_BYTES", 8)
    value, state, work, private = bound(tmp_path)
    (work / "big.bin").write_bytes(b"x" * 9)
    (work / "small.bin").write_bytes(b"x" * 8)
    (work / "twin-a.txt").write_text("same inode")
    os.link(work / "twin-a.txt", work / "twin-b.txt")
    manifest = seal(value)
    assert [row["source_path"] for row in manifest["files"]] == ["small.bin"]
    assert {row["path"]: row["reason"] for row in manifest["skipped"]} == {
        "big.bin": "file_too_large", "twin-a.txt": "hardlink", "twin-b.txt": "hardlink"}


def test_files_past_the_seal_window_are_listed_not_copied(tmp_path):
    value, state, work, private = bound(tmp_path, clock=Clock(step=4.0))
    for number in range(12):
        (work / f"f{number:02d}.txt").write_text(str(number))
    manifest = seal(value)
    assert 0 < len(manifest["files"]) < 12
    late = [row for row in manifest["skipped"] if row["reason"] == "seal_window_exceeded"]
    assert len(manifest["files"]) + len(late) == 12 and manifest["seal_seconds"] == outputs.SEAL_SECONDS


def test_writers_must_be_held_with_the_exact_binding(tmp_path):
    value, state, work, private = bound(tmp_path)
    with pytest.raises(Refused, match="output_hold_refused"):
        value.collect_and_seal(Transport(answer={"binding": "x", "writers_stopped": True, "cleanup_held": True,
                                                 "synthetic": True}), lambda text: text)
    value2, *_ = bound(tmp_path / "second")
    with pytest.raises(Refused, match="output_hold_refused"):
        value2.collect_and_seal(Transport(synthetic=False), lambda text: text)
    with pytest.raises(Refused, match="output_hold_unavailable"):
        bound(tmp_path / "third")[0].collect_and_seal(object(), lambda text: text)


def test_a_failed_delete_is_a_warning_and_an_unstopped_host_is_refused(tmp_path, monkeypatch):
    value, state, work, private = bound(tmp_path)
    (work / "out.txt").write_text("x")
    seal(value)
    real = shutil.rmtree

    def flaky(path, *args, **kwargs):
        if Path(path).name == "workspace":
            raise PermissionError("synthetic")
        return real(path, *args, **kwargs)
    monkeypatch.setattr(shutil, "rmtree", flaky)
    assert value.after_termination(True) is True
    assert value.phase == "complete" and value.warnings == ["output_delete_failed:workspace"]
    assert value.deleted == ["tmpdir"]
    other, *_ = bound(tmp_path / "second")
    seal(other)
    assert other.after_termination(False) is False and other.error == "output_runtime_not_stopped"


def test_the_binding_refuses_a_spool_inside_the_state_and_a_bad_staged_map(tmp_path):
    state, work, private = layout(tmp_path)
    with pytest.raises(Refused, match="output_binding_refused"):
        outputs.LiveOutputs(state, state / "outputs", {})
    with pytest.raises(Refused, match="output_binding_refused"):
        outputs.LiveOutputs(state, private / "outputs", {STAGED: "not-a-sha"})


def test_the_manifest_is_bound_to_its_hash(tmp_path):
    value, state, work, private = bound(tmp_path)
    (work / "out.txt").write_text("x")
    seal(value)
    path = private / "outputs" / outputs.MANIFEST
    data = json.loads(path.read_text())
    data["files"] = []
    path.write_text(json.dumps(data))
    with pytest.raises(Refused, match="output_manifest_changed"):
        value.manifest()


def test_the_deliverable_rule_is_foundrys_own_method():
    from types import SimpleNamespace
    from core.codex_runner import CodexWorkspace
    staged = {STAGED, "input.xlsx"}
    names = ["report.pdf", "out/table.xlsx", ".hidden", "a/.git/config", "__pycache__/x.pyc", "x.pyc",
             "node_modules/p/index.js", "input.xlsx", STAGED, "copy/input.xlsx", "deep/a/b/c.txt", "ok.py",
             "reference_files/abc/other.xlsx"]
    foundry = CodexWorkspace.is_deliverable
    namespace = SimpleNamespace(staged_reference_names=tuple(sorted(staged)))
    assert [outputs.is_deliverable(name, staged) for name in names] == [foundry(namespace, Path(name)) for name in names]
    assert [name for name in names if outputs.is_deliverable(name, staged)] == [
        "report.pdf", "out/table.xlsx", "deep/a/b/c.txt", "ok.py", "reference_files/abc/other.xlsx"]
    assert "CodexWorkspace.is_deliverable" in outputs.__doc__
