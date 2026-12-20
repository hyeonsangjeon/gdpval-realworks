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

## 2c. Two-decimal check (amendment 7, section 7)

Added 2026-12-20. Information only; nothing else in this directory was regenerated. Same image, `--network
none` and `--read-only`, the checkout read-only at `/src`. Also mounted read-only, each in a directory of its
own:

- `/a48/`: the artifact `grade-exp048_astra_head20` of grade-run 50464206070, downloaded on the owner's yes at
  about 13:04 UTC on 2026-12-19. One file, sha256 `0e7dbf16bf109b2a5a846eb557932e11c260f09eefa9b8946947a217a063e669`.
- `/a49/`: the artifact `grade-exp049_sol_ctl20` of grade-run 50511549996, downloaded on the owner's yes at
  about 02:18 UTC on 2026-12-20. One file, sha256 `083c1918933c73b3d8723adefce7566469aa44d286bf0eeea10a452515dcbb5c`.
- `/chk/`: the script below.

Neither artifact file is published.

```
cd /tmp
python3 -I -B /chk/a63_two_dp_check.py /src \
  /a48/exp048_astra_head20__judge_gpt-6_3-astra__exp048_a63__cfg_bd6f1c12b037992f__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_6a7582b6348e9d91__v2.2.json \
  /a49/exp049_sol_ctl20__judge_gpt-6_3-astra__exp049_a63__cfg_da7775074df3499a__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_be5134e92223595e8e4c57b573b8be62364c2052__src_f490b2a6a2156550__v2.2.json \
  /src/batch-runner/docs/run_records/astra_p2_readout_20261219/second_judge_logs/exp048_a63.run-50464206070.run-grading.lines.txt \
  /src/batch-runner/docs/run_records/astra_p2_readout_20261219/second_judge_logs/exp049_a63.run-50511549996.run-grading.lines.txt
```

Exit 0, empty stderr. The script (sha256 `eed9ed68cdbb5001536652f89ced5c904c86fb6f40db689e28ad59a95b4978b1`):

