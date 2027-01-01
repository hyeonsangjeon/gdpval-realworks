"""gpt-6.2-astra's first run, exp060_a62_head45: registered on 2026-12-23 at the ceiling the owner had approved.

It solves the 45 tasks that gpt-6-astra and gpt-5.6-sol solved in December (docs/astra62-preregistration.md). This file
holds:

* the 45 tasks, exp048's 20 and then exp050's 25, in the run file, the registry and the pre-registration;
* the approval on both sides, with the owner's word and the same ceiling, and both sides refused without it;
* the ceiling, recomputed from the committed records of exp048 and exp050, and what the gate does with it;
* the run file and the grading config, which are exp050's but for what the pre-registration names;
* the workflow's own step scripts: with relay_max_runs 0 a part saves its work and stops, and the command in the run
  file's head sends a part that picks the work up, a second copy of it too. A local folder stands in for the Hub, and a
  script that only takes notes for gh;
* the figures the pre-registration gives: the stop lines, December's scores, their gaps and intervals.

Model-free and offline.
"""

from __future__ import annotations

import copy
import dataclasses
import json
import math
import random
import re
import statistics
import subprocess
import sys
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest

import sol_batch_controls as controls
import sol_batch_grading as grading
import step2_run_inference as step2
from core.codex_runtime_config import PINNED_CODEX_CLI_VERSION

from .test_a_relay_leg_runs_the_source_it_started_with import _contract
from .test_astra62_batch_profile import pin_the_fixture_host
from .test_astra_p2b_registration import _p2_journal, _p2_judged_items
from .test_astra_panel_registration import (
    BATCH_RUNNER, EXP035_GRADE, EXPERIMENTS, GRADES, GRADING_CONFIGS, REPO_ROOT, _composite, _install, _never,
    _newline_sha, _preflight_argv, _task_ids, _withdrawn, _yaml,
)
from .test_audio_notes_registration import _pinned_codex, needs_codex
from .test_audio_sample_registration import _audio_files, _catalog, _up5, offline  # noqa: F401 - offline is a fixture
from .test_codex_runtime_end_to_end import refuses
from .test_relay_checkpoint import _checkpoint_result
from .test_sol_batch_controls import (  # noqa: F401 - fixtures are used by name
    _executor, _install_kwargs, _prepared, _record, _settings, fixed_auth, ledgers, unit_runner,
)

D = Decimal
RUN, CONFIG, MODEL = "exp060_a62_head45", "exp060_v2_sol_max", "gpt-6.2-astra"
BASIS = "astra62_list_20261222"
EXP048, EXP049, EXP050, EXP051 = "exp048_astra_head20", "exp049_sol_ctl20", "exp050_astra_ext25", "exp051_sol_ctl25"
ORDERED_SHA256 = "431445866c61a815b0562268ad7324d68580ecc24c1732a2c873c27eb7b0ea71"
NEWLINE_SHA256 = "cb3415511bbc88431ae5fe5d4aa1689d6ec352c5c92cd552891d92de91754ed1"
#: The approved money in USD: (ceiling, solve budget, grading reserve, attempt reserve, admit line).
CAPS = ("475", "305", "170", "48", "257")
#: The owner's answer on 2026-12-22 to an ask that named the 45 tasks, both parts of the ceiling and the waits.
OWNER_WORD, APPROVED_AT = "보내", "16:56 UTC"
DOC = REPO_ROOT / "docs/astra62-preregistration.md"
RECORDS = BATCH_RUNNER / "docs/run_records"
WORKFLOW = REPO_ROOT / ".github/workflows/batch-run.yml"
#: December's grades of the 45 tasks, by grader source, so that a later regrade does not move the test.
GRADE_SOURCES = {EXP048: "bbfc8a0b15eba1c4", EXP049: "4ffa218163766c55", EXP050: "c16b60c598dce88a",
                 EXP051: "137f59dc5579e72a"}


def _doc() -> str:
    """The pre-registration on one line, so a figure is found across a line break."""
    return " ".join(DOC.read_text(encoding="utf-8").split())


def _head() -> str:
    """The run file's comment block on one line."""
    text = (EXPERIMENTS / f"{RUN}.yaml").read_text(encoding="utf-8").split("\nexperiment:")[0]
    return " ".join(text.replace("\n#", "\n").split())


# -- the tasks --------------------------------------------------------------------------------


def test_the_45_are_exp048s_and_then_exp050s_everywhere():
    tasks, run, catalog = _task_ids(RUN), controls.RUNS[RUN], _catalog()
    assert tasks == _task_ids(EXP048) + _task_ids(EXP050) == _task_ids(EXP049) + _task_ids(EXP051)
    assert len(tasks) == len(set(tasks)) == 45 == run.task_count
    assert controls.ordered_task_ids_sha256(tasks) == ORDERED_SHA256 == run.ordered_task_ids_sha256
    text = DOC.read_text(encoding="utf-8")
    assert re.findall(r"^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$", text, flags=re.MULTILINE) == tasks
    assert ORDERED_SHA256 in text and _newline_sha(tasks) == NEWLINE_SHA256 in text
    items = [sum(catalog[task]["rubric_item_count"] for task in _task_ids(name)) for name in (EXP048, EXP050)]
    assert items == [977, 1190] and "2,167 (977 + 1,190)" in text
    assert [task[:8] for task in tasks if _audio_files(catalog[task])] == ["4b894ae3"]
    # They were picked because gpt-5.4 had scored below 85 on each.
    gpt54 = {row["task_id"]: row for row in json.loads((GRADES / EXP035_GRADE).read_text(encoding="utf-8"))["tasks"]}
    assert max(gpt54[task]["pct"] for task in tasks) < 85


# -- approved on both sides, and refused without the approval ---------------------------------


