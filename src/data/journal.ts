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
    dek: '실제 업무 220개를 AI에게 시키면서, 결과물을 다섯 단계로 점검하라는 긴 지시문을 붙여 봤습니다. 더 잘할 줄 알았는데 실패한 과제가 두 배 넘게 늘었습니다. 왜 그랬는지, 이 결과를 어디까지 믿어도 되는지 적었습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 모음 GDPval을 여러 모델에게 시켜 보고, 무엇이 되고 무엇이 안 되는지를 기록합니다. 과제는 220개입니다. 전자제품 매장 직원들이 쓸 하루 업무 점검표를 PDF로 만드는 일, 청바지 회사의 지역별 판매 실적을 발표 자료로 정리하는 일 같은 것이 들어 있습니다.',
        '이 글은 2026년 2월 26일부터 28일 사이에 돌린 실험을 다룹니다. 모델은 GPT-5.2-chat 하나이고, 시킨 과제도 매번 같은 220개입니다. 과제마다 뒤에 똑같이 붙이는 지시문을 세 가지로 바꿔 봤습니다. 짧은 지시문(exp003), 점검을 시키는 긴 지시문(exp004), 긴 지시문을 우리 서버에 맞게 고친 것(exp005)입니다.',
        '긴 지시문은 GDPval을 만든 OpenAI 연구진이 논문에 실은 것입니다. 논문에서는 GPT-5에게 이 지시문을 주자, 사람 전문가의 결과물과 나란히 놓고 고르는 평가에서 이기는 비율이 5%포인트 올랐습니다. 그래서 우리도 실패가 줄고 결과물이 좋아질 것으로 기대했습니다.',
      ],
      terms: ['gdpval', 'experiment', 'successRate', 'selfQa'],
    },
    thesis: '논문의 긴 지시문을 그대로 붙이자 성공한 과제가 220개 중 211개에서 200개로 줄었습니다. 지시문이 쓰라고 한 프로그램이 우리 서버에 없었던 것이 가장 큰 이유였습니다. 결과물이 더 좋아졌는지는 재지 않아서 알 수 없습니다.',
    thesisCitations: ['exp003-report', 'exp004-report'],
    publishedAt: '2026-07-16',
    revisedAt: '2026-12-22',
    period: '2026년 2월 · exp001~exp006',
    readingMinutes: 8,
    readingStyle: 'reflective',
    benchmark: { kind: 'prompt-complexity' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'prompt-complexity',
      alt: '짧은 지시문, 긴 지시문, 고친 긴 지시문이 각각 무엇을 요구했는지와 성공한 과제 수를 나란히 보여 주는 그림',
      caption: '세 지시문이 모델에게 시킨 일과 그 결과입니다. exp005의 지시문은 exp004의 지시문에서 두 번째 점검 단계만 고친 것입니다.',
    },
    comparisonChart: {
      kind: 'dual',
      title: '세 지시문의 성공률과 자체 점검 점수',
      description: '막대는 성공률이고, 선은 모델이 자기 결과물에 매긴 점수의 평균입니다. 성공률은 차례로 낮아졌고, 점수는 한 번 떨어졌다가 처음과 비슷한 값으로 돌아왔습니다.',
      primary: { label: '성공률', unit: '%', color: '#2563eb', domain: [0, 100] },
      secondary: { label: '자체 점검 점수 (10점 만점)', unit: '점', color: '#059669', domain: [0, 10] },
      data: [],
      caveat: '자체 점검 점수는 성공한 과제에만 있고, 다른 사람이나 모델이 채점한 점수가 아닙니다. exp005에서는 지시문 말고 다른 것도 함께 바뀌어서, exp004와의 차이를 지시문만의 효과로 볼 수 없습니다.',
    },
    sections: [
      {
        label: '실험',
        heading: '같은 과제에 지시문을 바꿔 붙였습니다',
        paragraphs: [
          '모델은 엑셀이나 PDF를 직접 만들지 못합니다. 파일을 만드는 파이썬 코드를 써 주면, 우리 서버가 그 코드를 돌려 결과 파일을 얻습니다. 지시문은 과제 설명 뒤에 붙어서 이 일을 어떻게 할지 알려 줍니다.',
          '짧은 지시문은 영어 108단어입니다. 말로 설명만 하지 말고 실제 파일을 만들고, 코드를 쓰기 전에 참고 파일의 구조부터 살피고, 무엇을 만들었는지 짧게 적으라는 내용입니다.',
          '긴 지시문은 883단어로 여덟 배쯤 깁니다. 짧은 지시문에 논문의 지시문을 더했습니다. 글꼴과 특수 문자를 어떻게 쓰라는 규칙이 있고, 답의 맨 끝에는 얼마나 자신 있는지를 0부터 100 사이 숫자로 적으라고 합니다.',
          '가장 큰 차이는 제출하기 전에 다섯 단계 점검을 반드시 하라는 부분입니다. 결과물을 LibreOffice라는 문서 프로그램으로 이미지로 바꾸고, 그 이미지를 보면서 글자가 잘리거나 겹친 곳이 없는지 확인하라는 식입니다.',
          'exp005에서는 이 가운데 두 번째 단계를 고쳤습니다. 우리 방식에서는 모델이 이미지를 볼 수 없어서, "이미지를 보고 확인하라"를 "이미지의 크기와 색을 프로그램으로 검사하라"로 바꿨습니다. 이때 서버에 LibreOffice를 새로 설치했고, 실패한 과제를 다시 돌리는 횟수는 두 번에서 한 번으로 줄였습니다.',
          '대시보드에는 세 조건이 Baseline, Elicit, Elicit v2라는 이름으로 나옵니다. Elicit은 다른 모델이나 서비스의 이름이 아니라, GDPval 논문의 긴 지시문을 붙였다는 표시입니다.',
        ],
        paragraphCitations: [
          ['run-once-code'],
          ['exp003-config'],
          ['exp004-config', 'paper-prompt'],
          ['exp004-config', 'paper-prompt'],
          ['exp005-config', 'libreoffice-added'],
          ['exp003-report', 'exp004-report', 'exp005-report'],
        ],
        callout: '같은 비교를 Azure가 관리하는 실행 환경에서도 하려고 exp001과 exp002 설정을 만들어 두었습니다. 하지만 두 실험의 결과 보고서는 저장소에 없습니다. 그래서 설정은 읽을 수 있어도 결과는 비교할 수 없습니다.',
        calloutCitations: ['exp001-config', 'exp002-config'],
      },
      {
        label: '결과',
        heading: '실패가 두 배 넘게 늘었습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp003-report', 'exp004-report', 'exp005-report'],
          ['exp003-report', 'exp004-report', 'exp005-config', 'exp005-report'],
          ['exp004-report', 'exp004-first-run'],
          ['exp003-report', 'exp004-report', 'exp005-report'],
        ],
        benchmarkNarrative: 'prompt-complexity-results',
      },
      {
        label: '이유',
        heading: '지시문이 시킨 일을 서버가 할 수 없었습니다',
        paragraphs: [
          '긴 지시문은 PDF를 반드시 LibreOffice로 만들라고 합니다. 그런데 exp004를 돌릴 때 우리 서버에는 LibreOffice가 없었습니다. 실패한 20개 가운데 7개가 이 프로그램을 찾지 못해 멈췄습니다. 앞에서 예로 든 매장 업무 점검표와 청바지 판매 발표 자료가 모두 여기에 들어 있습니다.',
          '이 7개는 짧은 지시문으로는 모두 성공했던 과제입니다. LibreOffice를 설치하고 돌린 exp005에서도 모두 성공했습니다.',
          'exp005에서는 다른 문제가 나왔습니다. 모델이 맨 끝에 글로 적어야 할 자신감 숫자를 코드 안에 적은 것입니다. 서버는 "CONFIDENCE[81]" 같은 줄을 명령으로 읽고, 그런 명령은 없다며 멈췄습니다. 실패한 21개 가운데 7개가 이렇게 끝났고, 이 7개도 짧은 지시문으로는 모두 성공했던 과제입니다.',
          '점검 단계도 논문에서처럼 돌아가지 않았습니다. 논문은 결과물이 나아진 이유 가운데 하나로, 모델이 결과물을 이미지로 열어 직접 확인하게 된 것을 꼽습니다. 우리 방식에서는 모델이 코드를 한 번에 다 써서 넘긴 뒤에야 서버가 그 코드를 돌리기 때문에, 모델이 결과를 볼 기회가 없습니다.',
          '그래서 점검에서 문제가 나와도 그 자리에서 고치지 못합니다. exp005에서 유언장을 쓰는 과제는, 모델이 코드에 넣은 페이지 수 검사에 스스로 걸려 그대로 실패했습니다.',
          '나머지 실패는 대부분 짧은 지시문에서도 나오던 종류입니다. 엑셀의 열 이름을 잘못 짐작하거나 코드의 따옴표를 닫지 않은 경우입니다. 이런 실패까지 긴 지시문 때문에 늘었는지는 알 수 없습니다.',
        ],
        paragraphCitations: [
          ['exp004-report', 'exp004-config', 'libreoffice-added', 'gdpval-tasks'],
          ['exp003-report', 'libreoffice-added', 'exp005-report'],
          ['exp003-report', 'exp005-report'],
          ['run-once-code', 'paper-effect'],
          ['run-once-code', 'exp005-report'],
          ['exp003-report', 'exp004-report', 'exp005-report'],
        ],
      },
      {
        label: '한계',
        heading: '말할 수 있는 것과 알 수 없는 것',
        paragraphs: [
          'exp003과 exp004 사이에 우리가 바꾼 것은 지시문뿐입니다. 모델, 프로그램, 다시 돌리는 횟수는 같았습니다. 그래서 "이 모델을 우리 서버에서 돌릴 때 논문의 지시문을 그대로 붙이자 실패가 늘었다"까지는 말할 수 있습니다.',
          '자세한 지시문이 늘 나쁘다고 말할 수는 없습니다. 다른 모델이나 다른 실행 환경에서는 결과가 다를 수 있습니다. exp005는 세 가지가 한꺼번에 바뀌어서, 무엇이 얼마나 영향을 줬는지 구분할 수 없습니다.',
          '결과물의 질이 달라졌는지도 알 수 없습니다. 여기서 성공은 코드가 오류 없이 끝나고 필요한 파일이 나왔다는 뜻입니다. 2026년 12월 현재 세 실험 가운데 다른 모델이 채점표로 따로 채점한 것은 exp003뿐입니다. 211개가 성공한 그 실험의 채점 점수는 평균 57.3%였습니다.',
        ],
        paragraphCitations: [
          ['exp003-config', 'exp004-config', 'libreoffice-added'],
          ['exp005-config', 'libreoffice-added'],
          ['run-once-code', 'exp003-grade'],
        ],
      },
      {
        label: '그다음',
        heading: '점검을 없애지 않고 줄였습니다',
        paragraphs: [
          '바로 다음 실험인 exp006에서는 점검을 세 단계로 줄이고, 이미지로 바꿔 보라는 요구를 뺐습니다. 자신감 숫자는 코드 밖에 적으라고 분명히 썼습니다. 모델이 한 번에 쓸 수 있는 답의 길이도 4,000토큰에서 16,384토큰으로 늘렸습니다. 토큰은 모델이 글을 나눠 세는 단위입니다.',
          'exp006에서는 220개 중 203개, 92.3%가 성공했습니다. 그래도 자신감 숫자가 코드에 섞인 실패가 3개 남았습니다. 그래서 3월 초부터는 지시문에만 맡기지 않고, 프로그램이 코드를 돌리기 전에 그 줄을 지우게 했습니다. 이렇게 고치고 돌린 exp007에서는 이 실패가 없었고, 209개가 성공했습니다.',
          '지시문은 짧을수록 좋다는 뜻도 아닙니다. 3월 3일에 돌린 두 실험을 보면, 582단어 지시문을 쓴 exp008에서는 215개가, 144단어로 줄인 exp009에서는 207개가 성공했습니다. 점검하라는 지시는 서버가 그 점검을 실제로 할 수 있고, 모델이 적을 것이 코드와 섞이지 않고, 문제가 나왔을 때 고칠 방법이 있을 때 쓸모가 있다고 봅니다.',
        ],
        paragraphCitations: [
          ['run-once-code', 'exp006-config'],
          ['exp006-report', 'tag-removal', 'dashboard-list'],
          ['dashboard-list', 'exp009-config'],
        ],
      },
    ],
    evidence: [
      {
        id: 'exp003-report',
        label: 'exp003 결과 보고서',
        detail: '짧은 지시문으로 돌린 결과입니다. 과제별 성공 여부와 점수, 실패한 9개의 이유가 있습니다.',
        href: `${REPO}/batch-runner/results/exp003_GPT52Chat_baseline_runner_exec/report/report.md`,
      },
      {
        id: 'exp004-report',
        label: 'exp004 결과 보고서',
        detail: '긴 지시문으로 돌린 결과입니다. 실패 분석(Failure Analysis)에 LibreOffice를 찾지 못해 멈춘 과제 7개의 번호가 있습니다.',
        href: `${REPO}/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/report/report.md`,
      },
      {
        id: 'run-once-code',
        label: '모델의 코드를 한 번 돌리는 부분',
        detail: 'exp004를 돌릴 때의 프로그램입니다. 모델의 답을 한 번 받아 코드를 꺼내고 그대로 돌립니다. 답의 길이를 4,000토큰으로 묶은 줄도 여기에 있습니다.',
        source: 'subprocess_runner.py@83d206d · L92-L131',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/83d206db875e5db1ead4c89de7f66d265a560108/batch-runner/core/subprocess_runner.py#L92-L131',
      },
      {
        id: 'exp003-config',
        label: 'exp003 설정 파일',
        detail: '짧은 지시문의 원문이 있습니다. suffix라고 적힌 부분입니다.',
        source: 'exp003_GPT52Chat_baseline_runner_exec.yaml · L47-L60, L99',
        href: `${REPO}/batch-runner/experiments/exp003_GPT52Chat_baseline_runner_exec.yaml#L47-L60`,
      },
      {
        id: 'exp004-config',
        label: 'exp004 설정 파일',
        detail: '긴 지시문의 원문이 있습니다. 148번째 줄에 LibreOffice를 설치하라는 항목이 있지만, 이 항목은 exp004가 끝난 뒤에 더해진 것입니다.',
        source: 'exp004_GPT52Chat_elicit_runner_exec.yaml · L47-L110, L148-L150',
        href: `${REPO}/batch-runner/experiments/exp004_GPT52Chat_elicit_runner_exec.yaml#L47-L110`,
      },
      {
        id: 'paper-prompt',
        label: 'GDPval 논문 부록 A.3',
        detail: '우리가 붙인 긴 지시문의 원문입니다. 다섯 단계 점검과, 마지막 줄에 자신감 숫자를 적으라는 부분이 여기에 있습니다.',
        href: 'https://arxiv.org/pdf/2510.04374#page=37',
      },
      {
        id: 'exp005-config',
        label: 'exp005 설정 파일',
        detail: '고친 두 번째 단계(94번째 줄)와, 다시 돌리는 횟수를 1로 줄인 설정(149번째 줄)이 있습니다. 설정 파일에는 2월 28일, 보고서에는 2월 27일로 적혀 있는데, 앞의 것은 한국 시각이고 뒤의 것은 세계 표준시입니다.',
        source: 'exp005_GPT52Chat_elicit_v2_runner_exec.yaml · L94, L147-L149',
        href: `${REPO}/batch-runner/experiments/exp005_GPT52Chat_elicit_v2_runner_exec.yaml#L94`,
      },
      {
        id: 'libreoffice-added',
        label: 'LibreOffice를 설치하도록 고친 기록',
        detail: 'exp004 보고서가 나오고 약 2시간 40분 뒤에 들어간 변경입니다. 이 글의 이전 판에는 exp004 때 설치 설정도 함께 바뀌었다고 적었는데, 이 기록을 보고 바로잡았습니다.',
        source: '6c97ffa · 2026-02-27 16:19 UTC',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/6c97ffac9a915dc089b8444eaa28af1625f71626',
      },
      {
        id: 'exp005-report',
        label: 'exp005 결과 보고서',
        detail: '고친 긴 지시문으로 돌린 결과입니다. 실패 분석에 자신감 숫자가 코드에 섞여 멈춘 과제 7개의 번호가 있습니다.',
        href: `${REPO}/batch-runner/results/exp005_GPT52Chat_elicit_v2_runner_exec/report/report.md`,
      },
      {
        id: 'exp001-config',
        label: 'exp001 설정 파일',
        detail: 'Azure가 관리하는 실행 환경에서 짧은 지시문으로 돌리려던 실험의 설정입니다.',
        href: `${REPO}/batch-runner/experiments/exp001_GPT52Chat_baseline.yaml`,
      },
      {
        id: 'exp002-config',
        label: 'exp002 설정 파일',
        detail: '같은 환경에서 긴 지시문으로 돌리려던 실험의 설정입니다.',
        href: `${REPO}/batch-runner/experiments/exp002_GPT52Chat_elicit.yaml`,
      },
      {
        id: 'exp004-first-run',
        label: 'exp004를 먼저 돌렸을 때의 보고서',
        detail: '다시 돌리는 횟수를 한 번으로 두고 돌린 첫 실행입니다. 처음 한 번에 실패한 과제가 68개로 적혀 있습니다. 두 번째 실행의 보고서로 바뀌기 전의 파일입니다.',
        source: 'report.md@6fc3554 · L24-L49',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/6fc3554ac7c72dae27db8f227d5d2f996aa66efb/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/report/report.md?plain=1#L24-L49',
      },
      {
        id: 'gdpval-tasks',
        label: 'GDPval 공개 과제 모음',
        detail: '220개 과제의 원문과 참고 파일이 있습니다. 매장 업무 점검표는 과제 번호 211d0093, 청바지 판매 발표 자료는 a69be28f, 유언장은 cd9efc18로 찾을 수 있습니다.',
        href: 'https://huggingface.co/datasets/openai/gdpval',
      },
      {
        id: 'paper-effect',
        label: 'GDPval 논문 3.4절',
        detail: '이 지시문을 주었을 때 GPT-5가 얼마나 나아졌는지 적은 부분입니다. 사람 평가에서 이기는 비율이 5%포인트 올랐고, 결과물을 이미지로 열어 확인한 비율이 15%에서 97%로 늘었다고 합니다.',
        href: 'https://arxiv.org/html/2510.04374#S3.SS4',
      },
      {
        id: 'exp003-grade',
        label: 'exp003을 따로 채점한 결과',
        detail: '2026년 8월에 GPT-5.6 Sol이 220개 결과물을 채점표로 채점한 기록입니다. 평균 점수 57.3이 맨 위에 있습니다.',
        href: `${REPO}/data/grades/grade__3e5a32b2733a3602c739ab81f6309a5d8fde44b2451406abda87c1d09e30a134.analysis.md`,
      },
      {
        id: 'exp006-config',
        label: 'exp006 설정 파일',
        detail: '세 단계로 줄인 점검, 자신감 숫자를 코드 밖에 적으라는 문장, 16,384토큰 설정이 있습니다.',
        href: `${REPO}/batch-runner/experiments/exp006_GPT52Chat_token16k_lite_elicit.yaml`,
      },
      {
        id: 'exp006-report',
        label: 'exp006 결과 보고서',
        detail: '줄인 점검으로 돌린 결과입니다. 실패한 17개의 이유가 있습니다.',
        href: `${REPO}/batch-runner/results/exp006_GPT52Chat_token16k_lite_elicit/report/report.md`,
      },
      {
        id: 'tag-removal',
        label: '자신감 숫자를 코드에서 지우게 한 기록',
        detail: '코드를 돌리기 전에 그 줄을 지우는 단계를 넣고 exp007을 만든 변경입니다.',
        source: '5c7e9e3 · 2026-03-02 19:37 UTC',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/5c7e9e3a4b27ea6c1f4a46324a636cd914f9a390',
      },
      {
        id: 'dashboard-list',
        label: '대시보드의 실험 목록',
        detail: '실험별 성공 수와 성공률이 한 표(Leaderboard)에 있습니다. exp006부터 exp009처럼 날짜가 이른 실험은 표의 뒤쪽 장에 있습니다.',
        href: 'https://hyeonsangjeon.github.io/gdpval-realworks/',
      },
      {
        id: 'exp009-config',
        label: 'exp009 설정 파일',
        detail: 'exp008에서 지시문만 줄인 실험의 설정입니다. 맨 위에 무엇을 뺐는지 적혀 있습니다.',
        href: `${REPO}/batch-runner/experiments/exp009_GPT52Chat_lightweight_suffix_elicit.yaml`,
      },
    ],
  },
  {
    ...journalCatalog['360-minute-experiment'],
    dek: 'AI에게 업무 과제 220개를 차례로 시키면 몇 시간씩 걸립니다. 2026년 5월에는 그렇게 돌리던 실험이 시간 한도에 걸려 5시간 반 만에 강제로 꺼졌고, 처음부터 다시 돌려야 했습니다. 이 글은 그날 이어서 돌리지 못한 까닭과, 고친 뒤에 돌린 실험 두 개의 결과를 다룹니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 220개(GDPval)를 여러 AI 모델에게 시켜 보고 그 결과를 기록합니다. 모델이 코드를 쓰면 우리 프로그램이 그 코드를 실행해 엑셀, 문서, 영상 같은 결과 파일을 얻고, 같은 모델에게 결과물을 보여 주며 10점 만점으로 점수를 매기게 합니다. 이것이 자체 점검입니다. 220개를 한 바퀴 돌고 나면 실패한 과제만 모아 다시 돌립니다. 오류가 난 과제가 실패한 과제이고, 5월부터는 자체 점검에서 5점을 못 받은 과제도 여기에 넣습니다.',
        '실험은 GitHub가 빌려주는 서버에서 돌립니다. GitHub Actions라는 서비스입니다. 서버를 한 번 빌려서 돌리는 것을 이 글에서는 "실행 한 번"이라고 부르겠습니다. 실행 한 번은 360분, 곧 6시간을 넘길 수 없고, 그 안에서 과제를 돌리는 시간에는 더 짧은 한도를 따로 걸어 두었습니다. 그래서 오래 걸리는 실험 하나를 끝내려면 실행이 여러 번 필요합니다.',
        '이 글에는 220개를 모두 돌린 실험 네 개가 나옵니다. 3월의 exp008과 exp010은 GPT-5.2-chat으로 돌렸고, 각각 실행 한 번 안에 끝나서 시간 한도에 걸린 적이 없습니다. 5월의 exp025는 GPT-5.4로 돌렸고, 강제로 꺼진 것이 이 실험입니다. 7월의 exp026도 GPT-5.4로 돌렸지만, 모델이 쓴 코드를 샌드박스(필요한 도구를 미리 넣어 둔 격리된 실행 공간)에서 실행했고 도구 설명서와 영상 분석도 더했습니다.',
      ],
      terms: [],
    },
    thesis: '실패한 과제를 다시 돌릴 때도 시간을 확인하도록 고친 뒤, 이 글의 두 실험(exp025, exp026)은 실행을 이어 가며 과제 220개를 끝까지 돌았습니다. 그래도 exp026에서는 여러 번 다시 돌리고도 20개가 끝내 성공하지 못했습니다.',
    thesisCitations: ['changelog', 'exp025-report', 'exp026-self-report'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-22',
    period: '2026년 3월~7월',
    readingMinutes: 6,
    readingStyle: 'reflective',
    featured: true,
    benchmark: { kind: 'runtime' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'runtime',
      alt: '5월 18일에 강제로 꺼진 실행과 고친 뒤의 시간 한도를 위아래로 비교한 시간표',
      caption: '시간은 과제를 돌리기 시작한 때부터 잰 것입니다.',
    },
    comparisonChart: {
      kind: 'stacked',
      title: '고친 뒤 두 실험은 어떻게 끝났나',
      description: '과제 220개의 마지막 기록을 성공과 그 밖으로 나눠 셌습니다.',
      primary: { label: '성공', unit: '개', color: '#059669', domain: [0, 220] },
      secondary: { label: '성공하지 못함', unit: '개', color: '#e11d48' },
      data: [],
      caveat: '두 실험은 실행 환경과 도구가 달라서, 어느 쪽이 나은지 비교하는 그림이 아닙니다. 성공은 프로그램이 남긴 기록이고, 결과물을 채점한 값이 아닙니다.',
    },
    sections: [
      {
        label: '사건',
        heading: '5시간 반을 돌린 실험이 꺼졌습니다',
        paragraphs: [],
        paragraphCitations: [
          ['github-limits', 'relay-start'],
          ['incident-fix', 'incident-workflow'],
          ['changelog', 'incident-workflow'],
        ],
        points: [
          '과제가 하나 끝날 때마다 결과를 파일에 적습니다.',
          '시간이 다 되기 전에 스스로 멈추고, 남은 과제를 표시해 둡니다.',
          '남은 과제가 있으면 그때까지의 결과를 외부 저장소에 올리고 다음 실행을 시작시킵니다.',
          '다음 실행은 성공한 과제를 건너뛰고, 남은 과제와 실패한 과제를 돌립니다.',
        ],
        benchmarkNarrative: 'runtime-incident',
      },
      {
        label: '고친 것',
        heading: '다시 돌리는 동안에는 시간을 확인하지 않았습니다',
        paragraphs: [],
        paragraphCitations: [
          ['changelog'],
          ['incident-fix'],
          ['incident-fix', 'exp026-times', 'gdpval-tasks', 'incident-workflow'],
        ],
        benchmarkNarrative: 'runtime-policy',
      },
      {
        label: '결과',
        heading: '끝까지 돌았지만 모두 성공하지는 못했습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp025-handover', 'exp025-report', 'exp008-report', 'exp010-report'],
          ['exp026-handover', 'relay-limit'],
          ['exp026-handover', 'relay-limit', 'exp026-self-report'],
          ['exp026-self-report', 'exp026-failures', 'sandbox-network'],
        ],
        benchmarkNarrative: 'runtime-results',
      },
      {
        label: '정리',
        heading: '시간 한도는 결과까지 바꿀 수 있습니다',
        paragraphs: [
          '이번에는 220개를 모두 채웠으니 빠진 과제가 없습니다. 하지만 과제는 정해진 순서대로 하나씩 돌기 때문에, 한 바퀴를 다 돌기 전에 꺼진 실험을 그대로 셌다면 뒤쪽 과제가 통째로 빠졌을 것입니다. 오래 걸리는 분야의 과제가 더 많이 빠질 수도 있습니다. exp026에서 영상 제작이나 언론 같은 정보 산업 과제는 평균 144초, 제조업 과제는 평균 79초가 걸렸습니다.',
          '이 글에서 확인한 것은 네 실험이 모두 220개를 끝까지 돌았다는 것입니다. "성공"은 우리 프로그램이 남긴 기록이고, 결과물이 좋다는 뜻은 아닙니다. 다른 모델이 채점표로 따로 채점한 결과는 네 실험 모두 아직 없습니다(2026년 12월 22일 기준).',
        ],
        paragraphCitations: [['exp025-report', 'exp026-self-report', 'exp026-times'], ['grades-folder']],
      },
    ],
    evidence: [
      {
        id: 'changelog',
        label: '프로그램 변경 기록 (CHANGELOG)',
        detail: '2026-05-17 항목을 찾으면 됩니다. exp025가 강제로 꺼진 경위와 타이머를 고친 내용을 5월 20일에 이 항목에 덧붙였습니다.',
        href: `${REPO}/CHANGELOG.md`,
      },
      {
        id: 'exp025-report',
        label: 'exp025 보고서',
        detail: '고친 날 처음부터 다시 시작해 끝까지 간 실험의 결과입니다. 걸린 시간과 과제 220개의 상태를 볼 수 있습니다.',
        href: `${REPO}/batch-runner/results/exp025_GPT54_high_postfix/report/report.md`,
      },
      {
        id: 'exp026-self-report',
        label: 'exp026이 공개한 결과 파일',
        detail: '성공 200개, 오류 6개가 적혀 있습니다. 다시 돌렸다는 표시는 105개에 있지만, 실행이 바뀔 때 넘겨받아 다시 돌린 과제에는 표시가 남지 않아서 실제로 다시 돌린 과제는 이보다 많습니다.',
        href: `${HF_EXP026}/blob/main/self_report.json`,
      },
      {
        id: 'github-limits',
        label: 'GitHub의 실행 시간 제한 안내',
        detail: '영어 문서입니다. 한 번에 돌릴 수 있는 시간이 GitHub가 빌려주는 서버는 최대 6시간, 직접 마련한 서버는 최대 5일이고, 요청해도 늘려 주지 않는다고 적혀 있습니다.',
        source: 'docs.github.com · Actions limits',
        href: 'https://docs.github.com/en/actions/reference/limits',
      },
      {
        id: 'relay-start',
        label: '이어 돌리기를 처음 넣은 코드 (3월 5일)',
        detail: '제한 시간 전에 멈추고, 중간 결과를 올리고, 다음 실행을 시작시키는 기능이 이때 들어갔습니다.',
        source: 'commit b78c857 · 2026-03-05',
        href: `${RUNTIME_COMMIT}/b78c857f8c66e0fc2e5babe869ab6be75b5baea4`,
      },
      {
        id: 'incident-fix',
        label: '강제 종료를 막으려고 고친 코드 (5월 20일)',
        detail: '커밋 설명에 그날의 기록이 영어로 남아 있습니다. 한 바퀴 도는 데 약 250분, 다시 돌릴 과제 86개, 63번째를 돌리던 약 330분에 강제 종료됐다는 내용입니다. 타이머와 시간 한도를 바꾼 부분도 볼 수 있습니다.',
        source: 'commit 62471a4 · 2026-05-20',
        href: `${RUNTIME_COMMIT}/62471a4a682b2f2439bba81a7eb24335a8f4931f`,
      },
      {
        id: 'incident-workflow',
        label: '꺼진 날의 실행 설정 파일',
        detail: '실행 한 번의 한도 360분과 과제를 돌리는 시간 한도 330분이 적혀 있습니다. 남은 과제가 있을 때만(needs_relay) 결과를 올리고 다음 실행을 시작시키는 것도 여기서 볼 수 있습니다.',
        source: 'batch-run.yml@36b0e5b · L42-L355',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/36b0e5bed5e9be2622e505f68d3746eec1b6cc12/.github/workflows/batch-run.yml#L42-L355',
      },
      {
        id: 'exp026-times',
        label: 'exp026 보고서의 시간 기록',
        detail: '산업별 평균 시간과 과제마다 걸린 시간이 나옵니다. 모델이 코드를 쓰고 그 코드가 실행되는 동안만 잰 값입니다. 본문의 영화 합성 과제는 135번입니다.',
        source: `report.md@${RUNTIME_SOURCE_SHA.slice(0, 7)} · L68-L305`,
        href: `${RUNTIME_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L68-L305`,
      },
      {
        id: 'gdpval-tasks',
        label: 'OpenAI가 공개한 GDPval 과제',
        detail: '과제 지시문의 원문을 볼 수 있습니다. 영화 합성 과제는 task_id가 a941b6d8로, 쇼핑센터를 찾는 과제는 0818571f로 시작합니다.',
        source: 'openai/gdpval',
        href: 'https://huggingface.co/datasets/openai/gdpval',
      },
      {
        id: 'exp025-handover',
        label: 'exp025가 중간 결과를 올린 기록',
        detail: '5월 20일에 중간 결과(_checkpoint)를 한 번 올리고 최종 결과를 올렸습니다. 실행 두 번으로 끝났다는 뜻입니다. 중간 결과 파일에는 남은 과제가 70개로 적혀 있습니다.',
        source: 'HyeonSang/exp025_GPT54_high_postfix · commits',
        href: 'https://huggingface.co/datasets/HyeonSang/exp025_GPT54_high_postfix/commits/main',
      },
      {
        id: 'exp008-report',
        label: 'exp008 보고서',
        detail: '첫머리 표에 걸린 시간이 149분 7초로 적혀 있습니다. 360분 한도보다 짧고, 이어 돌리기를 넣기 전이라 실행 한 번으로 끝낸 실험입니다.',
        source: `report.md@${RUNTIME_SOURCE_SHA.slice(0, 7)} · L3-L14`,
        href: `${RUNTIME_SOURCE}/batch-runner/results/exp008_GPT52Chat_resume2_elicit_v2/report/report.md#L3-L14`,
      },
      {
        id: 'exp010-report',
        label: 'exp010 보고서',
        detail: '같은 표에 183분 22초로 적혀 있습니다. 이 실험도 360분 안에, 중간 결과를 넘기는 일 없이 실행 한 번으로 끝났습니다.',
        source: `report.md@${RUNTIME_SOURCE_SHA.slice(0, 7)} · L3-L14`,
        href: `${RUNTIME_SOURCE}/batch-runner/results/exp010_GPT52Chat_resume2_elicit_v2/report/report.md#L3-L14`,
      },
      {
        id: 'exp026-handover',
        label: 'exp026이 중간 결과를 올린 기록',
        detail: '중간 결과(_checkpoint/progress.json)를 일곱 번 올리고 최종 결과를 올렸습니다. 첫 번째 파일에는 돌려 본 166개 가운데 100개가 임시 파일 오류로 적혀 있습니다. 성공은 7월 11일 파일에 114개, 13일 파일에 194개입니다. 두 날짜 사이에 비어 있는 이틀도 보입니다.',
        source: 'HyeonSang/exp026_sandbox_skills_multimodal · commits',
        href: `${HF_EXP026}/commits/main`,
      },
      {
        id: 'relay-limit',
        label: '샌드박스 오류를 고치고 이어 돌리기 한도를 늘린 코드 (7월 13일)',
        detail: '샌드박스의 임시 파일을 지우지 못하던 권한 오류를 고쳤습니다. 같은 커밋에서 이어 돌리는 횟수(relay_max_runs)를 5에서 10으로 바꾸고, 여섯 번째는 사람이 시작해야 한다고 적었습니다.',
        source: 'commit 8d5631b · 2026-07-13',
        href: `${RUNTIME_COMMIT}/8d5631bd4a0497ecf15c4d7cf2aabad69206fb86`,
      },
      {
        id: 'exp026-failures',
        label: 'exp026 보고서의 실패 분석',
        detail: '성공하지 못한 과제들의 까닭을 모델이 정리한 부분입니다. 둘째 문단에, 점검에서 떨어진 과제 대부분이 인터넷 자료가 필요한 과제였다고 적혀 있습니다. 과제마다 남은 지적은 같은 보고서의 QA Issues에 있습니다.',
        source: `report.md@${RUNTIME_SOURCE_SHA.slice(0, 7)} · L1546-L1554`,
        href: `${RUNTIME_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1546-L1554`,
      },
      {
        id: 'sandbox-network',
        label: '샌드박스의 인터넷을 막는 설정',
        detail: '샌드박스를 띄우는 명령입니다. "--network", "none"이 인터넷 연결을 끊는 부분입니다.',
        source: 'sandbox_runner.py@8d5631b · L851-L857',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/8d5631bd4a0497ecf15c4d7cf2aabad69206fb86/batch-runner/core/sandbox_runner.py#L851-L857',
      },
      {
        id: 'grades-folder',
        label: '따로 채점한 결과를 모아 둔 폴더',
        detail: '채점을 마친 실험의 결과가 모여 있습니다. 2026년 12월 22일 기준으로 이 글의 네 실험(exp008, exp010, exp025, exp026)은 여기에 없습니다.',
        source: 'data/grades',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
      },
    ],
  },
  {
    ...journalCatalog['honest-pipeline-lower-score'],
    dek: 'AI에게 업무 과제 220개를 같은 설정으로 두 번 맡겼더니, "성공"으로 기록된 과제가 3월의 211개에서 5월의 181개로 줄었습니다. 그런데 그 사이에 우리는 AI가 스스로 낮은 점수를 준 결과물까지 "성공"으로 적던 문제를 고쳤습니다. 줄어든 숫자를 어떻게 읽어야 하는지 적었습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 220개(GDPval)를 여러 AI 모델에게 시켜 보고 그 결과를 기록합니다. 모델이 코드를 쓰면 우리 프로그램이 그 코드를 실행해 엑셀이나 문서 같은 결과 파일을 얻습니다. 그다음 같은 모델에게 결과물을 보여 주고 점수를 매기게 합니다. 이 자체 점검의 합격선은 10점 만점에 5점입니다.',
        '이 글은 3월에 돌린 실험(exp013)과 5월에 돌린 실험(exp025)을 비교합니다. 둘 다 GPT-5.4에게 220개를 모두 맡겼고, 설정 파일에 적은 지시문과 점검 기준도 똑같습니다. 글에 나오는 숫자는 실험이 끝날 때 프로그램이 만든 보고서에서 가져왔습니다.',
        '같은 설정으로 다시 돌린 것은 그 사이에 프로그램을 고쳤기 때문입니다. 3월의 프로그램은 모델이 스스로 5점 미만을 준 결과물도 "성공"으로 적고 있었습니다. 5월 17일에 이 문제를 고친 뒤, 숫자가 어떻게 달라지는지 보려고 한 번 더 돌렸습니다.',
      ],
      terms: ['successRate', 'selfQa'],
    },
    thesis: '3월의 "성공" 211개에는 자체 점검에서 합격선에 못 미친 과제가 47개 들어 있었고, 5월의 181개에는 하나도 없습니다. 적는 규칙이 달라졌고 실행 당시의 정보도 다 남아 있지 않아서, 성공이 줄어든 까닭이 모델인지 프로그램을 고친 것인지는 이 기록만으로 말할 수 없습니다.',
    thesisCitations: ['exp013-tasks', 'exp025-tasks', 'measurement-contract'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-22',
    period: '2026년 3월과 5월',
    readingMinutes: 5,
    readingStyle: 'reflective',
    benchmark: { kind: 'integrity' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'integrity',
      alt: '3월의 exp013과 5월의 exp025에서 과제 220개가 각각 어떻게 기록됐는지 나란히 보여 주는 막대 그림',
      caption: '막대 하나가 과제 전체이고, 노란 부분은 자체 점검에서 합격선을 못 넘은 과제입니다.',
    },
    sections: [
      {
        label: '숫자',
        heading: '같은 설정으로 돌렸는데 성공이 줄었습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp013-report', 'exp025-report', 'exp025-tasks'],
          ['qa-failed-before'],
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
        ],
        benchmarkNarrative: 'integrity-qa-failed',
      },
      {
        label: '비교',
        heading: '줄어든 이유를 하나로 말할 수는 없습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp013-config', 'exp025-config', 'reasoning-dropped'],
          ['qa-failed-before', 'exp025-reruns'],
          ['available-files-before', 'available-files-after', 'measurement-contract'],
          ['exp013-report', 'exp025-report', 'exp013-config', 'measurement-contract'],
        ],
        benchmarkNarrative: 'integrity-comparison',
      },
      {
        label: '정리',
        heading: '3월의 "성공"과 5월의 "성공"은 뜻이 다릅니다',
        paragraphs: [],
        paragraphCitations: [
          ['pr38-merge'],
          ['exp013-tasks', 'exp013-config', 'grades-folder'],
        ],
        benchmarkNarrative: 'integrity-decision',
      },
    ],
    evidence: [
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
        detail: '같은 표의 5월 결과입니다. "성공" 181줄에는 5점 미만이 없고, "점검 탈락"(qa_failed)이 22줄 있습니다. 이 22개는 보고서 첫머리의 요약에는 나오지 않습니다. 논문 과제는 여기서도 6번입니다.',
        source: `report.md@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L80-L303`,
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp025_GPT54_high_postfix/report/report.md#L80-L303`,
      },
      {
        id: 'measurement-contract',
        label: '이 비교에 대해 우리가 적어 둔 메모',
        detail: '두 실험의 성공률이 다르고 그 사이에 적는 규칙도 바뀌었다는 것, 실행 당시의 프로그램과 과제 데이터, 모델의 세부 버전과 서버 환경이 남아 있지 않아 원인을 말하지 않기로 한 것이 적혀 있습니다.',
        source: `integrity-incidents.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L1-L46`,
        href: `${INTEGRITY_SOURCE}/data/notes/integrity-incidents.yaml#L1-L46`,
      },
      {
        id: 'exp013-report',
        label: 'exp013 실험 페이지 (3월)',
        detail: '성공률, 오류 수, 자체 점검 점수와 과제별 결과를 볼 수 있습니다. 본문의 성공 수와 오류 수도 여기서 읽어 옵니다. 실행할 때의 원본이 아니라 저장소에 지금 있는 보고서입니다.',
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
        id: 'qa-failed-before',
        label: '고치기 전: 점수가 모자라도 "성공"으로 두던 코드',
        detail: '자체 점검에서 합격선에 못 미친 결과를, 상태를 바꾸지 않고 그대로 내보냅니다. 화면에 "saving as success"라고 적는 줄도 보입니다.',
        source: 'step2_run_inference.py@2b41c06 · L1146-L1158',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_PARENT}/batch-runner/step2_run_inference.py#L1146-L1158`,
      },
      {
        id: 'exp013-config',
        label: 'exp013 설정 파일',
        detail: '모델과 지시문, 자체 점검의 합격선(min_score: 5), 실행 시간과 다시 돌리는 횟수가 적혀 있습니다. 모델의 답을 고정하는 값(seed)은 비어 있습니다.',
        source: `exp013_GPT54_reasoning_high.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L33-L214`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp013_GPT54_reasoning_high.yaml#L33-L214`,
      },
      {
        id: 'pr38-merge',
        label: '5월 17일에 고친 내용 전체 (PR #38)',
        detail: '본문의 두 가지 수정과, 고치기 전과 뒤의 "점검 탈락" 수를 서로 비교하지 말라고 적은 변경 기록(CHANGELOG)이 함께 있습니다. 세 번째 수정은 Anthropic 모델의 답을 읽는 부분이라, Azure의 GPT-5.4만 쓴 두 실험의 비교에는 해당하지 않습니다.',
        source: `merge ${INTEGRITY_MERGE.slice(0, 7)} · follow-up ${INTEGRITY_FOLLOWUP.slice(0, 7)}`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${INTEGRITY_MERGE}`,
      },
      {
        id: 'paper-task',
        label: '논문 과제의 자체 점검 기록 (3월)',
        detail: '모델이 자기 결과에 2점을 주며 남긴 지적입니다. 실제 논문 대신 임시 항목이 들어 있다고 적혀 있습니다. 과제 지시문의 원문은 GDPval 공개 자료에서 task_id가 f84ea6ac로 시작하는 과제입니다.',
        source: `report.md@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L339-L343`,
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp013_GPT54_reasoning_high/report/report.md#L339-L343`,
      },
      {
        id: 'qa-failed-after',
        label: '고친 뒤: "점검 탈락"으로 적는 코드',
        detail: '합격선에 못 미친 결과의 상태를 qa_failed로 바꿉니다. 그래야 다시 돌릴 과제와 요약 숫자에 잡힙니다. 점수를 아예 받지 못한 과제는 고친 뒤에도 "성공"으로 둔다는 설명이 있는데, 이 글의 두 실험에는 그런 과제가 없었습니다.',
        source: 'step2_run_inference.py@4e0e43d · L1147-L1166',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_FIX}/batch-runner/step2_run_inference.py#L1147-L1166`,
      },
      {
        id: 'exp025-config',
        label: 'exp025 설정 파일',
        detail: 'exp013의 설정과 나란히 놓고 볼 수 있습니다. 과제 범위, 모델과 지시문, 실행 설정이 서로 같은지는 이 사이트를 만들 때마다 프로그램이 확인합니다.',
        source: `exp025_GPT54_high_postfix.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L36-L217`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp025_GPT54_high_postfix.yaml#L36-L217`,
      },
      {
        id: 'reasoning-dropped',
        label: '설정을 옮길 때 추론 강도가 빠지던 코드',
        detail: '모델 설정에서 이름과 온도 같은 값만 옮기고 추론 강도(reasoning_effort)는 옮기지 않습니다. 두 실험을 돌릴 때 모두 이 코드였습니다. 이 문제는 7월에 찾아 고쳤고, 그 기록은 EXP027_SUBPROCESS_BRIDGE50.md에 있습니다.',
        source: 'step1_prepare_tasks.py@2b41c06 · L81-L89',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_PARENT}/batch-runner/step1_prepare_tasks.py#L81-L89`,
      },
      {
        id: 'exp025-reruns',
        label: '실패한 과제를 다시 돌리는 코드 (5월 20일)',
        detail: '실행이 바뀌면 넘겨받은 과제를 한 번 돌리고, 그 뒤로 실패한 과제를 두 번까지 더 돌립니다. exp025는 두 번에 나눠 돌렸기 때문에, 끝까지 점검에서 떨어진 과제는 세 번씩 다시 돌았습니다.',
        source: 'step2_run_inference.py@6e00015 · L1250-L1364',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/6e0001503ad4f3760c007dc1981d3bdc53dd785d/batch-runner/step2_run_inference.py#L1250-L1364',
      },
      {
        id: 'available-files-before',
        label: '고치기 전: 참고 파일 목록을 붙이던 코드',
        detail: '모델이 쓴 코드를 먼저 파일로 저장한 뒤에 목록(_AVAILABLE_FILES)을 붙이고, 다시 저장하지 않는 순서를 볼 수 있습니다. 참고 파일을 복사해 두는 부분도 있습니다.',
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
        id: 'grades-folder',
        label: '따로 채점한 결과를 모아 둔 폴더',
        detail: '채점을 마친 실험의 결과가 모여 있습니다. 2026년 12월 22일 기준으로 exp013과 exp025는 여기에 없습니다.',
        source: 'data/grades',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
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
    dek: '모델은 엑셀이나 발표 자료를 직접 만들지 못합니다. 파일을 만드는 코드를 써 주면, 누군가 그 코드를 돌려야 합니다. 우리 서버에서 바로 돌리는 것부터 시작해 작업 공간을 직접 만들기까지, 왜 그렇게 했고 무엇이 나아졌는지 적었습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 모음 GDPval을 여러 모델에게 시켜 보고, 무엇이 되고 무엇이 안 되는지를 기록합니다. S&P 500 기업 500곳의 주가 지표를 엑셀로 정리하는 과제도 있고, 색소폰 녹음을 곡에 다시 맞춰 음악 파일로 내보내는 과제도 있습니다.',
        '이런 파일을 만들 때 모델은 파이썬 코드를 쓰고, 그 코드를 어딘가에서 돌려야 합니다. 이 글은 그 "어딘가"를 바꿔 온 이야기입니다. 처음에는 우리 서버에서 바로 돌렸고(직접 실행), 다음에는 Azure가 관리하는 환경을 빌려 썼고(코드 인터프리터), 7월에는 작업 공간을 직접 만들었습니다(샌드박스).',
        '2026년 2월 말부터 7월 중순까지의 실험 가운데 이 흐름을 보여 주는 것만 골랐습니다. 모델은 3월의 exp012까지 GPT-5.2-chat, 5월의 exp025부터 GPT-5.4입니다. 그래서 앞쪽과 뒤쪽 실험의 성공률은 바로 비교할 수 없습니다.',
      ],
      terms: ['gdpval', 'experiment', 'successRate', 'selfQa', 'subprocess', 'codeInterpreter', 'sandbox'],
    },
    thesis: '같은 50개 과제가 샌드박스 없이는 23개, 샌드박스에서는 30개 성공했습니다. 작업 공간이 도움이 된 것으로 보입니다. 다만 전에 실패한 과제를 주로 골라 비교했고 여러 가지가 함께 달라져서, 무엇 덕분인지는 알 수 없습니다.',
    thesisCitations: ['paired-analysis'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-22',
    period: '2026년 2월~7월 · exp003~exp027',
    readingMinutes: 8,
    readingStyle: 'reflective',
    metrics: [
      { value: '23→30', label: '같은 과제 50개 중 성공', note: '샌드박스 없이→있을 때' },
      { value: '200/220', label: '샌드박스에서 성공', note: 'exp026, 90.9%' },
      { value: '105개', label: '다시 돌린 과제', note: 'exp026, 220개 중' },
    ],
    hero: {
      kind: 'visual',
      variant: 'sandbox',
      alt: '왼쪽은 모델이 쓴 코드를 우리 서버에서 바로 돌리는 방식, 오른쪽은 소리·영상·문서·이미지·데이터 도구와 결과물 검사를 미리 넣어 둔 작업 공간(샌드박스)에서 돌리는 방식을 나타낸 그림',
      caption: '서버에서 바로 돌릴 때는 도구와 파일을 그때그때 챙겨야 했습니다. 샌드박스에는 도구와 검사 단계를 미리 넣어 두었습니다.',
    },
    comparisonChart: {
      kind: 'dual',
      title: '서버에서 바로 돌릴 때와 Azure 환경',
      description: '3월에 같은 모델로 실행 방식만 바꿔 돌린 두 실험입니다. 막대는 성공률, 선은 과제 하나에 걸린 평균 시간입니다.',
      primary: { label: '성공률', unit: '%', color: '#059669', domain: [0, 100] },
      secondary: { label: '과제 하나에 걸린 평균 시간', unit: '초', color: '#2563eb', domain: [0, 45] },
      data: [
        { label: 'exp008 직접 실행', primary: 97.7, secondary: 29.4 },
        { label: 'exp010 코드 인터프리터', primary: 99.5, secondary: 39.1 },
      ],
      caveat: '성공률과 시간만 나타낸 그림이고, 결과물이 더 좋다는 뜻은 아닙니다. 두 방식은 자동으로 붙는 기본 안내문과 성공을 세는 기준도 조금 다릅니다.',
    },
    sections: [
      {
        label: '출발',
        heading: '처음에는 서버에서 바로 돌렸습니다',
        paragraphs: [
          '2월 말의 exp003부터 우리는 가장 단순한 방법을 썼습니다. 모델이 파이썬 코드를 한 번에 써 주면, 우리 서버가 그 코드를 바로 돌리고 나온 파일을 모읍니다. 어떤 코드가 돌았고 어디서 멈췄는지 우리가 다 볼 수 있다는 점이 좋았습니다.',
          '대신 뒷일은 모두 우리 몫이었습니다. 코드가 쓸 프로그램을 미리 깔고, 참고 파일을 제자리에 두고, 너무 오래 걸리는 코드를 멈추고, 끝나면 치워야 합니다. 하나만 빠져도 과제는 실패합니다. 2월 27일에 돌린 exp004에서는 LibreOffice라는 문서 프로그램이 서버에 없어서 7개 과제가 그대로 멈췄습니다.',
          'exp006부터 exp009까지는 지시문, 답의 길이, 제한 시간, 다시 돌리는 횟수를 손봤습니다. 가장 많이 성공한 것은 3월 3일의 exp008로, 220개 중 215개, 97.7%였습니다. 그래도 끝내 실패한 5개 가운데 4개는 모델이 엑셀의 열 이름을 잘못 짐작한 경우였습니다. 코드를 한 번에 써서 넘기는 방식이라, 모델이 이런 실수를 그 자리에서 알아채고 고칠 수 없습니다.',
        ],
        paragraphCitations: [
          ['run-once-code'],
          ['run-once-code', 'exp004-report'],
          ['run-once-code', 'config-folder', 'dashboard-list', 'exp008-report'],
        ],
      },
      {
        label: '비교',
        heading: 'Azure 환경은 더 많이 끝냈지만 더 느렸습니다',
        paragraphs: [
          '3월 4일의 exp010은 exp008의 설정에서 실행 방식만 코드 인터프리터로 바꾼 실험입니다. 성공은 219개, 99.5%로 4개 늘었습니다. 과제 하나에 걸린 시간은 평균 29.4초에서 39.1초로 길어졌습니다. 모델이 스스로 매긴 점수는 평균 6.07점에서 5.54점으로 오히려 낮아졌습니다.',
          '성공이 늘어난 것은 방식의 차이 때문으로 보입니다. 코드 인터프리터에서는 모델이 답을 한 번 내놓는 동안 코드를 돌려 보고, 오류가 나면 고쳐서 다시 돌릴 수 있습니다. exp008에서 열 이름 때문에 실패한 4개 가운데 3개가 여기서는 성공했습니다.',
          '그렇다고 4개 차이를 모두 장소 덕분이라고 할 수는 없습니다. 방식마다 자동으로 붙는 기본 안내문이 다르고, 성공을 세는 기준도 다릅니다. 직접 실행에서는 코드가 오류 없이 끝나야 성공이지만, 코드 인터프리터에서는 도중에 오류가 나도 파일이 나오면 성공입니다. 두 실험 모두 한 번씩만 돌렸습니다.',
        ],
        paragraphCitations: [
          ['exp008-report', 'exp010-config', 'exp010-report'],
          ['exp008-report', 'exp010-report', 'runner-readme'],
          ['run-once-code', 'run-place-spec', 'code-interpreter-code'],
        ],
      },
      {
        label: '이유',
        heading: '그런데도 직접 만들기로 한 이유',
        paragraphs: [
          'Azure 환경은 잘 돌아가지만 안을 들여다볼 수 없고, 어떤 프로그램을 깔아 둘지도 우리가 정하지 못합니다. Azure에 올라와 있는 OpenAI 모델에만 쓸 수 있어서, 다른 회사 모델을 같은 조건에 놓고 비교할 수도 없습니다.',
          '우리 서버에 도구를 더 까는 것만으로는 성공이 늘지 않았습니다. 3월 5일의 exp011에서는 소리, 문서, 지도 등을 다루는 파이썬 도구 80개쯤을 더 깔고 무엇이 있는지 모델에게 알려 줬습니다. 성공은 210개로 exp008보다 5개 적었습니다. 3월 8일의 exp012에서는 소리 파일을 먼저 듣고 내용을 적어 주는 모델도 앞에 붙여 봤습니다.',
          '그래서 두 방식의 좋은 점을 합치기로 했습니다. 무엇이 깔려 있고 무엇이 막혀 있는지 우리가 정하고, 과제마다 깨끗한 상태에서 시작하고, 나중에 같은 조건으로 다시 돌릴 수 있는 공간입니다.',
        ],
        paragraphCitations: [
          ['runner-readme', 'run-place-spec'],
          ['exp008-report', 'exp011-config', 'exp011-report', 'exp012-config'],
          ['sandbox-readme'],
        ],
      },
      {
        label: '설계',
        heading: '과제마다 새로 열고 버리는 작업 공간',
        paragraphs: [
          '7월 초에 만든 샌드박스는 과제마다 새 컨테이너를 하나 열고, 끝나면 버립니다. LibreOffice, 소리와 영상을 다루는 프로그램, 글자 인식 프로그램을 미리 넣어 두었습니다. 모델이 쓴 코드가 밖으로 나가지 못하게 인터넷은 끊었고, 메모리에도 한도를 뒀습니다.',
          '파일이 나오면 프로그램이 먼저 열어 봅니다. 비어 있거나 열리지 않거나 요청한 종류가 아니면, 모델에게 이유를 알려 주고 한 번 고쳐 쓰게 합니다.',
          '모델을 돕는 것도 세 가지 더했습니다.',
        ],
        paragraphCitations: [
          ['sandbox-readme'],
          ['sandbox-readme'],
          ['exp026-config'],
        ],
        points: [
          '필요한 도구 확인: 과제에 어떤 도구가 필요하고 준비돼 있는지 모델에게 알려 줍니다.',
          '도구 설명서: 소리, 영상, 문서, 이미지, 데이터 설명서 중 과제에 맞는 것을 지시문에 붙입니다.',
          '듣고 보는 모델: 소리나 영상을 다른 모델이 먼저 듣거나 보고, 알아낸 것을 글로 적어 줍니다.',
        ],
        callout: '7월 1일에 과제 6개로 먼저 시험했을 때, 듣고 보는 모델 없이는 6개가, 함께 돌렸을 때는 5개가 통과했습니다. 통과하지 못한 것은 657MB짜리 영상을 합성하는 과제였습니다. 처음에는 메모리가 모자랐고 다시 돌렸을 때는 코드가 오류를 냈으니, 듣고 보는 모델 탓은 아니었습니다. 이 시험 뒤에 메모리 한도를 5GB에서 8GB로 늘렸습니다.',
        calloutCitations: ['exp026-config', 'smoke-test'],
      },
      {
        label: '결과',
        heading: '200개가 성공했지만, 105개는 한 번에 되지 않았습니다',
        paragraphs: [
          '7월 10일부터 13일까지 GPT-5.4로 220개 과제를 모두 돌린 실험이 exp026입니다. 성공은 200개로 90.9%였습니다. 처음 한 번에 성공하지 못한 105개를 다시 돌렸고, 그러고도 20개는 성공하지 못했습니다. 6개는 실행 오류로 끝났고, 14개는 자체 점검 점수가 기준에 못 미쳤습니다.',
          '90.9%가 3월의 97.7%보다 낮다고 샌드박스가 더 나쁘다는 뜻은 아닙니다. 모델이 다르고, 5월의 exp025부터는 성공을 세는 규칙도 바뀌었습니다. 3월에는 자체 점검 점수가 기준인 5점에 못 미쳐도 성공으로 셌습니다. exp008의 성공 215개에는 그런 과제가 47개 들어 있습니다.',
          '그래서 7월 14일에 과제 50개를 골라, 같은 GPT-5.4로 샌드박스 없이 다시 돌렸습니다(exp027). exp026에서는 이 50개 가운데 30개가 성공했는데, 샌드박스 없이는 23개였습니다. 실행 오류는 6개에서 13개로 늘었습니다.',
          '이 비교에도 한계가 있습니다. 50개 중 42개는 전에 성공하지 못한 적이 있는 과제라서, 이 비율을 220개 전체로 넓혀 말할 수 없습니다. 컨테이너, 도구 설명서, 고쳐 쓰기가 한꺼번에 빠졌고 지시문도 달라서, 무엇이 도움이 됐는지도 알 수 없습니다. 각각 한 번씩만 돌려서, 7개 차이에 우연이 얼마나 섞였는지도 모릅니다.',
          '자체 점검 점수는 두 쪽이 비슷했고, 시간은 샌드박스 쪽이 더 걸렸습니다. 두 쪽 모두 성공한 19개 과제를 보면 샌드박스는 평균 84.8초, 샌드박스 없이는 65.7초였습니다. 결과물의 질은 아직 모릅니다. 2026년 12월 현재 이 글에 나온 실험 가운데 다른 모델이 채점표로 따로 채점한 것은 exp003뿐입니다.',
        ],
        paragraphCitations: [
          ['exp026-report', 'exp026-self-report'],
          ['exp008-report', 'exp026-report', 'success-rule'],
          ['paired-analysis', 'exp027-report'],
          ['paired-analysis'],
          ['paired-analysis', 'grade-list'],
        ],
      },
      {
        label: '한계',
        heading: '작업 공간으로도 풀리지 않은 것',
        paragraphs: [
          '모델은 인터넷에서 자료를 찾아야 하는 과제를 여전히 제대로 풀지 못했습니다. 공개 매물 사이트에서 쇼핑센터를 찾으라는 과제에서는 실제 매물을 가져오지 못했고, S&P 500 과제에서는 실제 시장 자료 대신 임시로 만든 값을 넣었습니다. 샌드박스의 인터넷을 끊어 두었으니, 도구를 더 넣는다고 풀릴 문제가 아닙니다.',
          '코드 자체의 실수도 남았습니다. 실행 오류 6개 중 3개는 소프트웨어 개발 과제에서 모델이 따옴표를 닫지 않은 경우였습니다. 나머지 셋은 영상 도구를 잘못 쓴 것, 문서 서식에 쓸 수 없는 값을 넣은 것, 엑셀에서 찾는 열이 없던 것입니다. 7월 15일에는 코드를 돌리기 전에 문법부터 검사하고, 틀렸으면 한 번 고쳐 쓰게 하는 단계를 넣었습니다.',
          '샌드박스를 만든 목적은 성공률을 올리는 것 하나가 아니었습니다. 어떤 도구가 있었고 인터넷이 됐는지를 정해 두어야, 나중에 같은 조건으로 다시 돌려 볼 수 있습니다. 7월에 적어 둔 다음 일은 과제를 미리 나누는 것이었습니다. 코드, 소리와 영상, 문서, 최신 자료가 필요한 과제는 준비할 도구도 검사할 방법도 서로 다르기 때문입니다.',
        ],
        paragraphCitations: [
          ['sandbox-readme', 'exp026-report', 'gdpval-tasks'],
          ['exp026-report', 'syntax-check'],
          ['paired-analysis', 'sandbox-readme', 'exp026-config', 'exp026-report'],
        ],
      },
    ],
    evidence: [
      {
        id: 'paired-analysis',
        label: '같은 50개 과제를 비교한 분석',
        detail: '과제를 고른 방법, 두 실험의 성공·점검 탈락·오류 수, 시간, 이 비교로 말할 수 없는 것이 정리돼 있습니다.',
        href: `${REPO}/tasks/0714_tuesday/EXP026_EXP027_PAIRED_ANALYSIS.md`,
      },
      {
        id: 'run-once-code',
        label: '서버에서 바로 돌리는 프로그램',
        detail: 'exp008을 돌릴 때의 코드입니다. 모델의 답을 한 번 받아 코드를 꺼내고, 임시 폴더에서 한 번 돌립니다. 오류가 나면 실패로 적습니다.',
        source: 'subprocess_runner.py@ee757e3',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/ee757e376a895b09e20deef4d7b8d47e06dc8874/batch-runner/core/subprocess_runner.py',
      },
      {
        id: 'exp004-report',
        label: 'exp004 결과 보고서',
        detail: '실패 분석(Failure Analysis)에 LibreOffice를 찾지 못해 멈춘 과제 7개의 번호가 있습니다.',
        source: 'report.md · L1385-L1393',
        href: `${REPO}/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/report/report.md#failure-analysis`,
      },
      {
        id: 'config-folder',
        label: '실험 설정 파일이 모인 폴더',
        detail: 'exp006부터 exp009까지의 설정 파일이 있습니다. 파일 맨 위에 앞 실험에서 무엇을 바꿨는지 적혀 있습니다.',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/batch-runner/experiments',
      },
      {
        id: 'dashboard-list',
        label: '대시보드의 실험 목록',
        detail: '실험별 성공 수와 성공률이 한 표(Leaderboard)에 있습니다. exp006부터 exp009처럼 날짜가 이른 실험은 표의 뒤쪽 장에 있습니다.',
        href: 'https://hyeonsangjeon.github.io/gdpval-realworks/',
      },
      {
        id: 'exp008-report',
        label: 'exp008 결과 보고서',
        detail: '우리 서버에서 바로 돌린 결과입니다. 과제별 자체 점검 점수와, 끝내 실패한 5개의 이유가 있습니다.',
        href: `${REPO}/batch-runner/results/exp008_GPT52Chat_resume2_elicit_v2/report/report.md`,
      },
      {
        id: 'exp010-config',
        label: 'exp010 설정 파일',
        detail: 'exp008과 무엇이 다른지 맨 위에 적혀 있습니다. 바꾼 것은 실행 방식 하나입니다.',
        source: 'exp010_GPT52Chat_resume2_elicit_v2.yaml · L2-L9, L149',
        href: `${REPO}/batch-runner/experiments/exp010_GPT52Chat_resume2_elicit_v2.yaml#L2-L9`,
      },
      {
        id: 'exp010-report',
        label: 'exp010 결과 보고서',
        detail: '같은 설정을 Azure의 코드 인터프리터에서 돌린 결과입니다.',
        href: `${REPO}/batch-runner/results/exp010_GPT52Chat_resume2_elicit_v2/report/report.md`,
      },
      {
        id: 'runner-readme',
        label: '실행 방식 설명서',
        detail: '코드 인터프리터에서는 모델이 오류를 고쳐 다시 돌릴 수 있다는 것과, Azure 연결에서만 쓸 수 있다는 것이 적혀 있습니다.',
        source: 'batch-runner/README_KR.md · L278-L320',
        href: `${REPO}/batch-runner/README_KR.md?plain=1#L278-L320`,
      },
      {
        id: 'run-place-spec',
        label: '실행 장소를 비교한 9월 실험의 설계 문서',
        detail: 'Azure 환경은 안을 볼 수도, 무엇을 깔지 정할 수도 없다는 것과, 실행 방식마다 기본 안내문이 서로 달랐다는 것이 적혀 있습니다.',
        source: 'EXP030-032_SPECIFICATION.md · L52, L103-L112',
        href: `${REPO}/docs/experiments/EXP030-032_SPECIFICATION.md?plain=1#L46-L112`,
      },
      {
        id: 'code-interpreter-code',
        label: 'Azure 환경에 맡기는 프로그램',
        detail: 'exp010을 돌릴 때의 코드입니다. Azure에 한 번 요청하고, 답이 돌아오면 파일을 모아 성공으로 넘깁니다. 도중에 코드가 오류를 냈는지는 따지지 않습니다.',
        source: 'code_interpreter.py@4b2890e · L112-L144',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/4b2890ef94fd448f96cc601fd76e6b107206aa7e/batch-runner/core/code_interpreter.py#L112-L144',
      },
      {
        id: 'exp011-config',
        label: 'exp011 설정 파일',
        detail: '새로 깐 파이썬 도구의 목록과, 그 목록을 모델에게 알려 주는 문장이 있습니다.',
        href: `${REPO}/batch-runner/experiments/exp011_GPT52Chat_domain_packages.yaml`,
      },
      {
        id: 'exp011-report',
        label: 'exp011 결과 보고서',
        detail: '도구를 더 깔고 돌린 결과입니다. 220개 중 210개가 성공했습니다.',
        href: `${REPO}/batch-runner/results/exp011_GPT52Chat_domain_packages/report/report.md`,
      },
      {
        id: 'exp012-config',
        label: 'exp012 설정 파일',
        detail: '소리 파일이 있는 과제에서 소리를 듣는 모델을 먼저 부르도록 한 설정이 있습니다.',
        href: `${REPO}/batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml`,
      },
      {
        id: 'sandbox-readme',
        label: '샌드박스 설명서',
        detail: '미리 넣어 둔 프로그램, 인터넷과 메모리 제한, 결과물을 검사하고 고쳐 쓰게 하는 순서가 적혀 있습니다.',
        href: `${REPO}/batch-runner/sandbox/README.md`,
      },
      {
        id: 'exp026-config',
        label: 'exp026 설정 파일',
        detail: '이 실험에 새로 더한 세 가지와 메모리 8GB 설정이 있습니다. 파일에 low라고 적힌 값은 모델이 얼마나 오래 생각할지 정하는 설정인데, 실제로는 모델에 전달되지 않았습니다.',
        source: 'exp026_sandbox_skills_multimodal.yaml · L15-L24, L266-L268',
        href: `${REPO}/batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml#L15-L24`,
      },
      {
        id: 'smoke-test',
        label: '과제 6개로 먼저 시험한 기록',
        detail: '두 가지 방식으로 돌린 6개 과제의 통과 여부와, 영상 과제가 왜 실패했는지가 있습니다.',
        href: `${REPO}/tasks/0701_wednesday/sandbox_ab_smoke_pr57.md`,
      },
      {
        id: 'exp026-report',
        label: 'exp026 결과 보고서',
        detail: '샌드박스에서 220개를 돌린 결과입니다. 실패 분석에 실행 오류 6개의 이유와, 인터넷 자료가 필요한 과제가 왜 안 됐는지가 있습니다.',
        href: `${REPO}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md`,
      },
      {
        id: 'exp026-self-report',
        label: 'exp026 공개 데이터',
        detail: '과제별 지시문, 성공 여부, 자체 점검 점수, 만든 파일 목록이 들어 있는 원본입니다.',
        href: `${HF_EXP026}/blob/main/self_report.json`,
      },
      {
        id: 'success-rule',
        label: '성공을 세는 규칙을 고친 기록',
        detail: '자체 점검에서 떨어진 과제를 성공으로 두지 않고 따로 적게 한 변경입니다. 이 앞뒤의 실험은 같은 기준으로 비교할 수 없다고 적혀 있습니다.',
        source: '4ba399f · 2026-05-17',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/4ba399f9f9528ab355b2c8fc6d703aa14b310414',
      },
      {
        id: 'exp027-report',
        label: 'exp027 결과 보고서',
        detail: '샌드박스 없이 50개 과제를 돌린 결과입니다.',
        href: `${REPO}/batch-runner/results/exp027_GPT54_default_subprocess_bridge50/report/report.md`,
      },
      {
        id: 'grade-list',
        label: '따로 채점한 결과가 모인 폴더',
        detail: '대부분의 파일 이름이 채점한 실험의 번호로 시작합니다. 이 글에 나온 실험 가운데 여기에 있는 것은 exp003뿐입니다. exp026c는 비용 기록을 시험하려고 과제 하나만 따로 돌린 다른 실험입니다.',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
      },
      {
        id: 'gdpval-tasks',
        label: 'GDPval 공개 과제 모음',
        detail: '220개 과제의 원문과 참고 파일이 있습니다. S&P 500 엑셀은 과제 번호 8079e27d, 색소폰 녹음은 ff85ee58, 쇼핑센터 찾기는 0818571f로 찾을 수 있습니다.',
        href: 'https://huggingface.co/datasets/openai/gdpval',
      },
      {
        id: 'syntax-check',
        label: '돌리기 전에 문법을 검사하게 한 기록',
        detail: '문법이 틀린 코드는 돌리지 않고, 틀린 곳을 알려 줘 고쳐 쓰게 하는 변경입니다.',
        source: 'aa6c35c · 2026-07-15',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/aa6c35c985c3bdb11cf98f4e0c4a4747968d9f8c',
      },
    ],
  },
]

