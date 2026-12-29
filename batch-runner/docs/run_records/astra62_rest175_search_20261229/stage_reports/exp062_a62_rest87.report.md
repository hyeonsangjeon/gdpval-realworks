# Experiment Report: Codex command-line tool against Foundry: gpt-6.2-astra on the last 87 of the other 175 tasks

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp062_a62_rest87` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6.2-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-28 |
| **Duration** | 1051m 24s |
| **Generated At** | 2026-12-29T11:34:16.410888+00:00 |
| 🤗 HF Target | [HyeonSang/exp062_a62_rest87](https://huggingface.co/datasets/HyeonSang/exp062_a62_rest87) |
| 📊 Self-Report | Prepared locally; Step 7 upload requested but not verified by this report |
| 📊 Grading | ⏳ Awaiting external grading |

## Problem-Solving Cost

> Usage-based estimate, not an Azure invoice amount.

| Metric | Value |
|--------|-------|
| Coverage | 87 / 87 tasks (100.0%) |
| Priced | 0 / 87 receipts |
| Receipt status | partial — the figures below are a floor |
| Recorded so far | no record |
| Average per task | no record |
| Median | no record |
| P95 | no record |
| Max | no record |
| Per successful deliverable | no record |
| Failed tasks | 3 (no record) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `1f44ef54f8b5…`)

## Execution Summary *(Self-Assessed, Pre-Grading)*

> **Note:** This summary is based on the LLM's self-assessed confidence scores (Self-QA) during task execution — not on external grading results. Actual grading scores are not yet available.

This run evaluated gpt-6.2-astra through the Codex command-line tool on 87 tasks using the Foundry deployment. It completed 84 tasks successfully, for a 96.6% task completion rate, with three execution errors and no retries.

Six sectors achieved complete execution success: Finance and Insurance, Health Care and Social Assistance, Manufacturing, Professional, Scientific, and Technical Services, Retail Trade, and Wholesale Trade. Government, Information, and Real Estate and Rental and Leasing each had one unsuccessful task.

No task produced a Self-QA score, including the 84 successful tasks. Consequently, average self-assessed confidence, score range, and LLM-evaluated quality are absent rather than low. Execution success confirms workflow completion for most tasks, but deliverable-file content and completeness cannot be assessed from the reported metrics.

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 87 |
| Success | 84 (96.6%) |
| Errors | 3 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 666,383ms |
| Max Latency | 1,655,711ms |
| Total LLM Time | 57975s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 76 |
| Successfully generated | 73 (96.1%) |
| Failed (empty outputs preserved) | 3 |

## Quality Analysis

There is no Self-QA score distribution to analyze: no mean, minimum, maximum, or task-level confidence values were recorded. Accordingly, the run does not support comparisons of LLM-evaluated quality among sectors or between successful and unsuccessful tasks.

Sector completion was consistently high. Government completed 3/4 tasks, Information 7/8, and Real Estate and Rental and Leasing 14/15; every other sector completed all assigned tasks. Each imperfect sector contributed exactly one of the three errors, while Health Care and Social Assistance had the largest fully successful workload at 18/18.

Average latency was 666,383 ms per task. Manufacturing had the highest sector average at 1,113,574 ms despite completing 3/3 tasks, while Government had the lowest at 491,107 ms despite one error. Fully successful sectors spanned averages from 545,376 ms in Retail Trade to 1,113,574 ms in Manufacturing, so the aggregate figures show no clear relationship between latency and completion; quality correlation cannot be tested without Self-QA values.

No occupation-level breakdown or file-level validation results were provided, so occupation-specific behavior and deliverable generation quality cannot be characterized beyond execution status. The absence of retries also means the three failed tasks remained unresolved within this run.

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 9 | 9 | 100.0% | - | 660,390ms |
| Government | 4 | 3 | 75.0% | - | 491,107ms |
| Health Care and Social Assistance | 18 | 18 | 100.0% | - | 712,229ms |
| Information | 8 | 7 | 87.5% | - | 572,520ms |
| Manufacturing | 3 | 3 | 100.0% | - | 1,113,574ms |
| Professional, Scientific, and Technical  | 9 | 9 | 100.0% | - | 743,313ms |
| Real Estate and Rental and Leasing | 15 | 14 | 93.3% | - | 647,010ms |
| Retail Trade | 7 | 7 | 100.0% | - | 545,376ms |
| Wholesale Trade | 14 | 14 | 100.0% | - | 650,981ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `5a2d70da…` | Manufacturing | Mechanical Enginee | ✅ success | - | 2 | - | 1109900ms |
| 2 | `74d6e8b0…` | Health Care and Social | Medical and Health | ✅ success | - | 1 | - | 1167444ms |
| 3 | `81db15ff…` | Health Care and Social | Medical and Health | ✅ success | - | 1 | - | 1277949ms |
| 4 | `61b0946a…` | Health Care and Social | Medical and Health | ✅ success | - | 1 | - | 662911ms |
| 5 | `61e7b9c6…` | Health Care and Social | Medical and Health | ✅ success | - | 1 | - | 1592522ms |
| 6 | `c9bf9801…` | Health Care and Social | Medical and Health | ✅ success | - | 6 | - | 520112ms |
| 7 | `f1be6436…` | Health Care and Social | Medical Secretarie | ✅ success | - | 1 | - | 756990ms |
| 8 | `41f6ef59…` | Health Care and Social | Medical Secretarie | ✅ success | - | 2 | - | 330353ms |
| 9 | `a0552909…` | Health Care and Social | Medical Secretarie | ✅ success | - | 6 | - | 445343ms |
| 10 | `6d2c8e55…` | Health Care and Social | Medical Secretarie | ✅ success | - | 11 | - | 562374ms |
| 11 | `4b98ccce…` | Health Care and Social | Medical Secretarie | ✅ success | - | 3 | - | 434595ms |
| 12 | `60221cd0…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 410160ms |
| 13 | `ef8719da…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 666078ms |
| 14 | `3baa0009…` | Information | News Analysts, Rep | ✅ success | - | 2 | - | 472145ms |
| 15 | `5d0feb24…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 477851ms |
| 16 | `1a78e076…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 1 | - | 1148744ms |
| 17 | `1b9ec237…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 1 | - | 512920ms |
| 18 | `0112fc9b…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 2 | - | 405124ms |
| 19 | `772e7524…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 1 | - | 332629ms |
| 20 | `e6429658…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 2 | - | 392464ms |
| 21 | `f841ddcf…` | Wholesale Trade | Order Clerks | ✅ success | - | 1 | - | 292673ms |
| 22 | `47ef842d…` | Wholesale Trade | Order Clerks | ✅ success | - | 1 | - | 512313ms |
| 23 | `1137e2bb…` | Wholesale Trade | Order Clerks | ✅ success | - | 2 | - | 430299ms |
| 24 | `c3525d4d…` | Wholesale Trade | Order Clerks | ✅ success | - | 2 | - | 500216ms |
| 25 | `9a0d8d36…` | Finance and Insurance | Personal Financial | ✅ success | - | 1 | - | 462033ms |
| 26 | `664a42e5…` | Finance and Insurance | Personal Financial | ✅ success | - | 1 | - | 625859ms |
| 27 | `feb5eefc…` | Finance and Insurance | Personal Financial | ✅ success | - | 1 | - | 460002ms |
| 28 | `3600de06…` | Finance and Insurance | Personal Financial | ✅ success | - | 1 | - | 696707ms |
| 29 | `c657103b…` | Finance and Insurance | Personal Financial | ✅ success | - | 2 | - | 664682ms |
| 30 | `ae0c1093…` | Retail Trade | Private Detectives | ✅ success | - | 2 | - | 440691ms |
| 31 | `57b2cdf2…` | Retail Trade | Private Detectives | ✅ success | - | 1 | - | 278923ms |
| 32 | `84322284…` | Retail Trade | Private Detectives | ✅ success | - | 1 | - | 426170ms |
| 33 | `6241e678…` | Information | Producers and Dire | ✅ success | - | 2 | - | 710289ms |
| 34 | `e14e32ba…` | Information | Producers and Dire | ✅ success | - | 2 | - | 1165272ms |
| 35 | `e4f664ea…` | Information | Producers and Dire | ❌ error | - | 0 | - | 79894ms |
| 36 | `a079d38f…` | Information | Producers and Dire | ✅ success | - | 1 | - | 598475ms |
| 37 | `02aa1805…` | Professional, Scientif | Project Management | ✅ success | - | 2 | - | 613352ms |
| 38 | `fd6129bd…` | Professional, Scientif | Project Management | ✅ success | - | 2 | - | 595124ms |
| 39 | `58ac1cc5…` | Professional, Scientif | Project Management | ✅ success | - | 4 | - | 349301ms |
| 40 | `3c19c6d1…` | Professional, Scientif | Project Management | ✅ success | - | 1 | - | 487928ms |
| 41 | `a99d85fc…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 480491ms |
| 42 | `55ddb773…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 466262ms |
| 43 | `1e5a1d7f…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 464414ms |
| 44 | `0419f1c3…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 441114ms |
| 45 | `ed2bc14c…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 343461ms |
| 46 | `46bc7238…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 2 | - | 1527536ms |
| 47 | `2d06bc0a…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 1 | - | 405962ms |
| 48 | `fd3ad420…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 1 | - | 541919ms |
| 49 | `0818571f…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 3 | - | 1261380ms |
| 50 | `6074bba3…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 1 | - | 363513ms |
| 51 | `5ad0c554…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 1 | - | 807099ms |
| 52 | `11593a50…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 2 | - | 1015309ms |
| 53 | `94925f49…` | Real Estate and Rental | Real Estate Sales  | ❌ error | - | 0 | - | 738469ms |
| 54 | `90f37ff3…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 1 | - | 482535ms |
| 55 | `d3d255b2…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 1 | - | 365685ms |
| 56 | `403b9234…` | Government | Recreation Workers | ✅ success | - | 1 | - | 710381ms |
| 57 | `1bff4551…` | Government | Recreation Workers | ❌ error | - | 0 | - | 81675ms |
| 58 | `650adcb1…` | Government | Recreation Workers | ✅ success | - | 1 | - | 352561ms |
| 59 | `01d7e53e…` | Government | Recreation Workers | ✅ success | - | 1 | - | 819809ms |
| 60 | `116e791e…` | Health Care and Social | Registered Nurses | ✅ success | - | 1 | - | 326311ms |
| 61 | `dd724c67…` | Health Care and Social | Registered Nurses | ✅ success | - | 1 | - | 1441818ms |
| 62 | `7151c60a…` | Health Care and Social | Registered Nurses | ✅ success | - | 2 | - | 509523ms |
| 63 | `91060ff0…` | Retail Trade | Pharmacists | ✅ success | - | 1 | - | 632946ms |
| 64 | `8384083a…` | Retail Trade | Pharmacists | ✅ success | - | 1 | - | 630671ms |
| 65 | `f2986c1f…` | Retail Trade | Pharmacists | ✅ success | - | 1 | - | 1166538ms |
| 66 | `ffed32d8…` | Retail Trade | Pharmacists | ✅ success | - | 1 | - | 241694ms |
| 67 | `a69be28f…` | Wholesale Trade | Sales Managers | ✅ success | - | 2 | - | 769515ms |
| 68 | `788d2bc6…` | Wholesale Trade | Sales Managers | ✅ success | - | 1 | - | 970583ms |
| 69 | `74ed1dc7…` | Wholesale Trade | Sales Managers | ✅ success | - | 1 | - | 561696ms |
| 70 | `69a8ef86…` | Wholesale Trade | Sales Managers | ✅ success | - | 2 | - | 520435ms |
| 71 | `d7cfae6f…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 459034ms |
| 72 | `7ed932dd…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 582966ms |
| 73 | `105f8ad0…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 1184466ms |
| 74 | `b57efde3…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 1413596ms |
| 75 | `15d37511…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 423535ms |
| 76 | `fe0d3941…` | Wholesale Trade | Sales Representati | ✅ success | - | 2 | - | 492404ms |
| 77 | `9efbcd35…` | Finance and Insurance | Securities, Commod | ✅ success | - | 1 | - | 933596ms |
| 78 | `1d4672c8…` | Finance and Insurance | Securities, Commod | ✅ success | - | 3 | - | 926234ms |
| 79 | `4c4dc603…` | Finance and Insurance | Securities, Commod | ✅ success | - | 1 | - | 329907ms |
| 80 | `bb499d9c…` | Finance and Insurance | Securities, Commod | ✅ success | - | 1 | - | 844492ms |
| 81 | `5349dd7b…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 1655711ms |
| 82 | `552b7dd0…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 575111ms |
| 83 | `0e386e32…` | Professional, Scientif | Software Developer | ✅ success | - | 37 | - | 1185973ms |
| 84 | `7de33b48…` | Professional, Scientif | Software Developer | ✅ success | - | 6 | - | 1294999ms |
| 85 | `854f3814…` | Professional, Scientif | Software Developer | ✅ success | - | 2 | - | 384427ms |
| 86 | `4122f866…` | Professional, Scientif | Software Developer | ✅ success | - | 1 | - | 748665ms |
| 87 | `2c249e0f…` | Professional, Scientif | Software Developer | ✅ success | - | 2 | - | 1030044ms |

