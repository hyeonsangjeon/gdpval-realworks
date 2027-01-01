"""scripts/astra_p2b_readout.py: P2b's readout, as docs/astra-preregistration.md and amendments 1-6 fix it.

* The frozen 45 (the panel, then the extension) and both of section 4's
  digests; the registry entries amendment 6 section 5 approved.
* P2's integrity check: P2's pairs recomputed from the committed exp048 and
  exp049 grades, stage readouts and controls records match amendment 6 and
  the committed p2_readout.json, and a perturbed record or input refuses.
* Section 7's statistic through the P2 readout's bootstrap; section 8's P2b
  rule on each boundary (mean exactly +3 with LB > 0, LB exactly 0, mean
  2.99); amendment 6 section 3's conditional figure.
* Every refusal: judge, effort, config, experiment, run ordinal, revision,
  task set, order, duplicates, the second judge as primary, and a stage
  readout that disagrees with its grade.
* Section 6 and 11 for P2b: Azure-side and reroute exclusion, a resolved
  unclassified row, the content filter's 25-task windows, each rule's scope
  as the P2 readout gives it (only readout-scoped rules hold; next-stage and
  H2 rules are reported), money against each run's cap (solve spend against
  the solve budget is information), and check mode, which prints no verdict
  and no score and evaluates no controls-record rule without the records.
* Section 13: every relay leg from the first, in order; an attempted task
  with no controls row, a missing first, middle or last leg, legs out of
  order and a stage readout whose measures read other records all refuse.
* Determinism: two runs give byte-identical JSON.

Model-free and offline. P2's inputs are the committed files the P2 record
read (no November data). Every exp050, exp051 and November input is
synthetic: no November score of an extension task is opened here.
"""
from __future__ import annotations

import contextlib
import functools
import hashlib
import importlib.util
import io
import json
import random
import re
import socket
import sys
from decimal import Decimal
from fractions import Fraction
from pathlib import Path

import pytest
import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT = REPO_ROOT / "scripts" / "astra_p2b_readout.py"
DOC = REPO_ROOT / "docs/astra-preregistration.md"
AMENDMENT_6 = REPO_ROOT / "docs/astra-preregistration-amendment-6.md"
RECORD = REPO_ROOT / "batch-runner/docs/run_records/astra_p2_readout_20261219"
P2_RECORD = RECORD / "p2_readout.json"
GRADE048 = REPO_ROOT / (
    "data/grades/exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__cfg_fe5bab30c916773d__rubric_"
    "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_"
    "bbfc8a0b15eba1c4__v2.2.json")
GRADE049 = REPO_ROOT / (
    "data/grades/exp049_sol_ctl20__judge_gpt-5_6-sol__exp049_v2_sol_max__cfg_991c66cd36b556e0__rubric_"
    "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_be5134e92223595e8e4c57b573b8be62364c2052__src_"
    "4ffa218163766c55__v2.2.json")
STAGE048 = RECORD / "stage_readouts/exp048_astra_head20.readout.json"
STAGE049 = RECORD / "stage_readouts/exp049_sol_ctl20.readout.json"
CONTROLS048 = [RECORD / "controls_records/exp048_astra_head20.run-50391863819-1.sol_batch_controls_condition_a.json",
               RECORD / "controls_records/exp048_astra_head20.run-50418127214-1.sol_batch_controls_condition_a.json"]
CONTROLS049 = [RECORD / "controls_records/exp049_sol_ctl20.run-50462984638-1.sol_batch_controls_condition_a.json"]
EXP048, EXP049, EXP050, EXP051 = "exp048_astra_head20", "exp049_sol_ctl20", "exp050_astra_ext25", "exp051_sol_ctl25"
CONFIG = {EXP050: "exp050_v2_sol_max", EXP051: "exp051_v2_sol_max"}
REVISION = {EXP050: "50" * 20, EXP051: "51" * 20}
MODEL = {EXP050: "gpt-6-astra", EXP051: "gpt-5.6-sol"}
TENANT = "tenant_observed_20261126"
#: P2's 19 deltas sum to 34.52 pp (amendment 6 section 2: mean 863/475 = 1.8168...).
P2_SUM_H = 3452


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    # Its dataclasses resolve their (postponed) annotations through sys.modules.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


P2B = _load("astra_p2b_readout", SCRIPT)
#: The P2 tool, loaded on its own: the reference the P2b readout must agree with.
P2_REFERENCE = _load("_test_p2b_reference_astra_p2_readout", REPO_ROOT / "scripts" / "astra_p2_readout.py")
PANEL, EXTENSION = P2B.frozen_order(DOC.read_text(encoding="utf-8"))
REAL048 = json.loads(GRADE048.read_text(encoding="utf-8"))
P2_ARGS = ["--p2-astra-grade", str(GRADE048), "--p2-astra-stage-readout", str(STAGE048),
           "--p2-astra-controls", str(CONTROLS048[0]), "--p2-astra-controls", str(CONTROLS048[1]),
           "--p2-sol-grade", str(GRADE049), "--p2-sol-stage-readout", str(STAGE049),
           "--p2-sol-controls", str(CONTROLS049[0])]


def _refuse_network(monkeypatch) -> None:
    def refused(*args, **kwargs):
        raise AssertionError("network forbidden in readout tests")
    monkeypatch.setattr(socket.socket, "connect", refused)
    monkeypatch.setattr(socket, "create_connection", refused)
    monkeypatch.setattr(socket, "getaddrinfo", refused)


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    _refuse_network(monkeypatch)


@pytest.fixture(scope="module", autouse=True)
def the_grading_program_of_december():
    """The readout asks whether this tree's grading program marked the grades it reads.

    exp048 and exp049 were marked before docs/grader-repair-20270102.md, so for
    their two configs the tree answers with the program that marked them.
    """
    step8 = P2B.SSR._batch_runner_module("step8_grade")
    of_this_tree = step8.compute_grader_source_hash
    grades = [json.loads(path.read_text(encoding="utf-8")) for path in (GRADE048, GRADE049)]
    marked_by = {f"grading_configs/{experiment.split('_')[0]}_v2_sol_max.yaml": grade["grader_source_hash"]
                 for experiment, grade in zip((EXP048, EXP049), grades)}

    def source_hash(config_path, config, **where):
        return marked_by.get(str(config_path)) or of_this_tree(config_path, config, **where)

    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(step8, "compute_grader_source_hash", source_hash)
        yield


def _section(text: str, heading: str) -> str:
    return text.split(heading, 1)[1].split("\n## ", 1)[0]


# -- synthetic exp050 / exp051 inputs ---------------------------------------------------------------


@functools.lru_cache(maxsize=None)
def _tree_hash(config_name: str) -> str:
    step8 = P2B.SSR._batch_runner_module("step8_grade")
    relative = f"grading_configs/{config_name}.yaml"
    config = yaml.safe_load((P2B.SSR.BATCH_RUNNER / relative).read_text(encoding="utf-8"))
    return step8.compute_grader_source_hash(relative, config, batch_root=P2B.SSR.BATCH_RUNNER)


def _name(experiment_id: str, config: str, revision: str) -> str:
    return (f"{experiment_id}__judge_gpt-5_6-sol__{config}__cfg_0000000000000000__inference_{revision}"
            "__src_0000000000000000__v2.2")


def _grade(experiment_id: str, values: dict[str, float | None], *, tasks: list[str] | None = None,
           config: str | None = None, judge: str = "gpt-5.6-sol", effort: str = "max", status: str = "final",
           model: str | None = None) -> dict:
    """A gpt-5.6-sol grade of the extension: a value is a judged row, None a row with no deliverables."""
    config = config or CONFIG[experiment_id]
    revision = REVISION[experiment_id]
    rows = []
    for task in EXTENSION if tasks is None else tasks:
        value = values.get(task)
        if value is None:
            rows.append({"task_id": task, "error": "no_deliverables", "pct": 0.0, "total_max": 50,
                         "score_excluded_max": 0})
        else:
            rows.append({"task_id": task, "error": None, "pct": value, "pct_full_denominator": value,
                         "total_max": 50, "score_excluded_max": 0})
    return {"experiment_id": experiment_id, "run_status": status, "source_inference_revision": revision,
            "source_inference_experiment_id": experiment_id, "inference_model": model or MODEL[experiment_id],
            "expected_ordered_task_ids_sha256": P2B.EXTENSION_SHA256,
            "judge": {"model": judge, "reasoning_effort": effort, "config_name": config},
            "prompt": REAL048["prompt"], "rubric": REAL048["rubric"],
            "renderer_fingerprint": REAL048["renderer_fingerprint"], "grader_source_hash": _tree_hash(config),
            "graded_at": "2026-12-21T12:00:00Z",
            "cost_ledger": {"path": f"data/grades/{_name(experiment_id, config, revision)}.cost_ledger.jsonl"},
            "runner_evidence": {"observation": {"run_id": "60000000001", "run_attempt": "1"}},
            "tasks": rows}


