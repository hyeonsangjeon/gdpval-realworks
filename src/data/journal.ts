import {
  journalCatalog,
  lensLabels,
  type JournalLens,
  type NoteSlug,
} from './journalLinks'

export { lensLabels }
export type { JournalLens, NoteSlug }

/** The notes that have files of their own, in `src/notes/ko` and `src/notes/en`. Types only: naming them here fetches nothing. */
interface OwnFiles {
  'how-far-to-trust-an-ai-grade': (typeof import('../notes/ko/how-far-to-trust-an-ai-grade'))['article']
  'what-the-checker-saw': (typeof import('../notes/ko/what-the-checker-saw'))['article']
  'does-more-thinking-help': (typeof import('../notes/ko/does-more-thinking-help'))['article']
  'when-an-ai-never-finishes': (typeof import('../notes/ko/when-an-ai-never-finishes'))['article']
  'is-your-own-gpu-cheaper': (typeof import('../notes/ko/is-your-own-gpu-cheaper'))['article']
}
export type OwnSlug = keyof OwnFiles
export type JournalSlug = Exclude<NoteSlug, OwnSlug>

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
  benchmarkNarrative?: 'prompt-complexity-results' | 'runtime-incident' | 'runtime-policy' | 'runtime-results' | 'integrity-observation' | 'integrity-qa-failed' | 'integrity-comparison' | 'integrity-decision' | 'perception-baseline' | 'perception-audio' | 'perception-sandbox' | 'perception-results' | 'perception-decision' | 'success-expectation' | 'success-status' | 'success-workbook' | 'success-briefing' | 'success-interpretation' | 'success-decision'
}

/**
 * Terms every note may need, defined once so that no two notes explain the
 * same word differently. An article lists the keys its reader needs in
 * `background.terms`; the page prints them under "읽기 전에".
 */
export const journalTerms = {
  gdpval: {
    term: 'GDPval',
    meaning: 'OpenAI가 공개한 실제 업무 과제 모음입니다. 공개된 과제는 220개이고, 9개 산업의 44개 직업에서 나왔습니다. 과제마다 업무 지시가 있고, 125개에는 참고 파일도 딸려 있습니다. 대부분의 과제에서 AI는 엑셀, 문서, 발표 자료 같은 결과 파일을 만들어 내야 합니다.',
  },
  experiment: {
    term: '실험 번호 (exp003, exp026 …)',
    meaning: '실험의 이름입니다. 모델과 지시문, 실행 방법을 정해 실험을 새로 만들 때마다 번호를 붙였습니다.',
  },
  successRate: {
    term: '성공률',
    meaning: '우리 프로그램이 "성공"으로 적은 과제의 비율입니다. 코드가 오류 없이 끝나고 결과 파일이 하나라도 나오면 성공입니다. 전문가의 답이 공개되지 않은 과제 35개는 파일이 없어도 성공으로 셀 수 있습니다. 2026년 5월 17일에 규칙을 바꾼 뒤로는 자체 점검 점수도 10점 만점에 5점 이상이어야 합니다. 어느 쪽이든 결과물이 좋다는 뜻은 아닙니다.',
  },
  selfQa: {
    term: '자체 점검 점수 (Self-QA)',
    meaning: '결과물을 만든 바로 그 모델에게 다시 보여 주고 10점 만점으로 매기게 한 점수입니다. 다른 사람이나 다른 모델이 채점한 점수가 아닙니다.',
  },
  sandbox: {
    term: '샌드박스 (sandbox)',
    meaning: '모델이 쓴 코드를 돌리려고 우리가 만든 격리된 작업 공간입니다. 필요한 도구를 미리 넣어 두고 인터넷은 끊었습니다.',
  },
} as const

export type JournalTermKey = keyof typeof journalTerms

/** What a reader who has never seen this project needs before the first number. */
export interface JournalBackground {
  paragraphs: string[]
  terms: JournalTermKey[]
}

