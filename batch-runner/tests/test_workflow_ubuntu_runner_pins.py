"""Pin hosted Ubuntu without changing workflow behavior or historical seals."""

import hashlib
from pathlib import Path
import re

import pytest
import yaml


ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github/workflows"
# Before/after bytes at main 7c1f4c94067485be3170612258639d739d07d585.
# Every historical value remains checked; only these job runner lines differ.
RUNNER_PINS = {
    "agentic-v2-stage-a-probe.yml": (
        "59e5789b36ad130fea25e5d83db10497f5a91ba0d50de7ecef464fdcf275992d",
        "68d31832a47d126215d07705e24afb32ccf3ab1902ecd199fac5d32dfdfff1b4",
        ("free", "paid"),
    ),
    "agentic-v2-stage-run.yml": (
        "f02579edfa09ee9d3e9576cff25510c27f86bb1a9498f311f0bafd9ff4261ae1",
        "4ef1cea1b561d686480a9b2dadc737655bcd3a68e5ed1f39b9e70aaff22dafd2",
        ("free", "paid", "collect", "comparison-admission"),
    ),
    "backend-tests.yml": (
        "75e6db775426a8470d2757f2ae62fafc2a806f0f2684ed59925480956ad3ac65",
        "9ec98746110499a2f199e1322a8568effcd7c8b174e04b35661420e64a06af51",
        ("pytest", "comparison-contracts", "pilot-contracts", "budget-readout-contracts",
         "pilot-preflight-contracts", "pilot-external-receipt-contracts",
         "pilot-external-publication-contracts", "wire-contracts", "native-host-contracts"),
    ),
    "batch-run.yml": (
        "06519bc2abb0f69fe688cd864dadb536e907a433e2726c5bf60c1115c5c220bb",
        "a7b65f7d8f167cc0b13c940b90b84334dcfed876608696baedccf0a7b414a9cd",
        ("inspect-mode", "reject-agentic", "reject-unconfirmed-codex", "batch-run", "comparison-admission"),
    ),
    "build-sandbox-image.yml": (
        "8c79b85f0c692d3a5c5897bd8f2eafb82af44412687b31982cb00d4c5e6ab043",
        "234c1b269b582425f7b4f344f6dffb8a89f5ad0503afae256f359726597e9d16",
        ("build-sandbox-image", "hosted-containment-measurement"),
    ),
    "execution-envelope-preflight.yml": (
        "62cc8887244fe1cc7a7643c512a65b3b23f95d4f429bd1e2f15d9117b6672c49",
        "25cd47ce3b63bc38d0eea51f6c4e4c5eb519a7fe4c21557ec318086841d68dd7",
        ("advance-check",),
    ),
    "grader-hash-freeze.yml": (
        "306e59b7e97fabcfc78a4bee75f41ad0bd1342a3a4b727caf06d6c8dcd85ea0f",
        "2161be71ce5c24f5c0afcd09efcf1c1e3964d844c3ad916d5f6e420fb1e1ac7c",
        ("freeze-check",),
    ),
}
# batch-run.yml changed once more after the runner pins: the wait for a result
# PR's dispatched checks moved out of the batch job into its own job,
# result-pr-checks (owner decision 2026-11-14). Its bytes are reconstructed in
# two exact steps, that move first, then the runner lines, so every historical
# hash above is still checked.
RESULT_PR_JOB_PIN = (
    "a7b65f7d8f167cc0b13c940b90b84334dcfed876608696baedccf0a7b414a9cd",  # runner pins only
    "5f41e8ff0941a516a6f4ae9f46438687268ee94622a6adf37782200e797c9992",  # plus result-pr-checks
)
OUTPUTS = (
    "    # Read by result-pr-checks below. Both stay empty unless the last leg\n"
    "    # opened a result PR and dispatched its checks.\n"
    "    outputs:\n"
    "      result_pr_number: ${{ steps.dispatch_checks.outputs.pr_number }}\n"
    "      result_pr_head_sha: ${{ steps.dispatch_checks.outputs.pr_head_sha }}\n"
)
DISPATCH_ADDED = (
    ("      - name: Dispatch exact result PR validation\n        id: dispatch_checks\n",
     "      - name: Dispatch exact result PR validation\n"),
    ("          PR_BRANCH: ${{ steps.cpr.outputs.pull-request-branch }}\n"
     "          PR_NUMBER: ${{ steps.cpr.outputs.pull-request-number }}\n"
     "          PR_HEAD_SHA: ${{ steps.cpr.outputs.pull-request-head-sha }}\n"
     "        run: |\n",
     "          PR_BRANCH: ${{ steps.cpr.outputs.pull-request-branch }}\n"
     "          PR_HEAD_SHA: ${{ steps.cpr.outputs.pull-request-head-sha }}\n"
     "        run: |\n"),
    ("            --raw-field expected_sha=\"$PR_HEAD_SHA\"\n"
     "          # Handed to result-pr-checks, which waits for both in its own job.\n"
     "          echo \"pr_number=$PR_NUMBER\" >> \"$GITHUB_OUTPUT\"\n"
     "          echo \"pr_head_sha=$PR_HEAD_SHA\" >> \"$GITHUB_OUTPUT\"\n",
     "            --raw-field expected_sha=\"$PR_HEAD_SHA\"\n"),
)
JOB_START = "  # Waits for the result PR's dispatched checks in a job of its own. Inside the\n"
JOB_STEPS = "    steps:\n"
NEXT_JOB = "  comparison-admission:\n"
STEP_ENV = (
    ("        env:\n"
     "          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n"
     "          PR_NUMBER: ${{ needs.batch-run.outputs.result_pr_number }}\n"
     "          PR_HEAD_SHA: ${{ needs.batch-run.outputs.result_pr_head_sha }}\n"
     "          REQUIRED_WORKFLOWS: 'backend-tests.yml deploy.yml'\n"
     "          # Backend Tests' slowest job takes 34 to 49 minutes once it starts\n"
     "          # (median 43); 110 minutes leaves room for the queue.\n"
     "          WAIT_SECONDS: '6600'\n"),
    ("        if: success() && inputs.dry_run != true && steps.check_relay.outputs.needs_relay == 'false' && steps.step2a.outcome == 'success'\n"
     "        env:\n"
     "          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n"
     "          PR_NUMBER: ${{ steps.cpr.outputs.pull-request-number }}\n"
     "          PR_HEAD_SHA: ${{ steps.cpr.outputs.pull-request-head-sha }}\n"
     "          REQUIRED_WORKFLOWS: 'backend-tests.yml deploy.yml'\n"
     "          WAIT_SECONDS: '1800'\n"),
)
SUMMARY = "      # ── Summary step ──\n"


def restore_pre_result_pr_job_bytes(data):
    """Undo exactly the result-pr-checks move, requiring both complete hashes."""
    before_hash, after_hash = RESULT_PR_JOB_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    text = data.decode("utf-8")
    assert text.count(OUTPUTS) == 1
    text = text.replace(OUTPUTS, "")
    for new, old in DISPATCH_ADDED:
        assert text.count(new) == 1
        text = text.replace(new, old)
    start, end = text.index(JOB_START), text.index(NEXT_JOB)
    job = text[start:end]
    text = text[:start] + text[end:]
    assert job.count(JOB_STEPS) == 1 and job.endswith("\n\n")
    step = job.split(JOB_STEPS, 1)[1][:-1]
    new_env, old_env = STEP_ENV
    assert step.count(new_env) == 1
    step = step.replace(new_env, old_env)
    assert text.count(SUMMARY) == 1
    text = text.replace(SUMMARY, step + SUMMARY)
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


