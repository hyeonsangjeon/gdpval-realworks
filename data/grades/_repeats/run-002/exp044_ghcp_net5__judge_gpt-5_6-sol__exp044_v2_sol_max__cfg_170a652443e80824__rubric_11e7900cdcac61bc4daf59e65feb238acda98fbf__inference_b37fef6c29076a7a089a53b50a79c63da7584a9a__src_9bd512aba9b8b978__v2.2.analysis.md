# Grade Run Analysis — exp044_ghcp_net5

- file: `data/grades/_repeats/run-002/exp044_ghcp_net5__judge_gpt-5_6-sol__exp044_v2_sol_max__cfg_170a652443e80824__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b37fef6c29076a7a089a53b50a79c63da7584a9a__src_9bd512aba9b8b978__v2.2.json`
- config: `exp044_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 4/5 (errors=1)

## Quality
- avg_score_pct: **92.39**
- critical_item_pass_rate: **0.8636**
- judge_pass_rate: 0.6442
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-09T13:00:31+00:00 → 2026-12-09T13:42:29+00:00
- **wall-clock**: 42.0 min
- sum judge latency: 39.4 min (concurrency factor ≈ 0.94x)
- per-task: avg=473.2s, p50=481.5s, p95=907.9s

## Volume
- total API calls: 448 (main=416, perception=32)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=2,063,294  out=128,076
- main tokens: in=1,969,922 out=118,873; perception tokens: in=93,372 out=9,203
- render: calls=32, latency=0.9 min; usage_complete=True
- per-task avg (in,out): (412659, 25615)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 493.93 | 110 / 370156,23163,234095 / 472.27s | 2 / 5400,391,0 / 9.23s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 959.71 | 142 / 501406,45222,333768 / 796.8s | 20 / 58711,5535,0 / 111.12s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 451.23 | 95 / 277808,19730,205577 / 409.03s | 9 / 26562,1771,0 / 40.04s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 612.94 | 69 / 820552,30758,188841 / 502.2s | 1 / 2699,1506,0 / 25.15s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 30.77 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 907.9 | 162 | (560117, 50757) | 97.06 | False |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 527.4 | 70 | (823251, 32264) | 96.75 | True |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 481.5 | 112 | (375556, 23554) | 98.94 | False |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 449.1 | 104 | (304370, 21501) | 76.79 | False |
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 | (0, 0) | 0.0 | True |