```python
"""Amendment 5 section 4's tables (b) and (c) with the grade artifacts' 2 dp scores in place of the logs' 1 dp.
Usage: python3 -I -B a63_two_dp_check.py REPO ART048 ART049 LOG048 LOG049"""
import importlib.util, json, re, sys
from fractions import Fraction
from pathlib import Path

repo, art48, art49, log48, log49 = map(Path, sys.argv[1:6])
spec = importlib.util.spec_from_file_location("p2r", repo / "scripts/astra_p2_readout.py")
p2r = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = p2r  # its dataclasses resolve annotations through sys.modules
spec.loader.exec_module(p2r)
load = lambda path: json.loads(path.read_text())
tasks = lambda grade: {t["task_id"]: t for t in grade["tasks"]}
S48 = tasks(load(next((repo / "data/grades").glob("exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__*.json"))))
S49 = tasks(load(next((repo / "data/grades").glob("exp049_sol_ctl20__judge_gpt-5_6-sol__exp049_v2_sol_max__*.json"))))
G48, G49 = load(art48), load(art49)
A48, A49 = tasks(G48), tasks(G49)
for name, grade in (("exp048_a63", G48), ("exp049_a63", G49)):
    print(f"{name}: run_status {grade['run_status']}, judge {grade['judge']['model']}, effort {grade['judge']['reasoning_effort']}, "
          f"experiment {grade['experiment_id']}, revision {grade['source_inference_revision']}")
record = load(repo / "batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout_both_judges.json")
comparison = record["second_judge"]["comparison"]
in_b = comparison["table_b"]["gpt-6.3-astra"]["tasks"]
on49 = [row["task_id"] for row in comparison["table_c"]["exp049_sol_ctl20"]["rows"]]


def log_pct(path):
    found = (re.search(r"\] (\w{8}) -> ([\d.]+)% \(([\d.]+)/(\d+)\)", line) for line in path.open())
    return {m.group(1): (m.group(2), m.group(3), int(m.group(4))) for m in found if m}


L48, L49 = log_pct(log48), log_pct(log49)
h = p2r.hundredths
for name, art, log in (("exp048_a63", A48, L48), ("exp049_a63", A49, L49)):
    same = sum(1 for t in art.values() if (f"{t['pct']:.1f}", f"{t['total_awarded']:.1f}", t["total_max"])
               == (f"{float(log[t['task_id'][:8]][0]):.1f}", f"{float(log[t['task_id'][:8]][1]):.1f}", log[t["task_id"][:8]][2]))
    print(f"{name}: {len(art)} tasks in the artifact, {len(log)} log lines, {same} agree at 0.1")
for label, s48, s49 in (("logs (1 dp)", lambda t: L48[t[:8]][0], lambda t: L49[t[:8]][0]),
                        ("artifacts (2 dp)", lambda t: A48[t]["pct"], lambda t: A49[t]["pct"])):
    sol = p2r.statistic([(t, h(S48[t]["pct"]) - h(S49[t]["pct"])) for t in in_b])
    a63 = p2r.statistic([(t, h(s48(t)) - h(s49(t))) for t in in_b])
    gap48 = Fraction(sum(h(s48(t)) - h(S48[t]["pct"]) for t in in_b), len(in_b) * 100)
    gap49 = Fraction(sum(h(s49(t)) - h(S49[t]["pct"]) for t in on49), len(on49) * 100)
    print(f"{label}: (b) n {a63['n']}; gpt-5.6-sol mean {sol['mean']} ({sol['mean_exact']}) LB {sol['lb']} ({sol['lb_exact']}); "
          f"gpt-6.3-astra mean {a63['mean']} ({a63['mean_exact']}) LB {a63['lb']} ({a63['lb_exact']}); "
          f"difference {p2r._exact(abs(a63['_mean'] - sol['_mean']))}; same sign {(sol['_mean'] > 0) == (a63['_mean'] > 0)} | "
          f"(c) Astra outputs n {len(in_b)} mean {p2r.two_dp(gap48)} ({p2r._exact(gap48)}); "
          f"Sol outputs n {len(on49)} mean {p2r.two_dp(gap49)} ({p2r._exact(gap49)})")
```

Its stdout (sha256 `8e7e413c8286e618a020f701342b75002c667456961c8adf51254878a2a89145`):

```
exp048_a63: run_status partial, judge gpt-6.3-astra, effort max, experiment exp048_astra_head20, revision 3194c699e9805305dfec291a6bab265d4a985d68
exp049_a63: run_status partial, judge gpt-6.3-astra, effort max, experiment exp049_sol_ctl20, revision be5134e92223595e8e4c57b573b8be62364c2052
exp048_a63: 12 tasks in the artifact, 12 log lines, 12 agree at 0.1
exp049_a63: 12 tasks in the artifact, 12 log lines, 12 agree at 0.1
logs (1 dp): (b) n 11; gpt-5.6-sol mean 1.02 (1117/1100) LB -1.51 (-831/550); gpt-6.3-astra mean 1.55 (17/11) LB -0.35 (-39/110); difference 53/100; same sign True | (c) Astra outputs n 11 mean -2.54 (-559/220); Sol outputs n 12 mean -3.24 (-3893/1200)
artifacts (2 dp): (b) n 11; gpt-5.6-sol mean 1.02 (1117/1100) LB -1.51 (-831/550); gpt-6.3-astra mean 1.53 (843/550) LB -0.38 (-83/220); difference 569/1100; same sign True | (c) Astra outputs n 11 mean -2.55 (-2801/1100); Sol outputs n 12 mean -3.24 (-81/25)
```

The "logs (1 dp)" line reproduces `p2_readout_both_judges.json`'s `table_b` and `table_c` exactly; the
"artifacts (2 dp)" line is amendment 7, section 7. A first version of the script, without the `sys.modules`
line, gave the same stdout byte for byte on the host's Python 3.15.0. It fails on Python 3.10 to 3.14, because
the readout's dataclasses resolve their annotations through `sys.modules`.
