"""exp044_ghcp_net5's private grading route: a private graded copy and a public copy without the withheld task.

The pre-publish check for third-party web content (2026-12-08) found it in one task's transcript, answer text and
files; the repository owner chose private grading on 2026-12-09. Fake captures and a fake hub, no network.
"""

import hashlib
import importlib
import json
import re
import sys
import warnings
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_ghcp_ahp_live_publish as fx  # noqa: E402

import ghcp_ahp_live_publish as publish  # noqa: E402

T_02AA, T_0112, T_2EA2, T_3BAA, T_0818 = publish.TASK_IDS
EXP044 = "exp044_ghcp_net5"
PUBLIC_REPO, PRIVATE_REPO = "HyeonSang/exp044_ghcp_net5", "HyeonSang/exp044_ghcp_net5_private"
TOKEN = {"HF_TOKEN": "fake-test-token"}
#: Bytes that stand for the withheld task's third-party content: none may reach the public copy.
MARKER = b"THIRDPARTY-MARKER"
WITHHELD_FILES = {"listing photo 1.jpg": b"JPEG-" + MARKER + b"-PHOTO",
                  "Acquisition Package.docx": b"PK-" + MARKER + b"-DOCX"}
#: The pin as shipped, read before the fixture below turns it off.
SHIPPED_PIN = publish.EXP044_PRIVATE_GRADING["audited_manifest_sha256"]


@pytest.fixture(autouse=True)
def unpinned_exp044(monkeypatch):
    """Fixture captures are not the audited exp044 build: its manifest pin is off here (tested on its own)."""
    monkeypatch.setitem(publish.EXP044_PRIVATE_GRADING, "audited_manifest_sha256", None)


@pytest.fixture
def runs(tmp_path):
    root = tmp_path / "runs"
    root.mkdir()
    return root


@pytest.fixture
def hub(tmp_path):
    return fx.FakeHub(tmp_path)


@pytest.fixture
def downloader(hub, monkeypatch):
    module = publish._downloader()
    monkeypatch.setattr(module, "hf_hub_download", hub.download)
    monkeypatch.setattr(module, "snapshot_download", hub.snapshot)
    for name in publish.TOKEN_ENV:
        monkeypatch.delenv(name, raising=False)
    return module


def five(runs, run_id="300"):
    """exp044's five tasks; the withheld task has files, answer text and a transcript with the marker."""
    fx.add_run(runs, run_id)
    for task in publish.TASK_IDS:
        if task == T_0818:
            fx.add_pinned(runs, run_id, task, files=WITHHELD_FILES,
                          text="Listing contact: " + MARKER.decode() + "-NAME.\n",
                          wire=[{"type": "toolCallComplete", "result": MARKER.decode() + "-PAGE <html>"}])
        else:
            fx.add_pinned(runs, run_id, task)


def build(runs, tmp_path, hub):
    five(runs)
    return fx.build_profile(runs, tmp_path, hub, EXP044)


def upload_graded(tmp_path, hub):
    return publish.upload(tmp_path / "build", tmp_path / "upload.json", token="fake-test-token", hub=hub.hub())


def verify_graded(tmp_path, hub, downloader, monkeypatch, environ=TOKEN, output="verify"):
    for name, value in environ.items():
        monkeypatch.setenv(name, value)  # the grader's downloader reads the token from the environment
    return publish.verify(tmp_path / "build", tmp_path / "upload.json", tmp_path / output, environ=environ,
                          snapshot=hub.snapshot, downloader=downloader, hub=hub.hub())


def upload_public(tmp_path, hub, after="verify/verify.json"):
    return publish.upload(tmp_path / "build", tmp_path / "upload-public.json", token="fake-test-token",
                          hub=hub.hub(), public_after=tmp_path / after)


def verify_public(tmp_path, hub, environ=fx.NO_TOKEN):
    return publish.verify(tmp_path / "build", tmp_path / "upload-public.json", tmp_path / "verify-public",
                          environ=environ, snapshot=hub.snapshot, hub=hub.hub())


def _tree(root):
    return {path.relative_to(root).as_posix(): path.read_bytes() for path in sorted(root.rglob("*")) if path.is_file()}


# --- the profile ---------------------------------------------------------------------------------------------
def test_only_exp044_has_the_private_route_and_it_withholds_task_0818571f():
    route = publish.PROFILES[EXP044]["private_grading"]
    assert route is publish.EXP044_PRIVATE_GRADING
    assert route["repo_id"] == PRIVATE_REPO and route["authorized_on"] == "2026-12-09"
    assert list(route["withheld"]) == [T_0818] == ["0818571f-5ff7-4d39-9d2c-ced5ae44299e"]
    assert publish.PROFILES[EXP044]["repo_id"] == PUBLIC_REPO
    assert [name for name, profile in publish.PROFILES.items() if publish.private_grading(profile)] == [EXP044]
    assert publish.graded_repo(publish.profile_of(EXP044)) == PRIVATE_REPO
    for other in ("exp043_ghcp_fixed5", "exp045_ghcp_off5", "exp046_ghcp_net5b"):
        assert publish.graded_repo(publish.profile_of(other)) == publish.PROFILES[other]["repo_id"]


