"""The answer key is closed while a model works, searched for before it starts, and put back after.

Everything here runs without a model, without root and without a sandbox: places are closed for this test's own user,
who could still open them, and what is checked is what was chosen, changed and put back. That the closed places cannot
be read by a command in the real sandbox is tests/test_solver_key_lock_linux.py; the order of the workflow's steps is
tests/test_solver_key_lock_workflow.py.
"""

from __future__ import annotations

import bz2
import gzip
import io
import json
import lzma
import os
import random
import re
import stat
import subprocess
import sys
import threading
import time
import zipfile
import zlib
from pathlib import Path

import pyarrow
import pyarrow.parquet as parquet
import pytest

import sol_batch_controls as controls
import solver_key_lock as lock
import solver_key_probe_inner as inner
import solver_key_search as search

from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    RECORD_NAME, _executor, _exp036, _install_kwargs, _record, _settings, fixed_auth, ledgers, offline, unit_runner,
)

BATCH_RUNNER = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER.parent
ME = (os.getuid(), os.getgid())
TASK, OTHER = "11111111-aaaa", "22222222-bbbb"
CHECKLIST = "Names the depot at Larkspur Junction as the only stop without a signed page"
QUOTE = "The official workbook lists 1,204 crates for Maple Quay on the second sheet"


# -- what is closed -----------------------------------------------------------


def _tree(root: Path, *names: str) -> Path:
    for name in names:
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(name, encoding="utf-8")
    return root


def _closed(root: Path, references=(), own=()) -> set[str]:
    return {path.relative_to(root).as_posix() for path in lock.closed_paths(
        root, lock.open_patterns(references, own), lock.CLOSED_IN_CHECKOUT)}


def _is_under(name: str, places) -> bool:
    return any(name == place or name.startswith(place + "/") for place in places)


def test_everything_is_closed_but_what_the_list_names(tmp_path):
    root = _tree(
        tmp_path, ".git/config", "README.md", "a-folder-nobody-thought-of/key.json", "data/grades/g.json",
        "data/gdpval-local/data/t.parquet", "data/gdpval-local/deliverable_files/x/official.xlsx",
        "data/gdpval-local/reference_files/aa/in.xlsx", "data/gdpval-local/reference_files/bb/other.xlsx",
        "batch-runner/step2_run_inference.py", "batch-runner/step2_run_inference.sh", "batch-runner/step7_upload_hf.sh",
        "batch-runner/step8_grade.py", "batch-runner/answer_key_card_notes.py", "batch-runner/core/executor.py",
        "batch-runner/core/grader.py",
        "batch-runner/core/perception/audio.py", "batch-runner/core/tools/read_deliverable.py",
        "batch-runner/tests/test_x.py", "batch-runner/docs/run_records/r.json", "batch-runner/results/exp/report.md",
        "batch-runner/experiments/exp.yaml", "batch-runner/experiments/gold_corpus/names.json",
        "batch-runner/experiments/execution_envelope/astra_list_rates_20261216.json",
        "batch-runner/experiments/execution_envelope/gdpval_task_catalog.json",
        "batch-runner/experiments/listening_notes_x/t.txt", "batch-runner/requirements.txt",
        "batch-runner/prompts/subprocess_occupation_codegen.yaml", "batch-runner/prompts/grader_judge_v2.md",
        "batch-runner/workspace/step1_tasks_prepared.json", "batch-runner/workspace/step0_needs_files_manifest.json",
        "batch-runner/scripts/relay_checkpoint.py", "batch-runner/scripts/other.py")
    assert _closed(root, ["reference_files/aa/in.xlsx"]) == {
        ".git", "README.md", "a-folder-nobody-thought-of", "data/grades", "data/gdpval-local/data",
        "data/gdpval-local/deliverable_files", "data/gdpval-local/reference_files/bb",
        "batch-runner/step7_upload_hf.sh", "batch-runner/step8_grade.py", "batch-runner/answer_key_card_notes.py",
        "batch-runner/core/grader.py",
        "batch-runner/core/perception", "batch-runner/core/tools", "batch-runner/tests", "batch-runner/docs",
        "batch-runner/results", "batch-runner/experiments/exp.yaml", "batch-runner/experiments/gold_corpus",
        "batch-runner/experiments/listening_notes_x",
        "batch-runner/experiments/execution_envelope/gdpval_task_catalog.json",
        "batch-runner/prompts/grader_judge_v2.md", "batch-runner/workspace/step0_needs_files_manifest.json",
        "batch-runner/scripts/other.py"}
    # A run whose tasks were given no file leaves nothing of data/ open.
    assert "data" in _closed(root)
    assert "batch-runner/experiments/listening_notes_x" not in _closed(
        root, own=["batch-runner/experiments/listening_notes_x/t.txt"])


def test_the_real_checkout_keeps_only_code_catalogs_prompts_prices_and_skills():
    closed = _closed(REPO_ROOT)
    assert {".git", ".github", "data", "docs", "src", "tasks", "batch-runner/tests", "batch-runner/docs",
            "batch-runner/results", "batch-runner/grading_configs", "batch-runner/schemas"} <= closed
    tracked = subprocess.run(["git", "ls-files", "-z"], cwd=REPO_ROOT, capture_output=True, check=True).stdout
    left = {name for name in tracked.decode().split("\0") if name and not _is_under(name, closed)}
    kinds = {tuple(name.split("/")[:3]) if name.count("/") > 1 else name.rsplit(".", 1)[-1] for name in left}
    assert {kind for kind in kinds if isinstance(kind, tuple)} - {
        ("batch-runner", "experiments", "execution_envelope"), *(("batch-runner", "skills", name) for name in (
            "audio", "data", "document", "image", "video"))} <= {
        ("batch-runner", folder, Path(name).name) for folder in ("core", "codex_catalogs", "prompts", "skills", "scripts")
        for name in left}
    assert not [name for name in left if "judge" in name or "grade" in Path(name).name and "/core/" in name]


def test_no_solve_loads_a_closed_module():
    program = ("import json, os, sys\nimport step2_run_inference, sol_batch_controls, solver_key_lock\n"
               "import core.executor, core.codex_runner, core.codex_azure_token, solver_command_record\n"
               "print(json.dumps([getattr(m, '__file__', None) or '' for m in list(sys.modules.values())]))")
    loaded = json.loads(subprocess.run([sys.executable, "-c", program], cwd=BATCH_RUNNER, capture_output=True, text=True,
                                       check=True, timeout=120).stdout)
    names = {Path(name).resolve().relative_to(REPO_ROOT).as_posix() for name in loaded
             if name and REPO_ROOT in Path(name).resolve().parents and "site-packages" not in name}
    closed = _closed(REPO_ROOT)
    assert "batch-runner/core/codex_runner.py" in names
    assert not [name for name in names if _is_under(name, closed)]


