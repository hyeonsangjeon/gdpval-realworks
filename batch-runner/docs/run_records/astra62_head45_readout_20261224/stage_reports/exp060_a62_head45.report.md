# Experiment Report: Codex command-line tool against Foundry — gpt-6.2-astra on the 45 tasks of December

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp060_a62_head45` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6.2-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-23 |
| **Duration** | 624m 44s |
| **Generated At** | 2026-12-23T14:23:07.937463+00:00 |
| 🤗 HF Target | [HyeonSang/exp060_a62_head45](https://huggingface.co/datasets/HyeonSang/exp060_a62_head45) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 45 / 45 tasks (100.0%) |
| Priced | 0 / 45 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 2 (no record) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `2c5bb242a065…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran the Codex command-line tool against Foundry using gpt-6.2-astra on 45 December tasks. It completed 43 tasks successfully, yielding a 95.6% task completion rate. Two tasks ended in errors, and no retries were attempted.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 45 |
| Success | 43 (95.6%) |
| Errors | 2 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 672,744ms |
| Max Latency | 1,299,187ms |
| Total LLM Time | 30273s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 39 |
| Successfully generated | 37 (94.9%) |
| Failed (empty outputs preserved) | 2 |

## Quality Analysis

No task produced a Self-QA score, so average, minimum, maximum, and distributional measures of self-assessed confidence are absent. Consequently, LLM-evaluated quality cannot be compared across tasks or sectors, and no relationship between latency and Self-QA quality can be calculated.

Seven sectors completed all tasks. Government completed 7 of 8 tasks, and Manufacturing completed 6 of 7; these sectors account for the two errors. No occupation-level breakdown was provided, so occupation-specific completion or quality observations are unavailable.

Average latency was 672,744 ms. Finance and Insurance had the highest sector average at 984,989 ms while completing all six tasks; Wholesale Trade had the lowest at 473,455 ms while completing all seven. Government and Manufacturing averaged 619,346 ms and 635,354 ms, respectively, both below the overall average, so the errors were not concentrated in the highest-latency sectors. The available aggregates do not show a simple association between latency and completion.

