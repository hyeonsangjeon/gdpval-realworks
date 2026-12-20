# P2b readout: how the files here were made

Amendment 8 (`docs/astra-preregistration-amendment-8.md`) is the narrative. Everything below ran offline in
the CI image `wf2-ci-ubu2404-py310-arm64:e33cf06` with `--network none` and `--read-only` (a tmpfs at
`/tmp`), at about 19:02 UTC on 2026-12-20. The checkout was main at
`0bffbc2201cfa9f338eab44bce169c426009c082`'s tree (`0bffbc22`, the exp051 auto-analysis commit), mounted
read-only at `/src`. `scripts/astra_p2b_readout.py`, `scripts/astra_p2_readout.py` and
`scripts/sol_stage_readout.py` are byte for byte as pull request #856 merged them (`5b156f7b`): `git diff
5b156f7b 0bffbc22 -- scripts/ batch-runner/scripts/ docs/` is empty. The inputs outside the repository were
mounted read-only:

- `/exp048/<run id>/workspace/` and `/exp049/<run id>/workspace/`: the `batch-results-<run id>` artifacts of
  batch-runs 50391863819, 50418127214 and 50462984638, as the P2 readout used them
  (`batch-runner/docs/run_records/astra_p2_readout_20261219/commands.md`).
- `/exp050/<run id>/workspace/` and `/exp051/<run id>/workspace/`: the `batch-results-<run id>` artifacts of
  batch-runs 50541641769 and 50559763455 (exp050) and 50575365114 and 50590578793 (exp051), downloaded on the
  owner's yes on 2026-12-20. Their `sol_batch_controls_condition_a.json` files are copied byte for byte into
  `controls_records/`. Their `upload/self_report.json` files are not copied; amendment 8, section 1, gives
  their digests.

`/out` was a scratch folder. The script ran from `/src` and set `G=data/grades`, `REC` to the P2 run record
folder, and `G48` to `G51` to the four primary grade files (`$G/<experiment>__judge_gpt-5_6-sol__<config>__*.json`):

```
G48=data/grades/exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__cfg_fe5bab30c916773d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_bbfc8a0b15eba1c4__v2.2.json
G49=data/grades/exp049_sol_ctl20__judge_gpt-5_6-sol__exp049_v2_sol_max__cfg_991c66cd36b556e0__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_be5134e92223595e8e4c57b573b8be62364c2052__src_4ffa218163766c55__v2.2.json
G50=data/grades/exp050_astra_ext25__judge_gpt-5_6-sol__exp050_v2_sol_max__cfg_e89a5f79593da0b3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_785f585902754e710c289525b10973a41a46c3f0__src_c16b60c598dce88a__v2.2.json
G51=data/grades/exp051_sol_ctl25__judge_gpt-5_6-sol__exp051_v2_sol_max__cfg_6ff9d70f7bb77591__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a59c1c9f672a3685528687a29fd777efea6a6163__src_137f59dc5579e72a__v2.2.json
```

## 1. Stage readouts (`stage_readouts/`)

```
python -I -B scripts/sol_stage_readout.py --repo-root /src --measures \
  --stage exp050_astra_ext25 $G50 /exp050/50559763455/workspace/upload/self_report.json \
  --controls-record exp050_astra_ext25 /exp050/50541641769/workspace/sol_batch_controls_condition_a.json \
  --controls-record exp050_astra_ext25 /exp050/50559763455/workspace/sol_batch_controls_condition_a.json \
  --json /out/ssr050.json

python -I -B scripts/sol_stage_readout.py --repo-root /src --measures \
  --stage exp051_sol_ctl25 $G51 /exp051/50590578793/workspace/upload/self_report.json \
  --controls-record exp051_sol_ctl25 /exp051/50575365114/workspace/sol_batch_controls_condition_a.json \
  --controls-record exp051_sol_ctl25 /exp051/50590578793/workspace/sol_batch_controls_condition_a.json \
  --json /out/ssr051.json