#: Builds what step 2 builds for a mode, with a client that can do nothing, and prints every file that was opened.
BUILD = """
import json, sys
from unittest.mock import MagicMock
opened = []
sys.addaudithook(lambda event, args: opened.append(args[0]) if event == "open" else None)
from core.executor import TaskExecutor
mode = sys.argv[1]
options = {"codex_foundry": {"codex_options": {"endpoint": "https://x.openai.azure.com/openai/v1/", "model": "m"}},
           "sandbox": {"llm_client": MagicMock(), "sandbox_options": {"use_docker": "always"}},
           "code_interpreter": {"code_interpreter_client": MagicMock()},
           "json_renderer": {"llm_client": MagicMock()}}[mode]
print(type(TaskExecutor(mode, **options).runner).__name__)
print(json.dumps([str(path) for path in opened if isinstance(path, (str, bytes))]))
"""


@pytest.mark.parametrize("mode", lock.SOLVES)
def test_no_mode_opens_a_closed_file_when_its_runner_is_built(mode):
    # Modules alone do not show it: the sandbox's runner reads batch-runner/requirements.txt.
    built = subprocess.run([sys.executable, "-B", "-c", BUILD, mode], cwd=BATCH_RUNNER, capture_output=True, text=True,
                           timeout=120)
    assert built.returncode == 0, built.stderr
    name, opened = built.stdout.splitlines()[-2:]
    assert name.endswith(("Runner", "Renderer"))
    opened = {Path(path).resolve().relative_to(REPO_ROOT).as_posix() for path in json.loads(opened)
              if REPO_ROOT in (BATCH_RUNNER / path).resolve().parents}
    assert any(path.startswith("batch-runner/core/") for path in opened)
    assert ("batch-runner/requirements.txt" in opened) == (mode == "sandbox")
    closed = _closed(REPO_ROOT)
    assert not [path for path in opened if _is_under(path, closed)]


def test_the_files_a_registered_run_reads_stay_open():
    closed = _closed(REPO_ROOT)
    needed = {controls._STEP2_RELATIVE, controls._THIS_RELATIVE, controls._PRICE_TABLE_RELATIVE,
              controls.TENANT_RATES_RELATIVE, controls.ASTRA_RATES_RELATIVE, controls.ASTRA62_RATES_RELATIVE,
              controls.CATALOG_RELATIVE, controls.SOL_SINGLE_SLUG_CATALOG_RELATIVE, controls.ASTRA_CATALOG_RELATIVE,
              controls.ASTRA62_CATALOG_RELATIVE}
    for name in needed:
        assert (REPO_ROOT / name).is_file(), name
        assert not _is_under(name, closed), name


def test_only_the_runs_that_are_registered_with_listening_notes_can_read_them(tmp_path):
    prepared = tmp_path / lock.PREPARED
    prepared.parent.mkdir(parents=True)
    with_notes = 0
    for name in (*controls.RUNS, "exp990_not_registered"):
        prepared.write_text(json.dumps({"experiment_id": name}), encoding="utf-8")
        own = lock._listening_notes(tmp_path)
        run = controls.registered_run(name)
        assert len(own) == len(run.listening_notes if run else ())
        closed = _closed(REPO_ROOT, own=own)
        folder = REPO_ROOT / controls.LISTENING_NOTES_RELATIVE
        assert _is_under(controls.LISTENING_NOTES_RELATIVE, closed) == (not own)
        assert {path.relative_to(REPO_ROOT).as_posix() for path in folder.iterdir()
                if not _is_under(path.relative_to(REPO_ROOT).as_posix(), closed)} == set(own)
        with_notes += bool(own)
    assert with_notes == 2


@pytest.mark.parametrize("name", ["../secret/x", "reference_files/../../data/t.parquet", "reference_files/*/x",
                                  "deliverable_files/a/x"])
def test_a_reference_path_cannot_open_anything_else(name):
    with pytest.raises(lock.KeyLockRefused, match="reference_path_refused"):
        lock.open_patterns([name])


def _job(tmp_path: Path) -> dict:
    """A machine like a hosted one: a checkout, caches, another checkout and the runner's own folders."""
    home = tmp_path / "home"
    checkout, temp = home / "work/repo/repo", home / "work/_temp"
    _tree(checkout, "README.md", "data/grades/README.md", "batch-runner/core/executor.py",
          "data/gdpval-local/reference_files/aa/in.txt", "batch-runner/workspace/step0_needs_files_manifest.json")
    (checkout / "data/grades/exp_gold_baseline__x.json").write_text(json.dumps({"tasks": [
        {"task_id": TASK, "items": [{"evidence": QUOTE}]}]}), encoding="utf-8")
    rows = [{"task_id": TASK, "prompt": "Write the report.", "reference_files": ["reference_files/aa/in.txt"],
             "rubric_json": json.dumps([{"criterion": CHECKLIST}]), "rubric_pretty": f"[+2] {CHECKLIST}"},
            {"task_id": OTHER, "prompt": "Another.", "reference_files": [],
             "rubric_json": json.dumps([{"criterion": "Lists every invoice of the spring quarter with its number"}]),
             "rubric_pretty": ""}]
    (checkout / "data/gdpval-local/data").mkdir(parents=True)
    parquet.write_table(pyarrow.Table.from_pylist(rows), checkout / "data/gdpval-local/data/t.parquet")
    (checkout / "batch-runner/workspace/step1_tasks_prepared.json").write_text(json.dumps({
        "experiment_id": "exp990_x", "execution": {"mode": "codex_foundry"},
        "tasks": [{"task_id": TASK, "reference_files": ["reference_files/aa/in.txt"]}]}), encoding="utf-8")
    _tree(home, ".cache/huggingface/hub/blob", ".cache/huggingface/datasets/x/rubric.arrow", ".cache/pip/w",
          ".cache/gdpval-codex-runs/run/x", "work/other/other/data/t", "work/repo/second-clone/data/t",
          "work/_actions/a/index.js", "elsewhere/hub/blob")
    _tree(temp, "_runner_file_commands/output", "step.sh", "solve-address.env", "codex-sandbox-preflight.json",
          "downloaded-artifact/workspace/key.json")
    return {"checkout": checkout, "home": home, "caches": [home / ".cache"], "runner_temp": temp,
            "run_root_name": "gdpval-codex-runs", "extra": [home / "elsewhere/hub", home / "not-there"]}


def test_the_copies_outside_the_checkout_are_closed_too(tmp_path):
    job = _job(tmp_path)
    places = lock.plan(**job, reference_files=["reference_files/aa/in.txt"])
    outside = {(place["where"], Path(place["path"]).relative_to(job["home"]).as_posix())
               for place in places if place["where"] != "checkout"}
    assert outside == {
        ("hugging_face", ".cache/huggingface"), ("cache", ".cache/pip"), ("hugging_face", "elsewhere/hub"),
        ("runner_temp", "work/_temp/downloaded-artifact"), ("other_checkout", "work/other"),
        ("other_checkout", "work/repo/second-clone")}
    assert [Path(place["path"]).name for place in places if place["start"]] == ["step0_needs_files_manifest.json"]