## Failure Analysis

Across all 87 tasks, hard execution failures were sparse at 3/87 and dispersed across three sectors: Information completed 7/8, Real Estate and Rental and Leasing 14/15, and Government 3/4. The affected occupation cohorts were Producers and Directors at 3/4 after e4f664ea-0e5c-4e4e-a0d3-a87a33da947a failed, Real Estate Sales Agents at 4/5 after 94925f49-36bc-42da-b45b-61078d329300 failed, and Recreation Workers at 3/4 after 1bff4551-1d54-4e37-b2e0-d5c3f2ea4a45 failed. Because each cohort had exactly one failure and small sample sizes, this indicates isolated execution failures rather than broad sector degradation. Finance, Health Care, Manufacturing, Professional Services, Retail, and Wholesale completed every assigned task.

Failure timing suggests at least two execution-stage patterns. Tasks e4f664ea-0e5c-4e4e-a0d3-a87a33da947a and 1bff4551-1d54-4e37-b2e0-d5c3f2ea4a45 ended after only 79,894 ms and 81,675 ms, respectively, with no retained files; their successful occupation peers generally ran for 352,561–1,165,272 ms. This is consistent with an early setup, input, or tool-invocation failure. In contrast, 94925f49-36bc-42da-b45b-61078d329300 ran for 738,469 ms, within the 365,685–1,015,309 ms range of successful Real Estate Sales Agent tasks, but still retained no file. That pattern is more consistent with a late-stage tool, export, or artifact-persistence failure, although the generic TaskExecutionError records do not identify the actual stage.