The 43 successful statuses indicate harness-level task completion, but the report contains no file-level checks for deliverable presence, format, or content. Deliverable generation quality therefore cannot be assessed independently from completion status.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 6 | 6 | 100.0% | - | 984,989ms |
| Government | 8 | 7 | 87.5% | - | 619,346ms |
| Health Care and Social Assistance | 3 | 3 | 100.0% | - | 609,964ms |
| Information | 3 | 3 | 100.0% | - | 698,610ms |
| Manufacturing | 7 | 6 | 85.7% | - | 635,354ms |
| Professional, Scientific, and Technical  | 5 | 5 | 100.0% | - | 742,898ms |
| Real Estate and Rental and Leasing | 2 | 2 | 100.0% | - | 645,345ms |
| Retail Trade | 4 | 4 | 100.0% | - | 679,052ms |
| Wholesale Trade | 7 | 7 | 100.0% | - | 473,455ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `b7a5912e…` | Real Estate and Rental | Counter and Rental | ✅ success | - | 1 | - | 719527ms |
| 2 | `1752cb53…` | Manufacturing | First-Line Supervi | ✅ success | - | 2 | - | 804588ms |
| 3 | `a46d5cd2…` | Retail Trade | Private Detectives | ✅ success | - | 1 | - | 625825ms |
| 4 | `90edba97…` | Health Care and Social | Registered Nurses | ✅ success | - | 1 | - | 661472ms |
| 5 | `be830ca0…` | Manufacturing | Industrial Enginee | ❌ error | - | 0 | - | 453482ms |
| 6 | `b1a79ce1…` | Information | Producers and Dire | ✅ success | - | 1 | - | 954873ms |
| 7 | `76d10872…` | Government | Child, Family, and | ✅ success | - | 1 | - | 552899ms |
| 8 | `0ec25916…` | Health Care and Social | Registered Nurses | ✅ success | - | 1 | - | 372399ms |
| 9 | `46b34f78…` | Finance and Insurance | Financial and Inve | ✅ success | - | 1 | - | 1265304ms |
| 10 | `ce864f41…` | Professional, Scientif | Project Management | ✅ success | - | 2 | - | 762825ms |
| 11 | `b39a5aa7…` | Finance and Insurance | Financial Managers | ✅ success | - | 1 | - | 947176ms |
| 12 | `ab81b076…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 723087ms |
| 13 | `bf68f2ad…` | Manufacturing | First-Line Supervi | ✅ success | - | 2 | - | 1295885ms |
| 14 | `4de6a529…` | Finance and Insurance | Securities, Commod | ✅ success | - | 1 | - | 430184ms |
| 15 | `6a900a40…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 418380ms |
| 16 | `6974adea…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 592700ms |
| 17 | `ee09d943…` | Professional, Scientif | Accountants and Au | ✅ success | - | 1 | - | 843220ms |
| 18 | `045aba2e…` | Retail Trade | Pharmacists | ✅ success | - | 3 | - | 794245ms |
| 19 | `575f8679…` | Government | Child, Family, and | ✅ success | - | 1 | - | 745053ms |
| 20 | `19403010…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 550368ms |
| 21 | `76418a2c…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 227298ms |
| 22 | `87da214f…` | Finance and Insurance | Customer Service R | ✅ success | - | 1 | - | 691359ms |
| 23 | `4520f882…` | Finance and Insurance | Financial Managers | ✅ success | - | 1 | - | 1299187ms |
| 24 | `11dcc268…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 299604ms |
| 25 | `c44e9b62…` | Government | Administrative Ser | ✅ success | - | 3 | - | 530478ms |
| 26 | `4b894ae3…` | Information | Audio and Video Te | ✅ success | - | 1 | - | 548258ms |
| 27 | `7bbfcfe9…` | Government | Compliance Officer | ✅ success | - | 1 | - | 569920ms |
| 28 | `0fad6023…` | Retail Trade | General and Operat | ✅ success | - | 1 | - | 580707ms |
| 29 | `27e8912c…` | Government | Administrative Ser | ✅ success | - | 2 | - | 883419ms |
| 30 | `a4a9195c…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 669724ms |
| 31 | `f9f82549…` | Retail Trade | Private Detectives | ✅ success | - | 7 | - | 715430ms |
| 32 | `bb863dd9…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 265144ms |
| 33 | `83d10b06…` | Professional, Scientif | Accountants and Au | ✅ success | - | 2 | - | 541538ms |
| 34 | `a74ead3b…` | Government | Child, Family, and | ✅ success | - | 2 | - | 699915ms |
| 35 | `7d7fc9a7…` | Professional, Scientif | Accountants and Au | ✅ success | - | 1 | - | 838199ms |
| 36 | `61f546a8…` | Real Estate and Rental | Counter and Rental | ✅ success | - | 1 | - | 571162ms |
| 37 | `c2e8f271…` | Professional, Scientif | Computer and Infor | ✅ success | - | 1 | - | 728709ms |
| 38 | `a73fbc98…` | Government | Recreation Workers | ✅ success | - | 2 | - | 739410ms |
| 39 | `c6269101…` | Manufacturing | Industrial Enginee | ✅ success | - | 1 | - | 696897ms |
| 40 | `c7d83f01…` | Finance and Insurance | Financial and Inve | ✅ success | - | 6 | - | 1276726ms |
| 41 | `4c18ebae…` | Government | Compliance Officer | ❌ error | - | 0 | - | 233670ms |
| 42 | `b5d2e6f1…` | Wholesale Trade | Order Clerks | ✅ success | - | 1 | - | 453981ms |
| 43 | `b3573f20…` | Wholesale Trade | Sales Managers | ✅ success | - | 1 | - | 397064ms |
| 44 | `6dcae3f5…` | Health Care and Social | First-Line Supervi | ✅ success | - | 2 | - | 796023ms |
| 45 | `ec591973…` | Wholesale Trade | First-Line Supervi | ✅ success | - | 1 | - | 506158ms |

