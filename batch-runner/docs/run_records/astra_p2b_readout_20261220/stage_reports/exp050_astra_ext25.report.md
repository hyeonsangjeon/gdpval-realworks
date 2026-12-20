# Experiment Report: Codex command-line tool against Foundry — gpt-6-astra on the 25-task panel extension

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp050_astra_ext25` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-19 |
| **Duration** | 295m 42s |
| **Generated At** | 2026-12-20T02:26:45.700714+00:00 |
| 🤗 HF Target | [HyeonSang/exp050_astra_ext25](https://huggingface.co/datasets/HyeonSang/exp050_astra_ext25) |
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

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `8d6e85343cba…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran the Codex command-line tool with the Foundry deployment of gpt-6-astra on the 25-task exp050_astra_ext25 panel. It completed 24 of 25 tasks successfully, yielding a 96.0% task completion rate, with one execution error and no retries.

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
| Avg Latency | 697,962ms |
| Max Latency | 1,554,833ms |
| Total LLM Time | 17449s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 23 |
| Successfully generated | 23 (100.0%) |
| Failed (empty outputs preserved) | 0 |

## Quality Analysis

Self-QA scores were not produced for any task, including the 24 successful tasks. Consequently, self-assessed confidence and LLM-evaluated quality distributions, minima, maxima, and sector comparisons are unavailable; the absence must not be interpreted as low quality.

Completion was perfect in eight represented sectors. Real Estate and Rental and Leasing was the sole exception at 0/1, but its one-task sample does not support a broader sector conclusion. No occupation-level results were provided, so occupation-specific quality or completion patterns cannot be evaluated.

Mean latency was 697,962 ms. Among successful sectors, Finance and Insurance had the highest mean latency at 1,188,270 ms, while Wholesale Trade had the lowest at 352,682 ms. The failed Real Estate task recorded 1,092,431 ms, but a single failure is insufficient to establish a latency-completion relationship. No latency-to-quality correlation can be assessed because Self-QA measurements are absent.

The execution record supports successful deliverable generation for 24 tasks and identifies one failed task. However, no file-level QA results, validation details, or Self-QA scores were supplied, so deliverable correctness, completeness, and formatting quality cannot be assessed beyond the recorded completion status.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 3 | 3 | 100.0% | - | 1,188,270ms |
| Government | 6 | 6 | 100.0% | - | 661,766ms |
| Health Care and Social Assistance | 1 | 1 | 100.0% | - | 736,250ms |
| Information | 1 | 1 | 100.0% | - | 872,338ms |
| Manufacturing | 4 | 4 | 100.0% | - | 512,575ms |
| Professional, Scientific, and Technical  | 3 | 3 | 100.0% | - | 698,367ms |
| Real Estate and Rental and Leasing | 1 | 0 | 0.0% | - | 1,092,431ms |
| Retail Trade | 2 | 2 | 100.0% | - | 828,248ms |
| Wholesale Trade | 4 | 4 | 100.0% | - | 352,682ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `76418a2c…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 262350ms |
| 2 | `87da214f…` | Finance and Insurance | Customer Service R | ✅ success | - | 3 | - | 678390ms |
| 3 | `4520f882…` | Finance and Insurance | Financial Managers | ✅ success | - | 2 | - | 1554833ms |
| 4 | `11dcc268…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 308183ms |
| 5 | `c44e9b62…` | Government | Administrative Ser | ✅ success | - | 3 | - | 607309ms |
| 6 | `4b894ae3…` | Information | Audio and Video Te | ✅ success | - | 2 | - | 872338ms |
| 7 | `7bbfcfe9…` | Government | Compliance Officer | ✅ success | - | 1 | - | 484528ms |
| 8 | `0fad6023…` | Retail Trade | General and Operat | ✅ success | - | 1 | - | 851905ms |
| 9 | `27e8912c…` | Government | Administrative Ser | ✅ success | - | 2 | - | 758289ms |
| 10 | `a4a9195c…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 449086ms |
| 11 | `f9f82549…` | Retail Trade | Private Detectives | ✅ success | - | 11 | - | 804590ms |
| 12 | `bb863dd9…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 274345ms |
| 13 | `83d10b06…` | Professional, Scientif | Accountants and Au | ✅ success | - | 2 | - | 695837ms |
| 14 | `a74ead3b…` | Government | Child, Family, and | ✅ success | - | 3 | - | 378722ms |
| 15 | `7d7fc9a7…` | Professional, Scientif | Accountants and Au | ✅ success | - | 1 | - | 794719ms |
| 16 | `61f546a8…` | Real Estate and Rental | Counter and Rental | ❌ error | - | 0 | - | 1092431ms |
| 17 | `c2e8f271…` | Professional, Scientif | Computer and Infor | ✅ success | - | 1 | - | 604546ms |
| 18 | `a73fbc98…` | Government | Recreation Workers | ✅ success | - | 2 | - | 750699ms |
| 19 | `c6269101…` | Manufacturing | Industrial Enginee | ✅ success | - | 45 | - | 1030681ms |
| 20 | `c7d83f01…` | Finance and Insurance | Financial and Inve | ✅ success | - | 48 | - | 1331588ms |
| 21 | `4c18ebae…` | Government | Compliance Officer | ✅ success | - | 2 | - | 991050ms |
| 22 | `b5d2e6f1…` | Wholesale Trade | Order Clerks | ✅ success | - | 1 | - | 473299ms |
| 23 | `b3573f20…` | Wholesale Trade | Sales Managers | ✅ success | - | 1 | - | 232652ms |
| 24 | `6dcae3f5…` | Health Care and Social | First-Line Supervi | ✅ success | - | 2 | - | 736250ms |
| 25 | `ec591973…` | Wholesale Trade | First-Line Supervi | ✅ success | - | 1 | - | 430432ms |

