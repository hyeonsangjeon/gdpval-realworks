# P2 readout: how the files here were made

Amendment 6 (`docs/astra-preregistration-amendment-6.md`) is the narrative. Everything below ran offline in
the CI image `wf2-ci-ubu2404-py310-arm64` (Python 3.10.12) with `--network none`, from a checkout of this
branch mounted read-only at `/src`. The inputs outside the repository were mounted read-only:

- `/exp048/<run id>/workspace/` and `/exp049/<run id>/workspace/`: the `batch-results-<run id>` artifacts of
  batch-runs 50391863819, 50418127214 and 50462984638. Their `sol_batch_controls_condition_a.json` files are
  copied byte for byte into `controls_records/`; their `upload/self_report.json` files are not copied (see
  amendment 6, section 1, for the digests and the revisions that hold them).
- `/a63log/`: the job logs of the second-judge grade-runs, as `gh run view <run id> --repo
  hyeonsangjeon/gdpval-realworks --log` prints them. The lines the readout reads are kept in
  `second_judge_logs/`.

## 1. Stage readouts (`stage_readouts/`)

```
python -I -B scripts/sol_stage_readout.py --repo-root /src --measures \
  --stage exp048_astra_head20 data/grades/exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__cfg_fe5bab30c916773d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_bbfc8a0b15eba1c4__v2.2.json /exp048/50418127214/workspace/upload/self_report.json \
  --controls-record exp048_astra_head20 /exp048/50391863819/workspace/sol_batch_controls_condition_a.json \
  --controls-record exp048_astra_head20 /exp048/50418127214/workspace/sol_batch_controls_condition_a.json \
  --json /out/v2/ssr048.json

python -I -B scripts/sol_stage_readout.py --repo-root /src --measures \
  --stage exp049_sol_ctl20 data/grades/exp049_sol_ctl20__judge_gpt-5_6-sol__exp049_v2_sol_max__cfg_991c66cd36b556e0__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_be5134e92223595e8e4c57b573b8be62364c2052__src_4ffa218163766c55__v2.2.json /exp049/50462984638/workspace/upload/self_report.json \
  --controls-record exp049_sol_ctl20 /exp049/50462984638/workspace/sol_batch_controls_condition_a.json \
  --json /out/v2/ssr049.json
```

Kept as `stage_readouts/exp048_astra_head20.readout.json` and `stage_readouts/exp049_sol_ctl20.readout.json`. Leg 2's `self_report.json` (50418127214) is the published one: it holds all 20 rows.

## 2. The P2 readout (`p2_readout.json`)

Run from `/src` (the repository root) with `/out` a scratch folder and `/rec` this folder, both mounted.
`$(ls ...)` picks each regrade's one committed file under `data/grades/_diagnostic/<hash>/_repeats/run-002/`.

```
python -I -B scripts/astra_p2_readout.py --repo-root /src --out-dir /out/v2/full \
  --prereg docs/astra-preregistration.md \
  --astra-grade data/grades/exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__cfg_fe5bab30c916773d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_bbfc8a0b15eba1c4__v2.2.json \
  --astra-controls /exp048/50391863819/workspace/sol_batch_controls_condition_a.json \
  --astra-controls /exp048/50418127214/workspace/sol_batch_controls_condition_a.json \
  --regrade exp037_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp037_panel_r2__*.json) \
  --regrade exp039_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp039_panel_r2__*.json) \
  --regrade exp040_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp040_panel_r2__*.json) \
  --regrade exp041_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp041_panel_r2__*.json) \
  --november-with-retry batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json \
  --november-grade data/grades/exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_87edec6c804a433a__v2.2.json \
  --november-grade data/grades/exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__src_f5fce752e314d028__v2.2.json \
  --november-grade data/grades/exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__src_ee5c88d4c83496a7__v2.2.json \
  --november-grade data/grades/exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__src_e9595b1e599952d5__v2.2.json \
  --second-judge-log exp048_astra_head20 50464206070 /rec/second_judge_logs/exp048_a63.run-50464206070.run-grading.lines.txt \
  --journals exp048_astra_head20 exp048_v2_sol_max data/grades/_combined_usd/exp048_astra_head20 \
  --journals exp048_astra_head20 exp048_a63 data/grades/_combined_usd/exp048_astra_head20/_repeats/run-002 \
  --journals exp037_sol_first25 exp037_panel_r2 data/grades/_combined_usd/exp037_sol_first25/_repeats/run-002 \
  --journals exp039_sol_next98 exp039_panel_r2 data/grades/_combined_usd/exp039_sol_next98/_repeats/run-002 \
  --journals exp040_sol_last97 exp040_panel_r2 data/grades/_combined_usd/exp040_sol_last97/_repeats/run-002 \
  --journals exp041_sol_retry10 exp041_panel_r2 data/grades/_combined_usd/exp041_sol_retry10/_repeats/run-002 \
  --astra-stage-readout /out/v2/ssr048.json \
  --sol-grade data/grades/exp049_sol_ctl20__judge_gpt-5_6-sol__exp049_v2_sol_max__cfg_991c66cd36b556e0__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_be5134e92223595e8e4c57b573b8be62364c2052__src_4ffa218163766c55__v2.2.json \
  --sol-stage-readout /out/v2/ssr049.json \
  --sol-controls /exp049/50462984638/workspace/sol_batch_controls_condition_a.json \
  --journals exp049_sol_ctl20 exp049_v2_sol_max data/grades/_combined_usd/exp049_sol_ctl20 \
  > /out/v2/full_stdout.txt 2> /out/v2/full_stderr.txt
```