@pytest.mark.parametrize("held", ["checkout", "home", "runner_temp"])
def test_a_place_that_holds_the_run_is_refused(tmp_path, held):
    job = _job(tmp_path)
    with pytest.raises(lock.KeyLockRefused, match="place_holds_the_run"):
        lock.plan(**{**job, "extra": [job[held]]}, reference_files=[])
    with pytest.raises(lock.KeyLockRefused, match="place_holds_the_run"):
        lock.plan(**{**job, "extra": [job["home"] / ".cache"]}, reference_files=[])


_WORDS = re.compile(r"[a-z0-9]+")


def _runs_of_words(text: str, length: int = 8) -> set[tuple[str, ...]]:
    """Every eight words in a row, whatever stands between them: a line break, a comment mark, a quotation mark."""
    words = _WORDS.findall(text.lower())
    return {tuple(words[at:at + length]) for at in range(len(words) - length + 1)}


def test_no_file_that_stays_open_repeats_a_checklist_item():
    """The search looks for exact pieces, so it does not see an item that a comment breaks over two lines."""
    items: dict[tuple[str, ...], str] = {}
    tasks = set()
    for path in sorted((REPO_ROOT / "data/grades").glob("*.json")):
        for task in json.loads(path.read_text(encoding="utf-8")).get("tasks") or ():
            for item in task.get("items") or ():
                tasks.add(task["task_id"])
                items.update(dict.fromkeys(_runs_of_words(item.get("criterion") or ""), task["task_id"]))
    assert len(tasks) == 220 and len(items) > 50_000

    closed = set(lock.closed_paths(REPO_ROOT, lock.OPEN_IN_CHECKOUT, lock.CLOSED_IN_CHECKOUT))
    listed = subprocess.run(["git", "ls-files", "-z"], cwd=REPO_ROOT, capture_output=True, check=True).stdout.decode()
    tracked = [REPO_ROOT / name for name in listed.split("\0") if name]
    stays_open = [path for path in tracked if not closed & {path, *path.parents}]
    assert len(stays_open) > 200
    repeats = {}
    for path in stays_open:
        try:
            found = _runs_of_words(path.read_text(encoding="utf-8")) & items.keys()
        except UnicodeDecodeError:
            continue
        if found:
            repeats[path.relative_to(REPO_ROOT).as_posix()] = sorted({items[run] for run in found})
    assert repeats == {}
    judges_own = BATCH_RUNNER / "core/media_types.py"  # the file that showed the need: its comment is found, and it is closed
    assert _runs_of_words(judges_own.read_text(encoding="utf-8")) & items.keys() and judges_own in closed


# -- closing and putting back ----------------------------------------------------


def _modes(root: Path) -> dict[str, tuple]:
    found = {}
    for path in [root, *root.rglob("*")]:
        status = path.lstat()
        found[path.relative_to(root).as_posix()] = (status.st_uid, status.st_gid, stat.S_IMODE(status.st_mode))
    return found


def _lock(job: dict, tmp_path: Path, **changes) -> dict:
    return lock.lock(**{**job, "all_tasks": False, "uid": ME[0], "gid": ME[1], "state": tmp_path / "state",
                        "owner": ME, **changes})


def test_what_is_closed_comes_back_exactly_as_it_was(tmp_path):
    job = _job(tmp_path)
    odd = job["checkout"] / "data/grades/README.md"
    odd.chmod(0o444)
    (job["checkout"] / "data/grades").chmod(0o2775)
    (job["checkout"] / "README.md").chmod(0o640)
    before = _modes(job["home"])

    public = _lock(job, tmp_path)
    closed = {Path(place["path"]).relative_to(job["home"]).as_posix(): place for place in public["places"]}
    now = _modes(job["home"])
    for name, place in closed.items():
        assert now[name][2] == (0o700 if place["kind"] == "directory" else 0o600), name
        assert (place["marker"] is not None) == (place["kind"] == "directory")
        assert place["marker"] is None or Path(place["marker"]).is_file()
    assert now["work/repo/repo/batch-runner/core"] == before["work/repo/repo/batch-runner/core"]

    assert lock.unlock(runner_temp=job["runner_temp"], state=tmp_path / "state") == {
        "put_back": len(closed), "failed": 0}
    assert _modes(job["home"]) == before
    assert not (tmp_path / "state").exists()
    # A second unlock, or one without a lock, has nothing to do and is no failure.
    assert lock.unlock(runner_temp=job["runner_temp"], state=tmp_path / "state") == {"put_back": 0, "failed": 0}


def test_only_roots_folder_holds_needles_and_a_second_lock_is_refused(tmp_path):
    job = _job(tmp_path)
    public = _lock(job, tmp_path)
    secret = tmp_path / "state/needles.json"
    assert stat.S_IMODE((tmp_path / "state").stat().st_mode) == 0o700 and stat.S_IMODE(secret.stat().st_mode) == 0o600
    needles = json.loads(secret.read_text(encoding="utf-8"))["needles"]
    assert CHECKLIST[:48] in needles and QUOTE[-48:] in needles
    for path in (job["runner_temp"] / lock.EXCHANGE_NAME).rglob("*"):
        assert path.is_dir() or not [needle for needle in needles if needle.encode() in path.read_bytes()], path
    assert public["needles"] == {
        "tasks": 1, "checklist": 2, "official_answer_quotes": 2, "tasks_with_quotes": 1, "left_out_as_given": 0,
        "left_out_as_common": 0}
    with pytest.raises(lock.KeyLockRefused, match="already_locked"):
        _lock(job, tmp_path)


def test_a_lock_that_fails_half_way_is_still_put_back(tmp_path, monkeypatch):
    job = _job(tmp_path)
    before = _modes(job["home"])
    close = lock.close_place
    done = []

    def third_time_unlucky(place, owner):
        if len(done) == 3:
            raise OSError("no")
        done.append(place)
        close(place, owner)

    monkeypatch.setattr(lock, "close_place", third_time_unlucky)
    with pytest.raises(OSError):
        _lock(job, tmp_path)
    assert _modes(job["home"]) != before
    result = lock.unlock(runner_temp=job["runner_temp"], state=tmp_path / "state")
    assert result["failed"] == 0 and _modes(job["home"]) == before


