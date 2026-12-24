# Experiment Report: Codex command-line tool against Foundry — gpt-6-astra, the twelve tasks of its 220 that Azure cut off, solved again

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp056_astra_retry` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-24 |
| **Duration** | 149m 49s |
| **Generated At** | 2026-12-24T05:59:36.601492+00:00 |
| 🤗 HF Target | [HyeonSang/exp056_astra_retry](https://huggingface.co/datasets/HyeonSang/exp056_astra_retry) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 12 / 12 tasks (100.0%) |
| Priced | 0 / 12 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 0 ($0.0000) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `b0a9b6d840e2…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment reran 12 tasks that had previously been cut off, using the Codex command-line tool against a Foundry deployment of gpt-6-astra. All 12 tasks completed successfully, yielding a 100.0% task completion rate with no execution errors and no within-run retries.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 12 |
| Success | 12 (100.0%) |
| Errors | 0 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 748,513ms |
| Max Latency | 1,180,206ms |
| Total LLM Time | 8982s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 8 |
| Successfully generated | 8 (100.0%) |
| Failed (empty outputs preserved) | 0 |

## Quality Analysis

No Self-QA scores were produced by any task, so there is no self-assessed confidence or LLM-evaluated quality distribution to analyze. The absent values are unmeasured rather than zero, and content quality cannot be inferred from completion status alone.

Every represented sector achieved full completion. Sector-average latency ranged from 199,043 ms for Government to 1,074,336 ms for Professional, Scientific, and Technical Services. Information averaged 957,959 ms across four tasks, Manufacturing 892,897 ms across two, Wholesale Trade 750,989 ms for one, Health Care and Social Assistance 480,793 ms for one, and Real Estate and Rental and Leasing 429,685 ms across two. These comparisons are descriptive, particularly where sectors contain only one task.

No occupation-level data were supplied, so occupation-specific patterns cannot be evaluated. Because Self-QA measurements are absent, no relationship between latency and self-assessed quality can be established. Successful execution indicates that expected outputs were produced sufficiently for task completion, but no artifact inspection or file-level quality measurements are available to assess deliverable correctness or presentation quality.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Government | 1 | 1 | 100.0% | - | 199,043ms |
| Health Care and Social Assistance | 1 | 1 | 100.0% | - | 480,793ms |
| Information | 4 | 4 | 100.0% | - | 957,959ms |
| Manufacturing | 2 | 2 | 100.0% | - | 892,897ms |
| Professional, Scientific, and Technical  | 1 | 1 | 100.0% | - | 1,074,336ms |
| Real Estate and Rental and Leasing | 2 | 2 | 100.0% | - | 429,685ms |
| Wholesale Trade | 1 | 1 | 100.0% | - | 750,989ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `be830ca0…` | Manufacturing | Industrial Enginee | ✅ success | - | 45 | - | 1041906ms |
| 2 | `61f546a8…` | Real Estate and Rental | Counter and Rental | ✅ success | - | 1 | - | 265028ms |
| 3 | `99ac6944…` | Information | Audio and Video Te | ✅ success | - | 5 | - | 1180206ms |
| 4 | `24d1e93f…` | Manufacturing | Buyers and Purchas | ✅ success | - | 1 | - | 743888ms |
| 5 | `dfb4e0cd…` | Government | Compliance Officer | ✅ success | - | 1 | - | 199043ms |
| 6 | `a45bc83b…` | Professional, Scientif | Computer and Infor | ✅ success | - | 28 | - | 1074336ms |
| 7 | `2fa8e956…` | Real Estate and Rental | Concierges | ✅ success | - | 1 | - | 594342ms |
| 8 | `9a8c8e28…` | Information | Editors | ✅ success | - | 11 | - | 1049636ms |
| 9 | `c94452e4…` | Information | Film and Video Edi | ✅ success | - | 58 | - | 825246ms |
| 10 | `a941b6d8…` | Information | Film and Video Edi | ✅ success | - | 554 | - | 776747ms |
| 11 | `e996036e…` | Wholesale Trade | First-Line Supervi | ✅ success | - | 1 | - | 750989ms |
| 12 | `6d2c8e55…` | Health Care and Social | Medical Secretarie | ✅ success | - | 13 | - | 480793ms |