@pytest.mark.parametrize("experiment, printed", [(EXP044, "true"), ("exp045_ghcp_off5", "false"),
                                                 ("exp046_ghcp_net5b", "false"), ("exp043_ghcp_fixed5", "false")])
def test_cli_route_prints_true_only_for_a_private_route(capsys, experiment, printed):
    assert publish.main(["route", "--experiment", experiment]) == 0
    assert capsys.readouterr().out == printed + "\n"


# --- build ---------------------------------------------------------------------------------------------------
def test_build_writes_the_graded_copy_as_recorded_and_a_public_copy_without_the_withheld_task(runs, tmp_path, hub):
    record = build(runs, tmp_path, hub)
    assert record["repo_id"] == PRIVATE_REPO
    assert record["public"]["repo_id"] == PUBLIC_REPO and record["public"]["withheld"] == [T_0818]
    graded, public = _tree(tmp_path / "build/dataset"), _tree(tmp_path / "build/public")
    payload = json.loads(graded[publish.MANIFEST])
    assert payload["source"] == PRIVATE_REPO and [row["status"] for row in payload["results"]] == ["success"] * 5
    rows = {row["task_id"]: row for row in payload["results"]}
    assert rows[T_0818]["deliverable_files"] == sorted(f"deliverable_files/{T_0818}/{name}" for name in WITHHELD_FILES)
    assert MARKER in graded[f"transcripts/{T_0818}.json"]
    # The public copy: no grader manifest, nothing of the withheld task, every other file byte for byte.
    assert publish.MANIFEST not in public
    assert {publish.PUBLIC_MANIFEST, publish.WITHHELD, publish.README} <= set(public)
    assert not [path for path in public if T_0818 in path]
    assert not [path for path, raw in public.items() if MARKER in raw]
    others = {path for path in graded if path.startswith(("deliverable_files/", "transcripts/")) and T_0818 not in path}
    assert others and {path: public[path] for path in others} == {path: graded[path] for path in others}
    assert set(public) == others | {publish.PUBLIC_MANIFEST, publish.WITHHELD, publish.README}
    listed = {item["path"]: item for item in record["public"]["files"]}
    assert set(listed) == set(public)
    assert all(listed[path]["sha256"] == hashlib.sha256(raw).hexdigest() for path, raw in public.items())


def test_the_public_rows_keep_status_run_and_tokens_but_not_the_withheld_answer_or_files(runs, tmp_path, hub):
    build(runs, tmp_path, hub)
    graded = json.loads((tmp_path / "build/dataset" / publish.MANIFEST).read_bytes())
    public = json.loads((tmp_path / "build/public" / publish.PUBLIC_MANIFEST).read_bytes())
    assert {key: value for key, value in public.items() if key not in ("source", "results")} == {
        key: value for key, value in graded.items() if key not in ("source", "results")}
    assert public["source"] == PUBLIC_REPO
    for before, after in zip(graded["results"], public["results"]):
        if before["task_id"] != T_0818:
            assert after == before
            continue
        assert after == {**before, "content": None, "deliverable_text": "", "deliverable_files": [],
                         "transcript_file": None, "withheld": True}
        assert after["status"] == "success" and after["live_capture"]["run_id"] == "300"
        assert after["ghcp_reported_tokens"] == before["ghcp_reported_tokens"]


def test_withheld_json_lists_every_withheld_file_and_the_graded_row_by_sha256(runs, tmp_path, hub):
    build(runs, tmp_path, hub)
    dataset = tmp_path / "build/dataset"
    manifest = (dataset / publish.MANIFEST).read_bytes()
    value = json.loads((tmp_path / "build/public" / publish.WITHHELD).read_bytes())
    row = next(row for row in json.loads(manifest)["results"] if row["task_id"] == T_0818)
    paths = [*row["deliverable_files"], row["transcript_file"]]
    assert value == {
        "schema": publish.WITHHELD_SCHEMA, "experiment_id": EXP044, "graded_repo_id": PRIVATE_REPO,
        "graded_manifest_sha256": hashlib.sha256(manifest).hexdigest(),
        "tasks": [{"task_id": T_0818, "reason": publish.EXP044_PRIVATE_GRADING["withheld"][T_0818],
                   "status": "success", "row_sha256": hashlib.sha256(publish._encoded(row)).hexdigest(),
                   "files": [{"sha256": hashlib.sha256((dataset / path).read_bytes()).hexdigest(),
                              "bytes": (dataset / path).stat().st_size} for path in sorted(paths)]}]}
    # No file name: the agent named its files, and a name can carry an address.
    raw = (tmp_path / "build/public" / publish.WITHHELD).read_bytes()
    assert not [path for path in paths if path.encode() in raw or Path(path).name.encode() in raw]


