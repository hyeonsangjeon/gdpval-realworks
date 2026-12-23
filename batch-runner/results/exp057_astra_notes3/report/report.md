# Experiment Report: Codex command-line tool against Foundry — gpt-6-astra on three audio tasks, with saved listening notes

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp057_astra_notes3` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-23 |
| **Duration** | 34m 45s |
| **Generated At** | 2026-12-23T04:44:44.102344+00:00 |
| 🤗 HF Target | [HyeonSang/exp057_astra_notes3](https://huggingface.co/datasets/HyeonSang/exp057_astra_notes3) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 3 / 3 tasks (100.0%) |
| Priced | 0 / 3 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 0 ($0.0000) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `bdbcbad8120e…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran gpt-6-astra through the Codex command-line tool on a Foundry deployment for three audio tasks, with saved listening notes identified as run artifacts. All three tasks were in the Information sector.

The task completion rate was 100%: 3 of 3 tasks succeeded, with no execution errors and no retries. This establishes reliable completion for this small run but does not independently establish output quality.

No Self-QA confidence scores were produced by any task, so self-assessed confidence and LLM-evaluated quality are unmeasured. Mean latency was 693,284 ms per task, approximately 11 minutes 33 seconds. The report does not include file-level validation results for the saved listening notes, so their integrity, completeness, and formatting quality cannot be assessed.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 3 |
| Success | 3 (100.0%) |
| Errors | 0 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 693,284ms |
| Max Latency | 720,441ms |
| Total LLM Time | 2079s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 2 |
| Successfully generated | 2 (100.0%) |
| Failed (empty outputs preserved) | 0 |

## Quality Analysis

There is no Self-QA score distribution to analyze because no task produced a QA measurement. The missing average, minimum, and maximum QA values therefore indicate absent measurements rather than low quality.

All three tasks belonged to the Information sector and completed successfully, yielding a sector completion rate of 3 out of 3. Because no other sectors or occupation-level labels are reported, sector comparisons and occupation-specific quality observations are not possible.

Only aggregate latency is available: 693,284 ms on average. No per-task latency distribution was provided, and there are no Self-QA measurements with which to test a latency-quality relationship. Likewise, although saved listening notes were part of the experiment, no artifact-level checks or quality metrics were reported.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Information | 3 | 3 | 100.0% | - | 693,284ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `38889c3b…` | Information | Audio and Video Te | ✅ success | - | 18 | - | 720441ms |
| 2 | `4b894ae3…` | Information | Audio and Video Te | ✅ success | - | 2 | - | 674098ms |
| 3 | `75401f7c…` | Information | Film and Video Edi | ✅ success | - | 116 | - | 685311ms |

## Recommendations

Make post-generation evaluation mandatory in the model configuration. Run an independent evaluator after each task and require a structured result containing qa_score, passed checks, defects, and corrective actions. A task should not be classified as fully validated when qa_score is null, as occurred for all three task_ids. Keep execution completion and quality-validation status as separate fields so a produced file cannot mask missing QA.

Strengthen prompts with deliverable-specific acceptance criteria. For 38889c3b-e3d4-49c8-816a-3cc8e5313aba, require an archive manifest, expected asset list, extraction check, and explicit verification of listening notes. For 4b894ae3-1f23-4560-b13d-07ed1132074e, require WAV format, sample rate, bit depth, channel layout, duration, peak/clipping, and silence checks. For 75401f7c-396d-406d-b08e-938874ad1045, require MP4 duration, resolution, frame rate, codec, audio-stream, black-frame, and decode checks. Prompts should require these results in a machine-readable report rather than only a download link and summary.

Add deterministic environment validation using tools such as ffprobe/ffmpeg plus archive integrity and checksum checks. Verify that every returned path exists, files are nonempty, media decodes from start to finish, ZIP contents pass CRC checks, and required notes are present. Record per-stage timings for planning, media processing, encoding, validation, and packaging; this would clarify why 38889c3b-e3d4-49c8-816a-3cc8e5313aba was slower than the much larger 116-file task 75401f7c-396d-406d-b08e-938874ad1045.

Do not tune QA thresholds from this run because no QA measurements exist. First collect calibrated evaluator scores and deterministic check outcomes across a larger task set, then define thresholds separately for archive, audio, and video deliverables. Retries should be triggered by specific recoverable conditions—missing files, failed decoding, invalid media properties, or evaluator results below the calibrated threshold—and should rerun only the failed stage. Since all three tasks completed without retries, this sample provides no evidence that increasing or decreasing the general retry count would help.

## Deliverable Files

- `38889c3b…` (Information): 18 file(s)
- `4b894ae3…` (Information): 2 file(s)
- `75401f7c…` (Information): 116 file(s)
