# Grade Run Analysis — exp054_astra_audio4

- file: `data/grades/exp054_astra_audio4__judge_gpt-5_6-sol__exp054_v2_sol_max__cfg_48b3d9deefe02fef__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_564ff3a06fa40294cd64cda8e21859d86b4ad676__src_cd46bf48f891e104__v2.2.json`
- config: `exp054_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 4/4 (errors=0)

## Quality
- avg_score_pct: **72.61**
- critical_item_pass_rate: **0.7333**
- judge_pass_rate: 0.4922
- judge_error_rate: 0.1484
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-23T04:51:11+00:00 → 2026-12-23T05:18:05+00:00
- **wall-clock**: 26.9 min
- sum judge latency: 35.9 min (concurrency factor ≈ 1.33x)
- per-task: avg=538.1s, p50=582.2s, p95=763.4s

## Volume
- total API calls: 404 (main=327, perception=77)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=1,111,934  out=105,696
- main tokens: in=1,019,757 out=84,218; perception tokens: in=92,177 out=21,478
- render: calls=26, latency=1.1 min; usage_complete=True
- per-task avg (in,out): (277984, 26424)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `38889c3b-e3d4-49c8-816a-3cc8e5313aba` | 616.7 | 110 / 399085,30127,317771 / 592.71s | 0 / 0,0,0 / 0.0s | 8 / 4843,601,0 / 20.72s | 0 / 0,0,0 / 0.0s | audio_perception_failed:2 |
| `ff85ee58-bc9f-4aa2-806d-87edeabb1b81` | 553.43 | 96 / 273500,23364,236941 / 491.59s | 0 / 0,0,0 / 0.0s | 24 / 14486,1708,0 / 59.37s | 0 / 0,0,0 / 0.0s | audio_perception_failed:9, required_visual_render_target_unavailable:1 |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 226.19 | 39 / 106535,10306,91819 / 207.37s | 0 / 0,0,0 / 0.0s | 7 / 4169,488,0 / 17.29s | 0 / 0,0,0 / 0.0s | audio_perception_failed:3, required_visual_render_target_unavailable:1 |
| `75401f7c-396d-406d-b08e-938874ad1045` | 834.34 | 82 / 240637,20421,195093 / 416.79s | 26 / 61420,17840,0 / 317.34s | 12 / 7259,841,0 / 29.27s | 0 / 0,0,0 / 0.0s | audio_perception_failed:3 |

- judge_error_types: audio_perception_failed:17, required_visual_render_target_unavailable:2
- projected_220_wall_hours: 34.08 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol,gpt-audio-1.5)
- effective (cached-discounted): unpriced (gpt-5.6-sol,gpt-audio-1.5)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `75401f7c-396d-406d-b08e-938874ad1045` | 763.4 | 120 | (309316, 39102) | 72.46 | True |
| `38889c3b-e3d4-49c8-816a-3cc8e5313aba` | 613.4 | 118 | (403928, 30728) | 70.51 | False |
| `ff85ee58-bc9f-4aa2-806d-87edeabb1b81` | 551.0 | 120 | (287986, 25072) | 68.33 | True |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 224.7 | 46 | (110704, 10794) | 79.12 | False |
