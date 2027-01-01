<p align="center">
  <img src="https://img.shields.io/badge/GDPVal-Real%20Work%20Benchmark-177f78?style=for-the-badge" alt="GDPVal RealWorks" />
</p>

<h1 align="center">GDPVal RealWorks</h1>

<p align="center">
  <strong>Benchmark LLMs on real expert work, not toy prompts.</strong><br/>
  <em>A reproducible experiment pipeline and evidence dashboard for the <a href="https://arxiv.org/abs/2510.04374">GDPVal</a> Gold Subset: 220 tasks across 9 sectors and 44 occupations.</em>
</p>

<p align="center">
  <a href="https://github.com/hyeonsangjeon/gdpval-realworks/actions/workflows/deploy.yml">
    <img src="https://github.com/hyeonsangjeon/gdpval-realworks/actions/workflows/deploy.yml/badge.svg" alt="Dashboard checks and deploy" />
  </a>
  <a href="../../actions/workflows/batch-run.yml">
    <img src="https://github.com/hyeonsangjeon/gdpval-realworks/actions/workflows/batch-run.yml/badge.svg" alt="Batch experiment" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-2f6b58.svg" alt="MIT License" />
  </a>
</p>

<p align="center">
  <a href="https://hyeonsangjeon.github.io/gdpval-realworks/"><strong>Live Dashboard</strong></a> |
  <a href="docs/first-experiment.md"><strong>First Experiment</strong></a> |
  <a href="batch-runner/sandbox/README.md"><strong>Sandbox &amp; Security</strong></a> |
  <a href="README_KR.md">한국어</a> |
  <a href="https://arxiv.org/abs/2510.04374">Paper</a>
</p>

---

## Start here