def _stage(experiment_id: str, grade: dict, causes: dict[str, tuple[str, str]] | None = None,
           solve_usd: float | dict[str, float] = 4.0, measures: dict | None = None) -> dict:
    """sol_stage_readout --json of ``grade``: a row with no score takes its (cause, category).

    ``solve_usd`` is one figure for every task or one per task (the self-report the controls rows booked).
    """
    causes = causes or {}
    tasks = []
    for row in grade["tasks"]:
        cause, category = ("judged", None) if not row["error"] else causes.get(row["task_id"], ("model_zero", None))
        solve = solve_usd.get(row["task_id"], 0.0) if isinstance(solve_usd, dict) else solve_usd
        tasks.append({"stage": experiment_id, "task_id": row["task_id"], "cause": cause, "error_category": category,
                      "grade_error": row["error"], "pct": row["pct"], "solve_usd": solve, "solve_seconds": 480.0})
    summary = {"graders": [{"stage": experiment_id, "config_name": grade["judge"]["config_name"],
                            "grader_source_hash": grade["grader_source_hash"]}],
               "stages": [{"stage": experiment_id, "solve_usd": round(sum(task["solve_usd"] for task in tasks), 2)}]}
    if measures is not None:
        summary["measures"] = measures
    return {"summary": summary, "tasks": tasks}


def _booked_by_task(attempts: list[dict]) -> dict[str, float]:
    """What the admitted rows booked per task: the stage readout's self-reported solve_usd for each."""
    booked: dict[str, Decimal] = {}
    for row in attempts:
        if row["admitted"]:
            booked[row["task_id"]] = booked.get(row["task_id"], Decimal(0)) + Decimal(row["booked_usd"])
    return {task: float(amount) for task, amount in booked.items()}


def _at(minutes: float) -> str:
    return f"2026-12-20T{10 + int(minutes) // 60:02d}:{int(minutes) % 60:02d}:00+00:00"


def _attempt(task: str, minutes: float, *, category: str | None = None, booked: str = "4.00000000",
             reroutes: dict | None = None, threads: int = 0, tokens=(100_000, 1_800_000, 40_000),
             admitted: bool = True) -> dict:
    uncached, cached, output = tokens
    row = {"task_id": task, "admitted": admitted, "at_utc": _at(minutes), "error_category": category,
           "booked_usd": booked, "input_tokens": uncached + cached, "cached_input_tokens": cached,
           "output_tokens": output, "reasoning_tokens": 10_000, "reported_cache_write_tokens": 0,
           "request_sizes": {"peak": 200_000, "unobserved_input_tokens": 0, "sub_agent_threads": threads}}
    if reroutes is not None:
        row["model_reroutes"] = reroutes
    return row


def _record(experiment_id: str, attempts: list[dict], run_id: str = "60000000001") -> dict:
    controls = P2B.P2._controls()
    run = controls.registered_run(experiment_id)
    booked = sum((Decimal(row["booked_usd"]) for row in attempts if row["admitted"]), Decimal(0))
    astra = experiment_id == EXP050
    return {"schema": "sol-batch-controls-v1",
            "header": {"experiment_id": experiment_id, "run_id": f"{experiment_id}:{run_id}:1",
                       "github": {"run_id": run_id, "run_attempt": "1"},
                       "codex": {"cli_installed": "0.147.0", "sdk_installed": "0.147.0"},
                       "requested": {"model": MODEL[experiment_id], "reasoning_effort": "max",
                                     "model_context_window": 1_000_000},
                       "catalog": {"sha256": controls.ASTRA_CATALOG_SHA256 if astra
                                   else controls.SOL_SINGLE_SLUG_CATALOG_SHA256},
                       "registered_run": {"ordered_task_ids_sha256": run.ordered_task_ids_sha256},
                       "usd": {"ceiling": f"{run.ceiling_usd:.8f}", "booking_basis": run.booking_basis,
                               "prior_lineage_spend_usd": "0.00000000", "prior_legs_spend_usd": "0.00000000",
                               "prior_leg_tasks": []}},
            "attempts": attempts,
            "summary": {"prior_lineage_spend_usd": "0.00000000", "prior_legs_spend_usd": "0.00000000",
                        "this_leg_spend_usd": f"{booked:.8f}", "solve_spend_usd": f"{booked:.8f}",
                        "closed_at_utc": "2026-12-20T14:00:00+00:00"}}


def _legs(experiment_id: str, splits: list[list[dict]]) -> list[dict]:
    """One record per relay leg, as sol_batch_controls writes them: each names what the legs before it booked."""
    records, prior, prior_tasks = [], Decimal(0), []
    first = 60000000001
    for k, rows in enumerate(splits):
        record = _record(experiment_id, rows, run_id=str(first + k))
        record["header"]["run_id"] = f"{experiment_id}:{first}:1"
        booked = sum((Decimal(row["booked_usd"]) for row in rows if row["admitted"]), Decimal(0))
        record["header"]["usd"].update(prior_legs_spend_usd=f"{prior:.8f}", prior_leg_tasks=list(prior_tasks))
        record["summary"].update(prior_legs_spend_usd=f"{prior:.8f}", this_leg_spend_usd=f"{booked:.8f}",
                                 solve_spend_usd=f"{prior + booked:.8f}")
        records.append(record)
        prior += booked
        prior_tasks += [row["task_id"] for row in rows if row["admitted"] and row["task_id"] not in prior_tasks]
    return records


def _journal(directory: Path, experiment_id: str, spent: str) -> Path:
    controls = P2B.P2._controls()
    directory.mkdir(parents=True, exist_ok=True)
    records = [{"event": "open", "schema": "sol-batch-grading-journal-v1", "experiment_id": experiment_id,
                "config_name": CONFIG[experiment_id], "booking_basis": TENANT,
                "booking_rates_sha256": controls.booking_source_sha256(TENANT)},
               {"event": "reserve", "ticket": "g0", "task_id": EXTENSION[0], "reserve_usd": "1.00000000"},
               {"event": "settle", "ticket": "g0", "spent_usd": spent}]
    (directory / "run-7000000001-1.combined_usd.jsonl").write_text(
        "".join(json.dumps({**record, "seq": seq}) + "\n" for seq, record in enumerate(records)), encoding="utf-8")
    return directory


def _write(path: Path, data: dict) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def _values(deltas_h: list[int]) -> tuple[dict[str, float], dict[str, float]]:
    """Astra and Sol scores for the 25 extension tasks: Sol 60.00, Astra 60.00 plus each delta."""
    sol = {task: 60.0 for task in EXTENSION}
    astra = {task: float(Decimal(6000 + delta) / 100) for task, delta in zip(EXTENSION, deltas_h)}
    return astra, sol


def _extension_args(directory: Path, astra_values: dict, sol_values: dict, *,
                    astra_causes: dict | None = None, sol_causes: dict | None = None,
                    astra_attempts: list[dict] | None = None, sol_attempts: list[dict] | None = None,
                    astra_legs: list[int] | None = None, astra_measures: dict | None = None) -> list[str]:
    """Each run's grade, stage readout and controls record(s); ``astra_legs`` splits exp050's attempts into legs."""
    args = []
    for experiment_id, values, causes, attempts, flag in (
            (EXP050, astra_values, astra_causes, astra_attempts, "astra"),
            (EXP051, sol_values, sol_causes, sol_attempts, "sol")):
        grade = _grade(experiment_id, values)
        grade_path = _write(directory / f"{_name(experiment_id, CONFIG[experiment_id], REVISION[experiment_id])}.json",
                            grade)
        rows = attempts if attempts is not None else [
            _attempt(task, 10 * k, booked="4.00000000" if flag == "astra" else "1.90000000")
            for k, task in enumerate(EXTENSION)]
        stage = _stage(experiment_id, grade, causes, solve_usd=_booked_by_task(rows),
                       measures=astra_measures if flag == "astra" else None)
        stage_path = _write(directory / f"{experiment_id}.readout.json", stage)
        args += [f"--{flag}-grade", str(grade_path), f"--{flag}-stage-readout", str(stage_path)]
        splits = [len(rows)] if flag == "sol" or astra_legs is None else astra_legs
        starts = [sum(splits[:k]) for k in range(len(splits))]
        for k, record in enumerate(_legs(experiment_id, [rows[start:start + size]
                                                         for start, size in zip(starts, splits)])):
            path = _write(directory / f"{experiment_id}.leg{k + 1}.controls.json", record)
            args += [f"--{flag}-controls", str(path)]
    return args


