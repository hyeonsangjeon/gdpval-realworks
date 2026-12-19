# Grade Run Analysis — exp041_sol_retry10

- file: `data/grades/_diagnostic/f81b7bc2b0268c1d015aa5859f4478fe9dfae63073b9c710c86703063ce91c75/_repeats/run-002/exp041_sol_retry10__judge_gpt-5_6-sol__exp041_panel_r2__cfg_a6f4951656c981ba__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__src_0c2dcb3e83c436f1__v2.2.json`
- config: `exp041_panel_r2` (model=gpt-5.6-sol, effort=max)
- tasks: 1/1 (errors=0)

## Quality
- avg_score_pct: **88.55**
- critical_item_pass_rate: **0.0**
- judge_pass_rate: 0.7736
- judge_error_rate: 0.0
- precheck_pass_rate: 0.0

## Wall-clock & latency
- first→last graded_at: 2026-12-19T03:15:17+00:00 → 2026-12-19T03:15:17+00:00
- **wall-clock**: None min
- sum judge latency: 13.7 min (concurrency factor ≈ 137.0x)
- per-task: avg=823.4s, p50=823.4s, p95=823.4s

## Volume
- total API calls: 120 (main=117, perception=3)  |  precheck decisions: 0  (judge share 100.0%)
- tokens: in=764,817  out=59,080
- main tokens: in=756,676 out=58,367; perception tokens: in=8,141 out=713
- render: calls=3, latency=0.1 min; usage_complete=True
- per-task avg (in,out): (764817, 59080)

## Task anchors
| task_id | wall (s) | main calls/tokens/latency | visual calls/tokens/latency | audio calls/tokens/latency | unknown perception calls/tokens/latency | judge errors |
|---|--:|---|---|---|---|---|
| `46b34f78-6c06-4416-87e2-77b6d8b20ce9` | 833.25 | 117 / 756676,58367,286377 / 808.27s | 3 / 8141,713,0 / 15.12s | 0 / 0,0,0 / 0.0s | 0 / 0,0,0 / 0.0s | none |

- judge_error_types: none
- projected_220_wall_hours: 50.92 (at_or_above_44h_envelope; method=task_count_fallback)

## Cost estimate
- raw: unpriced (gpt-5.6-sol)
- effective (cached-discounted): unpriced (gpt-5.6-sol)

## Top-5 slowest tasks
| task_id | latency (s) | calls | tokens (in,out) | pct | critical_fail |
|---|--:|--:|--|--:|---|
| `46b34f78-6c06-4416-87e2-77b6d8b20ce9` | 823.4 | 120 | (764817, 59080) | 88.55 | True |
