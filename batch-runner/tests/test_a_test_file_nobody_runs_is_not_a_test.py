"""A test file that no CI job executes gates nothing, and says nothing.

`scripts/__tests__/` sat outside CI for its whole life. The backend job
changes into `batch-runner` before invoking pytest, and `npm test` picks up
only the `.mjs` files that share that directory, so eight Python files and
ninety-five test functions ran nowhere. Two of them were red on `main` --
`test_sol_max_anchor_selection.py` since #188 (2026-08-21) and
`test_analyze_grade_run.py` since #302 (2026-08-31) -- and nothing reported
it. They were found by hand, days later.

Wiring that directory in fixes the instance. This guards the class: a third
directory of tests can be added just as easily, and it would be just as
silent. So every Python test file in the repository has to live somewhere a
CI job actually runs, and the roots below have to be the ones the workflow
names -- otherwise deleting the step would leave this passing.

This guard deliberately lives under `batch-runner/tests/`, the directory CI
has run since the beginning. In `scripts/__tests__/` it could be switched off
by the very defect it exists to catch.
"""

from __future__ import annotations

import ast
import hashlib
import json
import os
import shlex
import subprocess
import sys
from configparser import ConfigParser
from copy import deepcopy
from fnmatch import fnmatch
from pathlib import Path

import pytest
import yaml
from _pytest.mark.expression import Expression

from .test_workflow_ubuntu_runner_pins import restore_pre_ubuntu_2404_runner_bytes

REPO_ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = REPO_ROOT / ".github/workflows/backend-tests.yml"
BUDGET_GLOB = "tests/test_codex_budget_pilot*.py"
BUDGET_READOUT_GLOB = "tests/test_codex_budget_pilot*readout*.py"
TIME_BUDGET_GLOB = "tests/test_time_budget_*.py"
SUCCESSOR_GRADER_TEST = "tests/test_gpt56_grader_successor_seal.py"
GHCP_AHP_GLOB = "tests/test_ghcp_ahp_*.py"
GHCP_REHEARSAL_TEST = "tests/test_ghcp_sol_offline_rehearsal.py"
GHCP_VM_GATE_TEST = "tests/test_ghcp_vm_gate_contract.py"
GHCP_AHP_RUN = (
    "cd batch-runner\n"
    f'python -m pytest -m "not integration" --tb=short -q -rs {GHCP_AHP_GLOB} {GHCP_REHEARSAL_TEST}\n'
)
GHCP_AHP_CORE_IGNORES = f" --ignore-glob='{GHCP_AHP_GLOB}' --ignore={GHCP_REHEARSAL_TEST}"
STEP9_MERGE_TEST = "tests/test_step9_merge_shards.py"
STEP9_ROUNDTRIP_TEST = "tests/test_shard_merge_roundtrip.py"
STEP9_MERGE_RUN = (
    "cd batch-runner\n"
    f'python -m pytest -m "not integration" --tb=short -q -rs {STEP9_MERGE_TEST}\n'
)
STEP9_MERGE_CORE_IGNORE = f" --ignore={STEP9_MERGE_TEST}"
SCRIPT_STEP = {
    "name": "Run repo-root script tests",
    "run": 'python -m pytest scripts/__tests__ -m "not integration" --tb=short -q -rs',
}
RETENTION_GLOB = "tests/test_codex_retention_*.py"
SOL_ASTRA_GLOBS = ("tests/test_sol_*.py", "tests/test_solver_*.py", "tests/test_astra*.py")
RETENTION_RUN = (
    "cd batch-runner\n"
    f'python -m pytest -m "not integration" --tb=short -q -rs {RETENTION_GLOB}\n'
)
SOL_ASTRA_RUN = (
    "cd batch-runner\n"
    f'python -m pytest -m "not integration" --tb=short -q -rs {" ".join(SOL_ASTRA_GLOBS)}\n'
)
CORE_SPLIT_CORE_IGNORES = "".join(f" --ignore-glob='{glob}'" for glob in (RETENTION_GLOB, *SOL_ASTRA_GLOBS))
PRE_SUCCESSOR_PARTITION_WORKFLOW_SHA256 = "a2e0e2fe0451b905ab7d2eddd163f9c87b25eede7a6f7e383cb42b3722687664"
TIME_BUDGET_RUN = (
    "cd batch-runner\n"
    f'python -m pytest -m "not integration" --tb=short -q -rs -o tmp_path_retention_policy=failed {TIME_BUDGET_GLOB}\n'
)
BUDGET_ORIGINAL_RUN = (
    "cd batch-runner\n"
    f'python -m pytest -m "not integration" --tb=short -q -rs {BUDGET_GLOB}\n'
)
BUDGET_NONREADER_RUN = '''cd batch-runner
budget_contract_files=()
for budget_contract_file in tests/test_codex_budget_pilot*.py; do
  case "$budget_contract_file" in
    tests/test_codex_budget_pilot*readout*.py) ;;
    *) budget_contract_files+=("$budget_contract_file") ;;
  esac
done
(( ${#budget_contract_files[@]} > 0 ))
python -m pytest -m "not integration" --tb=short -q -rs "${budget_contract_files[@]}"
'''
BUDGET_READOUT_RUN = (
    "cd batch-runner\n"
    f'python -m pytest -m "not integration" --tb=short -q -rs {BUDGET_READOUT_GLOB}\n'
)
OWNED_HOST_JUNIT_GUARD = (
    '[[ ! -e "$RUNNER_TEMP/comparison-contracts.xml" '
    '&& ! -L "$RUNNER_TEMP/comparison-contracts.xml" ]]'
)
OWNED_HOST_JUNIT_OPTIONS = (
    ' --junitxml="$RUNNER_TEMP/comparison-contracts.xml"'
    ' -o junit_family=xunit1 -o junit_logging=no'
)
OWNED_HOST_RECEIPT_STEP = {
    "name": "Require positive owned-host platform evidence",
    "if": "${{ !cancelled() }}",
    "timeout-minutes": 1,
    "env": {
        "PLATFORM_EXPECTED_SHA": "${{ github.sha }}",
        "PLATFORM_RUN_ID": "${{ github.run_id }}",
        "PLATFORM_RUN_ATTEMPT": "${{ github.run_attempt }}",
        "PLATFORM_JOB": "${{ github.job }}",
        "PLATFORM_TEST_OUTCOME": "${{ steps.comparison_tests.outcome }}",
        "PLATFORM_RUNNER_NAME": "${{ runner.name }}",
        "PLATFORM_RUNNER_OS": "${{ runner.os }}",
        "PLATFORM_RUNNER_ARCH": "${{ runner.arch }}",
        "PLATFORM_RUNNER_ENVIRONMENT": "${{ runner.environment }}",
    },
    "run": '''set -euo pipefail
python batch-runner/scripts/verify_time_budget_owned_host_ci.py \\
  --junit "$RUNNER_TEMP/comparison-contracts.xml" --summary "$GITHUB_STEP_SUMMARY" \\
  --expected-sha "$PLATFORM_EXPECTED_SHA" --run-id "$PLATFORM_RUN_ID" \\
  --run-attempt "$PLATFORM_RUN_ATTEMPT" --job "$PLATFORM_JOB" \\
  --test-outcome "$PLATFORM_TEST_OUTCOME" \\
  --runner-name "$PLATFORM_RUNNER_NAME" --runner-os "$PLATFORM_RUNNER_OS" \\
  --runner-arch "$PLATFORM_RUNNER_ARCH" --runner-environment "$PLATFORM_RUNNER_ENVIRONMENT"
''',
}


def _without_owned_host_ci_evidence(workflow):
    """Check every new metadata addition exactly before historical reconstruction."""
    previous = deepcopy(workflow)
    steps = previous["jobs"]["comparison-contracts"]["steps"]
    assert len(steps) == 8
    assert steps[-1] == OWNED_HOST_RECEIPT_STEP
    assert sum(step.get("name") == OWNED_HOST_RECEIPT_STEP["name"]
               for job in previous["jobs"].values() for step in job["steps"]) == 1
    test_step = steps[-2]
    assert set(test_step) == {"name", "id", "run"}
    assert test_step["name"] == "Run comparison contracts"
    assert test_step.pop("id") == "comparison_tests"
    run = test_step["run"]
    lines = run.splitlines()
    assert len(lines) == 3 and lines[:2] == ["cd batch-runner", OWNED_HOST_JUNIT_GUARD]
    tokens = shlex.split(lines[2])
    assert tokens[:3] == ["python", "-m", "pytest"]
    assert tokens.count("--junitxml=$RUNNER_TEMP/comparison-contracts.xml") == 1
    assert tokens.count("-o") == 2
    assert tokens.count("junit_family=xunit1") == tokens.count("junit_logging=no") == 1
    assert run.count(OWNED_HOST_JUNIT_GUARD + "\n") == 1
    assert run.count(OWNED_HOST_JUNIT_OPTIONS) == 1
    test_step["run"] = run.replace(OWNED_HOST_JUNIT_GUARD + "\n", "", 1).replace(
        OWNED_HOST_JUNIT_OPTIONS, "", 1,
    )
    steps.pop()
    return previous


