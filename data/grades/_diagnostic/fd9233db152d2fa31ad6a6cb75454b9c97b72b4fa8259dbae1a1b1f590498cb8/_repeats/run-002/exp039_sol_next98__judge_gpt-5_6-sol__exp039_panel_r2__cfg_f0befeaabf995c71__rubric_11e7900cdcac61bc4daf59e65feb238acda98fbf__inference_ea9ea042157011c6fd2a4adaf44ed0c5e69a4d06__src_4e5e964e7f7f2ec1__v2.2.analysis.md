# Grade Run Analysis — exp039_sol_next98

- file: `data/grades/_diagnostic/fd9233db152d2fa31ad6a6cb75454b9c97b72b4fa8259dbae1a1b1f590498cb8/_repeats/run-002/exp039_sol_next98__judge_gpt-5_6-sol__exp039_panel_r2__cfg_f0befeaabf995c71__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__src_4e5e964e7f7f2ec1__v2.2.json`
- config: `exp039_panel_r2` (model=gpt-5.6-sol, effort=max)
- tasks: 7/7 (errors=0)

## Quality
- avg_score_pct: **77.68**
- critical_item_pass_rate: **0.8**
- judge_pass_rate: 0.6825
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-18T22:55:31+00:00 → 2026-12-19T00:05:57+00:00
- **wall-clock**: 70.4 min
- sum judge latency: 88.2 min (concurrency factor ≈ 1.25x)
- per-task: avg=756.2s, p50=807.3s, p95=1152.8s

## Volume
- total API calls: 974 (main=968, perception=6)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=4,469,393  out=337,703
- main tokens: in=4,452,907 out=335,532; perception tokens: in=16,486 out=2,171
- render: calls=6, latency=0.1 min; usage_complete=True
- per-task avg (in,out): (638485, 48243)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1155.02 | 182 / 682862,76366,487665 / 1145.52s | 1 / 2777,360,0 / 7.26s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `19403010-3e5c-494e-a6d3-13594e99f6af` | 894.43 | 189 / 607672,54342,446464 / 873.69s | 2 / 5411,811,0 / 17.32s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4de6a529-4f61-41a1-b2dc-64951ba03457` | 584.17 | 98 / 437125,37818,232963 / 574.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `575f8679-b4c1-47a2-8e96-d570d4ed9269` | 567.24 | 105 / 992254,36708,218855 / 562.47s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6974adea-8326-43fa-8187-2724b15d9546` | 809.06 | 147 / 513370,51741,316818 / 807.34s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6a900a40-8d2b-4064-a5b1-13a60bc173d8` | 446.7 | 95 / 287335,23512,221298 / 428.75s | 2 / 5599,799,0 / 15.62s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d` | 924.31 | 152 / 932289,55045,327498 / 855.37s | 1 / 2699,201,0 / 6.09s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 46.98 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1152.8 | 183 | (685639, 76726) | 50.28 | True |
| `19403010-3e5c-494e-a6d3-13594e99f6af` | 891.0 | 191 | (613083, 55153) | 82.46 | False |
| `76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d` | 861.5 | 153 | (934988, 55246) | 74.66 | False |
| `6974adea-8326-43fa-8187-2724b15d9546` | 807.3 | 147 | (513370, 51741) | 80.98 | False |
| `4de6a529-4f61-41a1-b2dc-64951ba03457` | 574.0 | 98 | (437125, 37818) | 76.02 | False |
