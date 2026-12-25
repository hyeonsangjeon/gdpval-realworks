"""The notes on the four Hugging Face cards: their words, and the job that adds them. No network."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import re
from types import SimpleNamespace

import pytest
import yaml

import answer_key_card_notes as notes

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/answer-key-card-notes.yml"
GATE = ROOT / ".github/workflows/agentic-v2-ghcp-sol-gate.yml"
RECORD = ROOT / "batch-runner/docs/run_records/answer_key_on_runner_20261225.md"
OPENAI = ("---\nconfigs:\n- config_name: default\n---\n\n# Dataset for *GDPval: Evaluating.*\n\n- 220 tasks\n\n---\n\n"
          "## Disclosures\n")
OFFLINE = {"HF_HUB_DISABLE_IMPLICIT_TOKEN": "1"}


# -- the words ------------------------------------------------------------------------------------------------------


def test_the_marked_answers_and_the_revisions_are_those_of_the_record():
    text = RECORD.read_text("utf-8")
    rows = {tuple(re.split(r"\s*\|\s*", line)[1:3]) for line in text.splitlines()
            if re.match(r"\| [0-9a-f]{8}, .* \| exp0\d\d \| [\d.]+ \|", line)}
    ours = {(task[:8], name[:6]) for name, entry in notes.DATASETS.items() for task in entry["marked"]}
    assert ours == {(first[:8], run) for first, run in rows} and len(ours) == 7
    for name, entry in notes.DATASETS.items():
        assert f"huggingface.co/datasets/{notes.repo(name)}/tree/{entry['revision']}" in text
    assert notes.RECORD.endswith(RECORD.relative_to(ROOT).as_posix())


@pytest.mark.parametrize("name", notes.DATASETS)
def test_the_tasks_are_those_of_the_published_grade_at_that_revision(name):
    entry = notes.DATASETS[name]
    paths = list((ROOT / "data/grades").glob(f"{name}__*__inference_{entry['revision']}__*__v2.2.json"))
    assert paths
    for path in paths:
        tasks = {task["task_id"]: task for task in json.loads(path.read_text("utf-8"))["tasks"]}
        assert len(tasks) == entry["tasks"] and set(entry["marked"]) <= set(tasks)
        # exp036 had this task too, but handed in no file for it. So there was nothing to check.
        unopened = [task for task, row in tasks.items() if task.startswith("0818571f") and not row["error"]]
        assert bool(unopened) == ("more" in entry)


@pytest.mark.parametrize("name", notes.DATASETS)
def test_a_note_is_one_quoted_paragraph_that_says_what_we_know_and_what_not(name):
    words = notes.note(name)
    assert words.startswith("> **Note of 25 December 2026: ") and "\n" not in words
    for part in ("By a mistake in our own setup", "nothing told it not to", "very likely, but we did not see it",
                 "There may be more", "The answers and their published scores are unchanged", notes.RECORD,
                 notes.DASHBOARD,
                 f"holds run {name[:6]} of our"):
        assert part in words
    assert re.findall(r"`([0-9a-f-]{36})`", words) == list(notes.DATASETS[name]["marked"])


def test_one_answer_and_several_answers_read_as_english():
    one, three = notes.note("exp036_sol_fixed5"), notes.note("exp037_sol_first25")
    assert "do not use the score of one answer in this dataset for" in one
    assert "the model's answer to task `02aa1805" in one
    assert "do not use the scores of three answers in this dataset for" in three
    assert "the model's answers to tasks `0353ee0c" in three


# -- the card -------------------------------------------------------------------------------------------------------


@pytest.fixture(autouse=True)
def _a_short_card(monkeypatch):
    monkeypatch.setattr(notes, "BASE_SHA256", hashlib.sha256(OPENAI.encode()).hexdigest())


@pytest.mark.parametrize("name", notes.DATASETS)
def test_openais_card_stays_whole_and_the_note_stands_above_its_title(name):
    card = notes.corrected(name, OPENAI.encode()).decode()
    assert card.replace(f"{notes.note(name)}\n\n", "") == OPENAI
    settings, rest = card.split("\n---\n\n", 1)
    assert yaml.safe_load(settings) == {"configs": [{"config_name": "default"}]}
    assert rest.startswith("> **Note of ") and rest.split("\n\n")[1].startswith("# Dataset for *GDPval:")


def test_another_card_is_refused():
    with pytest.raises(notes.Refused, match="card_notes_base_card_changed"):
        notes.corrected("exp036_sol_fixed5", OPENAI.encode() + b"\n")


# -- the job, against a stand-in for Hugging Face -------------------------------------------------------------------


class Hub:
    """Four datasets. A revision is a dict of path -> content."""

    def __init__(self):
        self.commits, self.private, self.breaks_at = [], False, None
        first = {"README.md": OPENAI.encode(), "data/a": b"answers", "data/large": b"answers"}
        self.trees = {notes.repo(name): {entry["revision"]: first}
                      for name, entry in notes.DATASETS.items()}
        self.heads = {notes.repo(name): entry["revision"] for name, entry in notes.DATASETS.items()}

    def __call__(self):
        return (lambda token: self), (lambda path_in_repo, path_or_fileobj: (path_in_repo, path_or_fileobj)), None

    def repo_info(self, repo_id, repo_type):
        assert repo_type == "dataset"
        return SimpleNamespace(sha=self.heads[repo_id], private=self.private)

    def list_repo_tree(self, repo_id, recursive, revision, repo_type):
        yield SimpleNamespace(path="data", tree_id="t")
        for path, raw in self.trees[repo_id][revision].items():
            # Hugging Face keeps a large file apart: the listing has a pointer's hash and, under lfs, the file's own.
            lfs = SimpleNamespace(sha256=hashlib.sha256(raw).hexdigest()) if path == "data/large" else None
            yield SimpleNamespace(path=path, blob_id="pointer" if lfs else hashlib.sha1(raw).hexdigest(),
                                  size=len(raw), lfs=lfs)

    def push(self, repo_id, **changed):
        tree = {**self.trees[repo_id][self.heads[repo_id]], **changed}
        head = hashlib.sha1(repr(sorted(tree.items())).encode()).hexdigest()
        self.trees[repo_id][head], self.heads[repo_id] = tree, head
        return head

    def create_commit(self, repo_id, repo_type, revision, parent_commit, operations, commit_message,
                      commit_description):
        if len(self.commits) == self.breaks_at:
            raise OSError("the line dropped")
        assert (repo_type, revision, parent_commit) == ("dataset", "main", self.heads[repo_id])
        self.commits.append((repo_id, [path for path, _raw in operations]))
        return SimpleNamespace(oid=self.push(repo_id, **dict(operations)))

    def download(self, repo_id, repo_type, filename, revision, local_dir, token):
        assert token is False
        Path(local_dir).mkdir(parents=True)
        (Path(local_dir) / filename).write_bytes(self.trees[repo_id][revision][filename])


@pytest.fixture
def hub():
    return Hub()


@pytest.fixture
def built(hub, tmp_path):
    notes.build(tmp_path / "build", environ=OFFLINE, download=hub.download)
    return tmp_path / "build"


def _upload(hub, built, turn="1"):
    folder = built.parent
    return notes.upload(built, folder / f"upload{turn}.json", folder / f"heads{turn}", token="t", hub=hub,
                        download=hub.download)


def _verify(hub, built, turn="1"):
    folder = built.parent
    return notes.verify(built, folder / f"upload{turn}.json", folder / f"verify{turn}", environ=OFFLINE, hub=hub,
                        download=hub.download)


def test_each_dataset_gets_one_commit_that_changes_only_the_card(hub, built):
    result = _upload(hub, built)
    assert hub.commits == [(notes.repo(name), ["README.md"]) for name in notes.DATASETS]
    assert result["written"] == list(notes.DATASETS)
    checked = _verify(hub, built)
    assert {name: row["after"] for name, row in checked.items()} == result["revisions"]
    assert all(row["changed"] == ["README.md"] and row["files"] == 3 for row in checked.values())


def test_a_run_that_broke_off_is_finished_by_the_next_one_and_a_third_writes_nothing(hub, built):
    hub.breaks_at = 2
    with pytest.raises(OSError):
        _upload(hub, built)
    hub.breaks_at = None
    assert _upload(hub, built, "2")["written"] == list(notes.DATASETS)[2:]
    assert _upload(hub, built, "3")["written"] == [] and len(hub.commits) == 4
    _verify(hub, built, "3")


@pytest.mark.parametrize("changed", [{"data/a": b"other"}, {"README.md": b"other"}, {"new": b"file"}])
def test_nothing_is_written_when_one_dataset_has_moved(hub, built, changed):
    hub.push(notes.repo("exp051_sol_ctl25"), **changed)
    with pytest.raises(notes.Refused, match="card_notes_head_moved"):
        _upload(hub, built)
    assert hub.commits == []


@pytest.mark.parametrize("path, raw", [("data/a", b"Answers"), ("data/large", b"Answers"), ("new", b"file"),
                                       ("data/a", None)])
def test_a_card_that_is_there_beside_another_change_is_refused(hub, built, path, raw):
    where, card = notes.repo("exp051_sol_ctl25"), (built / "exp051_sol_ctl25/README.md").read_bytes()
    tree = hub.trees[where][hub.push(where, **{"README.md": card})]
    if raw is None:
        del tree[path]
    else:
        tree[path] = raw
    with pytest.raises(notes.Refused, match="card_notes_head_moved"):
        _upload(hub, built)
    assert hub.commits == []


def test_a_private_dataset_and_a_missing_token_are_refused(hub, built, tmp_path):
    with pytest.raises(notes.Refused, match="card_notes_token_missing"):
        notes.upload(built, tmp_path / "r", tmp_path / "s", token="", hub=hub, download=hub.download)
    hub.private = True
    with pytest.raises(notes.Refused, match="card_notes_dataset_private"):
        _upload(hub, built)
    assert hub.commits == []


def test_the_check_after_it_sees_another_file_and_another_card(hub, built, monkeypatch):
    result = _upload(hub, built)
    where = notes.repo("exp041_sol_retry10")
    hub.trees[where][result["revisions"]["exp041_sol_retry10"]]["data/a"] = b"other"
    with pytest.raises(notes.Refused, match="card_notes_another_file_differs"):
        _verify(hub, built)
    hub.trees[where][result["revisions"]["exp041_sol_retry10"]]["README.md"] = b"other"
    with pytest.raises(notes.Refused, match="card_notes_card_differs"):
        notes.verify(built, built.parent / "upload1.json", built.parent / "again", environ=OFFLINE, hub=hub,
                     download=hub.download)


def test_the_steps_without_a_token_refuse_one(hub, built, tmp_path):
    _upload(hub, built)
    with_token = {**OFFLINE, "HF_TOKEN": "t"}
    with pytest.raises(notes.Refused, match="card_notes_not_anonymous"):
        notes.build(tmp_path / "b", environ=with_token, download=hub.download)
    with pytest.raises(notes.Refused, match="card_notes_not_anonymous"):
        notes.verify(built, tmp_path / "upload1.json", tmp_path / "v", environ=with_token, hub=hub,
                     download=hub.download)


def test_the_check_after_it_sees_a_later_change(hub, built):
    _upload(hub, built)
    hub.push(notes.repo("exp036_sol_fixed5"), **{"data/a": b"Answers"})
    with pytest.raises(notes.Refused, match="card_notes_head_moved"):
        _verify(hub, built)


def test_the_log_names_the_dataset_that_a_break_or_a_refusal_was_about(hub, built, capsys):
    hub.breaks_at = 1
    with pytest.raises(OSError):
        _upload(hub, built)
    shown = capsys.readouterr()
    assert f"exp036_sol_fixed5: wrote {hub.heads[notes.repo('exp036_sol_fixed5')]}" in shown.err and shown.out == ""
    hub.private = True
    with pytest.raises(notes.Refused):
        _upload(hub, built, "2")
    assert capsys.readouterr().err.splitlines()[-1] == "exp036_sol_fixed5"


@pytest.mark.parametrize("command, names", [("build", ["output"]), ("upload", ["build", "receipt", "scratch"]),
                                            ("verify", ["build", "receipt", "output"])])
def test_a_refusal_ends_the_step_with_an_error(monkeypatch, capsys, command, names):
    def refuse(*_args, **_kwargs):
        raise notes.Refused("no")
    monkeypatch.setattr(notes, command, refuse)
    assert notes.main([command, *(part for name in names for part in (f"--{name}", name))]) == 2
    assert json.loads(capsys.readouterr().out) == {"status": "refused", "reason": "no"}


# -- the workflow ---------------------------------------------------------------------------------------------------


def test_the_workflow_runs_by_hand_from_main_and_only_its_upload_step_has_the_token():
    text = WORKFLOW.read_text("utf-8")
    workflow = yaml.safe_load(text)
    assert workflow.get("on", workflow.get(True)) == {"workflow_dispatch": None}
    assert workflow["permissions"] == {"contents": "read"} and list(workflow["jobs"]) == ["notes"]
    job = workflow["jobs"]["notes"]
    assert job["if"] == "${{ github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main' }}"
    assert "environment" not in job and "permissions" not in job
    assert re.findall(r"secrets\.\w+", text) == ["secrets.HF_TOKEN"] and "inputs." not in text
    with_token = [step["name"] for step in job["steps"] if "HF_TOKEN" in yaml.safe_dump(step)]
    assert with_token == ["Write one README.md commit to each dataset"]
    runs = [(command, step) for step in job["steps"]
            for command in re.findall(r"answer_key_card_notes\.py (\w+)", step.get("run", ""))]
    assert [command for command, _step in runs] == ["build", "upload", "verify"]
    assert all("export HF_HUB_DISABLE_IMPLICIT_TOKEN=1" in step["run"] for command, step in runs if command != "upload")
    # The check pipes into tee. Without pipefail its refusal would be lost.
    assert all(step["run"].startswith("set -euo pipefail\n") for _command, step in runs)
    assert not any("continue-on-error" in step for step in job["steps"]) and "continue-on-error" not in job
    gate = GATE.read_text("utf-8")
    assert all(f"uses: {used}" in gate for used in re.findall(r"uses: (\S+)", text))
