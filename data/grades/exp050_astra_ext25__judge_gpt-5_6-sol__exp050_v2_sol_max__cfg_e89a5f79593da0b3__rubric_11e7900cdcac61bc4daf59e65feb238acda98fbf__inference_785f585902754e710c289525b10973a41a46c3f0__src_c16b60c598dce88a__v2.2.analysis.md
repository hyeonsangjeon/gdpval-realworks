# Grade Run Analysis — exp050_astra_ext25

- file: `data/grades/exp050_astra_ext25__judge_gpt-5_6-sol__exp050_v2_sol_max__cfg_e89a5f79593da0b3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_785f585902754e710c289525b10973a41a46c3f0__src_c16b60c598dce88a__v2.2.json`
- config: `exp050_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 24/25 (errors=1)

## Quality
- avg_score_pct: **78.7**
- critical_item_pass_rate: **0.6709**
- judge_pass_rate: 0.6697
- judge_error_rate: 0.0034
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-20T08:21:52+00:00 → 2026-12-20T13:30:57+00:00
- **wall-clock**: 309.1 min
- sum judge latency: 319.9 min (concurrency factor ≈ 1.03x)
- per-task: avg=767.8s, p50=748.0s, p95=1918.6s

## Volume
- total API calls: 3201 (main=3062, perception=139)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=17,914,187  out=1,046,064
- main tokens: in=17,333,622 out=986,712; perception tokens: in=580,565 out=59,352
- render: calls=133, latency=2.0 min; usage_complete=True
- per-task avg (in,out): (716567, 41843)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `76418a2c-a3c0-4894-b89d-2493369135d9` | 937.37 | 185 / 564514,50715,453356 / 928.67s | 1 / 2699,327,0 / 5.98s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `87da214f-fd92-4c58-9854-f4d0d10adce0` | 941.1 | 124 / 520204,58881,261646 / 900.34s | 3 / 8798,751,0 / 17.68s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4520f882-715a-482d-8e87-1cb3cbdfe975` | 1939.29 | 346 / 2413406,110045,1364971 / 1912.33s | 1 / 3371,349,0 / 6.28s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `11dcc268-cb07-4d3a-a184-c6d7a19349bc` | 384.61 | 81 / 247522,17839,193211 / 374.43s | 1 / 2699,324,0 / 8.2s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c44e9b62-7cd8-4f72-8ad9-f8fbddb94083` | 773.53 | 100 / 334896,29500,242541 / 513.16s | 28 / 101651,12700,0 / 234.87s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 219.47 | 38 / 103764,10524,86895 / 206.84s | 0 / 0,0,0 / 0.0s | 6 / 3570,415,0 / 11.06s | 0 / 0,0,0 / 0.0s | audio_perception_failed:3, required_visual_render_target_unavailable:1 |
| `7bbfcfe9-132d-4194-82bb-d6f29d001b01` | 631.47 | 131 / 403845,30826,319593 / 621.45s | 1 / 2699,429,0 / 7.99s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0fad6023-767b-42c1-a1b3-027cd4f583cb` | 813.35 | 138 / 499526,40579,369612 / 760.25s | 6 / 16231,2072,0 / 41.25s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `27e8912c-8bd5-44ba-ad87-64066ea05264` | 348.48 | 75 / 244387,15675,158583 / 334.47s | 1 / 2699,248,0 / 5.37s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b` | 599.23 | 110 / 416848,33783,231607 / 596.9s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `f9f82549-fdde-4462-aff8-e70fba5b8c66` | 412.56 | 73 / 262095,23828,191704 / 409.46s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `bb863dd9-31c2-4f64-911a-ce11f457143b` | 602.35 | 154 / 436152,23541,351450 / 593.5s | 1 / 2777,396,0 / 6.74s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `83d10b06-26d1-4636-a32c-23f92c57f30b` | 714.81 | 121 / 1211733,38562,597475 / 693.51s | 2 / 10702,596,0 / 14.15s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a74ead3b-f67d-4b1c-9116-f6bb81b29d4f` | 733.3 | 135 / 435356,32945,314757 / 667.37s | 6 / 17596,1593,0 / 38.74s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `7d7fc9a7-21a7-4b83-906f-416dea5ad04f` | 1257.35 | 187 / 1026818,72980,532648 / 1222.99s | 2 / 10725,494,0 / 27.82s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `61f546a8-c374-467f-95cc-d0d9b5656eb6` | 0.0 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c2e8f271-7858-412f-b460-472463ad81d9` | 759.18 | 139 / 567265,36482,305851 / 755.54s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a73fbc98-90d4-4134-a54f-2b1d0c838791` | 2038.84 | 199 / 809844,71218,565084 / 1329.85s | 68 / 357560,33117,0 / 644.22s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c6269101-fdc8-4602-b345-eac7597c0c81` | 729.93 | 76 / 443784,37473,221965 / 657.74s | 5 / 14748,2611,0 / 53.17s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c7d83f01-2874-4876-b7fd-52582ec99e1a` | 861.51 | 93 / 1799335,46976,224723 / 861.23s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4c18ebae-dfaa-4b76-b10c-61fcdf26734c` | 1033.65 | 134 / 1587500,59308,625310 / 1003.06s | 2 / 5418,1217,0 / 21.38s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b5d2e6f1-62a2-433a-bcdd-95b260cdd860` | 904.4 | 101 / 2010096,53784,776480 / 871.32s | 1 / 5351,324,0 / 7.24s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b3573f20-5d3e-4954-948f-9461fda693d2` | 163.13 | 34 / 98781,6921,71795 / 153.91s | 1 / 2699,256,0 / 6.82s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6dcae3f5-bf1c-48e0-8b4b-23e6486a934c` | 812.66 | 148 / 521215,41419,379371 / 798.44s | 1 / 2699,467,0 / 7.86s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ec591973-04d5-48c0-981c-1ab2fcec2dc1` | 864.94 | 140 / 374736,42908,298101 / 846.14s | 2 / 5873,666,0 / 15.66s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: audio_perception_failed:3, required_visual_render_target_unavailable:1
- projected_220_wall_hours: 47.61 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol,gpt-audio-1.5)
- effective (cached-discounted): unpriced (gpt-5.6-sol,gpt-audio-1.5)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `a73fbc98-90d4-4134-a54f-2b1d0c838791` | 1974.1 | 267 | (1167404, 104335) | 94.25 | False |
| `4520f882-715a-482d-8e87-1cb3cbdfe975` | 1918.6 | 347 | (2416777, 110394) | 50.63 | False |
| `7d7fc9a7-21a7-4b83-906f-416dea5ad04f` | 1250.8 | 189 | (1037543, 73474) | 91.24 | False |
| `4c18ebae-dfaa-4b76-b10c-61fcdf26734c` | 1024.4 | 136 | (1592918, 60525) | 88.48 | False |
| `76418a2c-a3c0-4894-b89d-2493369135d9` | 934.6 | 186 | (567213, 51042) | 91.94 | False |