# batch-run.yml changed a third time: the batch job now refuses a runner outside
# Azure at its first step and placement-reroll sends the same dispatch again
# (owner decision 2026-11-19). Undone in one exact step before the two above, so
# every historical hash is still checked.
PLACEMENT_GUARD_PIN = (
    "5f41e8ff0941a516a6f4ae9f46438687268ee94622a6adf37782200e797c9992",  # plus result-pr-checks
    "c10622a6ffcdc2fd676aa27de3d6ea85a9cc27308f85ed0a47a26185e534842e",  # plus the placement guard
)
# A successor to #810, not a replacement for its historical byte contract.
COMPARISON_INPUT_PROJECTION_PIN = (
    PLACEMENT_GUARD_PIN[1],
    "149d60e571ddbc6aae79ea78c76313a421e3805d1bbcf72e0d830253d377d718",
)
COMPARISON_INPUT_PROJECTION = '''          # Placement retries belong to ordinary batches, not this comparison.
          # Remove only the default counter; keep every old input and its type.
          COMPARISON_INPUTS="$(python3 -I - <<'PY'
          import json
          import os

          def unique_object(pairs):
              result = {}
              for key, value in pairs:
                  if key in result:
                      raise ValueError("duplicate comparison input")
                  result[key] = value
              return result

          values = json.loads(os.environ["COMPARISON_INPUTS"], object_pairs_hook=unique_object)
          if type(values) is not dict:
              raise SystemExit("comparison_placement_attempt_refused")
          placement = values.pop("placement_attempt", None)
          if not ((type(placement) is int and placement == 1) or
                  (type(placement) is str and placement == "1")):
              raise SystemExit("comparison_placement_attempt_refused")
          print(json.dumps(values, allow_nan=False))
          PY
          )"
'''


# batch-run.yml changed a fifth time (owner decision 2026-12-23): gpt-6.2-astra
# solves on a second Azure address. One step hands it out and the two steps that
# serve the solve source it; nothing else moved. Undone first, so every hash
# above is still checked.
SECOND_SOLVE_ADDRESS_PIN = (
    COMPARISON_INPUT_PROJECTION_PIN[1],
    "b269bb06b833c9be83c28af356173c1ee05afc7b03062884cae26597db221851",
)
SECOND_SOLVE_ADDRESS_STEP = r'''      # gpt-6.2-astra is deployed on a second Azure resource only. A run
      # registered for it (sol_batch_controls.SOLVE_ADDRESS_BY_MODEL) solves
      # there and every other run on the first address. No dispatch input
      # decides: this step refuses a run whose registration does not name the
      # second address. It writes solve-address.env, and only the two steps that
      # serve the solve source it, the checkpoint check and step 2a. So the
      # narrative and everything after it keep the first address, and so do the
      # two route checks, which call no endpoint. Every other run skips this
      # step and has no such file: none of its environments changes.
      # contains(), because step 2 strips the spaces around a model name.
      - name: Put the solve on its registered second address
        if: contains(steps.read_config.outputs.condition_a_deployment, 'gpt-6.2-astra')
        env:
          FOUNDRY_ENDPOINT_EASTUS: ${{ secrets.FOUNDRY_ENDPOINT_EASTUS }}
        run: |
          set -euo pipefail
          cd batch-runner
          python3 scripts/solve_address.py "experiments/${EXPERIMENT_YAML_INPUT}.yaml" \
            --env-file "$RUNNER_TEMP/solve-address.env"

'''
SECOND_SOLVE_ADDRESS_SOURCED = {
    "Validate restored checkpoint identity": r'''          # Only a run whose solve is on the second address has this file.
          if [[ -f "$RUNNER_TEMP/solve-address.env" ]]; then source "$RUNNER_TEMP/solve-address.env"; fi
''',
    "Step 2a: Run inference (condition_a)": r'''          # Only a run whose solve is on the second address has this file. It is
          # gone before Codex starts, because the agent can read this folder.
          if [[ -f "$RUNNER_TEMP/solve-address.env" ]]; then
            source "$RUNNER_TEMP/solve-address.env"
            rm "$RUNNER_TEMP/solve-address.env" || exit 1
          fi
''',
}


# batch-run.yml changed a sixth time (2026-12-25): the answer key is closed while
# a model works. Three steps around step 2a, one line in it, one refused kind of
# mode, a cache of its own for the checkpoint upload, the repository's name for the
# command that starts the next leg, and one step that keeps the answers if the key
# stays closed; nothing else moved. Undone first, so every hash above is still
# checked. The added blocks are cut whole, and the hash decides whether what is
# left is the file as it was.
ANSWER_KEY_LOCK_PIN = (
    SECOND_SOLVE_ADDRESS_PIN[1],
    "d0ce0a7dcb349444684210208b2543eb88fac1eecd0d194bc5eb83a4aeaf2390",
)
ANSWER_KEY_LOCK_CUTS = (
    ("  reject-exposed-key:\n", "  batch-run:\n    needs: inspect-mode\n"),
    ("      # ── Answer key: closed before the first model call, put back after it ──\n",
     "      - name: 'Step 2a: Run inference (condition_a)'\n"),
    ("      # Whatever happened above, a refusal, a crash or a cancelled run included.\n",
     "      # ── Check if relay is needed (exit code 42 = pending tasks) ──\n"),
    ("          # The answer key lies on this workflow's disk (the checklists, what\n",
     "          File.open(ENV.fetch('GITHUB_OUTPUT'), 'a') do |output|\n"),
    ("      # Only when the key could not be put back. The step below then stops at the\n",
     "      # ── Upload artifacts ──\n"),
)
ANSWER_KEY_LOCK_ADDED = (
    "      key_exposed: ${{ steps.mode.outputs.key_exposed }}\n",
    '            output.puts("key_exposed=#{key_exposed}")\n',
    " && needs.inspect-mode.outputs.key_exposed != 'true'",
    "          # This job's probe passed and every closed place is still closed.\n"
    "          python3 solver_key_lock.py require || exit 1\n",
    "          # Not ~/.cache/huggingface: it is closed if the key could not be put back.\n"
    "          HF_HOME: ${{ runner.temp }}/checkpoint-hub\n",
    "          # Without this gh asks git, and .git is closed if the key could not be put back.\n"
    "          GH_REPO: ${{ github.repository }}\n",
)


def restore_pre_answer_key_lock_bytes(data):
    """Undo exactly the answer key's lock, requiring both complete hashes."""
    before_hash, after_hash = ANSWER_KEY_LOCK_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    text = data.decode("utf-8")
    for start_marker, end_marker in ANSWER_KEY_LOCK_CUTS:
        assert text.count(start_marker) == 1
        start = text.index(start_marker)
        text = text[:start] + text[text.index(end_marker, start):]
    for addition in ANSWER_KEY_LOCK_ADDED:
        assert text.count(addition) == 1
        text = text.replace(addition, "")
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


def restore_pre_second_solve_address_bytes(data):
    """Undo exactly the second solve address, requiring both complete hashes."""
    if hashlib.sha256(data).hexdigest() == ANSWER_KEY_LOCK_PIN[1]:
        data = restore_pre_answer_key_lock_bytes(data)
    before_hash, after_hash = SECOND_SOLVE_ADDRESS_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    text = data.decode("utf-8")
    for addition in (SECOND_SOLVE_ADDRESS_STEP, *SECOND_SOLVE_ADDRESS_SOURCED.values()):
        assert text.count(addition) == 1
        text = text.replace(addition, "")
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


def restore_pre_comparison_input_projection_bytes(data):
    """Undo only the exact comparison adapter, preserving the #810 seal."""
    if hashlib.sha256(data).hexdigest() in (SECOND_SOLVE_ADDRESS_PIN[1], ANSWER_KEY_LOCK_PIN[1]):
        data = restore_pre_second_solve_address_bytes(data)
    before_hash, after_hash = COMPARISON_INPUT_PROJECTION_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    addition = COMPARISON_INPUT_PROJECTION.encode("utf-8")
    assert data.count(addition) == 1
    restored = data.replace(addition, b"", 1)
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


