<p align="center">
  <img src="https://img.shields.io/badge/GDPVal-Real%20Work%20Benchmark-177f78?style=for-the-badge" alt="GDPVal RealWorks" />
</p>

<h1 align="center">GDPVal RealWorks</h1>

<p align="center">
  <strong>장난감 프롬프트가 아니라 실제 전문가 업무로 LLM을 벤치마크합니다.</strong><br/>
  <em><a href="https://arxiv.org/abs/2510.04374">GDPVal</a> Gold Subset의 9개 산업, 44개 직종, 220개 태스크를 위한 재현 가능한 실험 파이프라인과 근거 대시보드입니다.</em>
</p>

<p align="center">
  <a href="https://github.com/hyeonsangjeon/gdpval-realworks/actions/workflows/deploy.yml">
    <img src="https://github.com/hyeonsangjeon/gdpval-realworks/actions/workflows/deploy.yml/badge.svg" alt="대시보드 검증 및 배포" />
  </a>
  <a href="../../actions/workflows/batch-run.yml">
    <img src="https://github.com/hyeonsangjeon/gdpval-realworks/actions/workflows/batch-run.yml/badge.svg" alt="배치 실험" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-2f6b58.svg" alt="MIT 라이선스" />
  </a>
</p>

<p align="center">
  <a href="https://hyeonsangjeon.github.io/gdpval-realworks/"><strong>라이브 대시보드</strong></a> |
  <a href="docs/first-experiment_KR.md"><strong>첫 실험</strong></a> |
  <a href="batch-runner/sandbox/README.md"><strong>샌드박스와 보안</strong></a> |
  <a href="README.md">English</a> |
  <a href="https://arxiv.org/abs/2510.04374">논문</a>
</p>

---

## 여기서 시작하세요

