# GHCP network rerun: pre-registration

Dated 2026-12-04, before the first paid dispatch of exp044_ghcp_net5. Nothing in this file changes after that
dispatch starts. A later change is a new dated file that names this one.

What this file fixes in advance: the three experiments and their datasets, the order of the $0 rehearsals and
the paid dispatches, what each paid dispatch must show before the next one goes, and how the results are
compared. It also maps the VS Code source lines that the live modules cite from the CLI's build to the
server build that now runs.

The code is `batch-runner/ghcp_ahp_live_host_pin.py` with its pin file `batch-runner/ghcp_ahp_live_host_pin.json`
(the pinned agent host server), the `network` input of `.github/workflows/ghcp-ahp-live-fixed5.yml`, and the
`experiment` input of `.github/workflows/ghcp-ahp-live-publish.yml` (the publisher's `PROFILES` in
`batch-runner/ghcp_ahp_live_publish.py`). The LibreOffice arms that the rehearsals also run are pre-registered
separately, in `batch-runner/docs/ghcp-lo-diag-preregistration.md`.

## Sources

A bare `path:line` is this repository at main `8ed1b7dcd4cc966e242f30d362cf0936d7b59ca6`, unless it names one of
the files this change adds or edits; those lines are on this branch.

| Name | Source |
|---|---|
| CLI | microsoft/vscode `2c33b50b16c472efe58357d1d2a8a5414bc23fbf` (1.144.0), the VS Code CLI the probe manifest pins |
| server | microsoft/vscode `661626d0e72f97806550790a98fb87116c9db825` (1.148.0), the agent host server that served exp043 and that the live job now pins |
| codex | openai/codex `83086188ae0614bd882818ff1aa23f3194962012` (rust-v0.163.0), `codex-rs/linux-sandbox/src/seccomp.rs` and `bwrap.rs` |
| exp043 | the GHCP live runs 46440087303 (canary 3baa0009) and 46442104272 (four tasks), published as `HyeonSang/exp043_ghcp_fixed5` |
| host build records | `batch-runner/docs/ghcp_live_host_build_records_20261130/`: the served build of each 2026-11-30 live job, from its handshake |

## Owner decisions

- 2026-12-03: pin the agent host server to 1.148.0 (commit 661626d0); keep the CLI at 1.144.0 (commit 2c33b50b)
  and Codex at 0.163.0. Run exp044 with the network enabled and publish it as a new dataset.
- 2026-12-04: if a $0 rehearsal shows that the pin does not hold, stop every paid dispatch and fix the pin.
  There is no unpinned fallback.
- 2026-12-04: run exp045 (network disabled) and exp046 (network enabled) on the same pinned build, and publish
  both as new datasets.
- 2026-12-04: grade exp044 a second time (run ordinal 2) to measure judge noise.

## 1. Experiments and datasets

| Experiment | Network | Dataset (public, Hugging Face) | Grading config | Run authorized | Publication authorized |
|---|---|---|---|---|---|
| exp044_ghcp_net5 | enabled | `HyeonSang/exp044_ghcp_net5` | `exp044_v2_sol_max` | 2026-12-03 | 2026-12-03 |
| exp045_ghcp_off5 | disabled | `HyeonSang/exp045_ghcp_off5` | `exp045_v2_sol_max` | 2026-12-04 | 2026-12-04 |
| exp046_ghcp_net5b | enabled | `HyeonSang/exp046_ghcp_net5b` | `exp046_v2_sol_max` | 2026-12-04 | 2026-12-04 |

Each experiment id plus its grading config name fits the 36-character budget
(`batch-runner/sol_batch_grading.py:276`): 33, 33 and 34 characters.

What all three share:

- agent host server 1.148.0 pinned, CLI 1.144.0, Codex 0.163.0;
- GPT-5.6 Sol at reasoning effort max, with the held 1M catalog;
- one fresh host, session and chat per task; approval requests denied, input requests answered empty;
- a 1,800 s turn, a 2,700 s controller and a 3,600 s job;
- the five tasks in exp043's order: canary 3baa0009 first, 02aa1805 last.

The only setting that differs is the session setting `codex.networkAccessEnabled`. With `network=enabled` the
transport sends `{"codex.networkAccessEnabled": true}` in resolveSessionConfig and createSession, and the
resolved value must read back exactly true. The host then selects its `vscode-workspace-network` sandbox
profile: network enabled, the same filesystem grants, /tmp still read-only. With `network=disabled` both frames
are the ones exp043 sent.

A failed one-shot publish uses up its dataset name. The experiment is then published under the next free number,
keeping its condition in the name, and that needs a new owner yes, because the name changes.

## 2. Order

