# Experiment Report: Codex command-line tool against Foundry — gpt-6-astra on the four audio tasks, with the audio preprocessor

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp054_astra_audio4` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-22 |
| **Duration** | 52m 51s |
| **Generated At** | 2026-12-22T05:51:31.651450+00:00 |
| 🤗 HF Target | [HyeonSang/exp054_astra_audio4](https://huggingface.co/datasets/HyeonSang/exp054_astra_audio4) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 4 / 4 tasks (100.0%) |
| Priced | 0 / 4 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 0 ($0.0000) |
| Not priced | call_reachability_unknown, call_refused_unpriced, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `b84690372ae3…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran gpt-6-astra through the Codex command-line tool on a Foundry deployment, using the exp054_astra_audio4 preprocessor for four audio tasks. All four tasks were in the Information sector.

The task completion rate was 100%: 4 of 4 tasks completed successfully, with no execution errors and no retries. This indicates stable execution for the evaluated task set.

Self-QA measurements were absent because none of the tasks produced a Self-QA score. Consequently, self-assessed confidence and LLM-evaluated quality cannot be characterized from this run.

Successful task status supports completion of the expected execution and deliverable-generation workflow. However, no file-level validation, content-quality measurements, or artifact inspection results were supplied, so deliverable quality cannot be assessed independently.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 4 |
| Success | 4 (100.0%) |
| Errors | 0 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 781,597ms |
| Max Latency | 873,629ms |
| Total LLM Time | 3126s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 2 |
| Successfully generated | 2 (100.0%) |
| Failed (empty outputs preserved) | 0 |

## Quality Analysis

There is no QA score distribution to analyze: average, minimum, and maximum Self-QA scores were all unmeasured because no task emitted a score. This absence is not evidence of either strong or weak output quality.

The Information sector completed 4 of 4 tasks successfully, matching the overall 100% completion rate. Because it was the only represented sector, no sector-level quality or reliability differences can be evaluated.

No occupation-level breakdown was provided, so occupation-specific completion, self-assessed confidence, and deliverable-quality observations are unavailable. The aggregate results should not be generalized to particular occupations without task-level metadata.

Average latency was 781,597 ms per task, approximately 13.0 minutes. No task-level latency range or distribution was reported, so variability and outliers cannot be assessed; with no Self-QA scores, no latency-to-quality correlation can be calculated.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Information | 4 | 4 | 100.0% | - | 781,597ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `38889c3b…` | Information | Audio and Video Te | ✅ success | - | 36 | - | 771623ms |
| 2 | `ff85ee58…` | Information | Audio and Video Te | ✅ success | - | 2 | - | 618945ms |
| 3 | `4b894ae3…` | Information | Audio and Video Te | ✅ success | - | 2 | - | 862193ms |
| 4 | `75401f7c…` | Information | Film and Video Edi | ✅ success | - | 1 | - | 873629ms |

## Recommendations

Configure the runner to require a structured completion record containing artifact paths, checksums, media metadata, validation commands, qa_score, qa_issues, and qa_suggestion. If QA fields are absent, record a distinct validation-incomplete state rather than silently treating null values as a clean result. Apply this consistently to all four task types while retaining execution success as a separate status.

Add artifact-specific acceptance criteria to the prompts. For 38889c3b-e3d4-49c8-816a-3cc8e5313aba, require ZIP integrity testing, a file manifest, and verification that referenced session assets are present. For ff85ee58-bc9f-4aa2-806d-87edeabb1b81 and 4b894ae3-1f23-4560-b13d-07ed1132074e, require decoded-duration, channel, sample-rate, bit-depth, clipping, loudness, and true-peak checks. For 75401f7c-396d-406d-b08e-938874ad1045, require full-file decode, resolution, codec, frame-rate, duration, audio-stream, and source-inclusion checks, with command outputs summarized in the response.

Strengthen the execution environment with automatic post-run validators such as archive integrity checks, ffprobe, full media decode tests, loudness analysis, and checksum generation. Copy final artifacts from ephemeral cache directories into a standardized export directory and generate uniformly resolvable links. Also capture phase-level timing for ingestion, editing or rendering, validation, and packaging; this would help explain why the one-file MP4 task was slower than the 36-file session package and why the two nominally similar WAV tasks differed by roughly 243 seconds.

Do not establish a numerical QA threshold from this run because no QA measurements exist. Initially use hard technical gates for file presence, readability, format compliance, and successful decode, followed by a calibrated rubric for subjective audio or editorial quality. Treat a null QA result as a trigger for one QA-only validation retry; reserve a costly full-generation retry for failed technical checks or identified artifact defects. This is especially important given the approximately 13-minute average task latency and the fact that no execution retry behavior was exercised in this run.

## Deliverable Files

- `38889c3b…` (Information): 36 file(s)
- `ff85ee58…` (Information): 2 file(s)
- `4b894ae3…` (Information): 2 file(s)
- `75401f7c…` (Information): 1 file(s)
