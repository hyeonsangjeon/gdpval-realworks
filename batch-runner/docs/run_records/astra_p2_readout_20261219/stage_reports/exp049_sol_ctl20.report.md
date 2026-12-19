# Experiment Report: Codex command-line tool against Foundry — GPT-5.6 Sol on the 20-task headroom panel, same-week control

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp049_sol_ctl20` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-5.6-sol |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-19 |
| **Duration** | 148m 40s |
| **Generated At** | 2026-12-19T10:38:03.187857+00:00 |
| 🤗 HF Target | [HyeonSang/exp049_sol_ctl20](https://huggingface.co/datasets/HyeonSang/exp049_sol_ctl20) |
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
| Failed tasks | 0 ($0.0000) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `d90c6bf35449…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This experiment ran the Codex command-line tool against Foundry using gpt-5.6-sol on the 20-task headroom panel. All 20 tasks completed successfully, yielding a 100% task completion rate, with no execution errors and no retries.

Self-QA confidence scores were not produced by any task, so self-assessed confidence and LLM-evaluated quality cannot be summarized or compared. The absent values are unmeasured, not zero-valued outcomes.

Mean latency was 445,979 ms per task, approximately 7.4 minutes. Successful task status confirms execution completion, but no separate deliverable-file validation metrics were supplied; file correctness, completeness, and formatting quality therefore cannot be independently assessed from this summary.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 20 |
| Success | 20 (100.0%) |
| Errors | 0 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 445,979ms |
| Max Latency | 991,615ms |
| Total LLM Time | 8919s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 16 |
| Successfully generated | 16 (100.0%) |
| Failed (empty outputs preserved) | 0 |

## Quality Analysis

There is no Self-QA score distribution: the mean, minimum, and maximum are all absent because no task generated a Self-QA measurement. Consequently, no quality variance, outliers, sector differences in LLM-evaluated quality, or relationship between latency and self-assessed confidence can be established.

Sector completion was uniformly successful. Average latency varied substantially, from 287,371 ms in Health Care and Social Assistance to 629,004 ms in Finance and Insurance. Professional, Scientific, and Technical Services (538,411 ms), Retail Trade (518,912 ms), and Government (503,869 ms) were also above the overall average, while Information (304,294 ms) and Wholesale Trade (317,781 ms) were among the faster sectors.

