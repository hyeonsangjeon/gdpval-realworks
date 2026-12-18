# Experiment Report: Codex command-line tool against Foundry — gpt-6-astra on the fixed five

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp047_astra_fixed5` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-18 |
| **Duration** | 26m 41s |
| **Generated At** | 2026-12-18T15:23:18.417933+00:00 |
| 🤗 HF Target | [HyeonSang/exp047_astra_fixed5](https://huggingface.co/datasets/HyeonSang/exp047_astra_fixed5) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 5 / 5 tasks (100.0%) |
| Priced | 0 / 5 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 1 (no record) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `d79b68c40db1…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran gpt-6-astra through the Codex command-line tool against a Foundry deployment on a fixed set of five tasks. Four tasks completed successfully and one ended in error, producing an 80.0% task completion rate. No tasks were retried.

Self-QA confidence was not measured for any task, so no average, minimum, maximum, or distribution of self-assessed confidence is available. Consequently, the run provides no direct evidence about LLM-evaluated quality despite the four successful executions.

Three sectors completed all assigned tasks: Health Care and Social Assistance, Information, and Real Estate and Rental and Leasing, each at 1/1. Professional, Scientific, and Technical Services completed 1/2 and accounts for the run's only error.

Average latency was 320,314 ms. The execution summary establishes that four task workflows completed, but it provides no artifact-level inspection, file-format validation, or other evidence needed to assess deliverable file quality.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 5 |
| Success | 4 (80.0%) |
| Errors | 1 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 320,314ms |
| Max Latency | 480,858ms |
| Total LLM Time | 1601s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 4 |
| Successfully generated | 3 (75.0%) |
| Failed (empty outputs preserved) | 1 |

## Quality Analysis

There is no Self-QA score distribution to analyze because no task produced a confidence measurement. The absent values must therefore be treated as unmeasured LLM-evaluated quality, not as low or zero quality. No relationship between self-assessed confidence and completion can be calculated.

Sector completion differed only in Professional, Scientific, and Technical Services, where one of two tasks failed. All other sectors achieved complete execution, although each had only one task; these small sample sizes prevent robust sector-level conclusions.

Information had the lowest sector-average latency at 196,444 ms, followed by Health Care and Social Assistance at 255,388 ms, Professional, Scientific, and Technical Services at 334,440 ms, and Real Estate and Rental and Leasing at 480,858 ms. The longest-latency sector still completed successfully, while the only failure occurred in a sector with intermediate average latency, so the available data do not show a simple latency-completion relationship. A latency-quality correlation cannot be assessed without Self-QA measurements.

No occupation-level labels or results were supplied, so occupation-specific patterns cannot be evaluated. Likewise, successful completion alone does not establish the correctness, completeness, or formatting quality of generated deliverable files; those aspects require artifact-level validation data.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Health Care and Social Assistance | 1 | 1 | 100.0% | - | 255,388ms |
| Information | 1 | 1 | 100.0% | - | 196,444ms |
| Professional, Scientific, and Technical  | 2 | 1 | 50.0% | - | 334,440ms |
| Real Estate and Rental and Leasing | 1 | 1 | 100.0% | - | 480,858ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `02aa1805…` | Professional, Scientif | Project Management | ✅ success | - | 4 | - | 296070ms |
| 2 | `0112fc9b…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 2 | - | 255388ms |
| 3 | `2ea2e5b5…` | Professional, Scientif | Computer and Infor | ❌ error | - | 0 | - | 372810ms |
| 4 | `3baa0009…` | Information | News Analysts, Rep | ✅ success | - | 3 | - | 196444ms |
| 5 | `0818571f…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 3 | - | 480858ms |

## Failure Analysis

The only hard failure was task 2ea2e5b5-257f-42e6-a7dc-93763f28b19d for Computer and Information Systems Managers. It ended with a generic task_execution_error, produced zero files, and had no deliverable summary. This places the sole error in Professional, Scientific, and Technical Services, but the other task in that sector, 02aa1805-c658-4069-8a6a-02dec146063a, completed with four files. With only two tasks in the sector and one per occupation, the evidence does not support a broader sector- or occupation-level failure conclusion.

