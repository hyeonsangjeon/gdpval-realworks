# 📊 GDPVal RealWorks 대시보드

> GDPVal 벤치마크를 위한 인터랙티브 실험 분석 대시보드.
> **[→ 라이브 대시보드](https://hyeonsangjeon.github.io/gdpval-realworks/)**

---

## 개요

**220개 실무 전문가 태스크** (9개 산업, 44개 직종)에 대한 LLM 실험 결과를 시각화하는 React 대시보드입니다. 프롬프트 전략 비교, 섹터별 성능 추적, 개별 태스크 결과 드릴다운까지 — 백엔드 서버 없이 모두 가능합니다.

- **정적 JSON** 빌드 시 생성 → 런타임 API 호출 없음
- **GitHub Pages** 자동 배포 (`main` 푸시 시)
- **HuggingFace** 태스크별 데이터 지연 로딩 (실험 상세 페이지)

---

## 데이터 흐름

<p align="center">
  <img src="https://mermaid.ink/img/Zmxvd2NoYXJ0IFRECiAgICBzdWJncmFwaCBTMV9bIlNvdXJjZXMiXQogICAgICAgIFJbInJlc3VsdHMvcmVwb3J0X2RhdGEuanNvbiJdCiAgICAgICAgRVsiZXhwZXJpbWVudHMvKi55YW1sIl0KICAgICAgICBQWyJwcm9tcHRzLyoueWFtbCJdCiAgICAgICAgR1siZGF0YS9ncmFkZXMvKi5qc29uIl0KICAgIGVuZAogICAgc3ViZ3JhcGggUzJfWyJucG0gcnVuIGFnZ3JlZ2F0ZSJdCiAgICAgICAgQTFbImFnZ3JlZ2F0ZS1yZXBvcnRzLm1qcyJdCiAgICAgICAgQTJbImFnZ3JlZ2F0ZS1ncmFkZXMubWpzIl0KICAgICAgICBBM1siYWdncmVnYXRlLWV4cGVyaW1lbnRzLm1qcyJdCiAgICBlbmQKICAgIHN1YmdyYXBoIFMzX1sicHVibGljL2dlbmVyYXRlZC8iXQogICAgICAgIEoxWyJyZXBvcnRzLWluZGV4Lmpzb24iXQogICAgICAgIEoyWyJncmFkZXMtaW5kZXguanNvbiJdCiAgICAgICAgSjNbInByb21wdC1hcmNoaXRlY3R1cmUuanNvbiJdCiAgICBlbmQKICAgIHN1YmdyYXBoIFM0X1siUmVhY3QgSG9va3MiXQogICAgICAgIEgxWyJ1c2VSZXBvcnRzIl0KICAgICAgICBIMlsidXNlR3JhZGVzIl0KICAgICAgICBIM1sidXNlRXhwZXJpbWVudFByb21wdCJdCiAgICBlbmQKICAgIHN1YmdyYXBoIFM1X1siRGFzaGJvYXJkIl0KICAgICAgICBEWyJEYXNoYm9hcmQudHN4Il0KICAgICAgICBYWyJFeHBlcmltZW50RGV0YWlsLnRzeCJdCiAgICBlbmQKICAgIFIgJiBFIC0tPiBBMSAtLT4gSjEKICAgIEcgLS0-IEEyIC0tPiBKMgogICAgRSAmIFAgLS0-IEEzIC0tPiBKMwogICAgSjEgLS0-IEgxIC0tPiBEICYgWAogICAgSjIgLS0-IEgyIC0tPiBECiAgICBKMyAtLT4gSDMgLS0-IFg=" alt="데이터 흐름" width="700" />
</p>

> 태스크별 상세 데이터(실험당 220행)는 번들에 **포함되지 않습니다** — 실험 상세 페이지를 열 때 HuggingFace에서 온디맨드로 가져옵니다.

---

## 기능 목록

### 결과

<p align="center">
  <img src="../docs/images/dashboard-results.png" alt="결과 — 220문제 전체를 돌려 채점한 실험마다 한 줄, 채점한 문제마다 점 하나" width="640" />
</p>

### 실험 목록

<p align="center">
  <img src="../docs/images/dashboard-leaderboard.png" alt="실험 목록 — 날짜별 차트 두 개와 최신순 전체 실험 목록" width="640" />
</p>

### 실험 한 건의 페이지

<p align="center">
  <img src="../docs/images/dashboard-experiment-top.png" alt="실험 페이지 — 기준이 적힌 채점 점수, 그다음 실험이 한 일" width="640" />
</p>

<p align="center">
  <img src="../docs/images/dashboard-experiment-sectors.png" alt="실험 페이지 — 문제마다 네모 하나, 이유, 걸린 시간, 점수" width="640" />
</p>

### 모델이 받은 지시문

<p align="center">
  <img src="../docs/images/dashboard-prompt-architecture.png" alt="모델이 받은 지시문 — 글자 그대로" width="640" />
</p>

| 기능 | 탭 / 페이지 | 설명 |
|------|-----------|------|
| **결과** | `/` | 220문제 전체를 돌려 채점한 실험의 점수: 날짜순으로 모델마다 한 줄, 문제마다 점 하나, 섹터별 평균, 점수가 없는 이유, 220문제 격자, 최신 두 모델의 점수 차이 |
| **실험 목록** | Runs (`/?tab=runs`) | 실험마다 한 줄. 220문제를 다 돌린 실험과 작은 실험을 나눠서 보여 줌: 모델, 무엇이 달랐는지, 날짜, 끝낸 태스크 수, 채점 점수와 그 기준 문제 수, 모델이 스스로 매긴 점수, 시간. 목록에 없는 실험은 그 아래에 적음. 정렬·필터·검색은 주소에 남음 (`&model=…&judged=1&full=1&sort=-score&q=…`) |
| **날짜별 차트** | Runs | 전체 실험이 끝낸 태스크 수, 채점한 실험의 점수, 다섯 문제짜리 실험의 평균이 실험마다 얼마나 흔들리는지 |
| **업무 분야별** | Runs (접혀 있음) | 목록에 보이는 실험 × 9개 섹터: 끝낸 태스크 수 또는 모델이 스스로 매긴 점수 |
| **답 없이 끝난 태스크** | Errors (`/?tab=errors`) | 끝내지 못한 이유 (태스크마다 사각형 하나, 일곱 가지 이유마다 색 하나), 다시 시도한 결과, 섹터별 비율, 거듭 실패하는 태스크, 실험마다 한 줄인 표 |
| **채점** | Grading (`/?tab=grading`) | AI 채점자가 실험 결과물에 매긴 점수 |
| **실험 한 건의 페이지** | `/experiments/:id` | 채점한 실험은 채점 점수가 맨 위에 기준·채점 페이지 링크와 함께 나온다. 이어서 끝낸 태스크, 다시 시도한 태스크, 시간과 비용, 태스크마다 네모 하나, 기록된 이유, 걸린 시간, 시간과 점수, 그리고 정렬·필터·검색이 되는 전체 태스크 목록. 태스크를 열면 파일, 이유, 비용, 두 가지 점수가 나온다(`?task=…`). 메모, 설정, AI가 쓴 글은 접혀 있다 |
| **모델이 받은 지시문** | `/experiments/:id`, 접힘 | 실험의 지시문을 글자 그대로: 시스템 메시지, 과제를 감싼 글, 자기 답을 점검하는 질문, 설정 |
| **휴대폰에서** | 모든 페이지 | 화면 아래쪽 막대에서 페이지를 고른다 |
| **RealWorks Field Notes** | /notes | 반응형 SVG/비디오 히어로, 근거·주의가 포함된 차트, 질문 트랙, 타임라인, 작업 해부. 한국어(`?lang=ko`)와 영어(`?lang=en`) |
| **다크/라이트 테마** | 전역 | 헤더에서 토글 |

---

## 기술 스택

```
React 18 · TypeScript · Vite · Tailwind CSS · Recharts · D3 · three.js · Framer Motion
```

- **빌드 시점**: aggregate 스크립트가 YAML + JSON을 정적 데이터로 변환
- **런타임**: 순수 클라이언트 React — Node 서버 없음, 데이터베이스 없음
- **배포**: GitHub Actions → GitHub Pages

---

## 프로젝트 구조

```
src/
├── pages/
│   ├── Dashboard.tsx              # 메인 대시보드 (탭마다 주소가 있음)
│   ├── ExperimentDetail.tsx       # 실험 한 건의 페이지
│   └── GradeDetail.tsx            # 외부 채점 상세
├── components/
│   ├── results/                   # 첫 화면: 전체 실험의 채점 점수
│   ├── runs/                      # 전체 실험 목록과 차트
│   ├── errors/                    # 답 없이 끝난 태스크 화면
│   ├── common/
│   │   └── RunLinks.tsx           # 문장 속 실행 번호(expNNN)를 그 실행의 화면으로 가는 링크로
│   ├── charts/                    # 차트 도구 (노트와 함께 사용)
│   ├── run/                       # 실험 한 건의 페이지: 숫자, 차트, 태스크 목록, 태스크 창, 기록. 규칙은 readRun.ts
│   ├── PageFrame.tsx              # 모든 페이지의 틀: 머리글, 휴대폰 아래쪽 막대, 뒤로 가는 길
│   ├── Boundary.tsx               # 페이지나 그 일부를 보여 주지 못할 때 나오는 안내
│   ├── NotFound.tsx               # 없는 주소
│   ├── dashboard/
│   │   └── GradingAnalysisView.tsx# 채점 결과
│   ├── ExperimentCard.tsx         # 실험 요약 카드
│   └── ui/                        # shadcn/ui 기본 컴포넌트
├── hooks/
│   ├── useResults.ts              # results.json 패치
│   ├── useRuns.ts                 # runs.json 패치
│   ├── useGenerated.ts            # errors.json처럼 화면 하나가 쓰는 작은 파일 패치
│   ├── useReports.ts              # reports-index.json 패치
│   ├── useRun.ts                  # 실험 한 건의 작은 파일 패치 (generated/runs/<id>.json)
│   ├── useKeptPlace.ts            # 뒤로 가면 목록의 보던 자리로
│   ├── useKeptFocus.ts            # 페이지가 바뀐 뒤 키보드가 이어지는 자리
│   ├── useGrades.ts               # grades-index.json 패치
│   ├── useGradeDetail.ts          # 채점 하나의 전체 기록 패치 (generated/grades/<id>.json)
│   ├── useExperimentPrompt.ts     # prompt-architecture.json 패치
│   ├── useExperiments.ts          # experiments-index.json 패치
│   └── useIsMobile.ts             # 반응형 브레이크포인트
├── types/
│   └── report.ts                  # TypeScript 인터페이스
├── contexts/
│   └── ThemeContext.tsx            # 다크/라이트 테마 상태
├── data/
│   ├── tooltipTexts.ts            # UI 툴팁 텍스트
│   └── runDifferences.json        # 실험마다 무엇이 달랐는지 한 줄씩
├── lib/
│   └── whyNotFinished.js          # 태스크를 끝내지 못한 이유 표. 오류 화면과 실험 페이지가 함께 읽는다
├── notes/
│   ├── language.ts                # Field Notes 독자가 볼 언어를 정하는 규칙
│   ├── text.ts                    # 페이지에 나오는 말과 목록에 필요한 글 정보를 언어별로 모은 곳
│   ├── pages/                     # 글 페이지를 열 때 가져오는 것. 그 글의 차트와, 따로 파일이 있는 글이면 본문
│   ├── charts/                    # 글에 들어가는 차트의 자리와 그리는 방법. 숫자는 scripts/note-charts/에서 만듦
│   ├── ko/                        # 한국어. 처음 여섯 글의 본문은 data/journal.ts, 그 뒤의 글은 여기에 파일 하나씩, 목록의 카드는 cards/
│   └── en/                        # 영어. 한국어에서 타입을 받아 빠진 문장은 컴파일되지 않음
└── utils/
```

---

## 로컬 개발

```bash
# 의존성 설치
npm install

# 빌드 시점 데이터 생성 (첫 실행 전 필수)
npm run aggregate

# 핫 리로드 개발 서버
npm run dev
# → http://localhost:5173/gdpval-realworks/

# 프로덕션 빌드
npm run build
npm run preview
```

> `npm run dev` 실행 시 `predev` 훅이 모든 aggregate 스크립트를 자동 실행합니다.

---

## 새 실험이 반영되는 과정

실험에서 대시보드까지 전체 흐름이 자동화되어 있습니다:

```
1. GitHub Actions에서 배치 실험 실행 (Actions 탭에서 수동 트리거)
2. 파이프라인 완료 → 결과가 HuggingFace에 업로드 → PR 자동 생성
3. PR을 리뷰하고 머지
4. deploy.yml이 main 푸시 시 자동 트리거 → aggregate 스크립트가 JSON 재생성 → GitHub Pages 재배포
5. 다음 페이지 로드 시 대시보드에 새 실험 반영
```

> 수동 배포 버튼 불필요. 실험 트리거 후 유일한 수동 작업은 PR 머지뿐입니다.

새 실험에는 `data/runDifferences.json`에 무엇이 달랐는지 쉬운 영어 문장으로 한 줄을 적어 주세요. 줄이 없으면 빌드가 경고하고, 사이트는 그 실험의 기록에 적힌 설정 이름을 대신 보여 줍니다.

---

## 디자인 시스템

대시보드 UI 작업을 위한 참고 가이드:

| 요소 | 값 |
|------|-----|
| 페이지 배경 | `bg-[#0a0a1a]` (다크) · `bg-gray-50` (라이트) |
| 카드 테두리 | `rgba(255,255,255,0.06)` |
| 숫자/메트릭 | `font-mono` |
| 성공률 색상 | ≥96% `emerald` · ≥90% `amber` · <90% `red` |
| 차트 | Recharts, 다크 툴팁 `bg: #1a1a2e` |
| Field Notes의 차트 | `components/notes/charts/`의 자체 SVG 도형. 색은 뜻에 따라 정함 (`index.css`의 `--chart-*`) |
| 애니메이션 | Framer Motion — 페이드인 + 슬라이드업 |
| 테마 토글 | `ThemeContext.tsx` · 클래스 기반 다크 모드 |