def _without_core_split(workflow):
    """Validate the exact three splits of 2026-12-25, then undo them.

    Undo this before _without_step9_merge_shards: the core run line now ends
    with these four ignores, and that undo requires the step9 ignore to end
    it. The byte-level twin is restore_pre_core_split_bytes.
    """
    previous = deepcopy(workflow)
    jobs = previous["jobs"]
    core = jobs["pytest"]
    assert [step["name"] for step in core["steps"][6:]] == ["Run tests"]
    for name, step in (
        ("repo-script-tests", SCRIPT_STEP),
        ("retention-contracts", {"name": "Run Codex retention contracts", "run": RETENTION_RUN}),
        ("sol-astra-contracts", {"name": "Run Sol and Astra contracts", "run": SOL_ASTRA_RUN}),
    ):
        family = jobs[name]
        assert set(family) == {"runs-on", "timeout-minutes", "steps"}
        assert family["runs-on"] == core["runs-on"] == "ubuntu-24.04"
        assert family["timeout-minutes"] == core["timeout-minutes"] == 45
        assert family["steps"] == core["steps"][:6] + [step]
    # Each glob appears once to select and once to ignore, and the script
    # directory once, nowhere else.
    for name, count in ((RETENTION_GLOB, 2), *((glob, 2) for glob in SOL_ASTRA_GLOBS), ("scripts/__tests__", 1)):
        assert sum(step.get("run", "").count(name)
                   for job in jobs.values() for step in job["steps"]) == count
    run = core["steps"][6]["run"]
    lines = run.splitlines()
    assert len(lines) == 2 and lines[0] == "cd batch-runner"
    tokens = shlex.split(lines[1])
    assert tokens[:3] == ["python", "-m", "pytest"]
    ignores = [f"--ignore-glob={glob}" for glob in (RETENTION_GLOB, *SOL_ASTRA_GLOBS)]
    assert tokens[-4:] == ignores and all(tokens.count(token) == 1 for token in ignores)
    assert run.count(CORE_SPLIT_CORE_IGNORES) == 1 and run.endswith(CORE_SPLIT_CORE_IGNORES + "\n")
    core["steps"][6]["run"] = run.removesuffix(CORE_SPLIT_CORE_IGNORES + "\n") + "\n"
    assert shlex.split(core["steps"][6]["run"].splitlines()[1]) == tokens[:-4]
    core["steps"].append(jobs.pop("repo-script-tests")["steps"][-1])
    jobs.pop("retention-contracts")
    jobs.pop("sol-astra-contracts")
    return previous


def _without_step9_merge_shards(workflow):
    """Validate the exact step9 merge-shard split, then undo it.

    Undo this right after _without_core_split and before
    _without_ghcp_ahp_contracts: the core run line then ends with this one
    ignore, and that undo requires the GHCP AHP pair to end it.
    The byte-level twin is restore_pre_step9_merge_job_bytes.
    """
    previous = deepcopy(workflow)
    jobs = previous["jobs"]
    family = jobs["merge-shards-contracts"]
    assert set(family) == {"runs-on", "timeout-minutes", "steps"}
    assert family["runs-on"] == jobs["pytest"]["runs-on"] == "ubuntu-24.04"
    assert family["timeout-minutes"] == jobs["pytest"]["timeout-minutes"] == 45
    assert family["steps"] == jobs["pytest"]["steps"][:6] + [{
        "name": "Run step9 merge-shard contracts", "run": STEP9_MERGE_RUN,
    }]
    # The file appears once to select and once to ignore, nowhere else.
    assert sum(step.get("run", "").count(STEP9_MERGE_TEST)
               for job in jobs.values() for step in job["steps"]) == 2
    steps = [step for step in jobs["pytest"]["steps"] if step["name"] == "Run tests"]
    assert len(steps) == 1
    run = steps[0]["run"]
    lines = run.splitlines()
    assert len(lines) == 2 and lines[0] == "cd batch-runner"
    tokens = shlex.split(lines[1])
    assert tokens[:3] == ["python", "-m", "pytest"]
    ignore = f"--ignore={STEP9_MERGE_TEST}"
    assert tokens[-1] == ignore and tokens.count(ignore) == 1
    assert run.count(STEP9_MERGE_CORE_IGNORE) == 1 and run.endswith(STEP9_MERGE_CORE_IGNORE + "\n")
    steps[0]["run"] = run.removesuffix(STEP9_MERGE_CORE_IGNORE + "\n") + "\n"
    assert shlex.split(steps[0]["run"].splitlines()[1]) == tokens[:-1]
    jobs.pop("merge-shards-contracts")
    return previous


def _without_ghcp_ahp_contracts(workflow):
    """Validate the exact GHCP AHP split, then undo it.

    Undo this right after _without_step9_merge_shards: once that undo has run,
    the core run line ends with these two ignores, and
    _without_time_budget_contracts below requires the time-budget glob to end
    it. The byte-level twin is restore_pre_ghcp_ahp_job_bytes.
    """
    previous = deepcopy(workflow)
    jobs = previous["jobs"]
    family = jobs["ghcp-ahp-contracts"]
    assert set(family) == {"runs-on", "timeout-minutes", "steps"}
    assert family["runs-on"] == jobs["pytest"]["runs-on"] == "ubuntu-24.04"
    assert family["timeout-minutes"] == jobs["pytest"]["timeout-minutes"] == 45
    assert family["steps"] == jobs["pytest"]["steps"][:6] + [{
        "name": "Run GHCP AHP contracts", "run": GHCP_AHP_RUN,
    }]
    # Each name appears once to select and once to ignore, nowhere else.
    for name in (GHCP_AHP_GLOB, GHCP_REHEARSAL_TEST):
        assert sum(step.get("run", "").count(name)
                   for job in jobs.values() for step in job["steps"]) == 2
    steps = [step for step in jobs["pytest"]["steps"] if step["name"] == "Run tests"]
    assert len(steps) == 1
    run = steps[0]["run"]
    lines = run.splitlines()
    assert len(lines) == 2 and lines[0] == "cd batch-runner"
    tokens = shlex.split(lines[1])
    assert tokens[:3] == ["python", "-m", "pytest"]
    ignores = [f"--ignore-glob={GHCP_AHP_GLOB}", f"--ignore={GHCP_REHEARSAL_TEST}"]
    assert tokens[-2:] == ignores and all(tokens.count(token) == 1 for token in ignores)
    assert run.count(GHCP_AHP_CORE_IGNORES) == 1 and run.endswith(GHCP_AHP_CORE_IGNORES + "\n")
    steps[0]["run"] = run.removesuffix(GHCP_AHP_CORE_IGNORES + "\n") + "\n"
    assert shlex.split(steps[0]["run"].splitlines()[1]) == tokens[:-2]
    jobs.pop("ghcp-ahp-contracts")
    return previous


def _without_time_budget_contracts(workflow):
    """Validate the exact new partition before undoing it for the old hash."""
    previous = deepcopy(workflow)
    jobs = previous["jobs"]
    family = jobs["time-budget-contracts"]
    assert set(family) == {"runs-on", "timeout-minutes", "steps"}
    assert family["runs-on"] == "ubuntu-22.04"
    assert family["timeout-minutes"] == jobs["pytest"]["timeout-minutes"] == 45
    assert family["steps"] == jobs["budget-readout-contracts"]["steps"][:6] + [{
        "name": "Run time-budget contracts", "run": TIME_BUDGET_RUN,
    }]
    steps = [step for step in jobs["pytest"]["steps"] if step["name"] == "Run tests"]
    assert len(steps) == 1
    run = steps[0]["run"]
    lines = run.splitlines()
    assert len(lines) == 2 and lines[0] == "cd batch-runner"
    tokens = shlex.split(lines[1])
    assert tokens[:3] == ["python", "-m", "pytest"]
    token = f"--ignore-glob={TIME_BUDGET_GLOB}"
    literal = f" --ignore-glob='{TIME_BUDGET_GLOB}'"
    assert tokens.count(token) == 1
    assert run.count(literal) == 1 and run.endswith(literal + "\n")
    steps[0]["run"] = run.removesuffix(literal + "\n") + "\n"
    assert shlex.split(steps[0]["run"].splitlines()[1]) == tokens[:-1]
    jobs.pop("time-budget-contracts")
    return previous


# Every directory a pytest invocation in backend-tests.yml reaches. Adding a
# test directory means adding a step there and a line here, in one commit.
COVERED_ROOTS = (
    "batch-runner/tests",
    "scripts/__tests__",
)


def _test_files() -> list[Path]:
    return sorted(
        path
        for path in REPO_ROOT.rglob("test_*.py")
        if ".git" not in path.parts and "__pycache__" not in path.parts
    )


def _pytest_target_arguments(args: list[str]) -> list[str]:
    """Separate positional targets using only the workflow's option syntax."""
    targets = []
    tokens = iter(args)
    for token in tokens:
        if token == "--":
            targets.extend(tokens)
            break
        if token in {"-k", "-m", "-r", "-o", "--tb", "--ignore", "--ignore-glob", "--junitxml"}:
            value = next(tokens, None)
            assert value is not None and not value.startswith("-"), "missing pytest option value"
        elif token in {"-q", "-v"}:
            continue
        elif token.startswith(("-k", "-m", "-r", "--tb=", "--ignore=", "--ignore-glob=", "--junitxml=")):
            # Short attached values (-rs/-kexpr) and long --option=value forms.
            continue
        else:
            assert not token.startswith("-"), "unsupported pytest option in workflow"
            targets.append(token)
    return targets