export const experimentGroups: ExperimentGroup[] = [
  {
    id: 'prompt-strategy',
    question: '점검을 시키는 긴 지시문을 주면 일을 더 잘할까?',
    experiments: ['exp001', 'exp002', 'exp003', 'exp004', 'exp005'],
    finding: '우리 실험에서는 아니었습니다. 220개 중 성공한 과제가 211개에서 200개로 줄었습니다. 지시문이 쓰라고 한 프로그램이 우리 서버에 없었던 것이 가장 큰 이유였습니다.',
    caveat: 'exp001과 exp002는 Azure 환경에서 돌리려던 실험인데 결과 보고서가 없어서 비교에 넣지 않았습니다.',
    articleSlug: 'when-more-prompt-is-less',
    state: 'finding',
  },
  {
    id: 'subprocess-reliability',
    question: '지시문, 제한 시간, 다시 돌리는 횟수를 손보면 실패가 줄어들까?',
    experiments: ['exp006', 'exp007', 'exp008', 'exp009'],
    finding: '줄었습니다. 이 네 번 가운데 exp008이 220개 중 215개, 97.7%로 가장 많이 성공했습니다.',
    caveat: '실험을 이어 가며 여러 가지를 함께 바꿨습니다. 어느 하나의 효과라고 말할 수 없습니다.',
    state: 'finding',
  },
  {
    id: 'execution-mode',
    question: '모델이 쓴 코드를 어디서 돌리는 편이 더 안정적일까?',
    experiments: ['exp008', 'exp010'],
    finding: 'Azure 환경의 성공률이 99.5%로, 우리 서버의 97.7%보다 1.8%포인트 높았습니다. 대신 과제 하나에 평균 9.7초쯤 더 걸렸습니다.',
    caveat: '성공했다고 결과물이 좋다는 뜻은 아닙니다. 모델이 스스로 매긴 점수는 오히려 Azure 환경 쪽이 낮았습니다.',
    articleSlug: 'why-build-a-sandbox',
    state: 'finding',
  },
  {
    id: 'domain-perception',
    question: '소리와 영상을 다루는 도구를 주면 그런 과제를 더 잘할까?',
    experiments: ['exp011', 'exp012', 'exp026'],
    finding: '도구를 늘려도 문제가 남았습니다. 모델이 소리와 영상 파일을 다룰 길은 넓어졌지만, 영상 도구가 도중에 멈추거나 요청과 다른 결과물이 나왔습니다.',
    caveat: 'exp012는 정보 산업 과제 25개만 돌린 실험입니다. 220개를 모두 돌린 실험과 바로 비교할 수 없습니다.',
    articleSlug: 'from-audio-to-multimodal-sandbox',
    state: 'caution',
  },
  {
    id: 'gpt54-reasoning',
    question: 'GPT-5.4에게 더 오래 생각하게 하면 결과가 좋아질까?',
    experiments: ['exp013', 'exp014', 'exp015', 'exp016'],
    finding: '이 실험으로는 알 수 없습니다. 얼마나 오래 생각할지 정하는 설정(추론 강도)이 모델에 전달되지 않은 채 돌았습니다. 이 문제는 7월에 찾아 고쳤습니다.',
    caveat: 'exp015와 exp016은 결과 보고서도 없습니다. 답을 얻으려면 다시 돌리고, 결과물도 따로 채점해야 합니다.',
    state: 'open',
  },
  {
    id: 'gpt52-reasoning',
    question: 'GPT-5.2에게 더 오래 생각하게 하면 더 많이 성공할까?',
    experiments: ['exp017', 'exp018', 'exp019', 'exp020'],
    finding: '이것도 알 수 없습니다. 추론 강도를 네 가지로 적어 돌렸지만 모델에 전달되지 않아서, 사실은 같은 조건으로 네 번 돌린 셈입니다. 성공률은 94.5%에서 97.3% 사이였습니다.',
    caveat: '이 차이는 설정의 효과가 아닙니다. 같은 조건으로 돌려도 결과가 이만큼 흔들린다는 기록으로 읽어야 합니다.',
    state: 'open',
  },
  {
    id: 'mini-reasoning',
    question: '작은 모델인 GPT-5.4-mini도 더 오래 생각하게 하면 나아질까?',
    experiments: ['exp021', 'exp022', 'exp023', 'exp024'],
    finding: '이것도 알 수 없습니다. 여기서도 추론 강도가 전달되지 않았습니다. 네 번의 성공률은 92.7%에서 94.1% 사이였습니다.',
    caveat: '제대로 답하려면 비용과 결과물의 질도 함께 재야 합니다.',
    state: 'open',
  },
  {
    id: 'integrity-boundary',
    question: '성공률이 떨어진 것은 모델이 나빠져서일까, 더 엄격하게 세어서일까?',
    experiments: ['exp013', 'exp025'],
    finding: '어느 쪽인지 알 수 없습니다. 같은 설정으로 다시 돌리자 성공률이 95.9%에서 82.3%로 떨어졌는데, 그 사이 성공을 세는 규칙도 바뀌었습니다.',
    caveat: '실행할 때의 프로그램과 모델이 정확히 어떤 버전이었는지 적어 두지 않아서, 얼마만큼이 규칙 때문인지 계산할 수 없습니다.',
    articleSlug: 'honest-pipeline-lower-score',
    state: 'caution',
  },
  {
    id: 'sandbox-transition',
    question: '왜 서버에서 바로 돌리지 않고 작업 공간(샌드박스)을 따로 만들었을까?',
    experiments: ['exp025', 'exp026', 'exp027'],
    finding: '필요한 도구를 미리 넣어 두고, 같은 조건으로 다시 돌릴 수 있게 하려고 만들었습니다. 같은 50개 과제가 샌드박스 없이는 23개, 샌드박스에서는 30개 성공했습니다.',
    caveat: '50개는 전에 실패한 과제를 주로 고른 것입니다. 샌드박스에서도 220개 중 105개는 다시 돌려야 했고, 결과물을 따로 채점하지는 않았습니다.',
    articleSlug: 'why-build-a-sandbox',
    state: 'finding',
  },
]