/** A column in a magazine that a note grew out of. The page names it, once, under "before you read". */
export interface NoteOrigin {
  title: string
  /** The day it was printed, '2026-07-29', or the month of the issue it is cited by, '2027-01'. Only a column with a day has a link. */
  day: string
  href?: string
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

export interface JournalArticle {
  slug: string
  title: string
  dek: string
  thesis: string
  thesisCitations?: string[]
  lens: JournalLens
  background?: JournalBackground
  origin?: NoteOrigin[]
  publishedAt: string
  /** The day the text was last rewritten. The measurements keep their own dates. */
  revisedAt?: string
  period: string
  readingMinutes: number
  relatedExperiments: string[]
  metrics: JournalMetric[]
  hero?: JournalHero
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
  /** Two events can share a date, so the English of one is found by this. */
  id: string
  date: string
  title: string
  description: string
  experiments: string[]
  articleSlugs: string[]
  kind: 'experiment' | 'incident' | 'decision'
}

const REPO = 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main'
const HF_EXP026 = 'https://huggingface.co/datasets/HyeonSang/exp026_sandbox_skills_multimodal'
/** What exp003 left behind on February 26, before its files were moved: two notes cite one task of it. */
const EXP003_FIRST_RESULTS = 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/fa8e992fc01688803d696d7f1f977325f97191d7/batch-runner/results/exp003_GPT52Chat_baseline_runner_exec/exp003_GPT52Chat_baseline_runner_exec.json'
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
const KEPT_FILES_COMMIT = '12811572840fd4ed9428860f621ef2c7fabb46d0'
/** The commit that brought in the results of exp011, with the program as it was then. */
const EXP011_RESULTS_COMMIT = '57943f3a0f189144974531b8184ba3d3b2b24b18'
const MEMORY_LIMIT_COMMIT = '2d293d2c59226f937eaaf497a4e40ee044763c54'
const AUDIO_PREPROCESSOR_COMMIT = 'dfc29e43598a3feda54ae5127912b7b0ec3299bd'
const SANDBOX_MULTIMODAL_COMMIT = 'eaa2789081ba7b81901ba977006f9bfd6534a0c1'
const DOCKER_ALWAYS_COMMIT = '6ac8a830a325eb95aec5fb89f38a5e9312ea1b2a'
const PREPROCESSOR_RECORD_COMMIT = '4306fa55d5df32314c449e89243638c24e1d686a'
const EXP027_HF_REVISION = '830d476f24da9d842882ac69ed785c546b362a91'
const LISTENING_TEST_SHA = '24633c5aaf748e7bc2c0b0fb5a48504b6bfc5746'
/** main on 2026-12-22, the day the two notes below were rewritten. */
const REWRITE_SOURCE_SHA = 'e47ec38941b509664aa1d914f4f68cdf4af742d9'
const REWRITE_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${REWRITE_SOURCE_SHA}`
const SUCCESS_SOURCE_SHA = '865b3e43093ddcb6942f628eb81544e5de16e15c'
const SUCCESS_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${SUCCESS_SOURCE_SHA}`
/** The program as it was when exp010 ran, three hours before its report was saved. */
const EXP010_PROGRAM_SHA = 'f15d80c4b66e40236674548ad7b87bf5345bc499'
const SUCCESS_CONTRACT_SHA = '99601b80b293364de29ce1d437712e6d648ac648'
const SUCCESS_CONTRACT_SOURCE = `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${SUCCESS_CONTRACT_SHA}`
const SUCCESS_HF_REVISION = '47aed3c0b13eaa90eb02803bec9d5c75e559f416'
const SUCCESS_HF = `https://huggingface.co/datasets/HyeonSang/exp026_sandbox_skills_multimodal`

/**
 * Keeps the exact shape of a Korean note in its type: how many paragraphs and
 * points it has, and which sources. `src/notes/en` is checked against it.
 */
const note = <const Article extends JournalArticle>(article: Article) => article

const notes = [
  note({
    ...journalCatalog['when-more-prompt-is-less'],
    dek: '실제 업무 220개를 AI에게 시키면서 결과물을 다섯 단계로 점검하라는 긴 지시문을 붙여 봤습니다. 더 잘할 줄 알았는데 실패한 과제가 두 배 넘게 늘었습니다. 왜 그랬는지, 이 결과를 어디까지 믿어도 되는지 적었습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 사람이 하던 일을 AI가 얼마나 해내는지 알아보려고, GDPval이라는 업무 과제 220개를 여러 모델에게 시켜 보고 기록합니다. 전자제품 매장 직원들이 쓸 하루 업무 점검표를 만드는 일, 청바지 회사의 지역별 판매 실적을 발표 자료로 정리하는 일 같은 과제가 있습니다.',
        '이 글은 2026년 2월 26일부터 28일 사이에 GPT-5.2-chat으로 돌린 실험 세 개를 비교합니다. 시킨 과제는 같고, 과제 뒤에 붙인 지시문(프롬프트)이 다릅니다. 짧은 지시문(exp003), 결과물을 점검하라는 긴 지시문(exp004), 그것을 조금 고친 지시문(exp005)입니다. 모델이 파일을 만드는 코드를 써 주면, 우리는 GitHub에서 빌려 쓰는 서버(이 글에서는 "우리 서버")에서 그 코드를 돌립니다. 코드가 오류 없이 끝나고 결과 파일이 나오면 성공으로 셌고, 내용이 좋은지는 따지지 않았습니다.',
        '긴 지시문은 GDPval을 만든 연구진의 논문에 실린 것입니다. 논문에는 GPT-5에게 이 지시문을 줬더니, 평가자가 사람 전문가의 결과물보다 GPT-5의 결과물을 고른 비율이 5%포인트 올랐다고 적혀 있습니다. 다만 논문에서는 모델이 인터넷에서 자료를 가져올 수 있게 해 주고, 답을 네 개 만들어 가장 나은 것을 고르는 방법도 함께 썼습니다. 우리는 둘 다 하지 않았습니다.',
      ],
      terms: ['gdpval'],
    },
    thesis: '논문에 실린 긴 지시문을 붙이자 성공한 과제가 220개 중 211개에서 200개로 줄었는데, 늘어난 실패는 대부분 지시문이 시킨 일이 우리 실행 방식과 맞지 않아 생겼습니다. 긴 지시문으로 만든 결과물은 따로 채점하지 않아서, 더 좋아졌는지는 모릅니다.',
    thesisCitations: ['exp003-report', 'exp004-report'],
    publishedAt: '2026-07-16',
    revisedAt: '2026-12-24',
    period: '2026년 2월',
    readingMinutes: 11,
    readingStyle: 'reflective',
    featured: true,
    benchmark: { kind: 'prompt-complexity' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'prompt-complexity',
      alt: '짧은 지시문, 긴 지시문, 고친 긴 지시문이 각각 무엇을 요구했는지와 성공한 과제 수를 나란히 보여 주는 그림',
      caption: '지시문마다 시킨 점검과 성공한 과제 수입니다.',
    },
    sections: [
      {
        label: '실험',
        heading: '같은 과제에 지시문을 바꿔 붙였습니다',
        paragraphs: [
          '짧은 지시문은 영어 108단어입니다. 설명만 하지 말고 실제 파일을 만들고, 무엇을 만들었는지 짧게 적으라는 내용입니다.',
          '긴 지시문은 여기에 논문의 지시문을 더한 것으로, 883단어라 여덟 배쯤 깁니다. PDF는 LibreOffice라는 문서 프로그램으로 만들고, 제출하기 전에 다섯 단계 점검을 반드시 하라고 합니다. 결과물을 이미지로 바꿔 글자가 잘리거나 겹친 곳이 없는지 보라는 식입니다. 답의 맨 끝에는 얼마나 자신 있는지를 0부터 100 사이 숫자로 적으라고도 합니다.',
          'exp005에서는 이미지를 보라는 두 번째 단계를 고쳤습니다. 우리 방식에서는 모델이 이미지를 볼 수 없어서, 이미지의 크기와 색을 프로그램으로 검사하라고 바꿨습니다. 이때 서버에 LibreOffice도 설치했고, 실패한 과제를 다시 돌리는 횟수는 두 번에서 한 번으로 줄였습니다.',
        ],
        paragraphCitations: [
          ['exp003-config'],
          ['exp004-config', 'paper-prompt'],
          ['exp005-config', 'libreoffice-added'],
        ],
      },
      {
        label: '결과',
        heading: '실패가 두 배 넘게 늘었습니다',
        paragraphs: [],
        paragraphCitations: [
          ['exp003-report', 'exp004-report', 'exp005-report'],
          ['exp005-config', 'exp005-report'],
          ['exp004-first-run'],
          ['dashboard-list'],
        ],
        benchmarkNarrative: 'prompt-complexity-results',
      },
      {
        label: '이유',
        heading: '늘어난 실패는 대부분 두 가지였습니다',
        paragraphs: [
          '하나는 서버에 없는 프로그램입니다. 긴 지시문은 PDF를 반드시 LibreOffice로 만들라고 하는데, exp004를 돌릴 때 우리 서버에는 이 프로그램이 없었습니다. 실패한 20개 가운데 7개가 여기서 멈췄습니다. 앞에서 예로 든 점검표와 발표 자료를 포함해 모두 결과물을 PDF로 내야 하는 과제였습니다.',
          '다른 하나는 답 끝에 적으라고 한 자신감 숫자입니다. 모델이 이 숫자를 코드 안에 적는 바람에, 서버가 "CONFIDENCE[85]" 같은 줄을 명령으로 읽고 멈췄습니다. exp004를 먼저 돌렸을 때는 실패한 29개 가운데 13개, 두 번째에는 20개 가운데 2개가 이렇게 끝났습니다.',
          'LibreOffice를 설치한 exp005에서는 앞의 7개가 모두 성공했습니다. 하지만 이번에는 실패한 21개 가운데 7개가 자신감 숫자 때문에 멈췄습니다. 이 7개와 앞의 7개는 모두 짧은 지시문으로는 성공했던 과제입니다.',
          '다섯 단계 점검도 논문에서처럼 돌아가지 않았습니다. 논문은 결과물이 나아진 이유 가운데 하나로 모델이 결과물을 이미지로 열어 확인한 것을 꼽습니다. 우리 방식에서는 모델이 코드를 한 번에 다 써서 넘긴 뒤에야 서버가 돌리기 때문에, 결과를 보고 고칠 기회가 없습니다. exp005에서 유언장을 쓰는 과제는 모델이 코드에 넣은 "페이지 수가 범위를 벗어나면 멈춘다"는 검사에 걸렸고, 오류 내용을 알려 주고 다시 돌려도 실패했습니다.',
          '나머지는 대부분 짧은 지시문에서도 나오던 오류입니다. 모델이 엑셀의 열 이름을 잘못 짐작한 경우가 가장 많습니다. 고속도로 지도 자료를 뽑는 과제는 네 번 모두 실패했는데, 모델이 아니라 우리 프로그램 탓이었습니다. 모델의 답에서 코드를 꺼내다가 중간에 잘랐기 때문입니다. 이런 오류까지 긴 지시문 때문에 늘었는지는 알 수 없습니다.',
        ],
        paragraphCitations: [
          ['exp004-report', 'run-server', 'libreoffice-added', 'gdpval-tasks'],
          ['exp004-first-errors', 'exp004-report'],
          ['exp005-report', 'exp003-report'],
          ['paper-effect', 'run-once-code', 'exp005-report', 'step2-code'],
          ['exp003-report', 'exp004-first-errors', 'exp004-report', 'exp005-report', 'code-extraction', 'exp003-first-results'],
        ],
      },
      {
        label: '한계',
        heading: '이 결과를 어디까지 믿어도 되나',
        paragraphs: [
          'exp003과 exp004 사이에 우리가 바꾼 것은 지시문뿐입니다. 모델 이름, 프로그램, 다시 돌리는 횟수는 같았습니다. 그래서 이 모델을 우리 방식으로 돌릴 때 논문의 지시문을 그대로 붙이자 실패가 늘었다고 말할 수 있습니다.',
          '하지만 긴 지시문이 늘 나쁘다고 말할 수는 없습니다. 다른 모델이나 다른 실행 환경에서는 결과가 다를 수 있습니다. exp005는 지시문, LibreOffice, 다시 돌리는 횟수가 한꺼번에 바뀌어서 무엇이 얼마나 영향을 줬는지 가려낼 수 없습니다.',
          '결과물이 좋아졌는지도 모릅니다. 2026년 12월 현재 세 실험 가운데 다른 모델이 채점표로 따로 채점한 것은 exp003뿐입니다. 이 실험은 220개 중 211개가 성공했지만(95.9%), 220개 과제 전체의 평균 점수는 57.3%입니다. 실패한 9개가 0점으로 들어 있고, 채점 프로그램이 찾던 종류의 파일이 없어서 채점하지 못한 14개도 0점으로 들어 있습니다. 성공했다고 결과물까지 좋은 것은 아닙니다.',
        ],
        paragraphCitations: [
          ['same-program'],
          ['exp005-config', 'libreoffice-added'],
          ['grades-folder', 'exp003-grade'],
        ],
        callout: 'Azure가 관리하는 환경에서도 같은 비교를 하려고 exp001과 exp002를 준비했지만, 그 결과가 남아 있지 않아 이 글에서는 다루지 않았습니다.',
        calloutCitations: ['exp001-config', 'exp002-config'],
      },
      {
        label: '그다음',
        heading: '점검을 없애지 않고 줄였습니다',
        paragraphs: [
          '바로 다음 실험인 exp006에서는 점검을 세 단계로 줄이고 이미지로 바꿔 보라는 요구를 뺐습니다. 자신감 숫자는 코드 밖에 적으라고 분명히 썼습니다. 코드가 중간에 끊기지 않도록 한 번에 쓸 수 있는 답의 길이도 네 배로 늘렸습니다.',
          'exp006에서는 220개 중 203개가 성공했지만(92.3%) 자신감 숫자가 코드에 섞인 실패가 3개 남았습니다. 그래서 3월 초부터는 프로그램이 코드를 돌리기 전에 그 줄을 지우게 했습니다. 그 뒤에 돌린 exp007에서는 이 실패가 없었고, 209개가 성공했습니다. 자신감 숫자는 같은 과제를 다시 시키기만 해도 크게 달라지곤 했습니다.',
          '지시문이 짧을수록 좋다는 뜻도 아닙니다. 3월 3일에 582단어 지시문을 쓴 exp008에서는 215개가, 144단어로 줄인 exp009에서는 207개가 성공했습니다. 각각 한 번씩만 돌렸으니 이 차이만으로 긴 쪽이 낫다고 할 수도 없습니다.',
          '지시문의 길이보다 먼저 확인할 것이 세 가지 있다고 봅니다.',
        ],
        paragraphCitations: [
          ['run-once-code', 'exp006-config'],
          ['exp006-report', 'tag-removal', 'exp007-report', 'exp004-first-answers', 'exp004-second-answers'],
          ['dashboard-list', 'exp009-config'],
          ['exp004-report', 'exp005-report'],
        ],
        points: [
          '서버가 그 점검을 실제로 할 수 있는가',
          '모델이 적을 말이 코드와 섞이지 않는가',
          '문제가 나왔을 때 고쳐 쓸 기회가 있는가',
        ],
        callout: '고친 내용: 예전 글에는 exp004 때 LibreOffice를 설치하는 설정도 함께 바뀌었다고 적었습니다. 기록을 다시 보니 그 설정은 exp004가 끝난 뒤에 들어갔습니다. 또 코드의 따옴표가 닫히지 않은 오류를 모델의 실수로 적었는데, 우리 프로그램이 코드를 중간에 자른 탓이었습니다.',
        calloutCitations: ['libreoffice-added', 'code-extraction'],
      },
    ],
    evidence: [
      {
        id: 'exp003-report',
        label: 'exp003 보고서',
        detail: '짧은 지시문으로 돌린 결과입니다. 과제별 성공 여부와 점수, 실패한 9개의 이유가 있습니다.',
        href: `${REPO}/batch-runner/results/exp003_GPT52Chat_baseline_runner_exec/report/report.md`,
      },
      {
        id: 'exp004-report',
        label: 'exp004 보고서',
        detail: '긴 지시문으로 두 번째 돌린 결과입니다. 실패 분석(Failure Analysis)에 LibreOffice를 찾지 못해 멈춘 과제 7개의 번호가 있습니다.',
        href: `${REPO}/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/report/report.md`,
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
        detail: '긴 지시문의 원문이 있습니다. 148번째 줄의 LibreOffice 설치 항목은 exp004가 끝난 뒤에 더해진 것입니다.',
        source: 'exp004_GPT52Chat_elicit_runner_exec.yaml · L47-L110, L148-L150',
        href: `${REPO}/batch-runner/experiments/exp004_GPT52Chat_elicit_runner_exec.yaml#L47-L110`,
      },
      {
        id: 'paper-prompt',
        label: 'GDPval 논문 부록 A.3',
        detail: '우리가 붙인 긴 지시문의 원문입니다. PDF로는 18쪽입니다. 다섯 단계 점검과, 마지막 줄에 자신감 숫자를 적으라는 부분이 나옵니다.',
        href: 'https://arxiv.org/html/2510.04374#A1.SS3',
      },
      {
        id: 'exp005-config',
        label: 'exp005 설정 파일',
        detail: '고친 두 번째 단계(94번째 줄)와, 다시 돌리는 횟수를 1로 줄인 설정(149번째 줄)이 있습니다. 파일의 날짜가 보고서보다 하루 늦은 것은 한국 시각과 세계 표준시의 차이입니다.',
        source: 'exp005_GPT52Chat_elicit_v2_runner_exec.yaml · L94, L147-L149',
        href: `${REPO}/batch-runner/experiments/exp005_GPT52Chat_elicit_v2_runner_exec.yaml#L94`,
      },
      {
        id: 'libreoffice-added',
        label: 'LibreOffice를 설치하도록 고친 기록',
        detail: 'exp004의 두 번째 보고서가 나오고 약 2시간 40분 뒤에 들어간 변경입니다. exp005의 설정도 이때 만들었습니다.',
        source: '6c97ffa · 2026-02-27 16:19 UTC',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/6c97ffac9a915dc089b8444eaa28af1625f71626',
      },
      {
        id: 'exp005-report',
        label: 'exp005 보고서',
        detail: '고친 긴 지시문으로 돌린 결과입니다. 실패 분석에 자신감 숫자가 코드에 섞여 멈춘 과제 7개의 번호가 있습니다.',
        href: `${REPO}/batch-runner/results/exp005_GPT52Chat_elicit_v2_runner_exec/report/report.md`,
      },
      {
        id: 'exp004-first-run',
        label: 'exp004를 먼저 돌렸을 때의 보고서',
        detail: '다시 돌리는 횟수를 한 번으로 두고 돌린 첫 실행입니다. 처음 한 번에 실패한 68개와 마지막에 성공한 191개가 적혀 있습니다. 두 번째 실행의 보고서로 바뀌기 전의 파일입니다.',
        source: 'report.md@6fc3554 · L24-L49',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/6fc3554ac7c72dae27db8f227d5d2f996aa66efb/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/report/report.md?plain=1#L24-L49',
      },
      {
        id: 'dashboard-list',
        label: '대시보드의 실험 목록',
        detail: '실험별 성공 수, 성공률, 자체 점검 점수(QA Score)가 한 표(Runs)에 있습니다. 이 글에 나온 실험은 날짜가 일러서 표의 뒤쪽 장에 있습니다.',
        href: 'https://hyeonsangjeon.github.io/gdpval-realworks/?tab=runs',
      },
      {
        id: 'run-server',
        label: '실행 설정 파일',
        detail: 'exp004를 돌릴 때의 설정입니다. GitHub가 빌려주는 서버(ubuntu-latest)에서 돌리도록 적은 줄이 있습니다.',
        source: 'batch-run.yml@83d206d · L31',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/83d206db875e5db1ead4c89de7f66d265a560108/.github/workflows/batch-run.yml#L31',
      },
      {
        id: 'gdpval-tasks',
        label: 'GDPval 공개 과제 모음',
        detail: '220개 과제의 원문과 참고 파일이 있습니다. 매장 업무 점검표는 과제 번호 211d0093, 청바지 판매 발표 자료는 a69be28f, 유언장은 cd9efc18로 찾을 수 있습니다.',
        href: 'https://huggingface.co/datasets/openai/gdpval',
      },
      {
        id: 'exp004-first-errors',
        label: 'exp004를 먼저 돌렸을 때의 오류 목록',
        detail: '첫 실행에서 끝내 실패한 29개의 오류 내용입니다. 이 가운데 13개가 CONFIDENCE라는 이름을 찾을 수 없다는 오류입니다.',
        source: 'exp004_GPT52Chat_elicit_runner_exec.md@6fc3554 · L1329-L1730',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/6fc3554ac7c72dae27db8f227d5d2f996aa66efb/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/exp004_GPT52Chat_elicit_runner_exec.md?plain=1#L1329-L1730',
      },
      {
        id: 'paper-effect',
        label: 'GDPval 논문 3.4절',
        detail: '이 지시문을 줬을 때 GPT-5가 얼마나 나아졌는지, 무엇을 함께 바꿨는지 적은 부분입니다. 결과물을 이미지로 열어 확인한 비율은 15%에서 97%로 늘었다고 합니다.',
        href: 'https://arxiv.org/html/2510.04374#S3.SS4',
      },
      {
        id: 'run-once-code',
        label: '모델의 코드를 한 번 돌리는 부분',
        detail: 'exp004를 돌릴 때의 프로그램입니다. 모델의 답을 한 번 받아 코드를 꺼내고 그대로 돌립니다. 답의 길이를 4,000토큰으로 묶은 줄도 여기에 있습니다.',
        source: 'subprocess_runner.py@83d206d · L92-L131',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/83d206db875e5db1ead4c89de7f66d265a560108/batch-runner/core/subprocess_runner.py#L92-L131',
      },
      {
        id: 'step2-code',
        label: '성공을 정하고 다시 돌리는 프로그램',
        detail: '오류 없이 끝났는지, 결과 파일이 나왔는지 보고 성공을 정하는 부분입니다. 실패한 과제를 다시 돌릴 때 오류 내용을 넘기는 줄은 1163번째입니다.',
        source: 'step2_run_inference.py@83d206d · L617-L667, L1163',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/83d206db875e5db1ead4c89de7f66d265a560108/batch-runner/step2_run_inference.py#L617-L667',
      },
      {
        id: 'code-extraction',
        label: '모델의 답에서 코드를 꺼내는 부분',
        detail: 'exp004를 돌릴 때의 코드이고, exp003과 exp005에서도 똑같았습니다. 답에서 코드가 시작하는 곳부터 처음 나오는 ``` 표시까지만 꺼내기 때문에, 코드 안에 같은 표시가 들어 있으면 거기서 잘립니다.',
        source: 'subprocess_runner.py@83d206d · L161-L177',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/83d206db875e5db1ead4c89de7f66d265a560108/batch-runner/core/subprocess_runner.py#L161-L177',
      },
      {
        id: 'exp003-first-results',
        label: 'exp003의 처음 결과 파일',
        detail: '고속도로 지도 과제(854f3814)의 deliverable_text에 코드를 꺼내고 남은 글이 있습니다. 코드의 뒷부분이 파일을 저장하는 줄까지 이어집니다.',
        source: 'exp003_GPT52Chat_baseline_runner_exec.json@fa8e992 · L7091-L7099',
        href: `${EXP003_FIRST_RESULTS}#L7091-L7099`,
      },
      {
        id: 'same-program',
        label: 'exp003과 exp004 사이에 바뀐 파일',
        detail: '두 실험을 돌린 시점의 저장소를 비교한 화면입니다. 설명서와 결과 파일 말고는 exp004의 다시 돌리는 횟수를 두 번으로 맞춘 줄만 바뀌었습니다.',
        source: '8b47573...83d206d',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/compare/8b47573eae2cd770a644c82a6cd21fdf4d779af8...83d206db875e5db1ead4c89de7f66d265a560108',
      },
      {
        id: 'grades-folder',
        label: '따로 채점한 결과를 모아 둔 폴더',
        detail: '대부분의 파일 이름이 채점한 실험의 번호로 시작합니다. 세 실험 가운데 여기에 있는 것은 exp003뿐입니다.',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
      },
      {
        id: 'exp003-grade',
        label: 'exp003을 따로 채점한 결과',
        detail: '2026년 8월에 GPT-5.6 Sol이 exp003의 결과를 채점표로 채점한 기록입니다. 평균 점수 57.3%가 맨 위에 있습니다. 실제로 채점한 과제는 197개이고, 나머지 23개는 0점으로 들어 있습니다.',
        href: `${REPO}/data/grades/grade__3e5a32b2733a3602c739ab81f6309a5d8fde44b2451406abda87c1d09e30a134.analysis.md`,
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
        id: 'exp006-config',
        label: 'exp006 설정 파일',
        detail: '세 단계로 줄인 점검과 자신감 숫자를 코드 밖에 적으라는 문장이 있습니다. 답의 길이 한도를 4,000토큰에서 16,384토큰으로 늘린 설정도 있습니다. 토큰은 모델이 글을 나눠 세는 단위입니다.',
        href: `${REPO}/batch-runner/experiments/exp006_GPT52Chat_token16k_lite_elicit.yaml`,
      },
      {
        id: 'exp006-report',
        label: 'exp006 보고서',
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
        id: 'exp007-report',
        label: 'exp007 보고서',
        detail: '자신감 숫자를 지우게 한 뒤의 결과입니다. 실패한 11개의 이유가 있고, 그 숫자 때문에 멈춘 과제는 없습니다.',
        href: `${REPO}/batch-runner/results/exp007_GPT52Chat_token16k_elicit_v2/report/report.md`,
      },
      {
        id: 'exp004-first-answers',
        label: 'exp004를 먼저 돌렸을 때의 결과 파일',
        detail: '과제 220개 중 196개에는 모델이 답 끝에 적은 자신감 숫자가 deliverable_text에 CONFIDENCE[85] 같은 모양으로 남아 있습니다.',
        source: 'exp004_GPT52Chat_elicit_runner_exec.json@6fc3554',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/6fc3554ac7c72dae27db8f227d5d2f996aa66efb/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/exp004_GPT52Chat_elicit_runner_exec.json',
      },
      {
        id: 'exp004-second-answers',
        label: 'exp004를 두 번째 돌렸을 때의 결과 파일',
        detail: '같은 자리에 두 번째로 적은 숫자가 있어서, 과제별로 앞의 파일과 견줘 볼 수 있습니다.',
        source: 'exp004_GPT52Chat_elicit_runner_exec.json@8b51e67',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/8b51e672949300711001a7eca998810113562a62/batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/exp004_GPT52Chat_elicit_runner_exec.json',
      },
      {
        id: 'exp009-config',
        label: 'exp009 설정 파일',
        detail: 'exp008에서 지시문만 줄인 실험의 설정입니다. 맨 위에 무엇을 뺐는지 적혀 있습니다.',
        href: `${REPO}/batch-runner/experiments/exp009_GPT52Chat_lightweight_suffix_elicit.yaml`,
      },
    ],
  }),
  note({
    ...journalCatalog['360-minute-experiment'],
    dek: 'AI에게 업무 과제 220개를 차례로 시키면 몇 시간씩 걸립니다. 2026년 5월에는 그렇게 돌리던 실험이 시간 한도에 걸려 5시간 반 만에 강제로 꺼졌고, 처음부터 다시 돌려야 했습니다. 이 글은 그날 이어서 돌리지 못한 까닭과, 고친 뒤에 돌린 실험 두 개의 결과를 다룹니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 220개(GDPval)를 여러 AI 모델에게 시켜 보고 그 결과를 기록합니다. 모델이 코드를 쓰면 우리 프로그램이 그 코드를 실행해 엑셀, 문서, 영상 같은 결과 파일을 얻고, 같은 모델에게 결과물을 보여 주며 10점 만점으로 점수를 매기게 합니다. 이것이 자체 점검입니다. 220개를 한 바퀴 돌고 나면 실패한 과제만 모아 다시 돌립니다. 우리는 오류가 난 과제를 실패로 보고, 5월부터는 자체 점검 점수가 5점보다 낮은 과제도 실패로 봅니다.',
        '실험은 GitHub가 빌려주는 서버에서 돌립니다. GitHub Actions라는 서비스입니다. 서버를 한 번 빌려서 돌리는 것을 이 글에서는 "실행 한 번"이라고 부르겠습니다. 실행 한 번은 360분, 곧 6시간을 넘길 수 없고, 그 안에서 과제를 돌리는 시간에는 더 짧은 한도를 따로 걸어 두었습니다. 그래서 오래 걸리는 실험 하나를 끝내려면 실행이 여러 번 필요합니다.',
        '이 글에는 220개를 모두 돌린 실험 네 개가 나옵니다. 3월의 exp008과 exp010은 GPT-5.2-chat으로 돌렸고, 각각 실행 한 번 안에 끝나서 시간 한도에 걸린 적이 없습니다. 5월의 exp025는 GPT-5.4로 돌렸고, 강제로 꺼진 것이 이 실험입니다. 7월의 exp026도 GPT-5.4로 돌렸지만, 모델이 쓴 코드를 샌드박스(필요한 도구를 미리 넣어 둔 격리된 작업 공간)에서 실행했습니다. 모델에게 도구 설명서를 주고, 영상의 내용을 먼저 글로 적어 넘기는 단계도 더했습니다.',
      ],
      terms: [],
    },
    thesis: '실패한 과제를 다시 돌릴 때도 시간을 확인하도록 고친 뒤, 이 글의 두 실험(exp025, exp026)은 실행을 이어 가며 과제 220개를 끝까지 돌았습니다. 그래도 exp025에서는 39개, exp026에서는 20개가 여러 번 다시 돌리고도 끝내 성공하지 못했습니다.',
    thesisCitations: ['changelog', 'exp025-report', 'exp026-self-report'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-24',
    period: '2026년 3월~7월',
    readingMinutes: 9,
    readingStyle: 'reflective',
    benchmark: { kind: 'runtime' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'runtime',
      alt: '5월 18일에 강제로 꺼진 실행과 고친 뒤의 시간 한도를 위아래로 비교한 시간표',
      caption: '시간은 과제를 돌리기 시작한 때부터 잰 것입니다.',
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
          '남은 과제가 있으면 그때까지의 결과를 외부 저장소(Hugging Face)에 올리고 다음 실행을 시작시킵니다.',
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
          '이번에는 220개를 모두 채웠으니 빠진 과제가 없습니다. 하지만 과제는 정해진 순서대로 하나씩 돌기 때문에, 한 바퀴를 다 돌기 전에 꺼진 실험의 결과를 그대로 썼다면 뒤쪽 과제가 통째로 빠졌을 것입니다. 그러면 뒤쪽에 과제가 몰린 분야일수록 더 많이 빠집니다. 앞쪽에 오래 걸리는 과제가 많으면 멈추는 자리도 앞당겨집니다. exp026에서 영상 제작이나 언론 같은 정보 산업 과제는 평균 144초, 제조업 과제는 평균 79초가 걸렸습니다.',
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
        label: 'GitHub의 실행 시간 한도 안내',
        detail: '영어 문서입니다. 한 번에 돌릴 수 있는 시간이 GitHub가 빌려주는 서버는 최대 6시간, 직접 마련한 서버는 최대 5일이고, 요청해도 늘려 주지 않는다고 적혀 있습니다.',
        source: 'docs.github.com · Actions limits',
        href: 'https://docs.github.com/en/actions/reference/limits',
      },
      {
        id: 'relay-start',
        label: '이어 돌리기를 처음 넣은 코드 (3월 5일)',
        detail: '시간 한도 전에 멈추고, 중간 결과를 올리고, 다음 실행을 시작시키는 기능이 이때 들어갔습니다.',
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
        href: `${RUNTIME_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#sector-breakdown`,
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
        detail: '중간 결과(_checkpoint/progress.json)를 일곱 번 올리고 최종 결과를 올렸습니다. 첫 번째 파일에는 돌려 본 166개 가운데 100개가 임시 파일 오류로 적혀 있습니다. 성공은 7월 11일에 마지막으로 올린 파일에 114개, 13일에 올린 파일에 194개입니다. 두 날짜 사이에 비어 있는 이틀도 보입니다.',
        source: 'HyeonSang/exp026_sandbox_skills_multimodal · commits',
        href: `${HF_EXP026}/commits/main`,
      },
      {
        id: 'relay-limit',
        label: '샌드박스 오류를 고치고 이어 돌리기 한도를 늘린 코드 (7월 13일)',
        detail: '샌드박스의 임시 파일을 지우지 못하던 권한 오류를 고쳤습니다. 같은 커밋에서 이어 돌리는 횟수(relay_max_runs)를 5에서 10으로 바꾸고, 여섯 번째 이어 돌리기(일곱 번째 실행)는 사람이 시작해야 한다고 적었습니다.',
        source: 'commit 8d5631b · 2026-07-13',
        href: `${RUNTIME_COMMIT}/8d5631bd4a0497ecf15c4d7cf2aabad69206fb86`,
      },
      {
        id: 'exp026-failures',
        label: 'exp026 보고서의 실패 분석',
        detail: '성공하지 못한 과제들의 까닭을 모델이 정리한 부분입니다. 둘째 문단에, 점검에서 떨어진 과제 대부분이 인터넷 자료가 필요한 과제였다고 적혀 있습니다. 과제마다 남은 지적은 같은 보고서의 QA Issues에 있습니다.',
        source: `report.md@${RUNTIME_SOURCE_SHA.slice(0, 7)} · L1546-L1554`,
        href: `${RUNTIME_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#failure-analysis`,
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
  }),
  note({
    ...journalCatalog['honest-pipeline-lower-score'],
    dek: 'AI에게 업무 과제 220개를 같은 설정으로 두 번 맡겼더니, "성공"으로 기록된 과제가 3월의 211개에서 5월의 181개로 줄었습니다. 그런데 그사이에 우리는 AI가 스스로 낮은 점수를 준 결과물까지 "성공"으로 적던 문제를 고쳤습니다. 줄어든 숫자를 어떻게 읽어야 하는지 적었습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 OpenAI가 공개한 실제 업무 과제 220개(GDPval)를 여러 AI 모델에게 시켜 보고 그 결과를 기록합니다. 모델이 코드를 쓰면 우리 프로그램이 그 코드를 실행해 엑셀이나 문서 같은 결과 파일을 얻습니다. 그다음 같은 모델에게 결과물을 보여 주고 점수를 매기게 합니다. 이 자체 점검의 기준 점수는 10점 만점에 5점입니다.',
        '이 글은 3월에 돌린 실험(exp013, 보고서 날짜 3월 27일)과 5월에 돌린 실험(exp025, 보고서 날짜 5월 20일)을 비교합니다. 둘 다 GPT-5.4에게 220개를 모두 맡겼고, 설정 파일에 적은 지시문과 점검 기준도 똑같습니다. 글에 나오는 숫자는 실험이 끝난 뒤 프로그램이 만들어 저장소에 넣어 둔 보고서에서 가져왔습니다.',
        '같은 설정으로 다시 돌린 것은 그사이에 프로그램을 고쳤기 때문입니다. 3월의 프로그램은 모델이 스스로 5점 미만을 준 결과물도 "성공"으로 적고 있었습니다. 5월 17일에 이 문제를 고친 뒤, 숫자가 어떻게 달라지는지 보려고 한 번 더 돌렸습니다.',
      ],
      terms: ['successRate', 'selfQa'],
    },
    thesis: '3월의 "성공" 211개에는 자체 점검에서 기준 점수에 못 미친 과제가 47개 들어 있었고, 5월의 181개에는 하나도 없습니다. 적는 규칙이 달라졌고 실행 당시의 정보도 다 남아 있지 않아서, 성공이 줄어든 까닭이 모델인지 프로그램을 고친 것인지는 이 기록만으로 말할 수 없습니다.',
    thesisCitations: ['exp013-tasks', 'exp025-tasks', 'measurement-contract'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-24',
    period: '2026년 3월과 5월',
    readingMinutes: 8,
    readingStyle: 'reflective',
    benchmark: { kind: 'integrity' },
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'integrity',
      alt: '3월의 exp013과 5월의 exp025에서 과제 220개가 각각 어떻게 기록됐는지 나란히 보여 주는 막대 그림',
      caption: '막대 하나가 과제 전체이고, 가운데 부분은 모델 스스로 5점 미만을 준 과제입니다.',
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
          ['exp013-report', 'exp025-report', 'exp013-config', 'measurement-contract', 'exp014-tasks', 'exp014-config'],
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
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp013_GPT54_reasoning_high/report/report.md#task-results`,
      },
      {
        id: 'exp025-tasks',
        label: 'exp025 과제별 결과표',
        detail: '같은 표의 5월 결과입니다. "성공" 181줄에는 5점 미만이 없고, "점검 탈락"(qa_failed)이 22줄 있습니다. 이 22개는 보고서 첫머리의 요약에는 나오지 않습니다. 논문 과제는 여기서도 6번입니다. 표의 151번부터는 두 번째 실행이 이어받은 과제 70개라서, 과제가 앞쪽 것부터 다시 나옵니다. 그 가운데 20개는 이어받자마자 통과해서 다시 돌렸다는 표시(Retry)가 없습니다.',
        source: `report.md@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L80-L303`,
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp025_GPT54_high_postfix/report/report.md#task-results`,
      },
      {
        id: 'measurement-contract',
        label: '이 비교에 대해 우리가 적어 둔 메모',
        detail: '두 실험의 성공률이 다르고, 그사이에 적는 규칙도 바뀌었다고 적혀 있습니다. 실행 당시의 프로그램과 과제 데이터, 모델의 세부 버전, 서버 환경이 남아 있지 않아서 원인은 말하지 않기로 했다는 내용도 있습니다.',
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
        detail: '자체 점검에서 기준 점수에 못 미친 결과를, 상태를 바꾸지 않고 그대로 내보냅니다. 화면에 "saving as success"라고 적는 줄도 보입니다.',
        source: 'step2_run_inference.py@2b41c06 · L1146-L1158',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_PARENT}/batch-runner/step2_run_inference.py#L1146-L1158`,
      },
      {
        id: 'exp013-config',
        label: 'exp013 설정 파일',
        detail: '모델과 지시문, 자체 점검의 기준 점수(min_score: 5), 코드 실행에 쓸 수 있는 시간의 한도와 다시 돌리는 횟수가 적혀 있습니다. 모델의 답을 고정하는 값(seed)은 비어 있습니다.',
        source: `exp013_GPT54_reasoning_high.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L33-L212`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp013_GPT54_reasoning_high.yaml#L33-L212`,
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
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp013_GPT54_reasoning_high/report/report.md?plain=1#L339-L343`,
      },
      {
        id: 'qa-failed-after',
        label: '고친 뒤: "점검 탈락"으로 적는 코드',
        detail: '기준 점수에 못 미친 결과의 상태를 qa_failed로 바꿉니다. 그래야 다시 돌릴 과제와 요약 숫자에 잡힙니다. 점수를 아예 받지 못한 과제는 고친 뒤에도 "성공"으로 둔다는 설명이 있는데, 이 글의 두 실험에는 그런 과제가 없었습니다.',
        source: 'step2_run_inference.py@4e0e43d · L1147-L1166',
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${INTEGRITY_FIX}/batch-runner/step2_run_inference.py#L1147-L1166`,
      },
      {
        id: 'exp025-config',
        label: 'exp025 설정 파일',
        detail: 'exp013의 설정과 나란히 놓고 볼 수 있습니다. 과제 범위, 모델과 지시문, 실행 설정이 서로 같은지는 이 사이트를 만들 때마다 프로그램이 확인합니다.',
        source: `exp025_GPT54_high_postfix.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L36-L215`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp025_GPT54_high_postfix.yaml#L36-L215`,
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
        id: 'exp014-tasks',
        label: 'exp014 과제별 결과표',
        detail: '같은 과제 220개의 상태와 자체 점검 점수입니다. 3월 31일에 같은 조건으로 한 번 더 돌린 실험이고, "성공" 211줄 가운데 49줄이 5점 미만입니다.',
        source: `report.md@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L82-L305`,
        href: `${INTEGRITY_SOURCE}/batch-runner/results/exp014_GPT54_reasoning_medium/report/report.md#task-results`,
      },
      {
        id: 'exp014-config',
        label: 'exp014 설정 파일',
        detail: 'exp013의 설정과 다른 곳은 이름과 설명, 추론 강도, 이어 돌리는 횟수의 한도입니다. 추론 강도는 "중간"으로 적혀 있지만 모델에 전달되지 않았습니다.',
        source: `exp014_GPT54_reasoning_medium.yaml@${INTEGRITY_SOURCE_SHA.slice(0, 7)} · L33-L211`,
        href: `${INTEGRITY_SOURCE}/batch-runner/experiments/exp014_GPT54_reasoning_medium.yaml#L33-L211`,
      },
      {
        id: 'grades-folder',
        label: '따로 채점한 결과를 모아 둔 폴더',
        detail: '채점을 마친 실험의 결과가 모여 있습니다. 2026년 12월 22일 기준으로 exp013과 exp025는 여기에 없습니다.',
        source: 'data/grades',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
      },
    ],
  }),
  note({
    ...journalCatalog['from-audio-to-multimodal-sandbox'],
    dek: '녹음 파일을 고치는 일을 AI에게 맡겼는데, 그 AI는 소리를 듣지 못했습니다. 그래서 다른 모델이 먼저 듣고 글로 적어 주게 했고, 나중에는 영상도 같은 방식으로 보게 했습니다. 세 실험에서 무엇이 달라졌는지, 왜 아직 "들려주니 나아졌다"고 말할 수 없는지를 적었습니다.',
    background: {
      paragraphs: [
        'GDPval RealWorks는 OpenAI가 공개한 실제 업무 과제 220개를 AI에게 맡겨 보고, 그 과정과 결과를 기록하는 프로젝트입니다. 이 글은 그중 녹음, 영상 편집, 기사 작성 같은 정보 산업 과제 25개를 다룹니다. 데모 곡의 베이스 연주에서 틀린 음을 찾아 고치고, 다른 악기와 다시 섞어 달라는 과제가 한 예입니다.',
        '우리가 쓴 모델은 글로 된 지시를 읽고 파이썬 코드를 써서 결과 파일을 만듭니다. 소리 파일이 있으면 코드로 길이나 음량을 잴 수는 있지만, 직접 듣지는 못합니다. 무엇을 더해 주면 이런 과제를 해낼 수 있을지 여러 번 시험했고, 이 글은 그중 2026년 3월과 7월의 실험 세 개를 다룹니다.',
        '3월 5일의 exp011에서는 소리, 영상, 문서를 다루는 도구를 설치해 줬습니다. 3월 8일의 exp012에서는 소리를 들을 수 있는 다른 모델이 먼저 듣고 글로 적어 주게 했습니다. 7월 10일의 exp026에서는 영상도 같은 방식으로 보게 하면서, 결과물을 만드는 모델을 GPT-5.2-chat에서 GPT-5.4로 바꿨습니다. exp012는 정보 산업 과제 25개만 돌린 실험이고, 220개를 모두 돌린 exp011과 exp026에서는 그 25개만 떼어 봅니다.',
      ],
      terms: ['experiment', 'successRate', 'selfQa', 'sandbox'],
    },
    thesis: '이 글의 처음 두 실험에서 소리 파일이 딸린 과제 4개는, 소리를 듣는 모델이 없을 때도 있을 때도 모두 "성공"으로 기록됐습니다. 하지만 그 모델을 실제로 썼는지 적어 두지 않았고 결과물을 따로 채점한 기록도 없어서, 들려준 것이 도움이 됐는지는 알 수 없습니다.',
    thesisCitations: ['audio-tasks', 'exp011-report', 'exp012-report', 'perception-contract'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-24',
    period: '2026년 3월과 7월',
    readingMinutes: 11,
    benchmark: { kind: 'perception' },
    readingStyle: 'reflective',
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'perception',
      alt: '세 실험에서 모델에게 더해 준 것과 성공으로 기록된 과제 수를 나란히 놓은 그림',
      caption: '성공이 조금씩 줄었지만, 성공하지 못한 과제는 모두 소리 파일도 영상 파일도 딸려 있지 않은 과제였습니다.',
    },
    sections: [
      {
        label: '첫 번째 실험',
        heading: '파일을 여는 도구는 줬지만 소리를 들려주지는 못했습니다',
        benchmarkNarrative: 'perception-baseline',
        paragraphs: [],
        paragraphCitations: [
          ['exp011-config'],
          ['file-preview'],
          ['exp011-report', 'success-rule', 'self-check-view'],
        ],
      },
      {
        label: '두 번째 실험',
        heading: '다른 모델이 먼저 듣고 글로 적어 주게 했습니다',
        benchmarkNarrative: 'perception-audio',
        paragraphs: [],
        paragraphCitations: [
          ['exp012-config', 'audio-history'],
          ['audio-tasks', 'exp027-record', 'exp011-report', 'exp012-report'],
          ['self-check-view', 'audio-history', 'perception-contract'],
          ['kept-files', 'memory-limit', 'exp011-config'],
        ],
      },
      {
        label: '세 번째 실험',
        heading: '영상도 보게 하면서 다른 것까지 함께 바꿨습니다',
        benchmarkNarrative: 'perception-sandbox',
        paragraphs: [],
        paragraphCitations: [
          ['exp026-config', 'sandbox-history', 'audio-tasks'],
          ['exp026-config', 'docker-history', 'exp026-runner'],
        ],
      },
      {
        label: '결과',
        heading: '성공한 과제 수를 그대로 비교할 수 없는 이유',
        benchmarkNarrative: 'perception-results',
        paragraphs: [],
        paragraphCitations: [
          ['exp011-report', 'exp012-report', 'exp026-report', 'audio-tasks'],
          ['exp012-report', 'exp026-report', 'exp026-failure'],
          ['success-rule', 'exp011-config', 'exp011-report', 'exp012-report', 'server-guidance'],
          ['exp011-report', 'exp012-report', 'exp026-report', 'latency-clock'],
        ],
      },
      {
        label: '그 뒤',
        heading: '이제는 듣는 모델을 썼는지 과제마다 적습니다',
        benchmarkNarrative: 'perception-decision',
        paragraphs: [],
        paragraphCitations: [
          ['perception-contract', 'audio-history', 'sandbox-history', 'docker-history'],
          ['listening-record', 'exp027-record', 'listening-test'],
          ['perception-contract', 'grades-today'],
        ],
      },
    ],
    evidence: [
      {
        id: 'audio-tasks',
        label: '과제마다 딸린 참고 파일의 목록',
        detail: '공개된 과제 220개에 어떤 참고 파일이 딸려 있는지 정리한 파일입니다. reference_file_extensions를 보면 정보 산업(Information) 25개 가운데 소리 파일(.wav, .mp3)이 있는 과제가 4개, 영상 파일(.mp4)이 있는 과제가 1개입니다. 홍보 영상 과제의 영상은 압축 파일(.zip)에 들어 있어서 영상 파일로 세지 않았습니다.',
        source: `gdpval_task_catalog.json@${REWRITE_SOURCE_SHA.slice(0, 7)} · tasks[].reference_file_extensions`,
        href: `${REWRITE_SOURCE}/batch-runner/experiments/execution_envelope/gdpval_task_catalog.json`,
      },
      {
        id: 'exp011-report',
        label: 'exp011 보고서',
        detail: '과제 220개를 모두 돌린 결과입니다. 위쪽 표에 정보 산업(Information) 25개의 성공 수, 자체 점검 점수, 걸린 시간이 있고, 아래로 내리면 과제별 상태와 지적 사항이 나옵니다. 따로 채점한 점수는 없습니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L75`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp011_GPT52Chat_domain_packages/report/report.md#L1-L75`,
      },
      {
        id: 'exp012-report',
        label: 'exp012 보고서',
        detail: '정보 산업 과제 25개만 돌린 결과입니다. 과제별 상태와 점수, 실패한 과제의 이유를 볼 수 있고, 따로 채점한 점수는 없습니다. 보고서의 날짜는 세계 표준시라서 3월 8일이고, 한국 시간으로는 3월 9일 새벽입니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L72`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp012_GPT52Chat_audio_multiagent/report/report.md#L1-L72`,
      },
      {
        id: 'perception-contract',
        label: '세 실험에서 확인된 것과 모르는 것',
        detail: '이 글을 쓰려고 정리한 파일입니다. 듣는 모델을 실제로 쓴 횟수와 따로 채점한 품질은 "모름"으로, 숫자가 달라진 원인은 "말할 수 없음"으로 적혀 있습니다. 실행할 때 적어 두지 않은 네 가지도 나옵니다.',
        source: 'data/notes/perception-pipeline.yaml',
        href: `${REPO}/data/notes/perception-pipeline.yaml`,
      },
      {
        id: 'exp011-config',
        label: 'exp011 설정 파일',
        detail: '도구를 설치하고 알려 주면 오류가 나던 과제가 나아지는지 보려 했다는 설명과, 모델에게 알려 준 도구 목록이 있습니다. 24비트 WAV 오류는 그런 오류의 예로 적혀 있습니다. 소리를 듣는 단계는 없습니다. 자체 점검의 기준 점수 5점도 여기에 나옵니다.',
        source: `exp011_GPT52Chat_domain_packages.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L180`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp011_GPT52Chat_domain_packages.yaml#L1-L180`,
      },
      {
        id: 'file-preview',
        label: '모델에게 파일을 소개하는 코드',
        detail: '엑셀, 워드, PDF는 내용을 글로 뽑아 주고, 소리 파일은 이름과 크기에 "preview not supported(내용을 보여 줄 수 없음)"라는 말만 붙이는 부분입니다.',
        source: `file_preview.py@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L54-L82`,
        href: `${PERCEPTION_SOURCE}/batch-runner/core/file_preview.py#L54-L82`,
      },
      {
        id: 'success-rule',
        label: '"성공" 기준을 고친 변경',
        detail: '2026년 5월 17일의 코드 변경입니다. step2_run_inference.py 부분을 보면, 자체 점검이 기준에 못 미친 과제도 성공으로 저장하던 것을 qa_failed(점검 탈락)로 적게 고쳤습니다. 그래야 다시 돌릴 대상에도 들어간다는 설명이 있습니다.',
        source: `${INTEGRITY_FIX.slice(0, 7)} · 2026-05-17`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${INTEGRITY_FIX}`,
      },
      {
        id: 'self-check-view',
        label: '자체 점검 때 모델이 보는 것',
        detail: '모델에게 자기 결과물을 다시 보여 주는 코드입니다. 결과 파일도 위의 "모델에게 파일을 소개하는 코드"로 소개하기 때문에, 소리 파일은 이름과 크기만 나옵니다. 3월의 코드도 같았습니다.',
        source: `step2_run_inference.py@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L913-L943`,
        href: `${PERCEPTION_SOURCE}/batch-runner/step2_run_inference.py#L913-L943`,
      },
      {
        id: 'exp012-config',
        label: 'exp012 설정 파일',
        detail: '소리 파일이 있을 때만 gpt-audio-1.5에게 들려주고, 그 답을 지시문 앞에 붙이라는 설정입니다. exp011과 비교하려고 만든 실험이라는 설명도 있습니다. 머리말에는 소리가 중요한 과제가 17개라고 적혀 있지만, 무엇을 센 숫자인지 설명이 없습니다. 작성일은 3월 9일로, 보고서의 날짜와 하루 다릅니다.',
        source: `exp012_GPT52Chat_audio_multiagent.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L18, L147-L165`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml#L1-L165`,
      },
      {
        id: 'audio-history',
        label: '소리를 듣는 단계를 처음 넣은 변경',
        detail: '한국 시간으로 2026년 3월 9일 새벽의 코드 변경이고, exp012는 이 변경이 들어온 뒤에 돌렸습니다. 듣는 모델을 쓰는 코드와 exp012 설정 파일이 함께 들어왔습니다. 듣는 모델에서 오류가 나면 답을 비워 둔 채 계속 진행한다는 설명도 볼 수 있습니다.',
        source: `${AUDIO_PREPROCESSOR_COMMIT.slice(0, 7)} · 2026-03-09`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${AUDIO_PREPROCESSOR_COMMIT}`,
      },
      {
        id: 'exp027-record',
        label: 'exp027의 과제별 기록',
        detail: '7월 14일에 과제 50개로 돌린 다른 실험의 기록입니다. 과제마다 업무 지시의 원문(instruction)과, 듣거나 보는 모델이 보낸 답의 글자 수(preprocessors)가 적혀 있습니다. 소리 파일이 딸린 과제 4개는 모두 답이 왔습니다.',
        source: `self_report.json@${EXP027_HF_REVISION.slice(0, 7)} · task_results[].observability.preprocessors · sha256 783183db…`,
        href: `https://huggingface.co/datasets/HyeonSang/exp027_GPT54_default_subprocess_bridge50/blob/${EXP027_HF_REVISION}/self_report.json`,
      },
      {
        id: 'kept-files',
        label: '모델이 만든 파일을 챙기는 방식을 고친 변경',
        detail: '한국 시간으로 2026년 3월 6일 자정의 코드 변경입니다. 그 전에는 12가지 종류의 파일만 챙겨서 .wav와 .mp4 같은 파일을 말없이 버렸다는 설명이 있습니다. exp011은 이 변경이 들어오고 5분쯤 뒤에 돌리기 시작했습니다. 보고서의 날짜가 3월 5일인 것은 세계 표준시라서입니다.',
        source: `${KEPT_FILES_COMMIT.slice(0, 7)} · 2026-03-06`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${KEPT_FILES_COMMIT}`,
      },
      {
        id: 'memory-limit',
        label: '모델의 코드가 쓸 수 있는 메모리를 늘린 변경',
        detail: '한국 시간으로 2026년 3월 5일 저녁, exp011을 돌리기 몇 시간 전의 코드 변경입니다. subprocess_runner.py 부분을 보면 2GB로 묶여 있던 한도를 5GB로 늘렸습니다.',
        source: `${MEMORY_LIMIT_COMMIT.slice(0, 7)} · 2026-03-05`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${MEMORY_LIMIT_COMMIT}`,
      },
      {
        id: 'exp026-config',
        label: 'exp026 설정 파일',
        detail: '모델 GPT-5.4, 소리와 영상을 분석하는 단계, 영상에서 뽑는 장면 수, 도구 설명서(Skills), 샌드박스 설정이 한 파일에 있습니다. 모델이 답하기 전에 얼마나 오래 생각할지 정하는 값(추론 강도)은 "low(낮음)"로 적혀 있지만, 이 값은 모델에 전달되지 않았습니다.',
        source: `exp026_sandbox_skills_multimodal.yaml@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L50-L270`,
        href: `${PERCEPTION_SOURCE}/batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml#L50-L270`,
      },
      {
        id: 'sandbox-history',
        label: '샌드박스와 영상 분석을 넣은 변경',
        detail: '2026년 7월 7일의 코드 변경입니다. 샌드박스, 도구 설명서, 영상을 보는 단계가 한꺼번에 들어온 것을 볼 수 있습니다.',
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
        id: 'exp026-runner',
        label: '샌드박스를 쓸 수 없을 때의 처리',
        detail: 'Docker나 샌드박스 이미지가 없으면 예전 방식으로 넘어가지 않고 오류(backend_unavailable)로 끝내는 코드입니다. 샌드박스 밖에서 돌린 결과가 exp026에 섞이지 않게 한 것입니다.',
        source: `sandbox_runner.py@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1034-L1053`,
        href: `${PERCEPTION_SOURCE}/batch-runner/core/sandbox_runner.py#L1034-L1053`,
      },
      {
        id: 'exp026-report',
        label: 'exp026 보고서',
        detail: '과제 220개를 샌드박스에서 돌린 결과입니다. 정보 산업 25개의 성공 수와 점수, 시간이 있고, 아래쪽 표에 과제별 상태가 있습니다. 점수는 모두 모델이 스스로 매긴 것이고, 따로 채점하기 전의 기록입니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1-L75`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1-L75`,
      },
      {
        id: 'exp026-failure',
        label: 'exp026에서 영상 과제가 멈춘 이유',
        detail: '보고서의 실패 분석 부분입니다. 광고 영상 과제 하나가 영상 편집 도구 MoviePy에 맞지 않는 값을 넘겨 멈췄다고 적혀 있습니다.',
        source: `report.md@${PERCEPTION_SOURCE_SHA.slice(0, 7)} · L1548`,
        href: `${PERCEPTION_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md?plain=1#L1548`,
      },
      {
        id: 'server-guidance',
        label: '우리 서버에서 돌릴 때 모든 과제에 붙이는 기본 안내',
        detail: 'exp011을 돌릴 때의 안내문입니다. 43번째 줄에 영상을 만드는 도구를 쓰지 말라는 말(Do NOT use matplotlib.animation, ffmpeg, or any video/GIF encoding)이 있습니다. exp012에서도 같은 안내문을 썼고, 샌드박스에서 돌린 exp026의 안내문에는 이 말이 없습니다.',
        source: `subprocess_occupation_codegen.yaml@${EXP011_RESULTS_COMMIT.slice(0, 7)} · L41-L43`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${EXP011_RESULTS_COMMIT}/batch-runner/prompts/subprocess_occupation_codegen.yaml#L41-L43`,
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
        detail: '2026년 7월 14일의 코드 변경입니다. 듣거나 보는 단계를 거쳤는지, 답이 몇 글자였는지를 과제마다 적게 했습니다. 함께 들어온 문서 EXP027_SUBPROCESS_BRIDGE50.md에는 exp026의 추론 강도 값이 모델에 전달되지 않았다는 설명이 있습니다.',
        source: `${PREPROCESSOR_RECORD_COMMIT.slice(0, 7)} · 2026-07-14`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/commit/${PREPROCESSOR_RECORD_COMMIT}`,
      },
      {
        id: 'listening-test',
        label: '듣는 모델에게 소리를 들려주고 물어본 시험',
        detail: '2026년 12월 22일에 한 시험의 기록이 있는 폴더입니다. README.md에 무엇을 물었고 무엇이 나왔는지가, report.json에 소리마다 실제 길이와 크기, 모델이 답한 이름과 끝나는 때가 있습니다.',
        source: `audio_listening_test_20261222@${LISTENING_TEST_SHA.slice(0, 7)} · README.md, report.json`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/tree/${LISTENING_TEST_SHA}/batch-runner/docs/run_records/audio_listening_test_20261222`,
      },
      {
        id: 'grades-today',
        label: '2026년 12월 22일의 채점 파일 목록',
        detail: '그날의 채점 결과 폴더입니다. 이 글의 세 실험을 채점한 파일도, 듣는 단계를 켜고 끈 비교를 채점한 파일도 없습니다.',
        source: `data/grades@${REWRITE_SOURCE_SHA.slice(0, 7)}`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/tree/${REWRITE_SOURCE_SHA}/data/grades`,
      },
    ],
  }),
  note({
    ...journalCatalog['what-does-success-mean'],
    dek: 'AI에게 실제 업무 과제 220개를 맡겼더니 200개가 "성공"으로 기록됐습니다. 이 말을 믿어도 되는지 보려고, 탈락으로 기록된 과제와 성공으로 기록된 과제를 하나씩 골라 결과 파일을 직접 열었습니다. 탈락한 엑셀에는 넣어 달라고 한 회사가 대부분 빠져 있었고, 성공한 발표 자료는 모양은 갖췄지만 내용이 맞는지 확인한 기록이 없었습니다.',
    background: {
      paragraphs: [
        'GDPval RealWorks는 OpenAI가 공개한 실제 업무 과제 220개를 AI에게 맡겨 보고, 그 과정과 결과 파일을 공개하는 프로젝트입니다. 이 글은 2026년 7월에 돌린 실험 exp026을 다룹니다. GPT-5.4가 과제마다 파이썬 코드를 쓰고, 그 코드를 샌드박스(필요한 도구를 미리 넣어 두고 인터넷은 막은 작업 공간)에서 돌려 엑셀이나 발표 자료를 만드는 방식이었습니다.',
        '우리 프로그램은 과제마다 "성공"인지 아닌지를 적습니다. 코드가 오류 없이 끝나 결과 파일이 나오고, 모델이 자기 결과물에 스스로 매긴 점수(자체 점검)가 10점 만점에 5점 이상이면 성공입니다. 5점에 못 미치면 "점검 탈락"으로 적습니다. 사람이나 다른 모델이 결과물을 확인한 것은 아닙니다. 따로 채점하는 단계가 있지만, exp026은 아직 거치지 않았습니다.',
        '이렇게 센 exp026의 성공률이 90.9%입니다. 이 숫자만 보고 AI가 만든 파일을 고객이나 동료에게 그대로 줘도 되는지 알고 싶었습니다.',
      ],
      terms: [],
    },
    thesis: '성공률 90.9%는 오류 없이 끝났고 모델이 스스로 5점 이상을 준 과제의 비율입니다. 성공으로 기록된 발표 자료에도 인터넷 없이 일반 지식으로 썼다는 설명이 붙어 있었고, 따로 채점한 기록이 없어 그대로 써도 되는지는 아직 모릅니다.',
    thesisCitations: ['exp026-summary', 'success-rule', 'passing-score', 'briefing-artifacts', 'grades-today'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-24',
    period: '2026년 7월',
    readingMinutes: 10,
    benchmark: { kind: 'success' },
    readingStyle: 'reflective',
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'task-contrast',
      alt: '금융 분석가의 과제 두 개를 기록된 상태, 파일, 부탁한 내용, 자체 점검 순서로 비교한 그림',
      caption: '두 파일 모두 문제없이 열렸지만, 엑셀은 부탁한 내용을 채우지 못했고 발표 자료는 내용이 맞는지 확인되지 않았습니다.',
    },
    sections: [
      {
        label: '시작',
        heading: '90.9%를 보고 일이 끝났다고 생각했습니다',
        benchmarkNarrative: 'success-expectation',
        paragraphs: [],
        paragraphCitations: [
          ['exp026-summary'],
          ['success-rule', 'passing-score', 'exp026-summary'],
        ],
      },
      {
        label: '확인 방법',
        heading: '과제 두 개를 골라 파일을 직접 열었습니다',
        benchmarkNarrative: 'success-status',
        paragraphs: [],
        paragraphCitations: [
          ['workbook-row', 'briefing-row'],
          ['success-contract', 'grade-inventory'],
        ],
        points: [
          '실행: 프로그램이 오류 없이 끝났는가',
          '파일: 요청한 파일이 있고 제대로 열리는가',
          '내용: 부탁한 자료와 범위, 형식을 갖췄는가',
          '품질: 전문가가 보기에 정확하고 쓸모 있는가',
        ],
      },
      {
        label: '첫 번째 결과물',
        heading: '엑셀은 열렸지만 회사가 대부분 빠져 있었습니다',
        benchmarkNarrative: 'success-workbook',
        paragraphs: [],
        paragraphCitations: [
          ['workbook-prompt'],
          ['workbook-artifact', 'workbook-qa', 'success-contract'],
          ['workbook-artifact', 'sandbox-network'],
          ['workbook-row', 'workbook-qa'],
        ],
      },
      {
        label: '두 번째 결과물',
        heading: '발표 자료는 모양을 갖췄지만 내용은 확인하지 못했습니다',
        benchmarkNarrative: 'success-briefing',
        paragraphs: [],
        paragraphCitations: [
          ['briefing-prompt'],
          ['briefing-artifacts', 'success-contract'],
          ['briefing-artifacts', 'briefing-row', 'briefing-prompt', 'self-check-view', 'briefing-answer'],
        ],
      },
      {
        label: '알게 된 것',
        heading: '"성공"이라는 기록만 보고 결과물을 그대로 쓸 수는 없습니다',
        benchmarkNarrative: 'success-interpretation',
        paragraphs: [],
        paragraphCitations: [
          ['success-contract', 'grade-inventory'],
          ['workbook-artifact', 'workbook-row', 'briefing-artifacts', 'briefing-row'],
          ['exp010-summary', 'exp010-no-file', 'exp010-rule', 'exp010-remarks'],
        ],
        points: [
          '파일의 종류와 개수 (예: 엑셀 1개, PDF 1개)',
          '꼭 있어야 할 분량 (예: 회사 500개, 발표 자료 30장)',
          '자료의 날짜와 출처, 그리고 계산식',
          '확인하지 못한 것을 "모름"으로 적을 자리',
        ],
      },
      {
        label: '바꾼 것',
        heading: '네 가지 질문에 따로 답하기로 했습니다',
        benchmarkNarrative: 'success-decision',
        paragraphs: [],
        paragraphCitations: [
          ['sandbox-network', 'success-contract'],
          ['readme-signals', 'rule-today'],
          ['grades-today', 'grade-inventory'],
        ],
      },
    ],
    evidence: [
      {
        id: 'exp026-summary',
        label: 'exp026 보고서의 요약',
        detail: '성공한 과제 수, 다시 돌린 과제 수, 자체 점검 평균 점수가 적힌 부분입니다. 다시 돌린 과제는 표시가 남은 것만 센 수라 실제로는 더 많습니다. 아래로 내리면 과제 220개의 상태와 점수 표가 있습니다. 따로 채점하기 전의 숫자입니다. 보고서에는 만든 파일이 0개라고도 적혀 있는데, 과제별 표에 나온 파일 수와 맞지 않아 이 글에서는 쓰지 않았습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1-L56`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md#L1-L56`,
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
        id: 'briefing-artifacts',
        label: '직접 열어 본 발표 자료',
        detail: '모델이 낸 파워포인트와 PDF, 실행 기록 파일이 있는 폴더입니다. 발표 자료의 마지막 장에 인터넷 없이 만들었다는 설명이 있고, 출처를 적은 장은 하나도 없습니다.',
        source: `deliverable_files/9e8607e7…@${SUCCESS_HF_REVISION.slice(0, 7)}`,
        href: `${SUCCESS_HF}/tree/${SUCCESS_HF_REVISION}/deliverable_files/9e8607e7-a38a-491f-ace1-e5ea7dc477cb`,
      },
      {
        id: 'grades-today',
        label: '2026년 12월 22일의 채점 파일 목록',
        detail: '그날의 채점 결과 폴더입니다. exp026을 채점한 파일은 없습니다. _diagnostic 폴더에 이름이 비슷한 exp026c가 있지만, 과제 1개로 비용 기록을 시험한 다른 실험입니다.',
        source: `data/grades@${REWRITE_SOURCE_SHA.slice(0, 7)}`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/tree/${REWRITE_SOURCE_SHA}/data/grades`,
      },
      {
        id: 'workbook-row',
        label: 'S&P 500 엑셀 과제의 기록',
        detail: '보고서의 과제 표에서 이 과제가 적힌 한 줄입니다. 상태(qa_failed, 점검 탈락), 다시 돌렸는지, 파일 수, 자체 점검 점수, 걸린 시간을 볼 수 있습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L221`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md?plain=1#L221`,
      },
      {
        id: 'briefing-row',
        label: '발표 자료 과제의 기록',
        detail: '보고서의 과제 표에서 이 과제가 적힌 한 줄입니다. 상태(success, 성공), 다시 돌렸는지, 파일 수, 자체 점검 점수, 걸린 시간을 볼 수 있습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L223`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md?plain=1#L223`,
      },
      {
        id: 'success-contract',
        label: '두 파일을 열어 잰 값과 모르는 것',
        detail: '두 파일을 열어 잰 값과, 네 가지 질문, 아직 확인하지 못한 것을 적어 둔 파일입니다. 이 글에 나온 시트 수, 종목 수, 장수는 여기에서 읽어 옵니다.',
        source: `success-layers.yaml@${SUCCESS_CONTRACT_SHA.slice(0, 7)} · L1-L123`,
        href: `${SUCCESS_CONTRACT_SOURCE}/data/notes/success-layers.yaml#L1-L123`,
      },
      {
        id: 'grade-inventory',
        label: '2026년 7월 20일의 채점 파일 목록',
        detail: '이 글의 근거를 정리한 날의 채점 결과 폴더입니다. 시험용 파일과 exp003, exp998의 결과만 있고 exp026은 없습니다. 다른 실험의 점수를 exp026의 점수로 쓰지 않았습니다. 이 글의 그림에 나오는 채점 점수는 exp003의 것입니다.',
        source: `data/grades@${SUCCESS_SOURCE_SHA.slice(0, 7)}`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/tree/${SUCCESS_SOURCE_SHA}/data/grades`,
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
        detail: '모델이 낸 파일 그대로입니다. 첫 시트(Read Me)에 인터넷을 쓸 수 없었다는 설명이, 둘째 시트(Company Detail)에 종목마다의 업종과 시가총액이, 마지막 시트(Data Provenance)에 비어 있는 출처 칸이 있습니다. 나중에 파일이 바뀌어도 알 수 있게 고유 번호(sha256)를 적어 뒀습니다.',
        source: `sp500_pe_deep_dive.xlsx@${SUCCESS_HF_REVISION.slice(0, 7)} · sha256 fb26bf7b…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/deliverable_files/8079e27d-b6f3-4f75-a9b5-db27903c798d/sp500_pe_deep_dive.xlsx`,
      },
      {
        id: 'workbook-qa',
        label: '모델이 자기 엑셀에서 찾은 문제',
        detail: '자체 점검이 적은 세 가지 지적입니다. 회사 수가 모자라고, 업종 분류가 틀렸고, 공개 자료 대신 임시 자료를 썼다고 되어 있습니다.',
        source: `report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1073-L1077`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md?plain=1#L1073-L1077`,
      },
      {
        id: 'sandbox-network',
        label: '샌드박스의 인터넷을 막는 설정',
        detail: '샌드박스를 띄우는 명령입니다. "--network", "none"이 인터넷 연결을 끊는 부분입니다.',
        source: `sandbox_runner.py@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L1181-L1188`,
        href: `${SUCCESS_SOURCE}/batch-runner/core/sandbox_runner.py#L1181-L1188`,
      },
      {
        id: 'briefing-prompt',
        label: '발표 자료 과제의 원문',
        detail: '약 30장, 지역 경제와 기술·벤처 시장과 핀테크 시장, 파워포인트와 PDF라는 요구가 담긴 업무 지시입니다. 같은 기록에 자체 점검의 지적(없음)과 제안(출처와 나라별 우선순위를 보탤 것)도 있습니다.',
        source: `self_report.json@${SUCCESS_HF_REVISION.slice(0, 7)} · task_results[137] · L5963-L5999 · sha256 ec93ad9a…`,
        href: `${SUCCESS_HF}/blob/${SUCCESS_HF_REVISION}/self_report.json`,
      },
      {
        id: 'self-check-view',
        label: '점검할 때 모델에게 보여 주는 분량',
        detail: '자체 점검에 결과 파일을 넣는 부분입니다. 파일에서 뽑은 글자가 3,000자를 넘으면 그 뒤를 자르고 모델에게 보여 줍니다. PDF는 앞 5쪽만 읽고 파워포인트는 이름과 크기, 종류만 알려 주는데, 이 부분은 core/file_preview.py(L78-L79, L250)에 있습니다. 모델이 파일과 함께 쓴 답글도 앞 2,000자까지 보여 줍니다(939번째 줄).',
        source: `step2_run_inference.py@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L926-L928`,
        href: `${SUCCESS_SOURCE}/batch-runner/step2_run_inference.py#L926-L928`,
      },
      {
        id: 'briefing-answer',
        label: '모델이 발표 자료와 함께 쓴 답글',
        detail: '공개 데이터에서 이 과제가 있는 줄입니다. deliverable_text 칸에 영어로 쓴 답글이 있고, 샌드박스에서는 인터넷을 쓸 수 없어서 일반적인 시장 지식으로 썼다는 말(Because the sandbox has no internet access …)이 나옵니다.',
        source: `train-00000-of-00001.parquet@${SUCCESS_HF_REVISION.slice(0, 7)} · 9e8607e7 · deliverable_text`,
        href: `${SUCCESS_HF}/viewer/default/train?row=62`,
      },
      {
        id: 'exp010-summary',
        label: 'exp010 보고서의 요약',
        detail: '성공 219개와 오류 1개, 자체 점검 평균 점수가 적힌 표입니다. 이때는 자체 점검 점수가 낮아도 "성공"으로 적었습니다.',
        source: `exp010 report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L28-L41`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp010_GPT52Chat_resume2_elicit_v2/report/report.md?plain=1#L28-L41`,
      },
      {
        id: 'exp010-no-file',
        label: '파일 없이 "성공"으로 적힌 과제',
        detail: '보고서의 과제 표에서 이 과제가 적힌 한 줄입니다. 상태는 success(성공), 파일 수는 0, 자체 점검은 2점입니다. 같은 보고서의 692번째 줄부터 모델이 적은 지적이 있는데, 첫 번째가 엑셀을 만들지 않았다는 내용입니다.',
        source: `exp010 report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L152`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp010_GPT52Chat_resume2_elicit_v2/report/report.md?plain=1#L152`,
      },
      {
        id: 'exp010-rule',
        label: 'exp010을 돌릴 때의 "성공" 규칙',
        detail: '그날의 프로그램입니다. 646번째 줄부터 파일이 있는지 보는데, 파일이 꼭 필요한 과제만 봅니다. 공개된 데이터에서 전문가의 답에 파일이 있는 과제가 그런 과제이고, 이 과제에는 없습니다. 930번째 줄에는 자체 점검에서 떨어진 과제도 성공으로 둔다고 적혀 있습니다.',
        source: `step2_run_inference.py@${EXP010_PROGRAM_SHA.slice(0, 7)} · L646-L664`,
        href: `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${EXP010_PROGRAM_SHA}/batch-runner/step2_run_inference.py#L646-L664`,
      },
      {
        id: 'exp010-remarks',
        label: '모델이 자기 결과물에서 찾은 문제',
        detail: '과제마다 모델이 찾은 문제와 고칠 점을 적은 목록입니다. 예를 들어 902번째 줄은 PDF 대신 낸 DOCX, 387번째 줄은 소리 파일 대신 낸 계획서, 658번째 줄은 공개 자료 대신 쓴 예시 자료, 509번째 줄은 빠진 워드 문서를 지적합니다. 지적을 읽고 네 가지로 나눈 일은 AI 도우미가 했습니다.',
        source: `exp010 report.md@${SUCCESS_SOURCE_SHA.slice(0, 7)} · L307`,
        href: `${SUCCESS_SOURCE}/batch-runner/results/exp010_GPT52Chat_resume2_elicit_v2/report/report.md?plain=1#L307`,
      },
      {
        id: 'readme-signals',
        label: '실행, 파일, 자체 점검, 채점을 나눠 적은 표',
        detail: '이 프로젝트의 GitHub 첫 화면에 있는 소개 글의 표입니다. 실행이 끝났다는 것, 예상한 파일이 있고 검사를 통과했다는 것(표에서는 "산출물 무결성"), 자체 점검(Self-QA), 외부 채점이 각각 무엇을 말해 주고 무엇을 말해 주지 못하는지 적혀 있습니다.',
        source: `README_KR.md@${REWRITE_SOURCE_SHA.slice(0, 7)} · L87-L94`,
        href: `${REWRITE_SOURCE}/README_KR.md?plain=1#L87-L94`,
      },
      {
        id: 'rule-today',
        label: '2026년 12월 22일의 "성공" 규칙',
        detail: '그날의 같은 프로그램입니다. 규칙을 적은 부분이 7월의 것과 똑같습니다.',
        source: `step2_run_inference.py@${REWRITE_SOURCE_SHA.slice(0, 7)} · L4224-L4232`,
        href: `${REWRITE_SOURCE}/batch-runner/step2_run_inference.py#L4224-L4232`,
      },
    ],
  }),
  note({
    ...journalCatalog['why-build-a-sandbox'],
    dek: '모델은 엑셀이나 발표 자료를 직접 만들지 못합니다. 파일을 만드는 코드를 써 주면 누군가 그 코드를 돌려야 합니다. 그 장소를 우리 서버, Azure, 직접 만든 작업 공간으로 바꿔 보면서 무엇이 나아졌고 무엇이 남았는지 적었습니다.',
    background: {
      paragraphs: [
        '이 프로젝트는 사람이 하던 일을 AI가 얼마나 해내는지 알아보려고, OpenAI가 공개한 업무 과제 220개(GDPval)를 여러 모델에게 시켜 보고 기록합니다. S&P 500 기업 500곳의 주가 지표를 엑셀로 정리하는 과제가 한 예입니다.',
        '모델이 쓴 파이썬 코드를 돌린 장소는 세 곳입니다. GitHub에서 빌려 쓰는 우리 서버, 마이크로소프트의 클라우드 Azure가 관리하는 환경, 우리가 직접 만든 작업 공간(샌드박스)입니다.',
        '2026년 2월 말부터 7월 중순까지의 실험 가운데 장소와 관계있는 것만 골랐습니다. 그중 2월과 3월의 실험은 GPT-5.2-chat으로 돌렸고, 코드가 오류 없이 끝나고 결과 파일이 나오면 성공으로 셌습니다. 5월과 7월의 실험은 GPT-5.4로 돌렸고, 모델이 자기 결과물에 스스로 매긴 점수(자체 점검)도 10점 만점에 5점 이상이어야 성공으로 셌습니다. 그래서 3월과 7월의 성공률은 바로 비교할 수 없고, 어느 쪽도 결과물이 좋다는 뜻은 아닙니다.',
      ],
      terms: [],
    },
    thesis: '같은 50개 과제가 샌드박스 없이는 23개, 샌드박스에서는 30개 성공했습니다. 하지만 전에 실패한 과제를 주로 골랐고 여러 조건이 함께 달라졌으며 한 번씩만 돌려서, 샌드박스 덕분이라고 잘라 말할 수는 없습니다.',
    thesisCitations: ['paired-analysis'],
    publishedAt: '2026-07-15',
    revisedAt: '2026-12-24',
    period: '2026년 2월~7월',
    readingMinutes: 12,
    readingStyle: 'reflective',
    metrics: [],
    hero: {
      kind: 'visual',
      variant: 'sandbox',
      alt: '모델이 쓴 코드를 돌린 세 장소를 비교한 그림. 우리 서버는 무엇을 깔지 정할 수 있지만 모델이 그 자리에서 고치지 못하고, Azure 환경은 모델이 고쳐 가며 돌릴 수 있지만 안을 볼 수 없고, 직접 만든 작업 공간은 도구와 결과 파일 검사를 갖췄지만 인터넷을 쓸 수 없고 시간이 더 걸립니다.',
      caption: '코드를 돌린 장소마다 좋은 점과 아쉬운 점이 있었습니다.',
    },
    sections: [
      {
        label: '출발',
        heading: '우리 서버에서 바로 돌리기로 했습니다',
        paragraphs: [
          '먼저 준비한 exp001과 exp002는 Azure가 관리하는 환경에서 돌리려던 실험입니다. 그런데 2월 25일에 우리 서버에서 바로 돌리는 방식으로 바꿨고, 다음 날의 exp003부터 이 방식을 썼습니다. 어떤 프로그램을 깔지 우리가 정할 수 있고, 코드가 멈추면 오류 기록이 남는다는 점이 좋았습니다.',
          '대신 준비도 모두 우리 몫이었습니다. 2월 27일의 exp004에서는 LibreOffice라는 문서 프로그램이 서버에 없어서 7개 과제가 멈췄습니다.',
          '지시문과 시간 한도, 다시 돌리는 횟수를 손본 뒤 3월 3일의 exp008에서는 220개 중 215개가 성공했습니다(97.7%). 끝내 실패한 5개 가운데 4개는 모델이 엑셀의 열 이름을 잘못 짐작한 경우였습니다. 모델이 코드를 한 번에 써서 넘기니 그 자리에서 고칠 수 없었고, 오류 내용을 알려 주며 두 번 더 돌려도 성공하지 못했습니다.',
        ],
        paragraphCitations: [
          ['azure-plan', 'server-start', 'run-server'],
          ['exp004-report'],
          ['config-folder', 'exp008-report', 'run-once-code'],
        ],
      },
      {
        label: '비교',
        heading: 'Azure 환경은 조금 더 성공했지만 더 느렸습니다',
        paragraphs: [
          '3월 4일의 exp010은 exp008의 설정에서 장소만 Azure로 바꾼 실험입니다. 219개가 성공해 4개 늘었습니다(99.5%). 대신 과제 하나에 걸린 시간은 평균 29.4초에서 39.1초로 길어졌습니다.',
          'Azure 환경에서는 모델이 코드를 돌려 보고, 오류가 나면 고쳐서 다시 돌릴 수 있습니다. exp008에서 열 이름 때문에 실패한 4개 가운데 3개가 여기서는 성공했으니 이 점이 도움이 됐을 수 있습니다. 다만 그 3개도 자체 점검에서는 4점, 4점, 2점으로 5점에 못 미쳤고, 하루 뒤 우리 서버에서 돌린 exp011에서도 모두 성공했습니다.',
          '하지만 4개 차이는 우연일 수도 있습니다. 두 실험은 한 번씩만 돌렸고, 우리 프로그램이 과제마다 자동으로 붙이는 안내문과 성공을 세는 기준도 달랐습니다. 우리 서버에서는 코드가 오류 없이 끝나야 성공이지만, Azure 쪽은 도중에 오류가 나도 성공으로 셌습니다. 성공한 219개 가운데 3개는 결과 파일이 하나도 없는데, 우리 프로그램이 파일을 꼭 요구하지 않는 과제라서 성공으로 남았습니다. 반대로 우리 서버에서 실패한 5개 가운데 1개는 모델이 아니라 우리 프로그램이 코드를 중간에 자른 탓으로 보입니다.',
          '5월부터 쓴 기준대로 모델이 스스로 5점 이상을 준 것만 세면 exp008이 168개, exp010이 147개로 순서가 뒤집힙니다. 그래서 어느 쪽이 낫다고 말하기는 어렵습니다.',
        ],
        paragraphCitations: [
          ['exp010-config', 'exp010-report'],
          ['runner-readme', 'exp010-report', 'exp011-report'],
          ['run-place-spec', 'code-interpreter-code', 'exp010-report', 'exp008-report'],
          ['exp008-report', 'exp010-report'],
        ],
      },
      {
        label: '이유',
        heading: '그런데도 직접 만들기로 한 이유',
        paragraphs: [
          'Azure 환경은 안을 들여다볼 수 없고, 어떤 프로그램을 깔아 둘지도 우리가 정하지 못합니다. 게다가 Azure를 거쳐 부르는 모델만 쓸 수 있어서, 다른 회사 모델은 같은 조건에 놓고 비교할 수도 없습니다.',
          '우리 서버에 도구를 더 깔아 봤지만 성공이 늘지는 않았습니다. 3월 5일의 exp011에서는 소리, 문서, 지도를 다루는 파이썬 도구 80개쯤을 더 깔았는데, 성공은 210개로 exp008보다 5개 적었습니다.',
          '3월 8일의 exp012에서는 소리를 듣는 다른 모델이 소리 파일을 먼저 듣고 글로 적어 주게 했습니다. 녹음, 영상 편집, 기사 작성 같은 과제 25개만 돌려 24개가 성공했는데, 듣는 모델이 없던 exp011에서는 같은 25개가 모두 성공했습니다. 다만 소리 파일이 딸린 과제는 4개뿐이고 실패한 1개에는 소리 파일이 없어서, 소리를 들려준 것이 도움이 됐는지는 알 수 없습니다.',
          '그래서 두 방식의 좋은 점을 합친 공간을 직접 만들기로 했습니다. 우리 서버처럼 무엇을 깔지 우리가 정하고, Azure 환경처럼 틀리면 고쳐 쓸 기회를 주는 공간입니다.',
        ],
        paragraphCitations: [
          ['run-place-spec', 'runner-readme'],
          ['exp011-config', 'exp011-report'],
          ['exp012-config', 'exp012-report', 'exp011-report', 'gdpval-tasks'],
          ['sandbox-readme'],
        ],
      },
      {
        label: '설계',
        heading: '과제마다 새로 열고 버리는 작업 공간',
        paragraphs: [
          '7월 초에 만든 샌드박스는 과제마다 새 공간을 열고, 끝나면 통째로 버립니다. LibreOffice, 소리와 영상을 다루는 프로그램, 이미지에서 글자를 읽는 프로그램을 미리 넣어 두었습니다. 모델이 쓴 코드가 바깥에 영향을 주지 못하게 인터넷은 끊었습니다.',
          '결과 파일이 나오면 프로그램이 먼저 열어 봅니다. 비어 있거나 열리지 않거나 요청한 종류가 아니면, 이유를 알려 주고 한 번 고쳐 쓰게 합니다. 코드를 쓰기 전에 모델을 돕는 단계도 세 가지 있습니다.',
        ],
        paragraphCitations: [
          ['sandbox-readme'],
          ['sandbox-readme', 'exp026-config'],
        ],
        points: [
          '필요한 도구 확인: 과제에 필요한 도구가 깔려 있는지 모델에게 알려 줍니다.',
          '도구 설명서: 소리, 영상, 문서, 이미지, 데이터 설명서 가운데 과제에 맞는 것을 붙여 줍니다.',
          '먼저 듣고 보기: 소리는 소리를 듣는 다른 모델이 먼저 듣습니다. 영상은 우리 프로그램이 영상마다 장면 8장을 뽑고, GPT-5.4가 그 장면을 먼저 봅니다. 알아낸 것은 글로 적어 과제에 붙입니다. 영상을 보는 단계는 이때 처음 넣었습니다.',
        ],
        callout: '본격적으로 돌리기 전인 7월 1일에 과제 6개로 시험했습니다. 영상을 합성하다가 메모리가 모자라 멈춘 과제가 있어서 한도를 5GB에서 8GB로 늘렸습니다. 영상을 보는 단계는 필요한 도구가 없어 한 번도 돌지 않았으니, 도움이 되는지는 이 시험으로 알 수 없습니다.',
        calloutCitations: ['smoke-test', 'exp026-config'],
      },
      {
        label: '결과',
        heading: '200개가 성공했지만 100개 넘게 다시 돌려야 했습니다',
        paragraphs: [
          '7월 10일부터 13일까지 220개 과제를 모두 샌드박스에서 돌려 200개가 성공했습니다(exp026, 90.9%). 실험이 길어 여러 번 나눠 돌리면서 실패한 과제를 그때마다 다시 돌렸고, 이렇게 다시 돌린 과제가 적어도 105개입니다. 7월 13일에는 샌드박스가 임시 파일을 지우지 못하던 오류도 고쳤습니다. 끝내 성공하지 못한 20개는 실행 오류가 6개, 자체 점검에서 떨어진 것이 14개입니다.',
          '3월의 97.7%보다 낮지만 샌드박스가 더 나쁘다는 뜻은 아닙니다. 모델이 다르고, 3월의 규칙이라면 점검에서 떨어진 14개도 성공으로 셌을 것입니다.',
          '그래서 7월 14일에 과제 50개를 샌드박스 없이 돌려 비교했습니다(exp027). 모델은 같은 GPT-5.4이고, 얼마나 오래 생각하게 할지도 둘 다 기본값입니다. 과제는 5월의 exp025나 7월의 exp026에서 성공하지 못한 42개에, 두 번 다 성공한 8개를 더해 골랐습니다.',
          '샌드박스 쪽이 7개 더 성공했고, 줄어든 것은 실행 오류였습니다. 대신 둘 다 성공한 19개 과제에 평균 84.8초가 걸려, 65.7초인 샌드박스 없는 쪽보다 느렸습니다. 모델이 스스로 매긴 점수는 비슷했습니다.',
          '그래도 샌드박스 덕분이라고 잘라 말할 수는 없습니다. 전에 실패한 과제를 주로 골랐으니 220개 전체에서도 같은 차이가 난다고 볼 수 없습니다. 작업 공간, 도구 설명서, 고쳐 쓰기, 지시문이 한꺼번에 달라졌고 다시 돌린 횟수도 exp026이 더 많아서, 무엇이 도움이 됐는지도 알 수 없습니다. 각각 한 번씩만 돌려서 우연이 얼마나 섞였는지도 모릅니다.',
          '결과물의 질도 아직 모릅니다. 2026년 12월 현재 이 글에 나온 실험 가운데 다른 모델이 채점표로 따로 채점한 것은 exp003뿐입니다.',
        ],
        paragraphCitations: [
          ['exp026-report', 'exp026-self-report', 'sandbox-fix'],
          ['success-rule', 'exp008-report'],
          ['paired-analysis', 'exp027-plan'],
          ['paired-analysis', 'exp027-report'],
          ['paired-analysis', 'exp027-plan'],
          ['grade-list'],
        ],
      },
      {
        label: '한계',
        heading: '작업 공간을 만들고도 남은 문제',
        paragraphs: [
          '우리가 인터넷을 끊어 두었으니, 자료를 찾아야 하는 과제는 모델이 제대로 풀 방법이 없었습니다. 공개 매물 사이트에서 쇼핑센터를 찾는 과제에서는 실제 매물을 가져오지 못했고, S&P 500 과제에서는 시장 자료 대신 임시로 만든 값을 넣었습니다. 우리 서버에서도 사정은 비슷했습니다. 서버의 인터넷은 끊지 않았지만, 우리 프로그램이 모든 과제에 붙이는 기본 안내에 인터넷에 접속하지 말라고 적혀 있었습니다. 샌드박스에서 실패한 이런 과제 11개 가운데 9개는 서버에서도 두 번 다 실패했습니다.',
          '코드 오류도 남았습니다. 실행 오류 6개 가운데 3개는 소프트웨어 개발 과제에서 코드의 따옴표가 닫히지 않은 채 끝난 경우였습니다. 우리 프로그램이 모델의 답에서 코드를 꺼내다가 중간에 자른 것으로 보입니다. 2월에 돌린 실험의 기록에는 이 가운데 한 과제의 잘려 나간 뒷부분이 남아 있습니다. 오류를 알려 주고 한 번 고쳐 쓰게 했지만 이 3개는 그래도 멈췄습니다. exp026이 끝난 뒤인 7월 15일부터는 샌드박스가 코드를 돌리기 전에 문법부터 검사합니다. 하지만 코드를 꺼내는 방식은 2026년 12월 현재도 그대로라서, 같은 오류가 또 날 수 있습니다.',
          '어느 장소가 더 나은지도 아직 답이 없습니다. 9월에 과제 5개로 장소만 바꿔 비교하려 했지만, Azure가 우리 요청을 모두 거절해서 Azure 쪽 결과를 얻지 못했습니다. 그래도 샌드박스에서는 어떤 도구가 깔려 있고 인터넷이 되는지가 정해져 있어서, 나중에 같은 조건으로 다시 돌려 볼 수 있습니다.',
        ],
        paragraphCitations: [
          ['sandbox-readme', 'exp026-report', 'gdpval-tasks', 'run-place-spec', 'server-guidance', 'exp025-report', 'exp027-report'],
          ['exp026-report', 'code-extraction', 'exp003-first-results', 'exp026-config', 'syntax-check'],
          ['run-place-spec', 'sandbox-readme'],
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
        id: 'azure-plan',
        label: 'exp001 설정 파일',
        detail: '2월 24일에 만든 설정입니다. 97번째 줄에 Azure의 코드 인터프리터에서 돌린다고 적혀 있습니다.',
        source: 'exp001_GPT52Chat_baseline.yaml · L10, L97',
        href: `${REPO}/batch-runner/experiments/exp001_GPT52Chat_baseline.yaml#L97`,
      },
      {
        id: 'server-start',
        label: '우리 서버에서 돌리는 실험을 더한 기록',
        detail: '2월 25일에 exp003과 exp004의 설정을 처음 넣은 변경입니다.',
        source: '86531b0 · 2026-02-25',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/86531b076c5e9dd336615b22c268c32309b6f54e',
      },
      {
        id: 'run-server',
        label: '실행 설정 파일',
        detail: 'exp008을 돌릴 때의 설정입니다. GitHub가 빌려주는 서버(ubuntu-latest)에서 돌리도록 적은 줄이 있습니다.',
        source: 'batch-run.yml@ee757e3 · L31',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/ee757e376a895b09e20deef4d7b8d47e06dc8874/.github/workflows/batch-run.yml#L31',
      },
      {
        id: 'exp004-report',
        label: 'exp004 보고서',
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
        id: 'exp008-report',
        label: 'exp008 보고서',
        detail: '우리 서버에서 바로 돌린 결과입니다. 과제별 자체 점검 점수와, 끝내 실패한 5개의 이유가 있습니다.',
        href: `${REPO}/batch-runner/results/exp008_GPT52Chat_resume2_elicit_v2/report/report.md`,
      },
      {
        id: 'run-once-code',
        label: '서버에서 바로 돌리는 프로그램',
        detail: 'exp008을 돌릴 때의 코드입니다. 모델의 답을 한 번 받아 코드를 꺼내고, 임시 폴더에서 한 번 돌립니다. 오류가 나면 실패로 적고 오류 내용을 남깁니다.',
        source: 'subprocess_runner.py@ee757e3',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/ee757e376a895b09e20deef4d7b8d47e06dc8874/batch-runner/core/subprocess_runner.py',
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
        label: 'exp010 보고서',
        detail: '같은 설정을 Azure의 코드 인터프리터에서 돌린 결과입니다. 과제별 자체 점검 점수도 있습니다.',
        href: `${REPO}/batch-runner/results/exp010_GPT52Chat_resume2_elicit_v2/report/report.md`,
      },
      {
        id: 'runner-readme',
        label: '실행 방식 설명서',
        detail: '코드 인터프리터에서는 모델이 오류를 고쳐 다시 돌릴 수 있다는 것과, Azure를 거쳐 부르는 모델만 쓸 수 있다는 것이 적혀 있습니다.',
        source: 'batch-runner/README_KR.md · L278-L320',
        href: `${REPO}/batch-runner/README_KR.md?plain=1#L278-L320`,
      },
      {
        id: 'exp011-report',
        label: 'exp011 보고서',
        detail: '도구를 더 깔고 돌린 결과입니다. 220개 중 210개가 성공했고, 정보 산업(Information) 과제 25개는 모두 성공했습니다.',
        href: `${REPO}/batch-runner/results/exp011_GPT52Chat_domain_packages/report/report.md`,
      },
      {
        id: 'run-place-spec',
        label: '실행 장소를 비교한 9월 실험의 설계 문서',
        detail: 'Azure 환경은 안을 볼 수도, 무엇을 깔지 정할 수도 없다는 것과, 실행 방식마다 기본 안내문이 서로 달랐다는 것이 적혀 있습니다. 샌드박스에서는 인터넷 연결이 막히지만 우리 서버에서는 될 수 있다는 것은 164번째 줄에 있습니다. 9월의 시험이 결론 없이 끝났다는 것은 맨 위의 Status에 있습니다.',
        source: 'EXP030-032_SPECIFICATION.md · L5, L52, L103-L112, L164',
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
        id: 'exp012-config',
        label: 'exp012 설정 파일',
        detail: '소리 파일이 있는 과제에서는 소리를 듣는 모델이 먼저 듣도록 한 설정이 있습니다.',
        href: `${REPO}/batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml`,
      },
      {
        id: 'exp012-report',
        label: 'exp012 보고서',
        detail: '소리를 듣는 모델을 더해 정보 산업 과제 25개를 돌린 결과입니다. 24개가 성공했습니다.',
        href: `${REPO}/batch-runner/results/exp012_GPT52Chat_audio_multiagent/report/report.md`,
      },
      {
        id: 'gdpval-tasks',
        label: 'GDPval 공개 과제 모음',
        detail: '220개 과제의 원문과 참고 파일이 있습니다. S&P 500 엑셀은 과제 번호 8079e27d, 쇼핑센터 찾기는 0818571f로 찾을 수 있습니다. 소리 파일이 딸린 과제는 ff85ee58, 38889c3b, 4b894ae3, 75401f7c 네 개입니다. exp012에서 실패한 c94452e4에는 PDF와 PSD 파일만 있습니다.',
        href: 'https://huggingface.co/datasets/openai/gdpval',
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
        detail: '새로 더한 세 가지와 메모리 8GB 설정, 결과가 잘못되면 한 번 고쳐 쓰게 하는 설정(repair)이 있습니다. 파일에 low라고 적힌 값은 모델이 얼마나 오래 생각할지 정하는 설정인데, 실제로는 모델에 전달되지 않았습니다. 이 문제는 7월 14일에 찾아 고쳤습니다.',
        source: 'exp026_sandbox_skills_multimodal.yaml · L15-L24, L189-L197, L266-L268',
        href: `${REPO}/batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml#L15-L24`,
      },
      {
        id: 'smoke-test',
        label: '과제 6개로 먼저 시험한 기록',
        detail: '6개 과제의 통과 여부, 영상 과제가 왜 멈췄는지, 영상을 보는 단계가 돌지 않았다는 사실이 적혀 있습니다.',
        href: `${REPO}/tasks/0701_wednesday/sandbox_ab_smoke_pr57.md`,
      },
      {
        id: 'exp026-report',
        label: 'exp026 보고서',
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
        id: 'sandbox-fix',
        label: '샌드박스 오류를 고치고 이어 돌리는 한도를 늘린 기록',
        detail: 'exp026을 돌리던 7월 13일의 변경입니다. 샌드박스의 임시 파일을 지우지 못하던 오류를 고쳤고, 실험을 나눠 이어 돌릴 수 있는 횟수를 5에서 10으로 늘렸습니다.',
        source: '8d5631b · 2026-07-13',
        href: `${RUNTIME_COMMIT}/8d5631bd4a0497ecf15c4d7cf2aabad69206fb86`,
      },
      {
        id: 'success-rule',
        label: '성공을 세는 규칙을 고친 기록',
        detail: '자체 점검에서 떨어진 과제를 성공으로 두지 않고 따로 적게 한 변경입니다. 이 앞뒤의 실험은 같은 기준으로 비교할 수 없다고 적혀 있습니다.',
        source: '4ba399f · 2026-05-17',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/4ba399f9f9528ab355b2c8fc6d703aa14b310414',
      },
      {
        id: 'exp027-plan',
        label: 'exp027 계획 문서',
        detail: '과제 50개를 어떻게 골랐는지, 샌드박스 없이 돌릴 때 무엇이 빠지고 지시문이 어떻게 달랐는지 적혀 있습니다. 모델이 얼마나 오래 생각할지가 두 실험 모두 기본값인 까닭도 있습니다.',
        source: 'EXP027_SUBPROCESS_BRIDGE50.md · L11-L21, L23-L33, L51-L63',
        href: `${REPO}/tasks/0714_tuesday/EXP027_SUBPROCESS_BRIDGE50.md?plain=1#L11-L63`,
      },
      {
        id: 'exp027-report',
        label: 'exp027 보고서',
        detail: '샌드박스 없이 50개 과제를 돌린 결과입니다.',
        href: `${REPO}/batch-runner/results/exp027_GPT54_default_subprocess_bridge50/report/report.md`,
      },
      {
        id: 'grade-list',
        label: '따로 채점한 결과를 모아 둔 폴더',
        detail: '대부분의 파일 이름이 채점한 실험의 번호로 시작합니다. 이 글에 나온 실험 가운데 여기에 있는 것은 exp003뿐입니다. 안쪽 폴더에 있는 exp026c는 비용 기록을 시험하려고 과제 하나만 돌린 다른 실험입니다.',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/main/data/grades',
      },
      {
        id: 'server-guidance',
        label: '우리 서버에서 돌릴 때 모든 과제에 붙이는 기본 안내',
        detail: '5월의 exp025를 돌릴 때의 안내문입니다. 41번째 줄에 인터넷에 접속하지 말라는 말(Do NOT use any external APIs or network requests)이 있습니다. 7월의 exp027에서도 같은 안내문을 썼습니다.',
        source: 'subprocess_occupation_codegen.yaml@6e00015 · L41',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/6e0001503ad4f3760c007dc1981d3bdc53dd785d/batch-runner/prompts/subprocess_occupation_codegen.yaml#L41',
      },
      {
        id: 'exp025-report',
        label: 'exp025 보고서',
        detail: '5월에 샌드박스 없이 우리 서버에서 220개를 돌린 결과입니다. 샌드박스에서 실패한 과제가 그때는 어땠는지 과제별 표에서 볼 수 있습니다.',
        href: `${REPO}/batch-runner/results/exp025_GPT54_high_postfix/report/report.md`,
      },
      {
        id: 'code-extraction',
        label: '모델의 답에서 코드를 꺼내는 부분',
        detail: 'exp026을 돌릴 때의 코드이고, 샌드박스도 같은 것을 씁니다. 답에서 코드가 시작하는 곳부터 처음 나오는 ``` 표시까지만 꺼내기 때문에, 코드 안에 같은 표시가 들어 있으면 거기서 잘립니다. 2026년 12월에도 이 부분은 그대로입니다.',
        source: 'subprocess_runner.py@8d5631b · L42-L67',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/8d5631bd4a0497ecf15c4d7cf2aabad69206fb86/batch-runner/core/subprocess_runner.py#L42-L67',
      },
      {
        id: 'exp003-first-results',
        label: 'exp003의 처음 결과 파일',
        detail: '과제 854f3814의 deliverable_text에 코드를 꺼내고 남은 글이 있습니다. 코드의 뒷부분이 파일을 저장하는 줄까지 이어집니다.',
        source: 'exp003_GPT52Chat_baseline_runner_exec.json@fa8e992 · L7091-L7099',
        href: `${EXP003_FIRST_RESULTS}#L7091-L7099`,
      },
      {
        id: 'syntax-check',
        label: '돌리기 전에 문법을 검사하게 한 기록',
        detail: '문법이 틀린 코드는 돌리지 않고, 틀린 곳을 알려 줘 고쳐 쓰게 하는 변경입니다.',
        source: 'aa6c35c · 2026-07-15',
        href: 'https://github.com/hyeonsangjeon/gdpval-realworks/commit/aa6c35c985c3bdb11cf98f4e0c4a4747968d9f8c',
      },
    ],
  }),
]

