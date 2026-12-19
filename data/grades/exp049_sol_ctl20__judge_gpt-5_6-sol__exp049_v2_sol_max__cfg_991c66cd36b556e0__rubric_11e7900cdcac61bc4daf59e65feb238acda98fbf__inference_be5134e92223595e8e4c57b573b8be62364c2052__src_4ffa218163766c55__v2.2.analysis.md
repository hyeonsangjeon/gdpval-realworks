# Grade Run Analysis — exp049_sol_ctl20

- file: `data/grades/exp049_sol_ctl20__judge_gpt-5_6-sol__exp049_v2_sol_max__cfg_991c66cd36b556e0__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_be5134e92223595e8e4c57b573b8be62364c2052__src_4ffa218163766c55__v2.2.json`
- config: `exp049_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 20/20 (errors=0)

## Quality
- avg_score_pct: **79.99**
- critical_item_pass_rate: **0.7667**
- judge_pass_rate: 0.6786
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-19T11:38:04+00:00 → 2026-12-19T15:52:15+00:00
- **wall-clock**: 254.2 min
- sum judge latency: 257.0 min (concurrency factor ≈ 1.01x)
- per-task: avg=770.9s, p50=758.2s, p95=1552.3s

## Volume
- total API calls: 2699 (main=2638, perception=61)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=12,534,290  out=962,594
- main tokens: in=12,293,444 out=944,766; perception tokens: in=240,846 out=17,828
- render: calls=61, latency=6.6 min; usage_complete=True
- per-task avg (in,out): (626714, 48130)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `b7a5912e-0e63-41f5-8c22-9cdb8f46ab01` | 723.88 | 177 / 503150,30869,409005 / 713.28s | 1 / 2777,362,0 / 7.67s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1211.17 | 179 / 684025,75937,486788 / 1196.41s | 1 / 2777,873,0 / 12.49s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a46d5cd2-55fe-48fa-a4c6-6aaf6b9991b5` | 746.71 | 118 / 451915,45406,255684 / 713.25s | 3 / 8122,758,0 / 16.1s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `90edba97-74f0-425a-8ff6-8b93182eb7cb` | 1557.58 | 230 / 1016066,99934,600320 / 1543.2s | 1 / 2699,428,0 / 9.08s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 943.58 | 135 / 597624,54758,359272 / 836.34s | 9 / 26463,2918,0 / 55.72s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b1a79ce1-86b0-41fb-97dc-9206dfd7b044` | 748.39 | 43 / 184996,9545,83644 / 188.63s | 28 / 149059,7527,0 / 229.36s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d` | 915.66 | 150 / 923881,58763,315865 / 861.44s | 1 / 2699,284,0 / 4.85s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0ec25916-1b5c-4bfe-93d3-4e103d860f3a` | 793.09 | 135 / 540022,49039,401121 / 781.9s | 1 / 2777,294,0 / 6.26s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `46b34f78-6c06-4416-87e2-77b6d8b20ce9` | 798.41 | 125 / 941708,52456,395460 / 771.81s | 3 / 8141,660,0 / 15.26s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ce864f41-8584-49ba-b24f-9c9104b47bf0` | 817.16 | 146 / 628345,50223,439938 / 804.21s | 1 / 2699,502,0 / 8.24s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b39a5aa7-cd1b-47ad-b249-90afd22f8f21` | 714.31 | 119 / 656270,46612,373538 / 705.72s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ab81b076-e5d8-473a-9bdb-7ea7c38f6ebc` | 461.44 | 79 / 409484,27858,166140 / 431.3s | 2 / 5412,647,0 / 12.54s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `bf68f2ad-eac5-490a-adec-d847eb45bd6f` | 828.01 | 138 / 603742,53492,385371 / 814.08s | 2 / 5415,465,0 / 10.32s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4de6a529-4f61-41a1-b2dc-64951ba03457` | 707.61 | 109 / 637589,46684,300743 / 696.21s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6a900a40-8d2b-4064-a5b1-13a60bc173d8` | 422.26 | 92 / 268285,21118,214149 / 409.72s | 2 / 5599,491,0 / 10.27s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6974adea-8326-43fa-8187-2724b15d9546` | 868.04 | 145 / 516523,54921,312078 / 866.23s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ee09d943-5a11-430a-b7a2-971b4e9b01b5` | 693.43 | 135 / 626161,41362,417400 / 681.59s | 1 / 2699,321,0 / 5.71s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `045aba2e-4093-42aa-ab7f-159cc538278c` | 486.99 | 88 / 461453,28754,275353 / 454.02s | 3 / 8097,869,0 / 18.98s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `575f8679-b4c1-47a2-8e96-d570d4ed9269` | 535.45 | 103 / 1007283,33877,217859 / 530.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `19403010-3e5c-494e-a6d3-13594e99f6af` | 998.97 | 192 / 634922,63158,461694 / 984.22s | 2 / 5411,429,0 / 11.74s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 48.8 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `90edba97-74f0-425a-8ff6-8b93182eb7cb` | 1552.3 | 231 | (1018765, 100362) | 66.46 | True |
| `1752cb53-5983-46b6-92ee-58ac85a11283` | 1208.9 | 180 | (686802, 76810) | 50.14 | True |
| `19403010-3e5c-494e-a6d3-13594e99f6af` | 996.0 | 194 | (640333, 63587) | 81.25 | False |
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 892.1 | 144 | (624087, 57676) | 80.45 | False |
| `76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d` | 866.3 | 151 | (926580, 59047) | 74.43 | False |
