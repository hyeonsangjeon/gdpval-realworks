# Grade Run Analysis — exp043_ghcp_fixed5

- file: `data/grades/exp043_ghcp_fixed5__judge_gpt-5_6-sol__exp043_v2_sol_max__cfg_c6adbdd9f7f3ca09__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_059429fa2dda7d1be909140bad4d83096344d520__src_6f17ba3c310b5a82__v2.2.json`
- config: `exp043_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 4/5 (errors=1)

## Quality
- avg_score_pct: **70.81**
- critical_item_pass_rate: **0.1818**
- judge_pass_rate: 0.5431
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-01T05:27:41+00:00 → 2026-12-01T06:05:20+00:00
- **wall-clock**: 37.6 min
- sum judge latency: 36.1 min (concurrency factor ≈ 0.96x)
- per-task: avg=433.3s, p50=447.4s, p95=712.7s

## Volume
- total API calls: 497 (main=464, perception=33)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=1,773,998  out=111,627
- main tokens: in=1,681,626 out=104,556; perception tokens: in=92,372 out=7,071
- render: calls=33, latency=1.0 min; usage_complete=True
- per-task avg (in,out): (354800, 22325)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 416.74 | 111 / 368376,18448,231727 / 390.43s | 2 / 5400,483,0 / 10.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 769.35 | 135 / 485236,36090,310227 / 619.67s | 20 / 58711,4618,0 / 93.04s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 449.36 | 100 / 295727,19995,221309 / 409.91s | 9 / 22863,1483,0 / 37.52s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 622.6 | 118 / 532287,30023,315610 / 595.61s | 2 / 5398,487,0 / 10.16s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 27.6 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 712.7 | 155 | (543947, 40708) | 97.47 | False |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 605.8 | 120 | (537685, 30510) | 13.99 | True |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 447.4 | 109 | (318590, 21478) | 72.68 | False |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 400.4 | 113 | (373776, 18931) | 99.09 | False |
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 | (0, 0) | 0.0 | True |