| 경로 | 비용과 모델 경계 |
|---|---|
| **[라이브 대시보드](https://hyeonsangjeon.github.io/gdpval-realworks/)** | **$0 · 모델 호출 없음** |
| **[3-task 샘플 config](batch-runner/experiments/exp998_smoke_baseline_sample.yaml)** | **확인 비용 $0 · 모델 호출 없음** |
| **[Batch workflow 실행](../../actions/workflows/batch-run.yml)** | **유료 API 사용 · 모델 호출과 원격 쓰기** |
| **[결과와 아티팩트](docs/first-experiment_KR.md#7-성공-상태-확인)** | **확인 비용 $0 · 모델 호출 없음** |

- **근거 보기:** [라이브 대시보드](https://hyeonsangjeon.github.io/gdpval-realworks/)를
  엽니다. 브라우저만 있으면 됩니다.
- **로컬 미리보기:** `npm ci && npm run dev`를 실행합니다. Git과 Node.js 20+가
  필요하지만 클라우드 인증 정보는 필요 없습니다.
- **실제 태스크 3개 실행:**
  [샘플 config](batch-runner/experiments/exp998_smoke_baseline_sample.yaml)를
  확인한 뒤 [초보자 가이드](docs/first-experiment_KR.md)에 따라
  내 fork의 [Batch workflow](../../actions/workflows/batch-run.yml)를
  실행합니다. fork, Azure OIDC, Hugging Face(HF) 쓰기 토큰, 실제 API 예산이
  필요합니다.

로컬 대시보드는 클라우드 인증 정보가 필요 없고 LLM을 호출하지 않습니다.

```bash
git clone https://github.com/hyeonsangjeon/gdpval-realworks.git
cd gdpval-realworks
npm ci
npm run dev
```

> **클라우드 실행 경계:** `dry_run: true`여도 모델 호출과 Self-QA를
> 실행하고, 설정한 Hugging Face 데이터셋을 만들거나 수정할 수 있습니다.
> Step 5 검증, 최종 결과 게시, 결과 PR을 건너뜁니다. "무료"나 "원격 쓰기
> 없음"을 뜻하지 않습니다. 이 3-task smoke는 sample size 때문에도 Step 5를
> 생략합니다.

**[한국어 첫 실행 가이드](docs/first-experiment_KR.md)** |
**[English first-run guide](docs/first-experiment.md)** |
**[Batch Runner 문서](batch-runner/README_KR.md)**

---

## 왜 RealWorks인가

많은 벤치마크는 텍스트 답변에서 끝납니다. GDPVal은 모델에게 실제 업무와
닮은 스프레드시트, 보고서, 프레젠테이션, 미디어 등 검토 가능한 파일을
만들게 합니다. Gold Subset은 **9개 산업, 44개 직종, 220개 태스크**를
포함합니다.

이 저장소는 해당 태스크를 반복 가능한 루프로 만듭니다.
**설정 -> 실행 -> 근거 보존 -> 채점 -> 비교**. YAML이 실험 변수를
정의하고, GitHub Actions가 실행 기록을 남기며, 대시보드는 결과, 실패,
산출물, 연구 기록을 함께 검토할 수 있게 합니다.

다음 네 가지 신호는 의도적으로 분리합니다.

| 신호 | 증명하는 것 | 증명하지 못하는 것 |
|---|---|---|
| 실행 완료 | 파이프라인이 태스크의 종료 상태에 도달함 | 파일이 정확함 |
| 산출물 무결성 | 예상 파일이 있고 결정적 검사를 통과함 | 모든 요구사항을 충족함 |
| Self-QA | 생성 모델이 자신의 출력을 수락하거나 재시도함 | 독립적인 품질 |
| 외부 채점 | 별도 루브릭 평가가 기록됨 | 모든 사람의 보편적 동의 |

<p align="center">
  <a href="https://hyeonsangjeon.github.io/gdpval-realworks/">
    <img src="docs/images/dashboard-results.png" alt="GDPVal RealWorks 대시보드 첫 화면: 같은 220문제를 맡은 모델 네 개의 문제별 채점 점수를 점으로 그린 차트" width="840" />
  </a>
</p>
<p align="center"><em>실험 비교, 실패 분석, 외부 채점, Field Notes를 연결한 실행 근거.</em></p>

---

## 시스템 맵

<p align="center">
  <picture>
    <source media="(max-width: 960px)" srcset="docs/images/readme-system-map-mobile-ko.svg" />
    <img src="docs/images/readme-system-map-ko.svg" alt="실험 YAML에서 실행, 산출물, 채점, 집계, 대시보드로 이어지는 GDPVal RealWorks 시스템 맵" />
  </picture>
</p>

Step 0-7은 실험 실행과 게시를 담당합니다. 외부 채점은 별도 파이프라인이며,
대시보드는 두 결과를 집계하되 같은 측정값으로 취급하지 않습니다.

---

## 운영 통제

<p align="center">
  <picture>
    <source media="(max-width: 960px)" srcset="docs/images/readme-trust-boundaries-mobile-ko.svg" />
    <img src="docs/images/readme-trust-boundaries-ko.svg" alt="경로별 인증, 입력, 실행, 게시, agentic preflight 통제" />
  </picture>
</p>

아래 내용은 포괄적인 보안 보장이 아니라 코드로 확인할 수 있는 경로별
통제입니다.

| 경계 | 현재 강제되는 내용 | 근거 |
|---|---|---|
| Azure identity | 배치의 Azure 경로는 GitHub OIDC를 사용하고 `AZURE_OPENAI_API_KEY`를 주입하지 않음 | [`batch-run.yml`](.github/workflows/batch-run.yml), [`llm_client.py`](batch-runner/core/llm_client.py) |
| 설정 입력 | 인증 정보 없는 job이 실험 이름을 검사하고 YAML을 안전하게 파싱한 뒤 credential job을 시작하며, 일반 배치 경로는 agentic mode를 거부함 | [`batch-run.yml`](.github/workflows/batch-run.yml) |
| Container sandbox | sandbox 실행은 relay 전체에 immutable image digest를 유지하며, Docker 실행은 network를 끄고 resource limit을 적용함 | [`batch-run.yml`](.github/workflows/batch-run.yml), [`sandbox_runner.py`](batch-runner/core/sandbox_runner.py) |
| 정답 자료 | 모델이 일하는 동안 체크리스트, 채점 기록, git 이력을 닫아 두고, 첫 유료 호출 전에 비용 없는 검사로 이를 확인함 | [`solver_key_lock.md`](batch-runner/docs/solver_key_lock.md) |
| Agentic image supply chain | 수동 protected-main 게시에 immutable dependency lock, digest-pinned base, runtime audit, SBOM 근거를 요구함 | [`build-sandbox-image.yml`](.github/workflows/build-sandbox-image.yml) |
| Agentic self-hosted preflight | 정의돼 있으나 미실행(`not_run`): 수동 model-free job은 `[self-hosted, linux, x64, agentic-sandbox]` 러너를 요구하지만 일치하는 러너가 없음. 이 워크플로 자체는 결과를 만들지 못함 | [`agentic-sandbox-preflight.yml`](.github/workflows/agentic-sandbox-preflight.yml) |
| Agentic hosted containment 근거 | GitHub-hosted `ubuntu-latest`에서 Docker 통제 8개가 모두 `verified`됨(run [`31193818481`](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/31193818481), PR #163 / merge `4b1bff35`; containment report SHA-256 `f0c4ec3cdff7d714d0db8aca58b1f5669c3958c6b6203be00095b8acb827e50e`) | [`build-sandbox-image.yml`](.github/workflows/build-sandbox-image.yml), [`sandbox/v2/README.md`](batch-runner/sandbox/v2/README.md) |
| Dashboard publication | PR에서 aggregate, build, data/browser contract를 실행하고 push/manual deploy job만 Pages/OIDC 권한을 받음 | [`deploy.yml`](.github/workflows/deploy.yml) |

기본 3-task smoke는 provider-hosted `code_interpreter`를 사용합니다. Docker
sandbox와 agentic 통제는 각각 이름이 붙은 경로에만 적용됩니다. 일반 배치
워크플로는 cloud credential을 사용하기 전에 agentic 실행을 거부합니다.
`not_run` / `failed` / `verified` 근거 사다리에서 self-hosted preflight
워크플로는 `not_run`이지만, 별도의 hosted Docker 통제 실측은 8개 항목 모두
`verified`입니다. 이는 임의 실행 격리 증명이 아니므로 `exec_run`은 계속
blocked입니다. capability, CVE, license, microVM, OCI, provenance, SBOM,
signature 근거가 미측정이라 aggregate gate도 계속 `blocked`입니다.

---

## 첫 클라우드 실험

체크인된
[`exp998_smoke_baseline_sample.yaml`](batch-runner/experiments/exp998_smoke_baseline_sample.yaml)을
사용하되, 먼저 `data.source`를 내 Hugging Face namespace의 새 dataset으로
바꾸세요.

**Actions > Run GDPVal Batch Experiment**에서 다음 값을 사용합니다.

| 입력 | 첫 실행 값 |
|---|---|
| `experiment_yaml` | `exp998_smoke_baseline_sample` |
| `experiment_name` | 빈 값 |
| `dry_run` | `true` |
| `relay_run` | `0` |
| `relay_lineage_id` | 빈 값 |
| `source_sha` | 빈 값 |
| `wall_timeout` | `290` |
| `sandbox_image_digest` | 빈 값 |
| `codex_foundry_confirmed` | 체크하지 않음 |
| `comparison_reviewed_source_sha` | 빈 값 (GPT-5.4 비교 전용) |
| `placement_attempt` | `1` (자동 재전송만 올림) |

예상 동작은 다음과 같습니다.

1. Step 0은 유효한 target을 재사용하거나 pinned source 전체를 로컬에서 검증한
  뒤 일회성 Hugging Face dataset을 한 번 생성·업로드합니다. 기존 partial 또는
  결과가 불명확한 target은 재시도나 자동 삭제 없이 중단합니다.
2. Step 1이 태스크 3개를 결정적으로 선택합니다.
3. Step 2가 **샘플 config 예시값**인 `gpt-5.2-chat`을 호출하고 파일을 만든 뒤
  같은 모델의 Self-QA를 재시도할 수 있습니다.
4. Step 3-4가 포맷된 결과와 3-row Parquet artifact를 만듭니다.
5. dry run이면서 3-task sample이므로 Step 5를 건너뜁니다.
6. Step 6의 **현재 프로덕션 report 기본값**은 `gpt-5.6-sol`이며,
  `reasoning=max`로 순차적으로 최대 2회 호출합니다. 1.05M context는 별도 요청
  설정이 아니라 deployment capability입니다. 완료된 호출은 과금될 수
  있습니다. 설정, 호출, 파싱, route 검증 중 하나라도 실패하면 즉시
  model-free report를 만들고 다른 모델 fallback은 호출하지 않습니다. 게시
  전에 report identity 검증을 반드시 통과해야 합니다.
7. `dry_run: true`이므로 Step 7과 결과 PR을 건너뜁니다.

인증된 batch job이 마지막 `always()` 단계에 도달하면
`batch-results-<run_id>` artifact 업로드와 30일 보관을 시도합니다. OIDC,
필수 secret, 비용 경계, artifact, 자주 발생하는 오류는
**[한국어 전체 가이드](docs/first-experiment_KR.md)**에서 설명합니다.

---

## 실행 모드

| 모드 | 실행 경계 | 적합한 용도 |
|---|---|---|
| `code_interpreter` | Provider-hosted code tool과 파일 회수 | 현재 Azure smoke 경로 |
| `subprocess` | 생성된 Python을 host 임시 디렉터리에서 실행 | 로컬 실행 전용. 먼저 신뢰 경계를 검토해야 함. 프로그램이 정답 자료를 읽을 수 있어 배치 workflow는 거부함 |
| `sandbox` | 가능하면 Docker를 사용하고 network 차단, resource cap, skill, verification, render QA 적용. `auto`는 로컬 fallback 가능 | 재현 가능한 문서·멀티모달 작업 |
| `json_renderer` | 모델은 spec을 내고 결정적 renderer가 파일 생성 | renderer가 통제된 A/B 비교 |

Docker fallback을 허용하지 않으려면 `execution.sandbox.use_docker`를
`always`로 설정합니다. 실행 모드를 바꾸기 전에
**[sandbox 운영 가이드](batch-runner/sandbox/README.md)**를 읽으세요.

### Self-QA는 외부 채점이 아닙니다

Self-QA는 산출물을 만든 같은 모델에게 결과를 검사하게 하고 설정한
threshold 아래에서 재시도합니다. inference-time reflection gate입니다.
루브릭 채점은 별도 파이프라인에서 기록하고 별도 신호로 표시합니다.

---

## 대시보드

**[라이브 대시보드](https://hyeonsangjeon.github.io/gdpval-realworks/)**는
저장소에서 생성한 데이터를 읽는 정적 React 애플리케이션입니다.

| 화면 | 확인할 수 있는 것 |
|---|---|
| Results (첫 화면) | 220문제 전체를 돌려 채점한 실험의 점수: 채점한 문제마다 점 하나, 섹터별 평균, 점수가 없는 이유, 최신 두 모델의 비교 |
| Runs | 실험을 한 목록에(시험 실행 3개와 결과를 공개하지 않은 실험은 제외): 무엇이 달랐는지, 끝낸 태스크 수, 채점 점수, 섹터별과 시간순 |
| Experiment detail | 220개 태스크 상태, 파일, prompt, retry, error |
| Grading | 답을 어떻게 채점했는지, 점수를 얼마나 믿을 수 있는지, 그리고 모든 채점을 한 목록에 |
| [RealWorks Field Notes](https://hyeonsangjeon.github.io/gdpval-realworks/notes) | 근거의 한계를 명시한 시간순 엔지니어링 의사결정 |

구현 상세는 [`src/README_KR.md`](src/README_KR.md)에 있습니다.

---

## 태스크별 비용 기록

태스크 하나에 비용 값이 두 개까지 붙습니다. 서로 다른 artifact에 기록되고,
한쪽이 다른 쪽에 포함되지 않습니다.

| 값 | 어디에 기록되나 | 어느 실행이 기록하나 |
|---|---|---|
| `problem_solving_cost` | Inference와 report artifact | 산출물을 만든 실행 |
| `grading_cost` | 채점 artifact | 산출물을 채점한 실행 |

묻는 질문이 서로 달라서 따로 읽고 따로 보고합니다. 이 저장소는 둘을 합친
값을 게시하지 않습니다.

대시보드 집계는 `data/grades/` 바로 아래의 채점 파일만 읽고 그 하위
디렉터리는 읽지 않습니다. 건너뛰는 이유는 디렉터리마다 다릅니다.

| 디렉터리 | 들어 있는 것 | 집계가 건너뛰는 이유 |
|---|---|---|
| `_diagnostic/` | 일부 태스크로 좁힌 실행, 또는 fingerprint가 바뀐 뒤 다시 돌린 실행의 채점 기록 | 실제 채점 근거지만 게시 기준에 따라 제외 |
| `_shards/` | 나눠 돌린 실행의 shard별 채점 기록 | 실제 채점 기록이지만 같은 태스크가 다른 파일에도 있을 수 있음 |
| `_repeats/` | 같은 실행을 의도적으로 반복한 채점 기록 | 실제 채점 기록이지만 설계상 같은 태스크를 다시 채점함 |
| `_validation/` | 채점 판단의 근거가 된 비교·결정 기록 | 채점 데이터가 아님 |
| `_progress/` | 실행 중 채점 파일 옆에 쓰는 재개 상태 | 채점 데이터가 아님 |

채점 데이터가 아닌 것은 뒤의 둘뿐입니다. `_diagnostic/`에 있는 것은 별개의
실제 채점 근거입니다. 파일에 무엇이 들어 있어서가 아니라 이 저장소의 게시
기준 때문에 빠집니다. `_shards/`와 `_repeats/`도 실제 채점 기록인데, 여기 담긴
태스크가 다른 파일에도 들어 있을 수 있습니다. 그래서 이들을 `data/grades/`의
파일과 함께 세면 같은 태스크를 여러 번 셀 수 있습니다. 근거 자체가 필요하면 이
경로를 직접 읽으세요.

`cost-receipt-v1` 계약과 그 상태, 인용할 수 있는 값의 기준은
[`tasks/0828_friday/TASK_PER_TASK_COST_RECEIPTS.md`](tasks/0828_friday/TASK_PER_TASK_COST_RECEIPTS.md)에
있습니다.

---

## 개발과 검증

대시보드 검증에는 Node.js 20 이상이 필요합니다.

```bash
npm ci
npm run aggregate
npm run test:aggregate
npm run build
```

백엔드 unit test는 model credential 없이 실행할 수 있습니다.

```bash
cd batch-runner
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest
```

Integration test, inference, grading, upload, workflow dispatch는 cloud
credential을 사용하거나 비용을 발생시킬 수 있습니다. 의도한 경우에만
실행하세요.

## 저장소 구조

| 경로 | 역할 |
|---|---|
| [`batch-runner/`](batch-runner/README_KR.md) | 실험 설정, 실행 파이프라인, 채점, prompt, test |
| [`batch-runner/sandbox/`](batch-runner/sandbox/README.md) | Container image, 실행 통제, skill, verification, render QA |
| [`src/`](src/README_KR.md) | React dashboard page, component, hook, data presentation |
| [`scripts/`](scripts/) | 결정적 집계와 분석 도구 |
| [`data/`](data/) | 체크인된 실험 요약과 외부 채점 기록 |
| [`.github/workflows/`](.github/workflows/) | Batch, grading, sandbox, validation, Pages 자동화 |

---

## 참고 자료

- [GDPVal 논문](https://arxiv.org/abs/2510.04374)
- [GDPVal 데이터셋](https://huggingface.co/datasets/openai/gdpval)
- [OpenAI Evals](https://evals.openai.com/)
- [Azure OpenAI 문서](https://learn.microsoft.com/azure/ai-services/openai/)

## 저자

**전현상 (Hyeonsang Jeon)**<br/>
Sr. Solution Engineer, Global Black Belt - AI Apps | Microsoft Asia, Korea<br/>
[GitHub](https://github.com/hyeonsangjeon) |
[라이브 대시보드](https://hyeonsangjeon.github.io/gdpval-realworks/)

## 라이선스

MIT. 자세한 내용은 [`LICENSE`](LICENSE)를 참고하세요.