Several nominally successful tasks show a separate partial-completion risk caused by unavailable or invalid external data. Task 02aa1805-c658-4069-8a6a-02dec146063a reported that its recommendation remained pending and its candidate tab was empty because the Illinois EPA source was unreachable. Task 1d4672c8-b0a7-488f-905f-9ab4e25a19f7 left all 36 correlations unmeasured because MSCI data was unavailable. Task 0818571f-5ff7-4d39-9d2c-ced5ae44299e could not verify that any identified property was actively for sale or met the criteria, while 11593a50-734d-4449-b5b4-f8986a133fd8 could not verify tour candidates because the supplied records were inconsistent and OneKey MLS was unreachable. These tasks produced files and were marked successful, so execution status alone does not distinguish complete deliverables from blocked or provisional ones.

There were no retried-but-not-improved tasks because every one of the 87 records has retried set to false; consequently, the three hard failures remained unresolved and retry effectiveness cannot be measured. Self-QA is also absent for all 87 tasks, with null scores and empty issue fields, so no low-Self-QA pattern or threshold effect can be analyzed. Successful outputs ranged from one file to 37 files and included spreadsheets, documents, presentations, PDFs, and software archives; for example, 0e386e32-df20-4d1f-b536-7159bc409ad5 produced 37 files successfully, and 5349dd7b-bf0a-4544-9a17-75b7013767e6 succeeded after 1,655,711 ms. Thus neither high file count nor long runtime shows a positive association with failure, and the missing diagnostics prevent attribution to a particular deliverable format.