export const journalArticles: JournalArticle[] = notes

/** One Korean note by its slug, with its exact shape. */
export type KoreanNote<Slug extends NoteSlug> = Slug extends OwnSlug ? OwnFiles[Slug] : Extract<(typeof notes)[number], { slug: Slug }>

/**
 * What the list page says under each note's title: the answer in one or two
 * sentences, then its most important limit in one. Keyed by the catalog, so a
 * note added there without a card here fails `tsc`.
 */
export const noteCards: Record<JournalSlug, { answer: string; limit: string }> = {
  'when-more-prompt-is-less': {
    answer: '논문에 실린 긴 지시문을 붙이자 실패한 과제가 9개에서 20개로 늘었습니다.',
    limit: '긴 지시문으로 만든 결과물은 따로 채점하지 않아서, 더 좋아졌는지는 모릅니다.',
  },
  '360-minute-experiment': {
    answer: '5월에 한 실험이 시간 한도에 걸려 꺼졌습니다. 원인을 고친 뒤에는 두 실험이 220개를 끝까지 돌았습니다.',
    limit: '끝까지 돌았어도 5월 실험의 39개, 7월 실험의 20개는 성공하지 못했습니다.',
  },
  'honest-pipeline-lower-score': {
    answer: '같은 설정으로 다시 돌리자 성공이 211개에서 181개로 줄었습니다. 그사이 성공을 세는 규칙도 엄격해졌습니다.',
    limit: '이 숫자만으로 모델이 나빠졌다고 말할 수는 없습니다.',
  },
  'from-audio-to-multimodal-sandbox': {
    answer: '다른 모델이 먼저 듣고 글로 적어 주게 했지만 성공한 과제는 늘지 않았습니다.',
    limit: '소리 파일이 딸린 과제가 4개뿐이고 결과물을 따로 채점하지도 않아서, 도움이 됐는지는 아직 모릅니다.',
  },
  'what-does-success-mean': {
    answer: '결과 파일 두 개를 직접 열어 봤습니다. 성공이라는 기록만 보고 결과물을 넘길 수는 없었습니다.',
    limit: '220개 가운데 두 개만 열어 봤으니 나머지가 어떤지는 모릅니다.',
  },
  'why-build-a-sandbox': {
    answer: '같은 과제 50개를 돌려 보니 직접 만든 작업 공간에서는 30개, 그 공간 없이는 23개가 성공했습니다.',
    limit: '전에 실패한 과제를 주로 골랐고 여러 조건이 함께 달라져서, 무엇 덕분인지는 모릅니다.',
  },
}

