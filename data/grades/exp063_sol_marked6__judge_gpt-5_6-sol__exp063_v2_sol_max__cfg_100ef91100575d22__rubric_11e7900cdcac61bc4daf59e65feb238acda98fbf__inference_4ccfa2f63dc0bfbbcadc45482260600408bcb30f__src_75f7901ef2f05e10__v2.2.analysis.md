# Grade Run Analysis — exp063_sol_marked6

- file: `data/grades/exp063_sol_marked6__judge_gpt-5_6-sol__exp063_v2_sol_max__cfg_100ef91100575d22__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_4ccfa2f63dc0bfbbcadc45482260600408bcb30f__src_75f7901ef2f05e10__v2.2.json`
- config: `exp063_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 5/6 (errors=1)

## Quality
- avg_score_pct: **80.62**
- critical_item_pass_rate: **0.4**
- judge_pass_rate: 0.5528
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-27T08:50:44+00:00 → 2026-12-27T10:13:21+00:00
- **wall-clock**: 82.6 min
- sum judge latency: 96.3 min (concurrency factor ≈ 1.17x)
- per-task: avg=962.7s, p50=942.9s, p95=1657.4s

## Volume
- total API calls: 817 (main=807, perception=10)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=3,649,819  out=282,871
- main tokens: in=3,621,417 out=279,757; perception tokens: in=28,402 out=3,114
- render: calls=10, latency=0.5 min; usage_complete=True
- per-task avg (in,out): (608303, 47145)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `a74ead3b-f67d-4b1c-9116-f6bb81b29d4f` | 973.73 | 136 / 495157,43097,329825 / 903.47s | 6 / 17596,1432,0 / 40.38s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6dcae3f5-bf1c-48e0-8b4b-23e6486a934c` | 945.76 | 159 / 539994,42362,411339 / 926.38s | 1 / 2699,496,0 / 15.62s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0353ee0c-18b5-4ad3-88e8-e001d223e1d7` | 1766.97 | 155 / 1255917,94916,359040 / 1650.81s | 1 / 2699,247,0 / 6.59s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `02aa1805-c658-4069-8a6a-02dec146063a` | 1418.11 | 228 / 752758,63863,564603 / 1400.85s | 1 / 2699,584,0 / 15.03s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `f2986c1f-2bbf-4b83-bc93-624a9d617f45` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `1d4672c8-b0a7-488f-905f-9ab4e25a19f7` | 825.94 | 129 / 577591,35519,352437 / 808.74s | 1 / 2709,355,0 / 8.44s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 60.4 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `0353ee0c-18b5-4ad3-88e8-e001d223e1d7` | 1657.4 | 156 | (1258616, 95163) | 82.71 | False |
| `02aa1805-c658-4069-8a6a-02dec146063a` | 1415.9 | 229 | (755457, 64447) | 90.17 | True |
| `a74ead3b-f67d-4b1c-9116-f6bb81b29d4f` | 943.8 | 142 | (512753, 44529) | 62.82 | False |
| `6dcae3f5-bf1c-48e0-8b4b-23e6486a934c` | 942.0 | 160 | (542693, 42858) | 68.42 | True |
| `1d4672c8-b0a7-488f-905f-9ab4e25a19f7` | 817.2 | 130 | (580300, 35874) | 98.98 | False |
