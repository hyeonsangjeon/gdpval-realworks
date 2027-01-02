# Grade Run Analysis — exp039_sol_next98

- file: `data/grades/_diagnostic/7de0cbed84ce54a565bcdeae141274b789ebca03737bed4a79acc4489ec0cbeb/_repeats/run-003/exp039_sol_next98__judge_gpt-5_6-sol__exp039_repair__cfg_1e5a019c78047a2b__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__src_ea0f03b176886679__v2.2.json`
- config: `exp039_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 12/12 (errors=0)

## Quality
- avg_score_pct: **89.35**
- critical_item_pass_rate: **0.8571**
- judge_pass_rate: 0.7991
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-02T08:55:52+00:00 → 2027-01-02T11:42:24+00:00
- **wall-clock**: 166.5 min
- sum judge latency: 169.5 min (concurrency factor ≈ 1.02x)
- per-task: avg=847.4s, p50=721.8s, p95=2014.0s

## Volume
- total API calls: 1790 (main=1752, perception=38)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=8,205,620  out=562,436
- main tokens: in=8,091,671 out=550,194; perception tokens: in=113,949 out=12,242
- render: calls=38, latency=1.1 min; usage_complete=True
- per-task avg (in,out): (683802, 46870)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `27e8912c-8bd5-44ba-ad87-64066ea05264` | 371.71 | 85 / 309385,15112,190485 / 355.34s | 1 / 2699,284,0 / 6.83s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `40a99a31-42d6-4f23-b3ec-8f591afe25b6` | 1024.73 | 179 / 1134540,48885,532942 / 942.35s | 5 / 22516,1448,0 / 32.13s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `41f6ef59-88c9-4b2c-bcc7-9ceb88422f48` | 538.53 | 109 / 350769,25149,267325 / 527.0s | 1 / 2699,307,0 / 6.77s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4520f882-715a-482d-8e87-1cb3cbdfe975` | 2040.4 | 319 / 1618632,125359,927095 / 2006.98s | 1 / 2699,355,0 / 7.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4d1a8410-e9c5-4be5-ab43-cc55563c594c` | 1020.79 | 143 / 561234,53548,315025 / 878.92s | 15 / 40890,5734,0 / 109.28s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4d61a19a-8438-4d4c-9fc2-cf167e36dcd6` | 669.93 | 123 / 569765,28720,393414 / 594.18s | 7 / 20097,2294,0 / 46.24s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de` | 847.84 | 123 / 426450,51695,257011 / 838.74s | 1 / 2708,162,0 / 5.22s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d` | 709.16 | 115 / 472658,41589,297137 / 698.75s | 1 / 2711,262,0 / 5.85s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5e2b6aab-f9fb-4dd6-a1a5-874ef1743909` | 753.39 | 119 / 735844,42754,472083 / 739.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `62f04c2f-e0f7-4710-876c-54ee9c2e8256` | 538.11 | 128 / 379176,21503,290158 / 500.69s | 5 / 13559,1092,0 / 27.04s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `68d8d901-dd0b-4a7e-bf9a-1074fddf1a96` | 1280.61 | 193 / 1179486,70198,527837 / 1267.37s | 1 / 3371,304,0 / 6.87s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `7de33b48-5163-4f50-b5f3-8deea8185e57` | 566.08 | 116 / 353732,25682,271544 / 566.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 52.77 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `4520f882-715a-482d-8e87-1cb3cbdfe975` | 2014.0 | 320 | (1621331, 125714) | 48.11 | False |
| `68d8d901-dd0b-4a7e-bf9a-1074fddf1a96` | 1274.2 | 194 | (1182857, 70502) | 94.07 | False |
| `4d1a8410-e9c5-4be5-ab43-cc55563c594c` | 988.2 | 158 | (602124, 59282) | 94.47 | True |
| `40a99a31-42d6-4f23-b3ec-8f591afe25b6` | 974.5 | 184 | (1157056, 50333) | 96.55 | False |
| `5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de` | 844.0 | 124 | (429158, 51857) | 78.1 | False |
