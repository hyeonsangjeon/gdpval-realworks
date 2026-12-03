# GHCP live host build records, 2026-11-30

These records keep the VS Code agent host build that each `exp043_ghcp_fixed5` session reported in its initialize
response, and the build reported by the rehearsal and the paid canary that ran before those sessions. They are copied
from the `ghcp-ahp-live-capture-*` artifacts of `.github/workflows/ghcp-ahp-live-fixed5.yml`. The workflow keeps those
artifacts for 30 days (`retention-days: 30`), so GitHub deletes them on 2026-12-30.

## What they show

Every job prepared VS Code 1.144.0 (`2c33b50b`), the build pinned in `batch-runner/ghcp_ahp_probe_manifest.json` at
both run commits (`7d419def` and `c448117f`). The evidence zips in `../ghcp_live_probe_records_20261130/` record that
build in `prepared.json`. In its initialize response, every one of them reported a different build: VS Code agent
host 1.148.0 (`661626d0`).

| Run | Commit | Task | Mode | Capture artifact | Prepared | Reported |
|---|---|---|---|---|---|---|
| [46417124300](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46417124300) | `7d419def` | 3baa0009 | rehearsal, no model request | 15377248105 | 1.144.0, `2c33b50b` | 1.148.0, `661626d0` |
| [46418344555](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46418344555) | `7d419def` | 3baa0009 | paid canary, stopped (`systemic_stop`) | 15379015251 | 1.144.0, `2c33b50b` | 1.148.0, `661626d0` |
| [46440087303](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46440087303) | `c448117f` | 3baa0009 | paid | 15388804506 | 1.144.0, `2c33b50b` | 1.148.0, `661626d0` |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | `c448117f` | 0112fc9b | paid | 15391377634 | 1.144.0, `2c33b50b` | 1.148.0, `661626d0` |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | `c448117f` | 02aa1805 | paid | 15395675213 | 1.144.0, `2c33b50b` | 1.148.0, `661626d0` |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | `c448117f` | 0818571f | paid | 15392128895 | 1.144.0, `2c33b50b` | 1.148.0, `661626d0` |
| [46442104272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/46442104272) | `c448117f` | 2ea2e5b5 | paid | 15392717727 | 1.144.0, `2c33b50b` | 1.148.0, `661626d0` |

Run 46398656135, the workflow's first run (a rehearsal), has no record here. Its job stopped on
`live_toolchain_probe_failed` before it started the host, so its capture artifact (459 bytes) holds only the stop
record, with no initialize response.

### Why the build changed