## Recommendations

Implement stage-aware automatic retries for task_execution_error rather than a single global policy. Early zero-artifact failures such as e4f664ea-0e5c-4e4e-a0d3-a87a33da947a and 1bff4551-1d54-4e37-b2e0-d5c3f2ea4a45 should receive one or two retries in a fresh workspace with bounded exponential backoff. A long-running failure such as 94925f49-36bc-42da-b45b-61078d329300 should preserve intermediate state and resume from the latest completed stage, especially artifact rendering or export, rather than rerunning the entire task. Record the failed stage, last tool call, exit code, stderr, timeout source, and whether any temporary artifact existed. Avoid a blanket timeout increase because substantially longer tasks completed successfully.

Add execution-environment preflight checks for both data dependencies and artifact tooling. Before starting, verify required attachments, input schemas, network access, authentication, and endpoint availability; provide sanctioned cached snapshots or approved fallback sources for dependencies such as Illinois EPA, Crexi or LoopNet, OneKey MLS, and MSCI. Validate implausible or missing source fields before expensive work begins, which would have surfaced the address and list-date problems in 11593a50-734d-4449-b5b4-f8986a133fd8. Also verify office converters, browser tooling, disk capacity, and output permissions, then atomically persist an artifact manifest containing file path, MIME type, size, and checksum to reduce late-stage file loss.