def _pytest_targets() -> set[Path]:
    """The directories the workflow's pytest invocations actually reach.

    Matching the workflow text for a directory name is not enough -- the name
    appears in comments too, and a comment runs nothing. This reads the
    invocations: a `run:` block may `cd` somewhere first, and an invocation
    with no path argument collects everything beneath wherever it is standing.

    Classify options and their values before inspecting the filesystem.
    A keyword/marker expression or another option value is never evidence
    of directory coverage, even when it names an existing directory.
    """
    targets: set[Path] = set()
    base = REPO_ROOT

    for raw in WORKFLOW.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line.startswith("#"):
            continue
        if line.startswith("- name:"):
            base = REPO_ROOT  # a new step starts back at the repo root
        elif line.startswith("cd "):
            base = REPO_ROOT / line[3:].strip()
        elif "python -m pytest" in line:
            args = shlex.split(line.split("python -m pytest", 1)[1])
            positional = _pytest_target_arguments(args)
            paths = [base / arg for arg in positional if (base / arg).is_dir()]
            targets.update(path.resolve() for path in (paths or [base]))

    return targets


@pytest.fixture
def synthetic_workflow(tmp_path, monkeypatch):
    workflow = tmp_path / "backend-tests.yml"
    monkeypatch.setattr(sys.modules[__name__], "REPO_ROOT", tmp_path)
    monkeypatch.setattr(sys.modules[__name__], "WORKFLOW", workflow)
    return workflow


@pytest.mark.parametrize("option", ["-k", "-m"])
@pytest.mark.parametrize("attached", [False, True])
def test_pytest_targets_long_quoted_option_values_are_not_paths(
    synthetic_workflow, tmp_path, option, attached,
):
    target = tmp_path / "tests"
    target.mkdir()
    expression = "condition_" * 40 + " or another_condition"
    assert len(expression.encode()) > 255
    options = [option + expression] if attached else [option, expression]
    synthetic_workflow.write_text(
        "run: python -m pytest -q --tb=short -rs "
        + shlex.join([*options, "tests"]) + "\n",
        encoding="utf-8",
    )
    assert _pytest_targets() == {target}


@pytest.mark.parametrize("option,value", [
    ("-k", "other_tests"), ("-m", "other_tests"), ("-r", "s"),
    ("--tb", "short"), ("--ignore", "other_tests"),
])
@pytest.mark.parametrize("attached", [False, True])
def test_pytest_targets_only_positionals_reach_filesystem_inspection(
    synthetic_workflow, tmp_path, monkeypatch, option, value, attached,
):
    target = tmp_path / "selected_tests"
    target.mkdir()
    (tmp_path / value).mkdir()
    if attached:
        options = [option + ("=" if option.startswith("--") else "") + value]
    else:
        options = [option, value]
    synthetic_workflow.write_text(
        "run: python -m pytest " + shlex.join([*options, "-q", "selected_tests"]) + "\n",
        encoding="utf-8",
    )
    inspected, original = [], Path.is_dir

    def tracked(path):
        inspected.append(path)
        return original(path)

    monkeypatch.setattr(Path, "is_dir", tracked)
    assert _pytest_targets() == {target}
    assert inspected == [target]


@pytest.mark.parametrize("directory,args,expected", [
    (".", [], ["."]),
    ("batch-runner", [], ["batch-runner"]),
    ("batch-runner", ["-m", "not integration", "--tb=short", "-q", "-rs", "--ignore=excluded"],
     ["batch-runner"]),
    ("batch-runner", ["tests", "-m", "not integration", "-q"], ["batch-runner/tests"]),
    ("batch-runner", ["-q", "tests", "other tests"], ["batch-runner/tests", "batch-runner/other tests"]),
    ("batch-runner", ["-q", "--", "-k"], ["batch-runner/-k"]),
])
def test_pytest_targets_preserve_positional_directories_and_default_cwd(
    synthetic_workflow, tmp_path, directory, args, expected,
):
    for name in ("tests", "other tests", "excluded", "-k"):
        (tmp_path / "batch-runner" / name).mkdir(parents=True)
    synthetic_workflow.write_text(
        "- name: tests\n  run: |\n    cd " + directory
        + "\n    python -m pytest " + shlex.join(args) + "\n",
        encoding="utf-8",
    )
    assert _pytest_targets() == {(tmp_path / name).resolve() for name in expected}


def test_pytest_targets_next_step_resets_to_repo_root(synthetic_workflow, tmp_path):
    runner = tmp_path / "batch-runner"
    scripts = tmp_path / "scripts" / "__tests__"
    runner.mkdir()
    scripts.mkdir(parents=True)
    synthetic_workflow.write_text(
        "- name: core\n  run: |\n    cd batch-runner\n    python -m pytest -q\n"
        "- name: scripts\n  run: python -m pytest scripts/__tests__ -m 'not integration' -q\n",
        encoding="utf-8",
    )
    assert _pytest_targets() == {runner, scripts}


@pytest.mark.parametrize("args,refusal", [
    (["-k"], "missing pytest option value"),
    (["--ignore"], "missing pytest option value"),
    (["-k", "-q", "tests"], "missing pytest option value"),
    (["--ignore", "--future-option", "tests"], "missing pytest option value"),
    (["-m", "--", "tests"], "missing pytest option value"),
    (["--future-option", "tests"], "unsupported pytest option in workflow"),
])
def test_pytest_targets_unknown_or_incomplete_options_refuse_before_paths(
    synthetic_workflow, monkeypatch, args, refusal,
):
    synthetic_workflow.write_text(
        "run: python -m pytest " + shlex.join(args) + "\n", encoding="utf-8",
    )

    def forbidden(_):
        pytest.fail("option parsing must finish before filesystem inspection")

    with monkeypatch.context() as patches:
        patches.setattr(Path, "is_dir", forbidden)
        with pytest.raises(AssertionError, match=refusal):
            _pytest_targets()


def test_every_python_test_file_sits_under_a_root_ci_runs():
    files = _test_files()

    # If this is ever near-empty the check below passes for the wrong reason.
    assert len(files) > 100, f"only found {len(files)} test files; rglob broke"

    stranded = [
        str(path.relative_to(REPO_ROOT))
        for path in files
        if not str(path.relative_to(REPO_ROOT)).startswith(COVERED_ROOTS)
    ]
    assert not stranded, (
        "these test files are not under any root backend-tests.yml runs, so "
        "nothing executes them and they can be red indefinitely without a "
        f"single red run: {stranded}"
    )


@pytest.mark.parametrize("root", COVERED_ROOTS)
def test_the_workflow_still_runs_each_root_this_file_vouches_for(root: str):
    """The list above is only true while the workflow still runs each root.

    Without this, removing a pytest step would strand a whole directory again
    and the check above would keep passing -- it would simply be reading a
    list that had quietly stopped describing CI.
    """
    directory = (REPO_ROOT / root).resolve()
    targets = _pytest_targets()

    assert any(
        directory == target or target in directory.parents for target in targets
    ), (
        f"{root} is listed as CI-covered here, but no pytest invocation in "
        f"{WORKFLOW.name} reaches it. Reached instead: "
        f"{sorted(str(t.relative_to(REPO_ROOT)) or '.' for t in targets)}. "
        "Either restore the step or stop claiming the directory is covered."
    )


def test_the_orphaned_directory_that_prompted_this_is_actually_wired():
    """The specific regression, pinned separately from the general rule.

    The rule above is satisfied by any invocation reaching the path, including
    one rooted higher up. This asserts the shape that was missing: a pytest run
    naming the directory, from the repository root.
    """
    workflow = WORKFLOW.read_text(encoding="utf-8")

    assert "python -m pytest scripts/__tests__" in workflow, (
        "the repo-root script tests are unwired again; they resolve fixtures "
        "through parents[2] and must be invoked from the repository root"
    )


def _without_successor_grader_partition(workflow):
    """Validate the exact new file ownership before reconstructing old CI."""
    previous = deepcopy(workflow)
    assert sum(step.get("run", "").count(SUCCESSOR_GRADER_TEST)
               for job in previous["jobs"].values() for step in job["steps"]) == 2
    for job, step_name, prefix in (
        ("pytest", "Run tests", "--ignore="),
        ("pilot-contracts", "Run pilot contracts", ""),
    ):
        steps = [step for step in previous["jobs"][job]["steps"]
                 if step.get("name") == step_name]
        assert len(steps) == 1
        run = steps[0]["run"]
        lines = run.splitlines()
        assert len(lines) == 2 and lines[0] == "cd batch-runner"
        tokens = shlex.split(lines[1])
        token = prefix + SUCCESSOR_GRADER_TEST
        assert tokens[:3] == ["python", "-m", "pytest"]
        assert tokens.count(token) == 1
        literal = " " + token + " "
        assert run.count(literal) == 1
        steps[0]["run"] = run.replace(literal, " ", 1)
    return previous