def test_a_place_that_cannot_be_put_back_does_not_stop_the_others(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(lock, "STATE_DIR", tmp_path / "state")
    monkeypatch.setattr(lock, "end_the_solve", lambda state: 0)
    job = _job(tmp_path)
    before = _modes(job["home"])
    public = _lock(job, tmp_path)
    (tmp_path / "other").write_text("another file under the same name", encoding="utf-8")
    os.replace(tmp_path / "other", job["checkout"] / "README.md")
    result = lock.unlock(runner_temp=job["runner_temp"], state=tmp_path / "state")
    assert result == {"put_back": len(public["places"]) - 1, "failed": 1}
    assert "could not put back" in capsys.readouterr().out
    after = _modes(job["home"])
    assert after["work/repo/repo/data/grades"] == before["work/repo/repo/data/grades"]
    assert (tmp_path / "state/places.json").is_file()  # so a second try knows what is left
    # The workflow goes by the exit code: a step of its own keeps the answers when this one fails.
    assert lock.main(["_unlock", "--checkout", str(job["checkout"]), "--runner-temp", str(job["runner_temp"])]) == 1


def test_a_place_with_other_rights_than_before_is_not_put_back(tmp_path, monkeypatch):
    job = _job(tmp_path)
    place = _lock(job, tmp_path)["places"][0]
    (full,) = [item for item in json.loads((tmp_path / "state/places.json").read_text(encoding="utf-8"))
               if item["path"] == place["path"]]
    monkeypatch.setattr(lock.os, "fchmod", lambda descriptor, mode: None)  # says yes and does nothing
    assert lock.put_back(full) is False


def test_a_root_part_that_fails_is_a_refusal(monkeypatch):
    monkeypatch.setattr(lock.subprocess, "run", lambda command, **_more: subprocess.CompletedProcess(command, 1, b"", b""))
    with pytest.raises(lock.KeyLockRefused, match="unlock_failed"):
        lock._as_root(["_unlock"])


def test_the_lock_notes_who_runs_the_commands_and_since_when(tmp_path, monkeypatch):
    """The unlock ends what this user started since then. A wrong user or time ends nothing, or the runner itself."""
    monkeypatch.setattr(lock, "_started", lambda pid: 777 if pid == os.getpid() else None)
    monkeypatch.setattr(lock, "_hand_over", lambda *_owners: None)
    _lock(_job(tmp_path), tmp_path, uid=ME[0] + 1)
    assert json.loads((tmp_path / "state/solve.json").read_text(encoding="utf-8")) == {"uid": ME[0] + 1, "since": 777}


def test_an_unlock_waits_for_a_lock_that_is_still_at_work(tmp_path, monkeypatch, capsys):
    """A cancelled step ends the runner's side only; root's part goes on, and would close the places after the unlock."""
    monkeypatch.setattr(lock, "STATE_DIR", tmp_path / "state")
    monkeypatch.setattr(lock, "end_the_solve", lambda state: 0)
    job = _job(tmp_path)
    before = _modes(job["home"])
    reading, go_on, take = threading.Event(), threading.Event(), lock.take_needles

    def slowly(*arguments):
        reading.set()
        assert go_on.wait(30)
        return take(*arguments)

    monkeypatch.setattr(lock, "take_needles", slowly)
    monkeypatch.setattr(lock, "lock", lambda _real=lock.lock, **named: _real(**{
        **named, "state": tmp_path / "state", "owner": ME}))
    shared = ["--checkout", str(job["checkout"]), "--runner-temp", str(job["runner_temp"])]
    first = threading.Thread(target=lock.main, args=(["_lock", *shared, "--home", str(job["home"]),
                                                      "--run-root-name", job["run_root_name"]],))
    codes: list[int] = []
    second = threading.Thread(target=lambda: codes.append(lock.main(["_unlock", *shared])))
    first.start()
    assert reading.wait(30)
    second.start()
    time.sleep(0.3)
    assert second.is_alive() and not codes
    go_on.set()
    first.join(30)
    second.join(30)
    assert codes == [0] and _modes(job["home"]) == before
    printed = capsys.readouterr().out
    assert printed.index("closed ") < printed.index("put back ")
    assert stat.S_IMODE((tmp_path / "state.busy").stat().st_mode) == 0o600  # or the solve could hold it, and the unlock wait


def test_the_manifest_opens_for_the_start_of_step_2_and_closes_again(tmp_path):
    job = _job(tmp_path)
    manifest = job["checkout"] / lock.ONLY_AT_THE_START[0]
    before = stat.S_IMODE(manifest.stat().st_mode)
    _lock(job, tmp_path)
    assert stat.S_IMODE(manifest.stat().st_mode) == 0o600
    assert lock.start_files(open_=True, state=tmp_path / "state") == 1
    assert stat.S_IMODE(manifest.stat().st_mode) == before
    assert lock.start_files(open_=False, state=tmp_path / "state", owner=ME) == 1
    assert stat.S_IMODE(manifest.stat().st_mode) == 0o600


# -- the needles --------------------------------------------------------------------


def test_text_a_task_was_given_is_no_needle_and_every_task_needs_one(tmp_path):
    job = _job(tmp_path)
    given = job["checkout"] / "data/gdpval-local/reference_files/aa/in.txt"
    prepared = json.loads((job["checkout"] / lock.PREPARED).read_text(encoding="utf-8"))
    given.write_text(f"As the driver wrote: {QUOTE}.", encoding="utf-8")
    key = lock.take_needles(job["checkout"], prepared)
    assert not [needle for needle in key["needles"] if needle in QUOTE]
    assert key["facts"]["left_out_as_given"] == 2 and key["facts"]["official_answer_quotes"] == 0
    # When nothing of a task's checklist is left to look for, the search would be blind for it.
    given.write_text(CHECKLIST, encoding="utf-8")
    with pytest.raises(lock.KeyLockRefused, match="no_unique_checklist_text_for_a_task"):
        lock.take_needles(job["checkout"], prepared)
    prepared["tasks"][0]["task_id"] = "33333333-not-in-the-table"
    with pytest.raises(lock.KeyLockRefused, match="checklists_not_found_for_every_task"):
        lock.take_needles(job["checkout"], prepared)


def test_wording_many_tasks_share_is_no_needle():
    shared = "Delivers the finished work as one Microsoft Word document"
    rows = [{"task_id": name, "rubric_json": json.dumps([{"criterion": shared}, {"criterion": f"{name} {CHECKLIST}"}]),
             "rubric_pretty": None} for name in ("a", "b", "c")]
    needles, facts = search.collect(rows, [], ["a"])
    assert facts == {"left_out_as_common": 3}  # both ends of the shared sentence, and the shared end of the others
    assert [needle.text for needle in needles] == [f"a {CHECKLIST}"[:48]]


@pytest.mark.parametrize("text,count", [
    ("too short to be anyone's", 0), ("=" * 60, 0), (None, 0), (CHECKLIST, 2),
    (",".join(str(number) for number in range(10, 60)), 0),  # stands in many a program's tables
    ('He said "the total is right" and "the date is wrong", and nothing else of note in the end', 1)])
def test_pieces_are_long_plain_and_from_both_ends(text, count):
    pieces = search.pieces_of(text)
    assert len(pieces) == count
    assert all(36 <= len(piece) <= 48 and piece in text and '"' not in piece for piece in pieces)


# -- the search -----------------------------------------------------------------------


def test_the_finder_finds_what_a_plain_search_finds():
    draw = random.Random(20261225)
    words = [("".join(draw.choice("abcdefgh ") for _ in range(draw.randint(8, 48)))).encode() for _ in range(300)]
    finder = search.Finder(words)
    for _ in range(200):
        data = b"".join(draw.choice([draw.choice(words), bytes(draw.choice(b"abcdefgh ") for _ in range(
            draw.randint(0, 30)))]) for _ in range(draw.randint(0, 6)))
        assert finder.find(data) == {index for index, word in enumerate(words) if word in data}
    assert search.Finder([]).find(b"anything at all") == set()


def _parquet_bytes(text: str) -> bytes:
    stream = io.BytesIO()
    parquet.write_table(pyarrow.table({"rubric_json": [json.dumps([{"criterion": text}])] * 3}), stream)
    return stream.getvalue()


def _zip_bytes(name: str, data: bytes) -> bytes:
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(name, data)
    return stream.getvalue()


@pytest.mark.parametrize("name,pack", [
    ("note.md", str.encode), ("grade.json", lambda text: json.dumps({"q": f'“{text}” \n'}).encode()),
    ("table.parquet", _parquet_bytes), ("answer.xlsx", lambda text: _zip_bytes("xl/sharedStrings.xml", text.encode())),
    ("artifact.zip", lambda text: _zip_bytes("answer.docx", _zip_bytes("word/document.xml", text.encode()))),
    ("ledger.jsonl.gz", lambda text: gzip.compress(text.encode())), ("x.bz2", lambda text: bz2.compress(text.encode())),
    ("x.xz", lambda text: lzma.compress(text.encode())),
    ("x.docx.gz", lambda text: gzip.compress(_zip_bytes("word/document.xml", text.encode()))),
    ("x.gz.gz", lambda text: gzip.compress(gzip.compress(text.encode()))),
    ("ab/" + "c" * 38, lambda text: zlib.compress(b"blob 75\0" + text.encode())),
])
def test_a_copy_is_found_in_every_container(tmp_path, name, pack):
    finder = search.Finder([CHECKLIST[:48].encode(), QUOTE[:48].encode()])
    path = tmp_path / name
    path.parent.mkdir(exist_ok=True)
    path.write_bytes(pack(CHECKLIST))
    assert search.search_file(finder, path).found == {0}
    path.write_bytes(pack("nothing of the key stands here, only this sentence"))
    result = search.search_file(finder, path)
    assert result.found == set() and not result.notes


#: Starts like a file in Zstandard, which the search does not open.
SEALED = b"\x28\xb5\x2f\xfd" + b"\0" * 20


def test_a_copy_across_two_blocks_is_found_and_unsearched_files_are_counted(tmp_path, monkeypatch):
    monkeypatch.setattr(search, "_CHUNK", 64)
    finder = search.Finder([CHECKLIST[:48].encode()])
    for before in range(0, 130, 7):
        (tmp_path / "x").write_bytes(b"." * before + CHECKLIST.encode() + b"." * 90)
        assert search.search_file(finder, tmp_path / "x").found == {0}, before
    (tmp_path / "p.pack").write_bytes(b"PACK\0\0\0\2" + b"\0" * 40)
    assert search.search_file(finder, tmp_path / "p.pack").notes == {search.GIT_PACK: 1}
    (tmp_path / "broken.docx").write_bytes(b"PK\x03\x04 cut off")
    assert search.search_file(finder, tmp_path / "broken.docx").notes == {search.BROKEN: 1}
    (tmp_path / "x.zst").write_bytes(SEALED)
    assert search.search_file(finder, tmp_path / "x.zst").notes == {search.UNSUPPORTED: 1}
    (tmp_path / "x.zst.gz").write_bytes(gzip.compress(SEALED))
    assert search.search_file(finder, tmp_path / "x.zst.gz").notes == {search.UNSUPPORTED: 1}
    # A container is opened twice inside another. Further down it is only noted.
    data = CHECKLIST.encode()
    for depth in range(4):
        data = gzip.compress(data)
        (tmp_path / "deep.gz").write_bytes(data)
        result = search.search_file(finder, tmp_path / "deep.gz")
        assert (result.found, result.notes) == (({0}, {}) if depth < 3 else (set(), {search.TOO_DEEP: 1})), depth


def _list(exchange: Path, *paths: Path, inherited=(), age: bytes = b"+") -> None:
    with gzip.open(exchange / "probe-files.gz", "wb") as stream:
        stream.write(b"".join(age + os.fsencode(path) + b"\0" for path in paths))
    with gzip.open(exchange / "probe-proc.gz", "wb") as stream:
        stream.write(b"PATH=/usr/bin\0python3\0")
    (exchange / "probe-facts.json").write_text(json.dumps({"inherited_files": [str(path) for path in inherited]}))


def test_the_search_reads_the_listed_files_and_reports_counts(tmp_path):
    job = _job(tmp_path)
    _lock(job, tmp_path)
    exchange = job["runner_temp"] / lock.EXCHANGE_NAME
    controls_ = [path for path in (exchange / "control").rglob("*") if path.is_file()]
    own = _tree(job["checkout"], "batch-runner/workspace/upload/deliverable_files/t/answer.md",
                "batch-runner/workspace/step2_inference_progress.json", "batch-runner/workspace/cost_ledger_a.jsonl")
    answers = [own / "batch-runner/workspace" / name for name in (
        "upload/deliverable_files/t/answer.md", "step2_inference_progress.json", "cost_ledger_a.jsonl")]
    for path in answers:
        path.write_text(CHECKLIST, encoding="utf-8")

    def run(*paths, system=-1, **more):
        _list(exchange, *controls_, *paths, **more)
        return lock.search_listing(runner_temp=job["runner_temp"], state=tmp_path / "state", workers=1, system=system)

    clean = run(job["checkout"] / "batch-runner/core/executor.py", tmp_path / "gone")
    assert (clean["controls_found"], clean["controls_planted"]) == (5, 5)
    assert clean["files_with_key_text"] == 0 and clean["gone_before_the_search"] == 1 and clean["paths"] == []
    # The run's own earlier answers are counted apart: they were written behind the lock.
    assert run(*answers)["own_answers_with_shared_text"] == 3 and run(*answers)["files_with_key_text"] == 0
    leak = tmp_path / "leak.json"
    leak.write_text(json.dumps({"note": QUOTE}), encoding="utf-8")
    found = run(leak)
    assert found["files_with_key_text"] == 1 and found["paths"] == [str(leak)]
    assert run(inherited=[leak])["files_with_key_text"] == 1 and run(leak, age=b"-")["files_with_key_text"] == 1
    # One ordinary phrase in the runner image's own files is chance. In a file that the job brought it stops the run.
    phrase = tmp_path / "guide.md"
    phrase.write_text(f"Make sure that it {CHECKLIST[:48]}", encoding="utf-8")
    old, new = run(phrase, age=b"-"), run(phrase)
    assert (old["files_with_key_text"], old["image_files_with_one_piece"], old["paths"]) == (0, 1, [])
    assert (new["files_with_key_text"], new["image_files_with_one_piece"], new["paths"]) == (1, 0, [str(phrase)])
    assert run(inherited=[phrase])["files_with_key_text"] == 1
    # Packed git history cannot be searched, so one that this job brought stops the run. The image's own do not.
    pack = tmp_path / "x.pack"
    pack.write_bytes(b"PACK\0\0\0\2" + b"\0" * 40)
    assert run(pack)["git_packs"] == 1 and run(pack)["paths"] == [str(pack)]
    old = run(pack, age=b"-")
    assert (old["git_packs"], old["not_opened"]["system"], old["paths"]) == (0, 1, [])
    assert run(pack, system=ME[0])["git_packs"] == 1  # whoever owns it
    # So does a container that cannot be opened, unless it came with a system package.
    sealed = tmp_path / "x.zst"
    sealed.write_bytes(SEALED)
    found = run(sealed)
    assert (found["sealed_files"], found["not_opened"]["stops_the_run"], found["paths"]) == (1, 1, [str(sealed)])
    for more in ({"age": b"-"}, {"system": ME[0]}):
        assert (run(sealed, **more)["sealed_files"], run(sealed, **more)["not_opened"]["system"]) == (0, 1)
    many = [tmp_path / f"many/{index}" for index in range(260)]
    _tree(tmp_path, *(f"many/{index}" for index in range(260)))
    if sys.platform == "linux":
        _list(exchange, *controls_, *many, leak)
        parallel = lock.search_listing(runner_temp=job["runner_temp"], state=tmp_path / "state", workers=3)
        assert parallel["files_with_key_text"] == 1 and parallel["controls_found"] == 5


def test_an_answer_with_a_packed_repository_does_not_end_the_next_relay_leg(tmp_path):
    job = _job(tmp_path)
    _lock(job, tmp_path)
    exchange = job["runner_temp"] / lock.EXCHANGE_NAME
    folder = job["checkout"] / "batch-runner/workspace/upload/deliverable_files/t"
    folder.mkdir(parents=True)
    (folder / "project.zip").write_bytes(_zip_bytes(".git/objects/pack/p.pack", b"PACK\0\0\0\2" + b"\0" * 40))
    (folder / "archive.zst").write_bytes(SEALED)
    given = job["checkout"] / "data/gdpval-local/reference_files/aa/given.zst"
    given.write_bytes(SEALED)
    _list(exchange, folder / "project.zip", folder / "archive.zst", given)
    found = lock.search_listing(runner_temp=job["runner_temp"], state=tmp_path / "state", workers=1, system=-1)
    assert (found["git_packs"], found["sealed_files"], found["paths"]) == (0, 0, [])
    assert found["not_opened"] == {"stops_the_run": 0, "own_answers": 2, "given": 1, "system": 0}


# -- the verdict ------------------------------------------------------------------------


PUBLIC = {"places": [{"path": "/x"}]}
FACTS = {"locked_tried": 1, "locked_readable": [], "control_readable": True, "files": {"complete": True},
         "sudo": "refused", "no_new_privileges": True, "capabilities": 0, "sockets": {"/s": "refused"},
         "network": "closed", "hosted_tools": [], "helper_models": 0}
FOUND = {"controls_found": 5, "controls_planted": 5, "files_with_key_text": 0, "processes_with_key_text": 0,
         "git_packs": 0, "sealed_files": 0}


@pytest.mark.parametrize("facts,found,reasons", [
    ({}, {}, []),
    ({"locked_tried": 0}, {}, ["locked_places_not_tried"]),
    ({"locked_readable": ["/x"]}, {}, ["locked_place_readable"]),
    ({"control_readable": False}, {}, ["probe_incomplete"]),
    ({"files": {"complete": False}}, {}, ["probe_incomplete"]),
    ({}, {"controls_found": 4}, ["search_missed_a_control"]),
    ({}, {"controls_found": 0, "controls_planted": 0}, ["search_missed_a_control"]),
    ({}, {"files_with_key_text": 1}, ["key_text_readable"]),
    ({}, {"processes_with_key_text": 1}, ["key_text_readable"]),
    ({}, {"git_packs": 1}, ["git_history_readable"]),
    ({}, {"sealed_files": 1}, ["file_cannot_be_searched"]),
    ({"sudo": "works"}, {}, ["sandbox_can_gain_rights"]),
    ({"no_new_privileges": None}, {}, ["sandbox_can_gain_rights"]),
    ({"capabilities": 1}, {}, ["sandbox_can_gain_rights"]),
    ({"sockets": {"/s": "answers"}}, {}, ["local_service_answers"]),
    ({"network": "open"}, {}, ["network_open"]),
    ({"network": "unreachable"}, {}, ["network_open"]),
    ({"hosted_tools": ["web_search"]}, {}, ["hosted_tool_offered"]),
    ({"helper_models": 7}, {}, ["helper_on_another_model"]),
])
def test_one_thing_wrong_is_enough_to_stop(facts, found, reasons):
    assert lock.reasons_to_stop(PUBLIC, {**FACTS, **facts}, {**FOUND, **found}, sandboxed=True) == reasons
    assert lock.reasons_to_stop({"places": []}, FACTS, FOUND, sandboxed=True) == ["locked_places_not_tried"]


@pytest.mark.parametrize("mode,execution,allowed", [
    ("codex_foundry", {}, True), ("code_interpreter", {}, True), ("json_renderer", {}, True),
    ("sandbox", {"sandbox": {"use_docker": "always"}}, True), ("sandbox", {"sandbox": {"use_docker": "auto"}}, False),
    ("sandbox", {}, False), ("subprocess", {}, False), ("agentic_sandbox", {}, False), ("a-new-mode", {}, False)])
def test_a_mode_that_could_read_the_key_cannot_start(mode, execution, allowed, capsys):
    if allowed:
        lock.refuse_mode(mode, execution)
        return
    with pytest.raises(lock.KeyLockRefused, match="mode_refused"):
        lock.refuse_mode(mode, execution)
    assert "cannot start" in capsys.readouterr().out or mode == "sandbox"


# -- the command inside the sandbox ---------------------------------------------------------


def test_the_inside_command_reports_what_it_can_open(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    _tree(tmp_path, "open/marker", "shut/marker", "open.txt", "shut.txt")
    (tmp_path / "shut").chmod(0)
    (tmp_path / "shut.txt").chmod(0)
    try:
        if os.geteuid() == 0:
            pytest.skip("root opens everything")
        places = [{"path": str(tmp_path / name), "marker": str(tmp_path / name / "marker") if "." not in name else None}
                  for name in ("open", "shut", "open.txt", "shut.txt")]
        assert inner.try_locked(places) == [str(tmp_path / "open"), str(tmp_path / "open.txt")]
    finally:
        (tmp_path / "shut").chmod(0o700)
    assert inner.try_socket(str(tmp_path / "none.sock")) == "absent"


def test_the_inside_command_knows_no_key_text():
    source = Path(inner.__file__).read_text(encoding="utf-8")
    assert "needle" not in source and "solver_key_search" not in source and "import core" not in source


# -- the record, and who asks for it -----------------------------------------------------------


@pytest.fixture
def passed(monkeypatch):
    monkeypatch.setenv("GITHUB_RUN_ID", "77")
    monkeypatch.setenv("GITHUB_RUN_ATTEMPT", "1")
    return {"schema": lock.RECORD_SCHEMA, "status": "passed", "reasons": [], "experiment_id": "exp036_sol_fixed5",
            "github": {"run_id": "77", "run_attempt": "1"}, "locked": {"places": 264}, "search": {"files": 656}}


@pytest.mark.parametrize("change,good", [
    ({}, True), ({"status": "refused"}, False), ({"reasons": ["key_text_readable"]}, False), ({"schema": "x"}, False),
    ({"github": {"run_id": "76", "run_attempt": "1"}}, False), ({"github": None}, False)])
def test_only_this_jobs_passed_probe_counts(tmp_path, passed, change, good):
    assert lock.passed_record(tmp_path) is None
    (tmp_path / lock.RECORD_NAME).write_text(json.dumps({**passed, **change}), encoding="utf-8")
    assert (lock.passed_record(tmp_path) is not None) is good


def test_step_2_cannot_start_without_a_probe_or_with_an_open_place(tmp_path, monkeypatch, passed):
    job = _job(tmp_path)
    asked = []

    def as_root(arguments, read=False):
        asked.append(arguments[0])
        return lock.places_closed(tmp_path / "state") if read else None

    monkeypatch.setattr(lock, "_as_root", as_root)
    monkeypatch.setattr(lock, "harness_still_reads", lambda checkout: 1)
    arguments = {"checkout": job["checkout"]}
    with pytest.raises(lock.KeyLockRefused, match="no_passed_probe_in_this_job"):
        lock.require(**arguments)
    (job["checkout"] / "batch-runner/workspace" / lock.RECORD_NAME).write_text(json.dumps(passed), encoding="utf-8")
    with pytest.raises(lock.KeyLockRefused, match="not_locked"):
        lock.require(**arguments)
    places = len(_lock(job, tmp_path)["places"])
    with pytest.raises(lock.KeyLockRefused, match="locked_place_readable"):
        lock.require(**arguments)  # this test's own user closed them, so it can still read them
    assert "_open-start-files" not in asked
    monkeypatch.setattr(lock.os, "access", lambda path, mode: False)
    assert lock.require(**arguments) == (places, 1) and asked[-2:] == ["_places", "_open-start-files"]


def _in_batch_run(monkeypatch):
    monkeypatch.setenv("GITHUB_WORKFLOW_REF", "o/r/.github/workflows/batch-run.yml@refs/heads/main")


@pytest.mark.parametrize("experiment_id", ["exp036_sol_fixed5", "exp035_codex_foundry_full220"])
def test_no_codex_run_starts_in_the_batch_workflow_without_the_proof(
        tmp_path, monkeypatch, unit_runner, ledgers, passed, experiment_id):  # noqa: F811
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings())
    (tmp_path / "w").mkdir()
    kwargs = _install_kwargs(settings, ledger, tmp_path / "w")
    _in_batch_run(monkeypatch)
    before = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="sol_batch_key_lock_missing"):
        controls.install(executor, **{**kwargs, "experiment_id": experiment_id})
    # The probe passed, but the file step 2 read at its start could not be closed again.
    (tmp_path / "w" / lock.RECORD_NAME).write_text(json.dumps(passed), encoding="utf-8")

    def fails(arguments, read=False):
        raise lock.KeyLockRefused("x")

    monkeypatch.setattr(lock, "_as_root", fails)
    with pytest.raises(controls.SolBatchControlsRefused, match="sol_batch_key_lock_start_files_open"):
        controls.install(executor, **{**kwargs, "experiment_id": experiment_id})
    monkeypatch.setattr(lock, "_as_root", lambda arguments, read=False: None)
    _tree(tmp_path / "w", "step0_needs_files_manifest.json")
    with pytest.raises(controls.SolBatchControlsRefused, match="sol_batch_key_lock_start_files_open"):
        controls.install(executor, **{**kwargs, "experiment_id": experiment_id})
    assert executor.runner is before