def _november(directory: Path) -> tuple[list[str], str]:
    """A synthetic with_retry.json and one part grade over the 45: every task at 70.00."""
    part = "exp037_sol_first25"
    revision = P2B.november_parts()[part]
    with_retry = {"tasks": [{"task_id": task, "stage": part, "cause": "judged", "pct": 70.0}
                            for task in PANEL + EXTENSION]}
    path = _write(directory / "with_retry.json", with_retry)
    grade = {"experiment_id": part, "run_status": "final", "source_inference_revision": revision,
             "judge": {"model": "gpt-5.6-sol", "reasoning_effort": "max", "config_name": "exp037_v2_sol_max"},
             "tasks": [{"task_id": task, "error": None, "pct": 70.0, "total_max": 50, "score_excluded_max": 0}
                       for task in PANEL + EXTENSION]}
    grade_path = _write(directory / "november_exp037.json", grade)
    return (["--november-with-retry", str(path), "--november-grade", str(grade_path)],
            hashlib.sha256(path.read_bytes()).hexdigest())


def _main(directory: Path, extra: list[str], out: str = "out") -> tuple[dict, bytes, str]:
    args = ["--repo-root", str(REPO_ROOT), "--out-dir", str(directory / out), "--prereg", str(DOC), *P2_ARGS, *extra]
    stdout = io.StringIO()
    with contextlib.redirect_stdout(stdout):
        assert P2B.main(args) == 0
    data = (directory / out / "p2b_readout.json").read_bytes()
    return json.loads(data), data, stdout.getvalue()


#: 24 deltas of +3.90 and one of +3.88: 9,748 hundredths, so the 44 pairs (P2's 19 and these 25) total
#: exactly 3 x 44 pp: the cumulative mean is exactly +3.00.
GO_DELTAS = [390] * 24 + [388]
#: The same with the last delta 44 hundredths lower: the cumulative mean is exactly 2.99.
MEAN_2_99_DELTAS = [390] * 24 + [344]


@pytest.fixture(scope="module")
def go_run(tmp_path_factory):
    """The full readout at the GO boundary, with synthetic November, run twice on the same arguments."""
    directory = tmp_path_factory.mktemp("go")
    astra, sol = _values(GO_DELTAS)
    with pytest.MonkeyPatch.context() as patch:
        _refuse_network(patch)
        november_args, digest = _november(directory)
        patch.setattr(P2B, "WITH_RETRY_SHA256", digest)
        extra = [*_extension_args(directory, astra, sol), *november_args, "--p2-readout", str(P2_RECORD)]
        first = _main(directory, extra)
        second = _main(directory, extra)
    return first, second


# -- the frozen order and the registry ------------------------------------------------------------------


def test_the_frozen_45_is_the_panel_then_section_4s_extension():
    assert len(PANEL) == 20 and len(EXTENSION) == 25 and not set(PANEL) & set(EXTENSION)
    assert EXTENSION[0].startswith("76418a2c") and EXTENSION[-1].startswith("ec591973")
    controls = P2B.P2._controls()
    assert controls.ordered_task_ids_sha256(EXTENSION) == P2B.EXTENSION_SHA256 == (
        "fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7")
    assert hashlib.sha256("\n".join(EXTENSION).encode("utf-8")).hexdigest() == P2B.EXTENSION_NEWLINE_SHA256 == (
        "c4e0741bb10c4c263058cf118a86b26621e3b4e8da981208da56b60c04ed658e")
    text = DOC.read_text(encoding="utf-8")
    extension = _section(text, "## 4.").split("Extension, in order", 1)[1]
    assert f"`{P2B.EXTENSION_NEWLINE_SHA256}`" in extension and f"`{P2B.EXTENSION_SHA256}`" in extension
    for run in (EXP050, EXP051):
        experiment = yaml.safe_load((REPO_ROOT / f"batch-runner/experiments/{run}.yaml").read_text(encoding="utf-8"))
        assert experiment["data"]["filter"]["task_ids"] == EXTENSION
    swapped = text.replace("`76418a2c-a3c0-4894-b89d-2493369135d9`", "`TMP`").replace(
        "`87da214f-fd92-4c58-9854-f4d0d10adce0`", "`76418a2c-a3c0-4894-b89d-2493369135d9`").replace(
        "`TMP`", "`87da214f-fd92-4c58-9854-f4d0d10adce0`")
    with pytest.raises(SystemExit, match="not the frozen extension"):
        P2B.extension_order(swapped)
    with pytest.raises(SystemExit, match="not rows 1 to 25"):
        P2B.extension_order(text.replace("| 25 | `ec591973-04d5-48c0-981c-1ab2fcec2dc1` |\n", ""))


def test_the_registry_holds_amendment_6s_runs_and_caps():
    registered = P2B.registration()
    astra, sol = registered[EXP050], registered[EXP051]
    assert (astra["ceiling_usd"], astra["grading_reserve_usd"], astra["attempt_reserve_usd"],
            astra["admit_while_at_most_usd"], astra["solve_budget_usd"]) == ("315", "105", "60", "150", "210")
    assert (sol["ceiling_usd"], sol["grading_reserve_usd"], sol["attempt_reserve_usd"],
            sol["admit_while_at_most_usd"], sol["solve_budget_usd"]) == ("180", "86", "30", "64", "94")
    assert (astra["config_name"], sol["config_name"]) == ("exp050_v2_sol_max", "exp051_v2_sol_max")
    assert (astra["solve_basis"], astra["grading_basis"]) == ("astra_list_20261216", TENANT)
    assert (sol["solve_basis"], sol["grading_basis"]) == (TENANT, TENANT)
    five = _section(AMENDMENT_6.read_text(encoding="utf-8"), "## 5.")
    assert "| P2b Astra, exp050_astra_ext25 | 315 |" in five and "| P2b Sol control, exp051_sol_ctl25 | 180 |" in five
    assert 'its content-filter rule reads "3 or more in any later 25-task window" for either model' in five


def test_every_threshold_is_the_preregistrations_text():
    text = DOC.read_text(encoding="utf-8")
    eight = _section(text, "## 8.")
    assert ("**P2b (look 2, n = 45 cumulative).** GO if the mean delta is at least +3 pp and LB > 0; otherwise "
            "NO-GO. No\nfurther extension.") in eight and P2B.GO_MEAN == 3
    seven = _section(text, "## 7. Statistic")
    assert "(P2b:\n   the panel, then the extension, 45 tasks)" in seven and P2B.CUMULATIVE_SIZE == 45
    assert (P2B.SEED, P2B.RESAMPLES, P2B.LB_INDEX) == (20261217, 100_000, 4999)
    eleven = _section(text, "## 11.")
    assert "3 or more in any later 25-task\n  window: pause and ask." in eleven
    assert P2B.CONTENT_FILTER_WINDOW == 25 and P2B.CONTENT_FILTER_STOP_AT == 3
    two = _section(AMENDMENT_6.read_text(encoding="utf-8"), "## 2.")
    assert "exactly 863/475" in two and "(283/1900)" in two
    assert P2B.P2_STATISTIC == {"n": 19, "mean_exact": "863/475", "lb_exact": "283/1900"}


# -- the statistic and the decision ---------------------------------------------------------------------


def test_the_bootstrap_is_the_p2_readouts_on_the_same_deltas():
    rng = random.Random(7)
    deltas = [(f"t{index}", rng.randrange(-1500, 2500)) for index in range(45)]
    assert P2B.P2.statistic(deltas) == P2_REFERENCE.statistic(deltas)
    mean, lb = P2_REFERENCE.bootstrap_lb([delta for _task, delta in deltas], 20261217, 100_000)
    assert P2B.P2.statistic(deltas)["_mean"] == mean and P2B.P2.statistic(deltas)["_lb"] == lb


@pytest.mark.parametrize("mean, lb, verdict, failed", [
    (Fraction(3), Fraction(1, 100), "GO", []),
    (Fraction(3), Fraction(0), "NO-GO", ["lb_above_0"]),
    (Fraction(299, 100), Fraction(1), "NO-GO", ["mean_at_least_3"]),
    (Fraction(29999, 10000), Fraction(1), "NO-GO", ["mean_at_least_3"]),
    (Fraction(8), Fraction(-1, 100), "NO-GO", ["lb_above_0"]),
    (Fraction(2), Fraction(-1), "NO-GO", ["mean_at_least_3", "lb_above_0"]),
])
def test_p2b_is_go_iff_the_mean_is_at_least_3_and_lb_is_above_0(mean, lb, verdict, failed):
    decided = P2B.p2b_decision(mean, lb, [])
    assert decided["verdict"] == decided["outcome"] == verdict and decided["conditions_failed"] == failed
    held = P2B.p2b_decision(mean, lb, ["exp050_astra_ext25: a rule"])
    assert held["outcome"] == "HOLD" and held["verdict"] == verdict