export const timelineEvents: TimelineEvent[] = [
  {
    date: '2026-02-25',
    title: '모델이 쓴 코드를 우리 서버에서 바로 돌리기 시작',
    description: '짧은 지시문(exp003)과 점검을 시키는 긴 지시문(exp004)을 같은 서버에서 비교하기로 했습니다.',
    experiments: ['exp003', 'exp004'],
    articleSlugs: ['when-more-prompt-is-less', 'why-build-a-sandbox'],
    kind: 'decision',
  },
  {
    date: '2026-03-05',
    title: '같은 설정을 우리 서버와 Azure 환경에서 각각 돌려 비교',
    description: '우리 서버에서 돌린 exp008은 더 빨랐고, Azure 환경에서 돌린 exp010은 4개 더 성공했습니다.',
    experiments: ['exp008', 'exp010'],
    articleSlugs: ['why-build-a-sandbox', '360-minute-experiment'],
    kind: 'experiment',
  },
  {
    date: '2026-03-24',
    title: '더 오래 생각하면 나아지는지 재는 실험 12개를 시작',
    description: 'GPT-5.4, GPT-5.2, GPT-5.4-mini마다 추론 강도(답하기 전에 얼마나 오래 생각할지 정하는 설정)를 네 가지로 적어 돌리기로 했습니다. 이 설정은 모델에 전달되지 않고 있었는데, 그 문제는 7월 14일에야 찾았습니다.',
    experiments: ['exp013~exp024'],
    articleSlugs: [],
    kind: 'experiment',
  },
  {
    date: '2026-05-17',
    title: '아무 표시 없이 결과를 틀리게 하던 오류 세 가지를 찾아 고침',
    description: '자체 점검에서 떨어진 과제가 성공으로 남는 문제, 참고 파일 목록이 실제로 돌아가는 코드에 들어가지 않는 문제, Anthropic 모델의 답을 잘못 읽을 수 있는 문제였습니다.',
    experiments: ['exp013', 'exp025'],
    articleSlugs: ['honest-pipeline-lower-score'],
    kind: 'incident',
  },
  {
    date: '2026-05-18',
    title: '다시 돌리던 실행이 약 330분에 강제로 끊김',
    description: 'exp025에서 실패한 과제를 다시 돌리던 중에 시간 제한에 걸렸습니다. 하던 일을 저장하지 못해 처음부터 다시 돌려야 했습니다. 이틀 뒤, 제한 시간이 되기 전에 스스로 멈추고 저장하도록 고쳤습니다.',
    experiments: ['exp025'],
    articleSlugs: ['360-minute-experiment'],
    kind: 'incident',
  },
  {
    date: '2026-05-20',
    title: '고친 프로그램으로 GPT-5.4를 다시 돌림',
    description: '3월의 exp013과 같은 설정으로 exp025를 돌렸습니다. 성공률은 95.9%에서 82.3%로 떨어졌지만, 그 사이 성공을 세는 규칙도 바뀌어서 모델이 나빠졌다고 말할 수는 없습니다.',
    experiments: ['exp025'],
    articleSlugs: ['honest-pipeline-lower-score'],
    kind: 'experiment',
  },
  {
    date: '2026-07-10',
    title: '직접 만든 작업 공간(샌드박스)에서 220개 과제를 돌리기 시작',
    description: '필요한 도구를 미리 넣은 샌드박스에 도구 설명서와, 소리와 영상을 분석하는 모델을 더해 exp026을 시작했습니다.',
    experiments: ['exp026'],
    articleSlugs: ['why-build-a-sandbox', 'from-audio-to-multimodal-sandbox'],
    kind: 'experiment',
  },
  {
    date: '2026-07-13',
    title: '두 번 다시 돌려도 20개는 성공하지 못함',
    description: 'exp026에서 처음 한 번에 성공하지 못한 105개를 다시 돌렸습니다. 첫 번째로 다시 돌렸을 때 78개가 성공했고, 남은 27개를 한 번 더 돌려 7개가 성공했습니다. 20개가 남았습니다.',
    experiments: ['exp026'],
    articleSlugs: ['360-minute-experiment'],
    kind: 'incident',
  },
  {
    date: '2026-07-13 18:03 UTC',
    title: 'exp026의 결과 보고서가 나옴',
    description: '220개 중 200개, 90.9%가 성공했습니다. 6개는 실행 오류로 끝났고 14개는 자체 점검에서 떨어졌습니다. 자체 점검 점수는 평균 6.24점(10점 만점)이었습니다.',
    experiments: ['exp026'],
    articleSlugs: ['what-does-success-mean', 'why-build-a-sandbox'],
    kind: 'experiment',
  },
  {
    date: '2026-07-14',
    title: '추론 강도 설정이 모델에 전달되지 않는 문제를 찾아 고침',
    description: '설정 파일에는 적혀 있었지만, 과제를 준비하는 단계에서 이 값이 빠졌습니다. 3월에 시작한 exp013부터 exp026까지가 모두 이 프로그램으로 돌았으니, 적어 둔 설정과 상관없이 모델의 기본값으로 돈 셈입니다. 같은 날 샌드박스 없이 과제 50개를 돌려(exp027) exp026과 비교했습니다.',
    experiments: ['exp013~exp026', 'exp027'],
    articleSlugs: ['why-build-a-sandbox'],
    kind: 'incident',
  },
]

export function getJournalArticle(slug: string | undefined) {
  return journalArticles.find((article) => article.slug === slug)
}

export function getJournalArticlesForExperiment(experimentId: string | undefined) {
  if (!experimentId) return []
  return journalArticles.filter((article) => article.relatedExperiments.includes(experimentId))
}