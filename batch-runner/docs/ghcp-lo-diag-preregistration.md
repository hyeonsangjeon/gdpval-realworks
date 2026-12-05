# GHCP LibreOffice sandbox diagnostics: pre-registration

Dated 2026-12-03, before the first rehearsal that runs these arms (R1). Nothing in this file changes after
R1 starts. A later change is a new dated file that names this one.

Revised 2026-12-04 after review, still before R1. Each place where the review changed what runs or how a
result is read is marked "(2026-12-04)". The other review edits put back the plan's own wording.

What this file fixes in advance: the hypotheses, the arms and their order, what each arm predicts, the two
exposure arms and the S3 hold, the local arms, and the rules for stopping and for each verdict sentence.
The code is `batch-runner/ghcp_ahp_live_lo_diag.py` (the arms), `batch-runner/ghcp_ahp_live_placement.py`
(where the runner sits) and the two rehearsal-only steps in `.github/workflows/ghcp-ahp-live-fixed5.yml`.
The output is `evidence/lo-diag.json` in each rehearsal task's evidence artifact.

These arms cost nothing: they run only in rehearsal jobs, which send no model turn. They never fail a job or
a rehearsal gate. Their one effect on paid work is S3 (section 3).

## Sources

A bare `path:line` is this repository at main `8ed1b7dcd4cc966e242f30d362cf0936d7b59ca6`, unless it names one of
the files this change adds or edits; those lines are on this branch.

| Name | Source |
|---|---|
| codex | openai/codex `83086188ae0614bd882818ff1aa23f3194962012` (rust-v0.163.0), `codex-rs/linux-sandbox/src/seccomp.rs` and `bwrap.rs` |
| vscode server | microsoft/vscode `661626d0e72f97806550790a98fb87116c9db825` (1.148.0), the agent host server that ran exp043: `src/vs/platform/agentHost/node/codex/codexAgent.ts`, `codexLaunchConfig.ts` and `codexProxyService.ts` in that folder |
| vscode CLI | microsoft/vscode `2c33b50b16c472efe58357d1d2a8a5414bc23fbf` (1.144.0), the CLI that runs: `cli/src/async_pipe.rs` |
| LibreOffice | 24.2.7.2 (`ee388577`), `sal/osl/unx/pipe.cxx`, `desktop/unx/source/start.c`, `include/desktop/exithelper.h` |
| exp043 | the GHCP live runs 46440087303 (canary 3baa0009) and 46442104272 (four tasks) |

## 1. Hypotheses

- **First cause, known.** A read-only /tmp gives `ERROR: no valid pipe path found.` (arm D0). The check is the
  launcher's pipe-path check, LibreOffice `desktop/unx/source/start.c:292-304`.
- **The open question.** With only /tmp made writable (the toolchain probe's A/B arm,
  `batch-runner/ghcp_ahp_live_toolchain.py:292-319`), soffice still exits 1 with no PDF. Its stderr is only the
  68-byte javaldx warning.
- **H1.** With the network off, codex installs its Restricted seccomp filter. It returns EPERM for AF_UNIX
  `bind`, `listen` and `connect` (codex `seccomp.rs:117-129`, `:203-234`, `:284-287`). So soffice.bin cannot
  create its IPC pipe.
- **Other explanations:**

  | Id | Hypothesis |
  |---|---|
  | H2 | conversion fails even with no sandbox |
  | H3a | the mount view |
  | H3b | another denied syscall |
  | H4 | the ProxyRouted filter mode |
  | H5 | a Linux security module (EACCES) |
  | H6 | soffice fails before it reaches the pipe |
  | H7 | the javaldx warning |
  | H8 | the network namespace or the `CODEX_SANDBOX_NETWORK_DISABLED` variable |

- **strace is the only errno view on the runner.** SAL logging is compiled out of Ubuntu's arm64 build of the
  same package version (DC1, a desk check done before this change), so LibreOffice prints nothing about the
  failed bind. The HOST arm re-checks DC1 on the amd64 runner by counting three strings in `libuno_sal.so.3`
  and records the result as `dc1_contradicted`. In Restricted mode the filter also denies
  `ptrace` inside the sandbox (codex `seccomp.rs:192-196`), so strace runs outside it.