def test_a_bootstrap_lb_of_exactly_0_is_no_go_at_a_mean_of_exactly_3():
    # 43 zero deltas and one of 132 pp: the mean is exactly 3, and over a third of resamples draw no
    # non-zero delta, so the 5,000th smallest mean is exactly 0.
    stat = P2B.P2.statistic([(f"t{index}", 0) for index in range(43)] + [("x", 13200)])
    assert stat["_mean"] == 3 and stat["_lb"] == 0
    decided = P2B.p2b_decision(stat["_mean"], stat["_lb"], [])
    assert decided["verdict"] == "NO-GO" and decided["conditions_held"] == ["mean_at_least_3"]


def test_the_conditional_figure_is_amendment_6s():
    pairs = [(f"t{index}", 0) for index in range(18)] + [("x", P2_SUM_H)]
    needed = P2B.needed_extension_mean(pairs, 25)
    assert needed == Fraction(2437, 625) and P2B.P2.two_dp(needed) == "3.90"
    assert "the extension's mean must be at least about +3.90 pp" in _section(
        AMENDMENT_6.read_text(encoding="utf-8"), "## 3.")


# -- P2's integrity check ----------------------------------------------------------------------------------


def test_p2s_pairs_recomputed_from_the_committed_record_pass_the_check(tmp_path):
    document, _data, stdout = _main(tmp_path, ["--p2-readout", str(P2_RECORD)])
    integrity = document["p2_integrity"]
    assert integrity["recomputed"]["n"] == 19 and integrity["recomputed"]["mean"] == "1.82"
    assert (integrity["recomputed"]["mean_exact"], integrity["recomputed"]["lb_exact"]) == ("863/475", "283/1900")
    assert integrity["record"]["is_the_committed_record"] is True
    assert set(integrity["record"]["inputs_match"]) == set(P2B.P2_INPUT_ROLES)
    assert document["needed_extension_mean"]["if_25"] == {"exact": "2437/625", "two_dp": "3.90"}
    assert "matches amendment 6 section 2" in stdout
    assert integrity["record"]["decision_matches"] is True and integrity["record"]["drift_mean"] == "0.62"
    # P2's own two legs (16 + 4) pass section 13's checks, and their stage readouts' measures agree.
    assert document["gates"]["controls_records"][EXP048] == {
        "legs": 2, "admitted_attempts": 20, "every_attempted_task_has_a_row": True,
        "stage_readout_measures_agree": True}
    assert document["gates"]["controls_records"][EXP049]["legs"] == 1


def _perturbed(tmp_path: Path, change) -> Path:
    record = json.loads(P2_RECORD.read_text(encoding="utf-8"))
    change(record)
    return _write(tmp_path / "p2_readout.json", record)


@pytest.mark.parametrize("change, message", [
    (lambda record: record["primary"].update(mean_exact="864/475"), "the P2 record's statistic differs"),
    (lambda record: record["primary"].update(lb_exact="284/1900"), "the P2 record's statistic differs"),
    (lambda record: record["primary"].update(n=20), "the P2 record's statistic differs"),
    (lambda record: record["per_task"][0].update(astra_minus_ctl="-1.86"), "per-task deltas differ"),
    (lambda record: record["excluded_from_every_delta"].update({"exp049_sol_ctl20": ["x"]}), "exclusions differ"),
    (lambda record: record.update(mode="check"), "not a full astra-p2-readout-v1"),
    (lambda record: [entry.update(sha256="0" * 64) for entry in record["provenance"]["inputs"]
                     if entry["role"] == "exp049 stage readout"], "exp049 stage readout read here is not the file"),
    (lambda record: record["provenance"].update(inputs=[]), "does not name its pre-registration"),
    (lambda record: record["provenance"].update(inputs=[entry for entry in record["provenance"]["inputs"]
                                                        if entry["role"] != "exp048 controls record"]),
     "does not name its exp048 controls record"),
    (lambda record: record["provenance"]["inputs"].remove(next(
        entry for entry in record["provenance"]["inputs"] if entry["role"] == "exp048 controls record")),
     "exp048 controls record read here is not the file"),
    (lambda record: record["decision"].update(verdict="GO"), "decision is 'GO', not amendment 6's 'gray'"),
])
def test_a_perturbed_p2_record_is_refused(tmp_path, change, message):
    record = _perturbed(tmp_path, change)
    with pytest.raises(SystemExit, match=message):
        _main(tmp_path, ["--p2-readout", str(record)])


def test_p2s_drift_is_read_from_the_committed_record_only(tmp_path):
    record = _perturbed(tmp_path, lambda record: record["drift_noise"]["drift"].update(mean="9.99"))
    document, _data, _stdout = _main(tmp_path, ["--p2-readout", str(record)])
    checked = document["p2_integrity"]["record"]
    assert checked["is_the_committed_record"] is False and checked["drift_mean"] is None
    assert "committed record only" in checked["drift_note"]


def test_p2_inputs_that_change_p2s_pairs_are_refused_without_the_record(tmp_path):
    grade = json.loads(GRADE049.read_text(encoding="utf-8"))
    stage = json.loads(STAGE049.read_text(encoding="utf-8"))
    for rows in (grade["tasks"], stage["tasks"]):
        rows[0]["pct"] = round(rows[0]["pct"] + 1.0, 2)
    grade_path = _write(tmp_path / "grade" / GRADE049.name, grade)
    stage_path = _write(tmp_path / "stage049.json", stage)
    args = ["--repo-root", str(REPO_ROOT), "--out-dir", str(tmp_path / "out"), "--prereg", str(DOC),
            *[str(grade_path) if item == str(GRADE049) else str(stage_path) if item == str(STAGE049) else item
              for item in P2_ARGS]]
    with pytest.raises(SystemExit, match="P2's pairs are not amendment 6's"):
        P2B.main(args)


# -- refusals ------------------------------------------------------------------------------------------------


def _identity(grade: dict, experiment_id: str = EXP050, path: Path | None = None, order=None):
    name = _name(experiment_id, CONFIG.get(experiment_id, "x"), REVISION.get(experiment_id, "x"))
    path = path or Path(f"/g/{name}.json")
    return P2B.grade_identity(grade, path, experiment_id, EXTENSION if order is None else order, "extension")


SCORES = {task: 60.0 for task in EXTENSION}


@pytest.mark.parametrize("change, message", [
    (dict(judge="gpt-5.4"), "judged by gpt-5.4 at max, not by gpt-5.6-sol at max"),
    (dict(effort="xhigh"), "judged by gpt-5.6-sol at xhigh"),
    (dict(config="exp048_v2_sol_max"), "made under config 'exp048_v2_sol_max', not exp050_v2_sol_max"),
    (dict(status="diagnostic"), "not final"),
    (dict(model="gpt-5.6-sol"), "grades gpt-5.6-sol's outputs, not gpt-6-astra's"),
    (dict(tasks=EXTENSION[:24] + [PANEL[0]]), "does not grade the 25 frozen extension ids"),
    (dict(tasks=EXTENSION[:24]), "does not grade the 25 frozen extension ids"),
    (dict(tasks=[EXTENSION[1], EXTENSION[0]] + EXTENSION[2:]), "does not list the extension in section 4's order"),
    (dict(tasks=EXTENSION + [EXTENSION[3]]), "holds 11dcc268-cb07-4d3a-a184-c6d7a19349bc more than once"),
    (dict(judge="gpt-6.3-astra", config="exp048_a63"), "second judge's, not a primary grade"),
])
def test_a_grade_that_is_not_the_approved_primary_grade_is_refused(change, message):
    grade = _grade(EXP050, SCORES, **change)
    with pytest.raises(SystemExit, match=re.escape(message)):
        _identity(grade)


