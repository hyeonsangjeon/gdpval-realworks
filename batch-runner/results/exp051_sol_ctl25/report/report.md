# Experiment Report: Codex command-line tool against Foundry — GPT-5.6 Sol on the 25-task panel extension, same-week control

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp051_sol_ctl25` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-5.6-sol |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-20 |
| **Duration** | 209m 10s |
| **Generated At** | 2026-12-20T06:58:39.038141+00:00 |
| 🤗 HF Target | [HyeonSang/exp051_sol_ctl25](https://huggingface.co/datasets/HyeonSang/exp051_sol_ctl25) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 25 / 25 tasks (100.0%) |
| Priced | 0 / 25 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 1 (no record) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `6be33992c38a…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This same-week control ran the Codex command-line tool against the Foundry deployment of gpt-5.6-sol on the 25-task panel extension. It completed 24 of 25 tasks successfully, yielding a 96.0% task completion rate. One Government task ended in error, and no tasks were retried.

Self-QA confidence was not measured for any task: the reported average, minimum, and maximum QA fields are absent because no task produced a score. Consequently, LLM-evaluated quality cannot be characterized or compared across completed tasks.

Eight of nine sectors completed all assigned tasks; Government completed 5 of 6. Reported average latency was 490,762 ms overall. Sector averages ranged from 265,413 ms in Real Estate and Rental and Leasing to 738,308 ms in Health Care and Social Assistance, although both are single-task sectors.

Successful execution indicates that 24 tasks reached the expected completion path, but no file-level inspection results or Self-QA records were provided. Deliverable file generation quality therefore cannot be assessed beyond the recorded completion statuses.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 25 |
| Success | 24 (96.0%) |
| Errors | 1 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 490,762ms |
| Max Latency | 1,006,252ms |
| Total LLM Time | 12269s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 23 |
| Successfully generated | 22 (95.7%) |
| Failed (empty outputs preserved) | 1 |

## Quality Analysis

There is no Self-QA score distribution to analyze. No task produced a self-assessed confidence score, so there are no central-tendency, range, outlier, or consistency observations available for LLM-evaluated quality.

Sector-level quality differences likewise cannot be established. Execution reliability was uniform except in Government, which had the only error and a 5/6 completion rate; every other sector had full completion. This is a completion difference, not evidence of a quality difference.

No occupation labels or occupation-level results were supplied, so occupation-specific completion, latency, or deliverable observations are unavailable. The provided grouping supports sector-level analysis only.