# Cut whole: the new job, up to the result-pr-checks comment, and the guard
# step, up to the checkout that used to be the batch job's first step.
PLACEMENT_CUTS = (
    ("  # Sends the dispatch again when batch-run refused its runner for being\n", JOB_START),
    ("      # GitHub now places ubuntu-24.04 jobs on AWS as well as on Azure\n",
     "      - name: Checkout\n"),
)
PLACEMENT_GUARDED = " && steps.placement.outcome == 'success'"
PLACEMENT_ADDED = (
    ("        default: ''\n"
     "      placement_attempt:\n"
     "        description: 'Internal, set by placement-reroll: which placement of this same dispatch this is, 1 to 20; it rises each time batch-run lands outside Azure and is sent again. Leave 1; each relay leg starts again at 1.'\n"
     "        required: false\n"
     "        type: number\n"
     "        default: 1\n"
     "\n"
     "permissions:\n",
     "        default: ''\n"
     "\n"
     "permissions:\n"),
    ("          # Raised only by placement-reroll below, once per placement outside\n"
     "          # Azure. Same shape as relay_run, its own ceiling.\n"
     "          PLACEMENT_ATTEMPT: ${{ inputs.placement_attempt }}\n", ""),
    ("          [[ \"$PLACEMENT_ATTEMPT\" =~ ^[1-9][0-9]?$ ]]\n"
     "          (( 10#$PLACEMENT_ATTEMPT <= 20 ))\n", ""),
    ("      # Read by placement-reroll below: azure, unknown or off-azure. Set by\n"
     "      # the first step, so it is there even when that step ends the job.\n"
     "      placement: ${{ steps.placement.outputs.verdict }}\n", ""),
    ("          # placement_attempt goes out as 1 rather than carried over: it counts\n"
     "          # the placements of one leg, and the next leg is a new request.\n", ""),
    ("            -f comparison_reviewed_source_sha=\"$COMPARISON_REVIEWED_SOURCE_SHA_INPUT\" \\\n"
     "            -f placement_attempt=1\n",
     "            -f comparison_reviewed_source_sha=\"$COMPARISON_REVIEWED_SOURCE_SHA_INPUT\"\n"),
)


def restore_pre_placement_guard_bytes(data):
    """Undo exactly the placement guard and its re-send job, requiring both hashes."""
    if hashlib.sha256(data).hexdigest() in (
        COMPARISON_INPUT_PROJECTION_PIN[1], SECOND_SOLVE_ADDRESS_PIN[1], ANSWER_KEY_LOCK_PIN[1],
    ):
        data = restore_pre_comparison_input_projection_bytes(data)
    before_hash, after_hash = PLACEMENT_GUARD_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    text = data.decode("utf-8")
    for start_marker, end_marker in PLACEMENT_CUTS:
        assert text.count(start_marker) == 1
        start = text.index(start_marker)
        text = text[:start] + text[text.index(end_marker, start):]
    assert text.count(PLACEMENT_GUARDED) == 3
    text = text.replace(PLACEMENT_GUARDED, "")
    for new, old in PLACEMENT_ADDED:
        assert text.count(new) == 1
        text = text.replace(new, old)
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


# backend-tests.yml changed first after the runner pins: #808's GHCP AHP contract
# files and the offline rehearsal moved out of the core `pytest` job into
# ghcp-ahp-contracts, so the core job keeps its 45-minute margin (pre-merge
# review SF-1, 2026-11-28). Undone in one exact step before the runner lines,
# so both runner-pin hashes above are still checked unchanged.
GHCP_AHP_JOB_PIN = (
    "9ec98746110499a2f199e1322a8568effcd7c8b174e04b35661420e64a06af51",  # runner pins only
    "8a33a01879a1cf9742502a4ce21ef2a1a3550e2797fdb7b03e6fe2052d8905bb",  # plus ghcp-ahp-contracts
)
GHCP_AHP_JOB_START = "\n  # #808's GHCP AHP contract files and the offline rehearsal add about 3\n"
GHCP_AHP_CORE_IGNORES = (
    " --ignore-glob='tests/test_time_budget_*.py'"
    " --ignore-glob='tests/test_ghcp_ahp_*.py' --ignore=tests/test_ghcp_sol_offline_rehearsal.py\n",
    " --ignore-glob='tests/test_time_budget_*.py'\n",
)
GHCP_AHP_COMMENTS = (
    ("      # GPT-5.4/GPT-5.6, budget-pilot, time-budget and GHCP AHP contracts run in their family jobs;\n"
     "      # no additional tests are deselected across the eleven jobs. The partition\n",
     "      # GPT-5.4/GPT-5.6, budget-pilot and time-budget contracts run in their family jobs;\n"
     "      # no additional tests are deselected across the ten jobs. The partition\n"),
    ("  # ceiling. `pytest` remains the core check; all eleven job verdicts must be\n",
     "  # ceiling. `pytest` remains the core check; all ten job verdicts must be\n"),
)


def restore_pre_ghcp_ahp_job_bytes(data):
    """Undo exactly the GHCP AHP family job and its core ignores, requiring both hashes."""
    before_hash, after_hash = GHCP_AHP_JOB_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    text = data.decode("utf-8")
    # The job is the file's last block; cut it whole, from its comment to EOF.
    assert text.count(GHCP_AHP_JOB_START) == 1
    start = text.index(GHCP_AHP_JOB_START)
    assert re.findall(r"^  ([A-Za-z0-9_-]+):$", text[start:], re.MULTILINE) == ["ghcp-ahp-contracts"]
    text = text[:start]
    for new, old in (GHCP_AHP_CORE_IGNORES, *GHCP_AHP_COMMENTS):
        assert text.count(new) == 1
        text = text.replace(new, old)
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


# backend-tests.yml changed again after the GHCP AHP job: the core job's
# slowest file, tests/test_step9_merge_shards.py (about 4.8 of its 27 test
# minutes on #808's run), moved into merge-shards-contracts, so a slower
# runner cannot push the core job past its 45 minutes (2026-11-28). Undone in
# one exact step before the GHCP AHP step, so every older hash is still checked.
STEP9_MERGE_JOB_PIN = (
    "8a33a01879a1cf9742502a4ce21ef2a1a3550e2797fdb7b03e6fe2052d8905bb",  # plus ghcp-ahp-contracts
    "73d5f636a17398d063d82075634f40ce4835f8dd546e70735d7f0905ef18e07c",  # plus merge-shards-contracts
)
STEP9_MERGE_JOB_START = "\n  # tests/test_step9_merge_shards.py took about 4.8 of the core job's 27 test\n"
STEP9_MERGE_CORE_IGNORE = (
    " --ignore=tests/test_ghcp_sol_offline_rehearsal.py --ignore=tests/test_step9_merge_shards.py\n",
    " --ignore=tests/test_ghcp_sol_offline_rehearsal.py\n",
)
STEP9_MERGE_COMMENTS = (
    ("      # GPT-5.4/GPT-5.6, budget-pilot, time-budget, GHCP AHP and step9 merge-shard contracts run in\n"
     "      # their family jobs; no additional tests are deselected across the twelve jobs. The partition\n",
     "      # GPT-5.4/GPT-5.6, budget-pilot, time-budget and GHCP AHP contracts run in their family jobs;\n"
     "      # no additional tests are deselected across the eleven jobs. The partition\n"),
    ("  # ceiling. `pytest` remains the core check; all twelve job verdicts must be\n",
     "  # ceiling. `pytest` remains the core check; all eleven job verdicts must be\n"),
)


def restore_pre_step9_merge_job_bytes(data):
    """Undo exactly the step9 merge-shard job and its core ignore, requiring both hashes."""
    before_hash, after_hash = STEP9_MERGE_JOB_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    text = data.decode("utf-8")
    # The job is the file's last block; cut it whole, from its comment to EOF.
    assert text.count(STEP9_MERGE_JOB_START) == 1
    start = text.index(STEP9_MERGE_JOB_START)
    assert re.findall(r"^  ([A-Za-z0-9_-]+):$", text[start:], re.MULTILINE) == ["merge-shards-contracts"]
    text = text[:start]
    for new, old in (STEP9_MERGE_CORE_IGNORE, *STEP9_MERGE_COMMENTS):
        assert text.count(new) == 1
        text = text.replace(new, old)
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