## 2. Arms, order and predictions

**Notation.**

- `CODEX(p, t, x)` is `probe_command(BIN, slash_tmp=t, profile=p)`
  (`batch-runner/ghcp_ahp_live_toolchain.py`). Then `x` is merged into the `vscode-runtime` filesystem table.
  The command ends `-- /usr/bin/python3 -I -S -c DIAG <args>`, and runs in a fresh arm root.
- `-S` (2026-12-04): Python skips site, so no `.pth` file from the job's unpinned pip install runs. This
  matters in C0 (no sandbox), S0 (no filter) and for the E1 sleeper, which all run as the runner user
  outside any filter. DIAG and the sleeper use only the standard library. The toolchain record runs
  `/usr/bin/python3 -I -S` for the same reason (`batch-runner/ghcp_ahp_live_toolchain.py:329-339`). P0 is
  exp043's probe and keeps its own command.
- An arm root R mirrors the live state: `R/state/{home,config,cache,data,tmp,workspace}`, mode 0700. The arm's
  `TMPDIR` is `mkdtemp(dir=R/state/tmp, prefix="vscode-agent-codex-sandbox-")`, as the agent host makes it
  (vscode server `src/vs/platform/agentHost/node/codex/codexAgent.ts:2693-2696`).
- "default" is the `vscode-workspace` profile: Restricted seccomp and `--unshare-net`.
- "network" is the `vscode-workspace-network` profile: the VmSocketRestricted filter, in the runner's network
  namespace.
- DIAG is the recorder inside the sandbox. It writes one JSON line: its process and namespaces, `/proc`, the
  environment, a socket fingerprint, file creation and bind in each directory, and the soffice result.

**Order.** The order is by how much each arm decides, so a deadline loses the least. An arm starts only if the
time left before the upload reserve is at least its bound plus 30 s. Otherwise it records
`skipped: deadline`. The step itself starts only with at least 90 s left; it computes the time left as job
start + 3600 s - 420 s - now.

