# Grade Run Analysis — exp051_sol_ctl25

- file: `data/grades/exp051_sol_ctl25__judge_gpt-5_6-sol__exp051_v2_sol_max__cfg_6ff9d70f7bb77591__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a59c1c9f672a3685528687a29fd777efea6a6163__src_137f59dc5579e72a__v2.2.json`
- config: `exp051_v2_sol_max` (model=gpt-5.6-sol, effort=max)
- tasks: 24/25 (errors=1)

## Quality
- avg_score_pct: **76.48**
- critical_item_pass_rate: **0.6282**
- judge_pass_rate: 0.6328
- judge_error_rate: 0.0328
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-20T14:09:41+00:00 → 2026-12-20T18:53:59+00:00
- **wall-clock**: 284.3 min
- sum judge latency: 298.2 min (concurrency factor ≈ 1.05x)
- per-task: avg=715.6s, p50=659.8s, p95=1239.2s

## Volume
- total API calls: 3096 (main=3026, perception=70)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=16,055,986  out=1,017,941
- main tokens: in=15,825,776 out=990,338; perception tokens: in=230,210 out=27,603
- render: calls=64, latency=2.2 min; usage_complete=True
- per-task avg (in,out): (642239, 40718)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `76418a2c-a3c0-4894-b89d-2493369135d9` | 1127.88 | 183 / 527014,57685,421224 / 1116.32s | 1 / 2699,488,0 / 9.37s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `87da214f-fd92-4c58-9854-f4d0d10adce0` | 932.34 | 127 / 481797,52157,278616 / 903.12s | 3 / 8798,669,0 / 15.57s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4520f882-715a-482d-8e87-1cb3cbdfe975` | 2434.1 | 355 / 2630577,130029,1192723 / 2363.3s | 1 / 2699,526,0 / 9.09s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `11dcc268-cb07-4d3a-a184-c6d7a19349bc` | 327.78 | 79 / 215942,12964,183924 / 318.4s | 1 / 2699,386,0 / 7.88s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c44e9b62-7cd8-4f72-8ad9-f8fbddb94083` | 873.93 | 105 / 391907,32687,267536 / 598.25s | 28 / 123413,14098,0 / 249.1s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4b894ae3-1f23-4560-b13d-07ed1132074e` | 204.98 | 38 / 102850,9483,86804 / 193.14s | 0 / 0,0,0 / 0.0s | 6 / 3570,398,0 / 10.61s | 0 / 0,0,0 / 0.0s | audio_perception_failed:4, required_visual_render_target_unavailable:1 |
| `7bbfcfe9-132d-4194-82bb-d6f29d001b01` | 608.39 | 130 / 429572,30160,326223 / 601.14s | 1 / 3371,241,0 / 5.37s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `0fad6023-767b-42c1-a1b3-027cd4f583cb` | 916.24 | 150 / 572515,46787,404484 / 848.72s | 6 / 16231,2665,0 / 50.04s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `27e8912c-8bd5-44ba-ad87-64066ea05264` | 476.51 | 78 / 290153,17378,171523 / 455.76s | 1 / 2699,280,0 / 9.1s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b` | 631.77 | 113 / 509860,39958,246664 / 628.58s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `f9f82549-fdde-4462-aff8-e70fba5b8c66` | 304.02 | 69 / 354215,15558,196791 / 300.26s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `bb863dd9-31c2-4f64-911a-ce11f457143b` | 596.15 | 154 / 445917,24143,351892 / 586.08s | 1 / 2777,349,0 / 7.87s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `83d10b06-26d1-4636-a32c-23f92c57f30b` | 792.43 | 125 / 1247814,47505,582003 / 767.45s | 2 / 5398,853,0 / 18.56s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a74ead3b-f67d-4b1c-9116-f6bb81b29d4f` | 760.94 | 132 / 484891,37811,309632 / 682.0s | 6 / 17596,1840,0 / 42.2s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `7d7fc9a7-21a7-4b83-906f-416dea5ad04f` | 1244.82 | 192 / 1023232,77744,575690 / 1228.23s | 2 / 6765,596,0 / 10.94s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `61f546a8-c374-467f-95cc-d0d9b5656eb6` | 1064.17 | 161 / 670678,67840,339256 / 1036.29s | 1 / 2699,262,0 / 6.03s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c2e8f271-7858-412f-b460-472463ad81d9` | 663.6 | 139 / 648580,35360,301070 / 659.76s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `a73fbc98-90d4-4134-a54f-2b1d0c838791` | 634.06 | 107 / 418052,38228,302476 / 626.29s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | task_visual_budget_exceeded:37 |
| `c6269101-fdc8-4602-b345-eac7597c0c81` | 500.4 | 71 / 536278,28376,186038 / 430.79s | 5 / 14748,1592,0 / 32.24s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `c7d83f01-2874-4876-b7fd-52582ec99e1a` | 588.5 | 90 / 900187,38970,203652 / 588.42s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `4c18ebae-dfaa-4b76-b10c-61fcdf26734c` | 0.01 | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b5d2e6f1-62a2-433a-bcdd-95b260cdd860` | 799.07 | 101 / 1862418,54980,788436 / 781.9s | 1 / 2777,475,0 / 9.39s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `b3573f20-5d3e-4954-948f-9461fda693d2` | 198.99 | 37 / 131480,11092,79038 / 189.15s | 1 / 2699,245,0 / 5.29s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `6dcae3f5-bf1c-48e0-8b4b-23e6486a934c` | 755.38 | 152 / 567495,40260,389553 / 736.63s | 1 / 2699,834,0 / 12.86s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |
| `ec591973-04d5-48c0-981c-1ab2fcec2dc1` | 743.9 | 138 / 382352,43183,294893 / 722.51s | 2 / 5873,806,0 / 16.02s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: audio_perception_failed:4, required_visual_render_target_unavailable:1, task_visual_budget_exceeded:37
- projected_220_wall_hours: 44.44 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol,gpt-audio-1.5)
- effective (cached-discounted): unpriced (gpt-5.6-sol,gpt-audio-1.5)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `4520f882-715a-482d-8e87-1cb3cbdfe975` | 2372.4 | 356 | (2633276, 130555) | 39.11 | True |
| `7d7fc9a7-21a7-4b83-906f-416dea5ad04f` | 1239.2 | 194 | (1029997, 78340) | 88.0 | False |
| `76418a2c-a3c0-4894-b89d-2493369135d9` | 1125.7 | 184 | (529713, 58173) | 60.63 | True |
| `61f546a8-c374-467f-95cc-d0d9b5656eb6` | 1042.3 | 162 | (673377, 68102) | 55.93 | True |
| `87da214f-fd92-4c58-9854-f4d0d10adce0` | 918.7 | 130 | (490595, 52826) | 84.19 | False |