A latency-quality relationship cannot be evaluated because quality measurements are absent. Latency varied substantially by sector: Health Care and Social Assistance reported 738,308 ms, Information 688,300 ms, and Finance and Insurance 644,843 ms, while Real Estate and Rental and Leasing reported 265,413 ms. Single-task sector averages should not be treated as stable comparative estimates, and the available data do not identify whether the Government error was associated with unusual task-level latency.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 3 | 3 | 100.0% | - | 644,843ms |
| Government | 6 | 5 | 83.3% | - | 538,737ms |
| Health Care and Social Assistance | 1 | 1 | 100.0% | - | 738,308ms |
| Information | 1 | 1 | 100.0% | - | 688,300ms |
| Manufacturing | 4 | 4 | 100.0% | - | 381,884ms |
| Professional, Scientific, and Technical  | 3 | 3 | 100.0% | - | 480,162ms |
| Real Estate and Rental and Leasing | 1 | 1 | 100.0% | - | 265,413ms |
| Retail Trade | 2 | 2 | 100.0% | - | 472,018ms |
| Wholesale Trade | 4 | 4 | 100.0% | - | 374,502ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `76418a2c…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 178532ms |
| 2 | `87da214f…` | Finance and Insurance | Customer Service R | ✅ success | - | 1 | - | 473388ms |
| 3 | `4520f882…` | Finance and Insurance | Financial Managers | ✅ success | - | 1 | - | 847225ms |
| 4 | `11dcc268…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 199664ms |
| 5 | `c44e9b62…` | Government | Administrative Ser | ✅ success | - | 3 | - | 523466ms |
| 6 | `4b894ae3…` | Information | Audio and Video Te | ✅ success | - | 1 | - | 688300ms |
| 7 | `7bbfcfe9…` | Government | Compliance Officer | ✅ success | - | 1 | - | 408917ms |
| 8 | `0fad6023…` | Retail Trade | General and Operat | ✅ success | - | 1 | - | 561001ms |
| 9 | `27e8912c…` | Government | Administrative Ser | ✅ success | - | 2 | - | 509217ms |
| 10 | `a4a9195c…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 628590ms |
| 11 | `f9f82549…` | Retail Trade | Private Detectives | ✅ success | - | 3 | - | 383035ms |
| 12 | `bb863dd9…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 335526ms |
| 13 | `83d10b06…` | Professional, Scientif | Accountants and Au | ✅ success | - | 3 | - | 474137ms |
| 14 | `a74ead3b…` | Government | Child, Family, and | ✅ success | - | 2 | - | 1006252ms |
| 15 | `7d7fc9a7…` | Professional, Scientif | Accountants and Au | ✅ success | - | 1 | - | 516139ms |
| 16 | `61f546a8…` | Real Estate and Rental | Counter and Rental | ✅ success | - | 2 | - | 265413ms |
| 17 | `c2e8f271…` | Professional, Scientif | Computer and Infor | ✅ success | - | 1 | - | 450211ms |
| 18 | `a73fbc98…` | Government | Recreation Workers | ✅ success | - | 4 | - | 724279ms |
| 19 | `c6269101…` | Manufacturing | Industrial Enginee | ✅ success | - | 2 | - | 520751ms |
| 20 | `c7d83f01…` | Finance and Insurance | Financial and Inve | ✅ success | - | 17 | - | 613917ms |
| 21 | `4c18ebae…` | Government | Compliance Officer | ❌ error | - | 0 | - | 60290ms |
| 22 | `b5d2e6f1…` | Wholesale Trade | Order Clerks | ✅ success | - | 1 | - | 546399ms |
| 23 | `b3573f20…` | Wholesale Trade | Sales Managers | ✅ success | - | 2 | - | 259541ms |
| 24 | `6dcae3f5…` | Health Care and Social | First-Line Supervi | ✅ success | - | 2 | - | 738308ms |
| 25 | `ec591973…` | Wholesale Trade | First-Line Supervi | ✅ success | - | 1 | - | 356541ms |

## Failure Analysis

Across the full 25-task panel, 24 tasks succeeded and one failed. The sole failure, 4c18ebae-dfaa-4b76-b10c-61fcdf26734c, was a Government Compliance Officers task, making Government the only sector below full completion at 5 of 6. This does not establish a sector or occupation cluster: five other Government tasks succeeded, including the other Compliance Officers task, 7bbfcfe9-132d-4194-82bb-d6f29d001b01. Other repeated occupations were also reliable, including three Shipping, Receiving, and Inventory Clerks tasks, two Administrative Services Managers tasks, and two Accountants and Auditors tasks.

The failure had a distinct early, artifact-free signature. It stopped after 60,290 ms, the shortest latency in the panel, versus a minimum successful latency of 178,532 ms for 76418a2c-a3c0-4894-b89d-2493369135d9 and a success-only mean of approximately 508,698 ms. It produced zero files and no deliverable summary. This is more consistent with a pre-deliverable execution-path interruption than with rejection of a completed artifact, although the generic task_execution_error and TaskExecutionError labels do not identify whether the cause was input handling, the CLI, a tool call, or the runtime environment.

Task complexity and output format were not associated with failure in this run. Long and complex tasks completed successfully, including a74ead3b-f67d-4b1c-9116-f6bb81b29d4f at 1,006,252 ms with two presentations, 4520f882-715a-482d-8e87-1cb3cbdfe975 at 847,225 ms with a payroll model, and c7d83f01-2874-4876-b7fd-52582ec99e1a with 17 files. Successful outputs covered spreadsheets, presentations, PDFs, Word documents, audio, and an executed notebook. Because the failed task recorded neither an output file nor a deliverable description, no deliverable-type-specific weakness can be inferred.