## Failure Analysis

Across all 25 tasks, there was one hard execution failure: task 61f546a8-c374-467f-95cc-d0d9b5656eb6 ended with TaskExecutionError, produced zero files and no deliverable summary, and was not retried. Its 1,092,431 ms latency was the third-longest in the panel, suggesting a late-stage failure, stalled tool, or timeout rather than immediate input rejection, although the generic error metadata does not establish a root cause. Latency alone was not determinative: tasks 4520f882-715a-482d-8e87-1cb3cbdfe975 and c7d83f01-2874-4876-b7fd-52582ec99e1a completed successfully at 1,554,833 ms and 1,331,588 ms, respectively. There are no retried-but-not-improved cases because retried=false for every task, including the failure, so retry effectiveness cannot be evaluated.

The failure does not form a credible sector or occupation cluster. Real Estate and Rental and Leasing was 0/1, represented only by the failed Counter and Rental Clerks task. The other sectors completed all their tasks: Manufacturing 4/4, Finance and Insurance 3/3, Government 6/6, Information 1/1, Retail Trade 2/2, Wholesale Trade 4/4, Professional, Scientific, and Technical Services 3/3, and Health Care and Social Assistance 1/1. Repeated occupations were also consistently successful, including Shipping, Receiving, and Inventory Clerks in tasks 76418a2c-a3c0-4894-b89d-2493369135d9, 11dcc268-cb07-4d3a-a184-c6d7a19349bc, and a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b; Compliance Officers in 7bbfcfe9-132d-4194-82bb-d6f29d001b01 and 4c18ebae-dfaa-4b76-b10c-61fcdf26734c; and Accountants and Auditors in 83d10b06-26d1-4636-a32c-23f92c57f30b and 7d7fc9a7-21a7-4b83-906f-416dea5ad04f.

A separate pattern is soft incompleteness caused by inaccessible reference material despite an execution status of success. Task a74ead3b-f67d-4b1c-9116-f6bb81b29d4f explicitly states that required curriculum content remained incomplete because manual links were inaccessible, even though files were generated. Task a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b produced a five-page SOP but could not access the cited IPC source, leaving source conformance unverified. These cases indicate that the current success signal primarily captures artifact creation and does not reliably distinguish complete fulfillment from a fallback framework or an output built without required evidence.

No hard failure is associated with a particular deliverable format: spreadsheets, Word documents, PDFs, presentations, audio, and an executed notebook all succeeded elsewhere. More complex or artifact-heavy tasks tended to consume substantial time, including c7d83f01-2874-4876-b7fd-52582ec99e1a with 48 files and c6269101-fdc8-4602-b345-eac7597c0c81 with 45 files, but file count is not a consistent predictor of failure. Potential handoff defects also appear in the literal leading-space link formatting for 4520f882-715a-482d-8e87-1cb3cbdfe975 and c2e8f271-7858-412f-b460-472463ad81d9. All 25 Self-QA scores are null, with no recorded issues or suggestions, so no low-Self-QA subset, latency-to-quality relationship, or deliverable correctness pattern can be established.