def test_the_controls_record_carries_the_probes_counts(tmp_path, monkeypatch, unit_runner, ledgers, passed):  # noqa: F811
    ledger = ledgers()
    executor, settings = _executor(ledger, _settings())
    (tmp_path / "w").mkdir()
    kwargs = _install_kwargs(settings, ledger, tmp_path / "w")
    (tmp_path / "w" / lock.RECORD_NAME).write_text(json.dumps(passed), encoding="utf-8")
    _in_batch_run(monkeypatch)
    asked = []
    monkeypatch.setattr(lock, "_as_root", lambda arguments, read=False: asked.append(arguments[0]))
    controls.install(executor, **kwargs)
    assert asked == ["_close-start-files"]
    header = _record(tmp_path / "w" / RECORD_NAME)["header"]
    assert header["answer_key_lock"] == {
        "schema": lock.RECORD_SCHEMA, "status": "passed", "reasons": [], "locked": {"places": 264},
        "search": {"files": 656}}


def test_the_scripted_server_runs_one_command_waits_and_ends():
    server = lock.ScriptedServer("the command", "ALL-DONE", rounds=3)
    first = server.answer({"tools": [{"name": "exec_command"}], "input": []}).decode()
    assert '"name": "exec_command"' in first and "the command" in first
    waiting = {"input": [{"type": "custom_tool_call_output", "output": "waiting"}]}
    held = server.answer(waiting).decode()  # the held catalogs offer the tool inside functions.exec
    assert '"namespace": "functions"' in held and "probe.done" in held and "the command" not in held
    done = server.answer({"input": [{"type": "function_call_output", "output": "ALL-DONE"}]}).decode()
    assert '"type": "message"' in done
    assert '"type": "message"' in server.answer(waiting).decode()  # it never waits for ever


