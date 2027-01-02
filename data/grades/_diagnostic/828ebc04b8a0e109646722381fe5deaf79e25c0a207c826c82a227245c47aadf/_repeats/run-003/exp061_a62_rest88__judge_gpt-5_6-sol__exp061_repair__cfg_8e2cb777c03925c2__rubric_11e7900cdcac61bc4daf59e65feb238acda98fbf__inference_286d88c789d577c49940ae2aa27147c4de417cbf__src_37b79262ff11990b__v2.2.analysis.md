# Grade Run Analysis — exp061_a62_rest88

- file: `data/grades/_diagnostic/828ebc04b8a0e109646722381fe5deaf79e25c0a207c826c82a227245c47aadf/_repeats/run-003/exp061_a62_rest88__judge_gpt-5_6-sol__exp061_repair__cfg_8e2cb777c03925c2__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_286d88c789d577c49940ae2aa27147c4de417cbf__src_37b79262ff11990b__v2.2.json`
- config: `exp061_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 9/9 (errors=0)

## Quality
- avg_score_pct: **90.78**
- critical_item_pass_rate: **0.8182**
- judge_pass_rate: 0.8465
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-02T06:50:48+00:00 → 2027-01-02T08:40:10+00:00
- **wall-clock**: 109.4 min
- sum judge latency: 118.5 min (concurrency factor ≈ 1.08x)
- per-task: avg=789.9s, p50=764.4s, p95=1365.6s

## Volume
- total API calls: 1128 (main=1101, perception=27)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=4,746,177  out=384,926
- main tokens: in=4,657,173 out=375,538; perception tokens: in=89,004 out=9,388
- render: calls=27, latency=0.5 min; usage_complete=True
- per-task avg (in,out): (527353, 42770)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `15ddd28d-8445-4baa-ac7f-f41372e1344e` | 633.52 | 95 / 323510,38774,198320 / 625.53s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `36d567ba-e205-4313-9756-931c6e4691fe` | 210.98 | 54 / 157796,9544,114053 / 209.76s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `1aecc095-4d76-4b89-b752-1a0f870502cd` | 771.96 | 134 / 405392,39447,321453 / 738.71s | 4 / 10874,1205,0 / 25.7s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4d1a8410-e9c5-4be5-ab43-cc55563c594c` | 1188.3 | 158 / 580057,60032,383103 / 1052.05s | 15 / 40890,5255,0 / 108.69s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a95a5829-34bb-40f3-993b-558aed6dcdef` | 312.12 | 64 / 258730,15399,138144 / 310.44s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `efca245f-c24f-4f75-a9d5-59201330ab7a` | 1377.43 | 186 / 1182408,76963,537059 / 1346.68s | 2 / 5432,1009,0 / 18.89s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6436ff9e-c5f2-47ba-9aaa-49d89b0594ab` | 638.08 | 110 / 373488,32270,241260 / 627.86s | 1 / 2716,271,0 / 6.89s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `40a99a31-42d6-4f23-b3ec-8f591afe25b6` | 1159.71 | 183 / 809276,55039,478932 / 1106.6s | 5 / 29092,1648,0 / 37.02s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5e2b6aab-f9fb-4dd6-a1a5-874ef1743909` | 903.38 | 117 / 566516,48070,395805 / 894.45s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 48.86 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `efca245f-c24f-4f75-a9d5-59201330ab7a` | 1365.6 | 188 | (1187840, 77972) | 96.76 | False |
| `4d1a8410-e9c5-4be5-ab43-cc55563c594c` | 1160.7 | 173 | (620947, 65287) | 97.74 | True |
| `40a99a31-42d6-4f23-b3ec-8f591afe25b6` | 1143.6 | 188 | (838368, 56687) | 92.23 | False |
| `5e2b6aab-f9fb-4dd6-a1a5-874ef1743909` | 894.4 | 117 | (566516, 48070) | 98.24 | False |
| `1aecc095-4d76-4b89-b752-1a0f870502cd` | 764.4 | 138 | (416266, 40652) | 83.28 | True |