## Recommendations

Add stage-level telemetry and recovery for TaskExecutionError. For task 61f546a8-c374-467f-95cc-d0d9b5656eb6, retain stdout, stderr, tool-call history, last successful step, resource utilization, and workspace state so the failure can be separated into timeout, process crash, tool failure, or artifact-write failure. Automatically retry this error class at least once in a fresh process, followed by checkpoint-based resume where supported. Use adaptive wall-clock budgets rather than a blanket cutoff near 1.1 million ms, because successful tasks reached 1,554,833 ms; trigger progress watchdogs and diagnostics when a task exceeds roughly 900,000 ms without producing an intermediate artifact.

Strengthen prompts with an explicit preflight and completion contract. Before generation, require the model to enumerate required inputs, test referenced links or attachments, and map each acceptance criterion to an intended artifact. If a mandatory source is unavailable, the run should either obtain an approved fallback, request the missing material, or return a distinct partial/blocked state rather than success. This would prevent a74ead3b-f67d-4b1c-9116-f6bb81b29d4f from being treated equivalently to a complete curriculum and would make the source-fidelity limitation in a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b machine-detectable.

Enable mandatory Self-QA and format-specific validation before final status assignment. Require workbook checks for expected sheets, formulas, references, and recalculation; document and presentation checks for required sections, page or slide counts, and rendering; audio checks for format, sample rate, channels, and duration; and notebook checks via clean-kernel execution. Missing Self-QA should be treated as unverified rather than silently accepted. Because all current scores are absent, tune any numerical threshold only after a representative calibration run; initially use hard gates for zero files, explicit statements such as 'required content remains incomplete,' missing required sections, and failed file-open or render tests.

Standardize artifact packaging and model/tool routing. Emit a validated manifest containing only intended final deliverables, normalized paths, MIME types, sizes, checksums, and open-test results; this should catch the malformed-looking links in 4520f882-715a-482d-8e87-1cb3cbdfe975 and c2e8f271-7858-412f-b460-472463ad81d9. Separate final outputs from supporting assets for high-file-count runs such as c7d83f01-2874-4876-b7fd-52582ec99e1a, c6269101-fdc8-4602-b345-eac7597c0c81, and f9f82549-fdde-4462-aff8-e70fba5b8c66. Route computational work to persistent Python environments, Office artifacts through headless open/render validation, and audio through media-probe validation while preserving larger execution budgets for demonstrably complex Finance and Engineering tasks.

## Deliverable Files

- `76418a2c…` (Manufacturing): 1 file(s)
- `87da214f…` (Finance and Insurance): 3 file(s)
- `4520f882…` (Finance and Insurance): 2 file(s)
- `11dcc268…` (Manufacturing): 1 file(s)
- `c44e9b62…` (Government): 3 file(s)
- `4b894ae3…` (Information): 2 file(s)
- `7bbfcfe9…` (Government): 1 file(s)
- `0fad6023…` (Retail Trade): 1 file(s)
- `27e8912c…` (Government): 2 file(s)
- `a4a9195c…` (Manufacturing): 1 file(s)
- `f9f82549…` (Retail Trade): 11 file(s)
- `bb863dd9…` (Wholesale Trade): 1 file(s)
- `83d10b06…` (Professional, Scientific, and Technical Services): 2 file(s)
- `a74ead3b…` (Government): 3 file(s)
- `7d7fc9a7…` (Professional, Scientific, and Technical Services): 1 file(s)
- `c2e8f271…` (Professional, Scientific, and Technical Services): 1 file(s)
- `a73fbc98…` (Government): 2 file(s)
- `c6269101…` (Manufacturing): 45 file(s)
- `c7d83f01…` (Finance and Insurance): 48 file(s)
- `4c18ebae…` (Government): 2 file(s)
- `b5d2e6f1…` (Wholesale Trade): 1 file(s)
- `b3573f20…` (Wholesale Trade): 1 file(s)
- `6dcae3f5…` (Health Care and Social Assistance): 2 file(s)
- `ec591973…` (Wholesale Trade): 1 file(s)
