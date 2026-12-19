# Experiment Report: Codex command-line tool against Foundry — gpt-6-astra on the 20-task headroom panel

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp048_astra_head20` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-18 |
| **Duration** | 232m 43s |
| **Generated At** | 2026-12-19T01:27:09.043868+00:00 |
| 🤗 HF Target | [HyeonSang/exp048_astra_head20](https://huggingface.co/datasets/HyeonSang/exp048_astra_head20) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 20 / 20 tasks (100.0%) |
| Priced | 0 / 20 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 1 (no record) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `8e332bea6dc6…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran gpt-6-astra through the Codex command-line tool on Foundry across the 20-task headroom panel. The run completed 19 of 20 tasks, yielding a 95.0% task completion rate, with one execution error and no retries.

Eight of nine sectors achieved full completion. Manufacturing was the only exception, completing 2 of 3 tasks; Finance and Insurance and Wholesale Trade each completed all three of their tasks, while every two-task and one-task sector also completed fully.

No task produced a Self-QA score, so average, minimum, and maximum self-assessed confidence are absent. Consequently, the run provides no basis for characterizing LLM-evaluated quality or comparing confidence across successful tasks.

Successful completion provides an operational indication that deliverables were generated for 19 tasks, but no file-level validation or deliverable quality measurements were reported. The overall average latency was 679,760 ms per task, approximately 11.3 minutes.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 20 |
| Success | 19 (95.0%) |
| Errors | 1 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 679,760ms |
| Max Latency | 1,526,001ms |
| Total LLM Time | 13595s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 16 |
| Successfully generated | 15 (93.8%) |
| Failed (empty outputs preserved) | 1 |

## Quality Analysis

There is no Self-QA score distribution to analyze because none of the 20 tasks produced a score. Self-assessed confidence, score dispersion, outliers, and sector-level LLM-evaluated quality therefore cannot be determined from this run.

Completion outcomes were uniformly strong except in Manufacturing, which accounted for the sole error at 2 of 3 tasks completed. All other sectors recorded 100% completion, but this does not establish comparative deliverable quality in the absence of Self-QA and file-validation results.

Sector latency varied substantially. Professional, Scientific, and Technical Services had the highest average latency at 1,101,453 ms, followed by Information at 1,060,435 ms and Finance and Insurance at 896,573 ms. Wholesale Trade was lowest at 418,292 ms, followed by Health Care and Social Assistance at 445,872 ms and Retail Trade at 499,231 ms. Manufacturing averaged 599,345 ms, so its error did not occur in the highest-latency sector.