def test_another_experiments_grade_a_repeat_and_another_revision_are_refused():
    rows, identity = _identity(_grade(EXP050, SCORES))
    assert identity["run_ordinal"] == 1 and identity["inference_revision"] == REVISION[EXP050] and len(rows) == 25
    with pytest.raises(SystemExit, match="not a grade of exp050_astra_ext25"):
        _identity(_grade(EXP051, SCORES))
    repeat = Path(f"/g/_repeats/run-002/{_name(EXP050, CONFIG[EXP050], REVISION[EXP050])}.json")
    with pytest.raises(SystemExit, match="run ordinal 2, not 1"):
        _identity(_grade(EXP050, SCORES), path=repeat)
    other = Path(f"/g/{_name(EXP050, CONFIG[EXP050], 'ab' * 20)}.json")
    with pytest.raises(SystemExit, match="but its file names abab"):
        _identity(_grade(EXP050, SCORES), path=other)
    with pytest.raises(SystemExit, match="names no inference revision"):
        _identity({**_grade(EXP050, SCORES), "source_inference_revision": "HEAD"})
    with pytest.raises(SystemExit, match="expected task list 7605c7d1"):
        _identity({**_grade(EXP050, SCORES), "expected_ordered_task_ids_sha256": P2B.P2.PANEL_SHA256})


def test_the_second_judges_p2_grade_given_as_primary_is_refused(tmp_path):
    grade = {**json.loads(GRADE048.read_text(encoding="utf-8")),
             "judge": {"model": "gpt-6.3-astra", "reasoning_effort": "max", "config_name": "exp048_a63"}}
    path = _write(tmp_path / "_repeats/run-002" / GRADE048.name.replace("exp048_v2_sol_max", "exp048_a63"), grade)
    args = ["--repo-root", str(REPO_ROOT), "--out-dir", str(tmp_path / "out"), "--prereg", str(DOC),
            *[str(path) if item == str(GRADE048) else item for item in P2_ARGS]]
    with pytest.raises(SystemExit, match="second judge's, not a primary grade"):
        P2B.main(args)
    swapped = list(args)
    swapped[swapped.index("--p2-astra-grade") + 1] = str(GRADE049)
    with pytest.raises(SystemExit, match="not a grade of exp048_astra_head20"):
        P2B.main(swapped)


def test_a_stage_readout_that_disagrees_with_its_grade_is_refused():
    grade = _grade(EXP050, SCORES)
    rows, _identity_ = _identity(grade)
    stage = _stage(EXP050, grade)
    assert P2B.stage_identity(stage, EXP050, EXTENSION, "extension", grade, rows)[EXTENSION[0]].cls == "judged"
    moved = json.loads(json.dumps(stage))
    moved["tasks"][3]["pct"] = 61.0
    with pytest.raises(SystemExit, match="the stage readout and the grade file disagree"):
        P2B.stage_identity(moved, EXP050, EXTENSION, "extension", grade, rows)
    other = json.loads(json.dumps(stage))
    other["summary"]["graders"][0]["grader_source_hash"] = "0" * 64
    with pytest.raises(SystemExit, match="made from another grade"):
        P2B.stage_identity(other, EXP050, EXTENSION, "extension", grade, rows)
    with pytest.raises(SystemExit, match="not exp050_astra_ext25's alone"):
        P2B.stage_identity(_stage(EXP051, grade), EXP050, EXTENSION, "extension", grade, rows)
    reordered = json.loads(json.dumps(stage))
    reordered["tasks"][0], reordered["tasks"][1] = reordered["tasks"][1], reordered["tasks"][0]
    with pytest.raises(SystemExit, match="does not list the extension in section 4's order"):
        P2B.stage_identity(reordered, EXP050, EXTENSION, "extension", grade, rows)


def test_controls_records_of_another_run_or_task_and_a_repeated_leg_are_refused():
    rows, problems = P2B.load_controls(EXP050, [_record(EXP050, [_attempt(EXTENSION[0], 0),
                                                                 _attempt(EXTENSION[1], 1, admitted=False)])],
                                       EXTENSION)
    assert [row["task_id"] for row in rows] == [EXTENSION[0]] and problems == []
    with pytest.raises(SystemExit, match="not a sol_batch_controls record of exp050"):
        P2B.load_controls(EXP050, [_record(EXP051, [])], EXTENSION)
    with pytest.raises(SystemExit, match="not one of its tasks"):
        P2B.load_controls(EXP050, [_record(EXP050, [_attempt(PANEL[0], 0)])], EXTENSION)
    with pytest.raises(SystemExit, match="passed twice"):
        P2B.load_controls(EXP050, [_record(EXP050, []), _record(EXP050, [])], EXTENSION)
    sol = _record(EXP051, [])
    sol["header"]["catalog"]["sha256"] = P2B.P2._controls().ASTRA_CATALOG_SHA256
    sol["header"]["usd"]["ceiling"] = "200.00000000"
    _rows, problems = P2B.load_controls(EXP051, [sol], EXTENSION)
    assert [problem.split(":")[1].strip().split(" ")[0] for problem in problems] == ["catalog.sha256", "usd.ceiling"]


def test_the_command_line_takes_each_runs_inputs_together(tmp_path):
    astra, sol = _values(GO_DELTAS)
    args = _extension_args(tmp_path, astra, sol)
    base = ["--repo-root", str(REPO_ROOT), "--out-dir", str(tmp_path / "out"), "--prereg", str(DOC), *P2_ARGS]
    sol_only = args[6:]
    for extra in (sol_only[:2], args[:2], args[:6] + sol_only[:2] + sol_only[4:],
                  args[:6] + ["--november-with-retry", "x"],
                  args[:6] + ["--resolve-unclassified", EXP051, EXTENSION[0], "HTTP 503"],
                  ["--placement", EXP049, "1"]):
        with pytest.raises(SystemExit) as raised:
            P2B.main(base + extra)
        assert raised.value.code == 2


# -- section 6 and 11 for P2b ----------------------------------------------------------------------------------


def _rows(classes: dict[str, str]) -> dict:
    return {task: P2B.Row(task_id=task, judged=cls == "judged", pct_h=6000 if cls == "judged" else None, cls=cls)
            for task, cls in classes.items()}


def test_the_content_filter_rule_reads_the_extension_run_and_reports_every_window_of_the_45():
    # Two content-filtered rows at the panel's end and one at the extension's start: three in one
    # 25-task window of the 45, but one in the extension run the rule reads.
    panel = [(task, "content_filter" if k >= 18 else "judged") for k, task in enumerate(PANEL)]
    extension = [(task, "content_filter" if k == 0 else "judged") for k, task in enumerate(EXTENSION)]
    windows = P2B.content_filter_windows(panel + extension)
    assert windows["windows"] == 21 and windows["max_count"] == 3 and windows["first_window_at_max"] == [1, 25]
    assert windows["windows_at_or_above_3"] == 19
    stops = P2B.stop_rules(EXP050, _rows(dict(extension)), [], None, set(), set(), set(), True)
    rule = next(rule for rule in stops["table"] if rule["rule"].startswith("Content filter"))
    assert rule["observed"]["count"] == 1 and rule["triggered"] is False and rule["readout"] == "clear"
    three = [(task, "content_filter" if k in (3, 9, 24) else "judged") for k, task in enumerate(EXTENSION)]
    for experiment_id, is_astra in ((EXP050, True), (EXP051, False)):
        stops = P2B.stop_rules(experiment_id, _rows(dict(three)), [], None, set(), set(), set(), is_astra)
        rule = next(rule for rule in stops["table"] if rule["rule"].startswith("Content filter"))
        assert rule["observed"]["count"] == 3 and rule["triggered"] is True and rule["readout"] == "hold and ask"
    assert P2B.content_filter_windows([(task, "judged") for task in PANEL])["max_count"] is None


#: Section 11's scope for each rule, as the P2 readout gives it (astra_p2_readout.stop_rules).
SCOPES = {"Booked solve per task above USD 10.60": "next stage",
          "Tokens per task outside the 1.5x band": "next stage; H2",
          "Minutes per task above 15.6": "next stage", "Sub-agent threads": "H2 and the token rule",
          "Azure-side failures": "readout", "Timeouts above 10% of attempts": "readout", "Content filter": "readout",
          "USD or Sol gate refusals (harness_gate)": "readout",
          "A model/rerouted pair not to the requested model's dated form": "readout"}


def _short(rule: str) -> str:
    return rule.split(":")[0].split(" (")[0] if not rule.startswith("USD or Sol") else rule.split(":")[0]


