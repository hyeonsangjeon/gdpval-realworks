# Experiment Report: Codex command-line tool against Foundry — GPT-5.6 Sol, six tasks solved once more

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp063_sol_marked6` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-5.6-sol |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-26 |
| **Duration** | 55m 19s |
| **Generated At** | 2026-12-27T00:50:40.316758+00:00 |
| 🤗 HF Target | [HyeonSang/exp063_sol_marked6](https://huggingface.co/datasets/HyeonSang/exp063_sol_marked6) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 6 / 6 tasks (100.0%) |
| Priced | 0 / 6 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 1 (no record) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `169f0aac5d25…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran six tasks using the Codex command-line tool against a Foundry deployment of gpt-5.6-sol. Five tasks completed successfully and one ended in error, yielding an 83.3% task completion rate. No tasks were retried.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 6 |
| Success | 5 (83.3%) |
| Errors | 1 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 553,298ms |
| Max Latency | 802,928ms |
| Total LLM Time | 3319s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 6 |
| Successfully generated | 5 (83.3%) |
| Failed (empty outputs preserved) | 1 |

## Quality Analysis

No Self-QA scores were produced for any task. Consequently, average, minimum, maximum, and sector-level self-assessed confidence are absent rather than low, and LLM-evaluated quality cannot be compared across tasks or sectors.

Completion was successful in Finance and Insurance (1/1), Government (1/1), Health Care and Social Assistance (2/2), and Professional, Scientific, and Technical Services (1/1). Retail Trade was the only unsuccessful sector (0/1). These sector samples are too small for broader reliability conclusions, and no occupation-level labels were provided for occupation-specific analysis.

Overall average latency was 553,298 ms. Government had the longest sector latency at 802,928 ms, followed by Health Care and Social Assistance at 660,767 ms, Finance and Insurance at 555,864 ms, and Professional, Scientific, and Technical Services at 484,712 ms. The failed Retail Trade task ended after 154,750 ms; successful tasks averaged approximately 633,008 ms, making the failure consistent with earlier termination, although the failure mechanism is not supplied.

No relationship between latency and self-assessed confidence can be evaluated because Self-QA measurements are absent. Likewise, the summary confirms successful execution for five tasks but provides no filenames, artifact inspection results, or file-level validation metrics, so deliverable generation quality beyond completion status is not measurable.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 1 | 1 | 100.0% | - | 555,864ms |
| Government | 1 | 1 | 100.0% | - | 802,928ms |
| Health Care and Social Assistance | 2 | 2 | 100.0% | - | 660,767ms |
| Professional, Scientific, and Technical  | 1 | 1 | 100.0% | - | 484,712ms |
| Retail Trade | 1 | 0 | 0.0% | - | 154,750ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `a74ead3b…` | Government | Child, Family, and | ✅ success | - | 2 | - | 802928ms |
| 2 | `6dcae3f5…` | Health Care and Social | First-Line Supervi | ✅ success | - | 2 | - | 626033ms |
| 3 | `0353ee0c…` | Health Care and Social | First-Line Supervi | ✅ success | - | 2 | - | 695502ms |
| 4 | `02aa1805…` | Professional, Scientif | Project Management | ✅ success | - | 2 | - | 484712ms |
| 5 | `f2986c1f…` | Retail Trade | Pharmacists | ❌ error | - | 0 | - | 154750ms |
| 6 | `1d4672c8…` | Finance and Insurance | Securities, Commod | ✅ success | - | 3 | - | 555864ms |

## Failure Analysis

Across all six tasks, the only execution failure was f2986c1f-2bbf-4b83-bc93-624a9d617f45, the sole Retail Trade and Pharmacists task. Government task a74ead3b-f67d-4b1c-9116-f6bb81b29d4f, Health Care tasks 6dcae3f5-bf1c-48e0-8b4b-23e6486a934c and 0353ee0c-18b5-4ad3-88e8-e001d223e1d7, Professional Services task 02aa1805-c658-4069-8a6a-02dec146063a, and Finance task 1d4672c8-b0a7-488f-905f-9ab4e25a19f7 all succeeded. This creates a nominal Retail/Pharmacist cluster, but it contains only one observation and therefore does not establish a sector- or occupation-specific reliability problem. The repeated Health Care occupation succeeded twice, providing the only limited within-occupation consistency signal.

