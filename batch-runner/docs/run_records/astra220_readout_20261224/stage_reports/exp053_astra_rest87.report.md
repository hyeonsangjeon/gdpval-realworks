# Experiment Report: Codex command-line tool against Foundry — gpt-6-astra on the last 87 of the 175 tasks it has not solved

| Field | Value |
|-------|-------|
| **Experiment ID** | `exp053_astra_rest87` |
| **Condition** | Codex command-line tool, Foundry deployment |
| **Model** | gpt-6-astra |
| **Execution Mode** | codex_foundry |
| **Date** | 2026-12-22 |
| **Duration** | 970m 7s |
| **Generated At** | 2026-12-22T22:50:06.640308+00:00 |
| 🤗 HF Target | [HyeonSang/exp053_astra_rest87](https://huggingface.co/datasets/HyeonSang/exp053_astra_rest87) |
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
| Failed tasks | 5 (no record) |
| Not priced | call_reachability_unknown, price_missing, usage_partial |

- 🧾 Cost ledger: `cost_ledger.jsonl` (sha256 `c7a12ed48f64…`)

## Key Metrics

| Metric | Value |
|--------|-------|
| Total Tasks | 87 |
| Success | 82 (94.3%) |
| Errors | 5 |
| Retried Tasks | 0 |
| Avg QA Score | - |
| Min QA Score | - |
| Max QA Score | - |
| Avg Latency | 623,920ms |
| Max Latency | 1,800,977ms |
| Total LLM Time | 54281s |

## File Generation

| Metric | Value |
|--------|-------|
| Tasks requiring files | 76 |
| Successfully generated | 73 (96.1%) |
| Failed (empty outputs preserved) | 3 |

## Sector Breakdown

| Sector | Tasks | Success | Success% | Avg QA | Avg Latency |
|--------|-------|---------|----------|--------|-------------|
| Finance and Insurance | 9 | 9 | 100.0% | - | 764,398ms |
| Government | 4 | 3 | 75.0% | - | 489,376ms |
| Health Care and Social Assistance | 18 | 17 | 94.4% | - | 647,506ms |
| Information | 8 | 6 | 75.0% | - | 639,171ms |
| Manufacturing | 3 | 3 | 100.0% | - | 969,579ms |
| Professional, Scientific, and Technical  | 9 | 8 | 88.9% | - | 817,320ms |
| Real Estate and Rental and Leasing | 15 | 15 | 100.0% | - | 435,027ms |
| Retail Trade | 7 | 7 | 100.0% | - | 421,257ms |
| Wholesale Trade | 14 | 14 | 100.0% | - | 638,332ms |

## Task Results

| # | Task ID | Sector | Occupation | Status | Retry | Files | QA Score | Latency |
|---|---------|--------|------------|--------|-------|-------|----------|---------|
| 1 | `5a2d70da…` | Manufacturing | Mechanical Enginee | ✅ success | - | 2 | - | 1423455ms |
| 2 | `74d6e8b0…` | Health Care and Social | Medical and Health | ✅ success | - | 27 | - | 1194946ms |
| 3 | `81db15ff…` | Health Care and Social | Medical and Health | ✅ success | - | 1 | - | 807441ms |
| 4 | `61b0946a…` | Health Care and Social | Medical and Health | ✅ success | - | 12 | - | 698082ms |
| 5 | `61e7b9c6…` | Health Care and Social | Medical and Health | ✅ success | - | 1 | - | 1080636ms |
| 6 | `c9bf9801…` | Health Care and Social | Medical and Health | ✅ success | - | 7 | - | 647101ms |
| 7 | `f1be6436…` | Health Care and Social | Medical Secretarie | ✅ success | - | 44 | - | 573516ms |
| 8 | `41f6ef59…` | Health Care and Social | Medical Secretarie | ✅ success | - | 2 | - | 526867ms |
| 9 | `a0552909…` | Health Care and Social | Medical Secretarie | ✅ success | - | 6 | - | 364314ms |
| 10 | `6d2c8e55…` | Health Care and Social | Medical Secretarie | ❌ error | - | 0 | - | 619099ms |
| 11 | `4b98ccce…` | Health Care and Social | Medical Secretarie | ✅ success | - | 3 | - | 527543ms |
| 12 | `60221cd0…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 179828ms |
| 13 | `ef8719da…` | Information | News Analysts, Rep | ❌ error | - | 0 | - | 1800977ms |
| 14 | `3baa0009…` | Information | News Analysts, Rep | ✅ success | - | 3 | - | 364892ms |
| 15 | `5d0feb24…` | Information | News Analysts, Rep | ✅ success | - | 1 | - | 554106ms |
| 16 | `1a78e076…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 1 | - | 1020696ms |
| 17 | `1b9ec237…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 2 | - | 974203ms |
| 18 | `0112fc9b…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 2 | - | 231787ms |
| 19 | `772e7524…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 2 | - | 230784ms |
| 20 | `e6429658…` | Health Care and Social | Nurse Practitioner | ✅ success | - | 3 | - | 538482ms |
| 21 | `f841ddcf…` | Wholesale Trade | Order Clerks | ✅ success | - | 1 | - | 406301ms |
| 22 | `47ef842d…` | Wholesale Trade | Order Clerks | ✅ success | - | 1 | - | 721287ms |
| 23 | `1137e2bb…` | Wholesale Trade | Order Clerks | ✅ success | - | 2 | - | 510572ms |
| 24 | `c3525d4d…` | Wholesale Trade | Order Clerks | ✅ success | - | 2 | - | 527564ms |
| 25 | `9a0d8d36…` | Finance and Insurance | Personal Financial | ✅ success | - | 2 | - | 721819ms |
| 26 | `664a42e5…` | Finance and Insurance | Personal Financial | ✅ success | - | 2 | - | 747085ms |
| 27 | `feb5eefc…` | Finance and Insurance | Personal Financial | ✅ success | - | 1 | - | 575731ms |
| 28 | `3600de06…` | Finance and Insurance | Personal Financial | ✅ success | - | 3 | - | 808081ms |
| 29 | `c657103b…` | Finance and Insurance | Personal Financial | ✅ success | - | 16 | - | 1514301ms |
| 30 | `ae0c1093…` | Retail Trade | Private Detectives | ✅ success | - | 2 | - | 341329ms |
| 31 | `57b2cdf2…` | Retail Trade | Private Detectives | ✅ success | - | 1 | - | 247887ms |
| 32 | `84322284…` | Retail Trade | Private Detectives | ✅ success | - | 1 | - | 520057ms |
| 33 | `6241e678…` | Information | Producers and Dire | ✅ success | - | 3 | - | 787901ms |
| 34 | `e14e32ba…` | Information | Producers and Dire | ✅ success | - | 1 | - | 480280ms |
| 35 | `e4f664ea…` | Information | Producers and Dire | ❌ error | - | 0 | - | 99089ms |
| 36 | `a079d38f…` | Information | Producers and Dire | ✅ success | - | 1 | - | 846297ms |
| 37 | `02aa1805…` | Professional, Scientif | Project Management | ✅ success | - | 9 | - | 572582ms |
| 38 | `fd6129bd…` | Professional, Scientif | Project Management | ✅ success | - | 5 | - | 844347ms |
| 39 | `58ac1cc5…` | Professional, Scientif | Project Management | ✅ success | - | 4 | - | 655173ms |
| 40 | `3c19c6d1…` | Professional, Scientif | Project Management | ✅ success | - | 2 | - | 525550ms |
| 41 | `a99d85fc…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 701309ms |
| 42 | `55ddb773…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 254724ms |
| 43 | `1e5a1d7f…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 575171ms |
| 44 | `0419f1c3…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 469368ms |
| 45 | `ed2bc14c…` | Real Estate and Rental | Property, Real Est | ✅ success | - | 1 | - | 528872ms |
| 46 | `46bc7238…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 9 | - | 631227ms |
| 47 | `2d06bc0a…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 1 | - | 308377ms |
| 48 | `fd3ad420…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 1 | - | 225358ms |
| 49 | `0818571f…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 6 | - | 659528ms |
| 50 | `6074bba3…` | Real Estate and Rental | Real Estate Broker | ✅ success | - | 2 | - | 455652ms |
| 51 | `5ad0c554…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 3 | - | 527580ms |
| 52 | `11593a50…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 34 | - | 352693ms |
| 53 | `94925f49…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 11 | - | 314363ms |
| 54 | `90f37ff3…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 1 | - | 265601ms |
| 55 | `d3d255b2…` | Real Estate and Rental | Real Estate Sales  | ✅ success | - | 1 | - | 255586ms |
| 56 | `403b9234…` | Government | Recreation Workers | ✅ success | - | 2 | - | 547243ms |
| 57 | `1bff4551…` | Government | Recreation Workers | ❌ error | - | 0 | - | 76521ms |
| 58 | `650adcb1…` | Government | Recreation Workers | ✅ success | - | 1 | - | 528929ms |
| 59 | `01d7e53e…` | Government | Recreation Workers | ✅ success | - | 2 | - | 804810ms |
| 60 | `116e791e…` | Health Care and Social | Registered Nurses | ✅ success | - | 1 | - | 223151ms |
| 61 | `dd724c67…` | Health Care and Social | Registered Nurses | ✅ success | - | 2 | - | 803416ms |
| 62 | `7151c60a…` | Health Care and Social | Registered Nurses | ✅ success | - | 2 | - | 593037ms |
| 63 | `91060ff0…` | Retail Trade | Pharmacists | ✅ success | - | 7 | - | 641929ms |
| 64 | `8384083a…` | Retail Trade | Pharmacists | ✅ success | - | 1 | - | 442457ms |
| 65 | `f2986c1f…` | Retail Trade | Pharmacists | ✅ success | - | 1 | - | 529787ms |
| 66 | `ffed32d8…` | Retail Trade | Pharmacists | ✅ success | - | 1 | - | 225352ms |
| 67 | `a69be28f…` | Wholesale Trade | Sales Managers | ✅ success | - | 24 | - | 596534ms |
| 68 | `788d2bc6…` | Wholesale Trade | Sales Managers | ✅ success | - | 50 | - | 685396ms |
| 69 | `74ed1dc7…` | Wholesale Trade | Sales Managers | ✅ success | - | 1 | - | 615050ms |
| 70 | `69a8ef86…` | Wholesale Trade | Sales Managers | ✅ success | - | 2 | - | 710579ms |
| 71 | `d7cfae6f…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 631946ms |
| 72 | `7ed932dd…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 708062ms |
| 73 | `105f8ad0…` | Wholesale Trade | Sales Representati | ✅ success | - | 12 | - | 925223ms |
| 74 | `b57efde3…` | Wholesale Trade | Sales Representati | ✅ success | - | 7 | - | 916537ms |
| 75 | `15d37511…` | Wholesale Trade | Sales Representati | ✅ success | - | 1 | - | 400360ms |
| 76 | `fe0d3941…` | Wholesale Trade | Sales Representati | ✅ success | - | 2 | - | 581236ms |
| 77 | `9efbcd35…` | Finance and Insurance | Securities, Commod | ✅ success | - | 11 | - | 459906ms |
| 78 | `1d4672c8…` | Finance and Insurance | Securities, Commod | ✅ success | - | 8 | - | 645561ms |
| 79 | `4c4dc603…` | Finance and Insurance | Securities, Commod | ✅ success | - | 1 | - | 274612ms |
| 80 | `bb499d9c…` | Finance and Insurance | Securities, Commod | ✅ success | - | 2 | - | 1132487ms |
| 81 | `5349dd7b…` | Manufacturing | Shipping, Receivin | ✅ success | - | 1 | - | 807074ms |
| 82 | `552b7dd0…` | Manufacturing | Shipping, Receivin | ✅ success | - | 19 | - | 678210ms |
| 83 | `0e386e32…` | Professional, Scientif | Software Developer | ❌ error | - | 0 | - | 1800924ms |
| 84 | `7de33b48…` | Professional, Scientif | Software Developer | ✅ success | - | 8 | - | 860106ms |
| 85 | `854f3814…` | Professional, Scientif | Software Developer | ✅ success | - | 3 | - | 394951ms |
| 86 | `4122f866…` | Professional, Scientif | Software Developer | ✅ success | - | 9 | - | 786501ms |
| 87 | `2c249e0f…` | Professional, Scientif | Software Developer | ✅ success | - | 2 | - | 915747ms |

## Deliverable Files

- `5a2d70da…` (Manufacturing): 2 file(s)
- `74d6e8b0…` (Health Care and Social Assistance): 27 file(s)
- `81db15ff…` (Health Care and Social Assistance): 1 file(s)
- `61b0946a…` (Health Care and Social Assistance): 12 file(s)
- `61e7b9c6…` (Health Care and Social Assistance): 1 file(s)
- `c9bf9801…` (Health Care and Social Assistance): 7 file(s)
- `f1be6436…` (Health Care and Social Assistance): 44 file(s)
- `41f6ef59…` (Health Care and Social Assistance): 2 file(s)
- `a0552909…` (Health Care and Social Assistance): 6 file(s)
- `4b98ccce…` (Health Care and Social Assistance): 3 file(s)
- `60221cd0…` (Information): 1 file(s)
- `3baa0009…` (Information): 3 file(s)
- `5d0feb24…` (Information): 1 file(s)
- `1a78e076…` (Health Care and Social Assistance): 1 file(s)
- `1b9ec237…` (Health Care and Social Assistance): 2 file(s)
- `0112fc9b…` (Health Care and Social Assistance): 2 file(s)
- `772e7524…` (Health Care and Social Assistance): 2 file(s)
- `e6429658…` (Health Care and Social Assistance): 3 file(s)
- `f841ddcf…` (Wholesale Trade): 1 file(s)
- `47ef842d…` (Wholesale Trade): 1 file(s)
- `1137e2bb…` (Wholesale Trade): 2 file(s)
- `c3525d4d…` (Wholesale Trade): 2 file(s)
- `9a0d8d36…` (Finance and Insurance): 2 file(s)
- `664a42e5…` (Finance and Insurance): 2 file(s)
- `feb5eefc…` (Finance and Insurance): 1 file(s)
- `3600de06…` (Finance and Insurance): 3 file(s)
- `c657103b…` (Finance and Insurance): 16 file(s)
- `ae0c1093…` (Retail Trade): 2 file(s)
- `57b2cdf2…` (Retail Trade): 1 file(s)
- `84322284…` (Retail Trade): 1 file(s)
- `6241e678…` (Information): 3 file(s)
- `e14e32ba…` (Information): 1 file(s)
- `a079d38f…` (Information): 1 file(s)
- `02aa1805…` (Professional, Scientific, and Technical Services): 9 file(s)
- `fd6129bd…` (Professional, Scientific, and Technical Services): 5 file(s)
- `58ac1cc5…` (Professional, Scientific, and Technical Services): 4 file(s)
- `3c19c6d1…` (Professional, Scientific, and Technical Services): 2 file(s)
- `a99d85fc…` (Real Estate and Rental and Leasing): 1 file(s)
- `55ddb773…` (Real Estate and Rental and Leasing): 1 file(s)
- `1e5a1d7f…` (Real Estate and Rental and Leasing): 1 file(s)
- `0419f1c3…` (Real Estate and Rental and Leasing): 1 file(s)
- `ed2bc14c…` (Real Estate and Rental and Leasing): 1 file(s)
- `46bc7238…` (Real Estate and Rental and Leasing): 9 file(s)
- `2d06bc0a…` (Real Estate and Rental and Leasing): 1 file(s)
- `fd3ad420…` (Real Estate and Rental and Leasing): 1 file(s)
- `0818571f…` (Real Estate and Rental and Leasing): 6 file(s)
- `6074bba3…` (Real Estate and Rental and Leasing): 2 file(s)
- `5ad0c554…` (Real Estate and Rental and Leasing): 3 file(s)
- `11593a50…` (Real Estate and Rental and Leasing): 34 file(s)
- `94925f49…` (Real Estate and Rental and Leasing): 11 file(s)
- `90f37ff3…` (Real Estate and Rental and Leasing): 1 file(s)
- `d3d255b2…` (Real Estate and Rental and Leasing): 1 file(s)
- `403b9234…` (Government): 2 file(s)
- `650adcb1…` (Government): 1 file(s)
- `01d7e53e…` (Government): 2 file(s)
- `116e791e…` (Health Care and Social Assistance): 1 file(s)
- `dd724c67…` (Health Care and Social Assistance): 2 file(s)
- `7151c60a…` (Health Care and Social Assistance): 2 file(s)
- `91060ff0…` (Retail Trade): 7 file(s)
- `8384083a…` (Retail Trade): 1 file(s)
- `f2986c1f…` (Retail Trade): 1 file(s)
- `ffed32d8…` (Retail Trade): 1 file(s)
- `a69be28f…` (Wholesale Trade): 24 file(s)
- `788d2bc6…` (Wholesale Trade): 50 file(s)
- `74ed1dc7…` (Wholesale Trade): 1 file(s)
- `69a8ef86…` (Wholesale Trade): 2 file(s)
- `d7cfae6f…` (Wholesale Trade): 1 file(s)
- `7ed932dd…` (Wholesale Trade): 1 file(s)
- `105f8ad0…` (Wholesale Trade): 12 file(s)
- `b57efde3…` (Wholesale Trade): 7 file(s)
- `15d37511…` (Wholesale Trade): 1 file(s)
- `fe0d3941…` (Wholesale Trade): 2 file(s)
- `9efbcd35…` (Finance and Insurance): 11 file(s)
- `1d4672c8…` (Finance and Insurance): 8 file(s)
- `4c4dc603…` (Finance and Insurance): 1 file(s)
- `bb499d9c…` (Finance and Insurance): 2 file(s)
- `5349dd7b…` (Manufacturing): 1 file(s)
- `552b7dd0…` (Manufacturing): 19 file(s)
- `7de33b48…` (Professional, Scientific, and Technical Services): 8 file(s)
- `854f3814…` (Professional, Scientific, and Technical Services): 3 file(s)
- `4122f866…` (Professional, Scientific, and Technical Services): 9 file(s)
- `2c249e0f…` (Professional, Scientific, and Technical Services): 2 file(s)