## Failure Analysis

The run completed 43 of 45 tasks, or 95.6%. Both failures had the same hard-failure signature: task_execution_error with TaskExecutionError, files_count of 0, and an empty deliverable summary. They were be830ca0-b352-4658-a5bd-57139d6780ba in Manufacturing and 4c18ebae-dfaa-4b76-b10c-61fcdf26734c in Government. Manufacturing completed 6 of 7 tasks and Government completed 7 of 8, while the other seven sectors completed all 30 of their tasks. The concentration is therefore real at the sector level but consists of only one failure per affected sector and is too small to establish a sector-wide weakness.

The occupation-level comparison points more strongly to task-instance or execution-path failures than to occupational inability. Industrial Engineers completed one of two tasks: be830ca0-b352-4658-a5bd-57139d6780ba failed, while c6269101-fdc8-4602-b345-eac7597c0c81 successfully produced a process-capability PowerPoint. Compliance Officers likewise completed one of two: 4c18ebae-dfaa-4b76-b10c-61fcdf26734c failed, while 7bbfcfe9-132d-4194-82bb-d6f29d001b01 produced an Excel audit template. No other occupation recorded a failure, so neither failed occupation shows a uniform capability or format problem.

Latency does not indicate a timeout-driven failure pattern. The failed tasks averaged about 343,576 ms, versus about 688,054 ms for successful tasks; their individual latencies of 233,670 ms and 453,482 ms were both below the 672,744 ms overall average. Several substantially longer tasks succeeded, including 4520f882-715a-482d-8e87-1cb3cbdfe975 at 1,299,187 ms, bf68f2ad-eac5-490a-adec-d847eb45bd6f at 1,295,885 ms, and c7d83f01-2874-4876-b7fd-52582ec99e1a at 1,276,726 ms. Output complexity also did not predict failure: all 12 successful tasks producing multiple files completed, including f9f82549-fdde-4462-aff8-e70fba5b8c66 with seven files and c7d83f01-2874-4876-b7fd-52582ec99e1a with six. Successful outputs covered spreadsheets, PDFs, Word documents, slide decks, PNG, and WAV, while the failed tasks stopped before producing enough evidence to associate them with a deliverable format.

There are no retried-but-not-improved tasks because retried was false for all 45 tasks. Consequently, retry effectiveness is unmeasured, and both potentially transient execution errors remained unrecovered. Self-QA is also absent across the entire run: every qa_score is null, every qa_issues array is empty, and every qa_suggestion is blank. There is therefore no low-Self-QA cohort to compare with the failures and no supported latency-versus-quality analysis. A success status currently establishes harness completion and at least one reported file, but not independent correctness, usability, or conformance of the deliverable.

## Recommendations

First, rerun be830ca0-b352-4658-a5bd-57139d6780ba and 4c18ebae-dfaa-4b76-b10c-61fcdf26734c with execution-stage tracing enabled. Replace the generic TaskExecutionError record with the failed stage, tool or command, exit code or signal, stderr, elapsed time, resource usage, input-file manifest, and last successfully completed checkpoint. Preserve the failed workspace rather than deleting it. Compare the resulting traces with the same-occupation successes c6269101-fdc8-4602-b345-eac7597c0c81 and 7bbfcfe9-132d-4194-82bb-d6f29d001b01 to isolate task-specific inputs, dependencies, or export steps. Add preflight checks for readable inputs, writable output paths, free disk space, and required document-generation utilities.