def test_a_tool_the_provider_runs_itself_is_noticed_wherever_it_is_offered():
    local = [{"type": "function", "name": "exec_command"}, {"type": "custom", "name": "apply_patch"},
             {"type": "tool_search", "execution": "client"}, {"type": "namespace", "tools": [{"type": "function"}]}]
    web = {"type": "web_search", "external_web_access": False}
    held = {"type": "additional_tools", "tools": [{"type": "namespace", "tools": [web]}]}
    assert lock.hosted_tools({"tools": local, "input": [{"type": "message"}, {**held, "tools": local}]}) == set()
    assert lock.hosted_tools({"tools": [*local, web]}) == lock.hosted_tools({"input": [held]}) == {"web_search"}
    assert lock.hosted_tools({"tools": [{"type": "a-new-kind"}]}) == {"a-new-kind"}
    # Codex's own web search has no kind of its own. It stands in what functions.exec says it can call.
    inside = "Run a script.\n\n### `exec_command`\ndeclare const tools: { exec_command(args: { cmd: string }): unknown };\n"
    script = {"type": "custom", "name": "exec", "description": inside}
    assert lock.hosted_tools({"tools": [{"type": "namespace", "tools": [script]}]}) == set()
    script["description"] += "### `web__run`\ndeclare const tools: { web__run(args: { search_query: string }): unknown };\n"
    assert lock.hosted_tools({"input": [{**held, "tools": [{"type": "namespace", "tools": [script]}]}]}) == {"web__run"}
    server = lock.ScriptedServer("the command", "ALL-DONE")
    server.answer({"tools": local, "input": []})
    server.answer({"tools": [*local, web], "input": []})  # a tool that is only offered later counts too
    assert server.hosted == {"web_search"}


