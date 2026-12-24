# exp060's readout: how the files here were made

`docs/astra62-head45-report.md` is the report. Everything below ran offline on 2026-12-24 on macOS. The two JSON files
were made in a checkout of main at `bb565d5b370c33e2137cab65ec1f2c184b0ce9a1`, the commit with exp060's auto-analysis.
They were made once more, together with `comparison.txt`, at `dc9cbc7c828882f6b3deda7eecb80b8f8df9776a`, from which
this folder's branch starts, with Python 3.12. They came out byte for byte the same. Between the two commits only the
changelog and one amendment of gpt-6-astra's pre-registration changed.

`scripts/compare_runs.py` is byte for byte as pull request #874 merged it on 2026-12-23 at 04:36 UTC (`32249668`),
before the judging began on 2026-12-24 at 01:43 UTC.

The inputs:

- **The grade**, in `data/grades/`. Two judging runs wrote it,
  [51484954762](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51484954762) and
  [51535674787](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51535674787), after the free dry run
  [51484474941](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51484474941). It is final since commit
  `d72854d8`. verify-published passed in both.
- **The parts' own records** of the three solve runs,
  [51241561422](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51241561422),
  [51289350109](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51289350109) and
  [51323059289](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51323059289): each run's
  `sol_batch_controls_condition_a.json`, downloaded with the owner's yes and copied byte for byte into
  `controls_records/`.
- **The published answers' `self_report.json`**, from `HyeonSang/exp060_a62_head45` at revision
  `3f64fae3af18e638082a04907a8263018f6834eb`. It is not copied here, as in the records before this one. Its sha256 is
  `4959266b946d63b063c2a0847b2fd642233f6abc1b28f4e6513c755481fa64f6`.
- **December's runs** (exp048 to exp051): their committed grades, and their readouts and records in
  `../astra_p2_readout_20261219/` and `../astra_p2b_readout_20261220/`.

`G60` is
`data/grades/exp060_a62_head45__judge_gpt-5_6-sol__exp060_v2_sol_max__cfg_74835e89642db6a1__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3f64fae3af18e638082a04907a8263018f6834eb__src_071963eaba940b21__v2.2.json`,
`REC` is this folder and `SELF` is the `self_report.json`.

## 1. The stage readout (`stage_readouts/`)

```
python -I -B scripts/sol_stage_readout.py --measures \
  --stage exp060_a62_head45 $G60 $SELF \
  --controls-record exp060_a62_head45 $REC/controls_records/exp060_a62_head45.run-51241561422-1.sol_batch_controls_condition_a.json \
  --controls-record exp060_a62_head45 $REC/controls_records/exp060_a62_head45.run-51289350109-1.sol_batch_controls_condition_a.json \
  --controls-record exp060_a62_head45 $REC/controls_records/exp060_a62_head45.run-51323059289-1.sol_batch_controls_condition_a.json \
  --json $REC/stage_readouts/exp060_a62_head45.readout.json
```

Exit 0, empty stderr.

## 2. The comparison (`comparison.json`, `comparison.txt`)

```
python -I -B scripts/compare_runs.py --tasks docs/astra62-preregistration.md \
  --side exp060_a62_head45 \
  --side exp048_astra_head20 exp050_astra_ext25 \
  --side exp049_sol_ctl20 exp051_sol_ctl25 \
  --record $REC --json $REC/comparison.json > $REC/comparison.txt
```

Exit 0, empty stderr. Under "Before reporting" it lists nothing.

## 3. What was looked at after the scores were seen

Section 6 of the report leaves out single tasks. Those gaps come from the same function, `gap()` in
`scripts/compare_runs.py`, over the tasks that are left, in the order of the list. So the draws start again from
`random.Random(20261217)` with fewer tasks.

| Main gap without | Tasks | Gap | Low | High |
|---|---|---|---|---|
| 27e8912c | 41 | -359/205 | -13327/4100 | -1359/4100 |
| 27e8912c, c44e9b62, 1752cb53, b1a79ce1, a73fbc98 and c6269101 | 36 | -6559/3600 | -839/240 | -52/225 |
| 27e8912c, c44e9b62, 1752cb53, b1a79ce1, a73fbc98, c6269101 and 87da214f | 35 | -2937/1750 | -1693/500 | -53/700 |
| c2e8f271 | 41 | -1338/1025 | -10733/4100 | -97/4100 |

The points that section 6 lists for files the judge was not shown are read from the grade files: `selected_paths` says
which files an item was marked from, and `awarded_score` and `max_score` say what it got. An answer counts there if it
has the file, lost points on the items about it, and the file is not among their `selected_paths`. The items:

| Task | Items about the file, counted from 1 in the order of the grade |
|---|---|
| 27e8912c | 2, 23 to 36 |
| c44e9b62 | 5, 15, 16, 37 |
| 1752cb53 | 2 |
| b1a79ce1 | 34, 35 |
| a73fbc98 | 14, 37 |
| c6269101 | 1 |

## 4. An independent check of the statistic

A short script without any code of this repository read the five grade files and the list of tasks, turned each score
into hundredths and drew as section 6 of the pre-registration says: 100,000 times, one `randrange(n)` per draw, the
2,500th smallest and the 2,500th largest average. It gave the eight gaps of `comparison.json` and the four above
exactly.

## 5. The stop signs

After every part `scripts/stop_signs.py` read the twelve signs of section 7 from the job logs, the parts' records and
the saved work. After the first part one was met, new input per task (amendment 1). After the second and the third
none was. Its output is not kept here. The figures that the report gives for it can be counted from
`controls_records/`.

The words with which the lost tasks ended are from the public job logs of the solve runs. GitHub keeps such logs only
for a while, so the five lines stand here:

| Model | GitHub run | Logged at (UTC) | Line |
|---|---|---|---|
| gpt-6.2-astra | 51241561422 | 2026-12-23T04:50:45 | `[sol-batch] be830ca0 attempt 1: booked 8.02521300 (settled_partial); app-server window 1000000; last request input tokens 24690; tier short at 24690; solve spend 18.47020392 ✗ the Codex turn failed: stream disconnected before completion: Transport error: network error: error decoding response body, mem=211MB` |
| gpt-6.2-astra | 51323059289 | 2026-12-23T13:45:11 | `[sol-batch] 4c18ebae attempt 1: booked 7.61290866 (settled_partial); app-server window 1000000; last request input tokens 33767; tier short at 33767; solve spend 122.55952968 ✗ the Codex turn failed: stream disconnected before completion: Incomplete response returned, reason: content_filter, mem=212MB` |
| gpt-6-astra | 50391863819 | 2026-12-18T22:17:15 | `[sol-batch] be830ca0 attempt 1: booked 10.56436553 (settled_partial); app-server window 1000000; last request input tokens 41943; tier short at 41943; solve spend 24.84168751 ✗ the Codex turn failed: stream disconnected before completion: Transport error: network error: error decoding response body, mem=229MB` |
| gpt-6-astra | 50541641769 | 2026-12-20T00:30:36 | `[sol-batch] 61f546a8 attempt 1: booked 8.37261863 (settled_partial); app-server window 1000000; last request input tokens 10934; tier short at 10934; solve spend 72.64220202 ✗ the Codex turn failed: stream disconnected before completion: Transport error: network error: error decoding response body, mem=229MB` |
| gpt-5.6-sol | 50590578793 | 2026-12-20T06:25:20 | `[sol-batch] 4c18ebae attempt 1: booked 3.45731211 (settled_partial); app-server window 1000000; last request input tokens 15036; tier short at 15036; solve spend 46.43746590 ✗ the Codex turn failed: stream disconnected before completion: Incomplete response returned, reason: content_filter, mem=225MB` |

## 6. The stage report (`stage_reports/`)

`batch-runner/results/exp060_a62_head45/report/report.md` at the head of the result pull request, #878, byte for byte
(commit `56fd6a70547a16838b47dca3ced1c62d2c294ea9`). gpt-5.6-sol wrote its text on 2026-12-23, before the judging. So
it knows no score, and its advice is a model's and not ours.

## 7. Digests

| File | sha256 |
|---|---|
| `comparison.json` | `38e25e522f820ccef124cd4377169443bd8095a6525773269d784babe14cbbe9` |
| `comparison.txt` | `f5211cde0905f25e4b084f004e59cb4b601ccf3394cc11e77e29947d58169f8d` |
| `controls_records/exp060_a62_head45.run-51241561422-1.sol_batch_controls_condition_a.json` | `b5a4da088443ad35297347255fd0b0ac273a507f9a9ad6165da5530eca8c6a33` |
| `controls_records/exp060_a62_head45.run-51289350109-1.sol_batch_controls_condition_a.json` | `d9eae76aa2471d425c1cf22af1fa5f0b9d32b3c275c7c7b3f0c7e671042a130a` |
| `controls_records/exp060_a62_head45.run-51323059289-1.sol_batch_controls_condition_a.json` | `c5f4d1410386386f16732347e2d16c7bd8a1f5e56d5fdac3f1c0eea7072d4766` |
| `stage_readouts/exp060_a62_head45.readout.json` | `2113911b8276dbb4e8ba054e378c8908b0aa172225ab96dc07f710e85b225ef7` |
| `stage_reports/exp060_a62_head45.report.md` | `d8eb2789eae93f367b92ef3db34d4766faf7d84a9950c0317c913f70f6f18648` |
