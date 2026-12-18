# Astra pre-registration, amendment 2: P0's second attempt and the egress check

Dated 2026-12-18. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and
`docs/astra-preregistration-amendment-1.md` (dated 2026-12-18). Both are unchanged. This amendment changes
no run, panel, rule, cap or booking basis. It records P0's second attempt, which ran after amendment 1's fix,
and the owner's decision on the plugin-marketplace egress check that section 3 assigned to P0. It approves
no paid step: P1 needs its own owner approval.

## 1. P0, attempt 2

Run [50285547137](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50285547137), main
`6cf5a238082dbc11fd6003ddf44ea03bf45f8aba` (amendment 1's fix), 2026-12-18 11:26 UTC:
`deployment=gpt-6-astra`, `native_only=true`, `send_request=true`, `prompt=tool-probe`, the same inputs as
attempt 1. Placed on Azure at the first placement; Azure login succeeded. The record passed the workflow's
check that it names no resource and carries no token, and the two redacted response artifacts passed its
receipt and masking check.

The turn sent two requests to the provider (the attempt's limit is 32; none was blocked). Section 11's checks:

| Check (section 11) | Observed |
|---|---|
| Served model | `gpt-6-astra` in both provider responses (`response-0001.json`, `response-0002.json`). The response bodies do not carry the dated version (`not_reported`). |
| Effort | `reasoning_effort` `max` in both responses |
| Window | the client setting was 1,000,000 (`model_context_window`). The responses report none; window honouring is measured later, not a stop. |
| Content filter | nothing stopped or changed the turn: both responses HTTP 200 and complete, the turn `completed`, and the final reply matched the instruction |
| Unknown event or item types | none: the rollout audit reports 0 unknown types and only the slug `gpt-6-astra`. The turn's items were a user message, agent messages, a file change, two command executions and a reasoning item. |
| Dropped tool calls | none: the file change and the commands ran, and `tool_probe.txt` held the expected reply |
| Model notifications | no `model/rerouted` among the turn's 37 notifications |

P0 passes section 11. The Foundry path continues, and the Codex 0.163.0 branch is not taken.

## 2. Plugin-marketplace egress at session start

Section 3 says P0 checks plugin-marketplace egress at session start. The diagnostic has no instrument for
it: it records the provider traffic that passes through its loopback and nothing else, so neither attempt
measured that egress. On 2026-12-18 the owner chose to record it as not measured by P0, rather than add an
instrument, which would change pinned files. The $0 loopback showed the same session-start behaviour for
Sol and Astra, so the two arms share it.

## 3. Not established by P0

- Long-context behaviour: the probe's requests are a few tens of thousands of tokens.
- Sub-agent behaviour: the probe asks for none, and the rollout audit only records.
- The served model of turns beyond the two provider response artifacts.
- Any benchmark claim: one probe on one deployment says nothing about task quality, cost at scale or the
  batch path.
