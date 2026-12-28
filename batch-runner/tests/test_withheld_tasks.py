"""A withheld task's content never reaches anything grade-run.yml publishes.

On 2026-12-09 the owner chose to grade exp044_ghcp_net5 from a private dataset
and to publish nothing derived from task 0818571f's content: no judge, child or
vision evidence or reasoning, no deliverable file name, path, stem or target id,
no selected deliverables, no error text that embeds them. Its scores, verdicts,
counts, status and numbers stay public. ``scripts/withheld_tasks.py`` does it;
these tests hold each surface: the committed grade, the committed checkpoint,
the job log, the auto-retrigger, the uploads and the post-publish check.

The realistic payload is a published one: exp043_ghcp_fixed5 graded the same
task with network off and its grade is already public, so relabelling a copy as
exp044 gives every field the grader writes, with its real shape, without
reading anything private. Secrets are planted into the copy as SECRET markers.
"""

from __future__ import annotations

import ast
import copy
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

import pytest

BATCH_RUNNER_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER_ROOT.parent
if str(BATCH_RUNNER_ROOT) not in sys.path:
    sys.path.insert(0, str(BATCH_RUNNER_ROOT))

from scripts import withheld_tasks as wt  # noqa: E402

W = "0818571f-5ff7-4d39-9d2c-ced5ae44299e"
OTHER = "02aa1805-c658-4069-8a6a-02dec146063a"
SCRIPT = BATCH_RUNNER_ROOT / "scripts" / "withheld_tasks.py"
WORKFLOW = REPO_ROOT / ".github" / "workflows" / "grade-run.yml"
EXP043 = REPO_ROOT / "data" / "grades" / (
    "exp043_ghcp_fixed5__judge_gpt-5_6-sol__exp043_v2_sol_max__cfg_c6adbdd9f7f3ca09"
    "__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf"
    "__inference_059429fa2dda7d1be909140bad4d83096344d520__src_6f17ba3c310b5a82__v2.2.json"
)
needs_exp043 = pytest.mark.skipif(not EXP043.is_file(), reason="the published exp043 grade is absent")


@pytest.fixture
def real_stop():
    """Requested by the tests that use the real stop_graders()."""


@pytest.fixture(autouse=True)
def _no_process_scan(request, monkeypatch):
    """redact() stops every grader process in its container. In a test that
    would be any step8_grade.py on the machine, so only the tests that start
    their own grader use the real stop_graders()."""
    if "real_stop" not in request.fixturenames:
        monkeypatch.setattr(wt, "stop_graders", lambda proc=None, wait_sec=0: 0)


def _as_exp044(payload: dict) -> dict:
    out = copy.deepcopy(payload)
    out["experiment_id"] = out["experiment_yaml_name"] = "exp044_ghcp_net5"
    out["source_inference_experiment_id"] = "exp044_ghcp_net5"
    out["source_inference_repo_id"] = "HyeonSang/exp044_ghcp_net5_private"
    return out


def _grade() -> dict:
    return _as_exp044(json.loads(EXP043.read_text(encoding="utf-8")))


def _row(payload: dict, task_id: str = W) -> dict:
    return next(t for t in payload["tasks"] if t["task_id"] == task_id)


def _validate(payload: dict) -> None:
    from core.grade_payload import validate_grade_payload

    schema = json.loads((BATCH_RUNNER_ROOT / "schemas" / "grade.schema.json").read_text(encoding="utf-8"))
    validate_grade_payload(payload, schema)


def _plant(payload: dict) -> dict:
    """Put a SECRET marker into every free-text place a withheld row can carry one."""
    row = _row(payload)
    items = row["items"]
    items[0].update(verdict="judge_error", score_excluded=True, evidence="required_visual_render_failed: SECRET_a.png broke",
                    tools_used=["read_deliverable", "SECRET_tool"],
                    perception_error_detail="BadRequestError .png SECRET_detail")
    items[1].update(verdict="judge_error", score_excluded=True, evidence="SECRET_target: required_visual_render_failed")
    items[2].update(verdict="judge_error", score_excluded=True, evidence="provider_error:RateLimitError: SECRET body")
    items[3].update(evidence="the deliverable at SECRET_dir/SECRET_b.pdf quotes SECRET text")
    items[4]["judge_raw_response"] = "SECRET raw"
    row["selected_deliverables"]["support_artifacts"] = ["SECRET_dir/failed_to_generate.txt", "SECRET_dir/SECRET_map.kmz"]
    row["selected_deliverables"]["selection_error"] = "SECRET could not choose"
    row["mystery_field"] = {"note": "SECRET mystery", "count": 3}
    # Three items became judge_error above; keep the run's own rate consistent
    # (core/grade_payload.py checks it), as step 8 would have written it.
    from core.grade_payload import canonical_rate

    judged = [i for t in payload["tasks"] for i in t["items"] if i.get("decided_by") == "judge"]
    payload["summary"]["wow"]["judge_error_rate"] = canonical_rate(
        sum(1 for i in judged if i.get("verdict") == "judge_error"), len(judged))
    return payload


