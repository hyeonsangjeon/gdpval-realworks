# Astra pre-registration, amendment 1: P0's first attempt and the capture fix

Dated 2026-12-18. This file names `docs/astra-preregistration.md` (dated 2026-12-17), which says nothing in
it changes after P0's dispatch starts and that a later change is a new dated file. That file is unchanged.
This amendment changes no run, panel, rule, cap or booking basis. It records what P0's first attempt
showed, the harness defect that stopped it, and the fix. It approves no paid step: P0 is repeated only with
the owner's yes.

## 1. P0, attempt 1

Run [50170532159](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50170532159), main
`d16d85faf58a700e63b14b5fadb558c50f9b08db`, 2026-12-17 22:14 UTC: `deployment=gpt-6-astra`,
`native_only=true`, `send_request=true`, `prompt=tool-probe`. Placed on Azure; Azure login succeeded.

What the provider returned (one request; the redacted response artifact `response-0001.json`):

| Check (section 11) | Observed |
|---|---|
| Served model | response `model` `gpt-6-astra`; header `x-ms-served-model` `gpt-6-astra-2026-09-03` (the dated form) |
| Effort | `reasoning.effort` `max` |
| Window | not reported by the response (a Responses object carries none; not a stop, as in section 11); the client setting was 1,000,000 |
| Content filter | none: HTTP 200, `status` `completed`, a complete stream |
| Model notifications | no `model/rerouted` |
| Model output | one message and one `exec` tool call: the tool probe's file write and command |

The turn still failed. Foundry's `x-ratelimit-key` response header carried the deployment name,
`gpt-6-astra`. The response capture (`batch-runner/gpt56_native_response_capture.py`) treats that header as
a secret and used its value to redact every string it records, so the recorded fields read
`"model": "[REDACTED]"`. The served model became `not_reported`, the capture stopped the turn on
`served_model_unverified`, and the loopback returned 502 to Codex before it received the tool call. No tool
ran and there is no final reply.

Under section 11 this is neither a served-model, effort, window or filter failure (each was observed as
required) nor a Codex event or dropped-tool-call case (Codex never received the response). It is a harness
defect. P0 is repeated after the fix.

## 2. The fix

A response-header value that is exactly a served-model name the capture accepts
(`NATIVE_DIAGNOSTIC_MODELS`, public in this repository) is no longer used as a redaction secret. The header
itself is still written as `[REDACTED]`. Any other value of the header, another deployment's name, request
headers and private values (the resource host) stay secrets.

The batch path uses the same capture (`core/codex_runner.py`), so without the fix every P1 task would have
stopped the same way. `core/` is not changed.

Tests: `batch-runner/tests/test_astra_ratelimit_key_is_the_deployment.py` (the fixed behaviour for Astra,
its dated form and Sol, over JSON and SSE; other keys and other deployments' names still redact; the
exemption is for response headers only; P0's failure replayed against the pre-fix bytes).
`batch-runner/tests/test_astra_ratelimit_key_overlay.py` pins the byte delta and is undone before PR-B's
overlay, so the tests that pin the pre-PR-B bytes still prove these are the only two changes.

## 3. Not established by attempt 1

- Tool execution: the tool call never reached Codex.
- Plugin-marketplace egress at session start (section 3): the diagnostic records no network traffic outside
  the provider loopback, so attempt 1 says nothing about it.
