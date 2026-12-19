# Grade Run Analysis — exp048_astra_head20

- file: `data/grades/exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__cfg_fe5bab30c916773d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_bbfc8a0b15eba1c4__v2.2.json`
- config: `exp048_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 19/20 (errors=1)

## Quality
- avg_score_pct: **81.78**
- critical_item_pass_rate: **0.8333**
- judge_pass_rate: 0.6581
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-19T03:41:38+00:00 → 2026-12-19T07:56:18+00:00
- **wall-clock**: 254.7 min
- sum judge latency: 254.3 min (concurrency factor ≈ 1.0x)
- per-task: avg=763.0s, p50=735.0s, p95=1742.6s

## Volume
- total API calls: 2588 (main=2535, perception=53)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=14,409,349  out=943,865
- main tokens: in=14,099,479 out=930,013; perception tokens: in=309,870 out=13,852
- render: calls=53, latency=9.5 min; usage_complete=True
- per-task avg (in,out): (720467, 47193)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `b7a5912e-0e63-41f5-8c22-9cdb8f46ab01` | 682.4 | 179 / 574388,32757,422131 / 671.46s | 1 / 2699,431,0 / 8.16s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1309.63 | 186 / 719730,81544,509189 / 1297.22s | 1 / 5351,553,0 / 10.16s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a46d5cd2-55fe-48fa-a4c6-6aaf6b9991b5` | 743.29 | 116 / 467754,44989,251020 / 707.21s | 3 / 8122,740,0 / 17.06s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `90edba97-74f0-425a-8ff6-8b93182eb7cb` | 1748.48 | 243 / 1321926,122391,700239 / 1734.79s | 1 / 2777,452,0 / 7.78s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b1a79ce1-86b0-41fb-97dc-9206dfd7b044` | 961.76 | 42 / 112137,7629,81115 / 161.48s | 28 / 238883,6529,0 / 243.26s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d` | 885.33 | 150 / 737437,55191,322240 / 843.14s | 1 / 2699,288,0 / 6.24s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0ec25916-1b5c-4bfe-93d3-4e103d860f3a` | 715.79 | 137 / 438830,39298,356823 / 706.96s | 1 / 2777,232,0 / 6.17s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `46b34f78-6c06-4416-87e2-77b6d8b20ce9` | 898.56 | 129 / 793422,61761,371271 / 875.51s | 3 / 8141,737,0 / 16.14s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ce864f41-8584-49ba-b24f-9c9104b47bf0` | 848.92 | 146 / 636689,55120,422275 / 831.21s | 2 / 5554,632,0 / 12.6s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b39a5aa7-cd1b-47ad-b249-90afd22f8f21` | 754.35 | 119 / 949548,49997,485598 / 745.65s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ab81b076-e5d8-473a-9bdb-7ea7c38f6ebc` | 515.43 | 88 / 351203,30578,200659 / 496.83s | 2 / 5412,450,0 / 11.19s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `bf68f2ad-eac5-490a-adec-d847eb45bd6f` | 823.74 | 135 / 677819,47933,396760 / 804.11s | 2 / 5571,657,0 / 15.24s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4de6a529-4f61-41a1-b2dc-64951ba03457` | 668.18 | 93 / 341210,40648,207997 / 658.94s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6a900a40-8d2b-4064-a5b1-13a60bc173d8` | 474.07 | 94 / 277790,22723,217095 / 458.82s | 2 / 5599,606,0 / 12.88s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6974adea-8326-43fa-8187-2724b15d9546` | 902.05 | 148 / 503322,53589,318099 / 899.98s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ee09d943-5a11-430a-b7a2-971b4e9b01b5` | 782.58 | 141 / 971966,45982,540559 / 765.64s | 1 / 2777,285,0 / 6.17s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `045aba2e-4093-42aa-ab7f-159cc538278c` | 484.74 | 89 / 298092,27224,221688 / 461.61s | 3 / 8097,760,0 / 17.2s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `575f8679-b4c1-47a2-8e96-d570d4ed9269` | 521.21 | 103 / 705584,30006,228362 / 518.33s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `19403010-3e5c-494e-a6d3-13594e99f6af` | 1239.71 | 197 / 3220632,80653,857577 / 1220.97s | 2 / 5411,500,0 / 10.47s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 48.77 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `90edba97-74f0-425a-8ff6-8b93182eb7cb` | 1742.6 | 244 | (1324703, 122843) | 72.72 | False |
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1307.4 | 187 | (725081, 82097) | 51.97 | True |
| `19403010-3e5c-494e-a6d3-13594e99f6af` | 1231.4 | 199 | (3226043, 81153) | 81.05 | False |
| `6974adea-8326-43fa-8187-2724b15d9546` | 900.0 | 148 | (503322, 53589) | 76.59 | False |
| `46b34f78-6c06-4416-87e2-77b6d8b20ce9` | 891.6 | 132 | (801563, 62498) | 83.74 | False |
