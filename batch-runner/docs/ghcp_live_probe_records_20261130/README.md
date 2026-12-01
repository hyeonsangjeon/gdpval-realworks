# GHCP live toolchain probe records, 2026-11-30

These are the eight evidence artifacts that `.github/workflows/ghcp-ahp-live-fixed5.yml` uploaded for its LibreOffice
probe. Each one is copied byte for byte as the GitHub Actions API served it. GitHub deletes them on 2026-12-30, so these
copies keep the evidence for:

- the LibreOffice line of the `HyeonSang/exp043_ghcp_fixed5` dataset card (revision
  `872d00df5961d197ce3041b1d2dc50806251f0dc`), written by `LIBREOFFICE_DEVIATION` in
  `batch-runner/ghcp_ahp_live_publish.py`;
- the earlier probe runs 46398656135, 46417124300 and 46418344555, which first recorded the two arms below.

## What the probe did

Before each task, the job ran `soffice --headless --convert-to pdf` inside `codex sandbox` with the agent host's Linux
permission overrides (`ghcp_ahp_live_toolchain.py`). The host's default makes `/tmp` read-only. That is the first arm,
recorded in `toolchain-probe.json` as `observed.soffice`. If that arm stopped with "no valid pipe path found", the probe
ran a second arm that changed only `:slash_tmp` to `write`, recorded as `ab_slash_tmp_write.soffice`. Run 46398656135
predates the second arm.

| Run | Commit | Task | `/tmp` read-only | `/tmp` writable |
|---|---|---|---|---|
| [46398656135](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46398656135) | `583caacf` | 3baa0009 | rc 1, no PDF, pipe error | not run |
| [46417124300](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46417124300) | `7d419def` | 3baa0009 | rc 1, no PDF, pipe error | rc 1, no PDF, javaldx warning only |
| [46418344555](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46418344555) | `7d419def` | 3baa0009 | rc 1, no PDF, pipe error | rc 1, no PDF, javaldx warning only |
| [46440087303](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46440087303) | `c448117f` | 3baa0009 | rc 1, no PDF, pipe error | rc 1, no PDF, javaldx warning only |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | `c448117f` | 0112fc9b, 02aa1805, 0818571f, 2ea2e5b5 | rc 1, no PDF, pipe error | rc 1, no PDF, javaldx warning only |

"Pipe error" is `ERROR: no valid pipe path found.`, which LibreOffice's launcher (oosplash,
`desktop/unx/source/start.c`) prints when neither `/tmp` nor `/var/tmp` is writable. "javaldx warning only" is
`Warning: failed to launch javaldx - java may not function correctly`: ure-java was not installed, and the launcher
goes on after that warning. These records do not show why soffice still exits 1 with `/tmp` writable.

## Files

- `ghcp-ahp-live-evidence-<run>-<task>.zip`: the artifact. Its sha256 equals `artifact_digest` in the manifest, which
  is the digest GitHub recorded. Besides `toolchain-probe.json`, each holds the runner record (`runner.json`), the
  AppArmor user-namespace receipts (`runner-userns*.json`), the toolchain and shadow checks, the prepared-input record
  and the pinned-source evidence (`source-evidence.json`).
- `manifest.json`: for each artifact, its id, name, run, the run's commit, task, GitHub digest and expiry, the sha256
  of every member, the runner image, and both probe arms as read from `toolchain-probe.json`.

`batch-runner/tests/test_the_ghcp_live_probe_records_match_their_artifacts.py` recomputes the manifest from the zips,
and checks that the runs the dataset card cites show what the card says.

To check one by hand:

```
shasum -a 256 ghcp-ahp-live-evidence-46442104272-2ea2e5b5-257f-42e6-a7dc-93763f28b19d.zip
unzip -p ghcp-ahp-live-evidence-46442104272-2ea2e5b5-257f-42e6-a7dc-93763f28b19d.zip toolchain-probe.json
```