def test_every_astra_rule_reads_exp050_and_only_readout_rules_hold():
    attempts = [_attempt(task, 2 * k, booked="11.00000000" if k == 0 else "4.00000000",
                         tokens=(100_000, 900_000, 40_000), threads=1 if k == 1 else 0,
                         category="timeout" if k in (2, 3, 4) else None)
                for k, task in enumerate(EXTENSION)]
    attempts += [_attempt(EXTENSION[k], 60 + k, category="transport_error") for k in (5, 6, 7)]
    classes = {task: "timeout" if k in (2, 3, 4) else "azure_side" if k in (5, 6, 7) else "judged"
               for k, task in enumerate(EXTENSION)}
    stops = P2B.stop_rules(EXP050, _rows(classes), attempts, None, set(), set(), set(), True)
    rules = {_short(rule["rule"]): rule for rule in stops["table"]}
    assert {name: rule["scope"] for name, rule in rules.items()} == SCOPES
    triggered = {name for name, rule in rules.items() if rule["triggered"]}
    assert triggered == {"Booked solve per task above USD 10.60", "Tokens per task outside the 1.5x band",
                         "Sub-agent threads", "Azure-side failures", "Timeouts above 10% of attempts"}
    assert rules["Tokens per task outside the 1.5x band"]["observed"]["without_sub_agent_tasks"]["tasks"] == 24
    # Only a rule scoped to the readout holds it; the next-stage and H2 rules are reported (amendment 6 section 2).
    assert {name for name, rule in rules.items() if rule["readout"] == "hold and ask"} == {
        "Azure-side failures", "Timeouts above 10% of attempts"}
    assert {name for name, rule in rules.items() if rule["readout"] == P2B.REPORTED} == {
        "Booked solve per task above USD 10.60", "Tokens per task outside the 1.5x band", "Sub-agent threads"}
    assert rules["Tokens per task outside the 1.5x band"]["action"] == "re-estimate and re-ask before the next stage"
    # The scopes are the P2 readout's own, rule by rule.
    reference = P2_REFERENCE.stop_rules(EXP048, _rows(classes), attempts, None, set(), set(), set(), True)
    assert {_short(rule["rule"]): rule["scope"] for rule in reference["table"]
            if not rule["rule"].startswith("Content filter")} == {
        name: scope for name, scope in SCOPES.items() if name != "Content filter"}
    sol = P2B.stop_rules(EXP051, _rows(classes), attempts, None, set(), set(), set(), False)
    assert {rule["rule"].split(":")[0] for rule in sol["table"]} == {
        "Content filter", "USD or Sol gate refusals (harness_gate)",
        "A model/rerouted pair not to the requested model's dated form"}
    assert sol["reported_not_tested"]["timeouts"] == {"timeouts": 3, "attempts": 28}


def test_without_controls_records_no_rule_that_reads_them_is_evaluated():
    classes = {task: "azure_side" if k in (5, 6, 7) else "judged" for k, task in enumerate(EXTENSION)}
    stops = P2B.stop_rules(EXP050, _rows(classes), [], None, set(), set(), set(), True, controls_given=False)
    rules = {_short(rule["rule"]): rule for rule in stops["table"]}
    unread = {"Tokens per task outside the 1.5x band", "Sub-agent threads", "Azure-side failures",
              "Timeouts above 10% of attempts", "A model/rerouted pair not to the requested model's dated form"}
    assert {name for name, rule in rules.items() if rule["triggered"] is None} == unread | {
        "Booked solve per task above USD 10.60", "Minutes per task above 15.6"}
    assert all(rules[name]["readout"] == "not evaluated" for name in unread)
    assert rules["Content filter"]["readout"] == "clear"
    # Fewer than 3 Azure-side rows cannot make a cluster of 3, timed or not.
    two = {task: "azure_side" if k in (5, 6) else "judged" for k, task in enumerate(EXTENSION)}
    stops = P2B.stop_rules(EXP050, _rows(two), [], None, set(), set(), set(), True, controls_given=False)
    azure = next(rule for rule in stops["table"] if rule["rule"].startswith("Azure-side"))
    assert azure["triggered"] is False and azure["readout"] == "clear"
    sol = P2B.stop_rules(EXP051, _rows(classes), [], None, set(), set(), set(), False, controls_given=False)
    reroute = next(rule for rule in sol["table"] if rule["rule"].startswith("A model/rerouted"))
    assert reroute["triggered"] is None and reroute["readout"] == "not evaluated"


def test_check_mode_with_a_grade_and_no_controls_records_reads_no_controls_rule(tmp_path):
    astra, _sol = _values(GO_DELTAS)
    azure = [EXTENSION[5], EXTENSION[6], EXTENSION[7]]
    for task in azure:
        astra[task] = None
    args = _extension_args(tmp_path, astra, {task: 60.0 for task in EXTENSION},
                           astra_causes={task: ("infrastructure", "transport_error") for task in azure})[:4]
    assert "--astra-controls" not in args
    document, _data, stdout = _main(tmp_path, args)
    rules = {_short(rule["rule"]): rule for rule in document["stop_rules"][0]["table"]}
    for name in ("A model/rerouted pair not to the requested model's dated form", "Sub-agent threads",
                 "Azure-side failures", "Timeouts above 10% of attempts", "Tokens per task outside the 1.5x band"):
        assert rules[name]["triggered"] is None and rules[name]["readout"] == "not evaluated", name
    assert document["holds"] == [] and document["reported_not_held"] == [] and EXP050 not in document["gates"][
        "controls_records"]
    assert not re.search(r"\bGO\b|NO-GO|verdict", stdout)


# -- money --------------------------------------------------------------------------------------------------------


def test_money_reads_each_run_against_its_cap_and_check_mode_prints_no_verdict(tmp_path):
    attempts = [_attempt(task, 10 * k) for k, task in enumerate(EXTENSION)]
    controls = _write(tmp_path / "exp050.controls.json", _record(EXP050, attempts))
    journals = _journal(tmp_path / "j050", EXP050, "80.00000000")
    sol_journals = _journal(tmp_path / "j051", EXP051, "70.00000000")
    document, _data, stdout = _main(tmp_path, ["--astra-controls", str(controls),
                                               "--journals", EXP050, CONFIG[EXP050], str(journals),
                                               "--journals", EXP051, CONFIG[EXP051], str(sol_journals),
                                               "--placement", EXP050, "60000000002"])
    astra = document["money"]["runs"][EXP050]
    assert (astra["solve_usd"], astra["grading_usd"], astra["committed_usd"]) == (
        "100.00000000", "80.00000000", "182.00000000")
    assert astra["solve_within_solve_budget"] and astra["committed_within_ceiling"]
    assert astra["grading_and_narrative_within_reserve"] and astra["solve_basis"] != astra["grading_basis"]
    sol = document["money"]["runs"][EXP051]
    assert sol["solve_usd"] is None and sol["committed_usd"] is None and sol["grading_usd"] == "70.00000000"
    assert document["ceiling_check"]["status"] == "undetermined" and document["holds"] == []
    assert document["gates"]["placement"][0]["counted_as_attempt"] is False
    rules = {rule["rule"]: rule for rule in document["stop_rules"][0]["table"]}
    assert rules["Timeouts above 10% of attempts"]["observed"] == {"timeouts": 0, "attempts": 25}
    # Check mode: no verdict, no decision, no score.
    assert document["mode"] == "check" and "decision" not in document and "cumulative" not in document
    assert not re.search(r"\bGO\b|NO-GO|verdict", stdout)
    assert all("astra" not in row and "astra_minus_ctl" not in row for row in document["per_task"])


def test_check_mode_reads_exp050_alone_and_its_content_filter_rule_holds(tmp_path):
    astra, _sol = _values(GO_DELTAS)
    filtered = [EXTENSION[2], EXTENSION[11], EXTENSION[20]]
    for task in filtered:
        astra[task] = None
    attempts = [_attempt(task, 10 * k, category="content_filtered" if task in filtered else None)
                for k, task in enumerate(EXTENSION)]
    args = _extension_args(tmp_path, astra, {task: 60.0 for task in EXTENSION},
                           astra_causes={task: ("content_filter", "content_filtered") for task in filtered},
                           astra_attempts=attempts)[:6]
    document, _data, stdout = _main(tmp_path, args)
    assert document["mode"] == "check" and "decision" not in document and "cumulative" not in document
    assert document["classes"] == {EXP050: {**{name: 0 for name in P2B.SSR.OUTCOME_CLASSES}, "judged": 22,
                                            "content_filter": 3, "model_side": 3}}
    assert [hold.split(":")[:2] for hold in document["holds"]] == [[EXP050, " Content filter"]]
    windows = document["content_filter_windows"]
    assert windows["astra"]["max_count"] == 3 and windows["sol"] is None
    assert document["gates"]["grades"][EXP050]["inference_revision"] == REVISION[EXP050]
    rows = {row["task_id"]: row for row in document["per_task"]}
    assert rows[EXTENSION[2]]["class_astra"] == "content_filter" and "astra" not in rows[EXTENSION[0]]
    assert rows[EXTENSION[0]]["delta"] == "not read (check mode)"
    assert not re.search(r"\bGO\b|NO-GO|verdict|63\.90", stdout)


