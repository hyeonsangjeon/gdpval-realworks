# GHCP live records, R1/R2 rehearsals and exp044 to exp046

`.github/workflows/ghcp-ahp-live-fixed5.yml` keeps its artifacts for 30 days. GitHub deletes the artifacts of the
eight runs below between 2027-01-04 and 2027-01-13. This folder keeps what may be published from them:

- every evidence artifact, byte for byte, including the `lo-diag.json` records of the two LibreOffice rehearsals;
- an extract of each of the 15 exp044 to exp046 task captures that GitHub still held on 2026-12-22, written the same
  way as the exp043 extracts in `../ghcp_live_capture_extracts_20261204/exp043/`. A sixteenth capture had been deleted
  earlier (see "What this folder leaves out").

It does not keep the receipts, the full captures, or the rehearsal captures (see "What this folder leaves out").

## Files

- `evidence/ghcp-ahp-live-evidence-<run>-<task>.zip`: the 27 evidence artifacts, as the GitHub Actions API served
  them. Each holds the runner record, the toolchain and LibreOffice probe (`toolchain-probe.json`), the AppArmor
  user-namespace receipts, the record of the pinned VS Code and Codex downloads (`prepared.json`), the agent host
  pin (`host-pin.json`) and the pinned-source evidence. The ten R1/R2 zips also hold `lo-diag.json`. The exp045
  3baa0009 zip of run 48868618917 holds the prepare step's failure record instead, because that job stopped before
  the task.
- `capture_extracts/ghcp-ahp-live-capture-<run>-<task>.extract.json`: the 15 extracts.
  `batch-runner/ghcp_capture_extracts.py` wrote each one from the capture artifact zip. Each extract carries the
  artifact id, the digest GitHub recorded for the zip and the sha256 of the zip's `capture.json`.
- `manifest.json`: the eight runs and their commits; for each evidence zip its artifact id, name, digest, size,
  expiry and the sha256 of every member, and for the R1/R2 zips the T1 and T2 rows of `lo-diag.json`; for each
  extract the same artifact fields and the extract's sha256; under `not_held`, the id, name, size, digest and
  expiry of the 36 artifacts this folder does not hold; and the one capture artifact deleted before this copy.

## The runs

| Run | Label | Commit | What ran |
|---|---|---|---|
| [47509619801](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47509619801) | R1 | `5b203d24` | rehearsal with the LibreOffice arms, default profile, no model turn, five runners |
| [47512317430](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47512317430) | R2 | `5b203d24` | rehearsal with the LibreOffice arms, network-enabled profile, no model turn, five runners |
| [47543077442](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47543077442) | exp044 | `5b203d24` | network-enabled profile, 3baa0009 |
| [47760821176](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47760821176) | exp044 | `5b203d24` | network-enabled profile, 0112fc9b and 2ea2e5b5 |
| [47838591227](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47838591227) | exp044 | `5b203d24` | network-enabled profile, the retry dispatch: 2ea2e5b5 again, and 02aa1805 and 0818571f, whose jobs in 47760821176 were cancelled before they started |
| [48868618917](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/48868618917) | exp045 | `1201a59e` | default profile, 0112fc9b and 2ea2e5b5 (3baa0009 stopped in prepare) |
| [49212831483](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49212831483) | exp045 | `1201a59e` | default profile, 02aa1805, 0818571f and 3baa0009 |
| [49217532539](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49217532539) | exp046 | `1201a59e` | network-enabled profile, all five tasks |

The network-enabled runs set one session setting, `codex.networkAccessEnabled`, so the session's second thread
starts with the `vscode-workspace-network` permission profile. The default runs leave it unset.
`docs/ghcp-network-rerun-preregistration.md` defines the runs. The LibreOffice arms set their own profile per arm, so
R1 and R2 ran the same arms.

## The LibreOffice rehearsals (R1, R2)

`batch-runner/docs/ghcp-lo-diag-preregistration.md` defines the 19 arms and how to read them, and
`batch-runner/ghcp_ahp_live_lo_diag.py` runs them. Each R1/R2 job ran 18 of the 19 on its own runner, without a model
turn. The other, D4, runs only if arm D2 or D3-vt binds its pipe but does not convert; all ten records show it as
`skipped: condition`. Two arms ran under `strace`:

- **T1**: the default profile with `/tmp` writable (arm D1).
- **T2**: the network-enabled profile with `/tmp` writable (arm D2), the positive control.

All ten `lo-diag.json` records show the same rows (`arms.T1.strace` and `arms.T2.strace`, copied into
`manifest.json` under `lo_diag`):

| Arm | soffice.bin processes | First denied call | OSL pipe binds |
|---|---|---|---|
| T1 | one, exit 1 | `connect` to `/var/run/nscd/socket`, EPERM | EPERM |
| T2 | two, exit 81 then exit 0 | none in the first; an `access` check, EACCES, in the second | 0, 0 |

Exit 81 is LibreOffice's restart code on a fresh profile (`include/desktop/exithelper.h`).

In T1 the denied `connect` comes before the denied pipe bind; `arms.T1.strace.pids.<pid>.unix` shows the order. The
pre-registration's reading rule says "In T1, H1 predicts that soffice.bin's first denied call is the OSL_PIPE bind
itself; another call denied first is H3b". H3b is the hypothesis "another denied syscall". So the order of the calls
is not the one H1 predicts.

That is not a statement of cause. Section 4 of the pre-registration sets the verdict rules, and the T1 condition of
its rule 3 (the OSL_PIPE bind returns EPERM, then soffice.bin exits 1) also holds in all ten records. In T2 the same
`connect` returns ENOENT, the binds succeed and the file is converted. This folder keeps the records and names no
cause.