def test_it_is_approved_on_both_sides_with_the_owners_word_and_the_same_ceiling():
    assert controls.registry_problems() == [] and grading.approval_problems() == []
    run, twin = controls.RUNS[RUN], grading.EXP060_A62_HEAD45
    ceiling, budget, reserve, attempt, admit = CAPS
    # Every other field at its default: its profile's catalog, no preprocessor, no notes and no earlier spend.
    assert run == controls.SolRun(
        experiment_id=RUN, grading_config_name=CONFIG, task_count=45, ordered_task_ids_sha256=ORDERED_SHA256,
        approval=(f'owner 2026-12-22 ("{OWNER_WORD}", {APPROVED_AT}: the 45 tasks of exp048 and exp050 on {MODEL}, USD'
                  f" {ceiling} = {budget} solve + {reserve} grading)"),
        ceiling_usd=D(ceiling), grading_reserve_usd=D(reserve), attempt_reserve_usd=D(attempt),
        narrative_allowance_usd=D("2.00"), booking_basis=BASIS, model=MODEL)
    assert (run.solve_budget_usd, run.admit_while_at_most_usd) == (D(budget), D(admit))
    assert dataclasses.asdict(twin) == dict(
        experiment_id=RUN, config_name=CONFIG, ceiling_usd=D(ceiling), solve_seed=grading.SOLVE_SEED_SOL_BATCH,
        exclusive_experiment=True, inference_revision=None, task_ids_sha256=None,
        approved=(f'2026-12-22 owner ("{OWNER_WORD}", {APPROVED_AT}): solve the 45 tasks of exp048 and exp050 on'
                  f" {MODEL} and grade them; USD {ceiling} for the solve and its grade together"),
        booking_basis=grading.BASIS_TENANT_20261126, solve_booking_basis=BASIS, run_ordinal=None,
        judge_model=grading.SOL_JUDGE)
    assert [entry for entry in grading.APPROVALS
            if entry.experiment_id == RUN and entry not in grading.REPAIR] == [twin] == [grading.APPROVALS[24]]
    # The other 175 tasks were registered on 2026-12-28 (test_astra62_rest175_registration.py), and the one retry round
    # of the 220 after them (test_a62_retry_registration.py).
    assert {name for name, entry in controls.RUNS.items() if entry.model == MODEL} == {
        RUN, "exp061_a62_rest88", "exp062_a62_rest87", "exp064_a62_retry"}
    assert f'The answer was "{OWNER_WORD}" ("send it"), on 2026-12-22 at {APPROVED_AT}. Both registries carry' in _doc()
    assert f'Approved 2026-12-22 ------------------- The owner answered "{OWNER_WORD}" ({APPROVED_AT})' in _head()


def test_the_solve_and_the_grade_are_refused_before_anything_without_the_approval(tmp_path, monkeypatch, capsys):
    _withdrawn(monkeypatch, RUN)
    monkeypatch.setattr(grading, "APPROVALS", tuple(
        dataclasses.replace(entry, approved=None, ceiling_usd=None) if entry.experiment_id == RUN else entry
        for entry in grading.APPROVALS))
    assert grading.approval_problems() == []
    prepared = _prepared(tmp_path)
    executor = SimpleNamespace(runner=object())
    runner = executor.runner
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_run_not_approved$"):
        _install(executor, tmp_path, RUN)
    assert executor.runner is runner and list(tmp_path.iterdir()) == [prepared]
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch", "preflight"):
        monkeypatch.setattr(grading, name, _never(name))
    assert grading.main(_preflight_argv(RUN, CONFIG)) == grading.REFUSED_EXIT
    refusal = json.loads(capsys.readouterr().err.splitlines()[-1])
    assert refusal["reason"] == grading.UNVERIFIED
    assert "registered but not approved for spending" in refusal["detail"]


def test_with_the_approval_the_solve_and_the_grade_get_past_that_check(tmp_path, monkeypatch):
    # These bare settings are not the provider settings, so install() still stops before it makes anything.
    prepared = _prepared(tmp_path)
    with pytest.raises(controls.SolBatchControlsRefused, match="^sol_batch_model_drift$"):
        _install(SimpleNamespace(runner=object()), tmp_path, RUN)
    assert list(tmp_path.iterdir()) == [prepared]
    monkeypatch.chdir(BATCH_RUNNER)
    for name in ("published_solve", "prior_grading", "check_grade_writers", "_fetch"):
        monkeypatch.setattr(grading, name, _never(name))
    monkeypatch.setattr(grading, "preflight", _never("the preflight itself"))
    with pytest.raises(AssertionError, match="the preflight itself"):
        grading.main(_preflight_argv(RUN, CONFIG))


# -- the ceiling ------------------------------------------------------------------------------


def _december() -> list[dict]:
    """gpt-6-astra's attempts on the 45 tasks, one each, from exp048's and exp050's committed controls records."""
    paths = [*sorted(RECORDS.glob(f"astra_p2_readout_20261219/controls_records/{EXP048}.run-*.json")),
             *sorted(RECORDS.glob(f"astra_p2b_readout_20261220/controls_records/{EXP050}.run-*.json"))]
    parts = [json.loads(path.read_text(encoding="utf-8"))["attempts"] for path in paths]
    # Each run's first part solved 16 tasks.
    assert [len(part) for part in parts] == [16, 4, 16, 9]
    attempts = [row for part in parts for row in part]
    assert [row["task_id"] for row in attempts] == _task_ids(RUN)
    return attempts


def _expected_solve() -> tuple[Decimal, Decimal, Decimal]:
    """At gpt-6.2-astra's prices: gpt-6-astra's tokens on the 45, one request that Azure cuts off, both with five."""
    rates, old = controls.load_booking_rates(BASIS), controls.load_booking_rates("astra_list_20261216")
    # A cut-off request books uncached input and output, and both cost the same share of gpt-6-astra's price.
    share = rates.booked.output / old.booked.output
    assert share == rates.booked.cache_write / old.booked.cache_write == D("0.8")
    tokens, cut_off = D(0), {}
    for row in _december():
        tokens += controls.booked_price_usd(
            **{key: row[key] for key in ("input_tokens", "cached_input_tokens", "output_tokens", "reasoning_tokens",
                                         "reported_cache_write_tokens")},
            request_input_tokens=row["tier_request_input_tokens"], rates=rates)
        if row["in_flight_usd"] is not None:
            assert (row["tier"], row["error_category"]) == ("short", "transport_error")
            cut_off[row["task_id"][:8]] = D(row["in_flight_usd"]) * share
    assert set(cut_off) == {"be830ca0", "61f546a8"}
    each = sum(cut_off.values()) / 2
    return tokens, each, tokens + 5 * each


