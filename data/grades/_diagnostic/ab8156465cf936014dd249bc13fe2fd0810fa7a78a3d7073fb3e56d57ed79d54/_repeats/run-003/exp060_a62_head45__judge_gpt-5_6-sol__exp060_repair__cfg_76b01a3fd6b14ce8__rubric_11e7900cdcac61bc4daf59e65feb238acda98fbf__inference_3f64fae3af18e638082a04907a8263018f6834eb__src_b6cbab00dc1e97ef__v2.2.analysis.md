# Grade Run Analysis — exp060_a62_head45

- file: `data/grades/_diagnostic/ab8156465cf936014dd249bc13fe2fd0810fa7a78a3d7073fb3e56d57ed79d54/_repeats/run-003/exp060_a62_head45__judge_gpt-5_6-sol__exp060_repair__cfg_76b01a3fd6b14ce8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3f64fae3af18e638082a04907a8263018f6834eb__src_b6cbab00dc1e97ef__v2.2.json`
- config: `exp060_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 2/2 (errors=0)

## Quality
- avg_score_pct: **74.62**
- critical_item_pass_rate: **0.6667**
- judge_pass_rate: 0.6627
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-01T20:20:38+00:00 → 2027-01-01T20:26:38+00:00
- **wall-clock**: 6.0 min
- sum judge latency: 24.9 min (concurrency factor ≈ 4.15x)
- per-task: avg=748.4s, p50=748.4s, p95=1141.6s

## Volume
- total API calls: 271 (main=269, perception=2)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=959,713  out=94,297
- main tokens: in=954,315 out=93,692; perception tokens: in=5,398 out=605
- render: calls=2, latency=0.0 min; usage_complete=True
- per-task avg (in,out): (479856, 47148)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1144.19 | 184 / 710436,77661,513012 / 1134.75s | 1 / 2699,366,0 / 6.82s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `27e8912c-8bd5-44ba-ad87-64066ea05264` | 359.26 | 85 / 243879,16031,187193 / 349.22s | 1 / 2699,239,0 / 5.93s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 45.94 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1141.6 | 185 | (713135, 78027) | 53.77 | True |
| `27e8912c-8bd5-44ba-ad87-64066ea05264` | 355.2 | 86 | (246578, 16270) | 95.47 | False |