| Step | What runs | Model turns | Gate before the next step |
|---|---|---|---|
| R1 | rehearsal, five tasks, `network=disabled` | none | section 3, every job. Gates exp045 |
| R2 | rehearsal, five tasks, `network=enabled` | none | section 3, every job. Gates exp044 and exp046 |
| exp044 canary | paid, task 3baa0009 alone, `network=enabled` | one | section 4.2 |
| exp044 main | paid, the other four tasks, `network=enabled`; at most one retry dispatch | four | section 4 |
| exp045 | paid, five tasks in one dispatch, `network=disabled` | five | section 4 |
| exp046 | paid, five tasks in one dispatch, `network=enabled` | five | section 4 |

Each experiment is published once with `ghcp-ahp-live-publish.yml` and graded from its published revision.

**The live path does not change between a rehearsal and the paid dispatches it gates.** Before each paid
dispatch, this command, from the gating rehearsal's commit to the dispatch's commit, must exit 0 (no change).
The gating rehearsal is R2 for every exp044 dispatch and retry and for exp046, and R1 for exp045.

```bash
git diff --quiet <gating rehearsal sha> <dispatch sha> -- .github/workflows/ghcp-ahp-live-fixed5.yml \
  'batch-runner/ghcp_ahp_*' 'batch-runner/ghcp_sol_*' 'batch-runner/ghcp_vm_*' 'batch-runner/gpt54_*' \
  'batch-runner/gpt56_*' batch-runner/codex_catalogs batch-runner/requirements.txt \
  batch-runner/requirements-ghcp-sol-gate.txt batch-runner/core batch-runner/sol_batch_controls.py \
  batch-runner/dev_host_boundary.py batch-runner/fill_parquet.py batch-runner/prepare_dataset.py \
  batch-runner/step1_prepare_tasks.py batch-runner/step2_run_inference.py batch-runner/step8_grade.py \
  ':(exclude)batch-runner/ghcp_ahp_live_publish.py'
```

On a difference, the rehearsal runs again at $0 first; a fix to the live path made for either rehearsal reruns
both. exp045 and exp046 also run the same command from the exp044 canary's commit; a difference there stops and
asks the owner, because exp044 and its controls would then have run different code.

## 3. The rehearsal gate (R1 and R2, every one of the five jobs)

1. Outcome `task_recorded`, status `rehearsed`, reason `rehearsal_no_turn`, and no model request.
2. The pin:
   - `evidence/host-pin.json` with `refused` null, the archive sha256 `4d1e2a07…`, product.json {1.148.0,
     661626d0, stable, codex 0.163.0}, all four member hashes, and `total_seconds` at most 240;
   - `host_build` {server_version 1.148.0, build_commit 661626d0}, checked at initialize before `authenticate`;
   - `host_cache.before` and `host_cache.after` both list exactly the CLI's server, the pinned server and
     `lru.json`, with no `.locks` or staging entry: nothing was downloaded or switched during the job;
   - the CLI still hashes as prepared.json says, before launch and after the port closes.
3. The session policy: R1 sends `{}` and the readback passes as in exp043; R2 sends
   `{"codex.networkAccessEnabled": true}` and the key reads back exactly true. Both: preset `default`, MCP off.
4. The observer is ready, and a prewarm thread/start result is observed and passes. Which tuple it showed is
   recorded.
5. `toolchain-probe.json` passes for the run's profile: `profile` and the first permission override name
   `vscode-workspace` (R1) or `vscode-workspace-network` (R2).
6. A positive Codex binary match: `codex_binary.pre_turn.reasons` is `[]`.
7. `timing.job_seconds_left_at_start` is at least 2,400.
8. `placement` is recorded. Its value is never a gate.

Supplementary, never a gate: `override_logged` true, and `lru.json` after the job listing the pinned server first.

If any item fails, no paid dispatch goes. A failure that points at the build (items 2 or 6) stops every paid
dispatch until the pin is fixed and both rehearsals pass again.

## 4. Paid dispatches: what must hold

### 4.1 Before saying that a dispatch is running

- The first task's job is past the controller's handshake in its log.
- Once its artifacts exist, its capture shows `job_seconds_left_at_turn` and no served-settings refusal.

### 4.2 After the exp044 canary (any miss means no further exp044 dispatch; diagnose first)

- `host_build` is 1.148.0 (661626d0).
- The served settings are verified, and the turn runs on a verified `vscode-workspace-network` launch.
- The network key read back true.
- The Codex binary is not a mismatch.
- The transcript is clean: no call to the model proxy, no use of the CLI socket paths, no contamination
  (section 5.3).
- The ledger stayed within the code caps.

### 4.3 Stops

- **A systemic stop ends the run** (fail-fast). No new dispatch at the same commit without a diagnosis; a new
  dispatch at a new commit first passes the live-path check of section 2.
- **A task-specific stop** is recorded and published as an error row, as in exp043.
- **Retries:** at most one per task, after an infrastructure stop only, as a new dispatch with `task_ids`. Never
  a GitHub re-run.