No occupation-level breakdown was provided, so occupation-specific execution or latency patterns cannot be evaluated. Likewise, because every sector lacks Self-QA measurements, the latency differences cannot be interpreted as evidence of higher or lower output quality. Task success supports reliable completion across sectors, but detailed deliverable-file quality remains unmeasured.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 3 | 3 | 100.0% | - | 629,004ms |
| Government | 2 | 2 | 100.0% | - | 503,869ms |
| Health Care and Social Assistance | 2 | 2 | 100.0% | - | 287,371ms |
| Information | 2 | 2 | 100.0% | - | 304,294ms |
| Manufacturing | 3 | 3 | 100.0% | - | 447,511ms |
| Professional, Scientific, and Technical  | 2 | 2 | 100.0% | - | 538,411ms |
| Real Estate and Rental and Leasing | 1 | 1 | 100.0% | - | 430,970ms |
| Retail Trade | 2 | 2 | 100.0% | - | 518,912ms |
| Wholesale Trade | 3 | 3 | 100.0% | - | 317,781ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `b7a5912e…` | Real Estate and Rental | Counter and Rental | ✅ success | - | 1 | - | 430970ms |
| 2 | `1752cb53…` | Manufacturing | First-Line Supervi | ✅ success | - | 1 | - | 280040ms |
| 3 | `a46d5cd2…` | Retail Trade | Private Detectives | ✅ success | - | 1 | - | 527005ms |
| 4 | `90edba97…` | Health Care and Social | Registered Nurses | ✅ success | - | 2 | - | 411695ms |
| 5 | `be830ca0…` | Manufacturing | Industrial Enginee | ✅ success | - | 3 | - | 600737ms |
| 6 | `b1a79ce1…` | Information | Producers and Dire | ✅ success | - | 2 | - | 246459ms |
| 7 | `76d10872…` | Government | Child, Family, and | ✅ success | - | 1 | - | 335661ms |
| 8 | `0ec25916…` | Health Care and Social | Registered Nurses | ✅ success | - | 2 | - | 163047ms |
| 9 | `46b34f78…` | Finance and Insurance | Financial and Inve | ✅ success | - | 1 | - | 991615ms |
| 10 | `ce864f41…` | Professional, Scientif | Project Management | ✅ success | - | 2 | - | 437801ms |
| 11 | `b39a5aa7…` | Finance and Insurance | Financial Managers | ✅ success | - | 1 | - | 601474ms |
| 12 | `ab81b076…` | Wholesale Trade | Sales Representati | ✅ success | - | 2 | - | 250053ms |
| 13 | `bf68f2ad…` | Manufacturing | First-Line Supervi | ✅ success | - | 2 | - | 461757ms |
| 14 | `4de6a529…` | Finance and Insurance | Securities, Commod | ✅ success | - | 2 | - | 293923ms |
| 15 | `6a900a40…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 300709ms |
| 16 | `6974adea…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 362128ms |
| 17 | `ee09d943…` | Professional, Scientif | Accountants and Au | ✅ success | - | 1 | - | 639021ms |
| 18 | `045aba2e…` | Retail Trade | Pharmacists | ✅ success | - | 3 | - | 510818ms |
| 19 | `575f8679…` | Government | Child, Family, and | ✅ success | - | 1 | - | 672078ms |
| 20 | `19403010…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 402580ms |

## Recommendations

Make the QA stage mandatory and independently observable. Add an explicit qa_status such as assessed, unassessed, or failed, require a populated checklist and score when assessment runs, and prevent null values from being interpreted as passes. Gate release on basic artifact checks: existence, nonzero size, successful parsing, and expected file type. Add spreadsheet formula-error and reconciliation checks for b39a5aa7-cd1b-47ad-b249-90afd22f8f21 and ee09d943-5a11-430a-b7a2-971b4e9b01b5; PDF page-count, text-extraction, and render checks for a46d5cd2-55fe-48fa-a4c6-6aaf6b9991b5 and 045aba2e-4093-42aa-ab7f-159cc538278c; and slide-count and render checks for be830ca0-b352-4658-a5bd-57139d6780ba. Preserve execution success and QA status as separate fields.

Strengthen prompts with a task-derived acceptance checklist and require tool-generated validation evidence rather than relying on completion prose. For long documents such as 46b34f78-6c06-4416-87e2-77b6d8b20ce9 and 575f8679-b4c1-47a2-8e96-d570d4ed9269, require an outline, requirement-to-section mapping, source manifest, and final page or appendix audit. For spreadsheet tasks such as 90edba97-74f0-425a-8ff6-8b93182eb7cb, b39a5aa7-cd1b-47ad-b249-90afd22f8f21, and 19403010-3e5c-494e-a6d3-13594e99f6af, require explicit checks for formulas, totals, dates, missing records, and visible error values. Save intermediate checkpoints before rendering or conversion so a late validation failure can be repaired without regenerating the entire artifact.

In model and runtime configuration, route by estimated artifact complexity rather than sector. Use page or slide count, number of requirements, appendices, research burden, formula density, and output formats to select reasoning budget, context allowance, and timeout. High-complexity work resembling 46b34f78-6c06-4416-87e2-77b6d8b20ce9 or 575f8679-b4c1-47a2-8e96-d570d4ed9269 should receive a wall-time envelope above the observed 16.5-minute maximum, such as approximately 20 minutes where resource policy permits, plus stage-level heartbeat telemetry. Add one bounded repair attempt driven by verifier feedback for recoverable artifact defects, but do not rerun generation merely because QA telemetry is missing. Since every retried flag was false, exercise the retry and checkpoint path in controlled canary tasks before relying on it.

Do not set or tune a numerical Self-QA threshold from this panel because it contains no score distribution. First run QA in shadow mode, retain objective verifier outcomes, and perform stratified human audits across formats and complexity levels; then choose format-specific thresholds using measured false-accept and false-reject rates. Until that calibration exists, treat null as unassessed and block any quality-certified release when required checks are absent. Monitor median and tail latency by complexity class, not only by sector, and alert on tasks exceeding roughly twice their class median so outliers such as 46b34f78-6c06-4416-87e2-77b6d8b20ce9 can be inspected without incorrectly labeling slower work as lower quality.

## Deliverable Files

- `b7a5912e…` (Real Estate and Rental and Leasing): 1 file(s)
- `1752cb53…` (Manufacturing): 1 file(s)
- `a46d5cd2…` (Retail Trade): 1 file(s)
- `90edba97…` (Health Care and Social Assistance): 2 file(s)
- `be830ca0…` (Manufacturing): 3 file(s)
- `b1a79ce1…` (Information): 2 file(s)
- `76d10872…` (Government): 1 file(s)
- `0ec25916…` (Health Care and Social Assistance): 2 file(s)
- `46b34f78…` (Finance and Insurance): 1 file(s)
- `ce864f41…` (Professional, Scientific, and Technical Services): 2 file(s)
- `b39a5aa7…` (Finance and Insurance): 1 file(s)
- `ab81b076…` (Wholesale Trade): 2 file(s)
- `bf68f2ad…` (Manufacturing): 2 file(s)
- `4de6a529…` (Finance and Insurance): 2 file(s)
- `6a900a40…` (Wholesale Trade): 1 file(s)
- `6974adea…` (Information): 1 file(s)
- `ee09d943…` (Professional, Scientific, and Technical Services): 1 file(s)
- `045aba2e…` (Retail Trade): 3 file(s)
- `575f8679…` (Government): 1 file(s)
- `19403010…` (Wholesale Trade): 1 file(s)