def test_the_ceiling_follows_from_the_committed_records():
    tokens, each, solve = _expected_solve()
    with_margin = solve * D("1.5")
    spent, judged = (sum(values) for values in zip(*((_p2_journal(name)[1], _p2_judged_items(name))
                                                     for name in (EXP048, EXP050))))
    graded = spent / judged * 2167 * D("1.15") + D("2.00")
    ceiling, budget, reserve, attempt, admit = (D(value) for value in CAPS)
    assert controls.PROFILES[MODEL].solve_bases[BASIS].attempt_reserve_usd == attempt
    assert (budget, reserve) == (_up5(with_margin + attempt), _up5(graded))
    assert (ceiling, admit) == (budget + reserve, budget - attempt)
    # To the cent, as the pre-registration's table and the run file give them.
    assert (round(tokens, 2), round(each, 3), round(5 * each, 2), round(solve, 2), round(solve / 45, 2),
            round(with_margin, 2), round(with_margin + attempt, 2), round(graded, 2)) == tuple(map(D, (
                "136.17", "6.708", "33.54", "169.71", "3.77", "254.57", "302.57", "165.45")))
    assert (round(spent, 2), judged, round(spent / judged, 5)) == (D("133.34"), 2033, D("0.06559"))
    for phrase in ("at gpt-6.2-astra's prices | 136.17 |", "at 6.708 each | 33.54 |", "3.77 per task | 169.71 |",
                   "| 254.57 |", "| 302.57, so **305** |", "0.06559 per rubric item x 2,167 items x 1.15 + 2.00",
                   "| 165.45, so **170** |", "**The ceiling is USD 475: 305 for solving and 170 for judging.**",
                   "booked 133.34 for the 43 tasks they scored, which have 2,033 items",
                   "while booked solving is at most 257"):
        assert phrase in _doc(), phrase
    for phrase in ("136.17", "6.708", "33.54", "169.71, 3.77 per task", "254.57", "302.57, so 305", "165.45, so 170",
                   "USD 475 = 305 solve + 170 grading", "booked solve spend <= 257"):
        assert phrase in _head(), phrase


def test_attempts_start_through_257_and_there_is_room_for_one_attempt_of_48(
        tmp_path, monkeypatch, unit_runner, ledgers):
    pin_the_fixture_host(monkeypatch)
    run, ledger, doc = controls.RUNS[RUN], ledgers(), _doc()
    executor, settings = _executor(ledger, _settings(model=MODEL))
    session = controls.install(executor, **_install_kwargs(settings, ledger, tmp_path, experiment_id=RUN,
                                                           task_ids=_task_ids(RUN)))
    header = _record(tmp_path / "sol_batch_controls_condition_a.json")["header"]
    assert header["requested"]["model"] == MODEL and header["catalog"]["slugs"] == [MODEL]
    assert [header["usd"][key] for key in ("ceiling", "solve_budget", "grading_reserve", "attempt_reserve",
                                           "admit_while_spend_at_most")] == [f"{value}.00000000" for value in CAPS]
    for spent, refusal in (("257", None), ("257.00000001", controls.USD_CEILING_REACHED)):
        session.seed_usd = D(spent)
        assert session.admit("t")[0] == refusal
    # An attempt without tokens, or a sub-agent, books 48. At the expected pace the last task starts after one, not two.
    line, pace = run.admit_while_at_most_usd, _expected_solve()[2] / 45
    assert 44 * pace + 48 <= line < 44 * pace + 2 * 48
    assert f"Above {(line - 48) / 44} per task there is no room even for one" in doc
    # One task that is refused for rate each time it is tried, and then the others at the expected pace.
    booked, started = 4 * D(48), 1
    while booked <= line:
        booked, started = booked + pace, started + 1
    assert (f"one task can book {4 * 48}. If that is the first task, only {started} of the 45 start at the expected "
            "pace.") in doc


def test_how_azure_refused_first_requests_in_november():
    folder = RECORDS / "sol220_readout_20261128/self_reports"
    runs = {name: json.loads((folder / f"{name}.self_report.json").read_text(encoding="utf-8"))["task_results"]
            for name in ("exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97")}
    # Only the prompt was seen, and no tokens were reported: each booked the whole reserve of those runs, 51.
    refused = {(name, place): row for name, rows in runs.items() for place, row in enumerate(rows, 1)
               if row["observability"]["budget_metrics"]["conservative_cost_usd"] == 51}
    assert list(refused) == [("exp040_sol_last97", place) for place in (83, 85, 86)]
    assert {row["observability"]["codex"]["items_seen"] for row in refused.values()} == {1}
    # From the first of them to the last, the four tasks ran for half a minute in all.
    assert sum(row["latency_ms"] for row in runs["exp040_sol_last97"][82:86]) < 60_000
    assert (f"In November Azure refused {len(refused)} of gpt-5.6-sol's {sum(map(len, runs.values()))} tasks at the "
            "first request, all within a few minutes.") in _doc()