def test_spend_above_the_cap_holds_and_above_the_solve_budget_is_reported(tmp_path):
    attempts = [_attempt(task, 10 * k, booked="9.00000000") for k, task in enumerate(EXTENSION)]
    controls = _write(tmp_path / "exp050.controls.json", _record(EXP050, attempts))
    journals = _journal(tmp_path / "j050", EXP050, "100.00000000")
    document, _data, stdout = _main(tmp_path, ["--astra-controls", str(controls),
                                               "--journals", EXP050, CONFIG[EXP050], str(journals),
                                               "--plan-cost", "spent", TENANT, "2999.99",
                                               "--plan-cost", "P2b", TENANT, "0.02"])
    astra = document["money"]["runs"][EXP050]
    assert (astra["solve_usd"], astra["committed_usd"]) == ("225.00000000", "327.00000000")
    assert astra["solve_within_solve_budget"] is False and astra["committed_within_ceiling"] is False
    assert document["ceiling_check"]["status"] == "above"
    assert [hold.split(":")[0] for hold in document["holds"]] == [
        EXP050, "the plan's real cost is above the USD 3,000 whole-plan ceiling"]
    assert "HOLD: exp050_astra_ext25: committed 327.00000000 is above the approved cap 315" in stdout
    assert not any("solve budget" in hold for hold in document["holds"])


def test_solve_spend_above_the_solve_budget_inside_the_cap_does_not_hold(tmp_path):
    # exp051: the last admitted attempt overshoots the 94 solve budget (95.00), but solve + narrative +
    # grading (95 + 2 + 50 = 147) is inside the approved 180: section 12 approves the cap, not the budget.
    attempts = [_attempt(task, 10 * k, booked="3.80000000") for k, task in enumerate(EXTENSION)]
    journals = P2B.P2.money([(EXP051, CONFIG[EXP051], _journal(tmp_path / "j051", EXP051, "50.00000000"))])
    sol = P2B._run_money(EXP051, P2B.solve_spend(EXP051, [_record(EXP051, attempts)]), journals, None)
    assert (sol["solve_usd"], sol["solve_budget_usd"], sol["committed_usd"]) == ("95.00000000", "94", "147.00000000")
    assert sol["solve_within_solve_budget"] is False and sol["committed_within_ceiling"] is True
    assert "not a hold" in sol["solve_budget_note"] and P2B._money_holds({EXP051: sol}) == []
    over = P2B._run_money(EXP051, P2B.solve_spend(EXP051, [_record(EXP051, attempts)]),
                          P2B.P2.money([(EXP051, CONFIG[EXP051], _journal(tmp_path / "j", EXP051, "84.00000000"))]),
                          None)
    assert over["committed_usd"] == "181.00000000" and [hold.split(":")[0] for hold in P2B._money_holds(
        {EXP051: over})] == [EXP051]


def test_a_leg_whose_summary_does_not_add_up_holds():
    record = _record(EXP050, [_attempt(EXTENSION[0], 0)])
    record["summary"]["this_leg_spend_usd"] = "5.00000000"
    spend = P2B.solve_spend(EXP050, [record])
    assert spend["problems"] and "is not its admitted rows' booked_usd" in spend["problems"][0]
    open_leg = _record(EXP050, [_attempt(EXTENSION[0], 0)])
    open_leg["summary"] = None
    spend = P2B.solve_spend(EXP050, [open_leg])
    assert spend["solve_usd"] == "64.00000000" and spend["attempt_reserve_added"] is True


# -- section 13: every relay leg ----------------------------------------------------------------------------------


NON_DATED = {"count": 1, "unreadable": 0, "other_pairs": 0, "pairs": [
    {"from_model": "gpt-6-astra", "to_model": "gpt-5.2", "count": 1, "dated_form_of_requested": False}]}


def _two_legs(directory: Path) -> tuple[list[str], list[str]]:
    """exp050 in two relay legs (16 + 9, as exp048 relayed 16 + 4), a non-dated reroute on task 4 in leg 1."""
    astra, sol = _values(GO_DELTAS)
    attempts = [_attempt(task, 10 * k, reroutes=NON_DATED if k == 3 else None) for k, task in enumerate(EXTENSION)]
    args = _extension_args(directory, astra, sol, astra_attempts=attempts, astra_legs=[16, 9])
    legs = [args[index + 1] for index, item in enumerate(args) if item == "--astra-controls"]
    assert len(legs) == 2
    rest = [item for index, item in enumerate(args)
            if item != "--astra-controls" and (index == 0 or args[index - 1] != "--astra-controls")]
    return rest, legs


def _with_legs(rest: list[str], legs: list[str]) -> list[str]:
    return rest + [item for leg in legs for item in ("--astra-controls", leg)]


def test_every_relay_leg_is_read_and_its_reroute_leaves_the_deltas(tmp_path):
    rest, legs = _two_legs(tmp_path)
    document, _data, _stdout = _main(tmp_path, _with_legs(rest, legs))
    assert document["cumulative"]["n"] == 43 and EXTENSION[3] not in document["cumulative"]["tasks"]
    assert document["excluded_from_every_delta"][EXP050] == [EXTENSION[3]]
    assert document["decision"]["verdict"] == "NO-GO" and document["decision"]["outcome"] == "HOLD"
    assert document["money"]["runs"][EXP050]["solve_usd"] == "100.00000000"
    assert document["gates"]["controls_records"][EXP050] == {
        "legs": 2, "admitted_attempts": 25, "every_attempted_task_has_a_row": True,
        "stage_readout_measures_agree": None}


@pytest.mark.parametrize("pick, message", [
    (lambda legs: legs[1:], "the first controls record given starts after earlier relay legs"),
    (lambda legs: legs[::-1], "the first controls record given starts after earlier relay legs"),
    (lambda legs: legs[:1], "have no admitted attempt in the controls records given"),
])
def test_a_missing_or_reordered_relay_leg_is_refused(tmp_path, pick, message):
    rest, legs = _two_legs(tmp_path)
    with pytest.raises(SystemExit, match=message):
        _main(tmp_path, _with_legs(rest, pick(legs)))


def test_a_missing_middle_leg_is_refused():
    attempts = [_attempt(task, 10 * k) for k, task in enumerate(EXTENSION)]
    first, middle, last = _legs(EXP050, [attempts[:10], attempts[10:16], attempts[16:]])
    assert P2B.load_controls(EXP050, [first, middle, last], EXTENSION)[1] == []
    with pytest.raises(SystemExit, match="controls record 2 does not follow on from the records before it"):
        P2B.load_controls(EXP050, [first, last], EXTENSION)


def test_a_stage_readout_whose_measures_read_other_records_is_refused(tmp_path):
    astra, sol = _values(GO_DELTAS)
    measures = {"controls_records": [EXP050], "timeouts": {"attempts": 16, "timeouts": 0},
                "model_reroutes": {"not_dated_form_of_requested": 0}}
    with pytest.raises(SystemExit, match="the stage readout's measures read other controls records than these"):
        _main(tmp_path, _extension_args(tmp_path, astra, sol, astra_measures=measures)[:6])
    measures["timeouts"]["attempts"] = 25
    document, _data, _stdout = _main(tmp_path, _extension_args(tmp_path, astra, sol, astra_measures=measures)[:6])
    assert document["gates"]["controls_records"][EXP050]["stage_readout_measures_agree"] is True


def test_a_self_report_that_differs_from_the_controls_records_holds(tmp_path):
    astra, sol = _values(GO_DELTAS)
    args = _extension_args(tmp_path, astra, sol)
    stage_path = Path(args[args.index("--astra-stage-readout") + 1])
    stage = json.loads(stage_path.read_text(encoding="utf-8"))
    stage["tasks"][0]["solve_usd"] = 4.5
    _write(stage_path, stage)
    document, _data, stdout = _main(tmp_path, args)
    assert document["decision"]["verdict"] == "GO" and document["decision"]["outcome"] == "HOLD"
    assert [hold.split(":")[0] for hold in document["decision"]["holds"]] == [EXP050]
    assert "differ by more than USD 0.01 on 1 task(s)" in document["decision"]["holds"][0]


# -- the full readout ------------------------------------------------------------------------------------------------