const groups = [
  {
    id: 'prompt-strategy',
    question: '점검하라는 긴 지시문을 주면 일을 더 잘할까?',
    experiments: ['exp003', 'exp004', 'exp005'],
    finding: '성공한 과제는 오히려 220개 중 211개에서 200개로 줄었습니다. 지시문이 서버에 없는 프로그램을 쓰라고 했고, 모델이 답 끝에 따로 적어야 할 숫자를 코드에 섞어 적어서 멈춘 과제가 많았습니다.',
    caveat: '긴 지시문으로 만든 결과물은 따로 채점하지 않아서, 더 좋아졌는지는 모릅니다.',
    articleSlug: 'when-more-prompt-is-less',
    state: 'finding',
  },
  {
    id: 'subprocess-reliability',
    question: '지시문과 실행 설정을 손보면 실패가 줄어들까?',
    experiments: ['exp006', 'exp007', 'exp008', 'exp009'],
    finding: '실패한 과제가 17개, 11개, 5개로 줄어 exp008에서는 220개 중 215개, 97.7%가 성공했습니다. 지시문을 짧게 줄인 exp009에서는 13개로 다시 늘었습니다.',
    caveat: '실험마다 다른 것을 바꿨고 한 번씩만 돌려서, 무엇이 얼마나 도움이 됐는지는 모릅니다.',
    articleSlug: 'when-more-prompt-is-less',
    state: 'finding',
  },
  {
    id: 'execution-mode',
    question: '모델이 쓴 코드를 어디서 돌려야 더 많이 성공할까?',
    experiments: ['exp008', 'exp010'],
    finding: 'Azure 환경의 성공률이 99.5%로, 우리 서버의 97.7%보다 1.8%포인트 높았습니다. 대신 과제 하나에 평균 9.7초쯤 더 걸렸습니다.',
    caveat: '성공을 세는 기준이 서로 달랐습니다. 모델이 스스로 5점 이상을 준 것만 세면 우리 서버가 168개, Azure 환경이 147개로 뒤집힙니다.',
    articleSlug: 'why-build-a-sandbox',
    state: 'caution',
  },
  {
    id: 'domain-perception',
    question: 'AI가 소리를 듣고 영상을 볼 수 있게 해 주면, 음악이나 영상 과제를 더 잘할까?',
    experiments: ['exp011', 'exp012', 'exp026'],
    finding: '아직 모릅니다. 녹음, 영상 편집, 기사 작성 같은 과제 25개에서 성공은 25개, 24개, 23개로 늘지 않았습니다.',
    caveat: '마지막 exp026은 앞의 두 실험과 모델도, 성공을 세는 기준도 달랐습니다. 소리 파일이 딸린 과제도 4개뿐이었습니다.',
    articleSlug: 'from-audio-to-multimodal-sandbox',
    state: 'open',
  },
  {
    id: 'reasoning-effort',
    question: '더 오래 생각하게 하면 결과가 좋아질까?',
    experiments: ['exp013~exp024'],
    finding: '이 실험들로는 알 수 없습니다. GPT-5.4, GPT-5.2-chat, GPT-5.4-mini마다 얼마나 오래 생각할지를 네 가지로 설정했지만, 그 설정이 모델에 전달되지 않아 결과가 남은 10개가 모두 기본값으로 돌았습니다.',
    caveat: '나머지 exp015와 exp016은 결과가 남아 있지 않습니다. 답을 얻으려면 다시 돌리고 결과물도 채점해야 합니다.',
    articleSlug: 'does-more-thinking-help',
    state: 'open',
  },
  {
    id: 'integrity-boundary',
    question: '성공률이 떨어졌다면 모델이 나빠진 걸까?',
    experiments: ['exp013', 'exp025'],
    finding: '그렇게 말할 수 없습니다. 같은 설정으로 다시 돌리자 95.9%에서 82.3%로 떨어졌지만, 3월의 성공 211개에는 모델이 스스로 5점 미만을 줘서 5월부터는 성공으로 세지 않는 과제가 47개 들어 있었습니다.',
    caveat: '실행한 프로그램과 모델의 정확한 버전을 적어 두지 않아서, 얼마만큼이 기준 때문인지는 계산할 수 없습니다.',
    articleSlug: 'honest-pipeline-lower-score',
    state: 'caution',
  },
  {
    id: 'sandbox-transition',
    question: '작업 공간(샌드박스)을 따로 만들어 주면 더 많이 성공할까?',
    experiments: ['exp025', 'exp026', 'exp027'],
    finding: '같은 50개 과제가 샌드박스 없이는 23개, 샌드박스에서는 30개 성공했습니다.',
    caveat: '전에 실패한 과제를 주로 골랐고 여러 조건이 함께 달라져서, 무엇 덕분인지는 모릅니다. 샌드박스에서도 220개 가운데 적어도 105개를 다시 돌려야 했고, 결과물은 따로 채점하지 않았습니다.',
    articleSlug: 'why-build-a-sandbox',
    state: 'caution',
  },
] as const satisfies ExperimentGroup[]