When `code agent host` starts, the pinned 1.144.0 CLI asks the update service for the latest server of its own
quality, stable, and downloads it
([cli/src/commands/agent_host.rs lines 322-338](https://github.com/microsoft/vscode/blob/2c33b50b16c472efe58357d1d2a8a5414bc23fbf/cli/src/commands/agent_host.rs#L322-L338);
[cli/src/tunnels/agent_host.rs lines 638-689](https://github.com/microsoft/vscode/blob/2c33b50b16c472efe58357d1d2a8a5414bc23fbf/cli/src/tunnels/agent_host.rs#L638-L689)).
It then prefers that release once it is downloaded
([cli/src/tunnels/agent_host.rs lines 537-561](https://github.com/microsoft/vscode/blob/2c33b50b16c472efe58357d1d2a8a5414bc23fbf/cli/src/tunnels/agent_host.rs#L537-L561)).
The server the job put in its cache is only a fallback
([lines 578-598](https://github.com/microsoft/vscode/blob/2c33b50b16c472efe58357d1d2a8a5414bc23fbf/cli/src/tunnels/agent_host.rs#L578-L598)).

This account comes from reading the CLI source; the job kept no CLI log. Two pieces of evidence fit it:

- Dates. The update service dates 1.148.0 to 2026-11-24 12:41 UTC and the next stable build, 1.149.0, to 2026-12-01
  22:53 UTC. The controllers of all seven jobs recorded here (four runs) started on 2026-11-30, between 12:23 and
  15:37 UTC, when 1.148.0 was the latest stable build.
- One session's environment. In 0112fc9b, the agent's seventh tool call printed its environment (`env | sort`).
  It shows `VSCODE_CLI_DATA_DIR=/home/runner/work/_temp/ghcp-live/prepared/cli-data` and a `VSCODE_NLS_CONFIG`
  whose messages file is under `prepared/cli-data/servers/Stable-661626d0e72f97806550790a98fb87116c9db825/server/`,
  a server folder the job did not prepare. The JSON keeps six of those variables (`observed_environment`). The
  published transcript of 0112fc9b in the dataset has the same output.

The CLI downloads the server when it starts, before any Codex process exists. The Codex sandbox's network-off setting
(`CODEX_SANDBOX_NETWORK_DISABLED=1` in that environment) applies only to the commands Codex runs. Nothing refused the
newer host either. The job checks the initialize response's `protocolVersion` (1.1.0, which 1.148.0 still reports),
the Codex agent and the GitHub MCP setting, but not `serverInfo` or the host build
(`batch-runner/ghcp_ahp_live_transport.py`, lines 457-466).

Codex stayed at the pinned 0.163.0. Both builds take the Codex SDK location from `VSCODE_AGENT_HOST_CODEX_SDK_ROOT`
([agentHostServerMain.ts line 117 at 661626d0](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/src/vs/platform/agentHost/node/agentHostServerMain.ts#L117);
[line 108 at 2c33b50b](https://github.com/microsoft/vscode/blob/2c33b50b16c472efe58357d1d2a8a5414bc23fbf/src/vs/platform/agentHost/node/agentHostServerMain.ts#L108)),
and the job points it at its own copy (`batch-runner/ghcp_ahp_probe.py`, line 300). The 0112fc9b environment shows
that path and `CODEX_VERSION=0.163.0`. No capture records the path or hash of the Codex binary the host started.
The 1.148.0 server's own `product.json` also names Codex SDK 0.163.0.

Two older notes explain the paid canary's stop and its thread restart with `codexAgent.ts` line numbers from the
pinned 2c33b50b source: the 2026-11-30 thread-policy entry in `CHANGELOG.md`, and
`batch-runner/ghcp_ahp_live_served.py` lines 29-37. The canary ran 661626d0, where the lines those notes cite sit 8
to 26 lines later. Those notes were not rechecked against 661626d0 here.

This folder covers only these seven jobs. Other jobs in this repository that start `code agent host` with outbound
network, such as the `ahp-connection` job of `.github/workflows/agentic-v2-ghcp-sol-gate.yml`
(`batch-runner/ghcp_ahp_connection_transport.py`, line 312), may also have run a newer server than the one they
prepared: the update service has listed a stable build newer than 1.144.0 since 1.144.1 (`261c84cb`) on 2026-11-01
15:44 UTC. Those runs were not checked here.

## Files

`host_build_records.json` holds, for each capture artifact:

- its run, the run's commit and the task;
- the capture's `mode`, `status` and `outcome`, and when its controller started (UTC);
- the artifact id, name, GitHub digest, size, creation time and expiry;
- the sha256 of its `capture.json`;
- these fields of `handshake.initialize_response` in that file: `serverInfo` (name and version; the capture had already
  redacted part of its title), `protocolVersion`, `_meta["vscode.build"]` and each snapshot's `state._meta.hostBuild`;
- for 0112fc9b only, the six environment variables named above (`observed_environment`). The tool call printed 55
  variables, including session and thread ids; the others are not copied.

It also holds the pinned build, the update service dates and the measurements below.

Until 2026-12-30, anyone signed in to GitHub can check a record. Download the artifact
(`gh api repos/hyeonsangjeon/gdpval-realworks/actions/artifacts/<id>/zip`), compare its sha256 with
`artifact.digest`, and compare the sha256 of its `capture.json` with `capture_json_sha256`. All seven matched on
2026-12-03.

The rest of each `capture.json` is not copied. Besides the inputs and outputs, it holds the run's budget and soft-cap
ledger fields, which the dataset publisher never publishes (`INTERNAL_KEY` in `batch-runner/ghcp_ahp_live_publish.py`,
lines 148-149). The `HyeonSang/exp043_ghcp_fixed5` dataset (revision `872d00df5961d197ce3041b1d2dc50806251f0dc`)
publishes the redacted transcripts and the deliverables of the five sessions. It has nothing from the rehearsal or the
canary, and its transcripts do not include the initialize response.

`tests/test_the_exp043_sessions_ran_a_newer_host_than_the_job_prepared.py` checks these records against the evidence
zips' `prepared.json`, the update service dates and the table above.

## Measured on 2026-12-03

- The 1.148.0 server archive,
  `https://vscode.download.prss.microsoft.com/dbazure/download/stable/661626d0e72f97806550790a98fb87116c9db825/vscode-server-linux-x64.tar.gz`:
  245,257,683 bytes, sha256 `4d1e2a075a35c177e583625196c7ce18271fe18a6f138f6bec5ad76b4cb4ec9e`. Its `product.json`
  gives version 1.148.0, commit `661626d0e72f97806550790a98fb87116c9db825`, quality stable, build date
  2026-11-24T11:26:34+01:00 (the date every session reported in `_meta["vscode.build"]`), and Codex SDK 0.163.0
  (`agentSdks.codex`), the version the job pinned.
- The update service
  (`https://update.code.visualstudio.com/api/versions/commit:<commit>/server-linux-x64/stable`) gives 1.148.0 the
  timestamp 2026-11-24T12:41:13Z and 1.149.0 (`fd90a6deb021003d28f232fd2199a70348aa3d28`) 2026-12-01T22:53:07Z. Its list
  of stable server commits (`https://update.code.visualstudio.com/api/commits/stable/server-linux-x64`) starts with
  1.149.0 and then 1.148.0, so 1.149.0 was the latest stable build that day.
