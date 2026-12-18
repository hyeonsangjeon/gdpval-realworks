# Grade Run Analysis — exp047_astra_fixed5

- file: `data/grades/exp047_astra_fixed5__judge_gpt-5_6-sol__exp047_v2_sol_max__cfg_63c2f4f88ee9e3a8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_bbe64749533e99ce96c87a411921773ce1d4827f__src_14971c50fe495055__v2.2.json`
- config: `exp047_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 4/5 (errors=1)

## Quality
- avg_score_pct: **65.48**
- critical_item_pass_rate: **0.2273**
- judge_pass_rate: 0.5318
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-18T16:34:47+00:00 → 2026-12-18T16:58:40+00:00
- **wall-clock**: 23.9 min
- sum judge latency: 39.9 min (concurrency factor ≈ 1.67x)
- per-task: avg=479.1s, p50=483.0s, p95=992.8s

## Volume
- total API calls: 568 (main=554, perception=14)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=1,965,918  out=119,695
- main tokens: in=1,907,253 out=115,702; perception tokens: in=58,665 out=3,993
- render: calls=14, latency=0.1 min; usage_complete=True
- per-task avg (in,out): (393184, 23939)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 996.58 | 232 / 727099,48278,561502 / 976.25s | 1 / 5351,1252,0 / 16.57s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 410.64 | 109 / 343714,16042,231443 / 389.29s | 2 / 5400,428,0 / 10.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 485.86 | 108 / 325526,22876,247064 / 441.35s | 9 / 42438,1730,0 / 41.64s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 536.57 | 105 / 510914,28506,362427 / 508.95s | 2 / 5476,583,0 / 11.65s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 29.7 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 992.8 | 233 | (732450, 49530) | 73.47 | True |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 520.6 | 107 | (516390, 29089) | 18.78 | True |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 483.0 | 117 | (367964, 24606) | 69.91 | False |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 399.3 | 111 | (349114, 16470) | 99.77 | False |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 0.0 | 0 | (0, 0) | 0.0 | False |
