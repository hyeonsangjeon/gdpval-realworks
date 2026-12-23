# gpt-6.2-astra pre-registration, amendment 1: one stop sign no longer stops the run by itself

Dated 2026-12-23. This file names `docs/astra62-preregistration.md` and does not edit it. It changes how one sign of
its section 7 is acted on, for the rest of exp060_a62_head45. It changes no other sign, no ceiling, no score rule and no
published figure. It was written after the first part had run, and before anyone had read an answer or a score.

## 1. What happened

The first part (GitHub run 51241561422) started 14 of the 45 tasks. Thirteen left their files. One, be830ca0, was cut
off while the answer was coming in ("error decoding response body"), which section 5 counts as Azure's loss.

Eleven of the twelve signs were clear. One was met: new input was 53,505 tokens per task, and the line is 54,035. So
the second part was not sent, and the owner was asked.

## 2. Why it did not look like a fault

| Average per task, the same 14 tasks | gpt-6.2-astra | gpt-6-astra (exp048) |
|---|---|---|
| New input tokens | 53,505 | 76,534 |
| Cached input tokens | 908,672 | 1,141,483 |
| Output tokens | 42,018 | 39,613 |

- The task that was cut off pulls the average down. Over the other 13 it is 55,720, inside the line.
- The line comes from gpt-6-astra's average over all 45 tasks, 81,053. On these 14 its own average is lower.
- gpt-6.2-astra read less and wrote slightly more, and every task that ran to its end left a file.

This does not prove that nothing is wrong. It shows no sign of missing files or failed tools.

## 3. The owner's decision

The owner was told all of this, with the recommendation to go on, and was asked whether to send the second part on these
terms. The owner answered on 2026-12-23 at 08:41 UTC: "계속" ("Go on"). The terms:

1. The second part is sent.
2. If new input under 54,035 tokens per task is the only thing met after a later part, the run goes on without asking,
   up to the 45th task.
3. If that average falls under 40,000, we stop and ask again. That is about half of gpt-6-astra's.
4. Every other sign, and the other limits of the token sign, stop the run as before.

The same holds for the judging, which section 7 also holds back while a sign is met. The ceiling stays at USD 475.

## 4. What this costs

The sign was there to show a broken setup early. With the lower line, a fault that only makes the model read 33 to 51
percent less than gpt-6-astra would no longer stop the run. The report of exp060 says so, and gives the tokens of all 45
tasks beside gpt-6-astra's.
