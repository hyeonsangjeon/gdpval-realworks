# Grade Run Analysis — exp037_sol_first25

- file: `data/grades/_diagnostic/bff6c581c847b35e645a840211360e09e10105c8a0c52220d794489c1b47a633/_repeats/run-003/exp037_sol_first25__judge_gpt-5_6-sol__exp037_repair__cfg_5ce256bbbe8ca18d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_db6e27b33249317b__v2.2.json`
- config: `exp037_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 4/4 (errors=0)

## Quality
- avg_score_pct: **88.92**
- critical_item_pass_rate: **0.6**
- judge_pass_rate: 0.9013
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T22:42:26+00:00 → 2027-01-01T23:09:16+00:00
- **wall-clock**: 26.8 min
- sum judge latency: 31.2 min (concurrency factor ≈ 1.16x)
- per-task: avg=467.7s, p50=480.0s, p95=637.4s

## Volume
- total API calls: 378 (main=376, perception=2)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=1,820,727  out=91,270
- main tokens: in=1,815,319 out=90,706; perception tokens: in=5,408 out=564
- render: calls=2, latency=0.0 min; usage_complete=True
- per-task avg (in,out): (455182, 22818)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `02314fc6-a24e-42f4-a8cd-362cae0f0ec1` | 311.76 | 56 / 515923,12250,116068 / 273.36s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `1d4672c8-b0a7-488f-905f-9ab4e25a19f7` | 644.7 | 126 / 535700,30696,346242 / 630.91s | 1 / 2709,273,0 / 6.48s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3a4c347c-4aec-43c7-9a54-eb1f816ab1f9` | 597.62 | 113 / 530839,30905,242182 / 595.03s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `11dcc268-cb07-4d3a-a184-c6d7a19349bc` | 367.05 | 81 / 232857,16855,188886 / 358.24s | 1 / 2699,291,0 / 6.81s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 29.35 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `1d4672c8-b0a7-488f-905f-9ab4e25a19f7` | 637.4 | 127 | (538409, 30969) | 98.17 | False |
| `3a4c347c-4aec-43c7-9a54-eb1f816ab1f9` | 595.0 | 113 | (530839, 30905) | 96.28 | True |
| `11dcc268-cb07-4d3a-a184-c6d7a19349bc` | 365.1 | 82 | (235556, 17146) | 61.24 | True |
| `02314fc6-a24e-42f4-a8cd-362cae0f0ec1` | 273.4 | 56 | (515923, 12250) | 100.0 | False |