```

Both exit 0 with empty stderr. Kept as `stage_readouts/exp050_astra_ext25.readout.json` and
`stage_readouts/exp051_sol_ctl25.readout.json`. Each run's leg 2 `self_report.json` is the published one: it
holds all 25 rows.

## 2. The P2b readout (`p2b_readout.json`)

```
python -I -B scripts/astra_p2b_readout.py --repo-root /src --out-dir /out/full \
  --prereg docs/astra-preregistration.md \
  --p2-astra-grade $G48 --p2-astra-stage-readout $REC/stage_readouts/exp048_astra_head20.readout.json \
  --p2-astra-controls /exp048/50391863819/workspace/sol_batch_controls_condition_a.json \
  --p2-astra-controls /exp048/50418127214/workspace/sol_batch_controls_condition_a.json \
  --p2-sol-grade $G49 --p2-sol-stage-readout $REC/stage_readouts/exp049_sol_ctl20.readout.json \
  --p2-sol-controls /exp049/50462984638/workspace/sol_batch_controls_condition_a.json \
  --p2-readout $REC/p2_readout.json \
  --astra-grade $G50 --astra-stage-readout /out/ssr050.json \
  --astra-controls /exp050/50541641769/workspace/sol_batch_controls_condition_a.json \
  --astra-controls /exp050/50559763455/workspace/sol_batch_controls_condition_a.json \
  --sol-grade $G51 --sol-stage-readout /out/ssr051.json \
  --sol-controls /exp051/50575365114/workspace/sol_batch_controls_condition_a.json \
  --sol-controls /exp051/50590578793/workspace/sol_batch_controls_condition_a.json \
  --journals exp048_astra_head20 exp048_v2_sol_max $G/_combined_usd/exp048_astra_head20 \
  --journals exp049_sol_ctl20 exp049_v2_sol_max $G/_combined_usd/exp049_sol_ctl20 \
  --journals exp050_astra_ext25 exp050_v2_sol_max $G/_combined_usd/exp050_astra_ext25 \
  --journals exp051_sol_ctl25 exp051_v2_sol_max $G/_combined_usd/exp051_sol_ctl25 \
  --november-with-retry batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json \
  --november-grade data/grades/exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_87edec6c804a433a__v2.2.json \
  --november-grade data/grades/exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__src_f5fce752e314d028__v2.2.json \
  --november-grade data/grades/exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__src_ee5c88d4c83496a7__v2.2.json \
  --november-grade data/grades/exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__src_e9595b1e599952d5__v2.2.json \
  > /out/p2b_stdout.txt 2> /out/p2b_stderr.txt
```

Exit 0, empty stderr. No `--placement` is given: none of the four batch-runs was placed outside Azure, and
the grade-runs refused outside Azure (exp050: 50599171800, 50599330108; exp051: 50632501037, 50632700243,
50632921396) never opened a journal. No `--plan-cost` is given, so the USD 3,000 check prints undetermined,
as P2's did. No `--resolve-unclassified` is given: no row is unclassified.

Kept here: `/out/full/p2b_readout.json` as `p2b_readout.json` and `/out/p2b_stdout.txt` as
`p2b_readout.txt`.

## 3. An independent check of the statistic

Outside the container, a short script read the four primary grade files directly (not the readout's
output), took the frozen order from `p2b_readout.json`'s `per_task`, left out be830ca0 and 61f546a8 (Astra,
`no_deliverables`, Azure-side) and 4c18ebae (Sol, `no_deliverables`, content filter), turned each `pct` into
integer hundredths, and ran section 7 as written (`random.Random(20261217)`, 100,000 resamples of
`rng.randrange(n)`, the 5,000th smallest mean). It printed n 42, mean 2771/2100 and LB -2423/2100: the
readout's figures exactly.

## 4. Stage reports (`stage_reports/`)

`batch-runner/results/<experiment>/report/report.md` at the head of each result pull request, byte for byte:

| File | Pull request | Head commit | sha256 |
|---|---|---|---|
| `exp050_astra_ext25.report.md` | #857 | `a0589bdbfc8bd684fa9c3337d4fb85c216845a42` | `afbe373d39f9b683b158d440c32b903d7ac52d0f95f6363194d161d03312b88b` |
| `exp051_sol_ctl25.report.md` | #858 | `c688c773812f58658ec41bd53c48d7fd30731015` | `ff62e00554b1f65f2e168a2cc744317a1817fa05cdc5f3554ac23c056c9762d5` |

## 5. Digests

| File | sha256 |
|---|---|
| `p2b_readout.json` | `d5a12946add4eb706b74324714c178991b234eb27d560d163bb14e43931b395a` |
| `p2b_readout.txt` | `11e9e6f9f3ce6fad742cd2a8dbd3de28d0dec2e54d8c16f16824ff13e3d62f0b` |
| `stage_readouts/exp050_astra_ext25.readout.json` | `88981d4f847feadebe22efe4612703788fe6ca83b167625af76f352406f69e63` |
| `stage_readouts/exp051_sol_ctl25.readout.json` | `cb58c711219b99ff780f8d4506be530a27eae6da375eb2b28236f15dcfe6f532` |
| `controls_records/exp050_astra_ext25.run-50541641769-1.sol_batch_controls_condition_a.json` | `ea13b3435139f2a8d2c8fb19fbe19721f7b038662a2b745e7b4905b8a137cbdf` |
| `controls_records/exp050_astra_ext25.run-50559763455-1.sol_batch_controls_condition_a.json` | `49a3806254e35a830b60fb5c7af25471c4a4d0ff2b9b9978b00a28eb5646608c` |
| `controls_records/exp051_sol_ctl25.run-50575365114-1.sol_batch_controls_condition_a.json` | `2af3e84a684142732e2a6a7e63550c9bf30c88b9424d3f1b487186e9801facdb` |
| `controls_records/exp051_sol_ctl25.run-50590578793-1.sol_batch_controls_condition_a.json` | `7b0a842c4e8a3246b4206d76f8339353a61fbff544daa2ffdfa38bdff9815bd0` |
