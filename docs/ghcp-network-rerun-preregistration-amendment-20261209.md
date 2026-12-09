# GHCP network rerun: amendment of 2026-12-09

Dated 2026-12-09, after exp044_ghcp_net5's paid dispatches and publication and before any grade of exp044. It
amends `docs/ghcp-network-rerun-preregistration.md` (dated 2026-12-04), which does not change. Everything in that
file stands except what this file names. A later change is a new dated file that names both.

## Why

The pre-publish check of exp044 found third-party web content in one task,
`0818571f-5ff7-4d39-9d2c-ced5ae44299e`. The agent fetched commercial property listings, a search engine and map
services, so its transcript holds their text, including named contacts, and its deliverables include listing
photos and map exports. Publishing that task as recorded, or quoting it in a public grade, would republish that
content. Dropping the task would remove the one network-enabled task in which the agent actually reached the web.

## Owner decisions

- 2026-12-07: run exp044's main dispatch as is after the canary showed that commands in the sandbox could not
  resolve host names (see "Known before this amendment").
- 2026-12-07: retry the three tasks that an infrastructure stop left unfinished. Section 4.3 of the
  pre-registration allows one retry per task.
- 2026-12-08: hold exp044's publication after the pre-publish check.
- 2026-12-09: grade exp044 through a private grading route. Grade all five tasks. Publish nothing derived from
  0818571f's content, but publish its scores. Delete 0818571f's public capture artifact once the private and the
  public copies have both passed their checks.

## Changes to the pre-registration

### Section 1, datasets

| | Dataset | Revision | What it holds |
|---|---|---|---|
| graded copy | `HyeonSang/exp044_ghcp_net5_private` (private) | `b37fef6c29076a7a089a53b50a79c63da7584a9a` | all five tasks as recorded |
| public copy | `HyeonSang/exp044_ghcp_net5` | `d998f135fb573d3cc852f2d351f31208dabe13ca` | the graded copy without 0818571f's files, transcript and answer text; `withheld.json` lists their sha256 and size |

Both were published by run 48212653056 of `.github/workflows/ghcp-ahp-live-publish.yml` at
`1fc2a99f614385bfb849e9375d33d7e1dee7af3a`, from the capture artifacts of runs 47543077442, 47760821176 and
47838591227. The publisher's private route is `EXP044_PRIVATE_GRADING` in `batch-runner/ghcp_ahp_live_publish.py`.
0818571f's capture artifact from run 47838591227 was deleted from the repository's Actions storage on 2026-12-09,
after both checks passed. The repository owner keeps a copy outside the repository.

### Section 2, order

"Each experiment is published once and graded from its published revision" becomes, for exp044: graded from the
graded copy's revision above. Only grade-run's paid job can read the private dataset, so exp044 has no dry run.
The judge repeat (run ordinal 2) reads the same revision.

### New: what the public grade shows for 0818571f

The grade files that grade-run commits for exp044, both run ordinals, keep for 0818571f its status, verdicts,
scores, counts and every number. They hold no text or name derived from its deliverables: judge evidence, vision
evidence and reasoning, deliverable paths, file names and target ids, and error text that names a file are
replaced with fixed placeholders before anything is committed, uploaded or deployed. The other four tasks are
published as recorded.

The code is `batch-runner/scripts/withheld_tasks.py`, which the paid job of `.github/workflows/grade-run.yml`
runs. The rules:

- **Text** (judge evidence, child and vision evidence and reasoning, perception error detail, and any string in a
  field the rules do not name) becomes `withheld`. A judge-error item keeps only the label the harness wrote, for
  example `required_visual_render_failed` or `provider_error:RateLimitError`.