# backend-tests.yml changed a third time after the runner pins: run 51738644579
# was cut at the core job's 45 minutes (2026-12-25), so the repo-root script
# step moved into repo-script-tests and two test families into
# retention-contracts and sol-astra-contracts. Undone in one exact step before
# the step9 step, so every older hash is still checked.
CORE_SPLIT_PIN = (
    "73d5f636a17398d063d82075634f40ce4835f8dd546e70735d7f0905ef18e07c",  # plus merge-shards-contracts
    "63c91ab8a22a010a89a1d19c9911ff96009323859b0ea6e623991ea415b0e5a0",  # plus the three core splits
)
CORE_SPLIT_JOBS = ("repo-script-tests", "retention-contracts", "sol-astra-contracts")
CORE_SPLIT_START = "\n  # The next three jobs were split off the core job after run 51738644579 was\n"
CORE_SPLIT_CORE_IGNORES = (
    " --ignore=tests/test_step9_merge_shards.py --ignore-glob='tests/test_codex_retention_*.py'"
    " --ignore-glob='tests/test_sol_*.py' --ignore-glob='tests/test_solver_*.py'"
    " --ignore-glob='tests/test_astra*.py'\n",
    " --ignore=tests/test_step9_merge_shards.py\n",
)
CORE_SPLIT_COMMENTS = (
    ("    #\n"
     "    # That happened on 2026-12-25: run 51738644579 was cut here at 45:00. The\n"
     "    # suite had grown; the machines had not changed. On machines of one speed,\n"
     "    # file by file, this whole job took 35 to 36 minutes on 16 December (runs\n"
     "    # 49746553717, 49887683854) and 43.7 to 44.5 on the 24th. The repo-root\n"
     "    # script tests, then a step of this job, went from 1 minute to 6.5, the\n"
     "    # core tests from 32-33 to about 35.5. GitHub's fast machines hide this:\n"
     "    # one took 29 minutes that same day. The number stayed; the last three jobs\n"
     "    # of this file were split off instead.\n",
     ""),
    ("      # GPT-5.4/GPT-5.6, budget-pilot, time-budget, GHCP AHP, step9 merge-shard, Codex retention and\n"
     "      # Sol/Astra tests run in their family jobs, and the repo-root script tests in repo-script-tests;\n"
     "      # no additional tests are deselected across the fifteen jobs. The partition\n",
     "      # GPT-5.4/GPT-5.6, budget-pilot, time-budget, GHCP AHP and step9 merge-shard contracts run in\n"
     "      # their family jobs; no additional tests are deselected across the twelve jobs. The partition\n"),
    ("  # ceiling. `pytest` remains the core check; all fifteen job verdicts must be\n",
     "  # ceiling. `pytest` remains the core check; all twelve job verdicts must be\n"),
)
# The script step moved whole, with its comment; only this sentence of it changed.
SCRIPT_STEP_START = "      # `scripts/__tests__/` holds Python tests for the repo-root `scripts/`\n"
SCRIPT_STEP_RUN = '        run: python -m pytest scripts/__tests__ -m "not integration" --tb=short -q -rs\n'
SCRIPT_STEP_COMMENT = (
    "      # tooling, and until 2026-09-02 nothing ran them: the core job changes into\n"
    "      # `batch-runner` first, and `npm test` wires only the `.mjs` files that\n",
    "      # tooling, and until now nothing ran them: the step above changes into\n"
    "      # `batch-runner` first, and `npm test` wires only the `.mjs` files that\n",
)
AFTER_CORE_JOB = "\n  # Separate read-only runners give each contract family its own 45-minute\n"


def restore_pre_core_split_bytes(data):
    """Undo exactly the three splits of 2026-12-25, requiring both complete hashes."""
    before_hash, after_hash = CORE_SPLIT_PIN
    assert hashlib.sha256(data).hexdigest() == after_hash
    text = data.decode("utf-8")
    # The jobs are the file's last three blocks; cut them whole, from their comment to EOF.
    assert text.count(CORE_SPLIT_START) == 1
    start = text.index(CORE_SPLIT_START)
    jobs = text[start:]
    assert tuple(re.findall(r"^  ([A-Za-z0-9_-]+):$", jobs, re.MULTILINE)) == CORE_SPLIT_JOBS
    text = text[:start]
    # The script step goes back to the end of the core job.
    assert jobs.count(SCRIPT_STEP_START) == jobs.count(SCRIPT_STEP_RUN) == 1
    step = jobs[jobs.index(SCRIPT_STEP_START):jobs.index(SCRIPT_STEP_RUN) + len(SCRIPT_STEP_RUN)]
    assert step.count(SCRIPT_STEP_COMMENT[0]) == 1 and text.count(AFTER_CORE_JOB) == 1
    text = text.replace(AFTER_CORE_JOB, "\n" + step.replace(*SCRIPT_STEP_COMMENT) + AFTER_CORE_JOB)
    for new, old in (CORE_SPLIT_CORE_IGNORES, *CORE_SPLIT_COMMENTS):
        assert text.count(new) == 1
        text = text.replace(new, old)
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == before_hash
    return restored


PREVIOUS_BATCH_RUNNER = (
    "${{ needs.inspect-mode.outputs.uses_codex_foundry == 'true' "
    "&& 'ubuntu-24.04' || 'ubuntu-latest' }}"
)


def restore_pre_ubuntu_2404_runner_bytes(name, data):
    """Undo exactly the approved runner lines, requiring both complete hashes."""
    if name == "backend-tests.yml" and hashlib.sha256(data).hexdigest() == CORE_SPLIT_PIN[1]:
        data = restore_pre_core_split_bytes(data)
    if name == "backend-tests.yml" and hashlib.sha256(data).hexdigest() == STEP9_MERGE_JOB_PIN[1]:
        data = restore_pre_step9_merge_job_bytes(data)
    if name == "backend-tests.yml" and hashlib.sha256(data).hexdigest() == GHCP_AHP_JOB_PIN[1]:
        data = restore_pre_ghcp_ahp_job_bytes(data)
    if name == "batch-run.yml" and hashlib.sha256(data).hexdigest() in (
        PLACEMENT_GUARD_PIN[1], COMPARISON_INPUT_PROJECTION_PIN[1], SECOND_SOLVE_ADDRESS_PIN[1],
        ANSWER_KEY_LOCK_PIN[1],
    ):
        data = restore_pre_placement_guard_bytes(data)
    if name == "batch-run.yml" and hashlib.sha256(data).hexdigest() == RESULT_PR_JOB_PIN[1]:
        data = restore_pre_result_pr_job_bytes(data)
    historical_hash, current_hash, changed_jobs = RUNNER_PINS[name]
    assert hashlib.sha256(data).hexdigest() == current_hash
    jobs = yaml.safe_load(data)["jobs"]
    assert all(jobs[job]["runs-on"] == "ubuntu-24.04" for job in changed_jobs)
    lines = data.decode("utf-8").splitlines(keepends=True)
    current_job = None
    restored = set()
    for index, line in enumerate(lines):
        match = re.fullmatch(r"  ([A-Za-z0-9_-]+):\n", line)
        if match:
            current_job = match[1]
        if current_job in changed_jobs and line.startswith("    runs-on:"):
            assert current_job not in restored
            assert line == "    runs-on: ubuntu-24.04\n"
            previous = (PREVIOUS_BATCH_RUNNER if name == "batch-run.yml" and current_job == "batch-run"
                        else "ubuntu-latest")
            lines[index] = f"    runs-on: {previous}\n"
            restored.add(current_job)
    assert restored == set(changed_jobs)
    historical = "".join(lines).encode("utf-8")
    assert hashlib.sha256(historical).hexdigest() == historical_hash
    return historical


@pytest.mark.parametrize("name", RUNNER_PINS)
def test_only_reviewed_runner_lines_change_and_historical_bytes_survive(name):
    current = (WORKFLOWS / name).read_bytes()
    historical = restore_pre_ubuntu_2404_runner_bytes(name, current)
    if name == "batch-run.yml":
        current = restore_pre_result_pr_job_bytes(restore_pre_placement_guard_bytes(current))
    if name == "backend-tests.yml":
        current = restore_pre_ghcp_ahp_job_bytes(restore_pre_step9_merge_job_bytes(
            restore_pre_core_split_bytes(current)))
    before = yaml.safe_load(historical)
    after = yaml.safe_load(current)
    for job in RUNNER_PINS[name][2]:
        before["jobs"][job]["runs-on"] = "ubuntu-24.04"
    assert before == after


