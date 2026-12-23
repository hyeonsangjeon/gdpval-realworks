# Grade Run Analysis — exp057_astra_notes3

- file: `data/grades/exp057_astra_notes3__judge_gpt-5_6-sol__exp057_v2_sol_max__cfg_755c1385234c7e16__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ffb6c18413e20c3852527ea98d6c094a9ad37899__src_a8d02b34a26c4eba__v2.2.json`
- config: `exp057_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 2/3 (errors=1)

## Quality
- avg_score_pct: **78.28**
- critical_item_pass_rate: **0.0**
- judge_pass_rate: 0.337
- judge_error_rate: 0.5
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-23T22:43:58+00:00 → 2026-12-23T22:47:10+00:00
- **wall-clock**: 3.2 min
- sum judge latency: 13.2 min (concurrency factor ≈ 4.12x)
- per-task: avg=263.0s, p50=189.8s, p95=599.3s

## Volume
- total API calls: 164 (main=147, perception=17)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=517,901  out=41,165
- main tokens: in=507,679 out=39,943; perception tokens: in=10,222 out=1,222
- render: calls=0, latency=0.0 min; usage_complete=True
- per-task avg (in,out): (172634, 13722)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `38889c3b-e3d4-49c8-816a-3cc8e5313aba` | 602.87 | 109 / 404590,31247,313039 / 576.47s | 0 / 0,0,0 / 0.0s | 11 / 6652,798,0 / 22.8s | 0 / 0,0,0 / 0.0s | audio_perception_failed:3 |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 191.59 | 38 / 103089,8696,88734 / 176.46s | 0 / 0,0,0 / 0.0s | 6 / 3570,424,0 / 13.37s | 0 / 0,0,0 / 0.0s | audio_perception_failed:2, required_visual_render_target_unavailable:1 |
| `75401f7c-396d-406d-b08e-938874ad1045` | 0.02 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | selection_error:40 |

- judge_error_types: audio_perception_failed:5, required_visual_render_target_unavailable:1, selection_error:40
- projected_220_wall_hours: 16.18 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol,gpt-audio-1.5)
- effective (cached-discounted): unpriced (gpt-5.6-sol,gpt-audio-1.5)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `38889c3b-e3d4-49c8-816a-3cc8e5313aba` | 599.3 | 120 | (411242, 32045) | 77.37 | False |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 189.8 | 44 | (106659, 9120) | 79.19 | False |
| `75401f7c-396d-406d-b08e-938874ad1045` | 0.0 | 0 | (0, 0) | 0.0 | False |