def _relist(tmp_path, **public_changes):
    """build.json with its public listing and manifest hash recomputed from the public tree as it now is."""
    path = tmp_path / "build/build.json"
    record = json.loads(path.read_bytes())
    tree = tmp_path / "build/public"
    record["public"] = {**record["public"], "files": publish._listing(tree),
                        "manifest_sha256": hashlib.sha256((tree / publish.PUBLIC_MANIFEST).read_bytes()).hexdigest(),
                        **public_changes}
    path.write_bytes(publish._encoded(record))


def test_a_withheld_file_listed_in_build_json_is_still_refused(runs, tmp_path, hub):
    """build.json is not the authority on what is withheld: the profile is."""
    build(runs, tmp_path, hub)
    name = f"deliverable_files/{T_0818}/Acquisition Package.docx"
    target = tmp_path / "build/public" / name
    target.parent.mkdir(parents=True)
    target.write_bytes((tmp_path / "build/dataset" / name).read_bytes())
    _relist(tmp_path, withheld=[])
    calls = len(hub.calls)
    for copy in ("graded", "public"):
        with pytest.raises(publish.Refused, match="live_publish_build_changed"):
            publish.load_build(tmp_path / "build", copy=copy)
    with pytest.raises(publish.Refused, match="live_publish_build_changed"):
        upload_graded(tmp_path, hub)
    assert len(hub.calls) == calls and PRIVATE_REPO not in hub.repos


@pytest.mark.parametrize("change", ["answer_text", "extra_file", "dropped_row_file", "withheld_names", "card",
                                    "withheld_reason", "swapped_kept_files"])
def test_a_public_copy_that_is_not_the_graded_copy_minus_the_withheld_task_is_refused(runs, tmp_path, hub, change):
    build(runs, tmp_path, hub)
    public = tmp_path / "build/public"
    manifest = json.loads((public / publish.PUBLIC_MANIFEST).read_bytes())
    if change == "answer_text":
        for row in manifest["results"]:
            if row["task_id"] == T_0818:
                row["deliverable_text"] = "Listing contact: " + MARKER.decode()
        (public / publish.PUBLIC_MANIFEST).write_bytes(publish._encoded(manifest))
    elif change == "extra_file":
        (public / "notes.txt").write_bytes(b"x")
    elif change == "dropped_row_file":
        kept = next(row for row in manifest["results"] if row["deliverable_files"])
        (public / kept["deliverable_files"][0]).unlink()
    elif change == "withheld_names":
        listed = json.loads((public / publish.WITHHELD).read_bytes())
        listed["tasks"][0]["files"][0]["path"] = "deliverable_files/x/name.jpg"
        (public / publish.WITHHELD).write_bytes(publish._encoded(listed))
    elif change == "withheld_reason":
        listed = json.loads((public / publish.WITHHELD).read_bytes())
        listed["tasks"][0]["reason"] = "a shorter reason"
        (public / publish.WITHHELD).write_bytes(publish._encoded(listed))
    elif change == "card":
        with (public / publish.README).open("ab") as card:
            card.write(b"\nOne more line.\n")
    else:
        kept = sorted(path for path in _tree(public) if path.startswith("deliverable_files/"))
        first, second = kept[0], next(path for path in kept if (public / path).read_bytes() != (public / kept[0]).read_bytes())
        raw = (public / first).read_bytes()
        (public / first).write_bytes((public / second).read_bytes())
        (public / second).write_bytes(raw)
    _relist(tmp_path)
    with pytest.raises(publish.Refused, match="live_publish_build_changed"):
        publish.load_build(tmp_path / "build", copy="public")


def test_retained_json_is_build_json_without_the_withheld_file_names(runs, tmp_path, hub):
    record = build(runs, tmp_path, hub)
    retained = json.loads((tmp_path / "build" / publish.RETAINED).read_bytes())
    raw = (tmp_path / "build" / publish.RETAINED).read_bytes()
    assert {key: value for key, value in retained.items() if key != "files"} == \
        {key: value for key, value in record.items() if key != "files"}
    hidden = [item for item in record["files"] if item["path"].startswith(f"deliverable_files/{T_0818}/")
              or item["path"] == f"transcripts/{T_0818}.json"]
    assert len(hidden) == len(WITHHELD_FILES) + 1
    for item in hidden:
        assert item["path"].encode() not in raw or item["path"] == f"transcripts/{T_0818}.json"
        assert item["path"].startswith("transcripts/") or Path(item["path"]).name.encode() not in raw
        assert {"withheld_task": T_0818, "sha256": item["sha256"], "bytes": item["bytes"]} in retained["files"]
    assert [item for item in retained["files"] if "path" in item] == \
        [item for item in record["files"] if item not in hidden]


def test_retained_json_equals_build_json_without_a_private_route(runs, tmp_path, hub):
    fx.add_run(runs, "300")
    for task in publish.TASK_IDS:
        fx.add_pinned(runs, "300", task, network="disabled")
    fx.build_profile(runs, tmp_path, hub, "exp045_ghcp_off5")
    assert (tmp_path / "build" / publish.RETAINED).read_bytes() == (tmp_path / "build/build.json").read_bytes()


