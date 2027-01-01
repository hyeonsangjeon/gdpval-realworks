# Grade Run Analysis — exp056_astra_retry

- file: `data/grades/_diagnostic/4f2a30f10af49eaf89b617b7a923a1ee78a9b1206c8658a499b53fe1188ea9c8/_repeats/run-003/exp056_astra_retry__judge_gpt-5_6-sol__exp056_repair__cfg_69a11cd2309fa45e__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b67b8d01b0ffb536e1ad4bb6777eaafa491d3df9__src_587ca87c61a07278__v2.2.json`
- config: `exp056_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 3/3 (errors=0)

## Quality
- avg_score_pct: **60.53**
- critical_item_pass_rate: **0.8824**
- judge_pass_rate: 0.7844
- judge_error_rate: 0.006
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T21:52:18+00:00 → 2027-01-01T22:26:56+00:00
- **wall-clock**: 34.6 min
- sum judge latency: 55.7 min (concurrency factor ≈ 1.61x)
- per-task: avg=1113.5s, p50=1206.1s, p95=1363.9s

## Volume
- total API calls: 455 (main=361, perception=94)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=2,215,122  out=153,032
- main tokens: in=1,957,275 out=110,905; perception tokens: in=257,847 out=42,127
- render: calls=90, latency=1.1 min; usage_complete=True
- per-task avg (in,out): (738374, 51011)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `a45bc83b-22f9-4def-8d89-9c5661b2b86f` | 1397.35 | 177 / 1127473,59121,586486 / 1148.11s | 28 / 93167,10401,0 / 215.81s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `9a8c8e28-ce76-408b-83c3-488422892e58` | 1270.45 | 135 / 681081,39475,333306 / 881.83s | 39 / 108759,12995,0 / 324.25s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c94452e4-39cd-4846-b73a-ab75933d1ad7` | 807.65 | 49 / 148721,12309,109802 / 323.11s | 23 / 54178,18444,0 / 439.69s | 4 / 1743,287,0 / 7.85s | 0 / 0,0,0 / 0.0s | audio_perception_failed:1 |

- judge_error_types: audio_perception_failed:1
- projected_220_wall_hours: 70.8 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol,gpt-audio-1.5)
- effective (cached-discounted): unpriced (gpt-5.6-sol,gpt-audio-1.5)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `a45bc83b-22f9-4def-8d89-9c5661b2b86f` | 1363.9 | 205 | (1220640, 69522) | 90.69 | False |
| `9a8c8e28-ce76-408b-83c3-488422892e58` | 1206.1 | 174 | (789840, 52470) | 90.91 | True |
| `c94452e4-39cd-4846-b73a-ab75933d1ad7` | 770.6 | 76 | (204642, 31040) | 0.0 | True |