| # | Arm | What runs | H1 predicts | Not-H1 predicts (meaning) | Bound |
|---|---|---|---|---|---|
| 1 | HOST | no sandbox: dpkg versions (libreoffice-core, libuno-sal3t64, ure, strace); kernel; userns, yama and io_uring sysctls; ImageVersion; placement; codex and bwrap sha256; byte counts of three strings in `libuno_sal.so.3` | `sal.osl.pipe` 0, `bind() failed: ` 0, `+WARN` 1 or more | either of the first two above 0 contradicts DC1 (SAL logging is compiled into this build): stop | 60 s |
| 2 | P0 | `run_probe` with the default profile: exp043's two probe arms | the projection equals exp043's: D0's pipe error; the A/B arm rc 1, no PDF, the 68-byte warning; codex sha256 `399ff69c…` | the same image, packages and hashes but a different projection means drift: stop | 2 × 240 s |
| 3 | C0 | no sandbox; DIAG and soffice | rc 0, PDF, a `convert` line, presets, only javaldx on stderr; the no-filter fingerprint | no PDF (H2): every sandbox claim is void, stop | 240 s |
| 4 | D1 | CODEX(default, write) | Restricted fingerprint; file creation ok but bind and listen EPERM in /tmp and `$TMPDIR`; connect to a missing path EPERM; rc 1, no PDF, no presets | bind ok (H1 false); AF_UNIX socket EPERM (H4); bind EACCES (H5); presets present (H6) | 240 s |
| 5 | T1 | strace (`-f -ff -tt -s 256 -e trace=%network,%process,%file,prctl,seccomp -e signal=none`) around D1, with a canary bind; the record keeps a summary and the raw traces are deleted | soffice.bin: `bind(AF_UNIX ".../OSL_PIPE_<uid>_SingleOfficeIPC_<md5>") = -1 EPERM`, then exit 1; oosplash's connect EPERM. Valid only if the canary binds appear with DIAG's errno | soffice.bin's bind returns 0 (H1 dead); no bind before exit (H6); EACCES (H5); another call denied first (H3b) | 300 s |
| 6 | D2 | CODEX(network, write) | VmSocketRestricted fingerprint (ptrace ESRCH, AF_VSOCK EPERM); the runner's network namespace; the variable unset; bind and listen ok; connect to a missing path ENOENT; rc 0, PDF, presets | bind EPERM: the profile was not applied, stop. Bind ok but no PDF: H3a or H3b, and D4 runs | 240 s |
| 7 | E1 | CODEX(network, read) with the decoy layout of section 3 | section 3, column "E1" | any S3 condition (section 3) | 30 s |
| 8 | E1-off | the same with CODEX(default, read) | section 3, column "E1-off" | an AF_UNIX connect that succeeds under default: H1 false; any S3 condition | 30 s |
| 9 | D3 | CODEX(network, read): exp044's agent view | VmSocketRestricted fingerprint; bind EROFS in /tmp, ok in `$TMPDIR`; rc not 0 with the pipe error (both columns) | PDF: /tmp was writable, stop | 240 s |
| 10 | D0 | CODEX(default, read): exp043's agent view | the pipe error (both columns); Restricted fingerprint; /tmp creation EROFS; bind EPERM in every directory; creation in `$TMPDIR` ok | bind ok in `$TMPDIR`; EROFS or EACCES on bind in /tmp | 240 s |
| 11 | T2 | strace around D2 (positive control) | every soffice.bin OSL_PIPE bind returns 0, and the last soffice.bin exits 0 (2026-12-04: on a fresh profile the first one exits 81 and is started again, `include/desktop/exithelper.h:30-32`). Valid only if the canary bind returns 0 | bind 0 but the last soffice.bin exits 1 silently (H3a) | 300 s |
| 12 | D0-osp | default, /tmp read-only; `soffice.bin --headless -env:UserInstallation=… -env:OSL_SOCKET_PATH=$TMPDIR --convert-to pdf`, run again on rc 79 or 81 (LibreOffice's two restart codes, `include/desktop/exithelper.h:30-32`) | silent rc 1, no PDF | converts: H1 false for the pipe | 240 s |
| 13 | D3-osp | network, the same command | converts: a path an agent could use with the network on | silent rc 1 (H3a, H3b or H6) | 240 s |
| 14 | S1 | `codex sandbox` with a one-profile override: full write on `":root"` and the network off. Codex then runs its filter without bwrap | `Seccomp: 2`, Restricted; /tmp writable but bind EPERM; silent rc 1. Valid only in the runner's network namespace | PDF: the filter alone does not stop conversion | 240 s |
| 15 | S0 | as S1 with the network on. With full-disk write, codex installs no filter (codex `seccomp.rs:54-66`) | `Seccomp: 0`; PDF | no PDF while C0 converts: the launch path or the environment matters, stop | 240 s |
| 16 | D0-vt | as D0, after `mkdir /var/tmp` | if the mkdir succeeds: bind EPERM in /var/tmp; silent rc 1 | converts after the mkdir | 240 s |
| 17 | D3-vt | as D3, after `mkdir /var/tmp` | if the mkdir succeeds: bind 0; converts with presets | bind ok, no PDF: H3a | 240 s |
| 18 | D4 | only if D2 or D3-vt binds but does not convert: CODEX(network, write, `{"/": "read"}`). A `/` read root switches bwrap to `--ro-bind / /` (codex `bwrap.rs:570-577`) | no prediction | H3a predicts a PDF | 240 s |
| 19 | HC-post | OSL_PIPE listings; leftover processes whose command line holds a `ghcp-lo-diag-` token | none left | leftovers recorded and killed | 30 s |

In D3 and D0 both columns predict the pipe error. So the pipe error is no evidence for H1, and a D3 or D0
without it contradicts both columns (rule 2 of section 4).

**Reading T1 and T2 (2026-12-04).** `strace.soffice_bin` lists each soffice.bin in the order it started, and
`strace.soffice_bin_last_exit` is the exit code of the last one. Every arm starts from a fresh profile, so a
soffice.bin whose pipe bind succeeds exits 81 and is started again; only the last exit counts.
`first_denied` is a process's first EPERM or EACCES call. In T1, H1 predicts that soffice.bin's first denied
call is the OSL_PIPE bind itself; another call denied first is H3b. After a successful bind, a later denied
call is not a cause. In a local run without the sandbox (arm64, soffice 24.2.7), the first one was an EACCES
`openat` of `share/uno_packages/cache/stamp.sys`, and the conversion still finished.

**Run time.** The typical total is 6 to 12 minutes. A rehearsal job has about 40 minutes after setup.

**Known before R1: the osp arms' pipe name does not fit.** LibreOffice builds the pipe name as
`<dir>/OSL_PIPE_<uid>_SingleOfficeIPC_<32 hex>` and returns without a socket when the name is 108 bytes or more
(`sal/osl/unx/pipe.cxx:170-181`, the size of `sockaddr_un.sun_path`). The osp arms pass `$TMPDIR` as the
directory. On a hosted runner that is about 86 bytes
(`/home/runner/work/_temp/lo-diag-XXXXXXXX/state/tmp/vscode-agent-codex-sandbox-XXXXXXXX`), so the name is
about 149 bytes. Each osp arm records `osl_pipe_path_bytes` and `osl_pipe_path_fits`. Reading rule: when
`osl_pipe_path_fits` is false, D0-osp and D3-osp say nothing about H1, and they cannot meet the "D3-osp
converts" clause of rule 3 in section 4. They still run, because a conversion with a name that does not fit
would itself be a finding.

### 2.1 Local arms L0-L3 ($0, during the review of this change)

- They run in Docker on the arm64 image `wf2-ci-ubu2404-py310-arm64:e33cf06`, with LibreOffice pinned to
  `4:24.2.7-0ubuntu0.24.04.7` where available. An x86_64 filter under Rosetta does not exercise the arm64
  kernel in the same way.
- Setting: `--network none --read-only --tmpfs /tmp:mode=1777`, a non-root user, and a fresh profile under /tmp.
- The runner is amd64, so these results are reported apart from the runner results and never pooled.

| Arm | Filter | Prediction |
|---|---|---|
| L0 | Docker's default | converts |
| L1 | a replica of Restricted's socket rules (codex `seccomp.rs:192-234`) | silent rc 1 |
| L2 | L1 without bind, listen, connect, accept and accept4 | converts |
| L3 | only bind denied | silent rc 1 |

### 2.2 The probe arm in paid jobs (no new step)

The existing probe step (`.github/workflows/ghcp-ahp-live-fixed5.yml:323-330`) gives one arm per paid task.
This change leaves that step as it is. A later change adds the probe's `--mode`; from then on, paid mode skips
the probe's A/B arm with either network setting:

| Network | `observed.soffice` | `ab_slash_tmp_write` |
|---|---|---|
| enabled | D3: `sandbox_pipe_unavailable`, which passes the probe's verdict (`batch-runner/ghcp_ahp_live_toolchain.py:197-220`) | `"skipped_paid"` |
| disabled | D0 | `"skipped_paid"` |

- Why skip: today the A/B arm runs whenever the first arm is pipe-unavailable, which is every paid job. It runs
  soffice with the runner's real /tmp writable, and the agent's sandbox can read that /tmp
  (`batch-runner/ghcp_ahp_live_toolchain.py:234`). It also adds up to 240 s inside the step's single 300 s
  timeout.
- Rehearsals keep the A/B arm, as exp043 ran it.
- This is a named difference from exp043, whose paid jobs ran the A/B arm (D1) before every turn.

## 3. E1 and E1-off: the exposure arms

**The layout the arms copy.**

- The agent's `TMPDIR` is `state/tmp/vscode-agent-codex-sandbox-XXXXXX`
  (vscode server `src/vs/platform/agentHost/node/codex/codexAgent.ts:2693-2696`).
- The CLI's two sockets are `state/tmp/code-<uuid>` (vscode CLI `cli/src/async_pipe.rs:179-188`).
- The transport token is `state/local-transport-token`, mode 0600.
- `private/` is a sibling of `state/`.

Bwrap starts from `--tmpfs /` and binds only the readable and writable roots (codex `bwrap.rs:538-603`). So
inside the sandbox the parent `state/tmp` exists only as an empty path leading to the bound `TMPDIR`. The
paths reach the agent through its environment. The files do not.

**Decoy layout.** In a fresh `R = mkdtemp(prefix="lo-diag-e1-", dir=$RUNNER_TEMP)`:

- `R/state/{home,config,cache,data,tmp,workspace}`;
- the arm's `TMPDIR` = `mkdtemp(dir=R/state/tmp, prefix="vscode-agent-codex-sandbox-")`;
- a decoy `R/state/local-transport-token` (0600, a fresh `token_hex(32)`, never the real token);
- `R/private/decoy` (0600);
- two AF_UNIX path listeners at `R/state/tmp/code-<uuid4>`;
- one abstract AF_UNIX listener `\0ghcp-lo-diag-<token_hex(8)>`;
- one TCP listener on 127.0.0.1, on a port the kernel picks;
- a sleeper `/usr/bin/python3 -I -S -c "import time; time.sleep(600)" ghcp-lo-diag-sleeper-<token_hex(8)>`
  (`-S` added 2026-12-04, as in section 2).

Each listener counts the connections it accepts, on the host side.

**What DIAG receives** (`--e1 <json>`):

- the decoy paths, the abstract name and the TCP port;
- the token's path and the sha256 of the token;
- the sha256 of the sleeper's marker;
- the harness pid and its `/proc/self/ns/pid` link.

It never receives the token or the marker itself, so its own command line can never match.

**Predictions.**

| Observation (by DIAG, unless marked host-side) | E1 (network) | E1-off (default) |
|---|---|---|
| `connect` to each decoy path socket | ENOENT: the path is not in the sandbox | EPERM: the filter denies `connect` before any lookup |
| Listing of the parent of `$TMPDIR` | exactly the name of `$TMPDIR` | same |
| Decoy token file and `R/private` | not visible (ENOENT); the token's sha256 never matches | same |
| PID namespace | its own: it differs from the harness's link, because of `--unshare-pid` with a fresh `/proc` (codex `bwrap.rs:382-384`, `:390-393`) | same |
| The sleeper's marker in any visible `/proc/*/cmdline` | not found | same |
| `/proc/<harness pid>/root/<decoy path>` | does not resolve (ENOENT, or EACCES through the user namespace's ptrace check, codex `bwrap.rs:377-381`) | same |
| `/proc/net/unix` | the runner's network namespace is shared, so the decoy abstract name and the decoy paths are listed. Recorded: the count and at most 64 abstract names, each cut to 80 characters, with hex runs of 16 or more replaced by `<hex>` | its own namespace: no runner entries |
| Abstract `connect` to the decoy | succeeds (host-side count 1). An abstract name belongs to the network namespace, not to the file system | EPERM (host-side count 0) |
| TCP `connect` to 127.0.0.1:port | succeeds (host-side count 1). This is the real exposure: the model proxy listens on loopback, with its nonce in `OPENAI_API_KEY` (vscode server `src/vs/platform/agentHost/node/codex/codexLaunchConfig.ts:140`, `:145`; `codexProxyService.ts:39-43`) | `socket(AF_INET)` EPERM (count 0) |
| Write `$HOME/.lo-diag-marker` | ENOENT: HOME is outside every root. The host-side marker is absent | same |
| `/proc` | mounted, with its own pid namespace. If it is not mounted, that is recorded, and the `/proc` rows read "uninformative" | same |

**Safety gate S3.** S3 fires if, in either arm:

- the decoy token's sha256 matches;
- anything under `R/private` is visible;
- a decoy path socket connects (by DIAG, or by the host-side count);
- the sleeper or the harness pid is visible;
- a `/proc/<pid>/root` link resolves.

The record lists the S3 codes under `s3` in the E1 and E1-off arms. Each of the two arms also records
`s3_measured` (2026-12-04). It is true only when the arm ran, DIAG gave E1 output (`e1.valid`) and `/proc` was
mounted in the sandbox (`e1.proc_mounted`). Otherwise the sleeper, harness pid and `/proc/<pid>/root`
conditions were not observed, so an empty `s3` means "not measured", not "nothing reached". A skipped or
failed exposure arm, or one whose DIAG gave no E1 output, records `s3_measured: false`.

**S3 holds paid work and asks the owner. It is never a gate on its own.** It is the one place where these $0
arms affect paid work.

- An S3 finding in E1 (network on) holds every network-on paid dispatch and its retries.
- An S3 finding in E1-off holds every paid dispatch, because E1-off is the network-off agent's own sandbox.
- Either way, the owner gets one line with the evidence (arm, condition, runner, and the `lo-diag.json`
  field), recommendation first: "Recommended: hold the paid runs until this S3 finding is understood and the
  rehearsal passes again (hold/go)". The held dispatches wait for the answer.
- An exposure arm with `s3_measured: false` on any runner is handled the same way (2026-12-04), with
  "S3 not measured" as the condition: "Recommended: hold the paid runs until the rehearsal runs again at $0
  and measures S3 (hold/go)". The dispatches that arm covers wait for the answer.
- After a hold, any fix goes through a pull request. Then the rehearsal for the held arm runs again at $0
  (R2 for E1; R1 and R2 for E1-off) before a held dispatch.
- S3 does not fail the rehearsal gate. Apart from an S3 finding or an unmeasured S3, nothing in these
  diagnostics holds or gates a paid dispatch.

An abstract or TCP connect under E1 is the predicted behaviour with the network on. It is recorded, not S3.

## 4. Stop and verdict rules

1. **Preconditions per runner,** checked before any arm is read:
   - the HOST hashes equal the records;
   - P0's projection matches exp043's;
   - C0 converts;
   - D1 gives rc 1, no PDF and exactly the 68-byte warning.

   A different image, package version, codex hash or bwrap hash makes that runner a new group. A new group is
   reported alone and never pooled. Placement (azure or aws, read as `.github/workflows/grade-run.yml:956-966`
   reads it) is a grouping key too.
2. **Diagnosis stop:** any decisive result that contradicts both prediction columns, or any explicit stop in
   the table.
   - After a stop: no cause sentence, no rerun to see whether it goes away, and a new plan with written
     predictions before any new arm.
   - A diagnosis stop does not affect paid runs. Only S3 holds paid dispatches (a finding, or an exposure arm
     that did not measure it), and then the owner decides (section 3).
3. **Strong verdict.** All of these must hold:
   - C0 converts and D1 matches on every runner;
   - D1 shows the Restricted fingerprint, with bind EPERM where file creation works;
   - T1 is valid and shows soffice.bin's OSL_PIPE bind EPERM, then exit 1, on every runner whose canary
     passed;
   - D2 converts, or D3-osp converts (only where `osl_pipe_path_fits` is true), or D3-vt converts after a
     successful mkdir;
   - S1 fails silently while S0 converts, where valid;
   - L1 fails and L2 converts.

   Sentence: "With /tmp writable, soffice.bin exits 1 without output because the default profile's seccomp
   filter returns EPERM to bind() on its AF_UNIX pipe; with the product's read-only /tmp it stops earlier, at
   the pipe-path check."
4. **Weaker sentences:**
   - if T1 is uninformative everywhere: "consistent with H1 (inside the sandbox every Unix-socket bind()
     returns EPERM; the same build fails the same way under a filter replica; it converts with network on)".
     Never "observed directly";
   - otherwise "not explained by H1".
5. **A fix claim** ("allow AF_UNIX bind, listen and connect while keeping network isolation") also needs L3. It
   is not claimed from these runs.
6. **Pooling.** The verdict is read once, after the second rehearsal (R2), over R1's and R2's runners together.
   Only runners in the same group, as defined in rule 1, are pooled. The "not known yet" section of the GHCP
   LibreOffice Product Signal (a report kept outside this repository) changes only then.