def test_successor_grader_assignment_is_the_only_backend_workflow_delta():
    from .test_ghcp_vm_gate_contract import CURRENT_WORKFLOW_SHA256, PRE_UBUNTU_2404_WORKFLOW_SHA256

    text = WORKFLOW.read_text(encoding="utf-8")
    assert hashlib.sha256(text.encode()).hexdigest() == CURRENT_WORKFLOW_SHA256
    text = restore_pre_ubuntu_2404_runner_bytes(WORKFLOW.name, text.encode()).decode()
    assert hashlib.sha256(text.encode()).hexdigest() == PRE_UBUNTU_2404_WORKFLOW_SHA256
    previous = _without_successor_grader_partition(yaml.safe_load(text))
    for token in ("--ignore=" + SUCCESSOR_GRADER_TEST, SUCCESSOR_GRADER_TEST):
        literal = " " + token + " "
        assert text.count(literal) == 1
        text = text.replace(literal, " ", 1)
    # Keep the earlier byte pin, not just an updated current hash. No job,
    # trigger, permission, marker or historical guard changes are admitted.
    assert hashlib.sha256(text.encode()).hexdigest() == PRE_SUCCESSOR_PARTITION_WORKFLOW_SHA256
    assert yaml.safe_load(text) == previous


@pytest.mark.parametrize("mutation", ["core_duplicate", "pilot_missing", "pilot_duplicate", "extra_job"])
def test_successor_grader_assignment_refuses_missing_or_duplicate_owners(mutation):
    workflow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    core = next(step for step in workflow["jobs"]["pytest"]["steps"] if step.get("name") == "Run tests")
    pilot = next(step for step in workflow["jobs"]["pilot-contracts"]["steps"] if step.get("name") == "Run pilot contracts")
    if mutation == "core_duplicate":
        core["run"] = core["run"].replace(" --ignore=" + SUCCESSOR_GRADER_TEST + " ", " ", 1)
    elif mutation == "pilot_missing":
        pilot["run"] = pilot["run"].replace(" " + SUCCESSOR_GRADER_TEST + " ", " ", 1)
    elif mutation == "pilot_duplicate":
        pilot["run"] = pilot["run"].rstrip() + " " + SUCCESSOR_GRADER_TEST + "\n"
    else:
        workflow["jobs"]["comparison-contracts"]["steps"].append(
            {"name": "duplicate owner", "run": "python -m pytest " + SUCCESSOR_GRADER_TEST})
    with pytest.raises(AssertionError):
        _without_successor_grader_partition(workflow)


def test_the_core_split_is_the_only_backend_workflow_delta_after_the_step9_merge_job():
    from .test_ghcp_vm_gate_contract import CURRENT_WORKFLOW_SHA256, PRE_CORE_SPLIT_WORKFLOW_SHA256
    from .test_workflow_ubuntu_runner_pins import CORE_SPLIT_PIN, restore_pre_core_split_bytes

    data = WORKFLOW.read_bytes()
    assert CORE_SPLIT_PIN == (PRE_CORE_SPLIT_WORKFLOW_SHA256, CURRENT_WORKFLOW_SHA256)
    assert hashlib.sha256(data).hexdigest() == CURRENT_WORKFLOW_SHA256
    previous = restore_pre_core_split_bytes(data)
    assert hashlib.sha256(previous).hexdigest() == PRE_CORE_SPLIT_WORKFLOW_SHA256
    # Same undo by structure and by bytes; the older undo chain then still runs.
    assert _without_core_split(yaml.safe_load(data)) == yaml.safe_load(previous)
    _without_step9_merge_shards(yaml.safe_load(previous))
    with pytest.raises(AssertionError):
        _without_step9_merge_shards(yaml.safe_load(data))


@pytest.mark.parametrize("mutation", [
    "core_ignore_missing", "job_glob_missing", "job_extra_file", "second_owner", "script_step_in_both",
    "script_step_gone", "script_step_narrowed", "other_setup", "longer_timeout", "other_runner",
])
def test_the_core_split_refuses_missing_or_duplicate_owners(mutation):
    workflow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    _without_core_split(workflow)  # only the mutation can refuse
    core = workflow["jobs"]["pytest"]["steps"]
    scripts = workflow["jobs"]["repo-script-tests"]
    family = workflow["jobs"]["sol-astra-contracts"]
    run = family["steps"][-1]
    if mutation == "core_ignore_missing":
        core[6]["run"] = core[6]["run"].replace(f" --ignore-glob='{SOL_ASTRA_GLOBS[1]}'", "", 1)
    elif mutation == "job_glob_missing":
        run["run"] = run["run"].replace(" " + SOL_ASTRA_GLOBS[1], "", 1)
    elif mutation == "job_extra_file":
        run["run"] = run["run"].rstrip("\n") + " " + STEP9_ROUNDTRIP_TEST + "\n"
    elif mutation == "second_owner":
        workflow["jobs"]["comparison-contracts"]["steps"].append(
            {"name": "duplicate owner", "run": "python -m pytest " + RETENTION_GLOB})
    elif mutation == "script_step_in_both":
        core.append(deepcopy(SCRIPT_STEP))
    elif mutation == "script_step_gone":
        scripts["steps"].pop()
    elif mutation == "script_step_narrowed":
        scripts["steps"][-1]["run"] += " -k compare"
    elif mutation == "other_setup":
        scripts["steps"][1]["with"]["fetch-depth"] = 1
    elif mutation == "longer_timeout":
        family["timeout-minutes"] = 60
    else:
        scripts["runs-on"] = "ubuntu-22.04"
    with pytest.raises(AssertionError):
        _without_core_split(workflow)


def test_step9_merge_split_is_the_only_backend_workflow_delta_after_the_ghcp_ahp_job():
    from .test_ghcp_vm_gate_contract import PRE_CORE_SPLIT_WORKFLOW_SHA256, PRE_STEP9_MERGE_JOB_WORKFLOW_SHA256
    from .test_workflow_ubuntu_runner_pins import (
        STEP9_MERGE_JOB_PIN, restore_pre_core_split_bytes, restore_pre_step9_merge_job_bytes,
    )

    # The splits of 2026-12-25 came after this one; undo them exactly first.
    data = restore_pre_core_split_bytes(WORKFLOW.read_bytes())
    assert STEP9_MERGE_JOB_PIN == (PRE_STEP9_MERGE_JOB_WORKFLOW_SHA256, PRE_CORE_SPLIT_WORKFLOW_SHA256)
    assert hashlib.sha256(data).hexdigest() == PRE_CORE_SPLIT_WORKFLOW_SHA256
    previous = restore_pre_step9_merge_job_bytes(data)
    assert hashlib.sha256(previous).hexdigest() == PRE_STEP9_MERGE_JOB_WORKFLOW_SHA256
    # Same undo by structure and by bytes; the older undo chain then still runs.
    assert _without_step9_merge_shards(yaml.safe_load(data)) == yaml.safe_load(previous)
    _without_ghcp_ahp_contracts(yaml.safe_load(previous))
    with pytest.raises(AssertionError):
        _without_ghcp_ahp_contracts(yaml.safe_load(data))


@pytest.mark.parametrize("mutation", [
    "core_ignore_missing", "job_file_missing", "job_extra_file", "second_owner",
    "longer_timeout", "other_runner",
])
def test_step9_merge_split_refuses_missing_or_duplicate_owners(mutation):
    # Start from the exact workflow before the core split, so only the mutation can refuse.
    workflow = _without_core_split(yaml.safe_load(WORKFLOW.read_text(encoding="utf-8")))
    core = next(step for step in workflow["jobs"]["pytest"]["steps"] if step.get("name") == "Run tests")
    family = workflow["jobs"]["merge-shards-contracts"]
    run = family["steps"][-1]
    if mutation == "core_ignore_missing":
        core["run"] = core["run"].replace(STEP9_MERGE_CORE_IGNORE, "", 1)
    elif mutation == "job_file_missing":
        run["run"] = run["run"].replace(" " + STEP9_MERGE_TEST, "", 1)
    elif mutation == "job_extra_file":
        run["run"] = run["run"].rstrip("\n") + " " + STEP9_ROUNDTRIP_TEST + "\n"
    elif mutation == "second_owner":
        workflow["jobs"]["comparison-contracts"]["steps"].append(
            {"name": "duplicate owner", "run": "python -m pytest " + STEP9_MERGE_TEST})
    elif mutation == "longer_timeout":
        family["timeout-minutes"] = 60
    else:
        family["runs-on"] = "ubuntu-22.04"
    with pytest.raises(AssertionError):
        _without_step9_merge_shards(workflow)


def test_ghcp_ahp_split_is_the_only_backend_workflow_delta_after_the_runner_pins():
    from .test_ghcp_vm_gate_contract import PRE_GHCP_AHP_JOB_WORKFLOW_SHA256, PRE_STEP9_MERGE_JOB_WORKFLOW_SHA256
    from .test_workflow_ubuntu_runner_pins import (
        GHCP_AHP_JOB_PIN, restore_pre_core_split_bytes, restore_pre_ghcp_ahp_job_bytes,
        restore_pre_step9_merge_job_bytes,
    )

    # The later splits came after this one; undo them exactly first.
    data = restore_pre_step9_merge_job_bytes(restore_pre_core_split_bytes(WORKFLOW.read_bytes()))
    assert GHCP_AHP_JOB_PIN == (PRE_GHCP_AHP_JOB_WORKFLOW_SHA256, PRE_STEP9_MERGE_JOB_WORKFLOW_SHA256)
    assert hashlib.sha256(data).hexdigest() == PRE_STEP9_MERGE_JOB_WORKFLOW_SHA256
    previous = restore_pre_ghcp_ahp_job_bytes(data)
    assert hashlib.sha256(previous).hexdigest() == PRE_GHCP_AHP_JOB_WORKFLOW_SHA256
    # Same undo by structure and by bytes; the older undo chain then still runs.
    assert _without_ghcp_ahp_contracts(yaml.safe_load(data)) == yaml.safe_load(previous)
    _without_time_budget_contracts(yaml.safe_load(previous))
    with pytest.raises(AssertionError):
        _without_time_budget_contracts(yaml.safe_load(data))


