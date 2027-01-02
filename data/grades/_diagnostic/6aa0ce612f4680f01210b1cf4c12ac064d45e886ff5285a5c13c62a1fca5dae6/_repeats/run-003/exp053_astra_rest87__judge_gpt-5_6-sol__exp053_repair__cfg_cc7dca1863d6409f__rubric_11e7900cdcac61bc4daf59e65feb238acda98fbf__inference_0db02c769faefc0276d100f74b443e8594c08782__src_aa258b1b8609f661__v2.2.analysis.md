# Grade Run Analysis — exp053_astra_rest87

- file: `data/grades/_diagnostic/6aa0ce612f4680f01210b1cf4c12ac064d45e886ff5285a5c13c62a1fca5dae6/_repeats/run-003/exp053_astra_rest87__judge_gpt-5_6-sol__exp053_repair__cfg_cc7dca1863d6409f__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_0db02c769faefc0276d100f74b443e8594c08782__src_aa258b1b8609f661__v2.2.json`
- config: `exp053_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 13/13 (errors=0)

## Quality
- avg_score_pct: **90.56**
- critical_item_pass_rate: **0.8462**
- judge_pass_rate: 0.8207
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-02T02:16:37+00:00 → 2027-01-02T04:20:42+00:00
- **wall-clock**: 124.1 min
- sum judge latency: 136.0 min (concurrency factor ≈ 1.1x)
- per-task: avg=627.5s, p50=596.9s, p95=944.0s

## Volume
- total API calls: 1367 (main=1336, perception=31)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=6,212,277  out=421,239
- main tokens: in=6,125,288 out=411,278; perception tokens: in=86,989 out=9,961
- render: calls=31, latency=0.8 min; usage_complete=True
- per-task avg (in,out): (477867, 32403)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `74d6e8b0-f334-4e7e-af55-c095d5d4d1a6` | 792.59 | 112 / 1502372,47237,275825 / 787.39s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `61b0946a-5c1c-4bf6-8607-84d7c7e0dfe0` | 614.15 | 100 / 333578,31162,213655 / 572.95s | 5 / 13566,1319,0 / 31.01s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d` | 948.95 | 124 / 636061,55291,339916 / 937.62s | 1 / 2711,276,0 / 6.36s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `1b9ec237-bf9c-41f9-8fa9-0e685fcd93c6` | 585.61 | 105 / 469475,29266,248244 / 559.23s | 2 / 5878,821,0 / 15.34s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `e6429658-4de1-42dd-a9e0-2d2b9b02fb10` | 745.59 | 133 / 414824,29851,294244 / 639.66s | 11 / 29890,4318,0 / 94.09s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `9a0d8d36-6233-4c76-9107-0d1f783c7340` | 459.99 | 82 / 299132,25330,178987 / 452.4s | 1 / 2924,215,0 / 4.92s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `664a42e5-3240-413a-9a57-ea93c6303269` | 433.87 | 84 / 313198,22884,177445 / 432.61s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `3c19c6d1-672c-467a-8437-6fe21afb8eae` | 581.43 | 91 / 336564,29339,208704 / 571.12s | 1 / 2940,243,0 / 7.12s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de` | 850.22 | 122 / 385023,44053,256075 / 840.61s | 1 / 2708,156,0 / 5.97s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `403b9234-6299-4b5f-a106-70c1bc11ec4c` | 206.15 | 34 / 103809,6830,72982 / 174.79s | 3 / 8798,903,0 / 21.6s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `9efbcd35-186d-49b6-ac24-28ee2bc9a263` | 538.37 | 92 / 337057,25650,194870 / 536.33s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `552b7dd0-96f4-437c-a749-0691e0e4b381` | 881.61 | 137 / 501164,37718,312069 / 825.59s | 6 / 17574,1710,0 / 44.24s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `7de33b48-5163-4f50-b5f3-8deea8185e57` | 596.96 | 120 / 493031,26667,310226 / 596.87s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 38.71 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d` | 944.0 | 125 | (638772, 55567) | 84.69 | False |
| `552b7dd0-96f4-437c-a749-0691e0e4b381` | 869.8 | 143 | (518738, 39428) | 92.96 | False |
| `5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de` | 846.6 | 123 | (387731, 44209) | 69.51 | False |
| `74d6e8b0-f334-4e7e-af55-c095d5d4d1a6` | 787.4 | 112 | (1502372, 47237) | 94.86 | False |
| `e6429658-4de1-42dd-a9e0-2d2b9b02fb10` | 733.7 | 144 | (444714, 34169) | 90.13 | True |
