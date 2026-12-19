# Grade Run Analysis — exp040_sol_last97

- file: `data/grades/_diagnostic/705397470d3e2c673e83a3dca6caa28baaba0565011372b5134b4291cad20aea/_repeats/run-002/exp040_sol_last97__judge_gpt-5_6-sol__exp040_panel_r2__cfg_33b9fdb2a5f96d1f__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__src_d27baf230a97e3b7__v2.2.json`
- config: `exp040_panel_r2` (model=gpt-5.6-sol, effort=max)
- tasks: 10/10 (errors=0)

## Quality
- avg_score_pct: **81.42**
- critical_item_pass_rate: **0.5**
- judge_pass_rate: 0.7404
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-19T00:46:32+00:00 → 2026-12-19T02:41:40+00:00
- **wall-clock**: 115.1 min
- sum judge latency: 129.8 min (concurrency factor ≈ 1.13x)
- per-task: avg=778.7s, p50=733.4s, p95=1501.8s

## Volume
- total API calls: 1376 (main=1328, perception=48)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=6,416,254  out=490,635
- main tokens: in=6,180,047 out=475,084; perception tokens: in=236,207 out=15,551
- render: calls=48, latency=9.2 min; usage_complete=True
- per-task avg (in,out): (641625, 49064)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `90edba97-74f0-425a-8ff6-8b93182eb7cb` | 1507.65 | 234 / 1056666,100805,635052 / 1491.76s | 1 / 2699,515,0 / 10.08s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a46d5cd2-55fe-48fa-a4c6-6aaf6b9991b5` | 731.17 | 125 / 567310,44288,300099 / 686.55s | 3 / 8122,579,0 / 13.8s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ab81b076-e5d8-473a-9bdb-7ea7c38f6ebc` | 480.09 | 85 / 367839,29878,204484 / 457.33s | 2 / 5412,619,0 / 11.48s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b1a79ce1-86b0-41fb-97dc-9206dfd7b044` | 933.96 | 44 / 208825,10800,84919 / 195.87s | 28 / 179999,8714,0 / 238.26s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b39a5aa7-cd1b-47ad-b249-90afd22f8f21` | 794.67 | 127 / 724590,49625,419178 / 780.12s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b7a5912e-0e63-41f5-8c22-9cdb8f46ab01` | 692.3 | 172 / 539640,34637,393830 / 682.23s | 1 / 2699,428,0 / 7.29s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 944.49 | 135 / 632721,58544,365642 / 839.6s | 9 / 26463,3261,0 / 59.39s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `bf68f2ad-eac5-490a-adec-d847eb45bd6f` | 721.21 | 123 / 657842,46501,362263 / 705.98s | 2 / 5415,593,0 / 10.91s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ce864f41-8584-49ba-b24f-9c9104b47bf0` | 851.5 | 146 / 818982,53032,486458 / 837.83s | 1 / 2699,615,0 / 8.57s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ee09d943-5a11-430a-b7a2-971b4e9b01b5` | 757.17 | 137 / 605632,46974,394514 / 742.69s | 1 / 2699,227,0 / 7.19s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 51.42 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `90edba97-74f0-425a-8ff6-8b93182eb7cb` | 1501.8 | 235 | (1059365, 101320) | 67.24 | True |
| `be830ca0-b352-4658-a5bd-57139d6780ba` | 899.0 | 144 | (659184, 61805) | 78.32 | False |
| `ce864f41-8584-49ba-b24f-9c9104b47bf0` | 846.4 | 147 | (821681, 53647) | 88.34 | False |
| `b39a5aa7-cd1b-47ad-b249-90afd22f8f21` | 780.1 | 127 | (724590, 49625) | 77.26 | False |
| `ee09d943-5a11-430a-b7a2-971b4e9b01b5` | 749.9 | 138 | (608331, 47201) | 75.99 | True |
