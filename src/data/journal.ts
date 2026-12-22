import {
  journalCatalog,
  lensLabels,
  type JournalLens,
} from './journalLinks'

export { lensLabels }
export type { JournalLens }

export interface JournalMetric {
  value: string
  label: string
  note?: string
}

export interface JournalSection {
  label?: string
  heading: string
  paragraphs: string[]
  paragraphCitations?: string[][]
  points?: string[]
  callout?: string
  calloutCitations?: string[]
  benchmarkNarrative?: 'prompt-complexity-results' | 'runtime-incident' | 'runtime-policy' | 'runtime-results' | 'integrity-observation' | 'integrity-available-files' | 'integrity-qa-failed' | 'integrity-comparison' | 'integrity-decision' | 'perception-baseline' | 'perception-audio' | 'perception-sandbox' | 'perception-results' | 'perception-failure' | 'perception-decision' | 'success-expectation' | 'success-status' | 'success-workbook' | 'success-briefing' | 'success-interpretation' | 'success-decision'
}

/**
 * Terms every note may need, defined once so that no two notes explain the
 * same word differently. An article lists the keys its reader needs in
 * `background.terms`; the page prints them under "읽기 전에".
 */
export const journalTerms = {
  gdpval: {
    term: 'GDPval',
    meaning: 'OpenAI가 공개한 실제 업무 과제 모음입니다. 공개된 과제는 220개이고, 9개 산업의 44개 직업에서 나왔습니다. 과제마다 업무 지시와 참고 파일이 있고, AI는 엑셀, 문서, 발표 자료 같은 결과 파일을 만들어 내야 합니다.',
  },
  experiment: {
    term: '실험 번호 (exp003, exp026 …)',
    meaning: '모델, 지시문, 실행 환경을 한 가지로 정해 놓고 과제를 처음부터 끝까지 돌린 실행 한 번에 붙인 이름입니다.',
  },
  successRate: {
    term: '성공률',
    meaning: '우리 실행 프로그램이 "성공"으로 기록한 과제의 비율입니다. 결과물이 좋다는 뜻은 아닙니다.',
  },
  selfQa: {
    term: '자체 점검 점수 (Self-QA)',
    meaning: '결과물을 만든 바로 그 모델에게 다시 보여 주고 10점 만점으로 매기게 한 점수입니다. 다른 사람이나 다른 모델이 채점한 점수가 아닙니다.',
  },
  prompt: {
    term: '프롬프트',
    meaning: '모델에게 주는 업무 지시문입니다.',
  },
  subprocess: {
    term: '직접 실행 (subprocess)',
    meaning: '모델이 써 준 파이썬 코드를 우리 실행 서버에서 별도 프로그램으로 바로 돌리는 방식입니다.',
  },
  codeInterpreter: {
    term: '코드 인터프리터 (code interpreter)',
    meaning: 'Azure가 준비해 둔 실행 환경 안에서 모델이 코드를 돌리는 방식입니다. 환경은 Azure가 관리합니다.',
  },
  sandbox: {
    term: '샌드박스 (sandbox)',
    meaning: '필요한 도구를 미리 넣어 둔 격리된 실행 공간입니다. 이 프로젝트에서는 Docker 컨테이너로 만들었습니다.',
  },
  resumeRound: {
    term: '재실행 회차 (resume round)',
    meaning: '한 번 다 돌린 뒤에 끝내지 못한 과제만 모아 다시 돌리는 단계입니다.',
  },
  reasoning: {
    term: '추론 강도 (reasoning effort)',
    meaning: '모델이 답하기 전에 얼마나 오래 생각하게 할지 정하는 설정입니다.',
  },
} as const

export type JournalTermKey = keyof typeof journalTerms

/** What a reader who has never seen this project needs before the first number. */
export interface JournalBackground {
  paragraphs: string[]
  terms: JournalTermKey[]
}

export interface JournalEvidence {
  id?: string
  label: string
  detail: string
  source?: string
  href: string
}

export type JournalHero =
  | {
      kind: 'visual'
  variant: 'prompt-complexity' | 'runtime' | 'integrity' | 'perception' | 'task-contrast' | 'sandbox'
      alt: string
      caption: string
    }
  | {
      kind: 'video'
      src: string
      poster?: string
      captionsSrc?: string
      alt: string
      caption: string
    }

export interface JournalChartSeries {
  label: string
  unit: string
  color: string
  domain?: [number, number]
}

export interface JournalChartDatum {
  label: string
  primary: number
  secondary?: number
}

export interface JournalComparisonChart {
  kind: 'bar' | 'stacked' | 'dual'
  title: string
  description: string
  primary: JournalChartSeries
  secondary?: JournalChartSeries
  data: JournalChartDatum[]
  caveat?: string
}

export interface JournalArticle {
  slug: string
  title: string
  dek: string
  thesis: string
  thesisCitations?: string[]
  lens: JournalLens
  background?: JournalBackground
  publishedAt: string
  /** The day the text was last rewritten. The measurements keep their own dates. */
  revisedAt?: string
  period: string
  readingMinutes: number
  relatedExperiments: string[]
  metrics: JournalMetric[]
  hero?: JournalHero
  comparisonChart?: JournalComparisonChart
  sections: JournalSection[]
  evidence: JournalEvidence[]
  benchmark?: { kind: 'prompt-complexity' | 'runtime' | 'integrity' | 'perception' | 'success' }
  readingStyle?: 'reflective'
  featured?: boolean
}

export interface ExperimentGroup {
  id: string
  question: string
  experiments: string[]
  finding: string
  caveat: string
  articleSlug?: string
  state: 'finding' | 'open' | 'caution'
}

export interface TimelineEvent {
  date: string
  title: string
  description: string
  experiments: string[]
  articleSlugs: string[]
  kind: 'experiment' | 'incident' | 'decision'
}

const REPO = 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main'
const HF_EXP026 = 'https://huggingface.co/datasets/HyeonSang/exp026_sandbox_skills_multimodal'
const INTEGRITY_SOURCE_SHA = '4371ed67b1ae4bfff5392f0d29fab7a52e1effd0'
const INTEGRITY_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_SOURCE_SHA}`
const INTEGRITY_PARENT = '2b41c06fd0647c900520009f30cb26d3a5bd772e'
const INTEGRITY_FIX = '4e0e43d23fe2d829ec8e7469e1fc0ffd9aab75ff'
const INTEGRITY_FOLLOWUP = '645758e0ebfdf5985748f31756de45f1b619ee1d'
const INTEGRITY_MERGE = '4ba399f9f9528ab355b2c8fc6d703aa14b310414'
const PERCEPTION_SOURCE_SHA = '11f042e51c2bf517aeffd9c49deb08b2cf9477cc'
const PERCEPTION_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${PERCEPTION_SOURCE_SHA}`
const AUDIO_PREPROCESSOR_COMMIT = 'dfc29e43598a3feda54ae5127912b7b0ec3299bd'
const SANDBOX_MULTIMODAL_COMMIT = 'eaa2789081ba7b81901ba977006f9bfd6534a0c1'
const DOCKER_ALWAYS_COMMIT = '6ac8a830a325eb95aec5fb89f38a5e9312ea1b2a'
const PREPROCESSOR_RECORD_COMMIT = '4306fa55d5df32314c449e89243638c24e1d686a'
const EXP027_HF_REVISION = '830d476f24da9d842882ac69ed785c546b362a91'
/** main on 2026-12-22, the day the two notes below were rewritten. */
const REWRITE_SOURCE_SHA = 'e47ec38941b509664aa1d914f4f68cdf4af742d9'
const REWRITE_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${REWRITE_SOURCE_SHA}`
const SUCCESS_SOURCE_SHA = '865b3e43093ddcb6942f628eb81544e5de16e15c'
const SUCCESS_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${SUCCESS_SOURCE_SHA}`
const SUCCESS_CONTRACT_SHA = '99601b80b293364de29ce1d437712e6d648ac648'
const SUCCESS_CONTRACT_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${SUCCESS_CONTRACT_SHA}`
const SUCCESS_HF_REVISION = '47aed3c0b13eaa90eb02803bec9d5c75e559f416'
const SUCCESS_HF = `https://huggingface.co/datasets/HyeonSang/exp026_sandbox_skills_multimodal`