def test_both_cards_say_which_copy_they_are(runs, tmp_path, hub):
    build(runs, tmp_path, hub)
    graded = (tmp_path / "build/dataset" / publish.README).read_text(encoding="utf-8")
    public = (tmp_path / "build/public" / publish.README).read_text(encoding="utf-8")
    assert "## Private grading copy" in graded and "## Withheld from this public copy" not in graded
    assert f"The public dataset {PUBLIC_REPO} holds the same rows" in graded and f"`{T_0818}`" in graded
    assert "## Withheld from this public copy" in public and "## Private grading copy" not in public
    assert f"- `{T_0818}`: {publish.EXP044_PRIVATE_GRADING['withheld'][T_0818]}." in public
    assert f"The grade was computed from the private dataset {PRIVATE_REPO}" in public
    assert f"| withheld ({len(WITHHELD_FILES)}) |" in public and "step2_inference_results.public.json" in public
    for text in (graded, public):
        assert "on 2026-12-09, after the pre-publish check for third-party web content." in text
        assert text.startswith("---\nviewer: false\n---\n\n# exp044_ghcp_net5\n")
        assert publish.CANARY in text


def test_a_changed_public_copy_refuses_every_upload(runs, tmp_path, hub):
    build(runs, tmp_path, hub)
    calls = len(hub.calls)
    (tmp_path / "build/public" / publish.WITHHELD).write_text("{}")
    with pytest.raises(publish.Refused, match="live_publish_build_changed"):
        upload_graded(tmp_path, hub)
    assert len(hub.calls) == calls


@pytest.mark.parametrize("extra", ["public", "dataset"])
def test_a_grader_manifest_or_a_withheld_file_added_to_the_public_copy_is_refused(runs, tmp_path, hub, extra):
    record = build(runs, tmp_path, hub)
    name = publish.MANIFEST if extra == "public" else f"deliverable_files/{T_0818}/listing photo 1.jpg"
    path = tmp_path / "build/public" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"x")
    with pytest.raises(publish.Refused, match="live_publish_build_changed"):
        publish.load_build(tmp_path / "build", copy="public")
    assert record["public"]["withheld"] == [T_0818]


# --- upload and verify ---------------------------------------------------------------------------------------
def test_private_then_public_upload_and_verify(runs, tmp_path, hub, downloader, monkeypatch):
    build(runs, tmp_path, hub)
    built = len(hub.calls)  # published-run-ids read the other datasets anonymously
    graded = upload_graded(tmp_path, hub)
    assert graded["repo_id"] == PRIVATE_REPO and graded["target"] == "graded" and graded["private"] is True
    assert ("create_repo", PRIVATE_REPO, True, False) in hub.calls and hub.repos[PRIVATE_REPO]["private"] is True
    assert PUBLIC_REPO not in hub.repos
    assert hub.commits[-1][1] == "Publish exp044_ghcp_net5: GHCP live fixed-five inference (private graded copy)"
    assert set(hub.head(PRIVATE_REPO)[1]) == {".gitattributes", *_tree(tmp_path / "build/dataset")}
    # The graded copy is checked with the token, after an anonymous read is refused.
    result = verify_graded(tmp_path, hub, downloader, monkeypatch)
    assert (result["repo_id"], result["revision"], result["target"], result["private"], result["anonymous"]) == (
        PRIVATE_REPO, graded["revision"], "graded", True, False)
    assert result["build_sha256"] == graded["build_sha256"]
    assert [task["status"] for task in result["tasks"]] == ["success"] * 5
    assert ("init", False) in hub.calls
    # Every read of the private dataset (this check's and the grader downloader's) carries the token.
    reads = [call for call in hub.calls[built:] if call[0] in ("snapshot", "download")]
    assert reads and {(call[1], call[-1]) for call in reads} == {(PRIVATE_REPO, "fake-test-token")}
    assert reads[0] == ("snapshot", PRIVATE_REPO, graded["revision"], "fake-test-token")
    loaded = json.loads((tmp_path / "verify/grader/workspace" / publish.MANIFEST).read_text())
    assert loaded["source_repo_id"] == PRIVATE_REPO and loaded["source"] == PRIVATE_REPO
    assert publish._step8_reload(tmp_path / "verify/grader", graded["revision"], repo_id=PRIVATE_REPO,
                                 experiment=EXP044)["experiment_id"] == EXP044
    with pytest.raises(publish.Refused, match="live_publish_verify_identity_mismatch"):
        publish._step8_reload(tmp_path / "verify/grader", graded["revision"], repo_id=PUBLIC_REPO, experiment=EXP044)
    # Then the public copy, which records the graded revision, checked anonymously.
    monkeypatch.delenv("HF_TOKEN")
    public = upload_public(tmp_path, hub)
    assert (public["repo_id"], public["target"], public["private"], public["graded_revision"]) == (
        PUBLIC_REPO, "public", False, graded["revision"])
    assert ("create_repo", PUBLIC_REPO, False, False) in hub.calls and hub.repos[PUBLIC_REPO]["private"] is False
    repo, message, description = hub.commits[-1]
    assert repo == PUBLIC_REPO and message == "Publish exp044_ghcp_net5: GHCP live fixed-five inference (public copy)"
    assert f"graded-copy: {PRIVATE_REPO}@{graded['revision']}" in description
    checked = verify_public(tmp_path, hub)
    assert (checked["repo_id"], checked["revision"], checked["target"], checked["anonymous"], checked["withheld"]) == (
        PUBLIC_REPO, public["revision"], "public", True, [T_0818])
    assert hub.calls[-1] == ("snapshot", PUBLIC_REPO, public["revision"], False)
    remote = hub.head(PUBLIC_REPO)[1]
    assert publish.MANIFEST not in remote and not [path for path, raw in remote.items() if MARKER in raw]
    # Anonymous reads of the private dataset fail, as on the hub; the public copy cannot be graded by mistake.
    with pytest.raises(fx.RepositoryNotFoundError):
        hub.download(repo_id=PRIVATE_REPO, repo_type="dataset", filename=publish.MANIFEST, revision="main")
    with pytest.raises(Exception):
        downloader._download_or_reconstruct_inference(EXP044, PUBLIC_REPO, public["revision"],
                                                      tmp_path / "public-grade.json",
                                                      allow_legacy_missing_provenance=True)