A more prevalent pattern was environmental dependency degradation among nominally successful tasks. Task 02aa1805-c658-4069-8a6a-02dec146063a could not access EPA data and therefore did not recommend specific wells; task 3baa0009-5a60-4ae8-ae99-4955cb328ff3 could not reach source websites and left external verification pending; and task 0818571f-5ff7-4d39-9d2c-ced5ae44299e could not access public listing sites, leaving the requested shortlist, photographs, and maps unverified. These tasks generated fallback artifacts, but execution success alone does not establish fulfillment of source-dependent requirements. By comparison, the self-contained SOAP-note task 0112fc9b-c3b2-4084-8993-5a4abb1f54f1 completed with two files and reported no access limitation.

Deliverable type appears more relevant than sector: research and acquisition workflows requiring live external data repeatedly encountered access restrictions, while document generation from supplied context completed. The hard failure occurred on a technical management task, but the generic error supplies no evidence that technical complexity itself caused it. File counts distinguish the hard failure from the four completed workflows, yet they do not establish correctness or completeness because none of the spreadsheets, PDF, article, image, or brief artifacts was inspected or format-validated in the supplied results.

Latency does not show a simple failure relationship. The failed task took 372,810 ms, above the approximately 307,190 ms average of successful tasks, but the longest task, 0818571f-5ff7-4d39-9d2c-ced5ae44299e at 480,858 ms, still completed. No task was retried, so there were no retried-but-not-improved cases and retry effectiveness cannot be assessed; specifically, the sole hard failure received no recovery attempt. All five Self-QA scores are null, preventing confidence-based comparison, threshold analysis, or correlation of latency with assessed quality.

## Recommendations

Add an execution-environment preflight for every required external dependency. Before substantive generation, test access to EPA endpoints for 02aa1805-c658-4069-8a6a-02dec146063a, authoritative economic sources for 3baa0009-5a60-4ae8-ae99-4955cb328ff3, and listing or mapping services for 0818571f-5ff7-4d39-9d2c-ced5ae44299e. Provide approved API credentials, domain allowlists, cached data snapshots, or alternate authoritative sources. If mandatory data remain unavailable, classify the run as blocked or partially complete rather than relying solely on a successful process exit.

Improve orchestration around task_execution_error for 2ea2e5b5-257f-42e6-a7dc-93763f28b19d. Persist stderr, tool-call traces, timeout state, and intermediate artifacts; checkpoint planning, data collection, drafting, and file export separately; and automatically perform one targeted retry for errors classified as transient. Preserve partial outputs across retries and change the failing stage or tool configuration rather than rerunning identically. Do not simply raise all timeouts, because a 480,858 ms task succeeded while the error occurred earlier at 372,810 ms.

Use planner-executor-verifier prompting with an explicit requirement matrix. For source-dependent tasks, require the model to mark each requested item as verified, unverified, substituted, or unavailable and to attach source provenance. The well-screening task should not treat a blank template as equivalent to a populated recommendation; the journalism task should verify claims and chart inputs; and the real-estate task should account separately for shortlist data, photographs, and maps. For self-contained work such as 0112fc9b-c3b2-4084-8993-5a4abb1f54f1, apply a task-specific structure and completeness checklist before export.

Enable Self-QA and artifact validation on every task. Add hard checks for expected file count, nonempty output, file readability, correct extensions, workbook tabs, image integrity, and required document sections, followed by semantic checks for source coverage and requirement completion. A zero-file result such as 2ea2e5b5-257f-42e6-a7dc-93763f28b19d should fail automatically, while artifacts with inaccessible mandatory sources should be routed to review. Because no Self-QA measurements currently exist, begin with rule-based gates and collect calibrated confidence data before setting numeric thresholds; then tune thresholds against observed false acceptances and false rejections.

## Deliverable Files

- `02aa1805…` (Professional, Scientific, and Technical Services): 4 file(s)
- `0112fc9b…` (Health Care and Social Assistance): 2 file(s)
- `3baa0009…` (Information): 3 file(s)
- `0818571f…` (Real Estate and Rental and Leasing): 3 file(s)