To read one record:

```
unzip -p evidence/ghcp-ahp-live-evidence-47509619801-02aa1805-c658-4069-8a6a-02dec146063a.zip lo-diag.json
```

## The capture extracts (exp044 to exp046)

| Run | Label | Task | Second thread's profile | Status |
|---|---|---|---|---|
| [47543077442](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47543077442) | exp044 | 3baa0009 | `vscode-workspace-network` | completed |
| [47760821176](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47760821176) | exp044 | 0112fc9b | `vscode-workspace-network` | completed |
| [47760821176](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47760821176) | exp044 | 2ea2e5b5 | `vscode-workspace-network` | stopped |
| [47838591227](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47838591227) | exp044 | 02aa1805 | `vscode-workspace-network` | completed |
| [47838591227](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/47838591227) | exp044 | 2ea2e5b5 | `vscode-workspace-network` | completed |
| [48868618917](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/48868618917) | exp045 | 0112fc9b | `vscode-workspace` | completed |
| [48868618917](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/48868618917) | exp045 | 2ea2e5b5 | `vscode-workspace` | completed |
| [49212831483](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49212831483) | exp045 | 02aa1805 | `vscode-workspace` | completed |
| [49212831483](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49212831483) | exp045 | 0818571f | `vscode-workspace` | completed |
| [49212831483](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49212831483) | exp045 | 3baa0009 | `vscode-workspace` | completed |
| [49217532539](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49217532539) | exp046 | 0112fc9b | `vscode-workspace-network` | completed |
| [49217532539](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49217532539) | exp046 | 02aa1805 | `vscode-workspace-network` | completed |
| [49217532539](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49217532539) | exp046 | 0818571f | `vscode-workspace-network` | completed |
| [49217532539](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49217532539) | exp046 | 2ea2e5b5 | `vscode-workspace-network` | completed |
| [49217532539](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/49217532539) | exp046 | 3baa0009 | `vscode-workspace-network` | completed |

An extract keeps the same key paths as the exp043 extracts (`ALLOWLIST` in `batch-runner/ghcp_capture_extracts.py`;
`../ghcp_live_capture_extracts_20261204/exp043/README.md` lists them). That includes each thread start's permission
profile and sandbox fields (`network`, `exclude_slash_tmp`), the job's LibreOffice probe, and the task's status and
reason codes. The exp044 and exp046 extracts also hold the requested and resolved session setting
`codex.networkAccessEnabled` (true). The exp045 extracts have no such key, because the default runs leave it unset.

## What this folder leaves out

- **The 26 receipt artifacts.** They hold the soft-cap ledger figures. `not_held` in `manifest.json` lists them.
- **The full task captures.** They hold the ledger figures and the transcripts; the extracts above are kept
  instead. The redacted transcripts and deliverables of the graded tasks are public in the exp044 to exp046
  datasets, except those of exp044 0818571f, which the exp044 dataset withholds
  (`docs/ghcp-network-rerun-preregistration-amendment-20261209.md`). Those of the stopped 2ea2e5b5 task of run
  47760821176 are in no dataset.
- **The ten R1/R2 capture artifacts.** The rehearsals ran no model turn, and the evidence zips hold their
  `lo-diag.json` records. `not_held` lists them.
- **The exp044 0818571f capture of run 47838591227** (artifact 16069719251). It was deleted on 2026-12-09, before
  this copy, because its transcript held third-party web pages. This folder keeps no extract of it. Its evidence
  zip, which holds no transcript, is kept.

## How to check

The sha256 of each evidence zip equals its `artifact_digest` in `manifest.json`, which is the digest GitHub
recorded:

```
shasum -a 256 evidence/ghcp-ahp-live-evidence-49217532539-02aa1805-c658-4069-8a6a-02dec146063a.zip
```

Until GitHub deletes a capture artifact, anyone signed in to GitHub can rebuild its extract. A capture zip holds the
soft-cap ledger figures, so keep it outside the repository. From the repository root:

```
zips=$(mktemp -d)
name=ghcp-ahp-live-capture-49217532539-02aa1805-c658-4069-8a6a-02dec146063a
gh api repos/hyeonsangjeon/gdpval-realworks/actions/artifacts/16721865352/zip > "$zips/$name.zip"
shasum -a 256 "$zips/$name.zip"
python3 -I batch-runner/ghcp_capture_extracts.py "$zips/$name.zip" --artifact-id 16721865352 --output "$zips/rebuilt.json"
cmp "$zips/rebuilt.json" "batch-runner/docs/ghcp_live_records_20261222/capture_extracts/$name.extract.json"
```

The sha256 must equal the extract's `source_artifact_digest`, and `cmp` must print nothing. On 2026-12-22 all 15
extracts were written this way from the private copies, whose sha256 equals the digest GitHub recorded.

To check all 15 at once, download the zips into one folder and run this from `batch-runner/`:

```
GHCP_CAPTURE_ZIPS="$zips" python -m pytest tests/test_the_ghcp_live_records_20261222_match_their_artifacts.py
```

`batch-runner/tests/test_the_ghcp_live_records_20261222_match_their_artifacts.py` recomputes the evidence entries
of `manifest.json` from the zips, pins the sha256 of `manifest.json`, checks the T1 and T2 rows above against every
`lo-diag.json`, runs the extractor's own check on every extract, and checks the run, label, commit, profile and status
columns of the other two tables against the manifest and the extracts.
