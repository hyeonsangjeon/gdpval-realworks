# Grade Run Analysis — exp041_sol_retry10

- file: `data/grades/_diagnostic/1e09a65f9576e53b08f9b7d0e89b41a13a581d6f3c143d214f5620c842f1f2f5/_repeats/run-003/exp041_sol_retry10__judge_gpt-5_6-sol__exp041_repair__cfg_b56a3d47f5d2e66c__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__src_ac836868e86ac543__v2.2.json`
- config: `exp041_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 2/2 (errors=0)

## Quality
- avg_score_pct: **95.39**
- critical_item_pass_rate: **1.0**
- judge_pass_rate: 0.9268
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T20:56:36+00:00 → 2027-01-01T21:17:09+00:00
- **wall-clock**: 20.6 min
- sum judge latency: 39.7 min (concurrency factor ≈ 1.93x)
- per-task: avg=1191.4s, p50=1191.4s, p95=1220.9s

## Volume
- total API calls: 380 (main=378, perception=2)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=1,811,830  out=127,562
- main tokens: in=1,803,902 out=126,737; perception tokens: in=7,928 out=825
- render: calls=2, latency=0.0 min; usage_complete=True
- per-task avg (in,out): (905915, 63781)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `5a2d70da-0a42-4a6b-a3ca-763e03f070a5` | 1164.63 | 202 / 831429,60000,508213 / 1161.94s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `efca245f-c24f-4f75-a9d5-59201330ab7a` | 1232.08 | 176 / 972473,66737,483795 / 1205.63s | 2 / 7928,825,0 / 15.23s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 73.23 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `efca245f-c24f-4f75-a9d5-59201330ab7a` | 1220.9 | 178 | (980401, 67562) | 96.57 | False |
| `5a2d70da-0a42-4a6b-a3ca-763e03f070a5` | 1161.9 | 202 | (831429, 60000) | 94.22 | False |
