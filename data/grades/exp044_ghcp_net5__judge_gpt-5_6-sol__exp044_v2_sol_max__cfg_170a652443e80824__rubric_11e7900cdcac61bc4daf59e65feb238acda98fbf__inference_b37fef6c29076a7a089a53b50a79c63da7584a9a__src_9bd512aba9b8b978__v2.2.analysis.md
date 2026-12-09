# Grade Run Analysis — exp044_ghcp_net5

- file: `data/grades/exp044_ghcp_net5__judge_gpt-5_6-sol__exp044_v2_sol_max__cfg_170a652443e80824__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b37fef6c29076a7a089a53b50a79c63da7584a9a__src_9bd512aba9b8b978__v2.2.json`
- config: `exp044_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 4/5 (errors=1)

## Quality
- avg_score_pct: **92.34**
- critical_item_pass_rate: **0.8636**
- judge_pass_rate: 0.6404
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-09T11:50:46+00:00 → 2026-12-09T12:32:09+00:00
- **wall-clock**: 41.4 min
- sum judge latency: 39.4 min (concurrency factor ≈ 0.95x)
- per-task: avg=472.7s, p50=455.1s, p95=947.6s

## Volume
- total API calls: 450 (main=418, perception=32)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=2,104,495  out=130,315
- main tokens: in=2,011,123 out=122,267; perception tokens: in=93,372 out=8,048
- render: calls=32, latency=0.7 min; usage_complete=True
- per-task avg (in,out): (420899, 26063)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 465.43 | 109 / 366933,19343,229487 / 445.02s | 2 / 5400,379,0 / 10.08s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 989.49 | 146 / 519306,45925,353739 / 831.97s | 20 / 58711,5146,0 / 115.64s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 446.67 | 95 / 276628,21610,205100 / 405.46s | 9 / 26562,1637,0 / 39.67s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 581.43 | 68 / 848256,35389,198162 / 501.91s | 1 / 2699,886,0 / 13.97s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 30.35 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 947.6 | 166 | (578017, 51071) | 97.18 | False |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 515.9 | 69 | (850955, 36275) | 96.74 | True |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 455.1 | 111 | (372333, 19722) | 98.94 | False |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 445.1 | 104 | (303190, 23247) | 76.52 | False |
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 | (0, 0) | 0.0 | True |