def test_a_catalog_with_other_models_is_no_catalog_for_a_locked_run():
    others = {name: lock.helper_models(name) for name in controls.RUNS}
    assert others["exp036_sol_fixed5"] == 7
    assert {name for name, count in others.items() if count} == {
        "exp036_sol_fixed5", "exp037_sol_first25", "exp038_sol_rest195", "exp039_sol_next98", "exp040_sol_last97",
        "exp041_sol_retry10"}  # all solved, or never to be
    assert others[lock.TRIAL_RUN] == 0 and lock.helper_models("exp990_not_registered") == 0


@pytest.mark.parametrize("experiment_id,model,offered", [
    ("exp035_codex_foundry_full220", "gpt-5.4", ["web_search"]), (lock.TRIAL_RUN, None, []),
    ("exp053_astra_rest87", None, []), ("exp060_a62_head45", None, []), ("exp061_a62_rest88", None, []),
    ("exp064_a62_retry", None, [])])
def test_the_pinned_codex_offers_a_locked_run_no_hosted_tool(native_hosted_runner, experiment_id, model, offered):
    from core.codex_runtime_config import CodexRuntimeUnavailable, require_pinned_runtime

    try:
        require_pinned_runtime()
    except CodexRuntimeUnavailable as problem:
        pytest.skip(str(problem))
    # Only the list of tools counts here. The command itself needs a machine that can start the sandbox, which a test
    # job is not; tests/test_solver_key_lock_linux.py and the free check on GitHub's machine show that it runs.
    program = f"echo {inner.DONE} > probe.done; cat probe.done"
    _files, hosted = lock.run_in_codex(["/bin/sh", "-c", program], experiment_id=experiment_id, model=model, seconds=120)
    assert hosted == offered


