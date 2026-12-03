# GHCP live capture extracts, exp043

`.github/workflows/ghcp-ahp-live-fixed5.yml` keeps its artifacts for 30 days, so GitHub deletes the exp043 ones on
2026-12-30. This folder keeps the part of each capture artifact that may be published, and the digests of the
artifacts that no other record in this repository holds. It does not copy the full captures or the receipts. Until
2026-12-30, GitHub serves those artifacts to anyone signed in to GitHub. After that, only the repository owner's
private copies remain.

## Files

- `ghcp-ahp-live-capture-<run>-<task>.extract.json`: one extract per capture artifact that holds a handshake. There are
  seven, listed below. `batch-runner/ghcp_capture_extracts.py` wrote each one from the artifact zip. Each extract
  carries the artifact id (`source_artifact_id`), the digest GitHub recorded for the zip (`source_artifact_digest`) and
  the sha256 of the zip's `capture.json` (`source_capture_json_sha256`).
- `artifact_digests.json`: the nine exp043 artifacts that no other record in this repository holds. These are the
  eight receipt artifacts and the 459-byte capture artifact of run 46398656135. That job stopped on
  `live_toolchain_probe_failed` before it started the host, so its capture holds only the stop record and has no
  extract. Each entry has the artifact id, name, size, digest and expiry that the Actions API listed on 2026-12-03,
  and nothing else.

| Run | Task | Mode | Status | Capture artifact |
|---|---|---|---|---|
| [46417124300](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46417124300) | 3baa0009 | rehearsal | rehearsed | 15377248105 |
| [46418344555](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46418344555) | 3baa0009 | paid | stopped (`systemic_stop`) | 15379015251 |
| [46440087303](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46440087303) | 3baa0009 | paid | completed | 15388804506 |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | 0112fc9b | paid | completed | 15391377634 |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | 02aa1805 | paid | completed | 15395675213 |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | 0818571f | paid | completed | 15392128895 |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | 2ea2e5b5 | paid | completed | 15392717727 |

The evidence artifacts of the same eight jobs are kept byte for byte in `../../ghcp_live_probe_records_20261130/`.

## What an extract keeps

An extract keeps only the key paths in `ALLOWLIST` in `batch-runner/ghcp_capture_extracts.py`:

- the task's schema, task id, mode, status, outcome, reason codes and catalog;
- `run` (run id, attempt and commit) and `input_identity` (the hashes of the inputs);
- `timing`, `toolchain` (the LibreOffice probe and the Python imports) and `thread_policy`;
- from `served_settings`: whether the served settings were verified, the reason codes, the reason of each mismatch,
  the request count, the approval, permission and sandbox fields of each thread start, thread start result, thread
  resume and turn start, and the kind, sequence and override key names of each native launch;
- from `handshake`: the named counters and limits, the count of each notification method, the requested session
  policy, the resolved session config values, the client turns sent and the idle read timeouts;
- from `client`: the named counters, status, reason codes and elapsed seconds, and the number of denied approvals and
  answered inputs;
- the size and sha256 of the final answer and of the transcript, and the size, file count and phase of the outputs.

Every UUID except the task id is replaced by an alias. A UUID under `thread_id` becomes `thread-1`, `thread-2` and so
on, and a UUID under `turn_id`, `tool_call_id`, `request_id` or `session_id` becomes `turn-1`, `call-1`, `request-1`
or `session-1`. Any other UUID becomes `id-1`. Each kind is numbered in the order the extract shows it. The run ids
are kept.

## What an extract leaves out

- The keys `budget`, `receipt`, `ledger_reasons` and `usage_rows`. The first three and the pricing of each usage row
  hold the soft-cap ledger figures, and the dataset publisher does not publish them either. From `usage_rows` the
  publisher takes only the token totals GitHub Copilot reported (`ghcp_reported_tokens` in
  `batch-runner/ghcp_ahp_live_publish.py`). The extracts leave those out too. The module also drops any other key
  that names usage, tokens, cost, credits, premium requests, a ledger, a price, a quota or billing.
- The handshake frames, the initialize response, the advertised models, the notification samples and the session
  create requests. They hold client ids, an instance id and channel URIs.
- The text of each denied approval's confirmation title, which the model wrote. Only the count is kept.
- The transcripts, final answers and deliverables. For the five completed tasks, the redacted transcripts, with the
  host's wire frames, and the deliverables are public in the `HyeonSang/exp043_ghcp_fixed5` dataset. Those of the
  rehearsal and the stopped run are in no dataset. Until 2026-12-30 they are in the capture artifacts.

## How to rebuild an extract before 2026-12-30

A capture zip holds the soft-cap ledger figures, and the zips of the rehearsal and the stopped run hold transcripts
that are in no dataset. Keep the zips outside the repository and never commit them. `.gitignore` ignores
`ghcp-ahp-live-capture-*.zip` and `ghcp-ahp-live-receipt-*.zip` in case one is left in the working tree.

Until GitHub deletes an artifact, anyone signed in to GitHub can download it. For example, from the repository root,
with the zip and the rebuilt extract in a new folder outside the repository:

```
zips=$(mktemp -d)
name=ghcp-ahp-live-capture-46442104272-0818571f-5ff7-4d39-9d2c-ced5ae44299e
gh api repos/hyeonsangjeon/gdpval-realworks/actions/artifacts/15392128895/zip > "$zips/$name.zip"
shasum -a 256 "$zips/$name.zip"
python3 -I batch-runner/ghcp_capture_extracts.py "$zips/$name.zip" --artifact-id 15392128895 --output "$zips/rebuilt.json"
cmp "$zips/rebuilt.json" "batch-runner/docs/ghcp_live_capture_extracts_20261204/exp043/$name.extract.json"
```

The sha256 must equal `source_artifact_digest`, and `cmp` must print nothing. The module reads `capture.json` from the
zip without extracting anything, and it will not overwrite an existing output file.

To check all seven at once, download the seven zips into the same folder and run this from `batch-runner/`:

```
GHCP_CAPTURE_ZIPS="$zips" python -m pytest tests/test_ghcp_capture_extracts_are_allowlisted.py
```

To check an entry of `artifact_digests.json`, compare it with the same artifact in
`gh api repos/hyeonsangjeon/gdpval-realworks/actions/runs/<run>/artifacts`.

On 2026-12-04, all seven extracts were rebuilt this way from the private copies, whose sha256 equals the digest
GitHub recorded, and matched byte for byte.

`batch-runner/tests/test_ghcp_capture_extracts_are_allowlisted.py` checks every extract against the allowlist and
its pinned sha256, the run table above against the extracts, and the digest list against the nine artifacts. It
also checks the module on made-up captures.