@pytest.mark.parametrize("mutation", [
    "core_glob_missing", "core_rehearsal_missing", "job_rehearsal_missing",
    "job_extra_file", "second_owner", "longer_timeout",
])
def test_ghcp_ahp_split_refuses_missing_or_duplicate_owners(mutation):
    # Start from the exact pre-step9 workflow, so only the mutation can refuse.
    workflow = _without_step9_merge_shards(_without_core_split(
        yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))))
    core = next(step for step in workflow["jobs"]["pytest"]["steps"] if step.get("name") == "Run tests")
    family = workflow["jobs"]["ghcp-ahp-contracts"]
    run = family["steps"][-1]
    if mutation == "core_glob_missing":
        core["run"] = core["run"].replace(f" --ignore-glob='{GHCP_AHP_GLOB}'", "", 1)
    elif mutation == "core_rehearsal_missing":
        core["run"] = core["run"].replace(f" --ignore={GHCP_REHEARSAL_TEST}", "", 1)
    elif mutation == "job_rehearsal_missing":
        run["run"] = run["run"].replace(" " + GHCP_REHEARSAL_TEST, "", 1)
    elif mutation == "job_extra_file":
        run["run"] = run["run"].rstrip("\n") + " " + GHCP_VM_GATE_TEST + "\n"
    elif mutation == "second_owner":
        workflow["jobs"]["comparison-contracts"]["steps"].append(
            {"name": "duplicate owner", "run": "python -m pytest " + GHCP_REHEARSAL_TEST})
    else:
        family["timeout-minutes"] = 60
    with pytest.raises(AssertionError):
        _without_ghcp_ahp_contracts(workflow)


def test_budget_readout_partition_preserves_exact_commands_and_guards():
    """Inspect the split without importing, collecting or running its test files."""
    from .test_ghcp_vm_gate_contract import CURRENT_WORKFLOW_SHA256

    text = WORKFLOW.read_text(encoding="utf-8")
    assert hashlib.sha256(WORKFLOW.read_bytes()).hexdigest() == CURRENT_WORKFLOW_SHA256
    workflow = yaml.safe_load(text)
    jobs = workflow["jobs"]
    pilot = jobs["pilot-contracts"]
    readouts = jobs["budget-readout-contracts"]
    assert set(readouts) == {"runs-on", "timeout-minutes", "steps"}
    assert readouts["runs-on"] == "ubuntu-24.04"
    assert pilot["timeout-minutes"] == readouts["timeout-minutes"] == 45
    assert readouts["steps"] == pilot["steps"][:6] + [{
        "name": "Run budget pilot readout contracts", "run": BUDGET_READOUT_RUN,
    }]
    assert pilot["steps"][-1] == {
        "name": "Run budget pilot contracts", "run": BUDGET_NONREADER_RUN,
    }
    assert "secrets." not in text and "id-token" not in text

    # Validate and undo the runner pins, then the successor-grader inventory pair and the
    # new time-budget job and ignore token. Keep the older baseline unchanged.
    # Captured before editing workflow bytes 19cd9099ad1e60865111d789207bd09fc8302095be7012eea75703c9490da09d.
    # Restore the old budget command and remove its readout job, then undo only
    # PR749's and Task4's explicit time-budget test-inventory additions and the exact
    # owned-host JUnit/receipt additions checked above. Every other pre-existing
    # job, trigger, permission and guard must match the captured baseline,
    # including the reviewed complete gpt56 partition (20 modules, not 9).
    historical = yaml.safe_load(restore_pre_ubuntu_2404_runner_bytes(WORKFLOW.name, text.encode()))
    previous = _without_owned_host_ci_evidence(_without_time_budget_contracts(
        _without_successor_grader_partition(historical)))
    previous["jobs"].pop("budget-readout-contracts")
    previous["jobs"]["pilot-contracts"]["steps"][-1]["run"] = BUDGET_ORIGINAL_RUN
    for job_name, step_name, token in (
        (job_name, step_name, prefix + test_path)
        for test_path in (
            "tests/test_gpt54_time_budget_comparison.py",
            "tests/test_gpt54_time_budget_v2_task4_control_readout.py",
        )
        for job_name, step_name, prefix in (
            ("pytest", "Run tests", "--ignore="),
            ("comparison-contracts", "Run comparison contracts", ""),
        )
    ):
        assert text.count(token.removeprefix("--ignore=")) == 2
        steps = [step for step in previous["jobs"][job_name]["steps"]
                 if step.get("name") == step_name]
        assert len(steps) == 1
        run = steps[0]["run"]
        lines = run.splitlines()
        assert len(lines) == 2 and lines[0] == "cd batch-runner"
        tokens = shlex.split(lines[1])
        assert tokens[:3] == ["python", "-m", "pytest"]
        assert tokens.count(token) == 1
        literal = " " + token + " "
        assert run.count(literal) == 1
        steps[0]["run"] = run.replace(literal, " ", 1)
    canonical = json.dumps(previous, separators=(",", ":"), ensure_ascii=True).encode()
    assert hashlib.sha256(canonical).hexdigest() == (
        "e1751a82e044b206d984570b96e9f922eb8539f88ca56089e427226a545a5606"
    )

    runner = REPO_ROOT / "batch-runner"
    budget_files = sorted(path.relative_to(runner).as_posix()
                          for path in runner.glob(BUDGET_GLOB))
    reader_files = sorted(path.relative_to(runner).as_posix()
                          for path in runner.glob(BUDGET_READOUT_GLOB))
    nonreader_files = [path for path in budget_files if path not in reader_files]
    assert budget_files and reader_files and nonreader_files
    assert all((runner / path).is_file() for path in budget_files)
    assert "tests/test_codex_budget_pilot_task4_a1_ungraded_readout.py" in reader_files
    discovery = ConfigParser()
    discovery.read(runner / "pytest.ini")
    assert discovery["pytest"]["testpaths"] == "tests"
    assert discovery["pytest"]["python_files"] == "test_*.py"
    assert discovery["pytest"]["addopts"] == '-v --tb=short -m "not integration"'
    recursive_budget = {
        path.relative_to(runner).as_posix()
        for path in (runner / "tests").rglob("test_*.py")
        if fnmatch(path.relative_to(runner).as_posix(), BUDGET_GLOB)
    }
    assert recursive_budget == set(budget_files), "nested budget file omitted by shell glob"

    # Validate complete literal scripts above BEFORE executing them. python()
    # emits argv only; no real Python/pytest, test collection, fixture or model
    # path runs here. No shell startup files or inherited credentials are used.
    prefix = ["-m", "pytest", "-m", "not integration", "--tb=short", "-q", "-rs"]
    selections = []
    for script, expected in (
        (BUDGET_ORIGINAL_RUN, budget_files),
        (pilot["steps"][-1]["run"], nonreader_files),
        (readouts["steps"][-1]["run"], reader_files),
    ):
        assert script in (BUDGET_ORIGINAL_RUN, BUDGET_NONREADER_RUN, BUDGET_READOUT_RUN)
        result = subprocess.run(
            ["/bin/bash", "--noprofile", "--norc", "-e", "-o", "pipefail", "-c",
             'python() { printf "%s\\0" "$@"; }\n' + script],
            cwd=REPO_ROOT,
            env={"PATH": "/usr/bin:/bin", "LC_ALL": "C"},
            capture_output=True, timeout=10, check=False,
        )
        assert result.returncode == 0 and result.stderr == b"", result.stderr
        assert result.stdout.endswith(b"\0")
        argv = result.stdout.decode().split("\0")[:-1]
        assert argv[:len(prefix)] == prefix
        selected = argv[len(prefix):]
        assert selected == expected
        assert selected and len(selected) == len(set(selected))
        selections.append(set(selected))
    assert not selections[1] & selections[2]
    assert selections[1] | selections[2] == selections[0] == recursive_budget