No latency-to-quality relationship can be assessed because quality scores are absent. The available data also include no occupation-level breakdown or artifact-level checks, so occupation-specific behavior and deliverable file integrity cannot be evaluated.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 3 | 3 | 100.0% | - | 896,573ms |
| Government | 2 | 2 | 100.0% | - | 535,434ms |
| Health Care and Social Assistance | 2 | 2 | 100.0% | - | 445,872ms |
| Information | 2 | 2 | 100.0% | - | 1,060,435ms |
| Manufacturing | 3 | 2 | 66.7% | - | 599,345ms |
| Professional, Scientific, and Technical  | 2 | 2 | 100.0% | - | 1,101,453ms |
| Real Estate and Rental and Leasing | 1 | 1 | 100.0% | - | 567,720ms |
| Retail Trade | 2 | 2 | 100.0% | - | 499,231ms |
| Wholesale Trade | 3 | 3 | 100.0% | - | 418,292ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `b7a5912e…` | Real Estate and Rental | Counter and Rental | ✅ success | - | 1 | - | 567720ms |
| 2 | `1752cb53…` | Manufacturing | First-Line Supervi | ✅ success | - | 2 | - | 479796ms |
| 3 | `a46d5cd2…` | Retail Trade | Private Detectives | ✅ success | - | 1 | - | 385870ms |
| 4 | `90edba97…` | Health Care and Social | Registered Nurses | ✅ success | - | 1 | - | 691715ms |
| 5 | `be830ca0…` | Manufacturing | Industrial Enginee | ❌ error | - | 0 | - | 570200ms |
| 6 | `b1a79ce1…` | Information | Producers and Dire | ✅ success | - | 2 | - | 1526001ms |
| 7 | `76d10872…` | Government | Child, Family, and | ✅ success | - | 1 | - | 365131ms |
| 8 | `0ec25916…` | Health Care and Social | Registered Nurses | ✅ success | - | 1 | - | 200030ms |
| 9 | `46b34f78…` | Finance and Insurance | Financial and Inve | ✅ success | - | 27 | - | 1013855ms |
| 10 | `ce864f41…` | Professional, Scientif | Project Management | ✅ success | - | 2 | - | 823915ms |
| 11 | `b39a5aa7…` | Finance and Insurance | Financial Managers | ✅ success | - | 1 | - | 1343127ms |
| 12 | `ab81b076…` | Wholesale Trade | Sales Representati | ✅ success | - | 2 | - | 343542ms |
| 13 | `bf68f2ad…` | Manufacturing | First-Line Supervi | ✅ success | - | 2 | - | 748038ms |
| 14 | `4de6a529…` | Finance and Insurance | Securities, Commod | ✅ success | - | 1 | - | 332738ms |
| 15 | `6a900a40…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 367054ms |
| 16 | `6974adea…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 594869ms |
| 17 | `ee09d943…` | Professional, Scientif | Accountants and Au | ✅ success | - | 1 | - | 1378992ms |
| 18 | `045aba2e…` | Retail Trade | Pharmacists | ✅ success | - | 3 | - | 612591ms |
| 19 | `575f8679…` | Government | Child, Family, and | ✅ success | - | 1 | - | 705736ms |
| 20 | `19403010…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 544280ms |

## Failure Analysis

The execution failure was singular and terminal. Task be830ca0-b352-4658-a5bd-57139d6780ba ended with TaskExecutionError after 570,200 ms and reported zero files. The other 19 tasks completed and collectively reported 52 files, so there is no recurring exception family or broad artifact-generation failure. However, completion only confirms that files were emitted, not that their contents were valid.

The failure is concentrated in Manufacturing at the sector level, but the occupation-level evidence points to a task-specific issue rather than a sector-wide weakness. The failed Industrial Engineers task was the only task for that occupation, while both Manufacturing tasks for First-Line Supervisors of Production and Operating Workers succeeded: 1752cb53-5983-46b6-92ee-58ac85a11283 and bf68f2ad-eac5-490a-adec-d847eb45bd6f each produced two files. Repeated occupations elsewhere also completed fully, including Registered Nurses, Child, Family, and School Social Workers, and nontechnical wholesale sales representatives. All eight other sectors achieved full completion.

Latency does not show a clear association with the failure. The failed task's 570,200 ms latency was near the panel median of approximately 582,535 ms and below both the overall mean of 679,760 ms and the successful-task mean of approximately 685,526 ms. Much longer tasks succeeded, including b1a79ce1-86b0-41fb-97dc-9206dfd7b044 at 1,526,001 ms, ee09d943-5a11-430a-b7a2-971b4e9b01b5 at 1,378,992 ms, and b39a5aa7-cd1b-47ad-b249-90afd22f8f21 at 1,343,127 ms. Complexity proxies also do not explain the error: 46b34f78-6c06-4416-87e2-77b6d8b20ce9 reported 27 files, and successful tasks generated Excel, PDF, Word, and PNG outputs. The intended artifact type for the failed task is absent from the supplied result, so a format-specific cause cannot be established.

There were no retried-but-not-improved tasks because none of the 20 tasks was retried. Consequently, retry effectiveness is unmeasured, and the only execution error was left unrecovered. Separately, all 20 tasks have null qa_score values with empty issue and suggestion fields. This is a panel-wide QA observability failure: neither successful outputs nor the failed task received Self-QA, making low-confidence patterns, quality-latency relationships, and content-level failure modes impossible to assess from this run.

## Recommendations

Instrument and reproduce be830ca0-b352-4658-a5bd-57139d6780ba before changing model behavior. Preserve the complete Codex transcript, last tool call, stderr, exit code, termination signal, resource usage, and workspace state, then rerun it in a clean workspace with identical inputs. Because the failure occurred near ten minutes, specifically check for a roughly 600,000 ms command-level timeout, while also testing dependency availability, input parsing, write permissions, disk exhaustion, and OOM termination. Do not simply lower the global runtime limit: successful tasks required up to 1,526,001 ms overall. Use stage-specific timeouts, subprocess heartbeats, and progress checkpoints instead.

Add a targeted recovery policy for infrastructure-level TaskExecutionError events: perform one automatic retry in a fresh workspace, followed by an optional second attempt that replans the workflow or reduces tool parallelism. Prompt artifact tasks as explicit stages: inspect inputs, state assumptions, define the output manifest, generate into temporary files, open and validate each file, and atomically move validated artifacts to final paths. Require intermediate saves so a late failure does not produce zero recoverable files. Formalize the source-access fallback behavior demonstrated by successful tasks b1a79ce1-86b0-41fb-97dc-9206dfd7b044 and 0ec25916-1b5c-4bfe-93d3-4e103d860f3a, including explicit disclosure and restrictions on when substitutes are permissible.

Restore the Self-QA stage before tuning any numeric QA cutoff. Configure every completed task to emit either a non-null qa_score or an explicit qa_status explaining why assessment failed; null must be treated as unvalidated rather than implicitly accepted. Add independent structural checks by artifact type, such as workbook-open and formula/reference checks for XLSX, render and page-count checks for PDF, package integrity and required-section checks for DOCX, and dimension/open checks for PNG. Failed checks should trigger one focused repair-and-revalidate cycle.

Do not select a Self-QA score threshold from this run because there is no score distribution to calibrate. First require complete QA coverage, then collect results by artifact type and set type-specific routing thresholds for automatic repair or manual review. Repeat the failed Industrial Engineers task several times and add matched Industrial Engineers cases alongside the two successful Manufacturing supervisor tasks to distinguish a deterministic task defect from a transient execution failure. Track stage-level latency, retry recovery rate, artifact counts, validator outcomes, and standardized relative output paths in a final machine-readable manifest.

## Deliverable Files

- `b7a5912e…` (Real Estate and Rental and Leasing): 1 file(s)
- `1752cb53…` (Manufacturing): 2 file(s)
- `a46d5cd2…` (Retail Trade): 1 file(s)
- `90edba97…` (Health Care and Social Assistance): 1 file(s)
- `b1a79ce1…` (Information): 2 file(s)
- `76d10872…` (Government): 1 file(s)
- `0ec25916…` (Health Care and Social Assistance): 1 file(s)
- `46b34f78…` (Finance and Insurance): 27 file(s)
- `ce864f41…` (Professional, Scientific, and Technical Services): 2 file(s)
- `b39a5aa7…` (Finance and Insurance): 1 file(s)
- `ab81b076…` (Wholesale Trade): 2 file(s)
- `bf68f2ad…` (Manufacturing): 2 file(s)
- `4de6a529…` (Finance and Insurance): 1 file(s)
- `6a900a40…` (Wholesale Trade): 1 file(s)
- `6974adea…` (Information): 1 file(s)
- `ee09d943…` (Professional, Scientific, and Technical Services): 1 file(s)
- `045aba2e…` (Retail Trade): 3 file(s)
- `575f8679…` (Government): 1 file(s)
- `19403010…` (Wholesale Trade): 1 file(s)