@pytest.mark.parametrize("name", RUNNER_PINS)
@pytest.mark.parametrize("mutation", ["floating", "other_release", "extra_byte", "old_bytes"])
def test_runner_reconstruction_rejects_unreviewed_bytes(name, mutation):
    data = (WORKFLOWS / name).read_bytes()
    if mutation == "floating":
        data = data.replace(b"    runs-on: ubuntu-24.04\n", b"    runs-on: ubuntu-latest\n", 1)
    elif mutation == "other_release":
        data = data.replace(b"    runs-on: ubuntu-24.04\n", b"    runs-on: ubuntu-26.04\n", 1)
    elif mutation == "extra_byte":
        data += b"\n"
    else:
        data = restore_pre_ubuntu_2404_runner_bytes(name, data)
    with pytest.raises(AssertionError):
        restore_pre_ubuntu_2404_runner_bytes(name, data)


def _assert_versioned_hosted_runner(name, job_name, job):
    runner = job.get("runs-on")
    if "uses" in job:
        assert runner is None  # Reusable workflows choose their own runner.
    elif isinstance(runner, list):
        assert (name, job_name) == ("agentic-sandbox-preflight.yml", "model-free-preflight")
        assert runner == ["self-hosted", "linux", "x64", "agentic-sandbox"]
    elif runner == "${{ matrix.runner }}":
        assert (name, job_name) == ("codex-sandbox-host-survey.yml", "survey")
        matrix = job["strategy"]["matrix"]
        assert set(matrix) == {"include"}
        assert {entry["runner"] for entry in matrix["include"]} == {"ubuntu-22.04", "ubuntu-24.04"}
    else:
        assert isinstance(runner, str) and re.fullmatch(r"ubuntu-\d{2}\.\d{2}", runner)


def test_all_hosted_ubuntu_runners_are_versioned_including_matrix_entries():
    paths = sorted([*WORKFLOWS.glob("*.yml"), *WORKFLOWS.glob("*.yaml")])
    assert paths and sum(len(entry[2]) for entry in RUNNER_PINS.values()) == 24
    for path in paths:
        for job_name, job in yaml.safe_load(path.read_bytes())["jobs"].items():
            _assert_versioned_hosted_runner(path.name, job_name, job)


@pytest.mark.parametrize("runner", ["ubuntu", "ubuntu-latest", "linux", "${{ matrix.unknown }}"])
def test_floating_or_unresolved_hosted_runners_are_refused(runner):
    with pytest.raises(AssertionError):
        _assert_versioned_hosted_runner("new.yml", "new", {"runs-on": runner})


def test_python_pin_and_time_budget_control_runner_are_unchanged():
    jobs = yaml.safe_load((WORKFLOWS / "backend-tests.yml").read_bytes())["jobs"]
    assert jobs["time-budget-contracts"]["runs-on"] == "ubuntu-22.04"
    for job in jobs.values():
        setup = [step for step in job["steps"] if step.get("name") == "Setup Python"]
        assert len(setup) == 1 and setup[0]["with"]["python-version"] == "3.10.12"
    preflight = yaml.safe_load((WORKFLOWS / "execution-envelope-preflight.yml").read_bytes())
    setup = [step for step in preflight["jobs"]["advance-check"]["steps"]
             if step.get("name") == "Setup Python"]
    assert len(setup) == 1 and setup[0]["with"]["python-version"] == "3.10.12"


def test_the_result_pr_wait_is_the_only_change_after_the_runner_pins():
    current = restore_pre_placement_guard_bytes((WORKFLOWS / "batch-run.yml").read_bytes())
    pinned = restore_pre_result_pr_job_bytes(current)
    after, before = yaml.safe_load(current), yaml.safe_load(pinned)
    moved = after["jobs"].pop("result-pr-checks")["steps"]
    assert [step["name"] for step in moved] == ["Verify dispatched result PR checks"]
    del after["jobs"]["batch-run"]["outputs"]
    names = [step.get("name") for step in before["jobs"]["batch-run"]["steps"]]
    assert "Verify dispatched result PR checks" in names
    before["jobs"]["batch-run"]["steps"] = [
        step for step in before["jobs"]["batch-run"]["steps"] if step.get("name") != "Verify dispatched result PR checks"]
    for document in (after, before):
        (dispatch,) = [step for step in document["jobs"]["batch-run"]["steps"]
                       if step.get("name") == "Dispatch exact result PR validation"]
        dispatch.pop("id", None)
        dispatch["env"].pop("PR_NUMBER", None)
        dispatch["run"] = dispatch["run"].split("          # Handed to result-pr-checks")[0].split("# Handed to result-pr-checks")[0].rstrip("\n")
    assert after == before


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored"])
def test_the_result_pr_reconstruction_rejects_other_bytes(mutation):
    data = restore_pre_placement_guard_bytes((WORKFLOWS / "batch-run.yml").read_bytes())
    data = data + b"\n" if mutation == "extra_byte" else restore_pre_result_pr_job_bytes(data)
    with pytest.raises(AssertionError):
        restore_pre_result_pr_job_bytes(data)


def test_the_placement_guard_is_the_only_change_after_the_result_pr_job():
    current = restore_pre_comparison_input_projection_bytes((WORKFLOWS / "batch-run.yml").read_bytes())
    after = yaml.safe_load(current)
    before = yaml.safe_load(restore_pre_placement_guard_bytes(current))
    added = after[True]["workflow_dispatch"]["inputs"].pop("placement_attempt")
    assert {key: added[key] for key in ("required", "type", "default")} == {
        "required": False, "type": "number", "default": 1}
    reroll = after["jobs"].pop("placement-reroll")
    assert [step["name"] for step in reroll["steps"]] == ["Send the same dispatch again"]
    contract = after["jobs"]["inspect-mode"]["steps"][0]
    assert contract["env"].pop("PLACEMENT_ATTEMPT") == "${{ inputs.placement_attempt }}"
    check = '[[ "$PLACEMENT_ATTEMPT" =~ ^[1-9][0-9]?$ ]]\n(( 10#$PLACEMENT_ATTEMPT <= 20 ))\n'
    assert contract["run"].count(check) == 1
    contract["run"] = contract["run"].replace(check, "")
    batch = after["jobs"]["batch-run"]
    assert batch["outputs"].pop("placement") == "${{ steps.placement.outputs.verdict }}"
    guard = batch["steps"].pop(0)
    assert set(guard) == {"name", "id", "run"} and guard["id"] == "placement"
    guarded = [step for step in batch["steps"] if PLACEMENT_GUARDED in step.get("if", "")]
    assert [step["name"] for step in guarded] == [
        "Codex: preserve pre-call sandbox evidence", "Show summary", "Upload artifacts"]
    for step in guarded:
        step["if"] = step["if"].replace(PLACEMENT_GUARDED, "")
    (relay,) = [step for step in batch["steps"] if step.get("name") == "Retrigger relay run"]
    assert relay["run"].count(" \\\n  -f placement_attempt=1\n") == 1
    relay["run"] = relay["run"].replace(" \\\n  -f placement_attempt=1\n", "\n")
    assert after == before


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored"])
def test_the_placement_reconstruction_rejects_other_bytes(mutation):
    data = (WORKFLOWS / "batch-run.yml").read_bytes()
    data = data + b"\n" if mutation == "extra_byte" else restore_pre_placement_guard_bytes(data)
    with pytest.raises(AssertionError):
        restore_pre_placement_guard_bytes(data)


