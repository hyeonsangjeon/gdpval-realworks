# Grade Run Analysis — exp058_sol_notes3

- file: `data/grades/exp058_sol_notes3__judge_gpt-5_6-sol__exp058_v2_sol_max__cfg_44daba37ed12d466__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_2138ad89665bfe9bd134934c54664b5c7ec18444__src_a5baae6b2623f531__v2.2.json`
- config: `exp058_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 3/3 (errors=0)

## Quality
- avg_score_pct: **70.36**
- critical_item_pass_rate: **0.0**
- judge_pass_rate: 0.4348
- judge_error_rate: 0.2935
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-23T23:10:51+00:00 → 2026-12-23T23:21:44+00:00
- **wall-clock**: 10.9 min
- sum judge latency: 18.8 min (concurrency factor ≈ 1.72x)
- per-task: avg=375.8s, p50=429.5s, p95=502.8s

## Volume
- total API calls: 233 (main=197, perception=36)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=630,718  out=59,421
- main tokens: in=592,019 out=49,618; perception tokens: in=38,699 out=9,803
- render: calls=10, latency=0.4 min; usage_complete=True
- per-task avg (in,out): (210239, 19807)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `38889c3b-e3d4-49c8-816a-3cc8e5313aba` | 505.42 | 100 / 305881,25100,250363 / 479.75s | 0 / 0,0,0 / 0.0s | 10 / 6048,690,0 / 23.07s | 0 / 0,0,0 / 0.0s | audio_perception_failed:3 |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 196.55 | 38 / 103124,9288,88863 / 180.89s | 0 / 0,0,0 / 0.0s | 6 / 3570,416,0 / 14.33s | 0 / 0,0,0 / 0.0s | audio_perception_failed:2, required_visual_render_target_unavailable:1 |
| `75401f7c-396d-406d-b08e-938874ad1045` | 455.95 | 59 / 183014,15230,153307 / 281.84s | 10 / 23657,7957,0 / 125.16s | 10 / 5424,740,0 / 22.48s | 0 / 0,0,0 / 0.0s | audio_perception_failed:3, required_visual_file_cap_exceeded:32 |

- judge_error_types: audio_perception_failed:8, required_visual_file_cap_exceeded:32, required_visual_render_target_unavailable:1
- projected_220_wall_hours: 23.59 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol,gpt-audio-1.5)
- effective (cached-discounted): unpriced (gpt-5.6-sol,gpt-audio-1.5)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `38889c3b-e3d4-49c8-816a-3cc8e5313aba` | 502.8 | 110 | (311929, 25790) | 75.26 | False |
| `75401f7c-396d-406d-b08e-938874ad1045` | 429.5 | 79 | (212095, 23927) | 58.93 | False |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 195.2 | 44 | (106694, 9704) | 76.88 | False |