@needs_codex
def test_if_azure_refuses_every_request_six_attempts_start_and_book_288(tmp_path, native_hosted_runner, ledgers):
    run = controls.RUNS[RUN]
    with _pinned_codex(tmp_path, ledgers, run, refuses(400, "Unsupported value: 'max'"), repeat_last=True) as (
            runner, _server):
        assert runner.run("x", model=MODEL, task_id="t")["error_category"] == "turn_failed"
        (row,) = _record(tmp_path / "r.json")["attempts"]
        assert (row["booked_usd"], row["basis"]) == ("48.00000000", "usage_unreported")
        # Each further one books the same. The gate, after one to six of them: the sixth starts, the seventh does not.
        session, starts = runner._sol_session, []
        for more in range(6):
            session.seed_usd = D(48) * more
            starts.append(session.admit("t")[0] is None)
    assert starts == [True] * 5 + [False]
    assert "six attempts would start and book 288" in _doc()


# -- the files --------------------------------------------------------------------------------


def test_the_run_file_is_exp050s_but_for_its_identity_tasks_model_region_and_the_wait():
    mine, expected = _yaml(EXPERIMENTS / f"{RUN}.yaml"), copy.deepcopy(_yaml(EXPERIMENTS / f"{EXP050}.yaml"))
    expected["condition_a"]["model"]["deployment"] = expected["execution"]["codex"]["model"] = MODEL
    expected["execution"]["relay_max_runs"] = 0
    expected["control"]["changed"] = ["model", "azure_region"]
    expected["data"]["source"] = f"HyeonSang/{RUN}"
    expected["data"]["filter"]["task_ids"] = _task_ids(EXP048) + _task_ids(EXP050)
    identity = mine.pop("experiment")
    author = expected.pop("experiment")["author"]
    assert mine == expected
    assert (identity["id"], identity["author"], identity["created_at"]) == (RUN, author, "2026-12-23")
    # exp048's setup too: the two files agree from the condition on.
    exp048, exp050 = (_yaml(EXPERIMENTS / f"{name}.yaml") for name in (EXP048, EXP050))
    assert all(exp048[key] == exp050[key] for key in ("condition_a", "execution", "output"))


def test_the_grading_config_is_exp050s_with_its_own_identity():
    text, exp050 = ((GRADING_CONFIGS / f"{name}.yaml").read_text(encoding="utf-8")
                    for name in (CONFIG, "exp050_v2_sol_max"))
    assert text[text.index("\njudge:"):] == exp050[exp050.index("\njudge:"):]
    config = _yaml(GRADING_CONFIGS / f"{CONFIG}.yaml")
    assert set(config) == set(_yaml(GRADING_CONFIGS / "exp050_v2_sol_max.yaml"))
    assert config["config_name"] == CONFIG and (config["judge"]["model"], config["judge"]["reasoning"]) == (
        grading.SOL_JUDGE, {"effort": "max"})
    # The approval is not written here: step 8 hashes this file into the grade.
    assert RUN in config["description"] and "sol_batch_grading.APPROVALS, not here" in config["description"]


def test_the_public_files_name_no_address_and_no_private_place():
    for path in (DOC, EXPERIMENTS / f"{RUN}.yaml", GRADING_CONFIGS / f"{CONFIG}.yaml"):
        text = path.read_text(encoding="utf-8")
        assert set(re.findall(r"https?://([^/\s)]+)", text)) <= {"learn.microsoft.com"}, path.name
        assert not re.search(r"azure\.com|/Users/|@", text), path.name


# -- a part saves its work and stops ----------------------------------------------------------


#: A folder that stands in for the dataset on the Hub, one sub-folder per commit. Python loads it before any script.
HUB = '''
import os, shutil
from pathlib import Path
from types import SimpleNamespace
import huggingface_hub

HUB = Path(os.environ["HUB"])


def commits():
    return sorted(path.name for path in HUB.iterdir())


def commit(source, target):
    tree = HUB / f"{len(commits()) + 1:040x}"
    if commits():
        shutil.copytree(HUB / commits()[-1], tree)
    if isinstance(source, bytes):
        (tree / target).parent.mkdir(parents=True, exist_ok=True)
        (tree / target).write_bytes(source)
    else:
        shutil.copytree(source, tree / target)
    return SimpleNamespace(oid=tree.name)


class Api:
    def __init__(self, token=None):
        pass

    def upload_folder(self, *, folder_path, path_in_repo, **_):
        return commit(folder_path, path_in_repo)

    def upload_file(self, *, path_or_fileobj, path_in_repo, parent_commit, **_):
        assert parent_commit == commits()[-1]
        return commit(path_or_fileobj, path_in_repo)

    def repo_info(self, **_):
        return SimpleNamespace(sha=commits()[-1])

    def list_repo_commits(self, *, revision, **_):
        return [SimpleNamespace(commit_id=name) for name in reversed(commits()[:commits().index(revision) + 1])]

    def list_repo_files(self, *, revision, **_):
        return [path.relative_to(HUB / revision).as_posix() for path in (HUB / revision).rglob("*") if path.is_file()]


huggingface_hub.HfApi = Api
huggingface_hub.snapshot_download = lambda *, revision, **_: str(HUB / revision)
huggingface_hub.hf_hub_download = lambda *, filename, revision=None, **_: str(
    HUB / (revision or commits()[-1]) / filename)
'''
READ, STATUS, SAVE, SEND = ("Read experiment config flags", "Check relay status", "Checkpoint: Upload to HuggingFace",
                            "Retrigger relay run")
RESTORE = "Restore checkpoint (relay run)"
FIRST_RUN_ID, SOURCE_SHA = "51200000000", "c" * 40