def test_the_ghcp_ahp_job_is_the_only_backend_change_after_the_runner_pins():
    current = restore_pre_step9_merge_job_bytes(
        restore_pre_core_split_bytes((WORKFLOWS / "backend-tests.yml").read_bytes()))
    after = yaml.safe_load(current)
    before = yaml.safe_load(restore_pre_ghcp_ahp_job_bytes(current))
    moved = after["jobs"].pop("ghcp-ahp-contracts")
    assert moved["runs-on"] == "ubuntu-24.04" and moved["timeout-minutes"] == 45
    assert [step["name"] for step in moved["steps"]][-1] == "Run GHCP AHP contracts"
    (core,) = [step for step in after["jobs"]["pytest"]["steps"] if step.get("name") == "Run tests"]
    new_ignores, old_ignores = GHCP_AHP_CORE_IGNORES
    assert core["run"].count(new_ignores) == 1
    core["run"] = core["run"].replace(new_ignores, old_ignores)
    assert after == before


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored", "core_ignores_dropped"])
def test_the_ghcp_ahp_job_reconstruction_rejects_other_bytes(mutation):
    data = restore_pre_step9_merge_job_bytes(
        restore_pre_core_split_bytes((WORKFLOWS / "backend-tests.yml").read_bytes()))
    if mutation == "extra_byte":
        data += b"\n"
    elif mutation == "already_restored":
        data = restore_pre_ghcp_ahp_job_bytes(data)
    else:
        new_ignores, old_ignores = GHCP_AHP_CORE_IGNORES
        data = data.replace(new_ignores.encode(), old_ignores.encode(), 1)
    with pytest.raises(AssertionError):
        restore_pre_ghcp_ahp_job_bytes(data)


def test_the_step9_merge_job_is_the_only_backend_change_after_the_ghcp_ahp_job():
    current = restore_pre_core_split_bytes((WORKFLOWS / "backend-tests.yml").read_bytes())
    after = yaml.safe_load(current)
    before = yaml.safe_load(restore_pre_step9_merge_job_bytes(current))
    moved = after["jobs"].pop("merge-shards-contracts")
    assert moved["runs-on"] == "ubuntu-24.04" and moved["timeout-minutes"] == 45
    assert [step["name"] for step in moved["steps"]][-1] == "Run step9 merge-shard contracts"
    (core,) = [step for step in after["jobs"]["pytest"]["steps"] if step.get("name") == "Run tests"]
    new_ignore, old_ignore = STEP9_MERGE_CORE_IGNORE
    assert core["run"].count(new_ignore) == 1
    core["run"] = core["run"].replace(new_ignore, old_ignore)
    assert after == before


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored", "core_ignore_dropped"])
def test_the_step9_merge_job_reconstruction_rejects_other_bytes(mutation):
    data = restore_pre_core_split_bytes((WORKFLOWS / "backend-tests.yml").read_bytes())
    if mutation == "extra_byte":
        data += b"\n"
    elif mutation == "already_restored":
        data = restore_pre_step9_merge_job_bytes(data)
    else:
        new_ignore, old_ignore = STEP9_MERGE_CORE_IGNORE
        data = data.replace(new_ignore.encode(), old_ignore.encode(), 1)
    with pytest.raises(AssertionError):
        restore_pre_step9_merge_job_bytes(data)


def test_the_core_split_is_the_only_backend_change_after_the_step9_merge_job():
    current = (WORKFLOWS / "backend-tests.yml").read_bytes()
    after = yaml.safe_load(current)
    before = yaml.safe_load(restore_pre_core_split_bytes(current))
    for name, step in zip(CORE_SPLIT_JOBS, (
        "Run repo-root script tests", "Run Codex retention contracts", "Run Sol and Astra contracts",
    )):
        moved = after["jobs"].pop(name)
        assert moved["runs-on"] == "ubuntu-24.04" and moved["timeout-minutes"] == 45
        assert moved["steps"][-1]["name"] == step
        if name == "repo-script-tests":
            after["jobs"]["pytest"]["steps"].append(moved["steps"][-1])
    (core,) = [step for step in after["jobs"]["pytest"]["steps"] if step.get("name") == "Run tests"]
    new_ignores, old_ignores = CORE_SPLIT_CORE_IGNORES
    assert core["run"].count(new_ignores) == 1
    core["run"] = core["run"].replace(new_ignores, old_ignores)
    assert after == before


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored", "core_ignores_dropped", "script_step_dropped"])
def test_the_core_split_reconstruction_rejects_other_bytes(mutation):
    data = (WORKFLOWS / "backend-tests.yml").read_bytes()
    if mutation == "extra_byte":
        data += b"\n"
    elif mutation == "already_restored":
        data = restore_pre_core_split_bytes(data)
    elif mutation == "core_ignores_dropped":
        new_ignores, old_ignores = CORE_SPLIT_CORE_IGNORES
        data = data.replace(new_ignores.encode(), old_ignores.encode(), 1)
    else:
        assert data.count(SCRIPT_STEP_RUN.encode()) == 1
        data = data.replace(SCRIPT_STEP_RUN.encode(), b"        run: 'true'\n", 1)
    with pytest.raises(AssertionError):
        restore_pre_core_split_bytes(data)


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored"])
def test_the_comparison_input_reconstruction_rejects_other_bytes(mutation):
    data = (WORKFLOWS / "batch-run.yml").read_bytes()
    data = data + b"\n" if mutation == "extra_byte" else restore_pre_comparison_input_projection_bytes(data)
    with pytest.raises(AssertionError):
        restore_pre_comparison_input_projection_bytes(data)


def test_the_second_solve_address_adds_one_step_and_moves_no_environment():
    current = restore_pre_answer_key_lock_bytes((WORKFLOWS / "batch-run.yml").read_bytes())
    after = yaml.safe_load(current)
    before = yaml.safe_load(restore_pre_second_solve_address_bytes(current))
    steps = after["jobs"]["batch-run"]["steps"]
    (added,) = [step for step in steps if step.get("name") == "Put the solve on its registered second address"]
    assert added["if"] == "contains(steps.read_config.outputs.condition_a_deployment, 'gpt-6.2-astra')"
    steps.remove(added)
    sourced = [step for step in steps if "solve-address.env" in str(step)]
    assert [step["name"] for step in sourced] == list(SECOND_SOLVE_ADDRESS_SOURCED)
    for step in sourced:
        lines = "".join(line[10:] for line in SECOND_SOLVE_ADDRESS_SOURCED[step["name"]].splitlines(keepends=True))
        assert step["run"].count(lines) == 1
        step["run"] = step["run"].replace(lines, "")
    # Every job, step, condition and env block of an existing run is the one it had.
    assert after == before


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored"])
def test_the_second_solve_address_reconstruction_rejects_other_bytes(mutation):
    data = (WORKFLOWS / "batch-run.yml").read_bytes()
    data = data + b"\n" if mutation == "extra_byte" else restore_pre_second_solve_address_bytes(data)
    with pytest.raises(AssertionError):
        restore_pre_second_solve_address_bytes(data)


def test_the_answer_key_lock_adds_its_own_steps_and_moves_no_other():
    current = (WORKFLOWS / "batch-run.yml").read_bytes()
    after, before = yaml.safe_load(current), yaml.safe_load(restore_pre_answer_key_lock_bytes(current))
    assert list(after["jobs"].pop("reject-exposed-key")) == ["needs", "if", "runs-on", "permissions", "steps"]
    inspect, batch = after["jobs"]["inspect-mode"], after["jobs"]["batch-run"]
    assert inspect["outputs"].pop("key_exposed") == "${{ steps.mode.outputs.key_exposed }}"
    batch["if"] = batch["if"].removesuffix(" && needs.inspect-mode.outputs.key_exposed != 'true'")
    added = [step for step in batch["steps"] if step.get("name", "").startswith("Answer key: ")]
    assert [step["id"] for step in added] == ["key_lock", "key_probe", "key_unlock"]
    (kept,) = [step for step in batch["steps"] if step.get("name") == "Keep the answers when the key stayed closed"]
    batch["steps"] = [step for step in batch["steps"] if step not in (*added, kept)]
    (upload,) = [step for step in batch["steps"] if step.get("name") == "Checkpoint: Upload to HuggingFace"]
    assert upload["env"].pop("HF_HOME") == "${{ runner.temp }}/checkpoint-hub"
    (again,) = [step for step in batch["steps"] if "$NEXT_RELAY" in step.get("run", "")]
    assert again["env"].pop("GH_REPO") == "${{ github.repository }}"
    (solve,) = [step for step in batch["steps"] if step.get("id") == "step2a"]
    lines = ("# This job's probe passed and every closed place is still closed.\n"
             "python3 solver_key_lock.py require || exit 1\n")
    assert solve["run"].count(lines) == 1
    solve["run"] = solve["run"].replace(lines, "")
    # The mode script gained one decision and one published line; its text is held by the byte hash.
    for document in (after, before):
        (mode,) = [step for step in document["jobs"]["inspect-mode"]["steps"] if step.get("id") == "mode"]
        mode.pop("run")
    assert after == before