def test_other_publishes_read_exp044_run_ids_from_its_public_copy(runs, tmp_path, hub, downloader, monkeypatch):
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    # Before the public copy exists, exp044 shows nothing (the private dataset is not readable anonymously).
    before = publish.published_run_ids("exp046_ghcp_net5b", downloader=hub.download, environ=fx.NO_TOKEN)
    assert {item["experiment_id"]: item["found"] for item in before["datasets"]}[EXP044] is False
    verify_graded(tmp_path, hub, downloader, monkeypatch)
    monkeypatch.delenv("HF_TOKEN")
    upload_public(tmp_path, hub)
    after = publish.published_run_ids("exp046_ghcp_net5b", downloader=hub.download, environ=fx.NO_TOKEN)
    entry = next(item for item in after["datasets"] if item["experiment_id"] == EXP044)
    assert entry == {"experiment_id": EXP044, "repo_id": PUBLIC_REPO, "found": True, "run_ids": ["300"]}
    assert ("download", PUBLIC_REPO, publish.PUBLIC_MANIFEST, "main", False) in hub.calls
    # So exp046 cannot reuse exp044's run.
    path = tmp_path / "exp046-published.json"
    path.write_text(json.dumps(after))
    with pytest.raises(publish.Refused, match="live_publish_run_id_already_published"):
        publish.build(runs, ["300"], tmp_path / "exp046", experiment="exp046_ghcp_net5b", published_run_ids=path)


def test_the_private_copy_refuses_an_existing_public_dataset(runs, tmp_path, hub):
    build(runs, tmp_path, hub)
    hub.seed(PRIVATE_REPO, private=False)
    with pytest.raises(publish.Refused, match="live_publish_repo_not_private"):
        upload_graded(tmp_path, hub)
    assert not hub.commits and not (tmp_path / "upload.json").exists()


def test_the_public_copy_refuses_an_existing_private_dataset(runs, tmp_path, hub, downloader, monkeypatch):
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    verify_graded(tmp_path, hub, downloader, monkeypatch)
    hub.seed(PUBLIC_REPO, private=True)
    with pytest.raises(publish.Refused, match="live_publish_repo_private"):
        upload_public(tmp_path, hub)


def test_the_private_check_needs_the_token_and_an_unreadable_dataset(runs, tmp_path, hub, downloader, monkeypatch):
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    calls = len(hub.calls)
    with pytest.raises(publish.Refused, match="live_publish_verify_token_missing"):
        publish.verify(tmp_path / "build", tmp_path / "upload.json", tmp_path / "none", environ=fx.NO_TOKEN,
                       snapshot=hub.snapshot, downloader=downloader, hub=hub.hub())
    assert len(hub.calls) == calls and not (tmp_path / "none").exists()
    hub.repos[PRIVATE_REPO]["private"] = False  # someone made it public
    with pytest.raises(publish.Refused, match="live_publish_verify_private_readable"):
        verify_graded(tmp_path, hub, downloader, monkeypatch)
    assert not any(call[0] == "snapshot" for call in hub.calls)


@pytest.mark.parametrize("edit", [
    lambda value: value.update(private=False),
    lambda value: value.update(target="public"),
    lambda value: value.update(build_sha256="0" * 64),
    lambda value: value.update(repo_id=PUBLIC_REPO),
    lambda value: value.update(revision="main")])