class _Part:
    """One GitHub job of a run, as far as saving and sending go: batch-run.yml's own step scripts on a fresh machine."""

    def __init__(self, folder: Path, hub: Path, run_id: str, **inputs: str):
        self.folder, self.workspace = folder, folder / "batch-runner/workspace"
        self.workspace.mkdir(parents=True)
        for name in ("core", "experiments", "scripts"):
            (folder / "batch-runner" / name).symlink_to(BATCH_RUNNER / name)
        tools = folder / "tools"
        tools.mkdir()
        (tools / "sitecustomize.py").write_text(HUB, encoding="utf-8")
        for name, line in (("python3", f'exec "{sys.executable}" "$@"'), ("gh", f'echo "$@" >> "{folder}/sent"')):
            (tools / name).write_text(f"#!/bin/sh\n{line}\n", encoding="utf-8")
            (tools / name).chmod(0o755)
        workflow = _yaml(WORKFLOW)
        self.job = workflow["jobs"]["batch-run"]
        self.steps = {step["name"]: step for step in self.job["steps"]}
        # Every input at its default, as GitHub writes it, then what the dispatch gives.
        self.known = {f"inputs.{name}": str(setting["default"]).lower() if "default" in setting else ""
                      for name, setting in workflow[True]["workflow_dispatch"]["inputs"].items()}
        self.known |= {f"inputs.{name}": value for name, value in inputs.items()}
        self.known |= {"secrets.HF_TOKEN": "x", "secrets.GITHUB_TOKEN": "x", "steps.sandbox_pull.outputs.digest": "",
                       "runner.temp": str(folder / "temp"), "github.repository": "someone/something"}
        self.environment = {
            "PATH": f"{tools}:/usr/bin:/bin", "PYTHONPATH": str(tools), "PYTHONDONTWRITEBYTECODE": "1",
            "HOME": str(folder), "HUB": str(hub), "HF_HUB_OFFLINE": "1", "GITHUB_OUTPUT": str(folder / "output"),
            "GITHUB_RUN_ID": run_id, "GITHUB_RUN_ATTEMPT": "1", "GITHUB_SHA": SOURCE_SHA,
            "EXPERIMENT_ID": inputs["experiment_yaml"], "experiment_name": "the run's name"}

    def _filled(self, text: str) -> str:
        """Every ${{ }} in ``text`` by its value; one this test does not know stops it."""
        return re.sub(r"\$\{\{ (.+?) \}\}", lambda found: self.known[found.group(1)], str(text))

    def step(self, name: str) -> subprocess.CompletedProcess:
        """The step's script as GitHub runs it. What it writes to GITHUB_OUTPUT is known to the steps after it."""
        (self.folder / "output").write_text("", encoding="utf-8")
        step = self.steps[name]
        given = {key: self._filled(value) for key, value in {**self.job["env"], **step.get("env", {})}.items()}
        result = subprocess.run(["bash", "-e", "-c", self._filled(step["run"])], cwd=self.folder,
                                env={**self.environment, **given}, capture_output=True, text=True)
        for line in (self.folder / "output").read_text(encoding="utf-8").splitlines():
            key, value = line.split("=", 1)
            self.known[f"steps.{step['id']}.outputs.{key}"] = value
        return result

    def solve(self, monkeypatch, tasks: list[str], done: int) -> int:
        """What step 2 leaves in the workspace after ``done`` tasks; returns its exit code."""
        for name, value in (("GITHUB_RUN_ID", self.environment["GITHUB_RUN_ID"]), ("GITHUB_RUN_ATTEMPT", "1"),
                            ("GDPVAL_RELAY_LINEAGE_ID", self.known["inputs.relay_lineage_id"])):
            monkeypatch.setenv(name, value)
        files = {task: f"deliverable_files/{task}/answer.txt" for task in tasks[:done]}
        for task, name in files.items():
            (self.workspace / "upload" / name).parent.mkdir(parents=True, exist_ok=True)
            (self.workspace / "upload" / name).write_text(f"the answer to {task}", encoding="utf-8")
        self.progress.write_text(json.dumps({
            "schema_version": "step2-progress-v2", "total_tasks": len(tasks), "ordered_task_ids": tasks,
            "run_id": step2._resolve_run_identity(self.known["inputs.experiment_yaml"]),
            "results": [_checkpoint_result(task, "success", [files[task]]) if task in files
                        else _checkpoint_result(task, "pending") for task in tasks]}), encoding="utf-8")
        code = 0 if done == len(tasks) else step2.EXIT_CHECKPOINT
        self.known["steps.step2a.outputs.exit_code"] = str(code)
        return code

    @property
    def progress(self) -> Path:
        return self.workspace / "step2_inference_progress.json"

    def sent(self) -> list[str]:
        """What this part asked gh to do."""
        path = self.folder / "sent"
        return path.read_text(encoding="utf-8").splitlines() if path.exists() else []


#: How the first part of a run is dispatched.
FIRST = {"wall_timeout": "0", "codex_foundry_confirmed": "true"}


def _next_part() -> dict[str, str]:
    """The inputs of the command in the run file's head, with the first part's run id and commit filled in."""
    command = _head()
    command = command[command.index("gh workflow run"):command.index("relay_run is 2 for the part after that")]
    command = command.replace("<GitHub run id of the first part>", FIRST_RUN_ID)
    command = command.replace("<the commit the first part ran on>", SOURCE_SHA)
    assert command.startswith("gh workflow run batch-run.yml --ref main ") and "<" not in command
    return dict(re.findall(r"-f (\w+)=(\S+)", command))


