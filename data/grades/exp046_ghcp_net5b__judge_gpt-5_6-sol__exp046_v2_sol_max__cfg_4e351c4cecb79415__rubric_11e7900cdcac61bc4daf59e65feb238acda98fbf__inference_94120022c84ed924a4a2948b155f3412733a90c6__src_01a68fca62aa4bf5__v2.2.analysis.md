# Grade Run Analysis — exp046_ghcp_net5b

- file: `data/grades/exp046_ghcp_net5b__judge_gpt-5_6-sol__exp046_v2_sol_max__cfg_4e351c4cecb79415__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_94120022c84ed924a4a2948b155f3412733a90c6__src_01a68fca62aa4bf5__v2.2.json`
- config: `exp046_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 4/5 (errors=1)

## Quality
- avg_score_pct: **91.78**
- critical_item_pass_rate: **0.1364**
- judge_pass_rate: 0.7828
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-14T11:19:24+00:00 → 2026-12-14T11:52:13+00:00
- **wall-clock**: 32.8 min
- sum judge latency: 48.2 min (concurrency factor ≈ 1.47x)
- per-task: avg=578.2s, p50=508.1s, p95=972.1s

## Volume
- total API calls: 619 (main=588, perception=31)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=1,990,404  out=137,762
- main tokens: in=1,903,430 out=131,294; perception tokens: in=86,974 out=6,468
- render: calls=31, latency=0.8 min; usage_complete=True
- per-task avg (in,out): (398081, 27552)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 975.13 | 225 / 704217,45834,535484 / 964.32s | 1 / 2699,338,0 / 7.79s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 453.67 | 113 / 370281,18758,242015 / 445.55s | 1 / 2701,177,0 / 4.81s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 1005.06 | 152 / 538385,44279,382291 / 850.71s | 20 / 58711,4540,0 / 109.61s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 509.69 | 98 / 290547,22423,215293 / 462.19s | 9 / 22863,1413,0 / 45.89s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 35.98 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 972.1 | 226 | (706916, 46172) | 98.66 | False |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 960.3 | 172 | (597096, 48819) | 97.71 | False |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 508.1 | 107 | (313410, 23836) | 70.98 | False |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 450.4 | 114 | (372982, 18935) | 99.77 | False |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 0.0 | 0 | (0, 0) | 0.0 | True |