Strengthen prompts with an explicit completion contract. Each task should enumerate mandatory outputs, required data fields, approved source fallbacks, and a final checklist, and the model should return a structured state of complete, partial, or blocked. A task should not be reported as fully complete when a mandatory candidate table is empty, all requested calculations remain unmeasured, or key records are unverified. This would correctly distinguish the limitations in 02aa1805-c658-4069-8a6a-02dec146063a, 1d4672c8-b0a7-488f-905f-9ab4e25a19f7, 0818571f-5ff7-4d39-9d2c-ced5ae44299e, and 11593a50-734d-4449-b5b4-f8986a133fd8. Require the final response to identify unresolved requirements and link each claimed result to its source or generated artifact.

Repair Self-QA invocation and persistence before tuning a numeric Self-QA cutoff. Set an operational target of Self-QA coverage for every terminal task, and treat a null score as a telemetry or review condition rather than as either a pass or a low score. Use two preliminary gates: mechanical validation that required artifacts exist and parse or render correctly, followed by semantic validation against the task checklist. XLSX files should be opened and checked for required sheets, rows, and formulas; DOCX, PPTX, and PDF files should be rendered and checked for expected sections or page counts; ZIP or code outputs should receive integrity, build, and test checks. After non-null Self-QA data has been collected consistently, calibrate separate thresholds by deliverable type and route below-threshold, blocked, or incomplete outputs to retry or review.

## Deliverable Files