Kept here: `/out/v2/full/p2_readout.json` as `p2_readout.json` (sha256
`095d54bf692d27335a5e09dd0f7d502ddd8cc0faaff1b92c0a5e0abb9935f44b`), its printed tables as `p2_readout.txt`
(`6851a413fb2adaaddb4ef100304efec656b07d9e435b365ee5dde772cfb5f9cb`), and `/out/v2/ssr048.json` and
`/out/v2/ssr049.json` (section 1) as `stage_readouts/`. An earlier build on the same inputs, before the P2b
registration commits, printed the same tables; only `provenance` differs (paths, and the digests of
`sol_batch_controls.py` and `sol_batch_grading.py`, which those commits change). The stage readouts are byte
for byte the same in both builds.

## 2a. Second-judge log lines (`second_judge_logs/`)

`exp048_a63.run-50464206070.run-grading.lines.txt` (sha256
`893cb826aaa70b2395197b399d4c0810a4624a2057458e04e46d8dcd5e3e086a`): the lines of the `grade` job's "Run
grading" step that the readout reads (the `GRADE_*` env block, the `[combined-usd]` line that names the run's
journal, and the `[k/n]` score lines), in gh's `job<TAB>step<TAB>line` form, from
`gh run view 50464206070 --repo hyeonsangjeon/gdpval-realworks --log`. The `grade` job's full log, 2,225 lines,
has sha256 `2849e9fa53d07a8aaa1898a75c07c5885f284517371f41057fdd1f2659195af4`; the readout prints the same
tables from either. exp049's second-judge run, 50511549996, was still grading when this folder was made.

## 3. Stage reports (`stage_reports/`)

`batch-runner/results/<experiment>/report/report.md` at the head of each result pull request, byte for byte:

| File | Pull request | Head commit | sha256 |
|---|---|---|---|
| `exp048_astra_head20.report.md` | #851 | `36a84c23d30f5e39502d55626b18f6e7d5f62708` | `5121708bf4e993b98194bcaeaded3b32b02d1b1a4bbf81c200d595fe7b2dc083` |
| `exp049_sol_ctl20.report.md` | #853 | `39aa88a43caa4d025d83814bfbe688dfb2915147` | `7c7e5c4e7a95fcafc9a86613dbdb9176e8e842ba838ff4905975f0639112e45f` |

## 4. Controls records (`controls_records/`)

| File | sha256 |
|---|---|
| `exp048_astra_head20.run-50391863819-1.sol_batch_controls_condition_a.json` | `83f9e8e6ddcdd464167d92958a008f712b2f1797d656676741b73c1d4d748862` |
| `exp048_astra_head20.run-50418127214-1.sol_batch_controls_condition_a.json` | `1989b0faba44697c3d81d9a3b0dbdde79b8f5f542f98c31389c649ccb70ad0f3` |
| `exp049_sol_ctl20.run-50462984638-1.sol_batch_controls_condition_a.json` | `b1cb59184f91b970b2eab473a5733242c29f1f080fab02cf5f10f5a3edc4eef6` |

## 2b. Both second judges

Added after exp049's second-judge grade-run, 50511549996 (config `exp049_a63`, run ordinal 2), stopped at its
USD 100 ceiling after 12 of 20 tasks. Amendment 7 (`docs/astra-preregistration-amendment-7.md`) is the
narrative. Same image, `--network none`, the same read-only mounts as section 2, plus `/a63log/` holding run
50511549996's `grade` job log. The two stage readouts are read from `/rec/stage_readouts/`; they are byte for
byte section 2's `/out/v2/ssr048.json` and `/out/v2/ssr049.json` (the provenance records the same sha256 for
each). The journals are the committed ones, including `data/grades/_combined_usd/exp049_sol_ctl20/_repeats/run-002/run-50511549996-1.combined_usd.jsonl`
(commit `05375181`).

