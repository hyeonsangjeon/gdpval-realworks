# Grade Run Analysis — exp062_a62_rest87

- file: `data/grades/_diagnostic/9931e34a3074fbd1cd7867dada7ac69bf8fa21f1673d4fd03e363706be05eca4/_repeats/run-003/exp062_a62_rest87__judge_gpt-5_6-sol__exp062_repair__cfg_9d743be8245c0d0c__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c0807f73c5ca2e30d39e0008b0857f3ea251a57__src_ed00f0d4e3065ce3__v2.2.json`
- config: `exp062_repair` (model=gpt-5.6-sol, effort=max)
- tasks: 9/9 (errors=0)

## Quality
- avg_score_pct: **86.94**
- critical_item_pass_rate: **0.8**
- judge_pass_rate: 0.7808
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2027-01-02T00:23:45+00:00 → 2027-01-02T01:52:23+00:00
- **wall-clock**: 88.6 min
- sum judge latency: 97.5 min (concurrency factor ≈ 1.1x)
- per-task: avg=649.9s, p50=611.0s, p95=927.4s

## Volume
- total API calls: 1015 (main=981, perception=34)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=3,691,448  out=314,591
- main tokens: in=3,598,525 out=298,963; perception tokens: in=92,923 out=15,628
- render: calls=34, latency=0.3 min; usage_complete=True
- per-task avg (in,out): (410161, 34955)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `c9bf9801-9640-45fa-8166-1ab01f2d98e4` | 582.98 | 114 / 477850,28040,282114 / 541.7s | 6 / 16254,1316,0 / 32.34s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4b98ccce-9e42-44e9-9115-6fc3e79de288` | 615.42 | 98 / 587766,33374,285134 / 603.84s | 1 / 3371,314,0 / 7.17s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d` | 931.09 | 119 / 463792,54717,308318 / 920.07s | 1 / 2711,285,0 / 7.35s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `e6429658-4de1-42dd-a9e0-2d2b9b02fb10` | 910.24 | 138 / 414699,37543,306718 / 749.4s | 11 / 29890,9169,0 / 151.94s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `58ac1cc5-5754-4580-8c9c-8c67e1a9d619` | 640.64 | 104 / 346988,33590,255086 / 613.96s | 1 / 2777,1303,0 / 20.83s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `46bc7238-3501-4839-b989-e2bd47853676` | 593.5 | 101 / 369482,27060,230978 / 525.68s | 10 / 27048,2272,0 / 58.07s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de` | 797.77 | 121 / 363798,48618,258010 / 788.83s | 1 / 2708,199,0 / 5.49s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `7151c60a-d4cb-4fc4-8169-3d4cb446e6b9` | 328.28 | 70 / 194906,13629,154377 / 305.61s | 3 / 8164,770,0 / 17.09s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `7de33b48-5163-4f50-b5f3-8deea8185e57` | 499.93 | 116 / 379244,22392,276463 / 499.87s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 40.06 (below_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d` | 927.4 | 120 | (466503, 55002) | 91.25 | False |
| `e6429658-4de1-42dd-a9e0-2d2b9b02fb10` | 901.3 | 149 | (444589, 46712) | 91.22 | False |
| `5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de` | 794.3 | 122 | (366506, 48817) | 68.97 | False |
| `58ac1cc5-5754-4580-8c9c-8c67e1a9d619` | 634.8 | 105 | (349765, 34893) | 91.99 | True |
| `4b98ccce-9e42-44e9-9115-6fc3e79de288` | 611.0 | 99 | (591137, 33688) | 74.62 | False |
