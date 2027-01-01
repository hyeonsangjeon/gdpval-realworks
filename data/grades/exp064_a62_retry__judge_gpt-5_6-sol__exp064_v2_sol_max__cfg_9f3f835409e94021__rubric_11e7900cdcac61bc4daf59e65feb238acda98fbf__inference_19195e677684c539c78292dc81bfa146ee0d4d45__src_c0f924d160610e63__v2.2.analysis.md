# Grade Run Analysis — exp064_a62_retry

- file: `data/grades/exp064_a62_retry__judge_gpt-5_6-sol__exp064_v2_sol_max__cfg_9f3f835409e94021__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_19195e677684c539c78292dc81bfa146ee0d4d45__src_c0f924d160610e63__v2.2.json`
- config: `exp064_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 3/3 (errors=0)

## Quality
- avg_score_pct: **66.0**
- critical_item_pass_rate: **0.6667**
- judge_pass_rate: 0.5814
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T10:12:21+00:00 → 2027-01-01T10:50:55+00:00
- **wall-clock**: 38.6 min
- sum judge latency: 52.1 min (concurrency factor ≈ 1.35x)
- per-task: avg=1042.5s, p50=988.4s, p95=1314.7s

## Volume
- total API calls: 542 (main=522, perception=20)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=2,295,803  out=177,512
- main tokens: in=2,236,964 out=172,814; perception tokens: in=58,839 out=4,698
- render: calls=20, latency=0.3 min; usage_complete=True
- per-task avg (in,out): (765268, 59171)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 844.39 | 134 / 570151,52952,340611 / 769.32s | 9 / 26463,2675,0 / 55.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `68d8d901-dd0b-4a7e-bf9a-1074fddf1a96` | 1318.44 | 190 / 971341,67468,520724 / 1308.25s | 1 / 5351,297,0 / 6.45s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `94925f49-36bc-42da-b45b-61078d329300` | 995.88 | 198 / 695472,52394,550524 / 939.29s | 10 / 27025,1726,0 / 49.07s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 64.34 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `68d8d901-dd0b-4a7e-bf9a-1074fddf1a96` | 1314.7 | 191 | (976692, 67765) | 95.84 | False |
| `94925f49-36bc-42da-b45b-61078d329300` | 988.4 | 208 | (722497, 54120) | 21.95 | False |
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 824.3 | 143 | (596614, 55627) | 80.22 | True |