def test_the_public_upload_needs_this_builds_private_check(runs, tmp_path, hub, downloader, monkeypatch, edit):
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    verify_graded(tmp_path, hub, downloader, monkeypatch)
    value = json.loads((tmp_path / "verify/verify.json").read_text())
    edit(value)
    (tmp_path / "edited.json").write_text(json.dumps(value))
    with pytest.raises(publish.Refused, match="live_publish_graded_verify_refused"):
        upload_public(tmp_path, hub, after="edited.json")
    assert PUBLIC_REPO not in hub.repos


@pytest.mark.parametrize("change", ["made_public", "new_commit"])
def test_the_public_upload_needs_the_private_copy_unchanged_since_its_check(runs, tmp_path, hub, downloader,
                                                                          monkeypatch, change):
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    verify_graded(tmp_path, hub, downloader, monkeypatch)
    if change == "made_public":
        hub.repos[PRIVATE_REPO]["private"] = False
    else:
        hub._commit(PRIVATE_REPO, {**hub.head(PRIVATE_REPO)[1], "extra.txt": b"x"})
    with pytest.raises(publish.Refused, match="live_publish_graded_copy_changed"):
        upload_public(tmp_path, hub)
    assert PUBLIC_REPO not in hub.repos


def test_a_public_route_build_has_no_public_copy(runs, tmp_path, hub):
    fx.pinned_five(runs, network="disabled")
    fx.build_profile(runs, tmp_path, hub, "exp045_ghcp_off5")
    assert not (tmp_path / "build/public").exists()
    record = json.loads((tmp_path / "build/build.json").read_text())
    assert "public" not in record and record["repo_id"] == "HyeonSang/exp045_ghcp_off5"
    (tmp_path / "receipt.json").write_text("{}")
    with pytest.raises(publish.Refused, match="live_publish_public_copy_refused"):
        publish.upload(tmp_path / "build", tmp_path / "upload.json", token="fake-test-token", hub=hub.hub(),
                       public_after=tmp_path / "receipt.json")
    with pytest.raises(publish.Refused, match="live_publish_public_copy_refused"):
        publish.load_build(tmp_path / "build", copy="public")
    uploaded = publish.upload(tmp_path / "build", tmp_path / "upload.json", token="fake-test-token", hub=hub.hub())
    assert (uploaded["target"], uploaded["private"]) == ("graded", False)
    assert ("create_repo", "HyeonSang/exp045_ghcp_off5", False, False) in hub.calls
    # One upload session, and no look at any other dataset.
    assert not [call for call in hub.calls if call[0] == "preupload"]
    assert {call[1] for call in hub.calls if call[0] == "repo_info"} == {"HyeonSang/exp045_ghcp_off5"}


def test_the_public_check_is_anonymous_and_refuses_a_changed_copy(runs, tmp_path, hub, downloader, monkeypatch):
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    verify_graded(tmp_path, hub, downloader, monkeypatch)
    monkeypatch.delenv("HF_TOKEN")
    upload_public(tmp_path, hub)
    with pytest.raises(publish.Refused, match="live_publish_verify_not_anonymous"):
        verify_public(tmp_path, hub, environ={**fx.NO_TOKEN, **TOKEN})
    files = dict(hub.head(PUBLIC_REPO)[1])
    files[f"deliverable_files/{T_0818}/listing photo 1.jpg"] = WITHHELD_FILES["listing photo 1.jpg"]
    hub._commit(PUBLIC_REPO, files)
    receipt = json.loads((tmp_path / "upload-public.json").read_text())
    receipt["revision"] = hub.head(PUBLIC_REPO)[0]
    (tmp_path / "upload-public.json").unlink()
    (tmp_path / "upload-public.json").write_text(json.dumps(receipt))
    with pytest.raises(publish.Refused, match="live_publish_verify_file_set_mismatch"):
        verify_public(tmp_path, hub)


def test_cli_publishes_both_copies_in_workflow_order(runs, tmp_path, hub, downloader, monkeypatch, capsys):
    build(runs, tmp_path, hub)
    monkeypatch.setitem(publish.upload.__kwdefaults__, "hub", hub.hub())
    monkeypatch.setitem(publish.verify.__kwdefaults__, "hub", hub.hub())
    monkeypatch.setattr(publish, "_snapshot", lambda: hub.snapshot)
    monkeypatch.setattr(publish, "_downloader", lambda: downloader)
    root = tmp_path
    monkeypatch.setenv("HF_TOKEN", "fake-test-token")
    assert publish.main(["upload", "--build", str(root / "build"), "--receipt", str(root / "upload.json")]) == 0
    first = json.loads(capsys.readouterr().out)
    assert (first["repo_id"], first["target"], first["private"]) == (PRIVATE_REPO, "graded", True)
    assert publish.main(["verify", "--build", str(root / "build"), "--upload-receipt", str(root / "upload.json"),
                         "--output", str(root / "verify")]) == 0
    assert json.loads(capsys.readouterr().out) == {"status": "verified", "repo_id": PRIVATE_REPO,
                                                   "revision": first["revision"], "target": "graded",
                                                   "private": True}
    assert publish.main(["upload", "--build", str(root / "build"), "--public-after", str(root / "verify/verify.json"),
                         "--receipt", str(root / "upload-public.json")]) == 0
    second = json.loads(capsys.readouterr().out)
    assert (second["repo_id"], second["target"], second["private"]) == (PUBLIC_REPO, "public", False)
    monkeypatch.delenv("HF_TOKEN")
    monkeypatch.setenv("HF_HUB_DISABLE_IMPLICIT_TOKEN", "1")
    assert publish.main(["verify", "--build", str(root / "build"), "--upload-receipt",
                         str(root / "upload-public.json"), "--output", str(root / "verify-public")]) == 0
    assert json.loads(capsys.readouterr().out) == {"status": "verified", "repo_id": PUBLIC_REPO,
                                                   "revision": second["revision"], "target": "public",
                                                   "private": False}
    assert "fake-test-token" not in json.dumps([first, second])


