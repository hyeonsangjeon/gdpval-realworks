# Astra pre-registration, amendment 13: timeouts that were Azure's

Dated 2026-12-23. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 12, and edits
none of them. For gpt-6-astra's 220 (amendment 9) it changes how two kinds of failure are classed, so that the one
retry round takes them. It was written after the losses were known. It decides nothing about H1 and changes no
published figure.

## 1. The two kinds

Amendment 9, section 4 solves once more every task whose attempt ended Azure-side, as section 6 of the
pre-registration classes it. Section 6 names HTTP 5xx, 429, "high demand", a stream disconnect, and a transport or
response-body error. Four of exp052_astra_rest88's 88 tasks ended on two messages it does not name:

| Task | GitHub run | Logged (UTC) | Turn ran (seconds) | Message |
|---|---|---|---|---|
| 9a8c8e28-ce76-408b-83c3-488422892e58 | 50818404897 | 2026-12-21 16:40:19 | 1,212 | request timed out |
| a941b6d8-4289-4500-b45a-f8e4fc94a724 | 50854748317 | 2026-12-21 18:56:58 | 1,351 | request timed out |
| 24d1e93f-9018-45d4-b522-ad89dfd78079 | 50756267197 | 2026-12-21 10:46:44 | 641 | unexpected status 408 Request Timeout |
| a45bc83b-22f9-4def-8d89-9c5661b2b86f | 50785610103 | 2026-12-21 12:59:49 | 1,262 | unexpected status 408 Request Timeout |

Neither is our own limit. A turn that reaches it runs 1,800 seconds and ends on "the Codex turn exceeded 1800 seconds
and was interrupted". Three other exp052 tasks did: d025a41c, 3a4c347c and 5e2b6aab.

**What the rule as written does with them.** Step 2 files "request timed out" and our own limit under one category,
`timeout`. So 9a8c8e28 and a941b6d8 scored 0 as the model's failure, and no retry could take them. It files HTTP 408 as
a failure without a cause, `turn_failed`. Section 6 has such a row looked up in the job log and counts it as Azure's
only when the log names a fault on its list. HTTP 408 is not on that list, so 24d1e93f and a45bc83b would have stayed
zeros too, with a question to the owner.

## 2. The owner's decision

On 2026-12-22 the owner was told three things about 9a8c8e28 and a941b6d8. They had not reached our 30-minute limit;
Azure had cut them off after 20 and 23 minutes. The rule as written scores them 0, like our own limit. Letting them be
retried would change a rule after the results were seen. Asked whether to solve the two again or leave them at 0, the
owner answered on 2026-12-22 at about 17:10 UTC: "다시 푸는 게 나을 것 같아. 애저에서 끄는 거니까. ... 끊기는 게 어쨌든
장애기는 하겠지만 그게 AI 성능은 아니잖아." ("Solving them again seems better, because it is Azure that cuts them off.
... Being cut off is an outage, but it is not the AI's performance.")

**The owner was not asked about HTTP 408.** That it counts as Azure's is this file's reading of section 6, not his
answer. HTTP 408 is the service's own reply that the operation timed out, so it is read as a fault of the same kind as
those on section 6's list, and his reason fits it as well.

## 3. The rule

In exp048, exp050, exp052, exp053 and their retry run, an attempt is Azure-side when it ended before our own limit of
1,800 seconds on one of these:

1. "request timed out", reported by the Codex client for a request to the model;
2. HTTP 408.

It holds for every such attempt, whoever it helps. An attempt that reached our own limit stays a zero and is not
retried.

**A loss is named, never inferred.** `docs/astra-lost-tasks.json` names each one of either kind with its run, its task,
its GitHub run and its line in the job log. The address that an HTTP 408 line holds is left out. A timeout that ended
before our own limit and is not on the list has to be looked up before anything is composed. If its line holds neither
message, it is listed as `not_azure` and stays a zero.

**One retry, as before.** A retried task gets one new attempt with the full limit, the same setup and the same judge,
inside the USD 1,750 of amendment 9. If Azure ends that one too, the task stays a zero.

**exp053 was still running when this was written.** Its losses are read under the same rule. Each one of either kind
joins the list before the retry run is registered.

## 4. What it changes

- **The first attempts' scores: nothing.** These tasks are zeros there. The composite shows the first attempts and the
  scores with the retry side by side.
- **The scores with the retry.** With unjudged tasks as 0, the four named tasks can only raise the score or leave it
  where it is, by at most 1.82 points (4 of 220). The two that the owner was asked about account for at most 0.91 of
  that. The average over judged tasks can move either way.
- **Published figures: nothing.** No task of the Sol 220 (exp042), of P2 or of P2b ended on either message.

## 5. Disclosures

- **The rule was written after the losses were known, and after many scores were.** When the owner decided, the 45 tasks
  of exp048 and exp050 and the first 41 of exp052's 88 were already graded and public. None of the four tasks had a score
  to look at: an attempt that leaves no deliverable is not judged. But it was known that the change can only help
  gpt-6-astra's score with unjudged tasks as 0. The composite's pages say how many retried tasks rest on this file, and
  name them.
- **What the log does not say.** For "request timed out" it shows that the request got no answer in time and that our
  limit was still 588 and 449 seconds away. It does not say which end of the connection gave up. Section 6 already counts
  the same event under other words as Azure-side: "stream disconnected before completion: idle timeout waiting for SSE"
  (dfb4e0cd). HTTP 408 did come from the service, 1,159 and 538 seconds before our limit.

## 6. What enforces it

- `scripts/sol_stage_readout.py` reads the list. A loss it gives the verdict `azure_timeout` is Azure-side in the
  outcome classes, counted with infrastructure, and replaceable by `--retry-stage`. The readout refuses the verdict when
  the line holds neither message, when the row is another kind of loss or another GitHub run's, and when the turn reached
  the run's own limit. It prints each entry with its log line.
- `scripts/compose_full220.py` refuses the composite while a timeout that ended before our own limit, or a failure
  without a cause, is not looked up. `--retry-list` names each of them, so that none is passed over.
- `scripts/aggregate-grades.mjs` lets a composed card replace a timeout only if the list gives it to Azure.
- `scripts/__tests__/test_azure_timeouts.py` holds all of this, and that our own limit refuses.