@pytest.mark.parametrize("mutation", ["extra_byte", "already_restored"])
def test_the_answer_key_lock_reconstruction_rejects_other_bytes(mutation):
    data = (WORKFLOWS / "batch-run.yml").read_bytes()
    data = data + b"\n" if mutation == "extra_byte" else restore_pre_answer_key_lock_bytes(data)
    with pytest.raises(AssertionError):
        restore_pre_answer_key_lock_bytes(data)


# codex-foundry-connection-diagnostic.yml is a registered auxiliary role of the
# paused Sol pilot (gpt56_sol_codex_pilot_preflight.SOURCE_PROFILE_AUXILIARY),
# byte-pinned at registration. It changed once since (2026-12-16): batch-run.yml's
# #810 placement guard and re-send were ported to it, with a step that refuses a
# paid call to a model not on its paid allowlist. Undone in one exact step: every block is
# cut whole, the guard's script is batch-run.yml's own, and any other byte
# survives to fail the registered hash.
DIAGNOSTIC = "codex-foundry-connection-diagnostic.yml"
DIAGNOSTIC_REGISTERED_SHA256 = "2b8f15dfe68ed0259ee2058f4c36fb6a5a051dec86bbb8b26a713602a5e0aa6b"
#: The status steps (always()) the guard's suffix is added to.
DIAGNOSTIC_GUARDED_STEPS = (
    "Preserve pre-call sandbox evidence", "Confirm the record names no resource and carries no token",
    "Keep the record", "Say that the record was withheld", "Summary", "Native-only summary",
)
DIAGNOSTIC_PLACEMENT_INPUT = (
    '      placement_attempt:\n'
    "        description: 'Internal, set by placement-reroll: which placement of this same dispatch this is, 1 to 20; it rises each time the diagnostic lands outside Azure and is sent again. Leave 1.'\n"
    '        required: false\n'
    '        type: number\n'
    '        default: 1\n'
)

DIAGNOSTIC_PLACEMENT_OUTPUTS = (
    '    # Read by placement-reroll below: azure, unknown or off-azure. Set by\n'
    '    # the first step, so it is there even when that step ends the job.\n'
    '    outputs:\n'
    '      placement: ${{ steps.placement.outputs.verdict }}\n'
)

DIAGNOSTIC_GUARD_COMMENT = (
    '      # GitHub places ubuntu-24.04 jobs on AWS as well as on Azure (changelog\n'
    "      # 2026-10-28), and the Azure tenant's Conditional Access refuses an OIDC\n"
    '      # login from outside Azure (AADSTS53003), so a diagnostic placed on AWS\n'
    "      # stopped at Azure Login. This is batch-run.yml's guard (#810), its\n"
    '      # script unchanged: it runs first, before the checkout and before any\n'
    '      # credential reaches an environment. On AWS the job ends here, with\n'
    '      # nothing installed, used or written, and placement-reroll below sends\n'
    '      # the same dispatch again; a paid Sol diagnostic sent again must still\n'
    '      # name the reviewed main commit.\n'
    '      #\n'
    '      # Only an AWS answer stops the job: Amazon in DMI, or an AWS kernel when\n'
    '      # DMI names neither cloud. A runner that shows neither goes on, so a\n'
    '      # misreading can only end at Azure Login, as before.\n'
)

DIAGNOSTIC_PAID_MODEL_STEP = (
    '      # A hand-kept paid allowlist: a paid request goes only to gpt-5.6-sol,\n'
    '      # whose source guard follows, or to the legacy gpt-5.4. The Sol guard\n'
    '      # below lets every other deployment through, and the script would send\n'
    '      # it with no controls and no reservation. A model profile alone\n'
    '      # (sol_batch_controls.PROFILES; gpt-6-astra has one) does not lift this:\n'
    '      # a reviewed pull request adds a model here once its profile can run.\n'
    '      # A plan (every send flag off) sends nothing and passes.\n'
    '      - name: Refuse a paid call to a model not on the paid allowlist\n'
    '        env:\n'
    '          DEPLOYMENT: ${{ inputs.deployment }}\n'
    '          SEND_REQUEST: ${{ inputs.send_request }}\n'
    '          SEND_VALID_REQUEST: ${{ inputs.send_valid_request }}\n'
    '          SEND_CLOSING_SWEEP: ${{ inputs.send_closing_sweep }}\n'
    '        run: |\n'
    '          set -euo pipefail\n'
    '          if [[ "$SEND_REQUEST" != true && "$SEND_VALID_REQUEST" != true && "$SEND_CLOSING_SWEEP" != true ]]; then\n'
    '            exit 0\n'
    '          fi\n'
    '          if [[ "$DEPLOYMENT" != gpt-5.6-sol && "$DEPLOYMENT" != gpt-5.4 ]]; then\n'
    "            echo '::error::Paid diagnostics are limited to the paid allowlist: gpt-5.6-sol and the legacy gpt-5.4.'\n"
    '            exit 2\n'
    '          fi\n'
    '\n'
)