# --- review follow-ups: what the public job log, the hub's storage and the hub's state can expose ---------------
def test_every_hub_call_runs_without_progress_bars_or_warnings(runs, tmp_path, hub, downloader, monkeypatch):
    """Progress bars and retry warnings print repository paths; the job log is public."""
    from huggingface_hub.utils import enable_progress_bars
    from huggingface_hub.utils import logging as hub_logging
    # The environment variable would win over the code under test: take it out of play.
    monkeypatch.setattr(importlib.import_module("huggingface_hub.utils.tqdm"), "HF_HUB_DISABLE_PROGRESS_BARS", None)
    level = hub_logging.get_verbosity()
    try:
        build(runs, tmp_path, hub)
        steps = [lambda: upload_graded(tmp_path, hub),
                 lambda: verify_graded(tmp_path, hub, downloader, monkeypatch),
                 lambda: (monkeypatch.delenv("HF_TOKEN"), upload_public(tmp_path, hub)),
                 lambda: verify_public(tmp_path, hub),
                 lambda: publish.published_run_ids("exp046_ghcp_net5b", downloader=hub.download,
                                                   environ=fx.NO_TOKEN)]
        for step in steps:
            enable_progress_bars()
            hub_logging.set_verbosity_info()
            step()
        calls = {call for call, _, _ in hub.quiet}
        assert {"preupload", "create_commit", "snapshot", "download"} <= calls
        assert [entry for entry in hub.quiet if entry[1:] != (True, True)] == []
    finally:
        enable_progress_bars()
        hub_logging.set_verbosity(level)


def test_the_hub_client_refuses_to_run_when_progress_bars_cannot_be_turned_off(monkeypatch):
    from huggingface_hub.utils import enable_progress_bars
    tqdm = importlib.import_module("huggingface_hub.utils.tqdm")
    monkeypatch.setattr(tqdm, "HF_HUB_DISABLE_PROGRESS_BARS", False)  # HF_HUB_DISABLE_PROGRESS_BARS=0
    try:
        enable_progress_bars()
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            with pytest.raises(publish.Refused, match="live_publish_progress_bars_on"):
                publish._quiet_hub()
    finally:
        monkeypatch.setattr(tqdm, "HF_HUB_DISABLE_PROGRESS_BARS", None)
        enable_progress_bars()


def test_the_graded_upload_sends_the_files_the_public_copy_shares_in_their_own_session(runs, tmp_path, hub,
                                                                                       downloader, monkeypatch):
    """The hub stores large files in chunk containers that one upload session fills: the public copy, which reuses
    the shared files' chunks, must point only at containers that hold nothing of a withheld task."""
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    graded, public = _tree(tmp_path / "build/dataset"), _tree(tmp_path / "build/public")
    shared = sorted(path for path in graded if path in public and graded[path] == public[path])
    assert shared and not [path for path in shared if T_0818 in path]
    sessions = [call for call in hub.calls if call[0] == "preupload"]
    assert sessions == [("preupload", PRIVATE_REPO, tuple(shared)),
                        ("preupload", PRIVATE_REPO, tuple(sorted(set(graded) - set(shared))))]
    names = [call[0] for call in hub.calls]
    assert names.index("create_commit") > len(names) - 1 - names[::-1].index("preupload")
    assert set(hub.head(PRIVATE_REPO)[1]) == {".gitattributes", *graded}
    # The public copy's upload is its own session; no extra preupload there.
    verify_graded(tmp_path, hub, downloader, monkeypatch)
    monkeypatch.delenv("HF_TOKEN")
    upload_public(tmp_path, hub)
    assert [call for call in hub.calls if call[0] == "preupload"] == sessions


@pytest.mark.parametrize("state", ["holds_files", "private"])
def test_the_private_copy_is_not_written_while_the_public_dataset_is_unusable(runs, tmp_path, hub, state):
    """A refusal at the public step after the private copy exists would leave a private copy that blocks every
    new dispatch: the public dataset is checked first."""
    build(runs, tmp_path, hub)
    if state == "holds_files":
        hub.seed(PUBLIC_REPO, {"data.csv": b"x"})
    else:
        hub.seed(PUBLIC_REPO, private=True)
    with pytest.raises(publish.Refused, match="live_publish_public_target_refused"):
        upload_graded(tmp_path, hub)
    assert PRIVATE_REPO not in hub.repos and not hub.commits and not (tmp_path / "upload.json").exists()


