# Grade Run Analysis — exp052_astra_rest88

- file: `data/grades/_diagnostic/d46a7984d8dbaca2c28e75bf6212ca8f0352e9dfdec2d77985237d318b6d767a/_repeats/run-003/exp052_astra_rest88__judge_gpt-5_6-sol__exp052_repair__cfg_655700fff5248a43__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_0a8cb3983277105dd40d705a1baaf36d383da51d__src_fb13037f34eafedf__v2.2.json`
- config: `exp052_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 7/7 (errors=0)

## Quality
- avg_score_pct: **88.79**
- critical_item_pass_rate: **0.7778**
- judge_pass_rate: 0.8399
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-02T04:50:11+00:00 → 2027-01-02T06:30:00+00:00
- **wall-clock**: 99.8 min
- sum judge latency: 114.3 min (concurrency factor ≈ 1.15x)
- per-task: avg=979.8s, p50=1069.9s, p95=1534.6s

## Volume
- total API calls: 1036 (main=1008, perception=28)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=6,908,302  out=388,806
- main tokens: in=6,780,506 out=378,345; perception tokens: in=127,796 out=10,461
- render: calls=28, latency=0.7 min; usage_complete=True
- per-task avg (in,out): (986900, 55544)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `8079e27d-b6f3-4f75-a9b5-db27903c798d` | 1087.68 | 138 / 1949606,59824,679094 / 1061.34s | 1 / 2777,391,0 / 8.55s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4d1a8410-e9c5-4be5-ab43-cc55563c594c` | 1125.86 | 147 / 506467,52370,327791 / 959.44s | 15 / 40890,5966,0 / 123.55s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a95a5829-34bb-40f3-993b-558aed6dcdef` | 292.68 | 64 / 351579,12411,137741 / 288.81s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `efca245f-c24f-4f75-a9d5-59201330ab7a` | 1139.53 | 175 / 1361575,65044,622572 / 1100.0s | 2 / 5510,524,0 / 13.66s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `40a99a31-42d6-4f23-b3ec-8f591afe25b6` | 1066.13 | 181 / 927463,53034,499446 / 989.9s | 5 / 64834,1579,0 / 34.48s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `46fc494e-a24f-45ce-b099-851d5c181fd4` | 1562.92 | 211 / 973293,89825,580684 / 1521.9s | 2 / 5416,448,0 / 12.7s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `8077e700-2b31-402d-bd09-df4d33c39653` | 801.08 | 92 / 710523,45837,193847 / 716.04s | 3 / 8369,1553,0 / 28.43s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 61.77 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `46fc494e-a24f-45ce-b099-851d5c181fd4` | 1534.6 | 213 | (978709, 90273) | 79.27 | True |
| `efca245f-c24f-4f75-a9d5-59201330ab7a` | 1113.7 | 177 | (1367085, 65568) | 99.12 | False |
| `4d1a8410-e9c5-4be5-ab43-cc55563c594c` | 1083.0 | 162 | (547357, 58336) | 96.53 | True |
| `8079e27d-b6f3-4f75-a9b5-db27903c798d` | 1069.9 | 139 | (1952383, 60215) | 61.31 | True |
| `40a99a31-42d6-4f23-b3ec-8f591afe25b6` | 1024.4 | 186 | (992297, 54613) | 93.66 | False |
