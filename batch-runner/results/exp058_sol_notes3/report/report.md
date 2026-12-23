# Experiment Report: Codex command-line tool against Foundry — GPT-5.6 Sol on three audio tasks, with saved listening notes

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp058_sol_notes3` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-5.6-sol |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-23 |
| **Duration** | 36m 21s |
| **Generated At** | 2026-12-23T06:06:54.882593+00:00 |
| 🤗 HF Target | [HyeonSang/exp058_sol_notes3](https://huggingface.co/datasets/HyeonSang/exp058_sol_notes3) |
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

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `9b3990a8355f…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran gpt-5.6-sol through the Codex command-line tool on a Foundry deployment for three audio-related Information-sector tasks involving saved listening notes.

All three tasks completed successfully, yielding a 100% task completion rate with no execution errors or retries. Average latency was 725,511 ms per task, approximately 12.1 minutes.

No Self-QA confidence scores were produced by any task, so LLM-evaluated quality, score range, and self-assessed confidence cannot be quantified. The run status indicates that the listening-note deliverables were generated successfully, but no file-level validation or content-quality metrics were reported.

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
| Avg Latency | 725,511ms |
| Max Latency | 818,524ms |
| Total LLM Time | 2176s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 2 |
| Successfully generated | 2 (100.0%) |
| Failed (empty outputs preserved) | 0 |

## Quality Analysis

There is no Self-QA score distribution to analyze: the average, minimum, and maximum measurements are absent because none of the three tasks produced a score. This absence should not be interpreted as either low or high quality.

The Information sector achieved 3/3 successful completions. Because every task belonged to that sector, no cross-sector quality or completion comparison is possible.

No occupation-level categories or measurements were supplied, so occupation-specific execution or deliverable observations cannot be established. Likewise, successful file generation can be inferred only from task status; completeness, formatting, and listening-note accuracy were not independently measured.

Average latency was 725,511 ms, but per-task latencies and dispersion statistics were not provided. With no Self-QA measurements, no relationship between latency and self-assessed confidence or LLM-evaluated quality can be evaluated.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Information | 3 | 3 | 100.0% | - | 725,511ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `38889c3b…` | Information | Audio and Video Te | ✅ success | - | 9 | - | 636422ms |
| 2 | `4b894ae3…` | Information | Audio and Video Te | ✅ success | - | 1 | - | 721587ms |
| 3 | `75401f7c…` | Information | Film and Video Edi | ✅ success | - | 57 | - | 818524ms |

## Recommendations

Configure the workflow to require a structured Self-QA record after artifact creation. The record should include a non-null confidence score, checks performed, pass/fail results, detected issues, and evidence such as probe output or manifest paths. If Self-QA does not run, classify the result explicitly as validation_incomplete rather than recording an unqualified success; this would address the shared observability gap across all three task_ids.

Add deliverable-specific validation instructions to each prompt. For 38889c3b-e3d4-49c8-816a-3cc8e5313aba, require archive-integrity testing, an expected-versus-actual file manifest, checksums, and media-property checks for each included asset. For 4b894ae3-1f23-4560-b13d-07ed1132074e, require machine verification of 48 kHz, 24-bit, stereo output plus evidence that all five requested bass edits were applied at the intended locations. For 75401f7c-396d-406d-b08e-938874ad1045, require duration, codec, resolution, frame-rate, audio-stream, black-frame, clipping, and decode-error checks, along with a shot-order or source-usage manifest.

Strengthen the execution environment with ffprobe or MediaInfo reports, archive test commands, cryptographic checksums, decode tests, and persistent machine-readable QA artifacts. Capture complete, non-truncated deliverable summaries and separate working files from final delivery files so that the 57-file footprint of 75401f7c-396d-406d-b08e-938874ad1045 can be audited. Add stage-level timing and resource telemetry for ingest, processing, rendering, and validation to determine why the tasks ranged from approximately 10.6 to 13.6 minutes and to target caching or parallelization safely.

Do not tune a numeric QA acceptance threshold until a score scale and a representative history exist. Initially enforce hard gates for readable artifacts, required file presence, archive integrity, requested media specifications, and completion of the Self-QA schema. Treat a missing score as QA not executed, trigger one validation-only retry for recoverable probe or reporting failures, and reserve full task retries for artifact-generation failures. Once enough scored runs exist, calibrate occupation- and deliverable-specific thresholds rather than applying one threshold to ZIP, WAV, and MP4 workflows.

## Deliverable Files

- `38889c3b…` (Information): 9 file(s)
- `4b894ae3…` (Information): 1 file(s)
- `75401f7c…` (Information): 57 file(s)