def test_each_part_saves_its_work_and_stops_and_the_command_in_the_run_file_picks_it_up(tmp_path, monkeypatch):
    hub, tasks = tmp_path / "hub", _task_ids(RUN)
    hub.mkdir()
    first = _Part(tmp_path / "first", hub, FIRST_RUN_ID, experiment_yaml=RUN, **FIRST)
    assert first.step(READ).returncode == 0
    settings = {key: first.known[f"steps.read_config.outputs.{key}"]
                for key in ("relay_max_runs", "wall_timeout", "source_repo", "uses_codex_foundry")}
    assert settings == {"relay_max_runs": "0", "wall_timeout": "170", "source_repo": f"HyeonSang/{RUN}",
                        "uses_codex_foundry": "true"}

    # The watchdog ends the part after 16 tasks, as exp048's and exp050's first parts.
    assert first.solve(monkeypatch, tasks, done=16) == 42
    assert first.step(STATUS).returncode == 0
    assert first.known["steps.check_relay.outputs.needs_relay"] == "true"
    # The work is saved first. Then the part refuses to send the next one, and the job is red.
    order = list(first.steps)
    assert order.index(STATUS) < order.index(SAVE) < order.index(SEND)
    needed = "steps.check_relay.outputs.needs_relay == 'true'"
    assert first.steps[SAVE]["if"] == first.steps[SEND]["if"] == needed
    saved = first.step(SAVE)
    assert saved.returncode == 0, saved.stderr
    assert f"uploaded to HyeonSang/{RUN}" in saved.stdout
    stopped = first.step(SEND)
    assert (stopped.returncode, stopped.stdout.strip(), first.sent()) == (
        1, "Max relay runs reached (0). Manual intervention needed.", [])
    assert "continue-on-error" not in first.steps[SEND]
    # The part's own record is still kept: that step runs after a failure too.
    kept = first.steps["Upload artifacts"]
    assert order.index("Upload artifacts") > order.index(SEND) and kept["if"].startswith("always()")
    assert "batch-runner/workspace/" in kept["with"]["path"]

    # A person sends the next part with the command in the run file's head. The workflow takes its inputs, and another
    # machine picks up all the work the first part saved.
    inputs = _next_part()
    assert "The first part is the same command without relay_run, relay_lineage_id and source_sha." in _head()
    assert inputs == {**FIRST, "experiment_yaml": RUN, "relay_run": "1", "relay_lineage_id": f"{RUN}:{FIRST_RUN_ID}:1",
                      "source_sha": SOURCE_SHA}
    second = _Part(tmp_path / "second", hub, "51200000001", **inputs)
    contract = _contract(tmp_path, **{name.upper(): second.known[f"inputs.{name}"] for name in (
        "wall_timeout", "relay_run", "relay_lineage_id", "source_sha", "sandbox_image_digest", "placement_attempt")})
    assert contract.returncode == 0, contract.stderr
    assert second.step(READ).returncode == 0
    restored = second.step(RESTORE)
    assert restored.returncode == 0, restored.stderr
    assert second.progress.read_bytes() == first.progress.read_bytes()
    answers = [{path.relative_to(part.workspace): path.read_text(encoding="utf-8")
                for path in (part.workspace / "upload").rglob("*.txt")} for part in (first, second)]
    assert answers[0] == answers[1] and len(answers[0]) == 16
    # Nothing refuses a second copy of that part, or the part after it sent too early: both pick up the same work.
    for number, relay_run in enumerate(("1", "2")):
        copy = _Part(tmp_path / f"copy{number}", hub, f"5120000001{number}", **{**inputs, "relay_run": relay_run})
        assert [copy.step(name).returncode for name in (READ, RESTORE)] == [0, 0]
        assert copy.progress.read_bytes() == first.progress.read_bytes()
    assert "Nothing stops a second copy" in _head() and "Nothing in our code stops a second copy" in _doc()

    # It stops the same way. A part that finishes the last task has nothing to save or send, and goes on to publish.
    assert second.solve(monkeypatch, tasks, done=32) == 42
    assert [second.step(name).returncode for name in (STATUS, SAVE, SEND)] == [0, 0, 1] and second.sent() == []
    third = _Part(tmp_path / "third", hub, "51200000002", **{**inputs, "relay_run": "2"})
    assert [third.step(name).returncode for name in (READ, RESTORE)] == [0, 0]
    assert third.solve(monkeypatch, tasks, done=45) == 0 and third.step(STATUS).returncode == 0
    assert third.known["steps.check_relay.outputs.needs_relay"] == "false"


def test_with_exp050s_setting_the_same_script_sends_the_next_part(tmp_path):
    part = _Part(tmp_path / "part", tmp_path / "hub", FIRST_RUN_ID, experiment_yaml=EXP050, **FIRST)
    assert part.step(READ).returncode == 0 and part.known["steps.read_config.outputs.relay_max_runs"] == "10"
    assert part.step(SEND).returncode == 0
    (sent,) = part.sent()
    assert sent.startswith(f"workflow run batch-run.yml --ref main -f experiment_yaml={EXP050} ")
    assert f"-f relay_run=1 -f relay_lineage_id={EXP050}:{FIRST_RUN_ID}:1 -f source_sha={SOURCE_SHA} " in sent


def test_the_workflow_sets_no_limit_on_solves_at_the_same_time():
    workflow, doc = _yaml(WORKFLOW), _doc()
    assert "concurrency" not in workflow and all("concurrency" not in job for job in workflow["jobs"].values())
    assert "`batch-run.yml` sets no limit on runs at the same time" in doc
    # The sentence that exp060 departs from, where the document says it stands.
    for number, section in ((10, 5), (12, 6)):
        text = (REPO_ROOT / f"docs/astra-preregistration-amendment-{number}.md").read_text(encoding="utf-8")
        assert "No two solves run at once" in " ".join(text.split(f"\n## {section}. ")[1].split("\n## ")[0].split())
    assert '"No two solves run at once" in amendment 10 (section 5) and amendment 12 (section 6)' in doc


def test_the_three_kinds_of_red_are_the_workflows_own_steps():
    # In this order: outside Azure, before any solving, and the wait.
    steps = [step["name"] for step in _yaml(WORKFLOW)["jobs"]["batch-run"]["steps"]]
    named = ("Refuse a runner outside Azure", "Step 2a: Run inference (condition_a)", SEND)
    assert sorted(map(steps.index, named)) == [steps.index(name) for name in named] and steps.index(named[0]) == 0
    assert all(f'"{name}"' in _head() for name in named)
    assert f'only if the step "{SEND}" says "Max relay runs reached (0)"' in _doc()


# -- the figures of the pre-registration ------------------------------------------------------