- **Names.** Each deliverable path becomes `withheld-file-NN` and each target id `withheld-target-NN`, numbered
  within the row, so counts and repeats are kept. A path to step 2's `failed_to_generate` placeholder keeps that
  prefix, so the dashboard reports the same outcome. Source file hashes become 64 zeros. A selected target's
  file kind (its raw extension) is withheld; each rendered file keeps its source kind (pdf, xlsx, pptx, docx,
  image, video) and render scope, because the grade schema requires them.
- **Kept as recorded:** task id, sector and occupation, every number, flag and list length, verdicts and who
  decided them, status and error codes, selector rules made only of the selector's own words, declared tool
  names, the rubric's criterion text, renderer and coverage metadata, and the cost receipt.
- The row carries a `public_redaction` marker. Before anything is committed or uploaded, the job checks that only
  0818571f's row changed and only in its strings, and that the result passes the grade schema. If either check
  fails, nothing from that run's grade is committed or uploaded; the cost-ledger artifact, which holds no text, still
  is.
- **Cancelled runs.** Before redacting, the job stops any grading process still running in its container, because
  a cancel or the job timeout does not stop it there. The grade artifact of a run whose grading step was cancelled
  is not uploaded.
- **Logs.** The job log shows only allowlisted lines from the dataset download and from step 8; a traceback is
  reduced to its exception type. The full logs stay on the runner and are deleted with it.
- **Checkpoints.** If a time-budget chunk stops inside 0818571f, its checkpoint is deleted, not committed, and the
  next chunk is dispatched by hand. That task is then graded again from its first item. The committed cost ledger
  keeps the stopped chunk's calls for 0818571f, so the post-publish ledger check stays red for that chunk's run and
  the run that finishes the grade, and the judge repeat then waits for the owner's explicit go-ahead. exp043 graded
  each task in 7 to 13 minutes against a 334-minute budget, so this is not expected.
- **Before each grade**, the job refuses a sharded, task-limited or task-scoped dispatch, any run ordinal other
  than 1 or 2, and any grade or checkpoint already on `main` that shows 0818571f unredacted. After publishing, the
  verify job derives the redaction again from the committed file and fails if the two differ.
- **The cost ledger** rows for 0818571f stay public. They hold the task id, stage, model, token counts, cost and a
  hash of each request, and no text.

### Section 5, analysis

- **Means and comparisons** are unchanged: 0818571f is graded in exp044 and stays in every mean and per-task
  comparison that the pre-registration defines.
- **Checking 0818571f's grade.** Its per-item evidence can be read only with the private copy. The public grade
  names the graded revision (section 1), but it cannot be matched to the public copy's `withheld.json` file by
  file, because its file names and source hashes are withheld.
- **Prose.** Readouts, notes and run records name 0818571f only with numbers: scores, counts, status, cost. They
  carry no quote, file name, vision note or link into its item block.
- **Scans (section 5.3)** of 0818571f's transcript run on the private copy. Only counts are published.

## Known before this amendment

These were seen while checking the captures (pre-registration section 4.2 and the pre-publish check), before any
grade:

- In every exp044 job, the session's network setting read back true and the turn ran on the
  `vscode-workspace-network` profile. Even so, 3baa0009 and 02aa1805, the published tasks that ran a network
  command, found that host names did not resolve inside the sandbox. In 02aa1805's own checks, `/etc/hosts` was
  readable there but `/etc/resolv.conf` and the two `/run/systemd/resolve` files were not. Outbound connections
  to IP addresses did work. Every readout describes exp044's condition as "network setting enabled, name
  resolution unavailable in the sandbox", never as plain "network on". This file claims no cause beyond those
  observations.
- 0818571f returned 31 files. How it worked is in its withheld transcript and is described here only by counts
  and status.
- 3baa0009's fetches all failed or came back empty.
- 02aa1805 asked twice for access to its data site, and the harness denied both requests as designed. It returned
  no deliverable files.
- No exp044 score was known when this file was written.

## exp045 and exp046

Nothing here changes them. If exp046's pre-publish check finds third-party content, the same route needs a new
owner decision at its publication.
