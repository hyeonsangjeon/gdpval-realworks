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