def test_the_full_readout_at_the_boundary_is_go_and_runs_byte_identically(go_run):
    (document, data, stdout), (_second, again, _stdout) = go_run
    assert data == again
    assert document["mode"] == "full" and len(document["per_task"]) == 45
    assert [row["part"] for row in document["per_task"]] == ["panel"] * 20 + ["extension"] * 25
    assert [row["task_id"] for row in document["per_task"]] == PANEL + EXTENSION
    cumulative = document["cumulative"]
    assert (cumulative["n"], cumulative["mean"], cumulative["mean_exact"]) == (44, "3.00", "3/1")
    assert cumulative["tasks"] == [task for task in PANEL if not task.startswith("be830ca0")] + EXTENSION
    decision = document["decision"]
    assert decision["verdict"] == decision["outcome"] == "GO" and decision["holds"] == []
    assert decision["conditions_held"] == ["mean_at_least_3", "lb_above_0"]
    assert decision["conditions"]["mean_at_least_3"] is True and Fraction(decision["conditions"]["lb_exact"]) > 0
    extension = document["extension_only"]
    assert (extension["n"], extension["mean"], extension["mean_exact"]) == (25, "3.90", "2437/625")
    assert document["needed_extension_mean"]["actual"] == {
        "extension_n": 25, "exact": "2437/625", "two_dp": "3.90", "extension_mean_at_least_that": True}
    assert document["p2_integrity"]["record"]["is_the_committed_record"] is True
    assert document["gates"]["one_grader"]["one_grader"] is True
    assert "verdict GO; outcome GO" in stdout and "mean_at_least_3: True" in stdout


def test_the_full_readouts_statistic_is_the_p2_readouts_on_its_own_deltas(go_run):
    (document, _data, _stdout), _second = go_run
    deltas = [(row["task_id"], P2B.P2.hundredths(row["astra_minus_ctl"])) for row in document["per_task"]
              if row["astra_minus_ctl"] is not None]
    reference = P2_REFERENCE.statistic(deltas)
    assert (reference["mean_exact"], reference["lb_exact"]) == (document["cumulative"]["mean_exact"],
                                                                document["cumulative"]["lb_exact"])
    assert sum(delta for _task, delta in deltas[:19]) == P2_SUM_H


def test_the_secondary_comparator_is_descriptive_and_reads_synthetic_november(go_run):
    (document, _data, _stdout), _second = go_run
    secondary = document["secondary"]
    astra = [P2B.P2.hundredths(row["astra"]) for row in document["per_task"] if row["class_astra"] == "judged"]
    assert secondary["n"] == 44 and secondary["mean_exact"] == P2B.P2._exact(
        Fraction(sum(value - 7000 for value in astra), 4400))
    assert secondary["p2_panel_drift"] == "0.62" and "decides nothing" in secondary["note"]
    assert all(row["november_part"] == "exp037_sol_first25" for row in document["per_task"])
    assert "decision" in document and document["decision"]["conditions"]["mean_delta"] == "3.00"


def test_a_cumulative_mean_of_2_99_is_no_go(tmp_path):
    astra, sol = _values(MEAN_2_99_DELTAS)
    document, _data, stdout = _main(tmp_path, _extension_args(tmp_path, astra, sol))
    decision = document["decision"]
    assert document["cumulative"]["mean_exact"] == "299/100" and document["cumulative"]["mean"] == "2.99"
    assert decision["verdict"] == "NO-GO" and decision["conditions_failed"] == ["mean_at_least_3"]
    assert decision["conditions"]["lb_above_0"] is True and document["secondary"] is None
    assert document["p2_integrity"]["record"] is None and "verdict NO-GO" in stdout


def test_azure_side_rows_and_reroutes_leave_the_deltas_and_the_reroute_holds(tmp_path):
    astra, sol = _values([600] * 25)
    for task in (EXTENSION[0], EXTENSION[3]):
        astra[task] = None
    sol[EXTENSION[2]] = None
    other = {"count": 1, "unreadable": 0, "other_pairs": 0, "pairs": [
        {"from_model": "gpt-5.6-sol", "to_model": "gpt-5.2", "count": 1, "dated_form_of_requested": False}]}
    sol_attempts = [_attempt(task, 10 * k, booked="1.90000000", reroutes=other if k == 1 else None,
                             category="turn_failed" if k == 2 else None) for k, task in enumerate(EXTENSION)]
    astra_attempts = [_attempt(task, 10 * k, category="transport_error" if k == 0 else
                               "task_attempt_budget_exhausted" if k == 3 else None)
                      for k, task in enumerate(EXTENSION)]
    args = _extension_args(tmp_path, astra, sol,
                           astra_causes={EXTENSION[0]: ("infrastructure", "transport_error"),
                                         EXTENSION[3]: ("infrastructure", "task_attempt_budget_exhausted")},
                           sol_causes={EXTENSION[2]: ("unclassified_failure", "turn_failed")},
                           astra_attempts=astra_attempts, sol_attempts=sol_attempts)
    document, _data, stdout = _main(tmp_path, args + ["--resolve-unclassified", EXP051, EXTENSION[2],
                                                      "stream disconnected before completion (HTTP 503)"])
    cumulative = document["cumulative"]
    assert cumulative["n"] == 19 + 21 and not set(EXTENSION[:4]) & set(cumulative["tasks"])
    assert document["excluded_from_every_delta"][EXP051] == [EXTENSION[1]]
    rows = {row["task_id"]: row for row in document["per_task"]}
    assert rows[EXTENSION[1]]["delta"] == "excluded: a non-dated reroute (section 11)"
    assert rows[EXTENSION[1]]["astra_minus_ctl"] is None and rows[EXTENSION[0]]["delta"] == "not judged for both"
    assert (rows[EXTENSION[0]]["class_astra"], rows[EXTENSION[3]]["class_astra"], rows[EXTENSION[2]]["class_sol"]) == (
        "azure_side", "task_attempt_budget_exhausted", "azure_side")
    assert document["gates"]["unclassified_resolutions"] == [
        {"experiment_id": EXP051, "task_id": EXTENSION[2], "from": "unclassified", "to": "azure_side",
         "log_line": "stream disconnected before completion (HTTP 503)"}]
    classes = document["classes"]
    assert classes[EXP050]["classes"]["azure_side"] == 1 and classes[EXP050]["classes"]["model_side"] == 0
    assert classes[EXP050]["classes"]["task_attempt_budget_exhausted"] == 1
    # Fixed 25: the two Azure-side rows count 0; judged-only: 23 rows at 66.00.
    assert (classes[EXP050]["fixed_denominator"], classes[EXP050]["judged_only"]) == ("60.72", "66.00")
    assert (classes[EXP050]["fixed_denominator_exact"], classes[EXP050]["judged_only_exact"]) == ("1518/25", "66/1")
    assert document["fixed_denominator_difference"]["extension_exact"] == P2B.P2._exact(
        Fraction(1518, 25) - Fraction(24 * 6000, 2500))
    assert cumulative["mean_exact"] == P2B.P2._exact(Fraction(P2_SUM_H + 21 * 600, 4000))
    assert classes["astra, cumulative 45"]["tasks"] == 45 and classes["sol, cumulative 45"]["judged"] == 44
    assert {row["task_id"] for row in document["azure_side_rows"]["astra"]} == {PANEL[4], EXTENSION[0], EXTENSION[3]}
    decision = document["decision"]
    assert decision["verdict"] == "GO" and decision["outcome"] == "HOLD"
    assert [hold.split(":")[0] for hold in decision["holds"]] == [EXP051]
    assert "A model/rerouted pair" in decision["holds"][0] and "(verdict beside it: GO)" in stdout
    windows = document["content_filter_windows"]
    assert windows["astra"]["max_count"] == 0 and windows["sol"]["windows"] == 21


def test_next_stage_rules_are_reported_beside_the_verdict_and_do_not_hold(tmp_path):
    # exp050 repeats P2's cached-input miss (1,150,000 per task, under the 1,229,692.6 floor) and one task books
    # 10.61: section 11 says re-estimate and re-ask, and stop and re-size, before the next stage.
    for deltas, verdict in ((GO_DELTAS, "GO"), (MEAN_2_99_DELTAS, "NO-GO")):
        directory = tmp_path / verdict
        astra, sol = _values(deltas)
        attempts = [_attempt(task, 10 * k, booked="10.61000000" if k == 0 else "4.00000000",
                             tokens=(80_000, 1_150_000, 40_000)) for k, task in enumerate(EXTENSION)]
        document, _data, stdout = _main(directory, _extension_args(directory, astra, sol, astra_attempts=attempts))
        decision = document["decision"]
        assert decision["verdict"] == decision["outcome"] == verdict and decision["holds"] == []
        assert [item.split(":")[1].strip() for item in decision["reported_not_held"]] == [
            "Booked solve per task above USD 10.60",
            "Tokens per task outside the 1.5x band (uncached, cached, output), with and without sub-agent tasks"]
        assert "reported, not a hold: exp050_astra_ext25: Tokens per task" in stdout
