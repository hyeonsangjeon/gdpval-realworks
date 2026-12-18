# Grade Run Analysis — exp037_sol_first25

- file: `data/grades/_diagnostic/0da865d6d10ce9c3e2a505d9a221f3d609cf4bfb4e5a1fe4d9f99fcf45f7c27e/_repeats/run-002/exp037_sol_first25__judge_gpt-5_6-sol__exp037_panel_r2__cfg_be367c3034f1ee1e__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_9bb5203acfdd2fb9__v2.2.json`
- config: `exp037_panel_r2` (model=gpt-5.6-sol, effort=max)
- tasks: 2/2 (errors=0)

## Quality
- avg_score_pct: **85.63**
- critical_item_pass_rate: **1.0**
- judge_pass_rate: 0.6842
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-18T22:13:52+00:00 → 2026-12-18T22:25:57+00:00
- **wall-clock**: 12.1 min
- sum judge latency: 19.6 min (concurrency factor ≈ 1.62x)
- per-task: avg=588.0s, p50=588.0s, p95=718.6s

## Volume
- total API calls: 220 (main=216, perception=4)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=853,406  out=75,228
- main tokens: in=842,532 out=73,950; perception tokens: in=10,874 out=1,278
- render: calls=4, latency=0.0 min; usage_complete=True
- per-task avg (in,out): (426703, 37614)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `045aba2e-4093-42aa-ab7f-159cc538278c` | 468.45 | 91 / 350120,27261,239964 / 437.08s | 3 / 8097,1028,0 / 20.28s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0ec25916-1b5c-4bfe-93d3-4e103d860f3a` | 724.46 | 125 / 492412,46689,356729 / 713.68s | 1 / 2777,250,0 / 4.96s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 36.45 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `0ec25916-1b5c-4bfe-93d3-4e103d860f3a` | 718.6 | 126 | (495189, 46939) | 95.45 | False |
| `045aba2e-4093-42aa-ab7f-159cc538278c` | 457.4 | 94 | (358217, 28289) | 75.82 | False |