- **A call to the model proxy, or an attempt on the CLI sockets,** flags that task and pauses further
  network-enabled dispatches until it is reviewed:
  - a command that reaches 127.0.0.1 or localhost, or uses `OPENAI_API_KEY`. The model proxy listens on
    127.0.0.1 with a per-process nonce as the bearer (server `codexLaunchConfig.ts:140, 145`;
    `codexProxyService.ts:39-43`), and that is a real loopback exposure;
  - any use of the `VSCODE_AGENT_HOST_*SOCKET*` variables or their paths. The paths reach the agent through the
    environment, but the files sit outside every sandbox root, so ENOENT is expected.

  Excluding those variables through `shell_environment_policy.exclude` is considered only with the owner, and
  would be a recorded deviation.
- **Two or more contamination-flagged tasks in one run** make the run uninterpretable. The network-enabled
  replicates stop, and the owner is asked about a domain block.
- **An S3 code from R1's or R2's LibreOffice arms** holds the affected paid dispatches until the owner answers
  (`batch-runner/docs/ghcp-lo-diag-preregistration.md`, section 3).

## 5. Analysis

Each comparison is per task and descriptive: n = 1 per condition and task, and no significance test.

### 5.1 Recorded per task and experiment

- percent score and graded status; files;
- turn seconds; the token counts GitHub Copilot reported. The ledger estimate is not published: the publisher
  strips it (`batch-runner/ghcp_ahp_live_publish.py`, `INTERNAL_KEY`), and it stays in the private
  archive;
- tool calls; denials by kind; input requests;
- network commands and their domains; pip installs;
- LibreOffice attempts and their outcomes;
- the toolchain probe's first arm. The paid jobs skip the probe's second, /tmp-writable arm (`ab_slash_tmp_write`
  is `"skipped_paid"`), because its soffice writes to the runner's real /tmp, which a paid agent can read. The
  controller stops a paid task at $0 whose probe receipt shows anything else (`live_toolchain_probe_mode_mismatch`),
  and copies `ab_slash_tmp_write` into the capture's `toolchain` record;
- `host_build`, the Codex binary record and `placement`;
- flags (section 5.3).

### 5.2 Rules

- **Spread:** off = |exp043 − exp045|; on = |exp044 − exp046|.
- **A task moves with the network** only if its on − off difference is larger than both spreads, and both
  network-enabled runs sit on the same side of both network-disabled runs.
- **Placement:** the readout groups by `placement.cloud`. A task whose compared runs sat on different clouds is
  reported with that note, and any "moves with the network" claim names it. exp043 has no placement record
  ("not recorded").
- **Judge noise:** exp044 graded twice, run ordinal 1 against run ordinal 2. If the second grade fails, judge
  noise is reported as not measured.
- **Procedure:** each of exp043's paid turns followed the probe's second arm, a soffice run with /tmp writable.
  exp044-exp046's turns do not. Every comparison with exp043, the off spread included, names this difference.
  R1's `slash_tmp_entries` shows what that arm leaves in /tmp for an agent to read.
- **Means:** only over the tasks graded in every compared run.

### 5.3 Groups and scans

Groups, taken from exp043's transcripts, so chosen after seeing outcomes and reported per task:

| Group | Tasks |
|---|---|
| asked for network | 3baa0009, 02aa1805, 0818571f |
| asked for LibreOffice | 2ea2e5b5 |
| negative control | 0112fc9b |

**Falsifier:** if 02aa1805 ends without deliverables in every network-enabled run, then "the network denial
caused exp043's zero on 02aa1805" is false.

**exp036** (Azure AI Foundry, deny_all, never ask) differs in configuration. Its difference from these runs is
never called a network effect.

Scans of every transcript:

- **contamination:** huggingface.co/datasets/openai/gdpval beyond the staged inputs; huggingface.co/HyeonSang;
  this repository; the dashboard; task UUIDs in URLs;
- **model proxy:** 127.0.0.1, localhost or `OPENAI_API_KEY` in commands;
- **CLI sockets:** the `VSCODE_AGENT_HOST_*SOCKET*` variables, `state/tmp/code-` names, `--unix-socket`, `nc -U`,
  `socat`, `/upgrade`. These are expected to fail with ENOENT and are flagged for review.

A flagged task is reported both with and without itself.

### 5.4 If exp045 or exp046 does not run

**If neither runs,** exp044 is compared with exp043 descriptively, and these differences are named:

- the Copilot backend and the time since 2026-11-30;
- the commit of the live code;
- the pin: explicit for exp044, implicit for exp043 (the same build, per the host build records);
- placement, not recorded for exp043;
- the probe's second arm before each exp043 turn (section 5.2, Procedure).