The failed task produced zero files and terminated after 154,750 ms with TaskExecutionError, versus two or three files per successful task and an average successful-task latency of approximately 633,008 ms. Its substantially earlier termination suggests a setup, tool invocation, dependency, process, or other pre-deliverable execution failure rather than a failure caused by lengthy artifact generation. The available error record contains neither a lower-level error code nor stderr, so the precise mechanism cannot be distinguished.

Successful execution covered multiple artifact types and complexity levels: two long presentations in a74ead3b-f67d-4b1c-9116-f6bb81b29d4f, spreadsheet-oriented outputs in 6dcae3f5-bf1c-48e0-8b4b-23e6486a934c, 02aa1805-c658-4069-8a6a-02dec146063a, and 1d4672c8-b0a7-488f-905f-9ab4e25a19f7, and a 20-page guide in 0353ee0c-18b5-4ad3-88e8-e001d223e1d7. The longest task, a74ead3b-f67d-4b1c-9116-f6bb81b29d4f at 802,928 ms, succeeded, as did 0353ee0c-18b5-4ad3-88e8-e001d223e1d7 at 695,502 ms. Thus, greater latency and richer deliverables correlate with longer successful processing here, not with the observed failure. Because the failed task has no deliverable summary, no file-type-specific failure can be identified.

No task was retried, so there are no retried-but-not-improved cases and retry effectiveness is unmeasured. In particular, the potentially transient TaskExecutionError on f2986c1f-2bbf-4b83-bc93-624a9d617f45 was not given a recovery attempt. Self-QA is also absent for all six tasks, preventing comparison of low-confidence versus successful behavior or any latency-to-confidence analysis. Current evidence therefore supports only execution-status and artifact-count conclusions; the success summaries alone do not establish file integrity or content quality.

## Recommendations

Add a bounded retry policy specifically for TaskExecutionError and similar infrastructure-level failures. For f2986c1f-2bbf-4b83-bc93-624a9d617f45, the first retry should use a fresh process and workspace while preserving the original prompt; a second retry, if needed, should reduce concurrency and rerun environment initialization. Capture subprocess exit status, stderr, tool-call trace, dependency failures, resource utilization, and the last completed execution stage so future early failures can be separated into model, tool, filesystem, network, and resource categories.

Introduce execution preflight checks for output-directory permissions, available disk space, required binaries and libraries, input-file readability, and artifact-writing capability. Use stage heartbeats and checkpoint intermediate artifacts so a late failure does not return zero files. Configure the wall-clock and tool-call budgets above the observed successful range—task a74ead3b-f67d-4b1c-9116-f6bb81b29d4f required about 803 seconds—while retaining an inactivity timeout to identify stalled processes. The 155-second failure should not be classified as a timeout without supporting logs, and no Retail- or Pharmacist-specific model configuration should be introduced unless the pattern recurs.

Strengthen prompts with an explicit execution plan: identify required deliverables, create minimal artifact skeletons early, populate them in stages, reopen each generated file, run format-specific checks, and report machine-readable validation results. Apply PPTX checks for slide count and facilitator notes to a74ead3b-f67d-4b1c-9116-f6bb81b29d4f; XLSX checks for workbook readability, expected sheets, formulas, and broken references to 6dcae3f5-bf1c-48e0-8b4b-23e6486a934c, 02aa1805-c658-4069-8a6a-02dec146063a, and 1d4672c8-b0a7-488f-905f-9ab4e25a19f7; and PDF checks for page count, extractable text, and rendering to 0353ee0c-18b5-4ad3-88e8-e001d223e1d7. Completion status should depend on these validators rather than solely on the model's completion message.

Make structured Self-QA mandatory for every task, including a score, issue list, artifact inventory, and validator evidence. Because all six current scores are missing, changing a numerical QA threshold would be unsupported. First treat missing Self-QA as a distinct QA-unavailable state, prevent claims of validated completion when required checks are absent, and collect enough observations by sector and deliverable type to calibrate thresholds. Once data exists, route borderline scores to automated repair or review and reserve full reruns for failed structural checks or missing artifacts.

## Deliverable Files

- `a74ead3b…` (Government): 2 file(s)
- `6dcae3f5…` (Health Care and Social Assistance): 2 file(s)
- `0353ee0c…` (Health Care and Social Assistance): 2 file(s)
- `02aa1805…` (Professional, Scientific, and Technical Services): 2 file(s)
- `1d4672c8…` (Finance and Insurance): 3 file(s)