DIAGNOSTIC_PLACEMENT_REROLL = (
    '\n'
    '  # Sends the dispatch again when diagnose refused its runner for being\n'
    '  # outside Azure: a fresh workflow_dispatch on main with every input\n'
    "  # unchanged and placement_attempt one higher, as batch-run.yml's\n"
    '  # placement-reroll does. A paid Sol diagnostic still has to name the\n'
    '  # reviewed main commit, so once main has moved the re-send stops at the\n'
    '  # source guard and spends nothing. Its token can dispatch workflows and\n'
    '  # nothing else, it refuses to run as a re-run itself, and it stops at\n'
    '  # twenty placements.\n'
    '  placement-reroll:\n'
    '    needs: diagnose\n'
    "    if: ${{ !cancelled() && needs.diagnose.result == 'failure' && needs.diagnose.outputs.placement == 'off-azure' }}\n"
    '    runs-on: ubuntu-24.04\n'
    '    timeout-minutes: 10\n'
    '    permissions:\n'
    '      actions: write\n'
    '    steps:\n'
    '      - name: Send the same dispatch again\n'
    '        env:\n'
    '          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n'
    '          DEPLOYMENT_INPUT: ${{ inputs.deployment }}\n'
    '          EXPECTED_SOURCE_SHA_INPUT: ${{ inputs.expected_source_sha }}\n'
    '          NATIVE_ONLY_INPUT: ${{ inputs.native_only }}\n'
    '          SEND_REQUEST_INPUT: ${{ inputs.send_request }}\n'
    '          SEND_VALID_REQUEST_INPUT: ${{ inputs.send_valid_request }}\n'
    '          SEND_CLOSING_SWEEP_INPUT: ${{ inputs.send_closing_sweep }}\n'
    '          PLACEMENT_ATTEMPT_INPUT: ${{ inputs.placement_attempt }}\n'
    "          MAX_PLACEMENTS: '20'\n"
    '        run: |\n'
    '          set -euo pipefail\n'
    '          if [[ "$GITHUB_RUN_ATTEMPT" != "1" ]]; then\n'
    '            echo "::error::This is a re-run. Only a first attempt sends the dispatch again, so one refused run cannot start two. Check the Actions list for the run it sent before dispatching by hand."\n'
    '            exit 1\n'
    '          fi\n'
    '          [[ "$PLACEMENT_ATTEMPT_INPUT" =~ ^[1-9][0-9]?$ ]]\n'
    '          ATTEMPT=$(( 10#$PLACEMENT_ATTEMPT_INPUT ))\n'
    '          NEXT_ATTEMPT=$(( ATTEMPT + 1 ))\n'
    '          if (( NEXT_ATTEMPT > MAX_PLACEMENTS )); then\n'
    '            echo "::error::diagnose landed outside Azure on placement $ATTEMPT of $MAX_PLACEMENTS, the last this job sends. Dispatch it by hand with the same inputs and placement_attempt 1."\n'
    '            exit 1\n'
    '          fi\n'
    '          WAIT_SECONDS=$(( (ATTEMPT * 30 < 180 ? ATTEMPT * 30 : 180) + RANDOM % 15 ))\n'
    '          echo "Placement $ATTEMPT of $MAX_PLACEMENTS was outside Azure; sending placement $NEXT_ATTEMPT in ${WAIT_SECONDS}s."\n'
    '          sleep "$WAIT_SECONDS"\n'
    '          gh workflow run codex-foundry-connection-diagnostic.yml --repo "$GITHUB_REPOSITORY" --ref main \\\n'
    '            -f deployment="$DEPLOYMENT_INPUT" \\\n'
    '            -f expected_source_sha="$EXPECTED_SOURCE_SHA_INPUT" \\\n'
    '            -f native_only="$NATIVE_ONLY_INPUT" \\\n'
    '            -f send_request="$SEND_REQUEST_INPUT" \\\n'
    '            -f send_valid_request="$SEND_VALID_REQUEST_INPUT" \\\n'
    '            -f send_closing_sweep="$SEND_CLOSING_SWEEP_INPUT" \\\n'
    '            -f placement_attempt="$NEXT_ATTEMPT"\n'
    '          {\n'
    '            echo "### Sent again: runner was outside Azure"\n'
    '            echo ""\n'
    '            echo "codex-foundry-connection-diagnostic.yml dispatched on main with the same inputs, placement $NEXT_ATTEMPT of $MAX_PLACEMENTS."\n'
    '          } >> "$GITHUB_STEP_SUMMARY"\n'
)


def batch_placement_guard_step():
    """batch-run.yml's "Refuse a runner outside Azure" step, exactly as that file holds it."""
    text = (WORKFLOWS / "batch-run.yml").read_text(encoding="utf-8")
    marker = "      - name: Refuse a runner outside Azure\n"
    assert text.count(marker) == 1
    start = text.index(marker)
    return text[start:text.index("\n      - name: Checkout\n", start) + 1]


def restore_pre_diagnostic_placement_guard_bytes(data):
    """Undo exactly the diagnostic's placement guard, re-send and paid-model step, requiring the registered hash."""
    text = data.decode("utf-8")
    assert text.endswith(DIAGNOSTIC_PLACEMENT_REROLL)
    text = text[:-len(DIAGNOSTIC_PLACEMENT_REROLL)]
    # batch-run.yml's step text ends with its blank separator line, as the copy here does.
    guard = DIAGNOSTIC_GUARD_COMMENT + batch_placement_guard_step()
    for block in (DIAGNOSTIC_PLACEMENT_INPUT, DIAGNOSTIC_PLACEMENT_OUTPUTS, guard, DIAGNOSTIC_PAID_MODEL_STEP):
        assert text.count(block) == 1
        text = text.replace(block, "", 1)
    assert text.count(PLACEMENT_GUARDED) == len(DIAGNOSTIC_GUARDED_STEPS)
    text = text.replace(PLACEMENT_GUARDED, "")
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == DIAGNOSTIC_REGISTERED_SHA256
    return restored


def test_the_diagnostic_placement_guard_and_astra_are_the_only_changes():
    from .test_astra_pr_b_overlay import restore_pre_astra_pr_b_bytes

    current = (WORKFLOWS / DIAGNOSTIC).read_bytes()
    assert hashlib.sha256(current).hexdigest() != DIAGNOSTIC_REGISTERED_SHA256
    # live -> PR-B's Astra hunks off -> PR-A's placement guard off -> registered.
    restored = restore_pre_diagnostic_placement_guard_bytes(restore_pre_astra_pr_b_bytes(DIAGNOSTIC, current))
    assert hashlib.sha256(restored).hexdigest() == DIAGNOSTIC_REGISTERED_SHA256
    job = yaml.safe_load(current)["jobs"]["diagnose"]
    guarded = [step["name"] for step in job["steps"] if PLACEMENT_GUARDED in step.get("if", "")]
    assert guarded == list(DIAGNOSTIC_GUARDED_STEPS)
    assert sum(len(entry[2]) for entry in RUNNER_PINS.values()) == 24
    for name in (DIAGNOSTIC, "azure-deployment-capacity.yml"):
        assert yaml.safe_load((WORKFLOWS / name).read_bytes())["jobs"]["placement-reroll"]["runs-on"] == (
            "ubuntu-24.04")


@pytest.mark.parametrize("mutation", [
    "guard_byte", "seventh_suffix", "reroll_line", "paid_model_step", "elsewhere", "extra_byte",
    "already_restored",
])
def test_the_diagnostic_reconstruction_rejects_other_bytes(mutation):
    from .test_astra_pr_b_overlay import restore_pre_astra_pr_b_bytes

    # PR-A's reconstruction, on the bytes PR-B's overlay gives back.
    live = restore_pre_astra_pr_b_bytes(DIAGNOSTIC, (WORKFLOWS / DIAGNOSTIC).read_bytes())
    data = live
    if mutation == "guard_byte":
        data = data.replace(b'cloud=aws\n', b'cloud=AWS\n', 1)
    elif mutation == "seventh_suffix":
        data = data.replace(b"        if: ${{ inputs.send_request && ",
                            b"        if: ${{ always()" + PLACEMENT_GUARDED.encode() + b" && inputs.send_request && ", 1)
    elif mutation == "reroll_line":
        data = data.replace(b"          MAX_PLACEMENTS: '20'\n", b"          MAX_PLACEMENTS: '21'\n", 1)
    elif mutation == "paid_model_step":
        data = data.replace(b'"$DEPLOYMENT" != gpt-5.4 ]]', b'"$DEPLOYMENT" != gpt-6-astra ]]', 1)
    elif mutation == "elsewhere":
        data = data.replace(b"timeout-minutes: 20\n", b"timeout-minutes: 30\n", 1)
    elif mutation == "extra_byte":
        data += b"\n"
    else:
        data = restore_pre_diagnostic_placement_guard_bytes(data)
    assert data != live
    with pytest.raises(AssertionError):
        restore_pre_diagnostic_placement_guard_bytes(data)


@pytest.mark.parametrize("old,new", [
    # A byte of the Astra source guard.
    (b"Paid Astra source is not the explicitly reviewed main commit.",
     b"Paid Astra source is not the explicitly reviewed main commit!"),
    # The allowlist message.
    (b"gpt-5.6-sol, gpt-6-astra and the legacy gpt-5.4.", b"gpt-5.6-sol, gpt-6-astra, and the legacy gpt-5.4."),
    # The prompt input's default.
    (b"        default: connectivity\n", b"        default: tool-probe\n"),
    # The re-send's prompt line.
    (b'            -f prompt="$PROMPT_INPUT" \\\n', b'            -f prompt="tool-probe" \\\n'),
])
def test_the_chain_rejects_a_changed_astra_byte(old, new):
    from .test_astra_pr_b_overlay import restore_pre_astra_pr_b_bytes

    live = (WORKFLOWS / DIAGNOSTIC).read_bytes()
    assert live.count(old) == 1, old
    data = live.replace(old, new, 1)
    with pytest.raises(AssertionError):
        restore_pre_diagnostic_placement_guard_bytes(restore_pre_astra_pr_b_bytes(DIAGNOSTIC, data))
