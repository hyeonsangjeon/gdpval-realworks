"""Structure of .github/workflows/ghcp-ahp-live-fixed5.yml; parsed only, never run."""

import ast
from pathlib import Path
import re
import subprocess
import sys

import yaml

import ghcp_ahp_live as live
import ghcp_sol_actions_gate as gate

from .test_workflow_ubuntu_runner_pins import _assert_versioned_hosted_runner

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/ghcp-ahp-live-fixed5.yml"
GATE = ROOT / ".github/workflows/agentic-v2-ghcp-sol-gate.yml"
CONTROLLER_STEP = "Run one task in its own PID namespace (paid sends one turn, rehearsal none)"
INSTALL_STEP = "Install requirements.txt for /usr/bin/python3, preferring wheels, and record it"
SHADOW_STEP = "Fail at $0 if anything shadowed a command a later step runs by name since the install"
DROP_GIT_STEP = "Remove the checkout's git metadata so its post step never looks up git"
CHECKOUT = "actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09"
TASK_SHELL = "/usr/bin/bash --noprofile --norc -eo pipefail {0}"
TEMPLATED = re.compile(r"\$\{\{(.*?)\}\}", re.DOTALL)
HEAD = re.compile(r"(?<![\w.-])([A-Za-z_][\w-]*)\s*(?=\.)")
JOB_IF_CONTEXTS = {"github", "needs", "vars", "inputs"}
JOB_ENV_CONTEXTS = {"github", "needs", "strategy", "matrix", "vars", "secrets", "inputs"}


def load(path=WORKFLOW):
    return yaml.load(path.read_text(), Loader=yaml.BaseLoader)


def steps(job):
    return {step.get("id") or step.get("name") or step.get("uses"): step for step in load()["jobs"][job]["steps"]}


def contexts(value, *, bare=False):
    text = str(value)
    expressions = TEMPLATED.findall(text) or ([text] if bare else [])
    found = set()
    for expression in expressions:
        expression = re.sub(r"'[^']*'", "''", expression)
        found |= set(HEAD.findall(expression))
    return found - {"fromJSON", "toJSON", "contains", "startsWith", "always", "success", "failure", "cancelled"}


def test_dispatch_only_with_the_four_validated_inputs():
    value = load()
    assert set(value) == {"name", "on", "permissions", "concurrency", "jobs"}
    assert set(value["on"]) == {"workflow_dispatch"}
    inputs = value["on"]["workflow_dispatch"]["inputs"]
    assert set(inputs) == {"mode", "task_ids", "catalog", "network"}
    assert inputs["network"]["type"] == "choice" and inputs["network"]["required"] == "true"
    assert inputs["network"]["options"] == ["disabled", "enabled"] == list(live.NETWORKS)
    assert inputs["network"]["default"] == "disabled"
    assert inputs["mode"]["options"] == ["rehearsal", "paid"] and inputs["mode"]["default"] == "rehearsal"
    assert inputs["catalog"]["options"] == list(live.CATALOGS) and inputs["catalog"]["default"] == "held-1m"
    assert inputs["task_ids"]["default"] == ",".join(gate.TASK_IDS)
    assert live.plan_order(inputs["task_ids"]["default"])[-1] == live.LAST_TASK


def test_minimal_permissions_and_the_gate_concurrency_group():
    value, gate_value = load(), load(GATE)
    assert value["permissions"] == {"contents": "read"}
    assert value["concurrency"] == gate_value["concurrency"] == {"group": "agentic-v2-ghcp-sol-gate",
                                                                 "cancel-in-progress": "false"}
    for name, job in value["jobs"].items():
        assert job.get("permissions", {"contents": "read"}) == {"contents": "read"}, name