| Path | Cost and model boundary |
|---|---|
| **[Live dashboard](https://hyeonsangjeon.github.io/gdpval-realworks/)** | **$0 · no model calls** |
| **[Three-task sample config](batch-runner/experiments/exp998_smoke_baseline_sample.yaml)** | **$0 to inspect · no model calls** |
| **[Run Batch workflow](../../actions/workflows/batch-run.yml)** | **Paid API usage · model calls and remote writes** |
| **[Results and artifacts](docs/first-experiment.md#7-know-what-success-looks-like)** | **$0 to inspect · no model calls** |

- **See the evidence:** [open the live dashboard](https://hyeonsangjeon.github.io/gdpval-realworks/).
  A browser is enough.
- **Preview locally:** run `npm ci && npm run dev`. You need Git and Node.js 20+,
  but no cloud credentials.
- **Run three real tasks:** inspect the
  [sample config](batch-runner/experiments/exp998_smoke_baseline_sample.yaml),
  then follow the [beginner guide](docs/first-experiment.md) to launch the
  [Batch workflow](../../actions/workflows/batch-run.yml) in your fork.
  You need a fork, Azure OIDC, a Hugging Face (HF) write token, and a real API budget.

The local dashboard path does not need cloud credentials and does not call an
LLM:

```bash
git clone https://github.com/hyeonsangjeon/gdpval-realworks.git
cd gdpval-realworks
npm ci
npm run dev
```

### Verify a fresh checkout

Run the dashboard contracts and production build before making changes:

```bash
npm ci
npm run test:aggregate
npm run build
git status --short
```

These checks require Git, Bash, Python 3, and Node.js 20+. The aggregate tests
prepare their generated data automatically. When a report is not checked in,
aggregation makes unauthenticated, read-only requests to the public Hugging Face
`main` report; it does not require cloud credentials, call a model, or write or
upload remote data. Ruby is optional locally: the Ruby-backed workflow contract
is reported as skipped when Ruby is unavailable, while CI executes it on
Ubuntu 24.04. The final `git status --short` should print nothing because build
outputs are ignored.

> **Cloud-run boundary:** `dry_run: true` still calls the model, runs Self-QA,
> and can create or update the configured Hugging Face dataset. It skips Step 5
> validation, final result publication, and the result PR; it does not mean
> "free" or "no writes." This three-task smoke also skips Step 5 because of its
> sample size.

**[English first-run guide](docs/first-experiment.md)** |
**[한국어 첫 실행 가이드](docs/first-experiment_KR.md)** |
**[Batch Runner reference](batch-runner/README.md)**

---

## Why RealWorks

Many benchmarks stop at text answers. GDPVal asks models to complete work that
looks like the job: spreadsheets, reports, presentations, media, and other
reviewable files. The Gold Subset covers **220 tasks across 9 industry sectors
and 44 occupations**.

This repository turns those tasks into a repeatable loop:
**configure -> execute -> preserve evidence -> grade -> compare**. A YAML file
defines the intervention; GitHub Actions records the run; the dashboard keeps
results, failures, artifacts, and research notes inspectable.

It deliberately keeps four signals separate:

| Signal | What it proves | What it does not prove |
|---|---|---|
| Execution completion | The pipeline reached a terminal task state | The file is correct |
| Artifact integrity | Expected files exist and pass deterministic checks | The work satisfies every requirement |
| Self-QA | The generating model accepted or retried its own output | Independent quality |
| External grading | A separate rubric-based evaluation was recorded | Universal human agreement |

### Codex Foundry external-budget results

The [eight-cell retention diagnostic](tasks/codex_budget_pilot/RETENTION_DIAGNOSTIC_REPORT.md)
has **8/8 recorded outcomes: 2 succeeded and 6 failed**. All eight retained
budget snapshots are available. Detailed failure causes, complete costs and
realized recovery exposure remain unavailable; failed grades are null, not zero.
The report lists every producer run and the missing-cause evidence, and
[disposes of the two remaining card criteria](tasks/codex_budget_pilot/RETENTION_DIAGNOSTIC_REPORT.md#remaining-card-criteria-existing-evidence-only).
The separate [original A/B/C pilot](tasks/codex_budget_pilot/REPORT.md) does not
establish a C-over-B benefit. No further paid execution is authorized.

<p align="center">
  <a href="https://hyeonsangjeon.github.io/gdpval-realworks/">
    <img src="docs/images/dashboard-results.png" alt="First page of the GDPVal RealWorks dashboard: the judged score of every task as a dot, for four models on the same 220 tasks" width="840" />
  </a>
</p>
<p align="center"><em>Live evidence: experiment comparisons, failure analysis, external grades, and field notes.</em></p>

---

## System map

<p align="center">
  <picture>
    <source media="(max-width: 960px)" srcset="docs/images/readme-system-map-mobile.svg" />
    <img src="docs/images/readme-system-map.svg" alt="GDPVal RealWorks system map from experiment YAML through execution, artifacts, grading, aggregation, and dashboard" />
  </picture>
</p>

Steps 0-7 own experiment execution and publication. External grading is a
separate pipeline, and the dashboard aggregates both without treating them as
the same measurement.

---

## Operational controls

<p align="center">
  <picture>
    <source media="(max-width: 960px)" srcset="docs/images/readme-trust-boundaries-mobile.svg" />
    <img src="docs/images/readme-trust-boundaries.svg" alt="Path-specific identity, input, runtime, publication, and agentic preflight controls" />
  </picture>
</p>

These are code-backed, path-specific controls, not a blanket security claim:

| Boundary | Enforced today | Evidence |
|---|---|---|
| Azure identity | The batch Azure path uses GitHub OIDC and does not inject `AZURE_OPENAI_API_KEY` | [`batch-run.yml`](.github/workflows/batch-run.yml), [`llm_client.py`](batch-runner/core/llm_client.py) |
| Configuration input | A no-credential job validates the experiment name and safely parses YAML before the credentialed job; agentic modes are rejected from the general batch path | [`batch-run.yml`](.github/workflows/batch-run.yml) |
| Container sandbox | Sandbox runs resolve an immutable image digest across relay jobs; Docker execution disables networking and applies resource limits | [`batch-run.yml`](.github/workflows/batch-run.yml), [`sandbox_runner.py`](batch-runner/core/sandbox_runner.py) |
| Answer key | While a model works, the checklists, the judge's notes and the git history are closed to it, and a free check has to show that before the first paid call | [`solver_key_lock.md`](batch-runner/docs/solver_key_lock.md) |
| Agentic image supply chain | Manual protected-main publication requires immutable dependency locks, a digest-pinned base, runtime audit, and SBOM evidence | [`build-sandbox-image.yml`](.github/workflows/build-sandbox-image.yml) |
| Agentic self-hosted preflight | Defined but never run (`not_run`): the manual model-free job requires `[self-hosted, linux, x64, agentic-sandbox]`, and no matching runner exists. This workflow itself has produced no result. | [`agentic-sandbox-preflight.yml`](.github/workflows/agentic-sandbox-preflight.yml) |
| Agentic hosted containment evidence | The eight Docker controls are `verified` on GitHub-hosted `ubuntu-latest` (run [`31193818481`](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/31193818481), PR #163 / merge `4b1bff35`; containment report SHA-256 `f0c4ec3cdff7d714d0db8aca58b1f5669c3958c6b6203be00095b8acb827e50e`) | [`build-sandbox-image.yml`](.github/workflows/build-sandbox-image.yml), [`sandbox/v2/README.md`](batch-runner/sandbox/v2/README.md) |
| Dashboard publication | Pull requests aggregate, build, and run data/browser contracts; only push/manual deploy jobs receive Pages/OIDC permissions | [`deploy.yml`](.github/workflows/deploy.yml) |

The default three-task smoke config uses provider-hosted `code_interpreter`.
Docker sandbox and agentic controls apply only to their named paths. The general
batch workflow currently rejects agentic execution before cloud credentials are
used. Under the `not_run` / `failed` / `verified` evidence ladder, the
self-hosted preflight workflow remains `not_run`, while the separate hosted
Docker-control measurement is `verified` for all eight checks. This does not
prove arbitrary execution isolation: `exec_run` remains blocked. The aggregate
gate also remains `blocked` because capability, CVE, license, microVM, OCI,
provenance, SBOM, and signature evidence is still unmeasured.

---

## First cloud experiment

Use the checked-in
[`exp998_smoke_baseline_sample.yaml`](batch-runner/experiments/exp998_smoke_baseline_sample.yaml)
only after changing `data.source` to a new dataset in your own Hugging Face
namespace.

From **Actions > Run GDPVal Batch Experiment**, use:

| Input | First-run value |
|---|---|
| `experiment_yaml` | `exp998_smoke_baseline_sample` |
| `experiment_name` | leave empty |
| `dry_run` | `true` |
| `relay_run` | `0` |
| `relay_lineage_id` | leave empty |
| `source_sha` | leave empty |
| `wall_timeout` | `290` |
| `sandbox_image_digest` | leave empty |
| `codex_foundry_confirmed` | leave unticked |
| `comparison_reviewed_source_sha` | leave empty (GPT-5.4 comparison only) |
| `placement_attempt` | `1` (raised only by the automatic re-send) |

Expected behavior:

1. Step 0 reuses a valid target or fully validates the pinned source locally
  before creating and uploading a disposable Hugging Face dataset once. A
  partial target or ambiguous outcome aborts without retry or automatic deletion.
2. Step 1 selects three tasks deterministically.
3. Step 2 uses `gpt-5.2-chat`, the **sample configuration value**, creates
  files, and can retry same-model Self-QA.
4. Steps 3-4 write formatted results and a three-row Parquet artifact.
5. Step 5 is skipped because this is both a dry run and a three-task sample.
6. Step 6's **current production report default** is `gpt-5.6-sol`; its primary
  path makes up to two sequential calls with `reasoning=max`. Its 1.05M context
  is a deployment capability, not an extra request setting. Completed calls can
  be billed. Any setup, call, parse, or route-validation failure immediately
  produces a model-free report; there is no second-model fallback. Report
  identity must pass before publication.
7. Step 7 and the result PR are skipped by `dry_run: true`.

If the credentialed batch job reaches its final `always()` step, it attempts to
upload `batch-results-<run_id>` for inspection and retain it for 30 days. The
**[complete beginner guide](docs/first-experiment.md)** covers OIDC, required
secrets, cost boundaries, artifacts, and common failures.

---

## Execution modes

| Mode | Execution boundary | Use it for |
|---|---|---|
| `code_interpreter` | Provider-hosted code tools and file retrieval | The current Azure smoke path |
| `subprocess` | Generated Python runs in a host temporary directory | Local runs only; review the trust boundary first. The batch workflow refuses it, because its program could read the answer key |
| `sandbox` | Docker when available, with no network, resource caps, skills, verification, and render QA; `auto` can fall back locally | Reproducible document and multimodal work |
| `json_renderer` | The model emits a spec and a deterministic renderer creates files | Renderer-controlled A/B comparisons |

To require Docker rather than permit fallback, set `execution.sandbox.use_docker`
to `always`. See the **[sandbox operator guide](batch-runner/sandbox/README.md)**
before changing execution modes.

### Self-QA is not external grading

Self-QA asks the same model to inspect its own result and retry below a configured
threshold. It is an inference-time reflection gate. Rubric grading is recorded
by a separate pipeline and displayed as a separate signal.

---

## Dashboard

The **[live dashboard](https://hyeonsangjeon.github.io/gdpval-realworks/)** is a
static React application backed by generated repository data.

| View | What you can inspect |
|---|---|
| Results (first page) | The judged scores of the runs over all 220 tasks: every task as a dot, two models on the same tasks, 9 sectors, and the tasks without a score |
| Runs | The runs in one list, apart from three trials and the runs without published results: what was different, how many tasks it finished, its judged score, by sector and over time |
| Experiment detail | All 220 task states, files, prompts, retries, and errors |
| Grading | How the answers were judged, how far a score can be trusted, and every grading in one list |
| [RealWorks Field Notes](https://hyeonsangjeon.github.io/gdpval-realworks/notes) | Chronological engineering decisions with explicit evidence caveats |

Dashboard implementation details are in [`src/README.md`](src/README.md).

---

## Per-task cost records

Each task can carry two cost figures. They are recorded on different artifacts,
and neither is part of the other:

| Figure | Where it is recorded | Which run writes it |
|---|---|---|
| `problem_solving_cost` | Inference and report artifacts | The run that produces the deliverable |
| `grading_cost` | Grade artifacts | The run that grades it |

They answer different questions and are reported separately. This repository
does not publish a combined figure.

Dashboard aggregation reads the grade files directly in `data/grades/` and
nothing below that directory. The subdirectories are skipped for reasons that
differ by directory:

| Directory | What it holds | Why aggregation skips it |
|---|---|---|
| `_diagnostic/` | Grade records from a run narrowed to a subset, or re-run at a moved fingerprint | Real grade evidence, kept out of the published grade data by policy |
| `_shards/` | Per-shard grade records from a sharded run | Real grades whose tasks can also appear in a file that is already read |
| `_repeats/` | Grade records from deliberate repeats of a run | Real grades that cover the same tasks again by design |
| `_validation/` | Comparison and decision records behind grading choices | Not grade data |
| `_progress/` | Resume state written beside a grade file while it runs | Not grade data |

Only the last two fall outside the grade format. A `_diagnostic/` record is a
real grade and separate evidence, excluded by what this repository publishes
rather than by what the file contains. `_shards/` and `_repeats/` are real
grades for tasks that can be counted elsewhere as well, so combining them with
the files in `data/grades/` can count a task more than once. Read any of these
paths directly when you need the evidence they hold.

The `cost-receipt-v1` contract, its states, and the rules for which values may
be quoted are in
[`tasks/0828_friday/TASK_PER_TASK_COST_RECEIPTS.md`](tasks/0828_friday/TASK_PER_TASK_COST_RECEIPTS.md).

---

## Develop and verify

Dashboard checks require Git, Bash, Python 3, and Node.js 20 or newer:

```bash
npm ci
npm run test:aggregate
npm run build
git status --short
```

Backend unit tests do not require model credentials:

```bash
cd batch-runner
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest
```

Integration tests, inference, grading, uploads, and workflow dispatches can use
cloud credentials or incur cost; run them only when that is your intent.

## Repository map

| Path | Responsibility |
|---|---|
| [`batch-runner/`](batch-runner/README.md) | Experiment configs, execution pipeline, grading, prompts, and tests |
| [`batch-runner/sandbox/`](batch-runner/sandbox/README.md) | Container image, execution controls, skills, verification, and render QA |
| [`src/`](src/README.md) | React dashboard pages, components, hooks, and data presentation |
| [`scripts/`](scripts/) | Deterministic aggregation and analysis tools |
| [`data/`](data/) | Checked-in experiment summaries and external grade records |
| [`.github/workflows/`](.github/workflows/) | Batch, grading, sandbox, validation, and Pages automation |

---

## References

- [GDPVal paper](https://arxiv.org/abs/2510.04374)
- [GDPVal dataset](https://huggingface.co/datasets/openai/gdpval)
- [OpenAI Evals](https://evals.openai.com/)
- [Azure OpenAI documentation](https://learn.microsoft.com/azure/ai-services/openai/)

## Author

**Hyeonsang Jeon**<br/>
Sr. Solution Engineer, Global Black Belt - AI Apps | Microsoft Asia, Korea<br/>
[GitHub](https://github.com/hyeonsangjeon) |
[Live Dashboard](https://hyeonsangjeon.github.io/gdpval-realworks/)

## License

MIT. See [`LICENSE`](LICENSE).