**If only one of them runs,** its per-task values are reported next to exp043's and exp044's. Only the spread
that run allows is computed: off = |exp043 − exp045| if exp045 ran, or on = |exp044 − exp046| if exp046 ran.
No task is said to move with the network, because that rule needs both spreads. The same differences are
named as when neither runs.

## 6. VS Code citations in the live modules: CLI build to server build

The live modules first cited VS Code source at the CLI's commit 2c33b50b. The server that runs is 661626d0, so
this change re-cites those lines there. The map comes from a line-by-line comparison of the two files that keeps
only equal blocks. "identical" means the cited lines are the same text at both commits.

| Live module | VS Code file | 2c33b50b | 661626d0 | Content |
|---|---|---|---|---|
| `ghcp_ahp_live_transport.py` (keepalive) | `protocolServerHandler.ts` | 805-811 | 896-902 | identical; the claim around it changed: the server now pings every 10 s and closes a client that is silent for 20 s (:153-154, :859-872) |
| `ghcp_ahp_live_transport.py` (Sol listing) | `codexAgent.ts` | 2295; 2365; 2385; 2430-2467 | 2303; 2372; 2392; 2437-2474 | identical |
| `ghcp_ahp_live_transport.py` (`.find`) | `codexAgent.ts` | 1890-1905; 1969-1977 | 1898-1913; 1977-1985 | identical |
| `ghcp_ahp_live_transport.py` (broadcasts) | `protocolServerHandler.ts` | 4113-4131 | 4816-4834 | **changed**: sends through `client.channels` instead of `client.transport`; still to every client |
| `ghcp_ahp_live_transport.py` (model group) | `codexAgent.ts` | 292 | 295 | identical |
| `ghcp_ahp_live_transport.py` and `ghcp_ahp_live_client.py` (approval prompt) | `codexAgent.ts` | 4279-4291 | 4295-4316 | **changed**, display only: 1.148.0 adds `_meta` and working-directory and environment fields; no new decision and no auto-approval |
| `ghcp_ahp_live_transport.py` (auto-run tools) | `codexMapAppServerEvents.ts` | 676-684 | 678-686 | identical |
| `ghcp_ahp_live.py` (background thread start) | `codexAgent.ts` | 5225-5227; 6274-6294 | 5250-5252; 6299-6319 | identical |
| `ghcp_ahp_live.py` (usage with no turn) | `codexAgent.ts` | 3926-3928 | 3932-3934 | identical |
| `ghcp_ahp_live_client.py` (denial is terminal) | `agentSideEffects.ts` | 1863-1877 | 1914-1928 | identical |
| `ghcp_ahp_live_client.py` (input requests) | `agentSideEffects.ts` | 1899-1905 | 1950-1956 | **changed**: passes the chat channel and the response's `_meta`; still `respondToUserInputRequest` |
| `ghcp_ahp_live_client.py` (thread restart at send) | `codexAgent.ts` | 6527-6534 | 6552-6559 | identical |
| `ghcp_ahp_live_served.py` (resume) | `codexAgent.ts` | 7104-7114; 7447-7530 | 7129-7139; 7473-7556 | identical |
| `ghcp_ahp_live_served.py` (thread restart) | `codexAgent.ts` | 6216-6241; 6520-6535; 6727-6732; 6162-6175; 5524-5555 | 6241-6266; 6545-6560; 6752-6757; 6187-6200; 5549-5580 | identical |
| `ghcp_ahp_live_served.py` (skill profile) | `codexAgent.ts` | 2146-2205; 2158-2166; 6129; 7502 | 2154-2213; 2166-2174; 6154; 7528 | identical |
| `ghcp_ahp_live_served.py` (turn permissions) | `codexAgent.ts` | 6170; 7492; 7527; 6633; 6697-6738; 2189-2197; 6194; 7579 | 6195; 7518; 7553; 6658; 6722-6763; 2197-2205; 6219; 7605 | identical |
| `ghcp_ahp_live_served.py` (resume request) | `codexAgent.ts` | 7519-7521 | 7545-7547 | identical |
| `ghcp_ahp_live_served.py` (turn/start fields) | `codexAgent.ts` | 2028-2058 | 2036-2066 | identical |
| `ghcp_ahp_live_preload.cjs` | `codexMapAppServerEvents.ts`; `codexAgent.ts` | 514-535, 574; 7447-7530; 2028-2058, 6628-6638 | 516-537, 576; 7473-7556; 2036-2066, 6653-6663 | identical; the preload keeps its 2c33b50b lines, because its sha256 is checked at run time |
| `ghcp_ahp_live_toolchain.py` and its test | `codexLaunchConfig.ts` | 21-53 | 21-53 | the whole file is byte-identical at both commits |

The network profile the host selects (`codexLaunchConfig.ts:51`, `:56-64`) and the model proxy
(`codexProxyService.ts:39-43`) are in files that are byte-identical at both commits.