def _string_leaves(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for element in value:
            yield from _string_leaves(element)
    elif isinstance(value, dict):
        for inner in value.values():
            yield from _string_leaves(inner)


# --- the registry -----------------------------------------------------------------------------------
def test_the_registry_is_the_owners_decision():
    """Every private grading route the publisher has is covered, with the same ids and date."""
    import ghcp_ahp_live_publish as publish

    routes = {name: publish.private_grading(p) for name, p in publish.PROFILES.items() if publish.private_grading(p)}
    assert routes, "the publisher no longer has a private grading route; retire the registry entry with it"
    for experiment, route in routes.items():
        entry = next(e for e in wt.REGISTRY if experiment in e["experiment_ids"])
        assert route["repo_id"] in entry["source_repo_ids"]
        assert set(route["withheld"]) == set(entry["task_ids"])
        assert route["authorized_on"] == entry["decided_on"]
    # ...and nothing the publisher has no route for.
    for entry in wt.REGISTRY:
        for experiment in entry["experiment_ids"]:
            route = routes.get(experiment)
            assert route, f"{experiment} is withheld here but has no publisher route"
            assert tuple(entry["source_repo_ids"]) == (route["repo_id"],)
            assert set(entry["task_ids"]) == set(route["withheld"])
            assert entry["decided_on"] == route["authorized_on"]
    assert sum(len(e["experiment_ids"]) for e in wt.REGISTRY) == len(routes)


# --- the committed grade ----------------------------------------------------------------------------
@needs_exp043
def test_a_withheld_row_keeps_its_numbers_and_loses_its_text():
    original = _plant(_grade())
    _validate(original)  # the planted copy is a payload step 8 could have written
    payload = copy.deepcopy(original)
    assert wt.redact_payload(payload, (W,)) == 1
    wt.check(original, payload, (W,))
    _validate(payload)

    row, before = _row(payload), _row(original)
    text = json.dumps(row, ensure_ascii=False)
    assert "SECRET" not in text
    # Every string the original row carried outside the kept vocabularies is gone,
    # including the real exp043 file names and target ids.
    kept = {v for v in _string_leaves(row)}
    for value in set(_string_leaves(before)) - kept:
        if len(value) >= 6:
            assert value not in text
    assert row[wt.MARKER_KEY] == wt.MARKER
    # Scores, verdicts and counts are the original's.
    assert [(i["rubric_item_id"], i["verdict"], i["awarded_score"], i["max_score"]) for i in row["items"]] == [
        (i["rubric_item_id"], i["verdict"], i["awarded_score"], i["max_score"]) for i in before["items"]]
    assert (row["pct"], row.get("error"), len(row["items"])) == (before["pct"], before.get("error"), len(before["items"]))
    # Nothing else moved.
    assert [t for t in payload["tasks"] if t["task_id"] != W] == [t for t in original["tasks"] if t["task_id"] != W]
    assert {k: v for k, v in payload.items() if k != "tasks"} == {k: v for k, v in original.items() if k != "tasks"}


@needs_exp043
def test_harness_labels_survive_and_model_text_does_not():
    payload = _plant(_grade())
    wt.redact_payload(payload, (W,))
    items = _row(payload)["items"]
    assert [items[i]["evidence"] for i in range(4)] == [
        "required_visual_render_failed", "withheld", "provider_error:RateLimitError", "withheld"]
    assert items[0]["tools_used"] == ["read_deliverable", "withheld"]
    assert items[0]["perception_error_detail"] == "withheld"
    assert items[4]["judge_raw_response"] == "withheld"
    selection = _row(payload)["selected_deliverables"]
    assert selection["support_artifacts"][0].startswith("failed_to_generate-withheld-file-")
    assert re.fullmatch(r"withheld-file-\d{2}", selection["support_artifacts"][1])
    assert selection["selection_error"] == "withheld"
    assert _row(payload)["mystery_field"] == {"note": "withheld", "count": 3}


@pytest.mark.parametrize("value,expected", [
    ("required_visual_render_failed: SECRET.png", "required_visual_render_failed"),
    ("SECRET_target: required_visual_render_failed", "withheld"),
    ("provider_error:RateLimitError: SECRET", "provider_error:RateLimitError"),
    ("provider_error:SECRET words", "withheld"),
    ("task_execution_error:ValueError", "task_execution_error:ValueError"),
    ("selection_error: SECRET", "selection_error"),
    ("task_visual_budget_exceeded:required_calls=120,cap=112", "task_visual_budget_exceeded"),
    ("max_iterations_exceeded", "max_iterations_exceeded"),
    ("empty_final_text:max_output_tokens", "empty_final_text"),
    ("format_error:SECRET", "format_error"),
    ("SECRET", "withheld"),
])
def test_a_judge_error_keeps_only_its_label(value, expected):
    assert wt.error_label(value) == expected


def _literal_results(expr):
    """The string literals expr can evaluate to (an f-string by its literal head); not its operands."""
    if isinstance(expr, ast.Constant) and isinstance(expr.value, str):
        yield expr.value
    elif isinstance(expr, ast.JoinedStr):
        if expr.values and isinstance(expr.values[0], ast.Constant):
            yield expr.values[0].value
    elif isinstance(expr, ast.IfExp):
        yield from _literal_results(expr.body)
        yield from _literal_results(expr.orelse)
    elif isinstance(expr, ast.BoolOp):
        for value in expr.values:
            yield from _literal_results(value)


def _judge_error_literals():
    """(head, where) for every literal label in a judge_error value the grader writes."""
    for path in sorted((BATCH_RUNNER_ROOT / "core").rglob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            values = []
            if isinstance(node, ast.keyword) and node.arg == "judge_error":
                values.append(node.value)
            elif isinstance(node, ast.Assign) and any(
                    isinstance(t, ast.Name) and t.id == "judge_error" for t in node.targets):
                values.append(node.value)
            elif isinstance(node, ast.Dict):
                values += [v for k, v in zip(node.keys, node.values)
                           if isinstance(k, ast.Constant) and k.value == "judge_error"]
            for value in values:
                for literal in _literal_results(value):
                    yield literal.split(":", 1)[0], f"{path.name}:{value.lineno}"


def test_every_label_the_grader_writes_is_kept():
    """A label missing here publishes as 'withheld': safe, but the readout loses why the item failed."""
    found = {}
    for head, where in _judge_error_literals():
        if head:
            found.setdefault(head, where)
    assert "max_iterations_exceeded" in found and "sub_judge_declined" in found
    missing = {head: where for head, where in found.items() if head not in wt.JUDGE_ERROR_LABELS}
    assert not missing, missing


def test_a_class_or_rule_the_selector_never_spells_is_withheld():
    words = wt.selector_words()
    assert {"single_primary", "set_diff_single", "rendition_copies", "requested_image_primary"} <= words
    assert "listing_summary" not in words and "photo_three" not in words
    row = {"task_id": W, "selection_rule": "set_diff_single+rendition_copies", "selected_deliverables": {
        "task_id": W, "task_class": "listing_summary", "selection_rule": "set_diff_single+photo_three",
        "primary_targets": [{"target_id": "listing_summary", "paths": ["a/Listing Summary.xlsx"],
                             "role": "primary", "evidence_rule": "set_diff_single"}]}}
    out = wt.redact_row(row)
    assert out["selection_rule"] == "set_diff_single+rendition_copies"
    selection = out["selected_deliverables"]
    assert (selection["task_class"], selection["selection_rule"]) == ("withheld", "withheld")
    assert selection["primary_targets"][0] == {"target_id": "withheld-target-01", "paths": ["withheld-file-01"],
                                               "role": "primary", "evidence_rule": "set_diff_single"}


@needs_exp043
def test_the_redaction_is_idempotent_to_the_byte(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out.txt"))
    grade = Path("data/grades/g.json")
    grade.parent.mkdir(parents=True)
    grade.write_text(json.dumps(_plant(_grade()), indent=2, ensure_ascii=False), encoding="utf-8")
    assert wt.main(["redact", "--task-ids", W, "--grade-file", str(grade)]) == 0
    first = grade.read_bytes()
    assert wt.main(["redact", "--task-ids", W, "--grade-file", str(grade)]) == 0
    assert grade.read_bytes() == first
    assert wt.row_problems(json.loads(first), (W,)) == []


@needs_exp043
def test_an_unknown_key_refuses_without_echoing_it(tmp_path, monkeypatch, capsys):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out.txt"))
    payload = _grade()
    _row(payload)["SECRET Name.pdf"] = 1
    grade = Path("data/grades/g.json")
    grade.parent.mkdir(parents=True)
    grade.write_text(json.dumps(payload), encoding="utf-8")
    before = grade.read_bytes()
    assert wt.main(["redact", "--task-ids", W, "--grade-file", str(grade)]) == 1
    out = capsys.readouterr()
    assert "SECRET" not in out.out + out.err
    assert "::error::[withheld] redaction refused (Refused)" in out.out
    assert wt.REFUSED_TAIL in out.out and "cost-ledger artifact" in wt.REFUSED_TAIL
    assert grade.read_bytes() == before


def test_a_run_that_saved_no_grade_has_nothing_to_redact(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out.txt"))
    assert wt.main(["redact", "--task-ids", W, "--grade-file", "data/grades/never-saved.json"]) == 0
    assert "redacted=0" in (tmp_path / "out.txt").read_text(encoding="utf-8")


# --- the checkpoint and the retrigger ---------------------------------------------------------------
@needs_exp043
def test_a_withheld_checkpoint_is_deleted_and_the_next_chunk_held(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    _checkpoint_env(tmp_path, monkeypatch, rc="7")
    grade = Path("data/grades/exp044_ghcp_net5__x.json")
    checkpoint = Path(f"data/grades/_progress/exp044_ghcp_net5__x__{W}.json")
    checkpoint.parent.mkdir(parents=True)
    grade.write_text(json.dumps(_grade(), indent=2), encoding="utf-8")
    checkpoint.write_text('{"evidence": "SECRET"}', encoding="utf-8")
    assert wt.main(["redact", "--task-ids", W, "--grade-file", str(grade), "--progress-file", str(checkpoint)]) == 0
    assert not checkpoint.exists()
    outputs = (tmp_path / "out.txt").read_text(encoding="utf-8").split()
    assert "checkpoint_dropped=true" in outputs and "redacted=1" in outputs
    summary = (tmp_path / "summary.md").read_text(encoding="utf-8")
    assert "resume_chunk=2" in summary and f"inference_revision={'b' * 40}" in summary
    assert wt.row_problems(json.loads(grade.read_text(encoding="utf-8")), (W,)) == []


def _checkpoint_env(tmp_path, monkeypatch, rc: str) -> None:
    for name, value in {"GITHUB_OUTPUT": "out.txt", "GITHUB_STEP_SUMMARY": "summary.md", "GRADE_RESUME_CHUNK": "1",
                        "GRADE_RUN_ORDINAL": "1", "REDACT_INFERENCE_REVISION": "b" * 40, "GRADE_RC": rc}.items():
        monkeypatch.setenv(name, str(tmp_path / value) if value.endswith((".txt", ".md")) else value)


@pytest.mark.parametrize("rc", ["5", ""])
def test_a_deleted_checkpoint_offers_no_resume_unless_the_chunk_stopped_cleanly(tmp_path, monkeypatch, capsys, rc):
    """rc 5 (the partial save failed) or no rc (cancelled): nothing is committed, so there is no next chunk."""
    monkeypatch.chdir(tmp_path)
    _checkpoint_env(tmp_path, monkeypatch, rc=rc)
    checkpoint = Path(f"data/grades/_progress/exp044_ghcp_net5__x__{W}.json")
    checkpoint.parent.mkdir(parents=True)
    checkpoint.write_text('{"evidence": "SECRET"}', encoding="utf-8")
    assert wt.main(["redact", "--task-ids", W, "--grade-file", "data/grades/never-saved.json",
                    "--progress-file", str(checkpoint)]) == 0
    assert not checkpoint.exists()
    summary = (tmp_path / "summary.md").read_text(encoding="utf-8")
    assert "resume_chunk" not in summary and "leaves no chunk to resume" in summary
    out = capsys.readouterr().out
    assert "still committed" not in out and "SECRET" not in out + summary


@needs_exp043
def test_a_refused_redaction_after_a_deleted_checkpoint_offers_no_resume(tmp_path, monkeypatch, capsys):
    monkeypatch.chdir(tmp_path)
    _checkpoint_env(tmp_path, monkeypatch, rc="7")
    payload = _grade()
    _row(payload)["SECRET Name.pdf"] = 1
    grade = Path("data/grades/exp044_ghcp_net5__x.json")
    checkpoint = Path(f"data/grades/_progress/exp044_ghcp_net5__x__{W}.json")
    checkpoint.parent.mkdir(parents=True)
    grade.write_text(json.dumps(payload), encoding="utf-8")
    checkpoint.write_text("{}", encoding="utf-8")
    assert wt.main(["redact", "--task-ids", W, "--grade-file", str(grade), "--progress-file", str(checkpoint)]) == 1
    assert not checkpoint.exists()
    summary = (tmp_path / "summary.md").read_text(encoding="utf-8")
    assert "resume_chunk" not in summary and "the redaction refused" in summary
    assert "SECRET" not in capsys.readouterr().out + summary


# --- a grader that outlived its step ----------------------------------------------------------------
def _fake_proc(root: Path, pid: int, argv: list[str], state: str = "S") -> None:
    entry = root / str(pid)
    entry.mkdir(parents=True)
    (entry / "cmdline").write_bytes(b"\0".join(a.encode() for a in argv) + b"\0")
    (entry / "stat").write_text(f"{pid} (python (x)) {state} 1 1 1 0 -1", encoding="utf-8")


def test_only_live_grader_processes_are_found(tmp_path):
    _fake_proc(tmp_path, 101, ["python", "step8_grade.py", "--experiment", "x"])
    _fake_proc(tmp_path, 102, ["python", "batch-runner/sol_batch_grading.py", "run"])
    _fake_proc(tmp_path, 103, ["python", "step8_grade.py"], state="Z")
    _fake_proc(tmp_path, 104, ["python", "-m", "pytest", "tests/test_step8_grade.py"])
    _fake_proc(tmp_path, 105, ["bash", "-e", "/__w/_temp/run.sh"])
    (tmp_path / "self").mkdir()
    assert sorted(wt._grader_pids(tmp_path)) == [101, 102]


def test_without_proc_nothing_is_redacted(tmp_path, real_stop):
    with pytest.raises(wt.Refused):
        wt.stop_graders(tmp_path / "absent")


def test_a_grader_that_cannot_be_stopped_refuses(tmp_path, monkeypatch, capsys):
    def refuse(proc=None, wait_sec=0):
        raise wt.Refused("a grader process outlived SIGKILL")
    monkeypatch.setattr(wt, "stop_graders", refuse)
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out.txt"))
    grade = Path("data/grades/g.json")
    grade.parent.mkdir(parents=True)
    grade.write_text("{}", encoding="utf-8")
    assert wt.main(["redact", "--task-ids", W, "--grade-file", str(grade)]) == 1
    assert wt.REFUSED_TAIL in capsys.readouterr().out
    assert not (tmp_path / "out.txt").exists()  # no redacted= or checkpoint_dropped= line


@pytest.mark.skipif(not Path("/proc/self/cmdline").is_file(), reason="needs Linux /proc, as the grading image has")
def test_a_grader_still_running_is_stopped_before_the_redaction(tmp_path, real_stop):
    """What a cancel leaves behind: step 8 alive in the container after its step ended."""
    orphan = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(120)", "step8_grade.py"])
    try:
        # Popen can return a moment before the new process shows its command line in /proc.
        named = time.monotonic() + 10
        while b"step8_grade.py" not in Path(f"/proc/{orphan.pid}/cmdline").read_bytes():
            assert time.monotonic() < named, "the new process never showed its command line"
            time.sleep(0.01)
        assert wt.stop_graders(Path("/proc"), wait_sec=10) >= 1
        assert orphan.wait(timeout=10) == -9
    finally:
        if orphan.poll() is None:
            orphan.kill()
            orphan.wait()


def test_another_tasks_checkpoint_is_left_for_the_commit_step(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out.txt"))
    checkpoint = Path(f"data/grades/_progress/exp044_ghcp_net5__x__{OTHER}.json")
    checkpoint.parent.mkdir(parents=True)
    checkpoint.write_text("{}", encoding="utf-8")
    assert wt.main(["redact", "--task-ids", W, "--progress-file", str(checkpoint)]) == 0
    assert checkpoint.exists()
    assert "checkpoint_dropped=false" in (tmp_path / "out.txt").read_text(encoding="utf-8")


def test_a_checkpoint_outside_data_grades_refuses(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out.txt"))
    assert wt.main(["redact", "--task-ids", W, "--progress-file", f"elsewhere/x__{W}.json"]) == 1


# --- resolve ----------------------------------------------------------------------------------------
def _batch_root(tmp_path: Path, name: str, source: str, experiment_id: str | None = None) -> Path:
    root = tmp_path / "batch-runner"
    (root / "experiments").mkdir(parents=True)
    (root / "grading_configs").mkdir()
    (root / "experiments" / f"{name}.yaml").write_text(
        f"experiment:\n  id: {experiment_id or name}\ndata:\n  source: {source}\n", encoding="utf-8")
    (root / "grading_configs" / "c.yaml").write_text("judge: {}\n", encoding="utf-8")
    return root


def _env(tmp_path: Path, name: str, **overrides) -> dict:
    env = {"GRADE_EXPERIMENT_YAML": name, "GRADE_CONFIG": "c.yaml", "GRADE_SHARD_COUNT": "1",
           "GRADE_TASKS_LIMIT": "0", "GRADE_TASKS": "", "GRADE_RUN_ORDINAL": "1", "GRADE_DRY_RUN": "false",
           "GITHUB_OUTPUT": str(tmp_path / "out.txt")}
    env.update(overrides)
    return env


def _outputs(tmp_path: Path) -> list[str]:
    path = tmp_path / "out.txt"
    return path.read_text(encoding="utf-8").splitlines() if path.exists() else []


@pytest.mark.parametrize("name,source", [
    ("exp044_ghcp_net5", "HyeonSang/exp044_ghcp_net5_private"),
    ("a_copy_of_it", "HyeonSang/exp044_ghcp_net5_private"),
])
def test_resolve_names_the_withheld_task(tmp_path, monkeypatch, name, source):
    root = _batch_root(tmp_path, name, source)
    env = _env(tmp_path, name)
    monkeypatch.setenv("GITHUB_OUTPUT", env["GITHUB_OUTPUT"])
    assert wt.resolve(env, repo=tmp_path, batch_root=root) == 0
    assert _outputs(tmp_path) == ["active=true", f"task_ids={W}"]


def test_resolve_is_inert_for_every_other_experiment(tmp_path, monkeypatch):
    root = _batch_root(tmp_path, "exp043_ghcp_fixed5", "HyeonSang/exp043_ghcp_fixed5")
    env = _env(tmp_path, "exp043_ghcp_fixed5", GRADE_SHARD_COUNT="4", GRADE_TASKS_LIMIT="2")
    monkeypatch.setenv("GITHUB_OUTPUT", env["GITHUB_OUTPUT"])
    monkeypatch.setattr(wt, "_published_problems", lambda *a: pytest.fail("an inert run must not scan"))
    assert wt.resolve(env, repo=tmp_path, batch_root=root) == 0
    assert _outputs(tmp_path) == ["active=false", "task_ids="]


@pytest.mark.parametrize("override", [
    {"GRADE_SHARD_COUNT": "2"}, {"GRADE_TASKS_LIMIT": "1"}, {"GRADE_TASKS": OTHER},
    {"GRADE_RUN_ORDINAL": "3"}, {"GRADE_DRY_RUN": "true"},
])
def test_resolve_refuses_a_scope_it_does_not_cover(tmp_path, monkeypatch, override):
    root = _batch_root(tmp_path, "exp044_ghcp_net5", "HyeonSang/exp044_ghcp_net5_private")
    env = _env(tmp_path, "exp044_ghcp_net5", **override)
    monkeypatch.setenv("GITHUB_OUTPUT", env["GITHUB_OUTPUT"])
    assert wt.resolve(env, repo=tmp_path, batch_root=root) == 2
    assert "active=true" not in _outputs(tmp_path)


def test_resolve_refuses_an_unreadable_experiment(tmp_path, monkeypatch):
    root = _batch_root(tmp_path, "exp044_ghcp_net5", "HyeonSang/exp044_ghcp_net5_private")
    env = _env(tmp_path, "../../escape")
    monkeypatch.setenv("GITHUB_OUTPUT", env["GITHUB_OUTPUT"])
    assert wt.resolve(env, repo=tmp_path, batch_root=root) == 1


@needs_exp043
def test_resolve_refuses_when_main_already_publishes_the_row(tmp_path, monkeypatch, capsys):
    root = _batch_root(tmp_path, "exp044_ghcp_net5", "HyeonSang/exp044_ghcp_net5_private")
    grades = tmp_path / "data" / "grades"
    grades.mkdir(parents=True)
    (grades / "exp044_ghcp_net5__leak.json").write_text(json.dumps(_plant(_grade())), encoding="utf-8")
    env = _env(tmp_path, "exp044_ghcp_net5")
    monkeypatch.setenv("GITHUB_OUTPUT", env["GITHUB_OUTPUT"])
    assert wt.resolve(env, repo=tmp_path, batch_root=root) == 1
    out = capsys.readouterr().out
    assert "exp044_ghcp_net5__leak.json" in out and "SECRET" not in out
    assert "active=true" not in _outputs(tmp_path)


def test_resolve_refuses_when_main_already_publishes_a_checkpoint(tmp_path, monkeypatch):
    root = _batch_root(tmp_path, "exp044_ghcp_net5", "HyeonSang/exp044_ghcp_net5_private")
    progress = tmp_path / "data" / "grades" / "_repeats" / "run-002" / "_progress"
    progress.mkdir(parents=True)
    (progress / f"exp044_ghcp_net5__judge_x__v2.2__{W}.json").write_text("{}", encoding="utf-8")
    env = _env(tmp_path, "exp044_ghcp_net5")
    monkeypatch.setenv("GITHUB_OUTPUT", env["GITHUB_OUTPUT"])
    assert wt.resolve(env, repo=tmp_path, batch_root=root) == 1


# --- the job log ------------------------------------------------------------------------------------
STEP8_LOG = "\n".join([
    "[1/5] 02aa1805 -> 61.5% (16.0/26)",
    f"[2/5] {W[:8]} -> 50.0% (5.0/10)SECRET_photo.png:  40%",
    f"[time-guard] grading deadline reached during {W} while starting child SECRET_listing_photo",
    f"[time-guard] grading deadline reached during {W} while starting item r-12",
    f"[progress] {W}: 3/32 items kept (+3 this chunk) → exp044_ghcp_net5__judge_x__v2.2__{W}.json",
    f"[progress] {W}: checkpoint SECRET_reason; grading the task whole",
    f"\n[time-guard] inside {W}: elapsed 334.2min > budget 334min; graded=4/5 remaining=1. "
    "Saving partial and requesting resume.",
    "[time-guard] partial saved → ../data/grades/exp044_ghcp_net5__judge_x__v2.2.json",
    "WARNING: judge item r-12 SECRET body",
    "ERROR: deliverable tree validation failed: mismatch missing=['SECRET_photo.png']",
    "ERROR: SECRET bare error",
    '{"reason": "runner_not_azure", "runner_evidence": {"runner_name": "SECRET"}, "status": "refused"}',
    "Traceback (most recent call last):",
    '  File "x.py", line 1, in <module>',
    "jsonschema.exceptions.ValidationError: 'SECRET evidence' is too long",
    "",
    "On instance['tasks'][4]:",
    "    'SECRET evidence'",
    "\x1b[31mSECRET coloured\x1b[0m",
    "SECRET_a.png:  40%|####      | 4/10\rSECRET_b.png: 100%|##########| 10/10",
    "[cost] ledger → exp044_ghcp_net5__judge_x__v2.2.cost_ledger.jsonl sha256=" + "a" * 64,
    "Completed grading: tasks=5, avg_pct=41.20, out=../data/grades/exp044_ghcp_net5__judge_x__v2.2.json",
])


def test_the_step8_log_shows_only_allowlisted_lines(tmp_path, capsys):
    log = tmp_path / "raw.log"
    log.write_text(STEP8_LOG, encoding="utf-8")
    assert wt.main(["filter-log", "--stage", "step8", "--log", str(log)]) == 0
    out = capsys.readouterr().out
    assert "SECRET" not in out
    for shown in (
        "[1/5] 02aa1805 -> 61.5% (16.0/26)",
        f"[time-guard] grading deadline reached during {W} [detail withheld]",
        f"[time-guard] grading deadline reached during {W} while starting item r-12",
        f"[progress] {W}: 3/32 items kept (+3 this chunk) → exp044_ghcp_net5__judge_x__v2.2__{W}.json",
        f"[progress] {W}: [detail withheld]",
        "[time-guard] partial saved → ../data/grades/exp044_ghcp_net5__judge_x__v2.2.json",
        "WARNING: [detail withheld]",
        "ERROR: deliverable tree validation failed [detail withheld]",
        "ERROR: [detail withheld]",
        "[refused] reason=runner_not_azure [detail withheld]",
        "Completed grading: tasks=5, avg_pct=41.20, out=../data/grades/exp044_ghcp_net5__judge_x__v2.2.json",
    ):
        assert shown in out.splitlines(), shown
    assert re.search(r"^\[withheld-log\] step8: \d+ lines, \d+ shown, \d+ withheld; exception types: "
                     r"jsonschema\.exceptions\.ValidationError$", out, re.MULTILINE)


def test_the_download_log_shows_only_allowlisted_lines(tmp_path, capsys):
    log = tmp_path / "raw.log"
    log.write_text("\n".join([
        "Resolved inference revision: " + "b" * 40,
        "Resolved inference revision: " + "b" * 40 + " SECRET_listing.png",
        "deliverable_files snapshot: HfHubHTTPError -- retry 1/5 in 2.0s",
        "Fetching 12 files: SECRET_photo.png",
        "Traceback (most recent call last):",
        "ValueError: deliverable tree mismatch for task x: missing=['SECRET.png']",
        "Downloaded inference from HyeonSang/exp044_ghcp_net5_private at " + "b" * 40,
    ]), encoding="utf-8")
    assert wt.main(["filter-log", "--stage", "download", "--log", str(log)]) == 0
    out = capsys.readouterr().out
    assert "SECRET" not in out
    assert "Resolved inference revision: " + "b" * 40 in out
    assert "deliverable_files snapshot: HfHubHTTPError -- retry 1/5 in 2.0s" in out
    assert "exception types: ValueError" in out


def test_a_line_that_only_looks_like_an_exception_names_no_type(tmp_path, capsys):
    """Thread output can land where a traceback's exception line belongs."""
    log = tmp_path / "raw.log"
    log.write_text("\n".join([
        "Traceback (most recent call last):",
        "SECRET_photo.png: 40%",
        "Traceback (most recent call last):",
        "SECRET_listing_photo_3: broke",
        "Traceback (most recent call last):",
        '  File "x.py", line 1, in <module>',
        "core.grader.GradingDeadlineExceeded: SECRET",
    ]), encoding="utf-8")
    assert wt.main(["filter-log", "--stage", "step8", "--log", str(log)]) == 0
    out = capsys.readouterr().out
    assert "SECRET" not in out
    assert out.rstrip().endswith("exception types: core.grader.GradingDeadlineExceeded")


def test_the_log_filter_never_fails_the_step(tmp_path, capsys):
    assert wt.main(["filter-log", "--stage", "step8", "--log", str(tmp_path / "absent.log")]) == 0
    assert "[withheld-log] step8: 0 lines, 0 shown, 0 withheld" in capsys.readouterr().out


# --- where the script lives -------------------------------------------------------------------------
def test_the_script_the_workflow_calls_is_in_the_repository():
    proc = subprocess.run(["git", "ls-files", "--error-unmatch", "batch-runner/scripts/withheld_tasks.py"],
                          cwd=str(REPO_ROOT), capture_output=True, text=True)
    assert proc.returncode == 0, "withheld_tasks.py is not tracked; add its .gitignore negation"


def test_the_script_is_outside_the_grader_seal():
    """Adding or changing it must not refingerprint the grader or touch the sealed files."""
    import step8_grade

    text = Path(step8_grade.__file__).read_text(encoding="utf-8")
    hashed = text[text.index("def compute_grader_source_hash"):]
    hashed = hashed[:hashed.index("\ndef ", 1)]
    # The only scripts/ file in the grader source hash is the downloader.
    assert hashed.count('"scripts"') == hashed.count('"scripts" / "download_inference_from_hf.py"') == 1
    seals = sorted((BATCH_RUNNER_ROOT / "experiments" / "execution_envelope").glob("gpt56_sol_grader_seal_*.json"))
    assert seals
    for seal in seals:
        sealed = json.loads(seal.read_text(encoding="utf-8"))["files"]
        for path in ("batch-runner/scripts/withheld_tasks.py", "batch-runner/scripts/verify_published_grades.py",
                     ".github/workflows/grade-run.yml"):
            assert path not in sealed, (seal.name, path)


# --- the workflow -----------------------------------------------------------------------------------
@pytest.fixture(scope="module")
def grade_job() -> dict:
    yaml = pytest.importorskip("yaml")
    return yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))["jobs"]["grade"]


def _step(job: dict, name: str) -> dict:
    return next(s for s in job["steps"] if s.get("name") == name)


def _names(job: dict) -> list[str]:
    return [s.get("name") for s in job["steps"]]


GATE = "(steps.withheld.outputs.active == 'false' || steps.redact.outcome == 'success')"


def test_the_steps_sit_where_the_redaction_needs_them(grade_job):
    names = _names(grade_job)
    resolve = names.index("Resolve withheld tasks")
    assert names[resolve - 1] == "Install dependencies"
    assert names[resolve + 1] == "Determine renderer requirement"
    assert resolve < names.index("Download inference results from HF") < names.index("Run grading")
    redact = names.index("Withhold task content from the grade")
    assert names[redact - 1] == "Commit combined solve+grade USD journal"
    assert names[redact + 1] == "Commit grade result"
    assert redact < names.index("Upload cost ledger") < names.index("Upload grade artifact")


def test_the_resolver_holds_no_secret_and_always_runs(grade_job):
    step = _step(grade_job, "Resolve withheld tasks")
    assert step["id"] == "withheld" and "if" not in step and "env" not in step
    assert "secrets." not in json.dumps(step)
    assert step["run"].strip() == "python batch-runner/scripts/withheld_tasks.py resolve"


def test_the_download_is_quiet_only_on_a_withheld_run(grade_job):
    step = _step(grade_job, "Download inference results from HF")
    assert step["env"]["WITHHELD_ACTIVE"] == "${{ steps.withheld.outputs.active }}"
    run = step["run"]
    branch = run.index('if [[ "$WITHHELD_ACTIVE" == "false" ]]; then')
    assert branch < run.index("export HF_HUB_DISABLE_PROGRESS_BARS=1 HF_HUB_VERBOSITY=error")
    assert "HF_HUB" not in json.dumps(grade_job.get("env", {}))
    assert run.index("DOWNLOAD_RC=$?") < run.index("filter-log --stage download") < run.index('exit "$DOWNLOAD_RC"')
    assert "timeout 60 python scripts/withheld_tasks.py filter-log --stage download" in run
    assert run.index('if ! exec 3>&1 4>&2 >"$WITHHELD_RAW_LOG" 2>&1; then') < run.index("DOWNLOAD_RC=$?")


def test_step8_output_is_captured_and_rc_written_first(grade_job):
    step = _step(grade_job, "Run grading")
    run = step["run"]
    assert step["env"]["WITHHELD_ACTIVE"] == "${{ steps.withheld.outputs.active }}"
    assert step["env"]["GRADER_TIME_BUDGET_SEC"] == "20280"
    order = [run.index(s) for s in (
        "set +e", "export GRADER_TIME_BUDGET_SEC=20040", "if ! exec 3>&1 4>&2 >\"$WITHHELD_RAW_LOG\" 2>&1; then",
        'python step8_grade.py "${ARGS[@]}"', "RC=$?", "exec 1>&3 2>&4 3>&- 4>&-", "set -e",
        'echo "rc=$RC" >> "$GITHUB_OUTPUT"', "timeout 60 python scripts/withheld_tasks.py filter-log --stage step8",
        "[grade-step] step8_grade.py exited with rc=$RC", 'if [[ "$RC" != "0" && "$RC" != "7" ]]; then')]
    assert order == sorted(order)
    assert "|| echo \"::warning::[withheld] the step 8 log filter" in run


def test_a_withheld_run_still_fits_inside_the_job_timeout():
    """test_full_gold_corpus_contract's arithmetic, with the withheld steps' own timeouts added."""
    text = WORKFLOW.read_text(encoding="utf-8")
    budget = int(re.search(r"export GRADER_TIME_BUDGET_SEC=(\d+)", text).group(1)) / 60
    timeout = int(re.search(r"^\s*timeout-minutes:\s*(\d+)", text, re.MULTILINE).group(1))
    tails = [int(m) for m in re.findall(r"timeout (\d+) python (?:batch-runner/)?scripts/withheld_tasks\.py", text)]
    assert len(tails) == 3
    setup, longest_item, save, resolve = 6.3, 12.0, 2.0, 0.1
    assert setup + resolve + budget + longest_item + save + sum(tails) / 60 <= timeout


def test_the_redaction_runs_whatever_step8_did(grade_job):
    step = _step(grade_job, "Withhold task content from the grade")
    assert step["id"] == "redact"
    assert step["if"] == "always() && inputs.dry_run == false && steps.withheld.outputs.active == 'true'"
    assert step["env"] == {
        "WITHHELD_TASK_IDS": "${{ steps.withheld.outputs.task_ids }}",
        "REDACT_GRADE_FILE": "${{ steps.grade.outputs.grade_file }}",
        "REDACT_PROGRESS_FILE": "${{ steps.grade.outputs.grade_progress_file }}",
        "REDACT_INFERENCE_REVISION": "${{ steps.inference.outputs.revision }}",
        "GRADE_RC": "${{ steps.grade.outputs.rc }}",
    }
    assert step["run"].lstrip().startswith("timeout 120 python batch-runner/scripts/withheld_tasks.py redact")


def test_nothing_publishes_the_grade_unless_the_redaction_passed(grade_job):
    commit = _step(grade_job, "Commit grade result")
    assert commit["if"].endswith(f"&& {GATE}")
    assert commit["env"]["WITHHELD_CHECKPOINT_DROPPED"] == "${{ steps.redact.outputs.checkpoint_dropped }}"
    run = commit["run"]
    assert run.index('GRADE_PROGRESS_FILE=""') < run.index("PROGRESS_DIR=")
    assert GATE in _step(grade_job, "Auto-analyze (final chunk only)")["if"]
    # A cancelled grading step can leave step 8 alive in the container; its file is not uploaded.
    assert _step(grade_job, "Upload grade artifact")["if"].endswith(
        "&& (steps.withheld.outputs.active == 'false' || "
        "(steps.redact.outcome == 'success' && steps.grade.conclusion != 'cancelled'))")
    retrigger = _step(grade_job, "Auto-retrigger next chunk (time budget hit)")
    assert retrigger["if"].endswith("&& steps.redact.outputs.checkpoint_dropped != 'true'")
    # The ledger upload is the record of what was spent; it stays ungated.
    assert _step(grade_job, "Upload cost ledger")["if"] == "always() && inputs.dry_run == false"


def _fragment_env(tmp_path: Path, active: str) -> dict:
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir(exist_ok=True)
    shim = bin_dir / "python"
    shim.write_text(f'#!/bin/sh\nexec "{sys.executable}" "$@"\n', encoding="utf-8")
    shim.chmod(0o755)
    env = {k: v for k, v in os.environ.items() if k not in ("GRADER_TIME_BUDGET_SEC",)}
    env.update(PATH=f"{bin_dir}{os.pathsep}{env.get('PATH', '')}", WITHHELD_ACTIVE=active, SOL_COMBINED_USD="false",
               GRADER_TIME_BUDGET_SEC="20280", RUNNER_TEMP=str(tmp_path), GITHUB_OUTPUT=str(tmp_path / "out.txt"),
               GRADE_EXPERIMENT_YAML="exp044_ghcp_net5", GRADE_CONFIG="c.yaml", GRADE_RESUME="false",
               GRADE_FORCE="false", GRADE_DRY_RUN="false", GRADE_TASKS_LIMIT="0", GRADE_TASKS="",
               GRADE_SHARD_COUNT="1", GRADE_SHARD_INDEX="0", GRADE_RUN_ORDINAL="1", GRADE_INFERENCE_REVISION="b" * 40)
    return env


@pytest.mark.skipif(shutil.which("timeout") is None or shutil.which("bash") is None,
                    reason="needs bash and coreutils timeout, as the grading image has")
@pytest.mark.parametrize("active", ["true", "false"])
def test_the_run_grading_script_keeps_step8_output_off_the_log(grade_job, tmp_path, active):
    work = tmp_path / "work"
    (work / "batch-runner" / "scripts").mkdir(parents=True)
    shutil.copy2(SCRIPT, work / "batch-runner" / "scripts" / "withheld_tasks.py")
    (work / "batch-runner" / "step8_grade.py").write_text(
        "import os, sys\n"
        "print('[1/5] 02aa1805 -> 61.5% (16.0/26)')\n"
        "print('ERROR: deliverable tree validation failed: SECRET_photo.png', file=sys.stderr)\n"
        "print('budget=' + os.environ['GRADER_TIME_BUDGET_SEC'], file=sys.stderr)\n"
        "sys.exit(7)\n", encoding="utf-8")
    env = _fragment_env(tmp_path, active)
    proc = subprocess.run(["bash", "-e", "-c", _step(grade_job, "Run grading")["run"]], cwd=work, env=env,
                          capture_output=True, text=True, timeout=120)
    log = proc.stdout + proc.stderr
    assert proc.returncode == 0, log
    assert "rc=7" in (tmp_path / "out.txt").read_text(encoding="utf-8")
    assert "[1/5] 02aa1805 -> 61.5% (16.0/26)" in log
    if active == "true":
        assert "SECRET" not in log and "ERROR: deliverable tree validation failed [detail withheld]" in log
        raw = (tmp_path / "withheld-step8.log").read_text(encoding="utf-8")
        assert "SECRET_photo.png" in raw and "budget=20040" in raw
    else:
        assert "SECRET_photo.png" in log and "budget=20280" in log


@pytest.mark.skipif(shutil.which("bash") is None, reason="needs bash, as the grading image has")
def test_a_capture_that_cannot_open_its_file_stops_before_step8(grade_job, tmp_path):
    """bash keeps the old stdout when `exec >file` fails; the step must stop instead."""
    work = tmp_path / "work"
    (work / "batch-runner").mkdir(parents=True)
    (work / "batch-runner" / "step8_grade.py").write_text(
        "import pathlib\npathlib.Path('ran').touch()\nprint('SECRET_photo.png')\n", encoding="utf-8")
    env = _fragment_env(tmp_path, "true")
    env["RUNNER_TEMP"] = str(tmp_path / "missing" / "dir")
    proc = subprocess.run(["bash", "-e", "-c", _step(grade_job, "Run grading")["run"]], cwd=work, env=env,
                          capture_output=True, text=True, timeout=120)
    assert proc.returncode != 0
    assert not (work / "batch-runner" / "ran").exists()
    assert "SECRET" not in proc.stdout + proc.stderr
    assert "::error::[withheld] cannot capture step 8's output; grading does not start" in proc.stdout


@pytest.mark.skipif(shutil.which("timeout") is None or shutil.which("bash") is None,
                    reason="needs bash and coreutils timeout, as the grading image has")
@pytest.mark.parametrize("temp", ["present", "missing"])
def test_the_download_script_keeps_file_names_off_the_log(grade_job, tmp_path, temp):
    work = tmp_path / "work"
    (work / "batch-runner" / "scripts").mkdir(parents=True)
    shutil.copy2(SCRIPT, work / "batch-runner" / "scripts" / "withheld_tasks.py")
    revision = "c" * 40
    (work / "batch-runner" / "scripts" / "download_inference_from_hf.py").write_text(
        "import json, pathlib, sys\n"
        "pathlib.Path('ran').touch()\n"
        f"print('Resolved inference revision: {revision}')\n"
        "print('Fetching 12 files: SECRET_photo.png', file=sys.stderr)\n"
        "out = pathlib.Path(sys.argv[sys.argv.index('--output') + 1])\n"
        "out.parent.mkdir(parents=True, exist_ok=True)\n"
        f"out.write_text(json.dumps({{'source_revision': '{revision}'}}))\n", encoding="utf-8")
    env = _fragment_env(tmp_path, "true")
    if temp == "missing":
        env["RUNNER_TEMP"] = str(tmp_path / "missing" / "dir")
    proc = subprocess.run(["bash", "-e", "-c", _step(grade_job, "Download inference results from HF")["run"]],
                          cwd=work, env=env, capture_output=True, text=True, timeout=120)
    log = proc.stdout + proc.stderr
    assert "SECRET" not in log
    if temp == "present":
        assert proc.returncode == 0, log
        assert f"Resolved inference revision: {revision}" in log
        assert f"revision={revision}" in (tmp_path / "out.txt").read_text(encoding="utf-8")
        assert "SECRET_photo.png" in (tmp_path / "withheld-download.log").read_text(encoding="utf-8")
    else:
        assert proc.returncode != 0
        assert not (work / "batch-runner" / "ran").exists()
        assert "::error::[withheld] cannot capture the download's output; nothing is downloaded" in proc.stdout


# --- the dashboard ----------------------------------------------------------------------------------
FIXTURES = REPO_ROOT / "scripts" / "__tests__" / "fixtures"


def test_the_dashboard_fixture_is_what_the_redaction_writes():
    """scripts/__tests__/a-withheld-row-is-not-a-different-outcome.test.mjs reads this pair."""
    normal = json.loads((FIXTURES / "withheld-row.normal.json").read_text(encoding="utf-8"))
    redacted = json.loads((FIXTURES / "withheld-row.redacted.json").read_text(encoding="utf-8"))
    ids = tuple(t["task_id"] for t in normal["tasks"])
    payload = copy.deepcopy(normal)
    assert wt.redact_payload(payload, ids) == len(ids)
    wt.check(normal, payload, ids)
    assert payload == redacted
