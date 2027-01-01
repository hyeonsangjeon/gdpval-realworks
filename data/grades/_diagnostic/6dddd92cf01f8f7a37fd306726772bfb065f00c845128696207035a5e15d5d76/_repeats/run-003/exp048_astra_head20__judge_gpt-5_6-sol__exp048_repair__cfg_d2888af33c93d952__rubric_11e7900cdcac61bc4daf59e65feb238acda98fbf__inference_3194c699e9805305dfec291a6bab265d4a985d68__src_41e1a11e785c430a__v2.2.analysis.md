# Grade Run Analysis — exp048_astra_head20

- file: `data/grades/_diagnostic/6dddd92cf01f8f7a37fd306726772bfb065f00c845128696207035a5e15d5d76/_repeats/run-003/exp048_astra_head20__judge_gpt-5_6-sol__exp048_repair__cfg_d2888af33c93d952__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_41e1a11e785c430a__v2.2.json`
- config: `exp048_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 1/1 (errors=0)

## Quality
- avg_score_pct: **61.07**
- critical_item_pass_rate: **0.0**
- judge_pass_rate: 0.4348
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T19:27:05+00:00 → 2027-01-01T19:27:05+00:00
- **wall-clock**: None min
- sum judge latency: 23.1 min (concurrency factor ≈ 231.0x)
- per-task: avg=1386.5s, p50=1386.5s, p95=1386.5s

## Volume
- total API calls: 190 (main=189, perception=1)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=741,445  out=84,456
- main tokens: in=736,094 out=84,025; perception tokens: in=5,351 out=431
- render: calls=1, latency=0.0 min; usage_complete=True
- per-task avg (in,out): (741445, 84456)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1389.14 | 189 / 736094,84025,513535 / 1378.55s | 1 / 5351,431,0 / 7.94s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 84.89 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1386.5 | 190 | (741445, 84456) | 61.07 | True |