def test_backend_jobs_partition_the_comparison_contracts():
    """Fifteen jobs cover every node once, including the split-off families and shared files."""
    from .test_ghcp_vm_gate_contract import CURRENT_WORKFLOW_SHA256

    text = WORKFLOW.read_text(encoding="utf-8")
    assert hashlib.sha256(WORKFLOW.read_bytes()).hexdigest() == CURRENT_WORKFLOW_SHA256
    workflow = _without_owned_host_ci_evidence(yaml.safe_load(text))
    assert set(workflow) == {"name", True, "permissions", "concurrency", "jobs"}
    jobs = workflow["jobs"]
    assert set(jobs) == {
        "pytest", "comparison-contracts", "pilot-contracts", "pilot-preflight-contracts",
        "pilot-external-receipt-contracts", "pilot-external-publication-contracts",
        "wire-contracts", "native-host-contracts", "budget-readout-contracts",
        "time-budget-contracts", "ghcp-ahp-contracts", "merge-shards-contracts",
        "repo-script-tests", "retention-contracts", "sol-astra-contracts",
    }
    assert workflow["permissions"] == {"contents": "read"}
    assert workflow["concurrency"] == {
        "group": "backend-tests-${{ github.ref }}",
        "cancel-in-progress": True,
    }
    assert "secrets." not in text
    assert "id-token" not in text
    for name, job in jobs.items():
        # No renamed check, matrix, dependencies, credentials or job-level skip.
        assert set(job) == {"runs-on", "timeout-minutes", "steps"}
        assert job["runs-on"] == ("ubuntu-22.04" if name == "time-budget-contracts" else "ubuntu-24.04")
        assert job["timeout-minutes"] == (60 if name == "native-host-contracts" else 45)

    core = jobs["pytest"]["steps"]
    comparison = jobs["comparison-contracts"]["steps"]
    pilot = jobs["pilot-contracts"]["steps"]
    budget_readouts = jobs["budget-readout-contracts"]["steps"]
    time_budget = jobs["time-budget-contracts"]["steps"]
    pilot_preflight = jobs["pilot-preflight-contracts"]["steps"]
    pilot_external = jobs["pilot-external-receipt-contracts"]["steps"]
    pilot_publication = jobs["pilot-external-publication-contracts"]["steps"]
    wire = jobs["wire-contracts"]["steps"]
    native_host = jobs["native-host-contracts"]["steps"]
    ghcp_ahp = jobs["ghcp-ahp-contracts"]["steps"]
    merge_shards = jobs["merge-shards-contracts"]["steps"]
    scripts = jobs["repo-script-tests"]["steps"]
    retention = jobs["retention-contracts"]["steps"]
    sol_astra = jobs["sol-astra-contracts"]["steps"]
    setup_names = [
        "Verify dispatch contract",
        "Checkout",
        "Verify exact checkout",
        "Setup Python",
        "Install dependencies",
        "Verify integration tests stay deselected",
    ]
    assert [step["name"] for step in core] == setup_names + ["Run tests"]
    assert [step["name"] for step in comparison] == setup_names + [
        "Run comparison contracts"
    ]
    assert [step["name"] for step in pilot] == setup_names + [
        "Run pilot contracts", "Run budget pilot contracts",
    ]
    assert [step["name"] for step in budget_readouts] == setup_names + [
        "Run budget pilot readout contracts",
    ]
    assert [step["name"] for step in time_budget] == setup_names + [
        "Run time-budget contracts",
    ]
    assert [step["name"] for step in pilot_preflight] == setup_names + ["Run pilot preflight contracts"]
    assert [step["name"] for step in pilot_external] == setup_names + ["Run pilot external receipt contracts"]
    assert [step["name"] for step in pilot_publication] == setup_names + ["Run pilot external publication contracts"]
    assert [step["name"] for step in wire] == setup_names + ["Run wire contracts"]
    assert [step["name"] for step in native_host] == setup_names + ["Run native host contracts"]
    assert [step["name"] for step in ghcp_ahp] == setup_names + ["Run GHCP AHP contracts"]
    assert [step["name"] for step in merge_shards] == setup_names + ["Run step9 merge-shard contracts"]
    assert [step["name"] for step in scripts] == setup_names + ["Run repo-root script tests"]
    assert [step["name"] for step in retention] == setup_names + ["Run Codex retention contracts"]
    assert [step["name"] for step in sol_astra] == setup_names + ["Run Sol and Astra contracts"]
    assert all(steps[:6] == core[:6] for steps in (
        comparison, pilot, pilot_preflight, pilot_external, pilot_publication,
        wire, native_host, budget_readouts, time_budget, ghcp_ahp, merge_shards,
        scripts, retention, sol_astra,
    ))
    assert core[1] == {
        "name": "Checkout",
        "uses": "actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09",
        "with": {"fetch-depth": 0, "persist-credentials": False},
    }
    assert core[3] == {
        "name": "Setup Python",
        "uses": "actions/setup-python@5fda3b95a4ea91299a34e894583c3862153e4b97",
        "with": {
            "python-version": "3.10.12",
            "cache": "pip",
            "cache-dependency-path": "batch-runner/requirements.txt",
        },
    }
    assert core[4] == {
        "name": "Install dependencies",
        "run": "cd batch-runner\npip install -r requirements.txt\n",
    }
    for index in (0, 2):
        assert set(core[index]) == {"name", "if", "env", "run"}
        assert core[index]["if"] == "github.event_name == 'workflow_dispatch'"
        assert "set -euo pipefail" in core[index]["run"]
    assert core[0]["env"] == {
        "EXPECTED_SHA": "${{ inputs.expected_sha }}",
        "WORKFLOW_SHA": "${{ github.workflow_sha }}",
    }
    assert core[2]["env"] == {"EXPECTED_SHA": "${{ inputs.expected_sha }}"}
    for assertion in (
        '[[ "$EXPECTED_SHA" =~ ^[0-9a-f]{40}$ ]]',
        '[[ "$GITHUB_SHA" == "$EXPECTED_SHA" ]]',
        '[[ "$WORKFLOW_SHA" == "$EXPECTED_SHA" ]]',
    ):
        assert assertion in core[0]["run"]
    assert '[[ "$(git rev-parse HEAD)" == "$EXPECTED_SHA" ]]' in core[2]["run"]
    assert set(core[5]) == {"name", "run"}
    assert 'grep -qE \'^addopts = .*-m "not integration"\' pytest.ini' in core[5]["run"]
    assert "exit 1" in core[5]["run"]
    assert scripts[-1] == SCRIPT_STEP

    argv = []
    for step, command_count in (
        (core[6], 1), (comparison[6], 1), (pilot[6], 1),
        (pilot_preflight[6], 1), (pilot_external[6], 1), (pilot_publication[6], 1),
        (wire[6], 1), (native_host[6], 1), (pilot[7], 1), (budget_readouts[6], 1),
        (time_budget[6], 1), (ghcp_ahp[6], 1), (merge_shards[6], 1),
        (retention[6], 1), (sol_astra[6], 1),
    ):
        assert set(step) == {"name", "run"}
        lines = step["run"].splitlines()
        if step is pilot[7]:
            assert step["run"] == BUDGET_NONREADER_RUN
            lines = [lines[0], lines[-1]]
        assert len(lines) == command_count + 1 and lines[0] == "cd batch-runner"
        argv.extend(shlex.split(line) for line in lines[1:])
    prefix = [
        "python", "-m", "pytest", "-m", "not integration", "--tb=short", "-q", "-rs"
    ]
    assert all(command[:len(prefix)] == prefix for command in argv)
    # The GHCP AHP pair, the step9 ignore, then the four globs of the core
    # split end the core line; each is checked on its own below.
    split_globs = (RETENTION_GLOB, *SOL_ASTRA_GLOBS)
    assert argv[0][-7:] == [f"--ignore-glob={GHCP_AHP_GLOB}", f"--ignore={GHCP_REHEARSAL_TEST}",
                            f"--ignore={STEP9_MERGE_TEST}", *[f"--ignore-glob={glob}" for glob in split_globs]]
    excluded = [arg.removeprefix("--ignore=") for arg in argv[0][len(prefix):-7]
                if arg.startswith("--ignore=")]
    selected = argv[1][len(prefix):]
    pilot_selected = argv[2][len(prefix):]
    pilot_preflight_selected = argv[3][len(prefix):]
    pilot_external_selected = argv[4][len(prefix):]
    pilot_publication_selected = argv[5][len(prefix):]
    wire_selected = argv[6][len(prefix):]
    native_selected = argv[7][len(prefix):]
    budget_selected = argv[8][len(prefix):]
    budget_readout_selected = argv[9][len(prefix):]
    time_budget_selected = argv[10][len(prefix):]
    ghcp_ahp_selected = argv[11][len(prefix):]
    merge_shards_selected = argv[12][len(prefix):]
    retention_selected = argv[13][len(prefix):]
    sol_astra_selected = argv[14][len(prefix):]
    budget_glob = BUDGET_GLOB
    # shlex removes quotes: verify the actual shell expands only the target,
    # while pytest receives the core ignore glob literally.
    assert core[6]["run"].endswith(
        f" --ignore-glob='{budget_glob}' --ignore-glob='{TIME_BUDGET_GLOB}'{GHCP_AHP_CORE_IGNORES}"
        f"{STEP9_MERGE_CORE_IGNORE}{CORE_SPLIT_CORE_IGNORES}\n"
    )
    assert ghcp_ahp[6]["run"] == GHCP_AHP_RUN
    assert merge_shards[6]["run"] == STEP9_MERGE_RUN
    assert retention[6]["run"] == RETENTION_RUN
    assert sol_astra[6]["run"] == SOL_ASTRA_RUN
    assert pilot[7]["run"] == BUDGET_NONREADER_RUN
    assert budget_readouts[6]["run"] == BUDGET_READOUT_RUN
    assert time_budget[6]["run"] == TIME_BUDGET_RUN
    assert _pytest_target_arguments(argv[0][len(prefix):]) == []
    assert _pytest_target_arguments(budget_selected) == ["${budget_contract_files[@]}"]
    assert _pytest_target_arguments(budget_readout_selected) == [BUDGET_READOUT_GLOB]
    assert _pytest_target_arguments(time_budget_selected) == [TIME_BUDGET_GLOB]
    assert _pytest_target_arguments(ghcp_ahp_selected) == ghcp_ahp_selected == [
        GHCP_AHP_GLOB, GHCP_REHEARSAL_TEST]
    assert _pytest_target_arguments(merge_shards_selected) == merge_shards_selected == [STEP9_MERGE_TEST]
    assert _pytest_target_arguments(retention_selected) == retention_selected == [RETENTION_GLOB]
    assert _pytest_target_arguments(sol_astra_selected) == sol_astra_selected == list(SOL_ASTRA_GLOBS)
    assert _pytest_target_arguments(["--ignore-glob", budget_glob]) == []
    assert _pytest_target_arguments(["--ignore-glob", TIME_BUDGET_GLOB]) == []
    with pytest.raises(AssertionError, match="missing pytest option value"):
        _pytest_target_arguments(["--ignore-glob"])
    assert {REPO_ROOT / "batch-runner", REPO_ROOT / "scripts/__tests__"} <= _pytest_targets()

    runner = REPO_ROOT / "batch-runner"
    tests = runner / "tests"
    budget_files = sorted(path.relative_to(runner).as_posix()
                          for path in runner.glob(budget_glob))
    assert budget_files and all((runner / path).is_file() for path in budget_files)
    assert budget_selected == ["${budget_contract_files[@]}"]
    assert budget_readout_selected == [BUDGET_READOUT_GLOB]
    budget_reader_files = {path for path in budget_files if fnmatch(path, BUDGET_READOUT_GLOB)}
    budget_nonreader_files = set(budget_files) - budget_reader_files
    assert budget_reader_files and budget_nonreader_files
    assert not budget_reader_files & budget_nonreader_files
    assert budget_reader_files | budget_nonreader_files == set(budget_files)
    time_budget_files = sorted(path.relative_to(runner).as_posix()
                               for path in runner.glob(TIME_BUDGET_GLOB))
    assert time_budget_files and all((runner / path).is_file() for path in time_budget_files)
    assert time_budget_selected == ["-o", "tmp_path_retention_policy=failed", TIME_BUDGET_GLOB]
    comparison_files = sorted(
        path.relative_to(runner).as_posix()
        for path in tests.glob("test_gpt54_*.py")
    )
    pilot_files = sorted(
        path.relative_to(runner).as_posix()
        for path in tests.glob("test_gpt56_*.py")
    )
    assert len(comparison_files) == 13 and len(pilot_files) == 21
    wire_file = "tests/test_gpt56_pilot_wire_receipt.py"
    pilot_preflight_file = "tests/test_gpt56_sol_codex_pilot_preflight.py"
    publication_functions = (
        "test_external_live_receipt_real_owners_ready_last_and_no_disk_adoption_or_reuse",
        "test_external_live_receipt_mid_publication_drift_and_partials_cannot_be_adopted",
        "test_external_live_receipt_every_real_infrastructure_attempt_is_bound_without_inferred_calls",
    )
    publication_expression = " or ".join(publication_functions)
    keyword = "native_result_host"
    assert wire_file in pilot_files
    assert pilot_preflight_file in pilot_files
    general_pilot_files = [path for path in pilot_files if path not in {wire_file, pilot_preflight_file}]
    assert len(general_pilot_files) == 19
    actual = sorted(comparison_files + pilot_files)
    assert argv[0][len(prefix):] == [
        *[f"--ignore={path}" for path in actual], f"--ignore-glob={budget_glob}",
        f"--ignore-glob={TIME_BUDGET_GLOB}", f"--ignore-glob={GHCP_AHP_GLOB}",
        f"--ignore={GHCP_REHEARSAL_TEST}", f"--ignore={STEP9_MERGE_TEST}",
        *[f"--ignore-glob={glob}" for glob in split_globs],
    ]
    assert excluded == actual
    assert selected == comparison_files
    assert pilot_selected == general_pilot_files
    assert pilot_preflight_selected == [pilot_preflight_file, "-k", "not external_live_receipt"]
    assert pilot_external_selected == [
        pilot_preflight_file, "-k", f"external_live_receipt and not ({publication_expression})"
    ]
    assert pilot_publication_selected == [pilot_preflight_file, "-k", publication_expression]
    assert wire_selected == [wire_file, "-k", f"not {keyword}"]
    assert native_selected == [wire_file, "-k", keyword]
    assert len(excluded) == len(set(excluded))
    assert len(selected) == len(set(selected))
    assert len(pilot_selected) == len(set(pilot_selected))
    assert len(pilot_preflight_selected) == len(set(pilot_preflight_selected))
    assert excluded.count(SUCCESSOR_GRADER_TEST) == pilot_selected.count(SUCCESSOR_GRADER_TEST) == 1

    pilot_sources = {path: (runner / path).read_text(encoding="utf-8") for path in pilot_files}
    assert {path for path, source in pilot_sources.items() if keyword in source.casefold()} == {
        wire_file, pilot_preflight_file, "tests/test_gpt56_pilot_remaining_caps.py"}
    # Other files mentioning the host are selected whole, never with the wire
    # file's keyword filter. Keep the existing per-node disjointness checks.
    assert "tests/test_gpt56_pilot_remaining_caps.py" in general_pilot_files
    # Use pytest's own expression parser, without collecting/importing the
    # shared file. Both possible keyword-match states must select one job,
    # including parametrized nodes whose IDs can affect keyword matching.
    predicates = [Expression.compile(arguments[-1]) for arguments in (wire_selected, native_selected)]
    for matches in (False, True):
        assert sum(predicate.evaluate(lambda name: matches if name == keyword else False)
                   for predicate in predicates) == 1
    wire_nodes = [node.name for node in ast.walk(ast.parse(pilot_sources[wire_file]))
                  if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test_")]
    assert wire_nodes and len(wire_nodes) == len(set(wire_nodes))
    node_selections = [{node for node in wire_nodes
                        if predicate.evaluate(lambda name: name.casefold() in node.casefold())}
                       for predicate in predicates]
    assert all(node_selections)
    assert not node_selections[0] & node_selections[1]
    assert node_selections[0] | node_selections[1] == set(wire_nodes)

    def collect_partition_nodes(arguments: list[str]) -> set[str]:
        # Collection runs imports/hooks but not fixtures or test bodies. Keep
        # it scoped to preflight or the exact moved files, with the same marker.
        targets = _pytest_target_arguments(arguments)
        assert targets in ([pilot_preflight_file], budget_files, time_budget_files, [SUCCESSOR_GRADER_TEST])
        result = subprocess.run(
            [sys.executable, *prefix[1:], "--collect-only", "-p", "no:cacheprovider",
             "-o", "addopts=", "--color=no", *arguments],
            cwd=runner,
            env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "PYTEST_ADDOPTS": ""},
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )
        assert result.returncode == 0, result.stdout + result.stderr
        nodes = [line for line in result.stdout.splitlines()
                 if line.startswith("tests/") and "::" in line]
        assert nodes, result.stdout
        assert all(node.split("::", 1)[0] in targets for node in nodes)
        assert len(nodes) == len(set(nodes)), "duplicate collected partition node IDs"
        return set(nodes)

    # Ask pytest itself about full parameterized node IDs and -k semantics.
    # No AST/regex approximation can establish this three-way partition.
    all_preflight_nodes = collect_partition_nodes([pilot_preflight_file])
    preflight_node_sets = [collect_partition_nodes(arguments) for arguments in (
        pilot_preflight_selected, pilot_external_selected, pilot_publication_selected,
    )]
    assert all(preflight_node_sets)
    for index, nodes in enumerate(preflight_node_sets):
        assert all(not nodes & other for other in preflight_node_sets[index + 1:])
    assert set().union(*preflight_node_sets) == all_preflight_nodes
    publication_nodes = {
        node for node in all_preflight_nodes
        if node.split("::")[-1].split("[", 1)[0] in publication_functions
    }
    assert {node.split("::")[-1].split("[", 1)[0] for node in publication_nodes} == set(publication_functions)
    assert preflight_node_sets[2] == publication_nodes
    budget_nodes = collect_partition_nodes(budget_files)
    assert budget_nodes
    budget_reader_nodes = {node for node in budget_nodes
                           if node.split("::", 1)[0] in budget_reader_files}
    budget_nonreader_nodes = {node for node in budget_nodes
                              if node.split("::", 1)[0] in budget_nonreader_files}
    assert budget_reader_nodes and budget_nonreader_nodes
    assert not budget_reader_nodes & budget_nonreader_nodes
    assert budget_reader_nodes | budget_nonreader_nodes == budget_nodes
    time_budget_nodes = collect_partition_nodes(time_budget_files)
    assert time_budget_nodes
    assert {node.split("::", 1)[0] for node in time_budget_nodes} == set(time_budget_files)
    assert time_budget_nodes.isdisjoint(budget_nodes | all_preflight_nodes)
    successor_nodes = collect_partition_nodes([SUCCESSOR_GRADER_TEST])
    assert successor_nodes.isdisjoint(time_budget_nodes | budget_nodes | all_preflight_nodes)

    discovery = ConfigParser()
    discovery.read(runner / "pytest.ini")
    assert discovery["pytest"]["testpaths"] == "tests"
    assert discovery["pytest"]["python_files"] == "test_*.py"
    all_tests = {
        path.relative_to(runner).as_posix() for path in tests.rglob("test_*.py")
    }
    # pytest's fnmatch can cross path separators; shell globbing cannot. Refuse
    # any nested file that core would ignore but the new step would not select.
    budget_tests = {path for path in all_tests if fnmatch(path, budget_glob)}
    assert budget_tests == set(budget_files)
    assert not budget_tests & set(excluded)
    time_budget_tests = {path for path in all_tests if fnmatch(path, TIME_BUDGET_GLOB)}
    assert time_budget_tests == set(time_budget_files), "nested time-budget file omitted by shell glob"
    assert not time_budget_tests & (set(excluded) | budget_tests)
    # The shell expands a family job's globs; pytest matches the core ignores
    # with fnmatch. Run the job's literal script with python() stubbed to print
    # its argv, as above, and require both readings to name the same files.
    def files_the_shell_selects(run: str) -> list[str]:
        expansion = subprocess.run(
            ["/bin/bash", "--noprofile", "--norc", "-e", "-o", "pipefail", "-c",
             'python() { printf "%s\\0" "$@"; }\n' + run],
            cwd=REPO_ROOT, env={"PATH": "/usr/bin:/bin", "LC_ALL": "C"},
            capture_output=True, timeout=10, check=False,
        )
        assert expansion.returncode == 0 and expansion.stderr == b"", expansion.stderr
        expanded = expansion.stdout.decode().split("\0")[:-1]
        assert expanded[:len(prefix) - 1] == prefix[1:]
        files = expanded[len(prefix) - 1:]
        assert len(files) == len(set(files)) > 1
        assert all((runner / path).is_file() for path in files)
        return files

    ghcp_ahp_files = files_the_shell_selects(ghcp_ahp[6]["run"])
    ghcp_ahp_tests = {path for path in all_tests if fnmatch(path, GHCP_AHP_GLOB)} | {GHCP_REHEARSAL_TEST}
    assert ghcp_ahp_tests == set(ghcp_ahp_files), "nested GHCP AHP file omitted by shell glob"
    assert GHCP_VM_GATE_TEST not in ghcp_ahp_tests
    assert not ghcp_ahp_tests & (set(excluded) | budget_tests | time_budget_tests)
    # The step9 job names one plain file: it exists, nothing else selects or
    # ignores it, and its roundtrip sibling stays in core.
    merge_shards_tests = {STEP9_MERGE_TEST}
    assert (runner / STEP9_MERGE_TEST).is_file() and merge_shards_tests <= all_tests
    assert STEP9_ROUNDTRIP_TEST in all_tests
    assert not merge_shards_tests & (set(excluded) | budget_tests | time_budget_tests | ghcp_ahp_tests)
    # The two families of the core split, read by the shell and by fnmatch.
    retention_tests = {path for path in all_tests if fnmatch(path, RETENTION_GLOB)}
    sol_astra_tests = {path for path in all_tests if any(fnmatch(path, glob) for glob in SOL_ASTRA_GLOBS)}
    assert retention_tests == set(files_the_shell_selects(retention[6]["run"])), "nested retention file omitted"
    assert sol_astra_tests == set(files_the_shell_selects(sol_astra[6]["run"])), "nested Sol/Astra file omitted"
    assert not retention_tests & sol_astra_tests
    assert not (retention_tests | sol_astra_tests) & (
        set(excluded) | budget_tests | time_budget_tests | ghcp_ahp_tests | merge_shards_tests)
    previous_core_tests = all_tests - set(excluded)
    core_tests = (previous_core_tests - budget_tests - time_budget_tests - ghcp_ahp_tests
                  - merge_shards_tests - retention_tests - sol_astra_tests)
    assert GHCP_VM_GATE_TEST in core_tests
    assert STEP9_ROUNDTRIP_TEST in core_tests
    assert not core_tests & budget_tests
    assert not core_tests & time_budget_tests
    assert not core_tests & ghcp_ahp_tests
    assert not core_tests & merge_shards_tests
    assert not core_tests & (retention_tests | sol_astra_tests)
    assert (core_tests | budget_tests | time_budget_tests | ghcp_ahp_tests
            | merge_shards_tests | retention_tests | sol_astra_tests) == previous_core_tests
    comparison_tests = set(selected)
    assert not set(pilot_selected) & budget_tests
    pilot_tests = set(pilot_selected) | budget_nonreader_files
    reader_tests = budget_reader_files
    pilot_preflight_tests = {pilot_preflight_file}
    shared_wire_tests = {wire_file}
    successor_owners = [name for name, files in (
        ("pytest", core_tests), ("comparison-contracts", comparison_tests),
        ("pilot-contracts", pilot_tests), ("budget-readout-contracts", reader_tests),
        ("time-budget-contracts", time_budget_tests),
        ("ghcp-ahp-contracts", ghcp_ahp_tests),
        ("merge-shards-contracts", merge_shards_tests),
        ("retention-contracts", retention_tests), ("sol-astra-contracts", sol_astra_tests),
        ("pilot-preflight-contracts", pilot_preflight_tests),
        ("pilot-external-receipt-contracts", pilot_preflight_tests),
        ("pilot-external-publication-contracts", pilot_preflight_tests),
        ("wire-contracts", shared_wire_tests), ("native-host-contracts", shared_wire_tests),
    ) if SUCCESSOR_GRADER_TEST in files]
    assert successor_owners == ["pilot-contracts"]
    assert not core_tests & comparison_tests
    assert not core_tests & pilot_tests
    assert not comparison_tests & pilot_tests
    assert not core_tests & pilot_preflight_tests
    assert not comparison_tests & pilot_preflight_tests
    assert not pilot_tests & pilot_preflight_tests
    assert not core_tests & shared_wire_tests
    assert not comparison_tests & shared_wire_tests
    assert not pilot_tests & shared_wire_tests
    assert not pilot_preflight_tests & shared_wire_tests
    assert reader_tests.isdisjoint(
        core_tests | comparison_tests | pilot_tests | pilot_preflight_tests | shared_wire_tests | time_budget_tests
    )
    assert time_budget_tests.isdisjoint(
        core_tests | comparison_tests | pilot_tests | reader_tests | pilot_preflight_tests | shared_wire_tests
    )
    assert ghcp_ahp_tests.isdisjoint(
        core_tests | comparison_tests | pilot_tests | reader_tests | pilot_preflight_tests
        | shared_wire_tests | time_budget_tests
    )
    assert merge_shards_tests.isdisjoint(
        core_tests | comparison_tests | pilot_tests | reader_tests | pilot_preflight_tests
        | shared_wire_tests | time_budget_tests | ghcp_ahp_tests
    )
    assert (retention_tests | sol_astra_tests).isdisjoint(
        comparison_tests | pilot_tests | reader_tests | pilot_preflight_tests | shared_wire_tests
    )
    # Every other file is selected once without a keyword filter. The shared
    # wire and preflight files have exhaustive/disjoint node splits above.
    assert (core_tests | comparison_tests | pilot_tests | reader_tests | pilot_preflight_tests
            | shared_wire_tests | time_budget_tests | ghcp_ahp_tests | merge_shards_tests
            | retention_tests | sol_astra_tests) == all_tests
    # The same claim per file: no file is run by zero job families or by two.
    # A family is one job, or the jobs that split one shared file by node.
    families = (core_tests, comparison_tests, pilot_tests, reader_tests, time_budget_tests,
                ghcp_ahp_tests, merge_shards_tests, retention_tests, sol_astra_tests,
                pilot_preflight_tests, shared_wire_tests)
    owner_counts = {path: sum(path in files for files in families) for path in all_tests}
    assert {path: count for path, count in owner_counts.items() if count != 1} == {}


