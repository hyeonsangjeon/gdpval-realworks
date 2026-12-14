# Grade Run Analysis — exp045_ghcp_off5

- file: `data/grades/exp045_ghcp_off5__judge_gpt-5_6-sol__exp045_v2_sol_max__cfg_d2223b8a22a631c4__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_d1d831e5d46fbdfd7fae296963896e440c9d4578__src_39bf454d3596bbf5__v2.2.json`
- config: `exp045_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 4/5 (errors=1)

## Quality
- avg_score_pct: **73.78**
- critical_item_pass_rate: **0.2727**
- judge_pass_rate: 0.5581
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-14T10:09:57+00:00 → 2026-12-14T10:56:32+00:00
- **wall-clock**: 46.6 min
- sum judge latency: 45.4 min (concurrency factor ≈ 0.97x)
- per-task: avg=544.4s, p50=502.9s, p95=1135.1s

## Volume
- total API calls: 516 (main=483, perception=33)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=2,057,468  out=131,831
- main tokens: in=1,968,741 out=123,549; perception tokens: in=88,727 out=8,282
- render: calls=33, latency=0.7 min; usage_complete=True
- per-task avg (in,out): (411494, 26366)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 466.82 | 110 / 389291,16297,232316 / 436.52s | 2 / 5400,620,0 / 14.85s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 1177.43 | 158 / 556960,54254,405812 / 1015.98s | 20 / 58711,5050,0 / 119.07s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 504.08 | 99 / 294956,21260,218590 / 453.99s | 9 / 19218,1872,0 / 48.87s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 647.36 | 116 / 727534,31738,495230 / 619.02s | 2 / 5398,740,0 / 13.91s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 34.17 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `2ea2e5b5-257f-42e6-a7dc-93763f28b19d` | 1135.1 | 178 | (615671, 59304) | 97.82 | False |
| `0818571f-5ff7-4d39-9d2c-ced5ae44299e` | 632.9 | 118 | (732932, 32478) | 23.21 | True |
| `3baa0009-5a60-4ae8-ae99-4955cb328ff3` | 502.9 | 108 | (314174, 23132) | 74.38 | False |
| `0112fc9b-c3b2-4084-8993-5a4abb1f54f1` | 451.4 | 112 | (394691, 16917) | 99.7 | False |
| `02aa1805-c658-4069-8a6a-02dec146063a` | 0.0 | 0 | (0, 0) | 0.0 | True |