- `5a2d70da…` (Manufacturing): 2 file(s)
- `74d6e8b0…` (Health Care and Social Assistance): 1 file(s)
- `81db15ff…` (Health Care and Social Assistance): 1 file(s)
- `61b0946a…` (Health Care and Social Assistance): 1 file(s)
- `61e7b9c6…` (Health Care and Social Assistance): 1 file(s)
- `c9bf9801…` (Health Care and Social Assistance): 6 file(s)
- `f1be6436…` (Health Care and Social Assistance): 1 file(s)
- `41f6ef59…` (Health Care and Social Assistance): 2 file(s)
- `a0552909…` (Health Care and Social Assistance): 6 file(s)
- `6d2c8e55…` (Health Care and Social Assistance): 11 file(s)
- `4b98ccce…` (Health Care and Social Assistance): 3 file(s)
- `60221cd0…` (Information): 1 file(s)
- `ef8719da…` (Information): 1 file(s)
- `3baa0009…` (Information): 2 file(s)
- `5d0feb24…` (Information): 1 file(s)
- `1a78e076…` (Health Care and Social Assistance): 1 file(s)
- `1b9ec237…` (Health Care and Social Assistance): 1 file(s)
- `0112fc9b…` (Health Care and Social Assistance): 2 file(s)
- `772e7524…` (Health Care and Social Assistance): 1 file(s)
- `e6429658…` (Health Care and Social Assistance): 2 file(s)
- `f841ddcf…` (Wholesale Trade): 1 file(s)
- `47ef842d…` (Wholesale Trade): 1 file(s)
- `1137e2bb…` (Wholesale Trade): 2 file(s)
- `c3525d4d…` (Wholesale Trade): 2 file(s)
- `9a0d8d36…` (Finance and Insurance): 1 file(s)
- `664a42e5…` (Finance and Insurance): 1 file(s)
- `feb5eefc…` (Finance and Insurance): 1 file(s)
- `3600de06…` (Finance and Insurance): 1 file(s)
- `c657103b…` (Finance and Insurance): 2 file(s)
- `ae0c1093…` (Retail Trade): 2 file(s)
- `57b2cdf2…` (Retail Trade): 1 file(s)
- `84322284…` (Retail Trade): 1 file(s)
- `6241e678…` (Information): 2 file(s)
- `e14e32ba…` (Information): 2 file(s)
- `a079d38f…` (Information): 1 file(s)
- `02aa1805…` (Professional, Scientific, and Technical Services): 2 file(s)
- `fd6129bd…` (Professional, Scientific, and Technical Services): 2 file(s)
- `58ac1cc5…` (Professional, Scientific, and Technical Services): 4 file(s)
- `3c19c6d1…` (Professional, Scientific, and Technical Services): 1 file(s)
- `a99d85fc…` (Real Estate and Rental and Leasing): 1 file(s)
- `55ddb773…` (Real Estate and Rental and Leasing): 1 file(s)
- `1e5a1d7f…` (Real Estate and Rental and Leasing): 1 file(s)
- `0419f1c3…` (Real Estate and Rental and Leasing): 1 file(s)
- `ed2bc14c…` (Real Estate and Rental and Leasing): 1 file(s)
- `46bc7238…` (Real Estate and Rental and Leasing): 2 file(s)
- `2d06bc0a…` (Real Estate and Rental and Leasing): 1 file(s)
- `fd3ad420…` (Real Estate and Rental and Leasing): 1 file(s)
- `0818571f…` (Real Estate and Rental and Leasing): 3 file(s)
- `6074bba3…` (Real Estate and Rental and Leasing): 1 file(s)
- `5ad0c554…` (Real Estate and Rental and Leasing): 1 file(s)
- `11593a50…` (Real Estate and Rental and Leasing): 2 file(s)
- `90f37ff3…` (Real Estate and Rental and Leasing): 1 file(s)
- `d3d255b2…` (Real Estate and Rental and Leasing): 1 file(s)
- `403b9234…` (Government): 1 file(s)
- `650adcb1…` (Government): 1 file(s)
- `01d7e53e…` (Government): 1 file(s)
- `116e791e…` (Health Care and Social Assistance): 1 file(s)
- `dd724c67…` (Health Care and Social Assistance): 1 file(s)
- `7151c60a…` (Health Care and Social Assistance): 2 file(s)
- `91060ff0…` (Retail Trade): 1 file(s)
- `8384083a…` (Retail Trade): 1 file(s)
- `f2986c1f…` (Retail Trade): 1 file(s)
- `ffed32d8…` (Retail Trade): 1 file(s)
- `a69be28f…` (Wholesale Trade): 2 file(s)
- `788d2bc6…` (Wholesale Trade): 1 file(s)
- `74ed1dc7…` (Wholesale Trade): 1 file(s)
- `69a8ef86…` (Wholesale Trade): 2 file(s)
- `d7cfae6f…` (Wholesale Trade): 1 file(s)
- `7ed932dd…` (Wholesale Trade): 1 file(s)
- `105f8ad0…` (Wholesale Trade): 1 file(s)
- `b57efde3…` (Wholesale Trade): 1 file(s)
- `15d37511…` (Wholesale Trade): 1 file(s)
- `fe0d3941…` (Wholesale Trade): 2 file(s)
- `9efbcd35…` (Finance and Insurance): 1 file(s)
- `1d4672c8…` (Finance and Insurance): 3 file(s)
- `4c4dc603…` (Finance and Insurance): 1 file(s)
- `bb499d9c…` (Finance and Insurance): 1 file(s)
- `5349dd7b…` (Manufacturing): 1 file(s)
- `552b7dd0…` (Manufacturing): 1 file(s)
- `0e386e32…` (Professional, Scientific, and Technical Services): 37 file(s)
- `7de33b48…` (Professional, Scientific, and Technical Services): 6 file(s)
- `854f3814…` (Professional, Scientific, and Technical Services): 2 file(s)
- `4122f866…` (Professional, Scientific, and Technical Services): 1 file(s)
- `2c249e0f…` (Professional, Scientific, and Technical Services): 2 file(s)