Configure up to two targeted retries for task_execution_error rather than increasing the global runtime limit. The first retry should use a fresh isolated workspace while holding the model configuration constant; the second should use a fallback export or tool path and selectively expanded tool limits only if diagnostics identify a limit. The short failure latencies and successful runs above 1.29 million ms do not support a blanket timeout increase or immediate model replacement. Where supported, use reproducible model settings and log context, token, and tool-turn utilization so a genuine model or tool ceiling can be distinguished from an environment failure.

Strengthen the task prompt with a staged completion contract: inspect and inventory inputs, state the expected artifact count and formats, create an intermediate artifact early, validate each artifact with a format-appropriate reader, and only then issue the final response. Require a machine-readable manifest containing the final path, MIME type, byte size, and validation result for every file. The harness should independently check existence, nonzero size, extension-to-content agreement, successful opening or decoding, and requested file count. Use complex successes such as f9f82549-fdde-4462-aff8-e70fba5b8c66 and c7d83f01-2874-4876-b7fd-52582ec99e1a as regression cases for multi-file handling rather than treating artifact count as an inherent risk.

Make Self-QA execution mandatory for every otherwise successful task and treat a null qa_score as unassessed rather than accepted. Set an immediate QA coverage target of 100%, with missing QA triggering an evaluator rerun; separately make artifact presence, openability, and required-format checks hard acceptance gates. Require the evaluator to populate a score, concrete issues, and a repair suggestion, then send tasks below the eventual threshold through one repair-and-revalidate cycle. Because this run contains no Self-QA scores, do not select a numeric cutoff from these data; first collect scored results across sectors and formats, compare them with structured file checks, and calibrate thresholds by artifact class before analyzing quality-latency or quality-sector relationships.

## Deliverable Files

- `b7a5912e…` (Real Estate and Rental and Leasing): 1 file(s)
- `1752cb53…` (Manufacturing): 2 file(s)
- `a46d5cd2…` (Retail Trade): 1 file(s)
- `90edba97…` (Health Care and Social Assistance): 1 file(s)
- `b1a79ce1…` (Information): 1 file(s)
- `76d10872…` (Government): 1 file(s)
- `0ec25916…` (Health Care and Social Assistance): 1 file(s)
- `46b34f78…` (Finance and Insurance): 1 file(s)
- `ce864f41…` (Professional, Scientific, and Technical Services): 2 file(s)
- `b39a5aa7…` (Finance and Insurance): 1 file(s)
- `ab81b076…` (Wholesale Trade): 1 file(s)
- `bf68f2ad…` (Manufacturing): 2 file(s)
- `4de6a529…` (Finance and Insurance): 1 file(s)
- `6a900a40…` (Wholesale Trade): 1 file(s)
- `6974adea…` (Information): 1 file(s)
- `ee09d943…` (Professional, Scientific, and Technical Services): 1 file(s)
- `045aba2e…` (Retail Trade): 3 file(s)
- `575f8679…` (Government): 1 file(s)
- `19403010…` (Wholesale Trade): 1 file(s)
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
- `f9f82549…` (Retail Trade): 7 file(s)
- `bb863dd9…` (Wholesale Trade): 1 file(s)
- `83d10b06…` (Professional, Scientific, and Technical Services): 2 file(s)
- `a74ead3b…` (Government): 2 file(s)
- `7d7fc9a7…` (Professional, Scientific, and Technical Services): 1 file(s)
- `61f546a8…` (Real Estate and Rental and Leasing): 1 file(s)
- `c2e8f271…` (Professional, Scientific, and Technical Services): 1 file(s)
- `a73fbc98…` (Government): 2 file(s)
- `c6269101…` (Manufacturing): 1 file(s)
- `c7d83f01…` (Finance and Insurance): 6 file(s)
- `b5d2e6f1…` (Wholesale Trade): 1 file(s)
- `b3573f20…` (Wholesale Trade): 1 file(s)
- `6dcae3f5…` (Health Care and Social Assistance): 2 file(s)
- `ec591973…` (Wholesale Trade): 1 file(s)