def test_the_stop_lines_are_gpt_6_astras_own_averages_on_the_45_tasks():
    attempts, doc = _december(), _doc()
    means = [sum(row[key] for row in attempts) / 45
             for key in ("input_tokens", "cached_input_tokens", "output_tokens")]
    means[0] -= means[1]
    assert "gpt-6-astra used {:,.0f} new input, {:,.0f} cached input and {:,.0f} output tokens per task".format(
        *means) in doc
    bands = [f"{mean / 1.5:,.0f} to {mean * 1.5:,.0f}" for mean in means]
    assert "New input outside {}, cached input outside {}, or output outside {} |".format(*bands) in doc
    assert (f"More than {257 / 45:.2f} booked dollars per task started | At that pace the 45 tasks book {CAPS[4]}, and "
            f"above {CAPS[4]} no attempt starts") in doc
    stages = [json.loads((RECORDS / folder / f"stage_readouts/{name}.readout.json").read_text(encoding="utf-8"))
              for folder, name in (("astra_p2_readout_20261219", EXP048), ("astra_p2b_readout_20261220", EXP050))]
    rows = [row for stage in stages for row in stage["tasks"]]
    minutes = sum(row["solve_seconds"] for row in rows) / 60 / 45
    assert (f"More than {1.5 * minutes:.0f} minutes per attempt on average | 1.5 times gpt-6-astra's {minutes:.1f} |"
            in doc)
    # Two of its tasks were lost, both to Azure; it started no sub-agent and reported the tokens of every attempt.
    assert [row["task_id"][:8] for row in rows if row["cause"] != "judged"] == ["be830ca0", "61f546a8"]
    assert {row["basis"] for row in attempts} == {"settled", "settled_partial"}
    assert {row["request_sizes"]["sub_agent_threads"] for row in attempts} == {0}
    # None of December's losses on these tasks ended on a time-out or on a refusal of our settings.
    ends = {row["task_id"][:8]: row["error_category"]
            for folder, name in (("astra_p2_readout_20261219", EXP048), ("astra_p2_readout_20261219", EXP049),
                                 ("astra_p2b_readout_20261220", EXP050), ("astra_p2b_readout_20261220", EXP051))
            for row in json.loads((RECORDS / folder / f"stage_readouts/{name}.readout.json").read_text(
                encoding="utf-8"))["tasks"] if row["cause"] != "judged"}
    assert ends == {"be830ca0": "transport_error", "61f546a8": "transport_error", "4c18ebae": "content_filtered"}
    assert "None of those losses ended that way" in doc
    # Judging: seconds per rubric item of exp048's and exp050's grades, and the hours for the 2,167.
    judged = [row for row in rows if row["cause"] == "judged"]
    per_item = sum(row["grading_seconds"] for row in judged) / sum(row["items"] for row in judged)
    assert f"{per_item:.1f} s per item" in _head() and f"about {2167 * per_item / 3600:.1f} hours" in _head()
    assert f"about {2167 * per_item / 3600:.1f} hours" in doc


def _rows(*names: str) -> dict[str, dict]:
    """The grade rows of these runs by task."""
    rows = {}
    for name in names:
        (path,) = GRADES.glob(f"{name}__judge_gpt-5_6-sol__*__src_{GRADE_SOURCES[name]}__v2.2.json")
        rows |= {row["task_id"]: row for row in json.loads(path.read_text(encoding="utf-8"))["tasks"]}
    return rows


def _interval(differences: list[int]) -> tuple[float, float]:
    """Section 6's interval, in points; ``differences`` are hundredths, so every sum is exact."""
    draw, count = random.Random(20261217).randrange, len(differences)
    sums = sorted(sum(differences[draw(count)] for _ in range(count)) for _ in range(100_000))
    return sums[2_499] / count / 100, sums[-2_500] / count / 100


def test_decembers_scores_gaps_and_intervals_are_the_ones_the_document_gives():
    tasks, doc = _task_ids(RUN), _doc()
    astra, sol = _rows(EXP048, EXP050), _rows(EXP049, EXP051)

    def points(rows: dict[str, dict], task: str, key: str) -> int | None:
        return None if rows[task]["error"] else round(rows[task][key] * 100)

    for model, rows in (("gpt-6-astra", astra), ("gpt-5.6-sol", sol)):
        scores = [score for task in tasks if (score := points(rows, task, "pct")) is not None]
        assert re.search(rf"\| {model} \| exp\d+, exp\d+ \| {len(scores)} \| {sum(scores) / len(scores) / 100:.2f} \| "
                         rf"{sum(scores) / 45 / 100:.2f} \|", doc), model
    for key, words in (("pct", ""), ("pct_full_denominator", ", items without a mark as 0")):
        pairs = [(points(astra, task, key), points(sol, task, key)) for task in tasks]
        both = [new - old for new, old in pairs if new is not None and old is not None]
        every = [(new or 0) - (old or 0) for new, old in pairs]
        for differences, over in ((both, f"the {len(both)} tasks" + ("" if words else " with a score for both")),
                                  (every, "all 45 tasks")):
            low, high = _interval(differences)
            assert (f"| {over}{words} | {sum(differences) / len(differences) / 100:+.2f} | {low:+.2f} to {high:+.2f} |"
                    in doc), (key, over)
    unmarked = next(row for task, row in sol.items() if task.startswith("a73fbc98"))
    assert (f"one task, a73fbc98. There {unmarked['score_excluded_items']} of the {len(unmarked['items'])} items of "
            "gpt-5.6-sol's answer got no mark") in doc