## Recommendations

Keep the current Codex and gpt-6-astra configuration as the controlled baseline because it completed all tasks; there is no execution evidence supporting a model switch or sampling change. Configure adaptive wall-clock limits rather than a short global cutoff. The observed maximum was about 1.18 million ms, so a ceiling near 1.5 million ms, or at least 25 minutes, would provide practical headroom. Add periodic heartbeats and checkpointing for long tasks such as 99ac6944-4ec6-4848-959c-a460ac705c6f, a45bc83b-22f9-4def-8d89-9c5661b2b86f, 9a8c8e28-ce76-408b-83c3-488422892e58, and be830ca0-b352-4658-a5bd-57139d6780ba. Do not add unconditional retries: retry only transient tool or infrastructure errors, while content defects should trigger targeted repair from validator feedback.

Strengthen prompts with an explicit acceptance checklist and a machine-readable final manifest. Require each task to declare stable relative artifact paths, file types, sizes, hashes, requested specifications, validator results, and a completed Self-QA record. Add artifact-specific checks: formula recalculation and key-value reconciliation for spreadsheet tasks 24d1e93f-9018-45d4-b522-ad89dfd78079, dfb4e0cd-a0b7-454e-b943-0dd586c2764c, and e996036e-8287-4e7f-8d0a-90a57cb53c45; page-count, bookmark, tagging, and accessibility checks for 9a8c8e28-ce76-408b-83c3-488422892e58; and automated duration, resolution, codec, frame-count, and stream validation for c94452e4-39cd-4846-b73a-ab75933d1ad7 and a941b6d8-4289-4500-b45a-f8e4fc94a724.

Add an artifact-publishing layer that copies declared deliverables out of ephemeral runner workspaces, rewrites links to portable relative URLs, and verifies that every linked file exists and opens successfully. This directly addresses the absolute or malformed-looking paths in the summaries for 61f546a8-c374-467f-95cc-d0d9b5656eb6, 2fa8e956-7b35-4c13-95dc-027f02be318b, and e996036e-8287-4e7f-8d0a-90a57cb53c45. Preflight disk space and inode availability for file-heavy runs such as a941b6d8-4289-4500-b45a-f8e4fc94a724 with 554 reported files and c94452e4-39cd-4846-b73a-ab75933d1ad7 with 58. Capture phase-level timing, tool calls, validator outcomes, and final artifact counts so future latency analysis can distinguish research, generation, rendering, and validation costs.

Treat missing Self-QA as a separate hard state: require 100% QA-record coverage, with zero tolerated null qa_score values, before a batch is considered QA-complete. The current 12 tasks should remain execution successes but be labeled QA-unmeasured and sent through retrospective artifact validation. Do not choose or tune content-score cutoffs from this batch because it contains no measured Self-QA distribution. After collecting representative measurements, calibrate thresholds separately for spreadsheets, documents, presentations, architecture packages, and media; use binary validators for non-negotiable requirements and score-based thresholds only for qualitative attributes. If QA generation is missing, run a QA-only recovery step rather than regenerating the completed artifact.

## Deliverable Files

- `be830ca0…` (Manufacturing): 45 file(s)
- `61f546a8…` (Real Estate and Rental and Leasing): 1 file(s)
- `99ac6944…` (Information): 5 file(s)
- `24d1e93f…` (Manufacturing): 1 file(s)
- `dfb4e0cd…` (Government): 1 file(s)
- `a45bc83b…` (Professional, Scientific, and Technical Services): 28 file(s)
- `2fa8e956…` (Real Estate and Rental and Leasing): 1 file(s)
- `9a8c8e28…` (Information): 11 file(s)
- `c94452e4…` (Information): 58 file(s)
- `a941b6d8…` (Information): 554 file(s)
- `e996036e…` (Wholesale Trade): 1 file(s)
- `6d2c8e55…` (Health Care and Social Assistance): 13 file(s)