No task was retried, so retry effectiveness and retried-but-not-improved behavior cannot be evaluated; importantly, the sole early failure received no automatic recovery attempt. Every task also has a null Self-QA score with empty issue and suggestion fields. There are therefore no low-Self-QA cases, score outliers, or latency-quality relationships to analyze. Validation claims in successful deliverable summaries are execution outputs rather than independent Self-QA evidence.

## Recommendations

Reproduce 4c18ebae-dfaa-4b76-b10c-61fcdf26734c in a diagnostic run before changing the model. Preserve the failed workspace and capture the Codex CLI exit code, stderr, stack trace, last model and tool events, phase-level timing, input-file inventory, temporary artifacts, and disk, memory, and network state. Compare the trace directly with successful Compliance Officers task 7bbfcfe9-132d-4194-82bb-d6f29d001b01. Replace the generic TaskExecutionError classification with stage-specific codes such as input staging, model invocation, tool execution, file writing, validation, or timeout.

Add a bounded retry policy specifically for early zero-artifact failures. For example, when task_execution_error occurs before any file is created and within an evidence-based early window such as 120 seconds, retry once in a fresh process and workspace using the same pinned configuration; allow a second backoff retry only for recognized transient network or service errors. Do not retry deterministic input or schema failures without remediation. Record each attempt separately so later runs can measure recovery rate, added latency, and repeated-failure signatures.

Strengthen prompt and execution preflight checks: enumerate required inputs and outputs, verify source readability and output-path writability, confirm required libraries and tools, and create an artifact manifest or checkpoint before lengthy generation begins. Use heartbeat monitoring and phase-specific timeouts rather than shortening the global timeout, since successful tasks such as a74ead3b-f67d-4b1c-9116-f6bb81b29d4f legitimately ran for more than 1,000 seconds. Pin and log the gpt-5.6-sol deployment revision, Codex CLI version, tool permissions, and context and output limits for reproducibility; one isolated failure does not justify a broad model switch.

Make Self-QA completion mandatory and independently observable. Require every successful execution to produce a non-null structured Self-QA record, while separately applying format-specific checks such as workbook opening and formula validation, slide or page counts, WAV specifications, and notebook execution. Multi-file tasks such as c7d83f01-2874-4876-b7fd-52582ec99e1a should also be checked against an expected-file manifest. A numerical quality threshold cannot be calibrated from this all-null run; first enforce 100% Self-QA telemetry coverage, backfill evaluation for the 24 existing deliverables where available, and only then select a cutoff and route below-threshold outputs to repair or review.

## Deliverable Files

- `76418a2c…` (Manufacturing): 1 file(s)
- `87da214f…` (Finance and Insurance): 1 file(s)
- `4520f882…` (Finance and Insurance): 1 file(s)
- `11dcc268…` (Manufacturing): 1 file(s)
- `c44e9b62…` (Government): 3 file(s)
- `4b894ae3…` (Information): 1 file(s)
- `7bbfcfe9…` (Government): 1 file(s)
- `0fad6023…` (Retail Trade): 1 file(s)
- `27e8912c…` (Government): 2 file(s)
- `a4a9195c…` (Manufacturing): 1 file(s)
- `f9f82549…` (Retail Trade): 3 file(s)
- `bb863dd9…` (Wholesale Trade): 1 file(s)
- `83d10b06…` (Professional, Scientific, and Technical Services): 3 file(s)
- `a74ead3b…` (Government): 2 file(s)
- `7d7fc9a7…` (Professional, Scientific, and Technical Services): 1 file(s)
- `61f546a8…` (Real Estate and Rental and Leasing): 2 file(s)
- `c2e8f271…` (Professional, Scientific, and Technical Services): 1 file(s)
- `a73fbc98…` (Government): 4 file(s)
- `c6269101…` (Manufacturing): 2 file(s)
- `c7d83f01…` (Finance and Insurance): 17 file(s)
- `b5d2e6f1…` (Wholesale Trade): 1 file(s)
- `b3573f20…` (Wholesale Trade): 2 file(s)
- `6dcae3f5…` (Health Care and Social Assistance): 2 file(s)
- `ec591973…` (Wholesale Trade): 1 file(s)