export const experimentGroups: ExperimentGroup[] = groups

export type ExperimentGroupId = (typeof groups)[number]['id']

const events = [
  {
    id: 'our-server-first',
    date: '2026-02-25',
    title: 'Azure 환경 대신 우리 서버에서 비교하기로 함',
    description: '짧은 지시문과 점검하라는 긴 지시문을 비교하는 실험입니다. Azure가 관리하는 환경에서 하려다가(exp001, exp002) GitHub에서 빌려 쓰는 우리 서버에서 바로 돌리는 방식으로 바꿨습니다. 다음 날부터 차례로 돌린 결과, 긴 지시문(exp004)의 성공이 짧은 지시문(exp003)보다 11개 적었습니다.',
    experiments: ['exp003', 'exp004'],
    articleSlugs: ['when-more-prompt-is-less', 'why-build-a-sandbox'],
    kind: 'decision',
  },
  {
    id: 'server-and-azure',
    date: '2026-03-05',
    title: '우리 서버와 Azure 환경을 같은 설정으로 비교',
    description: '3월 3일에 우리 서버에서 돌린 exp008과 4일에 Azure 환경에서 돌린 exp010을 비교했습니다. 과제 하나에 걸린 시간은 exp008이 평균 29.4초, exp010이 39.1초였습니다. 성공은 exp010이 220개 중 219개로 4개 더 많았지만, 성공을 세는 기준이 서로 달랐습니다.',
    experiments: ['exp008', 'exp010'],
    articleSlugs: ['why-build-a-sandbox', '360-minute-experiment'],
    kind: 'experiment',
  },
  {
    id: 'reasoning-plan',
    date: '2026-03-24',
    title: '더 오래 생각하면 나아지는지 보는 실험 12개를 계획',
    description: 'GPT-5.4, GPT-5.2-chat, GPT-5.4-mini마다 얼마나 오래 생각할지(추론 강도)를 네 가지로 정했습니다. 그런데 이 설정이 모델에 전달되지 않았다는 것을 7월 14일에야 알았습니다. 결과가 남은 것은 10개인데, 이 실험들로는 더 오래 생각하면 나아지는지 알 수 없습니다. exp015와 exp016은 결과가 남아 있지 않습니다.',
    experiments: ['exp013~exp024'],
    articleSlugs: ['does-more-thinking-help'],
    kind: 'experiment',
  },
  {
    id: 'three-silent-faults',
    date: '2026-05-17',
    title: '오류 메시지 없이 결과를 틀리게 만들던 문제 세 가지를 고침',
    description: '모델이 스스로 매긴 점수가 기준에 못 미친 과제도 성공으로 적히고 있었습니다. 그래서 그 전 실험의 성공 수에는 이런 과제가 들어 있습니다. 과제에 딸린 참고 파일의 목록이 실행되는 코드에 들어가지 않는 문제와, Anthropic 모델의 답을 잘못 읽을 수 있는 문제도 고쳤습니다. 그때까지 결과가 남은 실험은 모두 GPT 모델이라 마지막 문제의 영향은 없었습니다.',
    experiments: ['exp013', 'exp025'],
    articleSlugs: ['honest-pipeline-lower-score'],
    kind: 'incident',
  },
  {
    id: 'run-cut-off',
    date: '2026-05-18',
    title: '다시 돌리던 실행이 약 330분에 강제로 끊김',
    description: 'exp025에서 실패한 과제를 다시 돌리다가 시간 한도에 걸려, 처음부터 다시 돌려야 했습니다. 한도 전에 멈추고 다음 실행에 넘기는 기능은 3월 5일부터 있었지만, 실패한 과제를 다시 돌리는 동안에는 시간을 재지 않았습니다. 이틀 뒤 이 단계에서도 시간을 재도록 고쳤습니다.',
    experiments: ['exp025'],
    articleSlugs: ['360-minute-experiment'],
    kind: 'incident',
  },
  {
    id: 'exp025-again',
    date: '2026-05-20',
    title: '고친 프로그램으로 exp025를 처음부터 다시 돌림',
    description: 'GPT-5.4로 3월의 exp013과 똑같은 설정을 다시 돌린 실험입니다. 성공률은 95.9%에서 82.3%로 떨어졌습니다. 그사이 성공을 세는 규칙도 엄격해져서, 모델이 나빠졌다고 말할 수는 없습니다.',
    experiments: ['exp013', 'exp025'],
    articleSlugs: ['honest-pipeline-lower-score'],
    kind: 'experiment',
  },
  {
    id: 'sandbox-starts',
    date: '2026-07-10',
    title: '직접 만든 작업 공간(샌드박스)에서 220개 과제를 돌리기 시작',
    description: '필요한 도구를 미리 넣어 둔 공간에서 GPT-5.4로 exp026을 시작했습니다. 과제에 맞는 도구 설명서를 붙여 주고, 과제를 풀기 전에 소리는 소리를 듣는 모델이 듣고 영상은 GPT-5.4가 본 뒤, 그 내용을 글로 적어 넘기게 했습니다.',
    experiments: ['exp026'],
    articleSlugs: ['why-build-a-sandbox', 'from-audio-to-multimodal-sandbox'],
    kind: 'experiment',
  },
  {
    id: 'exp026-ends',
    date: '2026-07-13',
    title: 'exp026이 끝남: 220개 중 200개, 90.9%가 성공',
    description: '실험이 길어 여러 번 나눠 돌렸고, 그때마다 실패한 과제를 다시 돌렸습니다. 다시 돌린 과제는 적어도 105개입니다. 끝내 성공하지 못한 20개 가운데 6개는 실행 오류이고 14개는 모델이 스스로 매긴 점수가 기준에 못 미쳤습니다. 이 점수의 평균은 6.24점(10점 만점)이었습니다.',
    experiments: ['exp026'],
    articleSlugs: ['360-minute-experiment', 'what-does-success-mean', 'why-build-a-sandbox'],
    kind: 'experiment',
  },
  {
    id: 'reasoning-fix',
    date: '2026-07-14',
    title: '얼마나 오래 생각할지 정한 설정이 모델에 전달되지 않던 문제를 고침',
    description: '설정 파일에는 적혀 있었지만, 과제를 준비하는 단계에서 이 값(추론 강도)이 빠졌습니다. 3월의 exp013부터 7월의 exp026까지 결과가 남은 실험 12개를 돌린 프로그램을 하나씩 확인해 보니 모두 그랬습니다. 설정을 어떻게 적었든 모델은 기본값대로 생각하고 답했습니다.',
    experiments: ['exp013~exp026'],
    articleSlugs: ['does-more-thinking-help'],
    kind: 'incident',
  },
  {
    id: 'fifty-without-sandbox',
    date: '2026-07-14',
    title: '샌드박스가 도움이 됐는지 보려고 50개를 샌드박스 없이 돌림',
    description: '같은 50개 과제에서 샌드박스를 쓴 exp026은 30개, 쓰지 않은 exp027은 23개가 성공했습니다. 여러 조건이 함께 달라서 무엇 덕분인지는 알 수 없습니다. 추론 강도 문제를 고친 뒤에 돌렸지만, exp026과 맞추려고 일부러 기본값을 썼습니다.',
    experiments: ['exp026', 'exp027'],
    articleSlugs: ['why-build-a-sandbox'],
    kind: 'experiment',
  },
] as const satisfies TimelineEvent[]

export const timelineEvents: TimelineEvent[] = events

export type TimelineEventId = (typeof events)[number]['id']

export function getJournalArticlesForExperiment(experimentId: string | undefined) {
  if (!experimentId) return []
  return journalArticles.filter((article) => article.relatedExperiments.includes(experimentId))
}