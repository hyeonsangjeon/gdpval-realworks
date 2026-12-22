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
const RUNTIME_SOURCE_SHA = '4371ed67b1ae4bfff5392f0d29fab7a52e1effd0'
const RUNTIME_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${RUNTIME_SOURCE_SHA}`
const RUNTIME_COMMIT = 'https://github.com/hyeonsangjeon/gdpval-realworks/commit'
const PERCEPTION_SOURCE_SHA = '11f042e51c2bf517aeffd9c49deb08b2cf9477cc'
const PERCEPTION_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${PERCEPTION_SOURCE_SHA}`
const AUDIO_PREPROCESSOR_COMMIT = 'dfc29e43598a3feda54ae5127912b7b0ec3299bd'
const SANDBOX_MULTIMODAL_COMMIT = 'eaa2789081ba7b81901ba977006f9bfd6534a0c1'
const DOCKER_ALWAYS_COMMIT = '6ac8a830a325eb95aec5fb89f38a5e9312ea1b2a'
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
    dek: 'AI에게 업무 과제 220개를 맡기면 몇 시간이 걸리는데, 우리가 빌려 쓰는 서버에는 시간 제한이 있습니다. 2026년 5월에는 한 실험이 그 제한에 걸려 5시간 반 만에 꺼졌고, 처음부터 다시 돌려야 했습니다. 왜 이어서 돌리지 못했는지, 무엇을 고쳤는지, 그 뒤로는 끝까지 갔는지 적었습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 220개(GDPval)를 AI 모델에게 시켜 보고 그 결과를 기록합니다. 모델이 코드를 쓰고, 그 코드를 실행하면 엑셀, 문서, 영상 같은 결과 파일이 나옵니다. 220개를 한 바퀴 돌고 나면 실패한 과제만 모아 다시 돌립니다.',
        '실험은 GitHub Actions에서 돌립니다. GitHub가 서버를 빌려주고 우리가 맡긴 프로그램을 실행해 주는 서비스입니다. 다만 실행 한 번에 쓸 수 있는 시간이 정해져 있고, 우리 설정에서는 360분, 곧 6시간입니다.',
        '이 글에는 220개를 전부 돌린 실험이 네 개 나옵니다. 3월의 exp008과 exp010은 GPT-5.2로 돌렸고, 모델이 쓴 코드를 실행하는 장소만 서로 달랐습니다. 5월의 exp025는 3월에 GPT-5.4로 했던 exp013을 같은 설정으로 다시 해 본 것입니다. 7월의 exp026도 GPT-5.4로 돌렸지만, 샌드박스라는 새 실행 환경을 썼습니다.',
      ],
      terms: ['gdpval', 'experiment', 'sandbox', 'resumeRound', 'selfQa'],
    },
    thesis: '시간이 다 되기 전에 스스로 멈추고 이어 돌리도록 고친 뒤로는, 두 실험이 과제 220개를 끝까지 돌았습니다. 그래도 7월 실험에서는 다시 돌린 105개 가운데 20개가 끝내 성공하지 못했습니다.',
    thesisCitations: ['changelog', 'exp026-self-report', 'exp025-report'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-22',
    period: '2026년 3월~7월',
    readingMinutes: 8,
    readingStyle: 'reflective',
    featured: true,
    benchmark: { kind: 'runtime' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'runtime',
      alt: '5월 18일에 강제로 꺼진 실행과 고친 뒤의 시간 한도를 위아래로 비교한 시간표',
      caption: '시간 한도는 실행 설정 파일에서, 꺼진 시점은 그날의 기록에서 읽어 옵니다.',
    },
    comparisonChart: {
      kind: 'stacked',
      title: 'exp026에서 다시 돌린 과제는 어떻게 됐나',
      description: '다시 돌린 과제를 마지막으로 돌린 회차에 따라 나눠 셌습니다.',
      primary: { label: '성공', unit: '개', color: '#059669' },
      secondary: { label: '성공하지 못함', unit: '개', color: '#e11d48' },
      data: [],
      caveat: '과제 하나는 마지막으로 돌린 회차에 한 번만 셉니다. 1회차에서 실패한 과제는 2회차로 넘어가므로 왼쪽 막대에는 성공한 과제만 있습니다. 결과물의 품질을 채점한 값이 아니라 프로그램이 남긴 기록입니다.',
    },
    sections: [
      {
        label: '사건',
        heading: '5시간 반을 돌린 실험이 꺼졌습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp026-times', 'gdpval-tasks'],
          ['relay-start'],
          ['changelog', 'incident-fix'],
          ['changelog', 'incident-fix'],
        ],
        benchmarkNarrative: 'runtime-incident',
      },
      {
        label: '위험',
        heading: '꺼질 때마다 처음부터 돌리면 뒤쪽 과제가 빠집니다',
        paragraphs: [
          '중간에 꺼질 때마다 처음부터 다시 시작하면 시간과 비용만 더 드는 것이 아닙니다. 과제는 정해진 순서대로 돌기 때문에 앞쪽 과제만 되풀이해서 돌고, 뒤쪽 과제는 결과가 없는 채로 남습니다. 그런 결과로 점수를 내면 모델의 실력뿐 아니라 과제가 몇 번째에 있었는지도 점수에 영향을 줍니다. 이번에는 처음부터 다시 돌려 220개를 모두 채웠으므로 실제로 그렇게 되지는 않았습니다.',
          '그래서 이어 돌리기는 어디까지 했는지를 정확히 넘겨줘야 합니다. 이미 끝난 과제를 두 번 돌리거나 앞선 결과를 덮어써서도 안 됩니다. 그러려면 네 가지가 필요합니다.',
        ],
        paragraphCitations: [['exp025-report'], ['relay-start']],
        points: [
          '과제 하나가 끝날 때마다 결과를 바로 파일에 적습니다.',
          '제한 시간이 다 되기 전에 스스로 멈춥니다.',
          '그때까지의 결과를 저장소에 올리고 다음 실행을 시작시킵니다.',
          '다음 실행은 성공한 과제를 건너뛰고 남은 과제를 돌립니다. 실패한 과제는 정해 둔 횟수까지 다시 돌립니다.',
        ],
      },
      {
        label: '고친 것',
        heading: '재실행 단계에는 타이머가 없었습니다',
        paragraphs: [],
        paragraphCitations: [
          ['changelog'],
          ['incident-fix'],
          ['incident-fix'],
        ],
        benchmarkNarrative: 'runtime-policy',
      },
      {
        label: '결과',
        heading: '끝까지 돌았지만 모두 성공하지는 못했습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp025-report', 'exp025-handover'],
          ['exp026-handover', 'relay-limit'],
          ['exp026-self-report', 'exp026-times', 'round-count-code'],
          ['exp026-self-report'],
        ],
        benchmarkNarrative: 'runtime-results',
      },
      {
        label: '정리',
        heading: '시간 제한도 실험 조건으로 적습니다',
        paragraphs: [
          '시간 제한은 서버를 빌려 쓰다 생긴 사정이라고 넘기기 쉽습니다. 하지만 어떤 과제가 결과에 남는지를 바꿀 수 있습니다. exp026에서 영상과 언론이 들어 있는 정보 산업의 과제는 평균 144초, 제조업 과제는 평균 79초가 걸렸습니다. 시간이 모자라 과제가 빠진다면 오래 걸리는 분야가 더 많이 빠질 수 있습니다.',
          '그래서 이후 기록에서는 "성공" 한 칸에 모든 것을 담지 않습니다. 끝까지 돌았는지, 다시 돌려서 성공했는지, 파일이 만들어졌는지, 자체 점검 점수는 몇 점인지, 외부 채점은 어떤지를 따로 적습니다.',
          '이 글에서 확인한 것은 네 실험이 모두 220개를 끝까지 돌았다는 사실입니다. "성공"은 우리 프로그램이 남긴 기록이고, 결과물이 좋다는 뜻은 아닙니다. 네 실험의 결과물은 2026년 12월 22일까지 외부 채점을 받지 않았습니다.',
        ],
        paragraphCitations: [['exp026-times'], [], ['grades-folder']],
      },
    ],
    evidence: [
      {
        id: 'changelog',
        label: '프로그램 변경 기록 (CHANGELOG)',
        detail: '2026년 5월 17일 항목에 exp025가 강제로 꺼진 경위와, 타이머와 시간 한도를 어떻게 고쳤는지 적혀 있습니다.',
        href: `${REPO}/CHANGELOG.md`,
      },
      {
        id: 'exp026-self-report',
        label: 'exp026이 공개한 결과 파일',
        detail: '성공, 오류, 다시 돌린 과제의 수와 재실행 회차별 숫자가 들어 있습니다.',
        href: `${HF_EXP026}/blob/main/self_report.json`,
      },
      {
        id: 'exp025-report',
        label: 'exp025 보고서',
        detail: '고친 뒤 다시 돌려 끝까지 간 실험의 결과입니다. 걸린 시간과 과제 220개의 상태를 볼 수 있습니다.',
        href: `${REPO}/batch-runner/results/exp025_GPT54_high_postfix/report/report.md`,
      },
      {
        id: 'incident-fix',
        label: '강제 종료를 막으려고 고친 코드 (5월 20일)',
        detail: '커밋 설명에 그날의 기록이 영어로 남아 있습니다. 한 바퀴 도는 데 약 250분, 다시 돌릴 과제 86개, 63번째를 돌리던 약 330분에 강제 종료됐다는 내용입니다. 타이머와 시간 한도를 바꾼 부분도 볼 수 있습니다.',
        source: 'commit 62471a4 · 2026-05-20',
        href: `${RUNTIME_COMMIT}/62471a4a682b2f2439bba81a7eb24335a8f4931f`,
      },
      {
        id: 'relay-start',
        label: '이어 돌리기를 처음 넣은 코드 (3월 5일)',
        detail: '제한 시간 전에 멈추고, 중간 결과를 올리고, 다음 실행을 시작시키는 기능이 이때 들어갔습니다.',
        source: 'commit b78c857 · 2026-03-05',
        href: `${RUNTIME_COMMIT}/b78c857f8c66e0fc2e5babe869ab6be75b5baea4`,
      },
      {
        id: 'exp026-times',
        label: 'exp026 보고서의 시간 기록',
        detail: '산업별 평균 시간과 과제마다 걸린 시간이 나옵니다. 모델이 코드를 쓰고 그 코드가 실행되는 동안만 잰 값입니다. 본문의 영화 합성 과제는 135번, 기사 과제는 169번입니다.',
        source: `report.md@${RUNTIME_SOURCE_SHA.slice(0, 7)} · L68-L305`,
        href: `${RUNTIME_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L68-L305`,
      },
      {
        id: 'gdpval-tasks',
        label: 'OpenAI가 공개한 GDPval 과제',
        detail: '과제 지시문의 원문을 볼 수 있습니다. 기사 과제는 task_id가 3baa0009로, 영화 합성 과제는 a941b6d8로 시작합니다.',
        source: 'openai/gdpval',
        href: 'https://huggingface.co/datasets/openai/gdpval',
      },
      {
        id: 'exp025-handover',
        label: 'exp025가 중간 결과를 올린 기록',
        detail: '5월 20일에 중간 결과(_checkpoint)를 한 번 올리고 최종 결과를 올렸습니다. 실행 두 번으로 끝났다는 뜻입니다.',
        source: 'HyeonSang/exp025_GPT54_high_postfix · commits',
        href: 'https://huggingface.co/datasets/HyeonSang/exp025_GPT54_high_postfix/commits/main',
      },
      {
        id: 'exp026-handover',
        label: 'exp026이 중간 결과를 올린 기록',
        detail: '중간 결과(_checkpoint/progress.json)를 일곱 번 올리고 최종 결과를 올렸습니다. 7월 11일과 13일 사이에 비어 있는 이틀도 보입니다.',
        source: 'HyeonSang/exp026_sandbox_skills_multimodal · commits',
        href: `${HF_EXP026}/commits/main`,
      },
      {
        id: 'relay-limit',
        label: '이어 돌리기 한도를 늘린 기록 (7월 13일)',
        detail: '설정 파일에서 이어 돌리는 횟수(relay_max_runs)를 5에서 10으로 바꾸며, 여섯 번째는 사람이 시작해야 한다고 적었습니다.',
        source: 'commit 8d5631b · 2026-07-13',
        href: `${RUNTIME_COMMIT}/8d5631bd4a0497ecf15c4d7cf2aabad69206fb86`,
      },
      {
        id: 'round-count-code',
        label: '재실행 회차를 세는 코드',
        detail: '과제마다 마지막으로 돌린 회차 하나에만 더합니다. 그래서 1회차에서 실패한 과제는 1회차가 아니라 2회차 숫자에 들어갑니다.',
        source: `step6_report.py@${RUNTIME_SOURCE_SHA.slice(0, 7)} · L638-L651`,
        href: `${RUNTIME_SOURCE}/batch-runner/step6_report.py#L638-L651`,
      },
      {
        id: 'grades-folder',
        label: '외부 채점 결과를 모아 둔 폴더',
        detail: '채점을 마친 실험의 결과가 모여 있습니다. 2026년 12월 22일 기준으로 이 글의 네 실험(exp008, exp010, exp025, exp026)은 여기에 없습니다.',
        source: 'data/grades',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
      },
    ],
  },
  {
    ...journalCatalog['honest-pipeline-lower-score'],
    dek: '같은 모델에게 같은 업무 과제 220개를 두 번 맡겼더니, 성공으로 기록된 과제가 3월의 211개에서 5월의 181개로 줄었습니다. 그런데 그 사이에 우리는 무엇을 "성공"으로 적을지 정한 규칙을 고쳤습니다. 모델이 나빠진 것인지 세는 방법이 달라진 것인지, 이 숫자로 어디까지 말할 수 있는지 따져 봤습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 220개(GDPval)를 AI 모델에게 시켜 보고 그 결과를 기록합니다. 모델이 코드를 쓰고, 그 코드를 실행하면 엑셀이나 문서 같은 결과 파일이 나옵니다. 그다음에는 같은 모델에게 결과를 다시 보여 주고 점수를 매기게 합니다. 이것이 자체 점검입니다.',
        '이 글은 두 실험을 비교합니다. 3월 27일 자 보고서의 exp013과 5월 20일 자 보고서의 exp025입니다. 둘 다 GPT-5.4에게 220개를 전부 맡겼고, 지시문과 점검 기준, 실행 방식도 모두 같습니다.',
        '똑같은 실험을 두 번 한 것은 그 사이에 프로그램을 고쳤기 때문입니다. 5월 17일에 결과가 잘못 기록될 수 있는 문제를 고쳤고, 고치기 전과 뒤에 숫자가 어떻게 달라지는지 보려고 3월의 설정 그대로 다시 돌렸습니다.',
      ],
      terms: ['gdpval', 'experiment', 'successRate', 'selfQa', 'resumeRound', 'subprocess'],
    },
    thesis: '3월의 "성공" 211개에는 자체 점검에서 합격선에 못 미친 과제가 47개 들어 있었고, 5월의 181개에는 하나도 없습니다. 세는 규칙이 달라졌으니, 성공이 줄었다는 것만 보고 모델이 나빠졌다고 말할 수는 없습니다.',
    thesisCitations: ['exp013-tasks', 'exp025-tasks', 'measurement-contract'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-22',
    period: '2026년 3월과 5월',
    readingMinutes: 7,
    readingStyle: 'reflective',
    benchmark: { kind: 'integrity' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'integrity',
      alt: '프로그램을 고치기 전의 exp013과 고친 뒤의 exp025를 성공률과 기록 규칙으로 나란히 비교한 그림',
      caption: '성공률은 두 실험의 보고서에서, 기록 규칙은 프로그램이 바뀐 기록에서 확인했습니다.',
    },
    comparisonChart: {
      kind: 'bar',
      title: '고치기 전과 고친 뒤의 성공률',
      description: '두 실험의 보고서에 적힌 성공률을 나란히 놓았습니다.',
      primary: { label: '성공률', unit: '%', color: '#b45309', domain: [0, 100] },
      data: [],
      caveat: '두 실험은 "성공"으로 적는 규칙과 다시 돌리는 과제의 범위가 다릅니다. 모델의 성능만 앞뒤로 비교한 그림으로 읽으면 안 됩니다.',
    },
    sections: [
      {
        label: '숫자',
        heading: '같은 실험인데 성공이 줄었습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp013-report', 'exp025-report'],
          ['exp013-tasks', 'exp025-tasks'],
          ['pr38-merge', 'measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-observation',
      },
      {
        label: '기록 규칙',
        heading: '점검에서 떨어진 과제도 "성공"이었습니다',
        paragraphs: [],
        paragraphCitations: [
          ['qa-failed-before', 'exp013-config', 'pr38-merge'],
          ['exp013-tasks', 'paper-task'],
          ['exp013-tasks', 'exp025-tasks', 'qa-failed-after'],
          ['exp013-tasks', 'exp025-tasks', 'qa-failed-after', 'measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-qa-failed',
      },
      {
        label: '함께 고친 것',
        heading: '참고 파일 목록이 빠진 채 돌고 있었습니다',
        paragraphs: [],
        paragraphCitations: [
          ['available-files-before'],
          ['available-files-after', 'measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-available-files',
      },
      {
        label: '비교',
        heading: '이 숫자로 말할 수 있는 것과 없는 것',
        paragraphs: [],
        paragraphCitations: [
          ['exp013-config', 'exp025-config'],
          ['exp013-tasks', 'exp025-tasks', 'qa-failed-after', 'exp025-config'],
          ['measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-comparison',
        callout: '성공이 줄었다는 것은 두 보고서에서 확인한 사실입니다. 그 이유를 수정 하나로 돌릴 증거는 없습니다.',
        calloutCitations: ['measurement-contract'],
      },
      {
        label: '바꾼 것',
        heading: '숫자 옆에 규칙을 함께 적습니다',
        paragraphs: [],
        paragraphCitations: [
          ['pr38-merge', 'measurement-contract'],
          ['measurement-contract'],
          ['exp013-config', 'grades-folder'],
        ],
        benchmarkNarrative: 'integrity-decision',
      },
    ],
    evidence: [
      {
        id: 'exp013-report',
        label: 'exp013 실험 페이지 (3월)',
        detail: '성공률, 오류 수, 자체 점검 점수와 과제별 결과를 볼 수 있습니다. 5월 17일에 프로그램을 고치기 전에 돌린 실험입니다. 본문의 요약 숫자는 이 사이트를 배포할 때 모은 보고서 값입니다.',
        source: 'reports-index.json → /experiments/exp013',
        href: 'https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp013',
      },
      {
        id: 'exp025-report',
        label: 'exp025 실험 페이지 (5월)',
        detail: '같은 항목을 프로그램을 고친 뒤의 실험에서 볼 수 있습니다. 설정은 exp013과 같지만, 실행 당시의 프로그램과 모델 버전이 모두 남아 있지는 않습니다.',
        source: 'reports-index.json → /experiments/exp025',
        href: 'https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp025',
      },
      {
        id: 'exp013-tasks',
        label: 'exp013 과제별 결과표',
        detail: '과제 220개의 상태와 자체 점검 점수가 한 줄에 하나씩 나옵니다. "성공"으로 적힌 211줄 가운데 47줄이 5점 미만입니다. 본문의 논문 과제는 6번입니다.',
        source: `report.md@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L82-L305`,
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp013_GPT54_reasoning_high/report/report.md#L82-L305`,
      },
      {
        id: 'exp025-tasks',
        label: 'exp025 과제별 결과표',
        detail: '같은 표의 5월 결과입니다. "성공" 181줄에는 5점 미만이 없고, "점검 탈락"(qa_failed)이 22줄 있습니다. 논문 과제는 여기서도 6번입니다.',
        source: `report.md@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L80-L303`,
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp025_GPT54_high_postfix/report/report.md#L80-L303`,
      },
      {
        id: 'paper-task',
        label: '논문 과제의 자체 점검 기록 (3월)',
        detail: '모델이 자기 결과에 2점을 주며 남긴 지적입니다. 실제 논문 대신 임시 항목이 들어 있다고 적혀 있습니다. 과제 지시문의 원문은 GDPval 공개 자료에서 task_id가 f84ea6ac로 시작하는 과제입니다.',
        source: `report.md@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L339-L343`,
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp013_GPT54_reasoning_high/report/report.md#L339-L343`,
      },
      {
        id: 'available-files-before',
        label: '고치기 전: 참고 파일 목록을 붙이던 코드',
        detail: '모델이 쓴 코드를 먼저 파일로 저장한 뒤에 목록(_AVAILABLE_FILES)을 붙이고, 다시 저장하지 않는 순서를 볼 수 있습니다.',
        source: 'subprocess_runner.py@2b41c06 · L244-L272',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_PARENT}/batch-runner/core/subprocess_runner.py#L244-L272`,
      },
      {
        id: 'available-files-after',
        label: '고친 뒤: 목록을 붙이고 다시 저장하는 코드',
        detail: '목록을 붙인 코드를 실행하기 직전에 한 번 더 저장합니다. 그래서 실제로 실행되는 코드에 목록이 들어갑니다.',
        source: 'subprocess_runner.py@4e0e43d · L244-L276',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_FIX}/batch-runner/core/subprocess_runner.py#L244-L276`,
      },
      {
        id: 'qa-failed-before',
        label: '고치기 전: 점수가 모자라도 "성공"으로 두던 코드',
        detail: '정해 둔 횟수를 다 쓰고도 합격선에 못 미친 결과를, 상태를 바꾸지 않고 그대로 내보냅니다.',
        source: 'step2_run_inference.py@2b41c06 · L1146-L1158',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_PARENT}/batch-runner/step2_run_inference.py#L1146-L1158`,
      },
      {
        id: 'qa-failed-after',
        label: '고친 뒤: "점검 탈락"으로 적는 코드',
        detail: '합격선에 못 미친 결과의 상태를 qa_failed로 바꿉니다. 그래야 다시 돌릴 과제와 요약 숫자에 잡힙니다. 점수가 없는 경우는 "성공"으로 둔다는 설명도 함께 있습니다.',
        source: 'step2_run_inference.py@4e0e43d · L1147-L1166',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_FIX}/batch-runner/step2_run_inference.py#L1147-L1166`,
      },
      {
        id: 'exp013-config',
        label: 'exp013 설정 파일',
        detail: '모델과 지시문, 자체 점검의 합격선(min_score: 5), 실행 시간과 다시 돌리는 횟수가 적혀 있습니다.',
        source: `exp013_GPT54_reasoning_high.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L33-L214`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp013_GPT54_reasoning_high.yaml#L33-L214`,
      },
      {
        id: 'exp025-config',
        label: 'exp025 설정 파일',
        detail: 'exp013의 설정과 나란히 놓고 볼 수 있습니다. 과제 범위, 모델과 지시문, 실행 설정이 서로 같은지는 이 사이트를 만들 때마다 프로그램이 확인합니다.',
        source: `exp025_GPT54_high_postfix.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L36-L217`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp025_GPT54_high_postfix.yaml#L36-L217`,
      },
      {
        id: 'pr38-merge',
        label: '5월 17일에 고친 내용 전체 (PR #38)',
        detail: '본문의 두 가지 수정과 뒤이은 정리를 한꺼번에 볼 수 있습니다. 세 번째 수정은 Anthropic 모델의 답을 읽는 부분이라, Azure 모델만 쓴 두 실험의 비교에는 해당하지 않습니다.',
        source: `merge ${INTEGRITY_MERGE.slice(0, 7)} · follow-up ${INTEGRITY_FOLLOWUP.slice(0, 7)}`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${INTEGRITY_MERGE}`,
      },
      {
        id: 'measurement-contract',
        label: '이 비교를 어디까지 해석할지 정해 둔 파일',
        detail: '두 실험의 성공률이 다르고 그 사이에 기록하는 규칙도 바뀌었다는 점이 적혀 있습니다. 실행 당시의 프로그램 버전, 과제 데이터 버전, Azure 모델의 세부 버전, 서버 환경이 남아 있지 않아 원인을 말하지 않는다는 원칙(causal_attribution: false)도 여기 있습니다.',
        source: `integrity-incidents.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L1-L46`,
        href: `${INTEGRITY_SOURCE}/data/notes/integrity-incidents.yaml#L1-L46`,
      },
      {
        id: 'grades-folder',
        label: '외부 채점 결과를 모아 둔 폴더',
        detail: '채점을 마친 실험의 결과가 모여 있습니다. 2026년 12월 22일 기준으로 exp013과 exp025는 여기에 없습니다.',
        source: 'data/grades',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
      },
    ],
  },
  {
    ...journalCatalog['from-audio-to-multimodal-sandbox'],
    dek: '파일 경로를 넘기는 일과 내용을 지각하게 만드는 일은 달랐다. packages, 조건부 audio analyzer, audio·video·Skills sandbox로 이어진 세 실행을 그 차이에서 다시 읽는다.',
    thesis: '세 실행에서 확인된 것은 perception 경로의 확장이다. 그것이 결과 품질을 개선했다는 인과 효과는 아직 확인되지 않았다.',
    thesisCitations: ['exp011-config', 'exp012-config', 'exp026-config', 'perception-contract'],
    publishedAt: '2026-07-15',
    period: 'exp011 → exp012 → exp026',
    readingMinutes: 9,
    benchmark: { kind: 'perception' },
    readingStyle: 'reflective',
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'perception',
      alt: 'exp011 packages, exp012 조건부 audio analyzer, exp026 audio와 video 및 Skills sandbox로 확장된 구성 경로',
      caption: '세 report의 관측값과 checked-in 구성을 함께 보되, 경로의 확장을 품질 개선의 원인으로 읽지는 않는다.',
    },
    comparisonChart: {
      kind: 'dual',
      title: 'Information sector의 관측 결과',
      description: '세 report snapshot의 완료율과 Self-QA를 나란히 놓는다.',
      primary: { label: 'Completion', unit: '%', color: '#2563eb', domain: [0, 100] },
      secondary: { label: 'Self-QA', unit: '/10', color: '#b45309', domain: [0, 10] },
      data: [],
      caveat: '동일 task의 paired causal comparison이 아니다. 세 실행은 범위, 모델, reasoning, runner, Skills와 perception 구성이 함께 다르다.',
    },
    sections: [
      {
        label: '경계',
        heading: '경로는 감각이 아니다',
        benchmarkNarrative: 'perception-baseline',
        paragraphs: [
          'reference file에 접근하고 media package를 설치하는 것은 내용을 들었다는 뜻이 아니다.',
          '첫 실행은 파일을 다룰 환경을 넓혔지만 perception preprocessor는 구성하지 않았다.',
        ],
        paragraphCitations: [['exp011-config'], ['exp011-report', 'perception-contract']],
      },
      {
        label: '청각',
        heading: '조건부 hearing',
        benchmarkNarrative: 'perception-audio',
        paragraphs: [
          '다음 실행은 audio reference가 있는 task에만 별도 analyzer를 호출하고 분석을 prompt 앞에 주입하도록 구성했다.',
          '그러나 구성 주석, YAML 날짜와 report snapshot은 서로 완전히 맞지 않는다.',
        ],
        paragraphCitations: [['exp012-config', 'audio-history'], ['exp012-report', 'exp012-config', 'perception-contract']],
      },
      {
        label: '확장',
        heading: 'hearing + vision + Skills',
        benchmarkNarrative: 'perception-sandbox',
        paragraphs: [
          '세 번째 실행은 조건부 audio와 video analysis, task-aware Skills, sandbox execution을 한 경로에 묶었다.',
          'Docker가 없을 때 local subprocess로 물러서지 않도록 실행 경계도 함께 바뀌었다.',
        ],
        paragraphCitations: [['exp026-config', 'sandbox-history'], ['exp026-runner', 'docker-history']],
      },
      {
        label: '관측',
        heading: '세 report가 말하는 것',
        benchmarkNarrative: 'perception-results',
        paragraphs: [
          '세 report에서 Information sector의 완료 수와 Self-QA는 서로 다른 방향으로 움직였다.',
          '이 차이는 perception의 단독 효과가 아니라 서로 다른 실행 묶음의 관측값이다.',
        ],
        paragraphCitations: [['exp011-report', 'exp012-report', 'exp026-report'], ['exp011-report', 'exp012-report', 'exp026-report', 'perception-contract']],
        callout: '같은 sector row라는 사실만으로 paired experiment가 되지는 않는다. Information-only 실행과 full benchmark의 sector slice는 관측 범위가 다르다.',
        calloutCitations: ['perception-contract'],
      },
      {
        label: '병목',
        heading: '관측된 runtime과 format 실패',
        benchmarkNarrative: 'perception-failure',
        paragraphs: [
          '입력 경로가 넓어진 실행에서도 media runtime은 독립적으로 실패했다.',
          '지각, 실행, 산출물 규격, 외부 품질을 하나의 success로 압축하면 다음 병목을 구분할 수 없다.',
        ],
        paragraphCitations: [['exp026-report', 'exp026-failure'], ['exp026-report', 'exp026-config', 'perception-contract']],
      },
      {
        label: '결정',
        heading: '다음 perception contract',
        benchmarkNarrative: 'perception-decision',
        paragraphs: [
          '다음 실행부터 perception의 구성 여부와 실제 호출·결과를 분리해 기록한다.',
          '외부 품질과 실행 identity가 없는 동안 architecture change와 quality claim 사이의 문장을 멈춘다.',
        ],
        paragraphCitations: [['perception-contract'], ['audio-history', 'sandbox-history', 'docker-history', 'perception-contract']],
      },
    ],
    evidence: [
      {
        id: 'exp011-report',
        label: 'exp011 report · Information 관측값',
        detail: 'full benchmark 실행 summary와 Information sector row. 외부 grading은 대기 상태다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L75`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp011_GPT52Chat_domain_packages/report/report.md#L1-L75`,
      },
      {
        id: 'exp012-report',
        label: 'exp012 report · Information-only 관측값',
        detail: 'Information-only summary와 sector row. YAML metadata와 다른 report date를 포함하며 외부 grading은 대기 상태다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L72`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp012_GPT52Chat_audio_multiagent/report/report.md#L1-L72`,
      },
      {
        id: 'exp026-report',
        label: 'exp026 report · Information 관측값',
        detail: 'full benchmark sandbox 실행 summary와 Information sector row. 수치는 self-assessed pre-grading snapshot이다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L75`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1-L75`,
      },
      {
        id: 'exp011-config',
        label: 'exp011 package notice',
        detail: 'subprocess에 domain package 목록과 환경 제약을 알렸지만 perception preprocessor는 구성하지 않은 출발점.',
        source: `exp011_GPT52Chat_domain_packages.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L180`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp011_GPT52Chat_domain_packages.yaml#L1-L180`,
      },
      {
        id: 'exp012-config',
        label: 'exp012 조건부 audio analyzer 설정',
        detail: 'has_audio_files trigger, gpt-audio-1.5, prompt_prefix 주입 설정과 header·created_at metadata를 함께 확인한다.',
        source: `exp012_GPT52Chat_audio_multiagent.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L18, L147-L165`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml#L1-L165`,
      },
      {
        id: 'exp026-config',
        label: 'exp026 perception + Skills 설정',
        detail: 'GPT-5.4 low, 조건부 audio/video analyzer, frame budget, Skills 안내, Docker-required sandbox가 함께 들어간 구성.',
        source: `exp026_sandbox_skills_multimodal.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L50-L270`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml#L50-L270`,
      },
      {
        id: 'exp026-runner',
        label: 'sandbox Docker fail-loud 경계',
        detail: 'use_docker=always에서 image 또는 daemon이 없으면 backend_unavailable로 종료하고 local 실행으로 fallback하지 않는다.',
        source: `sandbox_runner.py@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1034-L1053`,
        href: `${PERCEPTION_SOURCE}/batch-runner/core/sandbox_runner.py#L1034-L1053`,
      },
      {
        id: 'exp026-failure',
        label: 'exp026 Information media-runtime 실패',
        detail: 'report가 MoviePy type mismatch를 Information sector의 media-runtime fragility 사례로 기록한다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1548`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1548`,
      },
      {
        id: 'audio-history',
        label: 'audio preprocessor framework 도입',
        detail: 'audio analyzer와 preprocessor config·dispatch 경로를 도입한 pinned history.',
        source: `${AUDIO_PREPROCESSOR_COMMIT.slice(0, 7)} · 2026-03-09`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${AUDIO_PREPROCESSOR_COMMIT}`,
      },
      {
        id: 'sandbox-history',
        label: 'multimodal Skills sandbox 도입',
        detail: 'containerized sandbox, task-aware Skills, video perception 경로를 함께 도입한 pinned history.',
        source: `${SANDBOX_MULTIMODAL_COMMIT.slice(0, 7)} · 2026-07-07`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${SANDBOX_MULTIMODAL_COMMIT}`,
      },
      {
        id: 'docker-history',
        label: 'exp026 Docker-required 전환',
        detail: 'exp026 use_docker를 always로 고정해 silent local fallback을 닫은 pinned history.',
        source: `${DOCKER_ALWAYS_COMMIT.slice(0, 7)} · 2026-07-09`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${DOCKER_ALWAYS_COMMIT}`,
      },
      {
        id: 'perception-contract',
        label: 'perception 측정·해석 계약',
        detail: '구성 경로와 report 관측을 분리하고 analyzer 호출 수·외부 품질을 unknown으로, causal_attribution을 false로 고정한다.',
        source: 'data/notes/perception-pipeline.yaml · generated evidence contract',
        href: `${REPO}/data/notes/perception-pipeline.yaml`,
      },
    ],
  },
  {
    ...journalCatalog['what-does-success-mean'],
    dek: '220개 중 200개가 success로 기록됐을 때 우리는 대부분의 일이 끝났다고 생각했다. 같은 직군의 두 산출물만 골라 검증 포인트를 세 가지로 줄이고 직접 확인하면서, 그 숫자가 어디까지 말할 수 있는지 다시 배웠다.',
    thesis: '이번 회고에서 확인한 것은 단순했다. 실행이 끝난 것, 파일이 열리는 것, 요청한 분석이 들어 있는 것은 서로 다른 성공이었다.',
    thesisCitations: ['exp026-summary', 'success-contract'],
    publishedAt: '2026-07-15',
    period: 'exp026 task review',
    readingMinutes: 11,
    benchmark: { kind: 'success' },
    readingStyle: 'reflective',
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'task-contrast',
      alt: '같은 금융 분석 직군의 workbook과 briefing을 execution, integrity, fidelity, external quality 네 층으로 비교',
      caption: '같은 직군과 같은 sandbox에서도 성공의 층은 다르게 갈렸다. Self-QA는 그 차이를 발견하는 신호이지 외부 품질 판정이 아니다.',
    },
    comparisonChart: {
      kind: 'bar',
      title: '같은 직군, 서로 다른 내부 진단',
      description: '두 task의 Self-QA를 비교한다.',
      primary: { label: 'Self-QA', unit: '/10', color: '#b45309', domain: [0, 10] },
      data: [],
      caveat: 'Self-QA는 실행 중 모델이 남긴 내부 진단이다. exp026 외부 grade는 현재 공개·checked-in 근거에 없다.',
    },
    sections: [
      {
        label: '상황',
        heading: '90.9%를 보고 일이 끝났다고 생각했다',
        benchmarkNarrative: 'success-expectation',
        paragraphs: [
          '높은 완료율은 우리에게 꽤 분명한 답처럼 보였다.',
          '그런데 재시도와 자체 점검 점수는 조금 다른 이야기를 하고 있었다.',
        ],
        paragraphCitations: [['exp026-summary'], ['success-contract']],
      },
      {
        label: '태스크',
        heading: '220개 대신 두 태스크로 범위를 줄였다',
        benchmarkNarrative: 'success-status',
        paragraphs: [
          '전체 결과를 한꺼번에 설명하는 대신 같은 직군의 두 태스크만 골랐다.',
          '직접 확인할 질문도 세 가지로 줄이고, 아직 답할 수 없는 품질 평가는 남겨두었다.',
        ],
        paragraphCitations: [['workbook-row', 'briefing-row'], ['success-contract', 'grade-inventory']],
      },
      {
        label: '액션',
        heading: '파일을 열고 꼭 필요한 분석부터 셌다',
        benchmarkNarrative: 'success-workbook',
        paragraphs: [
          '첫 번째 태스크에서 반드시 확인해야 할 것은 회사 수, 데이터 출처, 파일의 사용 가능성이었다.',
          '엑셀을 직접 열고 시트, 회사 행, 수식과 기본 사용 기능을 차례로 확인했다.',
        ],
        paragraphCitations: [['workbook-prompt', 'workbook-artifact'], ['workbook-row', 'workbook-qa', 'workbook-artifact', 'success-contract']],
        callout: '파일이 열리는지 확인하는 일은 중요했다. 다만 그것은 분석이 끝났다는 뜻이 아니라, 분석을 시작할 수 있다는 뜻에 가까웠다.',
        calloutCitations: ['workbook-artifact', 'success-contract'],
      },
      {
        label: '결과',
        heading: '파일은 열렸지만 확인 가능한 범위가 달랐다',
        benchmarkNarrative: 'success-briefing',
        paragraphs: [
          '워크북과 브리핑 모두 파일 형태는 갖췄지만, 직접 확인할 수 있는 범위는 달랐다.',
          '특히 높은 자체 점검 점수도 출처와 의사결정 가치를 대신 확인해주지는 못했다.',
        ],
        paragraphCitations: [['briefing-prompt', 'briefing-artifacts'], ['briefing-row', 'briefing-artifacts', 'grade-inventory', 'success-contract']],
      },
      {
        label: '가설 검증',
        heading: '세 가지 발견이 처음의 가설을 바꿨다',
        benchmarkNarrative: 'success-interpretation',
        paragraphs: [
          '두 태스크를 나란히 놓자 중요한 차이가 세 가지로 정리됐다.',
          'success가 곧바로 사람에게 넘길 수 있는 결과라는 처음의 가설은 이 데이터만으로 지지되지 않았다.',
        ],
        paragraphCitations: [['workbook-qa', 'briefing-row', 'success-contract'], ['grade-inventory', 'success-contract']],
      },
      {
        label: '근본 원인',
        heading: '문제는 네 질문을 한 줄에 넣은 데 있었다',
        benchmarkNarrative: 'success-decision',
        paragraphs: [
          '모델의 능력만이 아니라 성공을 기록하는 방식 자체가 결과를 흐리고 있었다.',
          '이후에는 report success 비율은 success 규칙을 통과한 결과로 남기고, 실행·파일·요구사항·외부 품질은 따로 확인한다.',
        ],
        paragraphCitations: [['success-contract'], ['exp026-summary', 'success-contract']],
        points: [
          '실행: 프로세스가 끝났는가',
          '파일: 요청한 파일이 존재하고 열리는가',
          '요구사항: 데이터, 범위, 형식을 충족했는가',
          '품질: 전문가가 정확하고 유용하다고 판단했는가',
        ],
      },
    ],
    evidence: [
      {
        id: 'exp026-summary',
        label: 'exp026 self-assessed 실행 summary',
        detail: 'pre-grading scope, 전체 task, success, retry와 Self-QA 집계. file-generation aggregate의 0/0/0도 같은 범위에 남아 있다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1-L56`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1-L56`,
      },
      {
        id: 'workbook-row',
        label: 'workbook task report row',
        detail: 'qa_failed, retried 여부, 선택 파일 수, Self-QA와 latency를 기록한 task row.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L221`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L221`,
      },
      {
        id: 'workbook-qa',
        label: 'workbook Self-QA issues',
        detail: '회사 수, sector 분류와 public web data 문제를 기록한 내부 QA 진단.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1073-L1077`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1073-L1077`,
      },
      {
        id: 'workbook-prompt',
        label: 'workbook 원문 task와 pinned self-report',
        detail: '전체 S&P 500, 기준일, public web data와 sortable workbook 요구를 포함한 task instruction.',
        source: `self_report.json@${SUCCESS_HF_REVISION.slice(0, 7)} · task_results[135] · L5883-L5921 · sha256 ec93ad9a…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/self_report.json`,
      },
      {
        id: 'workbook-artifact',
        label: '선택된 S&P 500 workbook',
        detail: '직접 parser 검사에 사용한 immutable XLSX. artifact SHA-256과 구조 측정값은 success contract에 고정했다.',
        source: `sp500_pe_deep_dive.xlsx@${SUCCESS_HF_REVISION.slice(0, 7)} · sha256 fb26bf7b…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/deliverable_files/8079e27d-b6f3-4f75-a9b5-db27903c798d/sp500_pe_deep_dive.xlsx`,
      },
      {
        id: 'briefing-row',
        label: 'briefing task report row',
        detail: 'success, retried 여부, 선택 파일 수, Self-QA와 latency를 기록한 task row.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L223`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L223`,
      },
      {
        id: 'briefing-prompt',
        label: 'briefing 원문 task와 pinned self-report',
        detail: '약 30장, Latin America macro·technology·venture·fintech 구성과 PPTX/PDF 요구를 포함한 instruction.',
        source: `self_report.json@${SUCCESS_HF_REVISION.slice(0, 7)} · task_results[137] · L5963-L5999 · sha256 ec93ad9a…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/self_report.json`,
      },
      {
        id: 'briefing-artifacts',
        label: '선택된 LatAm briefing 산출물',
        detail: '직접 구조 검사한 pinned PPTX, PDF와 support manifest. 두 primary artifact의 hash를 contract에 고정했다.',
        source: `deliverable_files/9e8607e7…@${SUCCESS_HF_REVISION.slice(0, 7)}`,
        href: `${SUCCESS_HF}/tree/${SUCCESS_HF_REVISION}/deliverable_files/9e8607e7-a38a-491f-ace1-e5ea7dc477cb`,
      },
      {
        id: 'grade-inventory',
        label: 'checked-in grade identity inventory',
        detail: 'dummy, exp003, exp998 grade를 exp026에 대입하지 않는다. non-dummy exp026 identity가 생기면 generator가 실패한다.',
        source: `data/grades@${SUCCESS_SOURCE_SHA.slice(0, 7)} · exp026 match 0`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/tree/${SUCCESS_SOURCE_SHA}/data/grades`,
      },
      {
        id: 'success-contract',
        label: 'success 네 층과 artifact 측정 계약',
        detail: 'pinned revision·hash, 직접 구조 검사, report 관측과 external quality unknown을 분리한 generated evidence source.',
        source: `success-layers.yaml@${SUCCESS_CONTRACT_SHA.slice(0, 7)} · L1-L123`,
        href: `${SUCCESS_CONTRACT_SOURCE}/data/notes/success-layers.yaml#L1-L123`,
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