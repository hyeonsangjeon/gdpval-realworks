# Astra pre-registration, amendment 14: the owner's answer on HTTP 408

Dated 2026-12-23. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 13, and edits
none of them. It changes no rule, no cap and no published figure. It records an answer that amendment 13 did not have.

## 1. What was open

Amendment 13 counts two kinds of failure as Azure's when they end before our own limit of 1,800 seconds: "request timed
out" and HTTP 408. The owner had decided the first kind. For the second it says: "The owner was not asked about HTTP
408." Two tasks of exp052_astra_rest88 rest on it: 24d1e93f and a45bc83b.

`docs/astra62-preregistration.md`, section 5, says the same about gpt-6.2-astra's run.

## 2. The answer

On 2026-12-23 the owner was told that these two tasks ended on an error that Azure itself had sent. The choice was to
solve them again, which was recommended, or to leave them at 0. The owner answered at about 04:25 UTC: "둘 다 추천. 1번
추천, 2번 추천." ("The recommendation for both. Number 1 as recommended, number 2 as recommended.") Number 2 was this
question. Number 1 was about downloading the runs' records.

So the rule of amendment 13 stands as written, and both of its halves are now the owner's decision:

- 24d1e93f and a45bc83b are solved once more in the one retry round, inside the USD 1,750 of amendment 9. If Azure ends
  that attempt too, the task stays a zero.
- For gpt-6.2-astra, HTTP 408 counts as Azure's loss, as section 5 of its pre-registration already says.

## 3. What was known at the time

- **gpt-6-astra.** The scores of exp048, exp050 and all of exp052 were final and public. The two tasks had no score to
  look at, because an attempt that leaves no file is not judged. With unjudged tasks as 0, solving them again can only
  raise the 220's average or leave it where it is, by at most 0.91 points (2 of 220).
- **gpt-6.2-astra.** The first part of exp060_a62_head45 had been solving since 03:56 UTC, under the rule it was
  registered with. Nobody had read an answer or a failure of that run.