def test_jobs_offline_plan_task_and_the_task_matrix_rules():
    jobs = load()["jobs"]
    assert list(jobs) == ["offline", "plan", "task"]
    assert jobs["plan"]["needs"] == "offline" and jobs["task"]["needs"] == "plan"
    task = jobs["task"]
    assert task["environment"] == "ghcp-sol-gate" and task["runs-on"] == "ubuntu-24.04"
    assert task["timeout-minutes"] == str(live.JOB_SECONDS // 60)
    assert task["strategy"] == {"fail-fast": "true", "max-parallel": "1",
                                "matrix": "${{ fromJSON(needs.plan.outputs.matrix) }}"}
    assert jobs["plan"]["outputs"] == {"matrix": "${{ steps.plan.outputs.matrix }}",
                                       "order": "${{ steps.plan.outputs.order }}"}
    program = steps("plan")["plan"]["run"].split("<<'PY'\n", 1)[1].rsplit("PY\n", 1)[0]
    ast.parse(program)


def test_a_paid_task_starts_only_for_paid_on_main_and_attempt_1():
    task = load()["jobs"]["task"]
    assert task["if"] == ("${{ github.event_name == 'workflow_dispatch' && needs.plan.result == 'success' "
                          "&& github.run_attempt == '1' && (inputs.mode == 'rehearsal' || (inputs.mode == 'paid' "
                          "&& github.ref == 'refs/heads/main')) }}")
    # No job-level env: a later process could override it through GITHUB_ENV.
    assert "env" not in task
    mode_env = {"GHCP_LIVE_MODE": "${{ inputs.mode }}",
                "GHCP_PAID_EXECUTION": "${{ inputs.mode == 'paid' && 'true' || 'false' }}"}
    task_steps = steps("task")
    for name in ("Refuse a paid task outside main or past run attempt 1",
                 "Prepare only hash-pinned public original inputs without authentication", CONTROLLER_STEP):
        assert {key: task_steps[name]["env"][key] for key in mode_env} == mode_env, name
    guard = task_steps["Refuse a paid task outside main or past run attempt 1"]["run"]
    assert '"$GITHUB_REF" != refs/heads/main' in guard and '"$GITHUB_RUN_ATTEMPT" != 1' in guard
    offline = steps("offline")["Refuse unknown inputs and a paid run outside main or attempt 1"]["run"]
    assert '"$GITHUB_REF" != refs/heads/main' in offline and '"$GITHUB_RUN_ATTEMPT" != 1' in offline


def test_rehearsal_cannot_send_a_turn_from_this_workflow():
    task = steps("task")
    runs = [name for name, step in task.items() if "ghcp_ahp_live.py\" run" in step.get("run", "")
            or "ghcp_ahp_live.py run" in step.get("run", "")]
    assert runs == [CONTROLLER_STEP]
    command = task[CONTROLLER_STEP]["run"]
    # --mode is the literal choice input (rehearsal|paid), never an environment value
    # an earlier step could have written; the controller requires GHCP_LIVE_MODE to equal it.
    assert "--mode '${{ inputs.mode }}'" in command and "--mode paid" not in command
    assert '--mode "$' not in command
    assert "GHCP_LIVE_MODE" in command.split("--preserve-env=", 1)[1].split()[0]
    assert task[CONTROLLER_STEP]["env"]["GHCP_LIVE_JOB_STARTED"] == "${{ steps.job-start.outputs.epoch }}"
    assert '"$GITHUB_ENV"' not in WORKFLOW.read_text() and "$GITHUB_PATH" not in WORKFLOW.read_text()
    assert 'printf \'epoch=%s\\n\' "$(/usr/bin/date +%s)" >> "$GITHUB_OUTPUT"' == task["job-start"]["run"]
    # In rehearsal the controller opens the port without a prompt and never calls send_turn
    # (tests/test_ghcp_ahp_live_controller.py), and the port refuses any turn.
    import ghcp_ahp_live_transport as transport
    assert "rehearsal" in transport.MODES


def test_the_credential_appears_only_in_the_controller_step():
    value = load()
    found = []
    for job_name, job in value["jobs"].items():
        assert "secrets." not in str(job.get("env", {})), job_name
        for step in job["steps"]:
            for key, item in step.get("env", {}).items():
                if "secrets." in item:
                    found.append((job_name, step.get("name"), key, item))
            assert "secrets." not in step.get("run", "") and "secrets." not in str(step.get("with", {}))
    assert found == [("task", CONTROLLER_STEP, "COPILOT_GITHUB_TOKEN", "${{ secrets.COPILOT_GITHUB_TOKEN }}")]
    assert WORKFLOW.read_text().count("secrets.") == 1


def test_the_controller_runs_under_the_gate_isolation_wrapper():
    command = steps("task")[CONTROLLER_STEP]["run"]
    order = ['export GHCP_CONNECTION_OUTSIDE_PIDNS="$(/usr/bin/readlink /proc/self/ns/pid)"',
             "/usr/bin/timeout --signal=TERM --kill-after=10s 2700s", "/usr/bin/sudo --preserve-env=",
             "/usr/bin/unshare --mount --pid --fork --mount-proc --kill-child=KILL",
             '/usr/bin/setpriv --reuid="$live_uid" --regid="$live_gid" --init-groups',
             "--bounding-set=-all --inh-caps=-all --ambient-caps=-all --no-new-privs",
             "'${{ steps.python.outputs.python-path }}' -B \"$GITHUB_WORKSPACE/batch-runner/ghcp_ahp_live.py\" run"]
    positions = [command.index(item) for item in order]
    assert positions == sorted(positions)
    preserved = set(command.split("--preserve-env=", 1)[1].split()[0].split(","))
    gate_command = [s for s in load(GATE)["jobs"]["ahp-connection"]["steps"]
                    if s.get("id") == "connection"][0]["run"]
    gate_preserved = set(gate_command.split("--preserve-env=", 1)[1].split()[0].split(","))
    assert preserved - gate_preserved == {"GHCP_LIVE_MODE", "GHCP_LIVE_JOB_STARTED", "GITHUB_REF"}
    assert gate_preserved - preserved == {"GHCP_CONNECTION_ONLY"}
    assert "--toolchain-probe" in command and "--receipts" in command


def test_userns_prepare_and_restore_run_the_live_wrapper_with_this_job_paths():
    gate_steps = {s.get("id") or s.get("name"): s for s in load(GATE)["jobs"]["ahp-default-policy-zero-turn"]["steps"]}
    mine = steps("task")
    swap = lambda text: text.replace("ghcp-default-unpatched/default_policy_unpatched", "ghcp-live/evidence").replace(
        "ghcp-default-unpatched/prepared", "ghcp-live/prepared").replace(
        "python -B batch-runner/ghcp_ahp_runner_userns.py",
        "'${{ steps.python.outputs.python-path }}' -B batch-runner/ghcp_ahp_live_userns.py")
    assert "ghcp_ahp_runner_userns.py" in gate_steps["runner-userns"]["run"]
    assert mine["runner-userns"]["run"] == swap(gate_steps["runner-userns"]["run"])
    restore = "Restore only this job's AppArmor profile or original userns sysctl"
    assert mine[restore]["run"] == swap(gate_steps[restore]["run"])
    assert mine[restore]["if"] == gate_steps[restore]["if"]
    assert not any("ghcp_ahp_runner_userns.py" in step.get("run", "") for step in mine.values())


def test_the_userns_step_module_accepts_this_workflow_and_refuses_the_gate(monkeypatch, tmp_path):
    """Runs the step's module under this workflow's GITHUB_WORKFLOW_REF (Runner and prepare faked)."""
    import ghcp_ahp_live_userns as wrapper
    command = steps("task")["runner-userns"]["run"]
    assert "batch-runner/ghcp_ahp_live_userns.py prepare" in command
    from .test_ghcp_ahp_live_userns import fake_host
    seen = fake_host(monkeypatch)
    sha = "b" * 40
    for ref, code in ((wrapper.REPOSITORY + "/" + wrapper.WORKFLOW + "@refs/heads/main", 0),
                      (wrapper.REPOSITORY + "/.github/workflows/agentic-v2-ghcp-sol-gate.yml@refs/heads/main", 2)):
        monkeypatch.setenv("GITHUB_WORKFLOW_REF", ref)
        assert wrapper.main(["prepare", "--prepared", str(tmp_path / "p"), "--evidence", str(tmp_path / "e")]) == code
    assert len(seen) == 1


def test_no_step_continues_on_error():
    assert "continue-on-error" not in WORKFLOW.read_text()


def test_commands_after_the_unpinned_install_are_called_by_absolute_path():
    task = load()["jobs"]["task"]["steps"]
    names = [step.get("name") for step in task]
    install = names.index(INSTALL_STEP)
    shadow = names.index(SHADOW_STEP)
    assert install < shadow < names.index(CONTROLLER_STEP)
    snapshot = names.index("Snapshot the sensitive command names in /usr/local before the unpinned install")
    assert snapshot < install
    for step in task[install:]:
        text = step.get("run", "")
        for line in text.splitlines():
            words = re.findall(r"(?:^|[|;&(]|\$\()\s*([A-Za-z0-9_./'{}$-]+)", line.strip())
            for word in words:
                assert not re.fullmatch(
                    r"(timeout|sudo|unshare|setpriv|id|readlink|python|python3|date|cat|chown|mkdir|bash|sh|rm|git)",
                    word), (
                    step.get("name"), line)
    import ghcp_ahp_live_toolchain as toolchain
    for name in ("sudo", "timeout", "unshare", "setpriv", "id", "readlink", "aa-status", "apparmor_parser", "cat"):
        assert name in toolchain.SENSITIVE_NAMES


def test_actions_are_pinned_to_the_gate_shas_and_artifacts_kept_30_days():
    gate_uses = {s["uses"] for job in load(GATE)["jobs"].values() for s in job["steps"] if "uses" in s}
    mine = [s for job in load()["jobs"].values() for s in job["steps"] if "uses" in s]
    assert mine and all(s["uses"] in gate_uses and re.fullmatch(r"[\w/-]+@[0-9a-f]{40}", s["uses"]) for s in mine)
    uploads = [s for s in mine if s["uses"].startswith("actions/upload-artifact@")]
    assert len(uploads) == 3 and all(s["with"]["retention-days"] == "30" for s in uploads)
    assert all(s["if"] == "always()" for s in uploads)
    names = sorted(s["with"]["name"] for s in uploads)
    assert names == ["ghcp-ahp-live-capture-${{ github.run_id }}-${{ matrix.task_id }}",
                     "ghcp-ahp-live-evidence-${{ github.run_id }}-${{ matrix.task_id }}",
                     "ghcp-ahp-live-receipt-${{ github.run_id }}-${{ matrix.task_id }}"]
    download = [s for s in mine if s["uses"].startswith("actions/download-artifact@")]
    assert len(download) == 1 and download[0]["with"]["pattern"] == "ghcp-ahp-live-receipt-${{ github.run_id }}-*"


def test_the_toolchain_steps_never_edit_requirements_and_record_the_install():
    task = steps("task")
    install = task[INSTALL_STEP]["run"]
    exact = ("/usr/bin/sudo /usr/bin/python3 -m pip install --break-system-packages --ignore-installed "
             '--only-binary=:all: --report "$report/install.json" -r batch-runner/requirements.txt')
    fallback = ("/usr/bin/sudo /usr/bin/python3 -m pip install --break-system-packages --ignore-installed "
                '--prefer-binary --report "$report/install.json" -r batch-runner/requirements.txt')
    assert exact in install and fallback in install
    assert install.index(exact) < install.index("install_path=prefer_binary_fallback") < install.index(fallback)
    assert "install_path=only_binary\n" in install
    assert "'${{ steps.python.outputs.python-path }}' -B batch-runner/ghcp_ahp_live_toolchain.py record" in install
    assert '--install-path "$install_path" --pip-report "$report/install.json"' in install
    assert "wheels only" not in WORKFLOW.read_text()
    assert not any(re.search(r"(>|sed|tee|echo).*requirements\.txt", step.get("run", "")) for step in task.values())
    names = list(task)
    assert names.index("Probe the toolchain inside the pinned codex sandbox with the host's permissions") \
        < names.index(CONTROLLER_STEP)
    assert names.index("runner-userns") < names.index(
        "Probe the toolchain inside the pinned codex sandbox with the host's permissions")
    apt = task["Install LibreOffice, fonts and system libraries for the agent"]["run"]
    batch = (ROOT / ".github/workflows/batch-run.yml").read_text()
    packages = re.findall(r"^\s+((?:lib|fonts|ffmpeg|tesseract|poppler|wkhtml|ghostscript|graphviz)[^\n]*?)(?: \\| \|\| return 1)?$",
                          apt, re.M)
    assert packages and all(item.strip().rstrip("\\").strip() in batch for item in packages)


def test_job_level_keys_read_only_contexts_github_provides_there():
    for name, job in load()["jobs"].items():
        for key, value in job.get("env", {}).items():
            assert contexts(value) <= JOB_ENV_CONTEXTS, (name, key)
        if "if" in job:
            assert contexts(job["if"], bare=True) <= JOB_IF_CONTEXTS, name
    assert contexts("${{ matrix.task_id }}") == {"matrix"}
    assert contexts("github.ref == 'refs/heads/main'", bare=True) == {"github"}


def test_runners_are_versioned():
    for name, job in load()["jobs"].items():
        _assert_versioned_hosted_runner(WORKFLOW.name, name, yaml.safe_load(WORKFLOW.read_text())["jobs"][name])
        assert job["runs-on"] == "ubuntu-24.04"


def test_the_task_job_starts_every_run_step_with_an_absolute_bash():
    """A wheel can plant /usr/local/bin/bash, which comes before /usr/bin on PATH."""
    task = load()["jobs"]["task"]
    assert task["defaults"] == {"run": {"shell": TASK_SHELL}}
    assert TASK_SHELL.startswith("/usr/bin/bash ") and TASK_SHELL.endswith(" {0}")
    for job in load()["jobs"].values():
        assert all("shell" not in step for step in job["steps"])
    assert "defaults" not in load()


def test_the_install_step_checks_the_shadow_in_its_own_shell_right_after_pip():
    task = steps("task")
    install = task[INSTALL_STEP]["run"]
    check = install.index("ghcp_ahp_live_toolchain.py shadow-check")
    assert install.rindex("pip install") < check < install.index("ghcp_ahp_live_toolchain.py record")
    assert '--output "$evidence/toolchain-shadow-install.json"' in install
    # A failed check exits 3 in this same shell, before the record and before any later step.
    assert install[:check].endswith("if ! '${{ steps.python.outputs.python-path }}' -B batch-runner/")
    assert "exit 3" in install[check:install.index("ghcp_ahp_live_toolchain.py record")]
    later = task[SHADOW_STEP]["run"]
    assert 'evidence="$RUNNER_TEMP/ghcp-live/evidence"' in later
    assert '--output "$evidence/toolchain-shadow.json"' in later
    names = list(task)
    assert names.index(INSTALL_STEP) < names.index(SHADOW_STEP) < names.index(CONTROLLER_STEP)


def test_the_checkout_git_metadata_is_gone_before_the_unpinned_install(tmp_path):
    """actions/checkout@fbc6f399's post step runs even after exit 3 (post-if defaults to always()) and
    looks up git on PATH (dist/index.js:1066), where /usr/local/sbin comes first, unless
    .git/config is missing (dist/index.js:1523-1532). So .git goes right after the checkout."""
    task = load()["jobs"]["task"]["steps"]
    names = [step.get("name") or step.get("uses") for step in task]
    checkouts = [index for index, step in enumerate(task) if str(step.get("uses", "")).startswith("actions/checkout@")]
    assert checkouts == [names.index(CHECKOUT)]
    assert task[checkouts[0]]["with"] == {"persist-credentials": "false"}
    drop = names.index(DROP_GIT_STEP)
    assert drop == checkouts[0] + 1 and drop < names.index(INSTALL_STEP)
    command = task[drop]["run"]
    assert '/usr/bin/rm -rf -- "$GITHUB_WORKSPACE/.git"' in command and "exit 2" in command
    # The step itself, under the job's own shell, in a workspace with a checkout's .git/config.
    workspace = tmp_path / "workspace"
    (workspace / ".git").mkdir(parents=True)
    (workspace / ".git" / "config").write_text("[core]\n")
    (workspace / "batch-runner").mkdir()
    script = tmp_path / "step.sh"
    script.write_text(command)
    shell = TASK_SHELL.replace(" {0}", "").split()
    result = subprocess.run([*shell, str(script)], env={"PATH": "/usr/bin:/bin", "GITHUB_WORKSPACE": str(workspace)},
                            capture_output=True, text=True, check=False)
    assert result.returncode == 0, result.stderr
    # checkout's cleanup(): `if (!fileExistsSync(path.join(repositoryPath, '.git', 'config'))) return;`
    assert not (workspace / ".git" / "config").exists() and not (workspace / ".git").exists()
    assert (workspace / "batch-runner").is_dir()
    # No later step runs git by any name.
    for step in task[drop + 1:]:
        assert not re.search(r"(?:^|[\s|;&(`])(?:[\w./-]*/)?git(?:\s|$)", step.get("run", ""), re.M), step.get("name")


def test_after_the_install_only_the_artifact_actions_run_and_setup_python_has_no_cache():
    """The only post steps left after the install: checkout (no .git), setup-python (acts only
    with a cache input) and the node-only artifact actions."""
    task = load()["jobs"]["task"]["steps"]
    install = [step.get("name") for step in task].index(INSTALL_STEP)
    after = [step["uses"].split("@", 1)[0] for step in task[install:] if "uses" in step]
    assert after and set(after) == {"actions/download-artifact", "actions/upload-artifact"}
    for job in load()["jobs"].values():
        for step in job["steps"]:
            if str(step.get("uses", "")).startswith("actions/setup-python@"):
                assert set(step["with"]) == {"python-version"}
                assert "cache" not in step["with"] and "cache-dependency-path" not in step["with"]


def _fake_python(tmp_path, directory):
    """Stands in for the setup-python path: runs the toolchain CLI on ``directory`` only."""
    program = tmp_path / "fake_python.py"
    program.write_text(
        "import sys\nsys.path.insert(0, %r)\nimport ghcp_ahp_live_toolchain as t\n"
        "t.SHADOW_DIRECTORIES = (%r,)\nt.shadow_snapshot.__defaults__ = ((%r,), t.SENSITIVE_NAMES)\n"
        "raise SystemExit(t.main(sys.argv[3:]))\n" % (str(ROOT / "batch-runner"), str(directory), str(directory)))
    fake = tmp_path / "fake-python"
    fake.write_text('#!/usr/bin/bash\nexec "%s" -I -B "%s" "$@"\n' % (sys.executable, program))
    fake.chmod(0o755)
    return fake


def test_a_failed_shadow_check_deletes_the_flagged_paths_before_exit_3(tmp_path):
    task = steps("task")
    for name in (INSTALL_STEP, SHADOW_STEP):
        text = task[name]["run"]
        check = text.index("ghcp_ahp_live_toolchain.py shadow-check")
        end = text.index("exit 3", check)
        branch = text[check:end]
        assert "ghcp_ahp_live_toolchain.py shadow-flagged" in branch, name
        assert '/usr/bin/sudo /usr/bin/rm -rf -- "$flagged" || true' in branch, name
    # The later step itself, with the toolchain pointed at a temporary directory and no sudo.
    directory = tmp_path / "usr-local-sbin"
    directory.mkdir()
    (directory / "node").write_text("#!/bin/sh\n")
    fake = _fake_python(tmp_path, directory)
    evidence = tmp_path / "ghcp-live" / "evidence"
    evidence.mkdir(parents=True)
    env = {"PATH": "/usr/bin:/bin", "RUNNER_TEMP": str(tmp_path)}
    snapshot = subprocess.run([str(fake), "-B", "x", "shadow-snapshot", "--output",
                               str(evidence / "toolchain-shadow-before.json")], env=env, check=False)
    assert snapshot.returncode == 0
    (directory / "git").write_text("#!/bin/sh\n")
    (directory / "pygmentize").write_text("#!/bin/sh\n")
    command = task[SHADOW_STEP]["run"].replace("'${{ steps.python.outputs.python-path }}'", str(fake)).replace(
        "/usr/bin/sudo ", "")
    assert "${{" not in command
    script = tmp_path / "step.sh"
    script.write_text(command)
    shell = TASK_SHELL.replace(" {0}", "").split()
    result = subprocess.run([*shell, str(script)], env=env, cwd=ROOT, capture_output=True, text=True, check=False)
    assert result.returncode == 3, result.stderr
    assert not (directory / "git").exists()
    assert (directory / "node").exists() and (directory / "pygmentize").exists()
    import json
    receipt = json.loads((evidence / "toolchain-shadow.json").read_text())
    assert receipt["reason_codes"] == ["live_toolchain_shadowed_command:" + str(directory / "git")]


LO_DIAG_STEP = "Record the LibreOffice sandbox diagnostics (rehearsal only; never fails the job)"
STRACE_STEP = "Install strace for the rehearsal diagnostics (rehearsal only)"
APT_STEP = "Install LibreOffice, fonts and system libraries for the agent"
SNAPSHOT_STEP = "Snapshot the sensitive command names in /usr/local before the unpinned install"
RESTORE_STEP = "Restore only this job's AppArmor profile or original userns sysctl"
PROBE_STEP = "Probe the toolchain inside the pinned codex sandbox with the host's permissions"


def test_lo_diag_step_rehearsal_only_after_controller_before_restore():
    task = load()["jobs"]["task"]["steps"]
    names = [step.get("name") for step in task]
    step = task[names.index(LO_DIAG_STEP)]
    assert step["if"] == ("${{ !cancelled() && inputs.mode == 'rehearsal' "
                          "&& steps.runner-userns.outcome == 'success' }}")
    # After the controller, before the restore, so the bwrap userns permission still holds.
    assert names.index(CONTROLLER_STEP) + 1 == names.index(LO_DIAG_STEP) == names.index(RESTORE_STEP) - 1
    assert set(step) == {"name", "if", "env", "run"}
    assert step["env"] == {"GHCP_LIVE_JOB_STARTED": "${{ steps.job-start.outputs.epoch }}",
                           "TASK_ID": "${{ matrix.task_id }}"}
    run = step["run"]
    assert "secrets." not in str(step) and "sudo" not in run and "uses" not in step
    assert "'${{ steps.python.outputs.python-path }}' -B \"$GITHUB_WORKSPACE/batch-runner/ghcp_ahp_live_lo_diag.py\" " \
           "measure" in run
    # The verb is measure and the mode the literal choice input, never an environment value.
    assert "--mode '${{ inputs.mode }}'" in run and '--mode "$' not in run and "--mode paid" not in run
    assert "ghcp_ahp_live.py" not in run and "toolchain-probe.json" not in run
    assert '--prepared "$RUNNER_TEMP/ghcp-live/prepared" --evidence "$RUNNER_TEMP/ghcp-live/evidence"' in run
    # Under bash -eo pipefail every fallible command sits in an if or elif, so the step cannot fail.
    assert 'elif ! /usr/bin/timeout --signal=TERM --kill-after=10s "${left}s" \\\n' in run
    assert "if (( left < 90 )); then" in run


def _diag_step_script(tmp_path, name, python_body):
    fake = tmp_path / f"{name}-python"
    fake.write_text("#!/usr/bin/bash\n" + python_body)
    fake.chmod(0o755)
    run = steps("task")[LO_DIAG_STEP]["run"]
    command = run.replace("'${{ steps.python.outputs.python-path }}'", str(fake)).replace(
        "'${{ inputs.mode }}'", "'rehearsal'")
    assert "${{" not in command
    script = tmp_path / f"{name}-step.sh"
    script.write_text(command)
    return script


def test_the_lo_diag_step_never_fails_the_job(tmp_path):
    """The step itself, under the job's own shell, with a stand-in for the module."""
    if not (Path("/usr/bin/date").exists() and Path("/usr/bin/timeout").exists()):
        import pytest
        pytest.skip("needs /usr/bin/date and /usr/bin/timeout")
    shell = TASK_SHELL.replace(" {0}", "").split()
    now = int(subprocess.run(["/usr/bin/date", "+%s"], capture_output=True, text=True, check=True).stdout)
    env = {"PATH": "/usr/bin:/bin", "RUNNER_TEMP": str(tmp_path), "GITHUB_WORKSPACE": str(ROOT), "TASK_ID": "t1",
           "GHCP_LIVE_JOB_STARTED": str(now)}
    log = tmp_path / "args.txt"
    ok = _diag_step_script(tmp_path, "ok", 'printf "%s\\n" "$@" > ' + str(log) + "\nexit 0\n")
    result = subprocess.run([*shell, str(ok)], env=env, capture_output=True, text=True, check=False)
    assert result.returncode == 0, result.stderr
    args = log.read_text().splitlines()
    assert args[:3] == ["-B", str(ROOT / "batch-runner/ghcp_ahp_live_lo_diag.py"), "measure"]
    assert args[3:] == ["--mode", "rehearsal", "--task-id", "t1", "--job-started", str(now),
                        "--prepared", str(tmp_path / "ghcp-live/prepared"),
                        "--evidence", str(tmp_path / "ghcp-live/evidence")]
    failing = _diag_step_script(tmp_path, "failing", "exit 3\n")
    result = subprocess.run([*shell, str(failing)], env=env, capture_output=True, text=True, check=False)
    assert result.returncode == 0 and "::warning::LibreOffice diagnostics ended early" in result.stdout
    late = dict(env, GHCP_LIVE_JOB_STARTED=str(now - 3600 + 420 + 60))
    log.unlink()
    result = subprocess.run([*shell, str(ok)], env=late, capture_output=True, text=True, check=False)
    assert result.returncode == 0 and "::notice::LibreOffice diagnostics skipped" in result.stdout
    assert not log.exists()


def test_strace_step_rehearsal_only_between_apt_and_snapshot():
    task = load()["jobs"]["task"]["steps"]
    names = [step.get("name") for step in task]
    step = task[names.index(STRACE_STEP)]
    assert step["if"] == "${{ inputs.mode == 'rehearsal' }}"
    assert names.index(APT_STEP) + 1 == names.index(STRACE_STEP) == names.index(SNAPSHOT_STEP) - 1
    assert set(step) == {"name", "if", "run"}
    assert step["run"] == (
        "if ! /usr/bin/sudo /usr/bin/timeout 60 /usr/bin/apt-get -o DPkg::Lock::Timeout=30 install -y "
        "--no-install-recommends strace; then\n"
        '  echo "::warning::strace not installed; the strace arms record strace_missing"\n'
        "fi\n")
    installed = step["run"].split("--no-install-recommends", 1)[1].split(";", 1)[0].split()
    assert installed == ["strace"]
    # The agent's package set stays batch-run.yml's: the apt step itself does not name strace.
    assert "strace" not in task[names.index(APT_STEP)]["run"]


OFFLINE_STEP = "Refuse unknown inputs and a paid run outside main or attempt 1"
PRESEED_STEP = "Preseed and verify the pinned agent host server 1.148.0 beside the pinned 1.144.0 CLI"
PREPARE_STEP = "Prepare only the unchanged pinned vendor release and SDK, no overlay"


def test_the_offline_refusal_names_network():
    step = steps("offline")[OFFLINE_STEP]
    assert step["env"] == {"MODE": "${{ inputs.mode }}", "CATALOG": "${{ inputs.catalog }}",
                           "NETWORK": "${{ inputs.network }}"}
    assert '[[ "$NETWORK" != disabled && "$NETWORK" != enabled ]]' in step["run"]
    if not Path("/usr/bin/bash").exists():
        import pytest
        pytest.skip("needs /usr/bin/bash")
    base = {"PATH": "/usr/bin:/bin", "MODE": "rehearsal", "CATALOG": "bundled", "GITHUB_REF": "refs/heads/main",
            "GITHUB_RUN_ATTEMPT": "1"}
    for network in live.NETWORKS:
        done = subprocess.run(["/usr/bin/bash", "-c", step["run"]], env={**base, "NETWORK": network},
                              capture_output=True, text=True, check=False)
        assert done.returncode == 0, (network, done.stdout)
    for network in ("", "on", "Enabled", "disabled ", "true"):
        done = subprocess.run(["/usr/bin/bash", "-c", step["run"]], env={**base, "NETWORK": network},
                              capture_output=True, text=True, check=False)
        assert done.returncode == 2 and "::error::Unknown mode, catalog or network." in done.stdout, network


def test_the_network_literal_reaches_the_probe_and_the_controller():
    task = steps("task")
    for name in (PROBE_STEP, CONTROLLER_STEP):
        run = task[name]["run"]
        assert run.count("--network '${{ inputs.network }}'") == 1 and '--network "$' not in run, name
    using = sorted(step.get("name") for job in load()["jobs"].values() for step in job["steps"]
                   if "inputs.network" in str(step))
    assert using == sorted([OFFLINE_STEP, PROBE_STEP, CONTROLLER_STEP])
    assert "--network" not in task[CONTROLLER_STEP]["run"].split("--preserve-env=", 1)[1].split()[0]


def test_the_mode_literal_reaches_the_probe():
    run = steps("task")[PROBE_STEP]["run"]
    assert run.count("--mode '${{ inputs.mode }}'") == 1
    assert '--mode "$' not in run and "--mode paid" not in run and "--mode rehearsal" not in run


def test_host_pin_step_runs_between_prepare_and_userns_in_every_mode():
    import ghcp_ahp_live_host_pin as host_pin
    task = load()["jobs"]["task"]["steps"]
    names = [step.get("name") for step in task]
    index = names.index(PRESEED_STEP)
    step = task[index]
    assert names.count(PRESEED_STEP) == 1 and names[index - 1] == PREPARE_STEP
    assert task[index + 1].get("id") == "runner-userns"
    assert set(step) == {"name", "run"}  # No if: rehearsal and paid both preseed; no env, no secret.
    assert "secrets." not in str(step) and "sudo" not in step["run"]
    assert step["run"] == (
        "set -euo pipefail\n"
        "umask 077\n"
        f"/usr/bin/timeout --signal=TERM --kill-after=10s {host_pin.PRESEED_SECONDS}s \\\n"
        "  '${{ steps.python.outputs.python-path }}' -B batch-runner/ghcp_ahp_live_host_pin.py preseed \\\n"
        '    --prepared "$RUNNER_TEMP/ghcp-live/prepared" \\\n'
        '    --evidence "$RUNNER_TEMP/ghcp-live/evidence"\n')
    assert "240s" in step["run"] and host_pin.PRESEED_SECONDS == 240
    # Before the probe and the controller, which both start the prepared tree.
    assert index < names.index(PROBE_STEP) < names.index(CONTROLLER_STEP)


def test_paid_jobs_never_run_the_diagnostics_steps():
    found = []
    for job_name, job in load()["jobs"].items():
        for step in job["steps"]:
            text = step.get("run", "")
            if "lo_diag" in text or "strace" in text:
                found.append(step["name"])
                condition = step["if"]
                assert "inputs.mode == 'rehearsal'" in condition and "||" not in condition, step["name"]
                assert "paid" not in condition
    assert found == [STRACE_STEP, LO_DIAG_STEP]
    # The probe step runs in every mode; it gains only the literal network and mode inputs, and with
    # --mode paid it never runs the A/B arm (ghcp_ahp_live_toolchain.run_probe).
    probe = steps("task")[PROBE_STEP]
    assert "if" not in probe and probe["run"] == (
        "set -euo pipefail\n"
        "umask 077\n"
        "/usr/bin/timeout --signal=TERM --kill-after=10s 300s \\\n"
        "  '${{ steps.python.outputs.python-path }}' -B batch-runner/ghcp_ahp_live_toolchain.py probe \\\n"
        "    --network '${{ inputs.network }}' --mode '${{ inputs.mode }}' \\\n"
        '    --prepared "$RUNNER_TEMP/ghcp-live/prepared" \\\n'
        '    --output "$RUNNER_TEMP/ghcp-live/evidence/toolchain-probe.json"\n')
    assert "lo_diag" not in probe["run"] and "strace" not in probe["run"]
