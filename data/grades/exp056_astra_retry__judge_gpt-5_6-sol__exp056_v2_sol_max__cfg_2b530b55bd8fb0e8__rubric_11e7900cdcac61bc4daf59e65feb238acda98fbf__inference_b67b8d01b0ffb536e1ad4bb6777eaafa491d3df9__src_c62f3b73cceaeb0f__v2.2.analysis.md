# Grade Run Analysis — exp056_astra_retry

- file: `data/grades/exp056_astra_retry__judge_gpt-5_6-sol__exp056_v2_sol_max__cfg_2b530b55bd8fb0e8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b67b8d01b0ffb536e1ad4bb6777eaafa491d3df9__src_c62f3b73cceaeb0f__v2.2.json`
- config: `exp056_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 10/12 (errors=2)

## Quality
- avg_score_pct: **81.82**
- critical_item_pass_rate: **0.7568**
- judge_pass_rate: 0.5839
- judge_error_rate: 0.1908
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-24T12:31:59+00:00 → 2026-12-24T14:45:47+00:00
- **wall-clock**: 133.8 min
- sum judge latency: 148.2 min (concurrency factor ≈ 1.11x)
- per-task: avg=741.2s, p50=882.1s, p95=1356.5s

## Volume
- total API calls: 1397 (main=1346, perception=51)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=5,521,749  out=481,027
- main tokens: in=5,332,688 out=464,654; perception tokens: in=189,061 out=16,373
- render: calls=51, latency=0.9 min; usage_complete=True
- per-task avg (in,out): (460146, 40086)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 978.45 | 133 / 711527,53538,376065 / 877.76s | 9 / 36804,2794,0 / 59.97s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `61f546a8-c374-467f-95cc-d0d9b5656eb6` | 1121.15 | 161 / 499489,60934,338984 / 1105.09s | 1 / 2699,230,0 / 5.72s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `99ac6944-4ec6-4848-959c-a460ac705c6f` | 1118.38 | 147 / 634231,53809,434209 / 1029.98s | 11 / 29813,3018,2712 / 72.04s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `24d1e93f-9018-45d4-b522-ad89dfd78079` | 1363.25 | 195 / 758825,74170,505508 / 1325.76s | 2 / 10712,531,0 / 30.73s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `dfb4e0cd-a0b7-454e-b943-0dd586c2764c` | 465.56 | 90 / 371428,24467,248822 / 464.66s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a45bc83b-22f9-4def-8d89-9c5661b2b86f` | 832.69 | 136 / 363873,41540,286138 / 760.02s | 10 / 44415,3102,0 / 66.38s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `2fa8e956-7b35-4c13-95dc-027f02be318b` | 467.6 | 65 / 286293,23495,167454 / 432.38s | 3 / 8150,1570,0 / 28.44s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `9a8c8e28-ce76-408b-83c3-488422892e58` | 0.01 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | selection_error:67 |
| `c94452e4-39cd-4846-b73a-ab75933d1ad7` | 433.75 | 63 / 184766,24894,139348 / 431.15s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a941b6d8-4289-4500-b45a-f8e4fc94a724` | 0.44 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | task_visual_budget_exceeded:54 |
| `e996036e-8287-4e7f-8d0a-90a57cb53c45` | 948.86 | 165 / 609370,44655,441186 / 896.87s | 5 / 26826,2070,0 / 41.67s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6d2c8e55-fe20-45c6-bdaf-93e676868503` | 1273.61 | 191 / 912886,63152,613222 / 1197.3s | 10 / 29642,3058,0 / 68.23s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: selection_error:67, task_visual_budget_exceeded:54
- projected_220_wall_hours: 45.85 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `24d1e93f-9018-45d4-b522-ad89dfd78079` | 1356.5 | 197 | (769537, 74701) | 95.73 | False |
| `6d2c8e55-fe20-45c6-bdaf-93e676868503` | 1265.5 | 201 | (942528, 66210) | 85.3 | True |
| `61f546a8-c374-467f-95cc-d0d9b5656eb6` | 1110.8 | 162 | (502188, 61164) | 65.13 | True |
| `99ac6944-4ec6-4848-959c-a460ac705c6f` | 1102.0 | 158 | (664044, 56827) | 89.37 | False |
| `e996036e-8287-4e7f-8d0a-90a57cb53c45` | 938.5 | 170 | (636196, 46725) | 93.38 | True |