export const journalArticles: JournalArticle[] = [
  {
    ...journalCatalog['when-more-prompt-is-less'],
    dek: 'baseline 뒤 Elicit은 5단계 검증을 도입했고, headless-Elicit은 그중 화면 검사를 프로그램 검사로 바꿨다. 완료율과 Self-QA가 같은 답을 주는지 exp001–005의 설계와 결과를 분리해 읽었다.',
    thesis: '이 기록에서 두 Elicit 실행은 baseline보다 적은 작업을 완료했지만, 끝까지 살아남은 결과의 자기평가는 서로 다른 방향으로 움직였다.',
    publishedAt: '2026-07-16',
    period: 'exp001 → exp005',
    readingMinutes: 8,
    benchmark: { kind: 'prompt-complexity' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'prompt-complexity',
      alt: 'exp003 baseline의 기본 계약과 exp004·005 Elicit의 5단계 검증 구조, 완료 작업 및 Self-QA를 비교하는 시각화',
      caption: '측정값은 benchmark report에서, 검증 구조는 각 experiment YAML에서 읽는다.',
    },
    comparisonChart: {
      kind: 'dual',
      title: '완료율은 내려갔고 Self-QA는 돌아왔다',
      description: 'subprocess로 실행한 exp003·004·005에서 완료율은 계속 낮아졌지만, Self-QA는 Elicit에서 하락한 뒤 headless-Elicit에서 baseline 수준으로 회복했다.',
      primary: { label: 'Completion', unit: '%', color: '#2563eb', domain: [0, 100] },
      secondary: { label: 'Self-QA', unit: '/10', color: '#059669', domain: [0, 10] },
      data: [],
      caveat: 'Self-QA는 외부 채점이 아니라 점수가 존재하는 결과의 자기평가다. exp004는 LibreOffice 설치 설정, exp005는 resume round도 함께 바뀌어 프롬프트 단독 효과로 읽을 수 없다.',
    },
    sections: [
      {
        heading: '질문: 검증을 더 많이 시키면 더 잘 끝낼까',
        paragraphs: [
          '이 글에서 Elicit은 별도 모델이나 서비스가 아니라, 모델에게 산출물 생성 뒤 5단계 렌더링·점검과 신뢰도 보고를 시키는 GDPVal 연구의 프롬프트 전략이다. headless-Elicit은 그중 화면으로 PNG를 보는 두 번째 단계를 Pillow 검사로 바꾼 버전이다.',
          '첫 baseline은 비교적 짧았다. 실제 파일을 만들고, 참조 파일 구조를 살피고, 결과를 plain-text로 요약하라는 정도였다. Elicit은 여기에 PDF 변환, 폰트와 PNG 확인, 5단계 검사, 마지막 CONFIDENCE 보고를 더했다. headless-Elicit은 나머지 네 단계를 유지하고 이미지 확인 방식만 화면 없는 runner에 맞췄다.',
          '가설은 자연스러웠다. 산출물을 더 꼼꼼히 확인하라고 하면 실행 성공과 결과의 자기평가가 함께 좋아질 것이라고 예상했다. 이 글은 그 두 신호가 실제로 같은 답을 줬는지 묻는다.',
        ],
      },
      {
        heading: '방법: 실행 모드를 섞지 않았다',
        paragraphs: [
          'exp001과 exp002는 code interpreter에서 baseline과 Elicit을 비교하도록 설계됐다. 하지만 현재 저장소와 공개 인덱스에는 이 canonical 두 실행의 report가 없다. 설정 차이는 읽을 수 있어도 성능 차이를 말할 수는 없다.',
          '수치 비교는 같은 GPT-5.2-chat을 subprocess로 실행한 exp003, exp004, exp005로 한정했다. exp003은 baseline, exp004는 Elicit, exp005는 headless-Elicit이다. 다만 완전한 prompt-only A/B는 아니다. exp004에서는 LibreOffice 설치 설정이 함께 바뀌었고, exp005에서는 resume_max_rounds가 2에서 1로 줄었다.',
        ],
        callout: 'exp005 YAML의 생성일은 2026-02-28인데 report date는 2026-02-27이다. 저장소에는 이 불일치의 설명이 없어 날짜 순서를 성능 원인으로 사용하지 않았다.',
      },
      {
        heading: '결과: 두 메트릭이 갈라졌다',
        paragraphs: [],
        benchmarkNarrative: 'prompt-complexity-results',
      },
      {
        heading: '해석: 살아남은 결과의 평균은 전체 커버리지가 아니다',
        paragraphs: [
          'Self-QA 평균은 점수가 존재하는 결과를 중심으로 계산된다. 실행 단계에서 탈락해 산출물을 만들지 못한 작업은 높은 품질로 복구된 것이 아니라 평균 바깥으로 빠질 수 있다. 그래서 Self-QA가 비슷하다는 사실은 같은 수의 업무를 같은 품질로 끝냈다는 뜻이 아니다.',
          'headless-Elicit이 보여준 것은 더 좁은 주장이다. 끝까지 도달한 결과의 자기평가는 baseline 수준으로 돌아왔지만, 전체 작업을 끝까지 통과시키는 능력은 돌아오지 않았다. 품질 게이트와 커버리지를 한 숫자로 합치면 이 차이가 사라진다.',
        ],
      },
      {
        heading: '실패: 검증 절차가 새로운 실패 표면이 됐다',
        paragraphs: [
          'exp004 report에는 `soffice`를 찾지 못한 실패가 반복된다. 더 많은 문서 검사를 요구했지만 runner가 그 도구를 안정적으로 제공하지 못하면 검증 단계 자체가 실행 실패가 된다.',
          'exp005에서는 `CONFIDENCE[...]`가 실행 코드로 새어 들어가 NameError를 만든 사례가 반복된다. 결과를 설명하기 위한 출력 규약이 코드 경계와 섞인 것이다. 길어진 검증 프롬프트에는 모델이 지켜야 할 계약뿐 아니라 잘못 해석할 수 있는 표면도 함께 들어왔다.',
        ],
      },
      {
        heading: '결정: 검증을 버리지 않고 가볍게 만들기',
        paragraphs: [
          '후속 exp006은 검증 자체를 포기하지 않았다. 토큰 여유를 16k로 늘리고, 검사를 lightweight하게 줄였으며, CONFIDENCE를 코드 블록 밖에 두도록 경계를 명시했다. 더 많은 문장을 추가하는 대신 실패하기 쉬운 계약을 짧고 분명하게 다시 배치했다.',
          '따라서 이 실험의 결론은 “짧은 프롬프트가 항상 낫다”가 아니다. 검증 지시는 실행 환경이 실제로 지원하고, 코드와 설명의 경계가 분명하며, 실패 시 무엇을 복구할지 알 수 있을 때만 도움이 된다. 복잡성은 품질을 공짜로 올리는 장식이 아니라 운영 비용을 가진 설계 변수였다.',
        ],
      },
    ],
    evidence: [
      {
        label: 'GDPVal 연구 Appendix A.3',
        detail: 'Elicit Capabilities 프롬프트의 원문과 5단계 검사 설계',
        href: 'https://arxiv.org/pdf/2510.04374#page=37',
      },
      {
        label: 'exp001 baseline 설정',
        detail: 'code interpreter baseline의 파일 생성·참조 검사 suffix',
        href: `${REPO}/batch-runner/experiments/exp001_GPT52Chat_baseline.yaml`,
      },
      {
        label: 'exp002 Elicit 설정',
        detail: '추가된 5단계 검사와 CONFIDENCE 규약',
        href: `${REPO}/batch-runner/experiments/exp002_GPT52Chat_elicit.yaml`,
      },
      {
        label: 'exp003 baseline 리포트',
        detail: 'subprocess baseline의 report와 결과 원문',
        href: `${REPO}/batch-runner/results/exp003_GPT52Chat_baseline_runner_exec/report/report.md`,
      },
      {
        label: 'exp004 Elicit 리포트',
        detail: 'Elicit report와 반복된 soffice 실행 실패 원문',
        href: `${REPO}/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/report/report.md`,
      },
      {
        label: 'exp005 headless-Elicit 리포트',
        detail: 'headless-Elicit report와 CONFIDENCE NameError 원문',
        href: `${REPO}/batch-runner/results/exp005_GPT52Chat_elicit_v2_runner_exec/report/report.md`,
      },
      {
        label: 'exp006 후속 설정',
        detail: '16k, lightweight checks, 코드 블록 밖 CONFIDENCE로 이어진 결정',
        href: `${REPO}/batch-runner/experiments/exp006_GPT52Chat_token16k_lite_elicit.yaml`,
      },
    ],
  },
  {
    ...journalCatalog['360-minute-experiment'],
    dek: '장시간 CI 제한은 단순한 운영 불편이 아니었다. 어떤 작업이 결과에 남는지를 바꾸는 실험 조건이었다.',
    thesis: '시간 제한을 무시한 벤치마크는 모델뿐 아니라 실행 순서와 복구 전략까지 함께 측정하게 된다.',
    publishedAt: '2026-07-15',
    period: '2026-03 — 2026-07',
    readingMinutes: 8,
    readingStyle: 'reflective',
    featured: true,
    benchmark: { kind: 'runtime' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'runtime',
      alt: 'watchdog, 중단 사건, step ceiling, job cap으로 이어지는 실행 시간 경계',
      caption: '측정값은 workflow 정책, incident 기록, experiment report에서 읽는다.',
    },
    comparisonChart: {
      kind: 'stacked',
      title: 'exp026 resume round별 회복 결과',
      description: '각 resume round의 attempted, recovered, still_failed를 report snapshot에서 비교한다.',
      primary: { label: 'Recovered', unit: ' tasks', color: '#059669' },
      secondary: { label: 'Still failed', unit: ' tasks', color: '#e11d48' },
      data: [],
      caveat: '각 막대의 합은 해당 round에서 다시 시도한 작업 수다. 외부 품질 점수가 아니라 실행 복구 결과다.',
    },
    sections: [
      {
        label: '사건',
        heading: '같은 220개, 서로 다른 시간',
        paragraphs: [],
        benchmarkNarrative: 'runtime-incident',
      },
      {
        label: '편향',
        heading: '빠른 작업만 남는 편향',
        paragraphs: [
          '중간에 종료된 실행을 처음부터 다시 시작하면 비용만 늘어나는 것이 아니다. 매번 앞쪽의 빠른 작업은 반복되고 뒤쪽의 느린 작업은 관측되지 않는다. 실행 순서가 표본 선택기가 되는 셈이다.',
          '필요한 것은 단순 재시도가 아니라, 완료된 작업을 정확히 식별하고 같은 입력으로 이어 실행해도 결과가 중복되거나 덮어써지지 않는 복구 계약이었다.',
        ],
        points: [
          '작업별 상태를 즉시 progress에 기록한다.',
          '다음 job이 읽을 checkpoint를 원격 저장소에 남긴다.',
          '시간이 다 되기 전에 스스로 종료하고 후속 relay를 시작한다.',
          '이미 완료된 작업은 건너뛰되 실패 상태는 정책에 따라 다시 시도한다.',
        ],
      },
      {
        label: '대응',
        heading: 'Checkpoint, watchdog, relay',
        paragraphs: [],
        benchmarkNarrative: 'runtime-policy',
      },
      {
        label: '결과',
        heading: '복구가 만든 새로운 경계',
        paragraphs: [],
        benchmarkNarrative: 'runtime-results',
      },
      {
        label: '결정',
        heading: '시간 제한도 실험 조건이다',
        paragraphs: [
          '가장 큰 교훈은 CI 안정성을 벤치마크 바깥의 문제로 취급할 수 없다는 점이다. 특정 형식이나 도메인의 작업이 더 오래 걸린다면 시간 제한은 해당 도메인을 체계적으로 덜 관측하게 만든다.',
          '그래서 이후 기록에서는 실행 완료, 복구 완료, 파일 생성, Self-QA, 외부 채점을 서로 다른 층으로 분리한다. 하나의 success 비트가 이 모든 의미를 대신하지 않도록 하는 것이 다음 실험의 출발점이 됐다.',
        ],
      },
    ],
    evidence: [
      {
        label: 'Workflow 변경 기록',
        detail: 'exp025 중단 사건과 watchdog, step ceiling, relay 도입 기록',
        href: `${REPO}/CHANGELOG.md`,
      },
      {
        label: 'exp026 공개 self-report',
        detail: '최종 실행 지표와 두 resume round의 attempted/recovered/still_failed 기록',
        href: `${HF_EXP026}/blob/main/self_report.json`,
      },
      {
        label: 'exp025 리포트',
        detail: '중단 사건 전후 실행 결과와 resume round 원문',
        href: `${REPO}/batch-runner/results/exp025_GPT54_high_postfix/report/report.md`,
      },
    ],
  },
  {
    ...journalCatalog['honest-pipeline-lower-score'],
    dek: '같은 checked-in 설정의 두 실행에서 완료율은 달랐고, 그 사이 success를 기록하는 규칙도 바뀌었다. 관측된 차이와 측정 정의의 변화를 인과로 섞지 않고 읽었다.',
    thesis: '두 실행의 완료율 차이는 관측 사실이고, success 규칙의 변화도 코드로 확인된다. 그러나 하나를 다른 하나의 원인으로 배분할 실행 정체성은 남아 있지 않다.',
    thesisCitations: ['exp013-report', 'exp025-report', 'measurement-contract'],
    publishedAt: '2026-07-15',
    period: 'exp013 → exp025',
    readingMinutes: 7,
    readingStyle: 'reflective',
    benchmark: { kind: 'integrity' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'integrity',
      alt: 'exp013과 exp025의 관측 완료율과 success 기록 규칙 변화를 분리해 비교하는 시각화',
      caption: '측정값은 report snapshot에서, 판정 규칙은 pinned git history에서 읽는다.',
    },
    comparisonChart: {
      kind: 'bar',
      title: '무결성 수정 전후의 실행 완료율',
      description: '두 report snapshot의 관측 완료율을 나란히 놓되, 차이를 수정의 효과로 해석하지 않는다.',
      primary: { label: 'Completion', unit: '%', color: '#b45309', domain: [0, 100] },
      data: [],
      caveat: '두 실행은 success 판정과 qa_failed 재시도 의미가 다르다. 순수한 모델 성능 전후 비교가 아니다.',
    },
    sections: [
      {
        label: '관측',
        heading: '먼저, 숫자가 달라졌다',
        paragraphs: [],
        paragraphCitations: [
          ['exp013-report', 'exp025-report'],
          ['pr38-merge', 'measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-observation',
      },
      {
        label: '불변식',
        heading: '실행되지 않은 파일 힌트',
        paragraphs: [],
        paragraphCitations: [
          ['available-files-before'],
          ['available-files-after', 'measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-available-files',
      },
      {
        label: '판정',
        heading: '기록되지 않은 qa_failed',
        paragraphs: [],
        paragraphCitations: [
          ['qa-failed-before'],
          ['qa-failed-after', 'measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-qa-failed',
      },
      {
        label: '비교',
        heading: '같은 자, 다른 규칙',
        paragraphs: [],
        paragraphCitations: [
          ['exp013-config', 'exp025-config'],
          ['measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-comparison',
        callout: '관측된 차이는 사실이다. 그 차이의 원인을 하나의 수정에 배분할 증거는 없다.',
        calloutCitations: ['measurement-contract'],
      },
      {
        label: '결정',
        heading: '지표보다 의미를 버전 관리하기',
        paragraphs: [],
        paragraphCitations: [
          ['pr38-merge', 'measurement-contract'],
          ['measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-decision',
      },
    ],
    evidence: [
      {
        id: 'exp013-report',
        label: 'exp013 report snapshot과 상세',
        detail: 'PR #38 이전 실행의 summary와 task-level 상세. 본문은 배포 시점 reports-index snapshot의 완료율·success·error·Self-QA를 사용한다.',
        source: 'reports-index.json → /experiments/exp013',
        href: 'https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp013',
      },
      {
        id: 'exp025-report',
        label: 'exp025 report snapshot과 상세',
        detail: 'PR #38 이후 실행의 summary와 task-level 상세. exp013과 같은 checked-in condition이지만 실행 시점 정체성은 완전히 고정되지 않았다.',
        source: 'reports-index.json → /experiments/exp025',
        href: 'https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp025',
      },
      {
        id: 'available-files-before',
        label: '_AVAILABLE_FILES 수정 전 실행 경로',
        detail: '원본 solution.py를 먼저 기록한 뒤 메모리의 code 문자열에만 파일 힌트를 붙였다. 이후 write가 없어 subprocess가 변경 전 파일을 실행했다.',
        source: 'subprocess_runner.py@2b41c06 · L244-L272',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_PARENT}/batch-runner/core/subprocess_runner.py#L244-L272`,
      },
      {
        id: 'available-files-after',
        label: '_AVAILABLE_FILES 수정 후 실행 경로',
        detail: '헤더를 붙인 code를 subprocess 실행 전에 code_path에 다시 기록해 약속한 실행 환경과 실제 파일을 일치시켰다.',
        source: 'subprocess_runner.py@4e0e43d · L244-L276',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_FIX}/batch-runner/core/subprocess_runner.py#L244-L276`,
      },
      {
        id: 'qa-failed-before',
        label: 'qa_failed 수정 전 판정 경로',
        detail: 'Self-QA 재시도를 소진한 determined failure가 best_result의 status를 바꾸지 않은 채 루프를 빠져나갈 수 있었다.',
        source: 'step2_run_inference.py@2b41c06 · L1146-L1158',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_PARENT}/batch-runner/step2_run_inference.py#L1146-L1158`,
      },
      {
        id: 'qa-failed-after',
        label: 'qa_failed 수정 후 판정 경로',
        detail: 'determined QA failure에 qa_failed status를 기록해 retry·resume·summary 경로가 실제로 작동하도록 했다.',
        source: 'step2_run_inference.py@4e0e43d · L1147-L1166',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_FIX}/batch-runner/step2_run_inference.py#L1147-L1166`,
      },
      {
        id: 'exp013-config',
        label: 'exp013 checked-in 비교 설정',
        detail: 'Azure GPT-5.4 high, QA 기준, subprocess timeout·token·resume·relay 설정을 검증한 비교 전 실행 설정.',
        source: `exp013_GPT54_reasoning_high.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L33-L214`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp013_GPT54_reasoning_high.yaml#L33-L214`,
      },
      {
        id: 'exp025-config',
        label: 'exp025 checked-in 비교 설정',
        detail: 'exp013과 data.filter, condition_a, execution projection이 동일한지 generator가 직접 비교하는 수정 후 실행 설정.',
        source: `exp025_GPT54_high_postfix.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L36-L217`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp025_GPT54_high_postfix.yaml#L36-L217`,
      },
      {
        id: 'pr38-merge',
        label: 'PR #38 변경 묶음과 후속 정리',
        detail: 'core fix, review follow-up, merge 경계를 함께 확인한다. Anthropic content parsing fix는 두 Azure 실행 비교에는 적용되지 않는다.',
        source: `merge ${INTEGRITY_MERGE.slice(0, 7)} · follow-up ${INTEGRITY_FOLLOWUP.slice(0, 7)}`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${INTEGRITY_MERGE}`,
      },
      {
        id: 'measurement-contract',
        label: '측정 해석 계약과 인과 제한',
        detail: '관측 차이와 판정 의미 변화를 함께 기록하되, 누락된 실행 Git·입력 revision·Azure model revision·runner identity 때문에 causal_attribution은 false로 고정한다.',
        source: `integrity-incidents.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L1-L46`,
        href: `${INTEGRITY_SOURCE}/data/notes/integrity-incidents.yaml#L1-L46`,
      },
    ],
  },
  {
    ...journalCatalog['from-audio-to-multimodal-sandbox'],
    dek: '녹음 파일을 고치는 일을 AI에게 맡겼는데, 그 AI는 소리를 듣지 못했습니다. 그래서 다른 모델이 먼저 듣고 글로 적어 주게 했고, 나중에는 영상도 같은 방식으로 보게 했습니다. 세 번의 실험에서 숫자가 어떻게 달라졌는지, 왜 아직 "듣게 해 주니 나아졌다"고 말할 수 없는지를 적었습니다.',
    background: {
      paragraphs: [
        'GDPval RealWorks는 OpenAI가 공개한 실제 업무 과제 220개를 AI에게 맡겨 보고, 그 과정과 결과를 기록하는 프로젝트입니다. 이 글은 녹음, 영상 편집, 기사 작성 같은 정보 산업 과제 25개를 다룹니다. 예를 들면 데모 곡의 베이스 연주에서 틀린 음을 찾아 고치고, 다른 악기와 다시 섞어 달라는 과제가 있습니다.',
        '우리가 쓴 모델은 글로 된 지시를 읽고 파이썬 코드를 써서 결과 파일을 만듭니다. 소리 파일이 있으면 코드로 길이나 음량을 잴 수는 있지만 직접 듣지는 못합니다. 모델에게 무엇을 더해 주면 이런 과제를 해낼 수 있을지, 2026년 3월과 7월에 세 번 시험했습니다.',
        '3월 5일의 exp011에서는 소리 파일을 다루는 도구를 설치해 줬습니다. 3월 8일의 exp012에서는 소리를 들을 수 있는 다른 모델이 먼저 듣고 글로 적어 주게 했습니다. 7월 10일의 exp026에서는 모델을 GPT-5.2-chat에서 GPT-5.4로 바꾸고, 영상도 같은 방식으로 보게 했습니다. exp011과 exp026은 220개를 모두 돌린 실험이라 여기서는 정보 산업 25개만 떼어 보고, exp012는 처음부터 그 25개만 돌렸습니다.',
      ],
      terms: ['gdpval', 'experiment', 'successRate', 'selfQa', 'sandbox', 'reasoning'],
    },
    thesis: '소리를 듣는 모델을 붙인 뒤에도 "성공"으로 기록된 과제는 늘지 않았습니다. 하지만 소리 파일이 딸린 과제는 25개 중 4개뿐이고 모델과 성공 기준도 함께 바뀌어서, 듣게 한 것이 도움이 됐는지는 이 기록으로 알 수 없습니다.',
    thesisCitations: ['exp011-report', 'exp012-report', 'exp026-report', 'audio-tasks', 'success-rule', 'perception-contract'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-22',
    period: '2026년 3월과 7월의 실험',
    readingMinutes: 9,
    benchmark: { kind: 'perception' },
    readingStyle: 'reflective',
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'perception',
      alt: '세 실험에서 모델에게 더해 준 것과 성공으로 기록된 과제 수를 나란히 놓은 그림',
      caption: '카드마다 모델에게 더해 준 것과 "성공"으로 기록된 과제 수를 적었습니다. 하나가 다른 하나의 원인이라는 뜻은 아닙니다.',
    },
    comparisonChart: {
      kind: 'dual',
      title: '정보 산업 과제의 성공률과 자체 점검 점수',
      description: '세 실험에서 성공으로 기록된 비율과, 모델이 자기 결과물에 매긴 점수입니다.',
      primary: { label: '성공률', unit: '%', color: '#2563eb', domain: [0, 100] },
      secondary: { label: '자체 점검 점수', unit: '/10', color: '#b45309', domain: [0, 10] },
      data: [],
      caveat: '한 가지만 바꿔 비교한 실험이 아닙니다. 모델, 실행 방식, 함께 준 도구, 듣고 보는 단계, 돌린 과제의 범위가 모두 달랐고, "성공"을 정하는 기준도 5월에 바뀌었습니다.',
    },
    sections: [
      {
        label: '첫 번째 실험',
        heading: '파일을 여는 도구는 줬지만 소리를 들려주지는 못했다',
        benchmarkNarrative: 'perception-baseline',
        paragraphs: [],
        paragraphCitations: [
          ['exp011-config'],
          ['file-preview'],
          ['exp011-report', 'perception-contract'],
        ],
      },
      {
        label: '두 번째 실험',
        heading: '다른 모델이 먼저 듣고 글로 적어 주게 했다',
        benchmarkNarrative: 'perception-audio',
        paragraphs: [],
        paragraphCitations: [
          ['exp012-config', 'audio-history'],
          ['exp012-report', 'audio-tasks'],
          ['exp012-config', 'perception-contract'],
          ['exp012-config', 'exp012-report', 'perception-contract'],
        ],
      },
      {
        label: '세 번째 실험',
        heading: '영상도 보게 하면서 다른 것까지 함께 바꿨다',
        benchmarkNarrative: 'perception-sandbox',
        paragraphs: [],
        paragraphCitations: [
          ['exp026-config', 'sandbox-history', 'audio-tasks'],
          ['exp026-config', 'exp026-runner', 'docker-history'],
        ],
      },
      {
        label: '결과',
        heading: '성공한 과제 수를 그대로 비교할 수 없는 이유',
        benchmarkNarrative: 'perception-results',
        paragraphs: [],
        paragraphCitations: [
          ['exp011-report', 'exp012-report', 'exp026-report'],
          ['success-rule', 'exp011-config'],
          ['exp011-report', 'exp012-report', 'exp026-report', 'success-rule'],
          ['exp011-report', 'exp012-report', 'exp026-report', 'latency-clock'],
        ],
        calloutCitations: ['exp012-config', 'exp026-config', 'perception-contract'],
      },
      {
        label: '과제별로 보기',
        heading: '실패는 영상 과제에서 나왔고, 소리 과제는 모두 "성공"이었다',
        benchmarkNarrative: 'perception-failure',
        paragraphs: [],
        paragraphCitations: [
          ['exp012-report', 'exp026-report', 'exp026-failure', 'audio-tasks'],
          ['exp026-report', 'exp026-config', 'perception-contract'],
          ['exp011-report', 'exp012-report', 'exp027-record'],
          ['exp011-report', 'exp012-report', 'exp026-report', 'perception-contract'],
        ],
      },
      {
        label: '그 뒤',
        heading: '설정에 넣은 것과 실제로 일어난 일을 따로 기록한다',
        benchmarkNarrative: 'perception-decision',
        paragraphs: [],
        paragraphCitations: [
          ['perception-contract', 'audio-history', 'sandbox-history', 'docker-history'],
          ['listening-record', 'exp027-record'],
          ['listening-record', 'exp026-config'],
          ['december-check'],
          ['december-check', 'exp027-record'],
        ],
        points: [
          '말할 수 있는 것: 세 실험에 무엇을 넣었는지, 성공 수와 점수와 시간이 얼마로 기록됐는지',
          '말할 수 없는 것: 소리를 듣게 한 것이 결과물을 낫게 했는지',
          '아직 필요한 것: 듣는 단계만 켜고 끈 비교, 그리고 결과물을 따로 채점한 점수',
        ],
      },
    ],
    evidence: [
      {
        id: 'exp011-report',
        label: 'exp011 보고서',
        detail: '과제 220개를 모두 돌린 결과입니다. 위쪽 표에 정보 산업(Information) 25개의 성공 수, 자체 점검 점수, 걸린 시간이 있습니다. 아래로 내리면 과제별 상태와 지적 사항이 나옵니다. 따로 채점한 점수는 없습니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L75`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp011_GPT52Chat_domain_packages/report/report.md#L1-L75`,
      },
      {
        id: 'exp012-report',
        label: 'exp012 보고서',
        detail: '정보 산업 과제 25개만 돌린 결과입니다. 과제별 상태와 점수, 실패한 과제의 이유를 볼 수 있습니다. 보고서 날짜가 설정 파일의 작성일과 다르다는 것도 여기서 확인됩니다. 따로 채점한 점수는 없습니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L72`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp012_GPT52Chat_audio_multiagent/report/report.md#L1-L72`,
      },
      {
        id: 'exp026-report',
        label: 'exp026 보고서',
        detail: '과제 220개를 샌드박스에서 돌린 결과입니다. 정보 산업 25개의 성공 수와 점수, 시간이 있고, 아래쪽 표에 과제별 상태가 있습니다. 점수는 모두 모델이 스스로 매긴 것이고, 따로 채점하기 전의 기록입니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L75`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1-L75`,
      },
      {
        id: 'exp011-config',
        label: 'exp011 설정 파일',
        detail: '24비트 WAV 오류를 줄여 보려고 이 실험을 했다는 설명과, 모델에게 알려 준 도구 목록이 있습니다. 소리를 듣는 단계는 들어 있지 않습니다. 자체 점검의 기준 점수 5점도 여기에 적혀 있습니다.',
        source: `exp011_GPT52Chat_domain_packages.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L180`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp011_GPT52Chat_domain_packages.yaml#L1-L180`,
      },
      {
        id: 'exp012-config',
        label: 'exp012 설정 파일',
        detail: '소리 파일이 있을 때만 gpt-audio-1.5를 부르고 그 답을 지시문 앞에 붙이라는 설정입니다. 소리가 중요한 과제가 17개라는 머리말과 3월 9일이라는 작성일도 볼 수 있습니다.',
        source: `exp012_GPT52Chat_audio_multiagent.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L18, L147-L165`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml#L1-L165`,
      },
      {
        id: 'exp026-config',
        label: 'exp026 설정 파일',
        detail: '모델 GPT-5.4, 소리와 영상을 분석하는 단계, 영상에서 뽑는 장면 수, 도구와 설명서 묶음(Skills), 샌드박스 설정이 한 파일에 있습니다. 추론 강도는 "low(낮음)"로 적혀 있습니다.',
        source: `exp026_sandbox_skills_multimodal.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L50-L270`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml#L50-L270`,
      },
      {
        id: 'exp026-runner',
        label: '샌드박스를 쓸 수 없을 때의 처리',
        detail: 'Docker나 샌드박스 이미지가 없으면 다른 방식으로 넘어가지 않고 오류(backend_unavailable)로 끝내는 코드입니다.',
        source: `sandbox_runner.py@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1034-L1053`,
        href: `${PERCEPTION_SOURCE}/batch-runner/core/sandbox_runner.py#L1034-L1053`,
      },
      {
        id: 'exp026-failure',
        label: 'exp026에서 영상 과제가 멈춘 이유',
        detail: '보고서의 실패 분석 부분입니다. 광고 영상 과제 하나가 영상 편집 도구 MoviePy에 맞지 않는 값을 넘겨 멈췄다고 적혀 있습니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1548`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1548`,
      },
      {
        id: 'audio-history',
        label: '소리를 듣는 단계를 처음 넣은 변경',
        detail: '2026년 3월 9일의 코드 변경입니다. 듣는 모델을 부르는 코드와 exp012 설정 파일이 함께 들어왔습니다.',
        source: `${AUDIO_PREPROCESSOR_COMMIT.slice(0, 7)} · 2026-03-09`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${AUDIO_PREPROCESSOR_COMMIT}`,
      },
      {
        id: 'sandbox-history',
        label: '샌드박스와 영상 분석을 넣은 변경',
        detail: '2026년 7월 7일의 코드 변경입니다. 샌드박스, 도구와 설명서 묶음, 영상을 보는 단계가 한꺼번에 들어온 것을 볼 수 있습니다.',
        source: `${SANDBOX_MULTIMODAL_COMMIT.slice(0, 7)} · 2026-07-07`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${SANDBOX_MULTIMODAL_COMMIT}`,
      },
      {
        id: 'docker-history',
        label: '샌드박스를 필수로 바꾼 변경',
        detail: '2026년 7월 9일의 코드 변경입니다. exp026이 샌드박스 없이 조용히 돌아가는 일이 없도록 설정을 바꿨습니다.',
        source: `${DOCKER_ALWAYS_COMMIT.slice(0, 7)} · 2026-07-09`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${DOCKER_ALWAYS_COMMIT}`,
      },
      {
        id: 'perception-contract',
        label: '이 글이 지키는 해석 규칙',
        detail: '세 실험에서 확인된 것과 모르는 것을 적어 둔 파일입니다. 듣는 모델을 실제로 부른 횟수와 따로 채점한 품질은 "모름"으로, 숫자가 달라진 원인은 "말할 수 없음"으로 되어 있습니다.',
        source: 'data/notes/perception-pipeline.yaml · generated evidence contract',
        href: `${REPO}/data/notes/perception-pipeline.yaml`,
      },
      {
        id: 'audio-tasks',
        label: '소리 파일이 딸린 과제 목록',
        detail: '과제 220개 가운데 소리 파일이 딸린 4개의 파일 수와 크기를 정리한 표입니다. 영상 파일이 딸린 과제 하나는 소리 파일이 없어 따로 적혀 있습니다. 2026년 12월에 쓴 실험 계획서의 일부입니다.',
        source: `astra-preregistration-amendment-10.md@${REWRITE_SOURCE_SHA.slice(0, 7)} · L21-L41`,
        href: `${REWRITE_SOURCE}/docs/astra-preregistration-amendment-10.md#2-the-four-tasks`,
      },
      {
        id: 'file-preview',
        label: '모델에게 파일을 소개하는 코드',
        detail: '엑셀, 워드, PDF는 내용을 글로 뽑아 주고, 소리 파일처럼 그 밖의 파일은 이름과 크기에 "preview not supported"라는 말만 붙이는 부분입니다.',
        source: `file_preview.py@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L54-L82`,
        href: `${PERCEPTION_SOURCE}/batch-runner/core/file_preview.py#L54-L82`,
      },
      {
        id: 'success-rule',
        label: '"성공" 기준을 고친 변경',
        detail: '2026년 5월 17일의 코드 변경입니다. step2_run_inference.py 부분을 보면, 자체 점검이 기준에 못 미친 과제를 성공으로 두지 않고 qa_failed(점검 탈락)로 적게 했습니다. 그래야 다시 돌릴 대상에도 들어간다는 설명이 있습니다.',
        source: `${INTEGRITY_FIX.slice(0, 7)} · 2026-05-17`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${INTEGRITY_FIX}`,
      },
      {
        id: 'latency-clock',
        label: '시간을 재기 시작하는 위치',
        detail: '소리와 영상을 분석하는 단계가 끝난 다음에 시계를 시작하는 코드입니다.',
        source: `step2_run_inference.py@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1417-L1439`,
        href: `${PERCEPTION_SOURCE}/batch-runner/step2_run_inference.py#L1417-L1439`,
      },
      {
        id: 'listening-record',
        label: '과제별로 듣기 기록을 남기기 시작한 변경',
        detail: '2026년 7월 14일의 코드 변경입니다. 듣거나 보는 단계를 불렀는지, 답이 몇 글자였는지를 과제마다 적게 했습니다. 함께 들어온 EXP027_SUBPROCESS_BRIDGE50.md에는 추론 강도 값이 전달되지 않았다는 설명이 있습니다.',
        source: `${PREPROCESSOR_RECORD_COMMIT.slice(0, 7)} · 2026-07-14`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${PREPROCESSOR_RECORD_COMMIT}`,
      },
      {
        id: 'exp027-record',
        label: 'exp027의 과제별 기록',
        detail: '과제 원문과 함께, 듣거나 보는 모델이 답한 글자 수가 preprocessors라는 항목에 적혀 있습니다. 과제 50개 중 소리 파일이 딸린 4개는 모두 답이 돌아왔고, 나머지 46개는 소리 파일이 없어 건너뛰었습니다.',
        source: `self_report.json@${EXP027_HF_REVISION.slice(0, 7)} · task_results[].observability.preprocessors · sha256 783183db…`,
        href: `https://huggingface.co/datasets/HyeonSang/exp027_GPT54_default_subprocess_bridge50/blob/${EXP027_HF_REVISION}/self_report.json`,
      },
      {
        id: 'december-check',
        label: '12월에 확인한 듣기 기록',
        detail: '듣는 모델에게 보낸 소리 파일 7개 중 3개가 거절된 표, 돌아온 답의 길이, 뒷부분이 잘린 파일의 목록이 있습니다. 같은 문서 아래쪽에는 앞으로 할 듣기 시험의 계획이 있습니다.',
        source: `astra-preregistration-amendment-11.md@${REWRITE_SOURCE_SHA.slice(0, 7)} · L7-L46`,
        href: `${REWRITE_SOURCE}/docs/astra-preregistration-amendment-11.md#1-what-exp054-showed`,
      },
    ],
  },
  {
    ...journalCatalog['what-does-success-mean'],
    dek: 'AI에게 실제 업무 과제 220개를 맡겼더니 200개가 "성공"으로 기록됐습니다. 그 말을 믿어도 되는지 보려고 과제 두 개의 결과 파일을 직접 열어 봤습니다. 탈락으로 기록된 엑셀에는 있어야 할 회사 수백 곳이 빠져 있었고, 성공으로 기록된 발표 자료는 모양은 갖췄지만 내용이 맞는지 아직 아무도 확인하지 않았습니다.',
    background: {
      paragraphs: [
        'GDPval RealWorks는 OpenAI가 공개한 실제 업무 과제 220개를 AI에게 맡겨 보고, 그 과정과 결과 파일을 공개하는 프로젝트입니다. 이 글은 2026년 7월에 돌린 실험 exp026을 다룹니다. GPT-5.4가 과제마다 파이썬 코드를 쓰고, 그 코드를 인터넷이 막힌 샌드박스 안에서 돌려 엑셀이나 발표 자료를 만드는 방식이었습니다.',
        '우리 프로그램은 과제마다 "성공"인지 아닌지를 적습니다. 실행이 오류 없이 끝나고, 모델이 자기 결과물에 스스로 매긴 점수가 10점 만점에 5점 이상이면 성공입니다. 5점에 못 미치면 "점검 탈락"으로 적습니다. 사람이나 다른 모델이 결과물을 확인하는 단계는 없었습니다.',
        '이렇게 센 exp026의 성공률이 90.9%입니다. 이 숫자를 업무에 참고하려면, 성공한 결과물을 그대로 넘겨도 되는지부터 알아야 합니다. 그래서 과제 두 개의 결과 파일을 하나씩 열어 확인했습니다.',
      ],
      terms: ['gdpval', 'experiment', 'successRate', 'selfQa', 'sandbox'],
    },
    thesis: '성공률 90.9%는 실행이 오류 없이 끝났고 모델이 자기 결과물에 10점 만점에 5점 이상을 준 과제의 비율입니다. 부탁한 내용이 다 들어 있는지, 전문가가 믿고 쓸 수 있는지는 이 숫자로 알 수 없고, 결과물을 따로 채점한 기록도 아직 없습니다.',
    thesisCitations: ['exp026-summary', 'success-rule', 'passing-score', 'success-contract', 'grades-today'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-22',
    period: '2026년 7월의 실험',
    readingMinutes: 7,
    benchmark: { kind: 'success' },
    readingStyle: 'reflective',
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'task-contrast',
      alt: '금융 분석가의 과제 두 개를 기록된 상태, 파일, 부탁한 내용, 자체 점검 순서로 비교한 그림',
      caption: '같은 직업의 과제를 같은 환경에서 풀었지만, 직접 열어 본 결과는 달랐습니다. 자체 점검 점수는 다른 사람이나 모델이 채점한 점수가 아닙니다.',
    },
    comparisonChart: {
      kind: 'bar',
      title: '모델이 두 결과물에 스스로 매긴 점수',
      description: '엑셀과 발표 자료의 자체 점검 점수입니다.',
      primary: { label: '자체 점검 점수', unit: '/10', color: '#b45309', domain: [0, 10] },
      data: [],
      caveat: '결과물을 만든 모델이 자기 것을 보고 매긴 점수입니다. 다른 사람이나 다른 모델이 채점한 점수가 아니며, exp026의 결과물을 따로 채점한 기록은 없습니다.',
    },
    sections: [
      {
        label: '시작',
        heading: '90.9%를 보고 일이 끝났다고 생각했다',
        benchmarkNarrative: 'success-expectation',
        paragraphs: [],
        paragraphCitations: [
          ['exp026-summary'],
          ['exp026-summary', 'success-contract'],
          ['success-rule', 'passing-score', 'exp026-summary'],
        ],
      },
      {
        label: '확인 방법',
        heading: '과제 두 개를 골라 파일을 직접 열었다',
        benchmarkNarrative: 'success-status',
        paragraphs: [],
        paragraphCitations: [
          ['workbook-row', 'briefing-row'],
          ['success-contract', 'grade-inventory'],
        ],
      },
      {
        label: '첫 번째 결과물',
        heading: '엑셀은 열렸지만 회사가 대부분 빠져 있었다',
        benchmarkNarrative: 'success-workbook',
        paragraphs: [],
        paragraphCitations: [
          ['workbook-prompt'],
          ['workbook-artifact', 'workbook-qa', 'success-contract'],
          ['workbook-artifact', 'sandbox-network'],
          ['workbook-row', 'workbook-qa'],
        ],
        callout: '실행은 오류 없이 끝났고 파일도 제대로 열렸습니다. 그래도 부탁한 회사 대부분이 빠져 있었습니다.',
        calloutCitations: ['workbook-artifact', 'success-contract'],
      },
      {
        label: '두 번째 결과물',
        heading: '발표 자료는 모양을 갖췄지만 내용은 확인하지 못했다',
        benchmarkNarrative: 'success-briefing',
        paragraphs: [],
        paragraphCitations: [
          ['briefing-prompt'],
          ['briefing-artifacts', 'success-contract'],
          ['briefing-artifacts', 'briefing-row', 'briefing-prompt'],
        ],
      },
      {
        label: '알게 된 것',
        heading: '"성공"이라는 기록만 보고 결과물을 넘길 수는 없다',
        benchmarkNarrative: 'success-interpretation',
        paragraphs: [],
        paragraphCitations: [
          ['success-contract', 'grade-inventory'],
          ['exp026-summary', 'workbook-qa', 'briefing-row', 'briefing-artifacts'],
        ],
      },
      {
        label: '바꾼 것',
        heading: '네 가지 질문에 따로 답하기로 했다',
        benchmarkNarrative: 'success-decision',
        paragraphs: [],
        paragraphCitations: [
          ['success-contract', 'sandbox-network'],
          ['exp026-summary', 'success-contract', 'readme-signals'],
          ['readme-signals', 'grade-inventory', 'grades-today'],
        ],
        points: [
          '실행: 프로그램이 오류 없이 끝났는가',
          '파일: 요청한 파일이 있고 제대로 열리는가',
          '내용: 부탁한 자료와 범위, 형식을 갖췄는가',
          '품질: 전문가가 보기에 정확하고 쓸모 있는가',
        ],
      },
    ],
    evidence: [
      {
        id: 'exp026-summary',
        label: 'exp026 보고서의 요약',
        detail: '성공한 과제 수, 다시 돌린 과제 수, 자체 점검 평균 점수가 적힌 부분입니다. 아래로 내리면 과제 220개의 상태와 점수 표가 있습니다. 따로 채점하기 전의 숫자입니다. 파일 생성 집계는 모두 0으로 적혀 있어 실제 결과 파일과 맞지 않으므로, 이 글에서는 쓰지 않았습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1-L56`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1-L56`,
      },
      {
        id: 'workbook-row',
        label: 'S&P 500 엑셀 과제의 기록',
        detail: '보고서의 과제 표에서 이 과제가 적힌 한 줄입니다. 상태(qa_failed, 점검 탈락), 다시 돌렸는지, 파일 수, 자체 점검 점수, 걸린 시간을 볼 수 있습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L221`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L221`,
      },
      {
        id: 'workbook-qa',
        label: '모델이 자기 엑셀에서 찾은 문제',
        detail: '자체 점검이 적은 세 가지 지적입니다. 회사 수가 모자라고, 업종 분류가 틀렸고, 공개 자료 대신 임시 자료를 썼다고 되어 있습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1073-L1077`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1073-L1077`,
      },
      {
        id: 'workbook-prompt',
        label: 'S&P 500 엑셀 과제의 원문',
        detail: '모델이 받은 업무 지시 전체가 들어 있는 실험 기록입니다. S&P 500의 모든 기업, 기준일, 인터넷에 공개된 자료, 정렬하기 쉬운 엑셀이라는 요구를 확인할 수 있습니다.',
        source: `self_report.json@${SUCCESS_HF_REVISION.slice(0, 7)} · task_results[135] · L5883-L5921 · sha256 ec93ad9a…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/self_report.json`,
      },
      {
        id: 'workbook-artifact',
        label: '직접 열어 본 엑셀 파일',
        detail: '모델이 낸 파일 그대로입니다. 첫 시트(Read Me)에 인터넷을 쓸 수 없었다는 설명이, 마지막 시트(Data Provenance)에 비어 있는 출처 칸이 있습니다. 나중에 파일이 바뀌어도 알 수 있게 고유 번호(sha256)를 적어 뒀습니다.',
        source: `sp500_pe_deep_dive.xlsx@${SUCCESS_HF_REVISION.slice(0, 7)} · sha256 fb26bf7b…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/deliverable_files/8079e27d-b6f3-4f75-a9b5-db27903c798d/sp500_pe_deep_dive.xlsx`,
      },
      {
        id: 'briefing-row',
        label: '발표 자료 과제의 기록',
        detail: '보고서의 과제 표에서 이 과제가 적힌 한 줄입니다. 상태(success, 성공), 다시 돌렸는지, 파일 수, 자체 점검 점수, 걸린 시간을 볼 수 있습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L223`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L223`,
      },
      {
        id: 'briefing-prompt',
        label: '발표 자료 과제의 원문',
        detail: '약 30장, 지역 경제와 기술·벤처 시장과 핀테크 시장, 파워포인트와 PDF라는 요구가 담긴 업무 지시입니다. 같은 기록에 자체 점검의 지적(없음)과 제안(출처와 나라별 우선순위를 보탤 것)도 있습니다.',
        source: `self_report.json@${SUCCESS_HF_REVISION.slice(0, 7)} · task_results[137] · L5963-L5999 · sha256 ec93ad9a…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/self_report.json`,
      },
      {
        id: 'briefing-artifacts',
        label: '직접 열어 본 발표 자료',
        detail: '모델이 낸 파워포인트와 PDF, 실행 기록 파일이 있는 폴더입니다. 발표 자료의 마지막 장에 인터넷 없이 만들었다는 설명이 있습니다.',
        source: `deliverable_files/9e8607e7…@${SUCCESS_HF_REVISION.slice(0, 7)}`,
        href: `${SUCCESS_HF}/tree/${SUCCESS_HF_REVISION}/deliverable_files/9e8607e7-a38a-491f-ace1-e5ea7dc477cb`,
      },
      {
        id: 'grade-inventory',
        label: '글을 처음 쓸 때의 채점 파일 목록',
        detail: '2026년 7월 20일의 채점 결과 폴더입니다. 시험용 파일과 exp003, exp998의 결과만 있고 exp026은 없습니다. 다른 실험의 점수를 exp026의 점수로 쓰지 않았고, exp026의 채점 파일이 생기면 이 페이지의 데이터를 만드는 과정이 멈추게 해 뒀습니다.',
        source: `data/grades@${SUCCESS_SOURCE_SHA.slice(0, 7)} · exp026 match 0`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/tree/${SUCCESS_SOURCE_SHA}/data/grades`,
      },
      {
        id: 'success-contract',
        label: '두 파일을 열어 잰 값과 모르는 것',
        detail: '시트 수, 회사 수, 장수처럼 파일을 직접 열어 잰 값과, 네 가지 질문, 아직 확인하지 못한 것을 적어 둔 파일입니다. 이 글의 숫자는 여기에서 읽어 옵니다.',
        source: `success-layers.yaml@${SUCCESS_CONTRACT_SHA.slice(0, 7)} · L1-L123`,
        href: `${SUCCESS_CONTRACT_SOURCE}/data/notes/success-layers.yaml#L1-L123`,
      },
      {
        id: 'success-rule',
        label: '"성공"을 정하는 규칙',
        detail: '프로그램 안에 적힌 규칙입니다. 자체 점검을 통과하면 성공, 기준에 못 미치면 qa_failed(점검 탈락)입니다. 점검 자체가 오류로 끝나 점수가 없으면 성공으로 두는 예외가 있지만, exp026에는 그런 과제가 없었습니다.',
        source: `step2_run_inference.py@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L2159-L2168`,
        href: `${SUCCESS_SOURCE}/batch-runner/step2_run_inference.py#L2159-L2168`,
      },
      {
        id: 'passing-score',
        label: '자체 점검의 기준 점수',
        detail: 'exp026 설정 파일에서 자체 점검을 정한 부분입니다. min_score가 5로 적혀 있습니다.',
        source: `exp026_sandbox_skills_multimodal.yaml@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L213-L218`,
        href: `${SUCCESS_SOURCE}/batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml#L213-L218`,
      },
      {
        id: 'sandbox-network',
        label: '샌드박스의 인터넷을 막는 설정',
        detail: '샌드박스를 띄우는 명령입니다. "--network", "none"이 인터넷 연결을 끊는 부분입니다.',
        source: `sandbox_runner.py@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1181-L1188`,
        href: `${SUCCESS_SOURCE}/batch-runner/core/sandbox_runner.py#L1181-L1188`,
      },
      {
        id: 'readme-signals',
        label: '네 가지 신호를 나눠 적은 표',
        detail: '저장소 소개 글에 있는 표입니다. 실행 완료, 산출물 무결성, Self-QA, 외부 채점이 각각 무엇을 증명하고 무엇을 증명하지 못하는지 적혀 있습니다.',
        source: `README_KR.md@${REWRITE_SOURCE_SHA.slice(0, 7)} · L87-L94`,
        href: `${REWRITE_SOURCE}/README_KR.md?plain=1#L87-L94`,
      },
      {
        id: 'grades-today',
        label: '2026년 12월 22일의 채점 파일 목록',
        detail: '이 글을 고쳐 쓴 날의 채점 결과 폴더입니다. 파일 이름이 실험 번호로 시작하는데, 목록에 exp026으로 시작하는 파일은 없습니다.',
        source: `data/grades@${REWRITE_SOURCE_SHA.slice(0, 7)} · exp026 match 0`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/tree/${REWRITE_SOURCE_SHA}/data/grades`,
      },
    ],
  },
  {
    ...journalCatalog['why-build-a-sandbox'],
    dek: '프롬프트 튜닝으로 시작한 실험이 의존성 탐색, Skills, 멀티모달 perception을 갖춘 컨테이너 실행 환경으로 확장된 과정.',
    thesis: '실제 업무 벤치마크에서 실행 환경은 모델을 담는 그릇이 아니라 모델이 사용할 수 있는 능력의 일부다.',
    publishedAt: '2026-07-15',
    period: 'exp003 → exp026',
    readingMinutes: 8,
    metrics: [
      { value: '3가지', label: 'sandbox 핵심 추가', note: 'deps, skills, perception' },
      { value: '6/6', label: 'exp026 pilot 완료' },
      { value: '200/220', label: '최종 공개 완료' },
    ],
    hero: {
      kind: 'visual',
      variant: 'sandbox',
      alt: '불확실한 subprocess에서 dependency, skills, validation을 갖춘 Docker sandbox로 이동하는 실행 구조',
      caption: '프로세스를 한 번 실행하는 기능에서, 작업별 의존성과 도구·파일 경계를 다시 만들 수 있는 실험 장치로 이동했다.',
    },
    comparisonChart: {
      kind: 'dual',
      title: '같은 조건에서 본 실행 모드의 교환 비용',
      description: 'exp008과 exp010은 같은 모델·프롬프트·QA 조건에서 실행 모드만 달리했다. code interpreter는 더 많이 완료했지만 더 느렸다.',
      primary: { label: 'Completion', unit: '%', color: '#059669', domain: [0, 100] },
      secondary: { label: 'Avg latency', unit: 's', color: '#2563eb', domain: [0, 45] },
      data: [
        { label: 'exp008 · subprocess', primary: 97.7, secondary: 29.4 },
        { label: 'exp010 · code interpreter', primary: 99.5, secondary: 39.1 },
      ],
      caveat: '완료율과 평균 지연시간만 표시한다. 외부 산출물 품질을 뜻하지 않는다.',
    },
    sections: [
      {
        heading: '출발: code interpreter 밖으로 나온 이유',
        paragraphs: [
          '초기 실험은 관리형 code interpreter와 로컬 subprocess를 오갔다. subprocess는 실행 코드와 패키지를 직접 통제하고 실패를 재현하기 쉬웠다. 동시에 그 자유는 dependency, 파일 경로, timeout, 프로세스 cleanup을 모두 runner가 책임져야 한다는 뜻이었다.',
          'exp006부터 exp009까지 토큰, 프롬프트, timeout, resume을 조정하며 완료율을 끌어올렸다. exp008은 97.7%에 도달했지만, 프롬프트만으로 실행 환경의 차이를 없앨 수는 없었다.',
        ],
      },
      {
        heading: '비교: subprocess와 관리형 sandbox',
        paragraphs: [
          'exp008과 exp010은 같은 모델, 프롬프트, QA 조건에서 실행 모드를 비교했다. subprocess는 97.7%, Azure code interpreter는 99.5% 완료율을 기록했다. 후자는 더 안정적이었지만 평균 지연은 29.4초에서 39.1초로 늘었다.',
          '이 비교는 “어느 쪽이 항상 우월한가”보다 무엇을 직접 소유할 것인가를 묻게 했다. 관리형 환경의 안정성과 로컬 환경의 관찰 가능성 사이에서, 필요한 격리를 직접 만드는 방향이 생겼다.',
        ],
      },
      {
        heading: '누적된 요구: 패키지, 감각, 작업 지침',
        paragraphs: [
          'exp011은 도메인 패키지와 모델의 환경 인지를, exp012는 오디오 전처리를 시험했다. exp025의 무결성 수정은 성공 상태를 더 엄격하게 만들었다. 각 실험은 subprocess의 한계를 하나씩 드러냈다.',
          'exp026의 공개 self-report는 실행 모드를 sandbox로 기록한다. 이 실행은 작업별 dependency discovery, 문서·이미지·데이터·오디오·비디오 Agent Skills, 그리고 audio/video perception을 한 경로에 묶었다.',
        ],
      },
      {
        heading: '결과: 격리가 해결한 것과 해결하지 못한 것',
        paragraphs: [
          '6개 pilot은 모두 완료됐고 full run의 공개 결과는 200/220이었다. sandbox는 작업별 환경 격리와 도구 공급을 개선했지만 105개 작업이 재시도를 거쳤다. 실행 오류 6개도 남았다.',
          '실패는 더 구체적으로 보였다. 생성 코드의 syntax error, MoviePy type mismatch, 문서 라이브러리 속성 오류, rigid schema assumption이 각각 분리됐다. 반면 public web data와 최신 정보가 필요한 작업은 sandbox 안의 도구만으로 해결되지 않았다.',
        ],
      },
      {
        heading: '결정: sandbox를 제품이 아니라 실험 장치로 보기',
        paragraphs: [
          'sandbox의 목적은 성공률 한 숫자를 높이는 데 있지 않다. 작업에 제공된 패키지, Skills, 네트워크, perception과 파일 경계를 명시해 같은 조건을 다시 만들 수 있게 하는 데 있다.',
          '다음 단계는 모든 작업에 같은 도구를 더 넣는 것이 아니다. code, media, document, live-data 작업을 사전에 분류하고 각 경로에 맞는 validation contract를 두는 것이다.',
        ],
      },
    ],
    evidence: [
      {
        label: 'exp008 리포트',
        detail: 'subprocess resume2 기준선',
        href: `${REPO}/batch-runner/results/exp008_GPT52Chat_resume2_elicit_v2/report/report.md`,
      },
      {
        label: 'exp010 리포트',
        detail: '동일 조건 code interpreter 비교',
        href: `${REPO}/batch-runner/results/exp010_GPT52Chat_resume2_elicit_v2/report/report.md`,
      },
      {
        label: 'exp026 공개 self-report',
        detail: 'sandbox 실행 모드, Skills·multimodal 조건, full-run 결과',
        href: `${HF_EXP026}/blob/main/self_report.json`,
      },
    ],
  },
]

export const experimentGroups: ExperimentGroup[] = [
  {
    id: 'prompt-strategy',
    question: '복잡한 프롬프트는 기본 프롬프트보다 나았나?',
    experiments: ['exp001', 'exp002', 'exp003', 'exp004', 'exp005'],
    finding: 'subprocess 비교에서는 baseline 완료율이 Elicit 계열보다 높았다.',
    caveat: 'code interpreter와 subprocess 결과를 하나의 직접 비교로 섞지 않는다.',
    articleSlug: 'when-more-prompt-is-less',
    state: 'finding',
  },
  {
    id: 'subprocess-reliability',
    question: '토큰, 프롬프트, timeout과 resume으로 subprocess를 안정화할 수 있었나?',
    experiments: ['exp006', 'exp007', 'exp008', 'exp009'],
    finding: '순차 튜닝 중 exp008이 97.7%로 가장 높은 완료율을 기록했다.',
    caveat: '여러 변수가 순차적으로 바뀌어 단일 변수 효과로 해석할 수 없다.',
    state: 'finding',
  },
  {
    id: 'execution-mode',
    question: '같은 조건에서 subprocess와 code interpreter 중 무엇이 안정적이었나?',
    experiments: ['exp008', 'exp010'],
    finding: 'code interpreter는 완료율이 1.8%p 높았고 평균 실행은 약 9.7초 느렸다.',
    caveat: '완료율은 산출물의 외부 품질 점수가 아니다.',
    articleSlug: 'why-build-a-sandbox',
    state: 'finding',
  },
  {
    id: 'domain-perception',
    question: '도메인 패키지와 오디오 전처리는 멀티모달 업무에 도움이 됐나?',
    experiments: ['exp011', 'exp012', 'exp026'],
    finding: '입력 접근성은 개선됐지만 media runtime과 요구 충실도가 다음 병목으로 드러났다.',
    caveat: 'exp012는 subset 실행이라 full benchmark와 직접 비교할 수 없다.',
    articleSlug: 'from-audio-to-multimodal-sandbox',
    state: 'caution',
  },
  {
    id: 'gpt54-reasoning',
    question: 'GPT-5.4 reasoning effort의 품질·비용 최적점은 어디였나?',
    experiments: ['exp013', 'exp014', 'exp015', 'exp016'],
    finding: '현재 checkout에는 high와 medium의 완전한 로컬 리포트만 있어 4-way 결론을 내릴 수 없다.',
    caveat: '외부 채점과 누락 실행이 보완되기 전까지 열린 질문이다.',
    state: 'open',
  },
  {
    id: 'gpt52-reasoning',
    question: 'GPT-5.2 reasoning effort가 높을수록 완료율도 높았나?',
    experiments: ['exp017', 'exp018', 'exp019', 'exp020'],
    finding: 'medium이 97.3%로 가장 높았고 high는 94.5%였다. 단조 관계는 없었다.',
    caveat: '운영 완료율의 순위이며 외부 품질 최적점은 아직 아니다.',
    state: 'finding',
  },
  {
    id: 'mini-reasoning',
    question: 'Mini 모델은 더 높은 reasoning으로 용량 한계를 보완했나?',
    experiments: ['exp021', 'exp022', 'exp023', 'exp024'],
    finding: 'high와 null이 모두 94.1%로, 완료율에서 reasoning의 단조 효과가 없었다.',
    caveat: '비용과 외부 품질을 함께 봐야 최적점을 판단할 수 있다.',
    state: 'open',
  },
  {
    id: 'integrity-boundary',
    question: '성공률 하락은 모델 회귀였나, 더 정직해진 파이프라인이었나?',
    experiments: ['exp013', 'exp025'],
    finding: '두 실행의 관측 완료율과 success를 기록하는 규칙이 함께 달라졌다.',
    caveat: '관측 차이는 사실이지만 수정의 순수 효과로 배분할 실행 정체성은 없다.',
    articleSlug: 'honest-pipeline-lower-score',
    state: 'caution',
  },
  {
    id: 'sandbox-transition',
    question: '왜 subprocess만으로는 부족했고 sandbox가 필요했나?',
    experiments: ['exp025', 'exp026'],
    finding: '격리, dependency discovery, Skills와 perception을 하나의 재현 가능한 실행 경로로 묶었다.',
    caveat: '높은 재시도와 외부 채점 대기는 여전히 남아 있다.',
    articleSlug: 'why-build-a-sandbox',
    state: 'finding',
  },
]

export const timelineEvents: TimelineEvent[] = [
  {
    date: '2026-02-25',
    title: '관리형 실행에서 subprocess 실험으로 이동',
    description: 'baseline과 Elicit 전략을 직접 실행 가능한 runner에서 다시 비교하기 시작했다.',
    experiments: ['exp003', 'exp004'],
    articleSlugs: ['when-more-prompt-is-less', 'why-build-a-sandbox'],
    kind: 'decision',
  },
  {
    date: '2026-03-05',
    title: '동일 조건에서 실행 모드를 분리 비교',
    description: 'exp008과 exp010으로 subprocess의 속도와 code interpreter의 완료 안정성을 비교했다.',
    experiments: ['exp008', 'exp010'],
    articleSlugs: ['why-build-a-sandbox', '360-minute-experiment'],
    kind: 'experiment',
  },
  {
    date: '2026-03-24',
    title: '세 모델 계열의 reasoning ablation 설계',
    description: 'GPT-5.4, GPT-5.2, GPT-5.4-mini에서 high부터 null까지 reasoning effort를 비교했다.',
    experiments: ['exp013—exp024'],
    articleSlugs: [],
    kind: 'experiment',
  },
  {
    date: '2026-05-17',
    title: 'silent corruption 세 건을 확인',
    description: '실행 파일 힌트와 qa_failed 상태 등 로그 없이 결과 의미를 바꾸던 불변식 오류를 발견했다.',
    experiments: ['exp013', 'exp025'],
    articleSlugs: ['honest-pipeline-lower-score'],
    kind: 'incident',
  },
  {
    date: '2026-05-18',
    title: '장시간 resume가 약 330분에 종료',
    description: '강제 종료 전에 checkpoint를 넘기기 위해 watchdog, step ceiling과 relay 구조를 도입했다.',
    experiments: ['exp025'],
    articleSlugs: ['360-minute-experiment'],
    kind: 'incident',
  },
  {
    date: '2026-05-20',
    title: '수정 후 GPT-5.4 high 기준선 실행',
    description: 'PR #38 이후의 상태 판정 세대에서 exp025 report snapshot을 남겼다.',
    experiments: ['exp025'],
    articleSlugs: ['honest-pipeline-lower-score'],
    kind: 'experiment',
  },
  {
    date: '2026-07-10',
    title: 'sandbox, Skills, multimodal full run 시작',
    description: 'dependency discovery와 audio/video perception을 묶은 exp026의 220개 작업 실행을 시작했다.',
    experiments: ['exp026'],
    articleSlugs: ['why-build-a-sandbox', 'from-audio-to-multimodal-sandbox'],
    kind: 'experiment',
  },
  {
    date: '2026-07-13',
    title: '두 번째 resume round의 회복 한계를 기록',
    description: '첫 round는 78개를 모두 회복했지만, 두 번째 round는 27개 중 7개를 회복하고 20개를 남겼다.',
    experiments: ['exp026'],
    articleSlugs: ['360-minute-experiment'],
    kind: 'incident',
  },
  {
    date: '2026-07-13 18:03 UTC',
    title: 'exp026 최종 self-report 생성',
    description: '복구를 이어간 결과 200/220 success, 6개 명시적 실행 오류, 평균 Self-QA 6.24를 기록했다.',
    experiments: ['exp026'],
    articleSlugs: ['what-does-success-mean', 'why-build-a-sandbox'],
    kind: 'experiment',
  },
]

export function getJournalArticle(slug: string | undefined) {
  return journalArticles.find((article) => article.slug === slug)
}

export function getJournalArticlesForExperiment(experimentId: string | undefined) {
  if (!experimentId) return []
  return journalArticles.filter((article) => article.relatedExperiments.includes(experimentId))
}