def test_novembers_scores_say_how_hard_the_45_are_and_how_much_one_model_moves():
    november, tasks, doc = _composite()[0], _task_ids(RUN), _doc()
    scores = {task: row["pct"] for task, row in november.items() if not row["error"]}
    others = [score for task, score in scores.items() if task not in tasks]
    assert (f"averaged {statistics.mean(scores[task] for task in tasks):.1f} on them, and "
            f"{statistics.mean(others):.1f} on the {len(others)} other tasks") in doc
    december = {task: row["pct"] for task, row in _rows(EXP049, EXP051).items() if not row["error"]}
    moved = [december[task] - scores[task] for task in tasks if task in december]
    sizes = sorted(map(abs, moved))
    assert f"On the {len(moved)} with both scores, the average moved by {statistics.mean(moved):.2f} points" in doc
    assert f"by {statistics.median(sizes):.1f} points or less, and one by {sizes[-1]:.0f}" in doc
    # How wide a gap on 45 tasks is, and how large it has to be to be seen four times out of five: from gpt-5.6-sol
    # against itself, and from gpt-6-astra against gpt-5.6-sol in December.
    astra = {task: row["pct"] for task, row in _rows(EXP048, EXP050).items() if not row["error"]}
    against = [astra[task] - december[task] for task in tasks if task in astra and task in december]
    errors = [statistics.stdev(values) / len(values) ** 0.5 for values in (moved, against)]
    assert [round(1.96 * error) for error in errors] == [2, 3] and "about 2 to 3 points either way" in doc
    assert [round(2.80 * error) for error in errors] == [3, 4] and "about 3 to 4 points before we would see it" in doc
    # The same over all 45 with lost tasks as 0, first as scored and then with every item without a mark as 0.
    rows = _rows(EXP048, EXP050), _rows(EXP049, EXP051)
    errors = []
    for key in ("pct", "pct_full_denominator"):
        new, old = ([0 if row[task]["error"] else row[task][key] for task in tasks] for row in rows)
        errors.append(statistics.stdev(a - b for a, b in zip(new, old)) / 45 ** 0.5)
    assert ([round(1.96 * error) for error in errors], [round(2.80 * error) for error in errors]) == ([6, 7], [9, 10])
    assert "Over all 45 tasks these figures are about 6 to 7 and 9 to 10" in doc
    assert 1.7 < statistics.mean(december.values()) / 45 < 2 and "one lost task moves that average by almost 2" in doc


def test_what_the_document_says_of_the_two_models_is_in_the_held_files():
    doc = _doc()
    asks = [json.loads(path.read_text(encoding="utf-8"))["models"][0]["minimal_client_version"]
            for path in (controls.ASTRA62_CATALOG_PATH, controls.ASTRA_CATALOG_PATH)]
    assert "gpt-6.2-astra's entry asks for {} or later, gpt-6-astra's for {} |".format(*asks) in doc
    new, old = (controls.load_booking_rates(basis).observed for basis in (BASIS, "astra_list_20261216"))
    assert {kind: 100 - 100 * getattr(new, kind) / getattr(old, kind) for kind in (
        "input", "cached_input", "cache_write", "output")} == {
        "input": 20, "cached_input": 60, "cache_write": 20, "output": 20}
    assert "costs 20% less for new input and output and 60% less for cached input" in doc
    booked = controls.load_booking_rates(BASIS).booked
    assert (max(booked.input, booked.cache_write), booked.cached_input, booked.output) == (D("10.5"), D("0.42"), D(42))
    assert "booked prices per million are 10.50, 0.42 and 42.00" in doc
    # The judge's own figures, from the amendments that measured them.
    amendments = {number: (REPO_ROOT / f"docs/astra-preregistration-amendment-{number}.md").read_text(encoding="utf-8")
                  for number in (6, 7)}
    assert "n 20, mean +0.62" in amendments[6] and "0.62 points more on average" in doc
    # The second judge minus gpt-5.6-sol, on gpt-6-astra's and on gpt-5.6-sol's answers to the tasks both marked.
    gaps = re.findall(r"^\| \d+ \| \w{8} \|.* \| (-?[\d.]+) \| (-?[\d.]+) \|$", amendments[7], flags=re.MULTILINE)
    astra, sol = (statistics.mean(float(row[which]) for row in gaps) for which in (0, 1))
    assert f"marked both models' answers to {len(gaps)} of these tasks as well" in doc
    assert f"It gave gpt-6-astra's answers {-astra:.2f} points less" in doc
    assert f"gpt-5.6-sol's own answers {-sol:.2f} less (amendment 7)" in doc
    assert round(astra - sol, 1) == 0.5 and "gpt-5.6-sol was half a point kinder to its own answers" in doc


def test_the_settings_the_document_names_are_the_runs_own():
    profile, execution = controls.PROFILES[MODEL], _yaml(EXPERIMENTS / f"{RUN}.yaml")["execution"]
    assert (controls.load_booking_rates(BASIS).margin, execution["max_retries"] + 1) == (D("1.05"), 4)
    # A cut-off request, a part of 16 tasks as in exp048 and exp050, and the parts the 45 take.
    _tokens, each, solve = _expected_solve()
    assert (round(each), round(solve / 45 * 16), math.ceil(45 / 16)) == (7, 60, 3)
    for phrase in (f"Codex {PINNED_CODEX_CLI_VERSION} through Azure AI Foundry",
                   f"{profile.requested_window:,} tokens asked for, {profile.catalog_max_window:,} in the model's",
                   f"{execution['timeout'] // 60} minutes ({execution['timeout']:,} seconds) per attempt",
                   f"before {execution['timeout']:,} seconds, it is Azure's loss",
                   f"It solves for {execution['wall_timeout']} minutes, finishes the task it is on and saves its work",
                   f"sets `relay_max_runs: {execution['relay_max_runs']}`", "List price plus 5%",
                   f'The log says "the Codex turn exceeded {execution["timeout"]} seconds and was interrupted"',
                   "at most four attempts", "cut off, by Azure or by our own limit, books about 7",
                   "One that reports no tokens books 48, and each sub-agent books 48",
                   "A part should book about 60 dollars", "At gpt-6-astra's pace there are three parts",
                   "We do this 100,000 times", "from the 2,500th smallest to the 2,500th largest",
                   "a fresh `random.Random(20261217)` of Python and one `randrange(n)` per draw"):
        assert phrase in _doc(), phrase
    # The words of our own limit are the runner's.
    assert "the Codex turn exceeded {self.timeout} seconds and" in (BATCH_RUNNER / "core/codex_runner.py").read_text(
        encoding="utf-8")