@pytest.mark.parametrize("root", COVERED_ROOTS)
def test_a_change_under_each_covered_root_actually_starts_this_workflow(root: str):
    """A step that exists but never fires is still a step nobody runs.

    Wiring the invocation fixed half of it. The trigger did not follow: the
    path filter listed only `batch-runner/**`, so a pull request touching
    just repo-root `scripts/` started no run, and the step above never
    executed on the change it was added to cover.

    Measured, not inferred -- #392 changed `scripts/grading_cost_sweep.py` and
    added twenty-five tests under `scripts/__tests__/`, and the only workflow
    that ran on it was Aggregate Tests & Deploy. The suite was green and
    nothing had checked it.
    """
    triggers = _trigger_block()

    for event in ("pull_request", "push"):
        patterns = triggers[event]["paths"]
        assert any(_pattern_covers(pattern, root) for pattern in patterns), (
            f"a change under {root}/ starts no {event} run of "
            f"{WORKFLOW.name}, so the pytest step that covers it never "
            f"executes. Filter is: {patterns}"
        )


def _trigger_block() -> dict:
    """The workflow's `on:` mapping.

    Keyed by `True`, not by `"on"` -- PyYAML follows YAML 1.1, where a bare
    `on` is a boolean. Reading `["on"]` here would raise `KeyError` rather
    than check anything, so both spellings are accepted.
    """
    document = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    triggers = document.get("on", document.get(True))
    assert isinstance(triggers, dict), f"no trigger block in {WORKFLOW.name}"
    return triggers


def _pattern_covers(pattern: str, root: str) -> bool:
    """Whether a workflow path filter would match a file under `root`.

    Only the `dir/**` and exact-path forms this workflow uses are understood;
    anything cleverer should be checked deliberately rather than guessed at.
    """
    if pattern.endswith("/**"):
        return (root + "/").startswith(pattern[:-2])
    return pattern == root