def test_an_empty_public_dataset_does_not_stop_either_copy(runs, tmp_path, hub, downloader, monkeypatch):
    build(runs, tmp_path, hub)
    hub.seed(PUBLIC_REPO)
    assert upload_graded(tmp_path, hub)["repo_id"] == PRIVATE_REPO
    verify_graded(tmp_path, hub, downloader, monkeypatch)
    monkeypatch.delenv("HF_TOKEN")
    public = upload_public(tmp_path, hub)
    assert (public["repo_id"], public["created"]) == (PUBLIC_REPO, False)
    assert verify_public(tmp_path, hub)["revision"] == public["revision"]


@pytest.mark.parametrize("change", ["exp044_without_public", "exp045_with_public", "public_repo_renamed"])
def test_build_json_cannot_add_drop_or_redirect_the_route(runs, tmp_path, hub, change):
    """Whether a build has a public copy, and where it goes, comes from the profile."""
    if change == "exp045_with_public":
        fx.pinned_five(runs, network="disabled")
        fx.build_profile(runs, tmp_path, hub, "exp045_ghcp_off5")
    else:
        build(runs, tmp_path, hub)
    path = tmp_path / "build/build.json"
    record = json.loads(path.read_bytes())
    if change == "exp044_without_public":
        record.pop("public")
    elif change == "exp045_with_public":
        record["public"] = {"repo_id": "HyeonSang/exp045_ghcp_off5", "files": [], "withheld": []}
    else:
        record["public"]["repo_id"] = "HyeonSang/exp044_ghcp_net5_copy"
    path.write_bytes(publish._encoded(record))
    calls = len(hub.calls)
    with pytest.raises(publish.Refused, match="live_publish_build_refused"):
        publish.load_build(tmp_path / "build")
    with pytest.raises(publish.Refused, match="live_publish_build_refused"):
        upload_graded(tmp_path, hub)
    assert len(hub.calls) == calls and not hub.commits


def test_the_shipped_pin_is_the_audited_builds_manifest_sha256():
    assert re.fullmatch(r"[0-9a-f]{64}", SHIPPED_PIN)
    assert publish.EXP044_PRIVATE_GRADING.keys() == {"repo_id", "authorized_on", "audited_manifest_sha256", "withheld"}


def test_only_the_audited_build_is_built(runs, tmp_path, hub, monkeypatch):
    five(runs)
    monkeypatch.setitem(publish.EXP044_PRIVATE_GRADING, "audited_manifest_sha256", "0" * 64)
    with pytest.raises(publish.Refused, match="live_publish_audited_build_mismatch"):
        fx.build_profile(runs, tmp_path, hub, EXP044)
    assert not (tmp_path / "build").exists()
    monkeypatch.setitem(publish.EXP044_PRIVATE_GRADING, "audited_manifest_sha256", None)
    fx.build_profile(runs, tmp_path, hub, EXP044, output="unpinned")
    audited = hashlib.sha256((tmp_path / "unpinned/dataset" / publish.MANIFEST).read_bytes()).hexdigest()
    monkeypatch.setitem(publish.EXP044_PRIVATE_GRADING, "audited_manifest_sha256", audited)
    record = fx.build_profile(runs, tmp_path, hub, EXP044, output="pinned")
    assert record["manifest_sha256"] == audited
    assert (tmp_path / "pinned/build.json").read_bytes() == (tmp_path / "unpinned/build.json").read_bytes()


def test_a_withheld_task_outside_the_five_is_refused(runs, tmp_path, hub, monkeypatch):
    five(runs)
    monkeypatch.setitem(publish.EXP044_PRIVATE_GRADING, "withheld", {"00000000-0000-0000-0000-000000000000": "x"})
    with pytest.raises(publish.Refused, match="live_publish_withheld_refused"):
        fx.build_profile(runs, tmp_path, hub, EXP044)


def test_the_private_check_fails_when_the_anonymous_read_errors(runs, tmp_path, hub, downloader, monkeypatch):
    """Only a 'not found' answer shows the dataset is private; a server error must not pass for one."""
    from huggingface_hub.errors import HfHubHTTPError
    build(runs, tmp_path, hub)
    upload_graded(tmp_path, hub)
    readable = hub.readable

    def failing(repo_id, token):
        if not token:
            raise HfHubHTTPError("server error", response=fx._http(500))
        return readable(repo_id, token)

    monkeypatch.setattr(hub, "readable", failing)
    with pytest.raises(HfHubHTTPError) as caught:
        verify_graded(tmp_path, hub, downloader, monkeypatch)
    assert not isinstance(caught.value, fx.RepositoryNotFoundError)
    assert not (tmp_path / "verify").exists() and not any(call[0] == "snapshot" for call in hub.calls)
