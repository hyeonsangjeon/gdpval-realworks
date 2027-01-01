# Grade Run Analysis — exp050_astra_ext25

- file: `data/grades/_diagnostic/b990c2026761b19471d5ec90a1e7ad95335605968bd0ea8b7457735c69490251/_repeats/run-003/exp050_astra_ext25__judge_gpt-5_6-sol__exp050_repair__cfg_3657bb1a164089ea__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_785f585902754e710c289525b10973a41a46c3f0__src_1cb6fb57bddc331c__v2.2.json`
- config: `exp050_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 2/2 (errors=0)

## Quality
- avg_score_pct: **81.01**
- critical_item_pass_rate: **1.0**
- judge_pass_rate: 0.7794
- judge_error_rate: 0.0147
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T19:41:47+00:00 → 2027-01-01T19:50:15+00:00
- **wall-clock**: 8.5 min
- sum judge latency: 13.1 min (concurrency factor ≈ 1.54x)
- per-task: avg=393.6s, p50=393.6s, p95=489.8s

## Volume
- total API calls: 168 (main=162, perception=6)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=732,674  out=49,008
- main tokens: in=715,227 out=46,770; perception tokens: in=17,447 out=2,238
- render: calls=6, latency=0.3 min; usage_complete=True
- per-task avg (in,out): (366337, 24504)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `27e8912c-8bd5-44ba-ad87-64066ea05264` | 303.91 | 84 / 276844,13066,183361 / 291.44s | 1 / 2699,291,0 / 6.08s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c6269101-fdc8-4602-b345-eac7597c0c81` | 507.84 | 78 / 438383,33704,247025 / 458.3s | 5 / 14748,1947,0 / 31.48s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | required_visual_perception_failed:1 |

- judge_error_types: required_visual_perception_failed:1
- projected_220_wall_hours: 24.8 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `c6269101-fdc8-4602-b345-eac7597c0c81` | 489.8 | 83 | (453131, 35651) | 64.85 | False |
| `27e8912c-8bd5-44ba-ad87-64066ea05264` | 297.5 | 85 | (279543, 13357) | 97.17 | False |