```
python -I -B scripts/astra_p2_readout.py --repo-root /src --out-dir /out/2b/lines/full \
  --prereg docs/astra-preregistration.md \
  --astra-grade data/grades/exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__cfg_fe5bab30c916773d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_bbfc8a0b15eba1c4__v2.2.json \
  --astra-controls /exp048/50391863819/workspace/sol_batch_controls_condition_a.json \
  --astra-controls /exp048/50418127214/workspace/sol_batch_controls_condition_a.json \
  --regrade exp037_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp037_panel_r2__*.json) \
  --regrade exp039_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp039_panel_r2__*.json) \
  --regrade exp040_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp040_panel_r2__*.json) \
  --regrade exp041_panel_r2 $(ls data/grades/_diagnostic/*/_repeats/run-002/*__exp041_panel_r2__*.json) \
  --november-with-retry batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json \
  --november-grade data/grades/exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_87edec6c804a433a__v2.2.json \
  --november-grade data/grades/exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__src_f5fce752e314d028__v2.2.json \
  --november-grade data/grades/exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__src_ee5c88d4c83496a7__v2.2.json \
  --november-grade data/grades/exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__src_e9595b1e599952d5__v2.2.json \
  --second-judge-log exp048_astra_head20 50464206070 /rec/second_judge_logs/exp048_a63.run-50464206070.run-grading.lines.txt \
  --journals exp048_astra_head20 exp048_v2_sol_max data/grades/_combined_usd/exp048_astra_head20 \
  --journals exp048_astra_head20 exp048_a63 data/grades/_combined_usd/exp048_astra_head20/_repeats/run-002 \
  --journals exp037_sol_first25 exp037_panel_r2 data/grades/_combined_usd/exp037_sol_first25/_repeats/run-002 \
  --journals exp039_sol_next98 exp039_panel_r2 data/grades/_combined_usd/exp039_sol_next98/_repeats/run-002 \
  --journals exp040_sol_last97 exp040_panel_r2 data/grades/_combined_usd/exp040_sol_last97/_repeats/run-002 \
  --journals exp041_sol_retry10 exp041_panel_r2 data/grades/_combined_usd/exp041_sol_retry10/_repeats/run-002 \
  --astra-stage-readout /rec/stage_readouts/exp048_astra_head20.readout.json \
  --sol-grade data/grades/exp049_sol_ctl20__judge_gpt-5_6-sol__exp049_v2_sol_max__cfg_991c66cd36b556e0__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_be5134e92223595e8e4c57b573b8be62364c2052__src_4ffa218163766c55__v2.2.json \
  --sol-stage-readout /rec/stage_readouts/exp049_sol_ctl20.readout.json \
  --sol-controls /exp049/50462984638/workspace/sol_batch_controls_condition_a.json \
  --journals exp049_sol_ctl20 exp049_v2_sol_max data/grades/_combined_usd/exp049_sol_ctl20 \
  --second-judge-log exp049_sol_ctl20 50511549996 /rec/second_judge_logs/exp049_a63.run-50511549996.run-grading.lines.txt \
  --journals exp049_sol_ctl20 exp049_a63 data/grades/_combined_usd/exp049_sol_ctl20/_repeats/run-002 \
  > /out/2b/lines/stdout.txt 2> /out/2b/lines/stderr.txt
```

Exit 0, empty stderr. Kept here: `/out/2b/lines/full/p2_readout.json` as `p2_readout_both_judges.json` (sha256
`e8847ef4562e06a9f269254252fc494d0694b71d34923f8a1c4775cf545227e2`) and `/out/2b/lines/stdout.txt` as
`p2_readout_both_judges.txt` (`75410617e1e94c933c249731d735c617d71121a63cb12955bfcbad5cb135125a`).

**Log lines.** `second_judge_logs/exp049_a63.run-50511549996.run-grading.lines.txt` (sha256
`25fa3abbc741f341a83173f11e896f1b0a64e91699013b95d6b8aca46f80933f`, 27 lines) holds the same selection as
section 2a's file, in the same `job<TAB>step<TAB>line` form: the "Run grading" step's 14 `GRADE_*` env lines,
the one `[combined-usd]` line that names `run-50511549996-1.combined_usd.jsonl`, and the 12 `[k/n]` score
lines. It comes from `gh run view 50511549996 --repo hyeonsangjeon/gdpval-realworks --log`, `grade` job only:
2,214 lines, sha256 `946f771a7a3480fbc6b5b3a016d70dd0e534bf99575ce2304c6ec84dd191412e` (not kept). The step
printed no "Track 2 grading stopped" or "runtime diagnostic save failed" line. The same selection applied to
run 50464206070's full log reproduces section 2a's file byte for byte.

**Same stdout from the full log.** The command above, run again with `--out-dir /out/2b/log/full`, the last
`--second-judge-log` reading `/a63log/run-50511549996.grade-job.log` and the output in `/out/2b/log/`, exits 0
with empty stderr. Both stdouts have sha256 `75410617e1e94c933c249731d735c617d71121a63cb12955bfcbad5cb135125a`.
The two JSON files differ only in `provenance`: the `--out-dir` argument, and the second-judge log's path and
sha256.

**Primary tables unchanged.** `diff p2_readout.txt p2_readout_both_judges.txt` removes and changes no line; it
only adds lines:

- `57a58`: the money row for `exp049_a63` (`astra_list_20261216`, spent 99.71535936, ceiling 100);
- `75a77,91`: the table of exp049's second-judge log;
- `93a110,130`: the second-judge comparison (amendment 5, section 4).

In the JSON, against `p2_readout.json`, only `money` (that row added; the `astra_list_20261216` basis total
now covers both second-judge grades), `second_judge` (exp049's log and the comparison added) and `provenance`
differ.
