# Experiment Report: Codex command-line tool against Foundry: gpt-6.2-astra once more on single tasks of the 220

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp064_a62_retry` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6.2-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2027-01-01 |
| **Duration** | 41m 58s |
| **Generated At** | 2027-01-01T07:46:39.434214+00:00 |
| 🤗 HF Target | [HyeonSang/exp064_a62_retry](https://huggingface.co/datasets/HyeonSang/exp064_a62_retry) |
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

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `7753bdc4abc0…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran the Codex command-line tool against a Foundry deployment of gpt-6.2-astra on three tasks. All three completed successfully, yielding a 100% task completion rate with no execution errors and no retries.

Self-QA scores were not produced by any task. Consequently, self-assessed confidence and LLM-evaluated quality cannot be quantified or compared; the absent measurements should not be interpreted as zero or low quality.

Average latency was 839,470 ms per task. Manufacturing averaged 816,211 ms across two tasks, while the single Real Estate and Rental and Leasing task took 885,987 ms. Successful task status indicates completion, but no separate artifact-inspection data were provided to assess deliverable file generation quality.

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
| Avg Latency | 839,470ms |
| Max Latency | 903,625ms |
| Total LLM Time | 2518s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 3 |
| Successfully generated | 3 (100.0%) |
| Failed (empty outputs preserved) | 0 |

## Quality Analysis

There is no Self-QA score distribution to analyze because none of the three tasks generated a score. Minimum, maximum, and average Self-QA values are therefore absent, preventing any assessment of confidence dispersion or LLM-evaluated quality patterns.

Both sectors achieved full completion: Manufacturing completed 2 of 2 tasks, and Real Estate and Rental and Leasing completed 1 of 1. No sector-level quality difference can be established without Self-QA measurements.

Occupation-level results were not supplied, so no occupation-specific observations are supportable. Likewise, deliverable file quality cannot be evaluated beyond the recorded successful execution outcomes because no file-level validation or artifact-quality metrics were reported.

The Real Estate and Rental and Leasing task was 69,776 ms slower than the Manufacturing sector average. However, with only three tasks and no Self-QA scores, no latency-to-quality correlation can be calculated; the observed sector latency difference is descriptive only.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Manufacturing | 2 | 2 | 100.0% | - | 816,211ms |
| Real Estate and Rental and Leasing | 1 | 1 | 100.0% | - | 885,987ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `be830ca0…` | Manufacturing | Industrial Enginee | ✅ success | - | 1 | - | 728797ms |
| 2 | `68d8d901…` | Manufacturing | First-Line Supervi | ✅ success | - | 1 | - | 903625ms |
| 3 | `94925f49…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 5 | - | 885987ms |

## Recommendations

Keep the current model and execution configuration as a reliability baseline because it achieved three successful completions without retries, but make QA emission mandatory. Add a post-generation step that returns an explicit QA state such as completed, failed, or unavailable alongside a bounded score and structured issue list. Missing QA must remain distinct from a low score so tasks such as be830ca0-b352-4658-a5bd-57139d6780ba are not incorrectly classified.

Strengthen prompts with artifact-specific acceptance checklists and require the model to verify each item before completion. For the presentation in be830ca0-b352-4658-a5bd-57139d6780ba, check slide count, required sections, layout overflow, and rendering. For workbook task 68d8d901-dd0b-4a7e-bf9a-1074fddf1a96, check formulas, references, editable cells, date and unit consistency, and workbook opening. For the five reports in 94925f49-36bc-42da-b45b-61078d329300, validate that all five exist, each is two pages, links resolve, filters and price caps are consistent, and snapshot dates match.

Instrument execution by phase—planning, research, tool use, file creation, rendering, and validation—to explain the 728,797–903,625 ms latency range. If timeouts are configurable, use an initial budget near 20 minutes based on the observed maximum of approximately 15.1 minutes plus headroom, while logging stalled phases and enforcing shorter per-tool limits. Produce a machine-readable artifact manifest containing paths, file types, sizes, checksums, and validation results, particularly for the multi-file real-estate task.

Do not tune score thresholds by sector or occupation from this sample; there are no scores and only one or two observations per sector. First collect QA results over a larger set, then calibrate thresholds separately for presentations, spreadsheets, and multi-document reports if their score distributions differ. Retries should be triggered by concrete failures—missing files, unreadable artifacts, failed formula or link checks, unmet acceptance criteria, or a valid QA score below a calibrated threshold—not by latency alone.

## Deliverable Files

- `be830ca0…` (Manufacturing): 1 file(s)
- `68d8d901…` (Manufacturing): 1 file(s)
- `94925f49…` (Real Estate and Rental and Leasing): 5 file(s)
