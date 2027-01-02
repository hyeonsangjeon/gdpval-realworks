# Grade Run Analysis — exp040_sol_last97

- file: `data/grades/_diagnostic/796d01b86db5ceac7b69bed06ec4a20594727d34d493290a52056024f7044f43/_repeats/run-003/exp040_sol_last97__judge_gpt-5_6-sol__exp040_repair__cfg_852b9cfe1634c9fb__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__src_fe76bb2903d14338__v2.2.json`
- config: `exp040_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 4/4 (errors=0)

## Quality
- avg_score_pct: **92.73**
- critical_item_pass_rate: **0.5**
- judge_pass_rate: 0.754
- judge_error_rate: 0.1818
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T23:33:02+00:00 → 2027-01-02T00:03:42+00:00
- **wall-clock**: 30.7 min
- sum judge latency: 43.5 min (concurrency factor ≈ 1.42x)
- per-task: avg=651.9s, p50=732.0s, p95=794.5s

## Volume
- total API calls: 435 (main=424, perception=11)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=3,278,258  out=144,154
- main tokens: in=3,248,368 out=137,386; perception tokens: in=29,890 out=6,768
- render: calls=11, latency=0.1 min; usage_complete=True
- per-task avg (in,out): (819564, 36038)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `a73fbc98-90d4-4134-a54f-2b1d0c838791` | 804.35 | 113 / 477310,46942,325321 / 794.53s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | task_visual_budget_exceeded:37 |
| `a95a5829-34bb-40f3-993b-558aed6dcdef` | 351.94 | 64 / 480351,18567,138036 / 348.98s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b39a5aa7-cd1b-47ad-b249-90afd22f8f21` | 754.5 | 115 / 1827349,43893,694578 / 744.5s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `e6429658-4de1-42dd-a9e0-2d2b9b02fb10` | 733.82 | 132 / 463358,27984,292452 / 606.11s | 11 / 29890,6768,0 / 113.48s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: task_visual_budget_exceeded:37
- projected_220_wall_hours: 40.4 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `a73fbc98-90d4-4134-a54f-2b1d0c838791` | 794.5 | 113 | (477310, 46942) | 88.37 | False |
| `b39a5aa7-cd1b-47ad-b249-90afd22f8f21` | 744.5 | 115 | (1827349, 43893) | 92.9 | False |
| `e6429658-4de1-42dd-a9e0-2d2b9b02fb10` | 719.6 | 143 | (493248, 34752) | 98.53 | False |
| `a95a5829-34bb-40f3-993b-558aed6dcdef` | 349.0 | 64 | (480351, 18567) | 91.11 | True |