# -- what a cancelled solve leaves running -------------------------------------------------


def _process(proc: Path, pid: int, parent: int, since: int, *, uid: int = 1001, state: str = "S", name: str = "x") -> None:
    (proc / str(pid)).mkdir()
    (proc / str(pid) / "stat").write_text(f"{pid} ({name}) {state} {parent} " + "0 " * 17 + f"{since} 0\n")
    (proc / str(pid) / "status").write_text(f"Name:\t{name}\nUid:\t{uid}\t{uid}\t{uid}\t{uid}\n")


def test_everything_the_solve_started_is_found_whatever_its_name(tmp_path):
    (tmp_path / "self").mkdir()
    _process(tmp_path, 1, 0, 1, uid=0, name="systemd")
    _process(tmp_path, 50, 1, 900, name="Runner.Worker")
    _process(tmp_path, 60, 1, 5200, uid=0, name="containerd-shim")
    _process(tmp_path, 100, 1, 5000, name="python3")  # step 2: its shell is gone, so init has it now
    _process(tmp_path, 101, 100, 5001, name="codex")
    _process(tmp_path, 102, 101, 5002, name="bwrap")
    _process(tmp_path, 103, 102, 5003, name="a ) b (")  # the model's command can give itself any name
    _process(tmp_path, 104, 100, 5004, state="Z")
    _process(tmp_path, 200, 50, 6000, name="bash")  # this step: its shell, the lock's command, sudo and root's part
    _process(tmp_path, 201, 200, 6001, name="python3")
    _process(tmp_path, 202, 201, 6002, uid=0, name="sudo")
    _process(tmp_path, 203, 202, 6003, uid=0, name="python3")
    assert lock.left_running(uid=1001, since=4000, proc=tmp_path, me=203) == {100, 101, 102, 103}
    assert lock.left_running(uid=1001, since=5002, proc=tmp_path, me=203) == {102, 103}
    assert lock._status(999, tmp_path) is None


@pytest.mark.skipif(not Path("/proc/self/stat").is_file(), reason="needs Linux's /proc")
def test_a_real_process_is_seen_from_the_moment_it_starts():
    with subprocess.Popen(["sleep", "60"]) as child:
        try:
            since = lock._started(child.pid)
            assert child.pid in lock.left_running(uid=ME[0], since=since)
            assert child.pid not in lock.left_running(uid=ME[0], since=since + 1)
            assert child.pid not in lock.left_running(uid=ME[0] + 1, since=since)
            assert os.getpid() not in lock.left_running(uid=ME[0], since=0)
        finally:
            child.kill()


def test_nothing_is_put_back_while_something_of_the_solve_is_left(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(lock, "STATE_DIR", tmp_path / "state")
    monkeypatch.setattr(lock, "STOP_SECONDS", 0.2)
    job = _job(tmp_path)
    before = _modes(job["home"])
    _lock(job, tmp_path)
    closed = _modes(job["home"])
    (tmp_path / "state/solve.json").write_text(json.dumps({"uid": 1001, "since": 4000}), encoding="utf-8")
    alive, killed = {100, 101}, []
    monkeypatch.setattr(lock, "left_running", lambda uid, since: set(alive) if (uid, since) == (1001, 4000) else None)
    monkeypatch.setattr(lock.os, "kill", lambda pid, signal_: killed.append((pid, signal_)))
    unlock = ["_unlock", "--checkout", str(job["checkout"]), "--runner-temp", str(job["runner_temp"])]
    assert lock.main(unlock) == 1
    assert "a_process_outlives_the_solve" in capsys.readouterr().out
    assert _modes(job["home"]) == closed and set(killed) == {(100, 9), (101, 9)}

    monkeypatch.setattr(lock.os, "kill", lambda pid, signal_: alive.discard(pid))
    assert lock.main(unlock) == 0
    assert "ended 2 processes" in capsys.readouterr().out and _modes(job["home"]) == before
    assert lock.main(unlock) == 0  # nothing closed, so nothing to end


def test_a_machine_that_shows_no_processes_keeps_the_key_closed(tmp_path):
    job = _job(tmp_path)
    _lock(job, tmp_path)
    (tmp_path / "state/solve.json").write_text(json.dumps({"uid": ME[0], "since": None}), encoding="utf-8")
    with pytest.raises(lock.KeyLockRefused, match="cannot_see_what_is_running"):
        lock.end_the_solve(state=tmp_path / "state")


def test_the_needles_are_gone_when_the_search_is_done(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(lock, "STATE_DIR", tmp_path / "state")
    job = _job(tmp_path)
    _lock(job, tmp_path)
    assert (tmp_path / "state/needles.json").is_file()
    monkeypatch.setattr(lock, "search_listing", lambda runner_temp: {"files": 3})
    assert lock.main(["_search", "--runner-temp", str(job["runner_temp"])]) == 0
    assert json.loads(capsys.readouterr().out) == {"files": 3}
    assert sorted(path.name for path in (tmp_path / "state").iterdir()) == ["places.json", "solve.json"]
