import type { RepositoryId } from './repositories'

export type JournalLens = 'experiment' | 'engineering' | 'task' | 'domain'

/** The three parts of the list page. The order of the notes within a part is the order of the catalog below. */
export const NOTE_TOPICS = ['work', 'trust', 'cost'] as const
export type NoteTopic = (typeof NOTE_TOPICS)[number]

export interface JournalLink {
  slug: string
  title: string
  lens: JournalLens
  topic: NoteTopic
  /** Experiments with a page on this site. A note about other records has none. */
  relatedExperiments: string[]
  /** The public repositories that hold the records of a note whose runs have no page here. */
  repositories?: RepositoryId[]
  /** What to read next, the first two of these that are there. Without it: the notes that share an experiment. */
  readNext?: string[]
}

export const lensLabels: Record<JournalLens, string> = {
  experiment: '실험 돌아보기',
  engineering: '만드는 과정',
  task: '결과물 열어 보기',
  domain: '업무 분야 이야기',
}

/** `as const`, so that each note keeps its own slug in its type and a translation can be checked against it. */
export const journalCatalog = {
  'when-more-prompt-is-less': {
    slug: 'when-more-prompt-is-less',
    title: '지시문을 더 자세히 쓰면 AI가 일을 더 잘할까',
    lens: 'experiment',
    topic: 'work',
    relatedExperiments: ['exp003', 'exp004', 'exp005'],
  },
  '360-minute-experiment': {
    slug: '360-minute-experiment',
    title: '업무 220개를 시간 한도 안에서 끝까지 돌리기',
    lens: 'engineering',
    topic: 'work',
    relatedExperiments: ['exp008', 'exp010', 'exp025', 'exp026'],
    readNext: ['when-an-ai-never-finishes', 'honest-pipeline-lower-score'],
  },
  'honest-pipeline-lower-score': {
    slug: 'honest-pipeline-lower-score',
    title: '성공으로 기록됐지만 정말 성공이었을까',
    lens: 'experiment',
    topic: 'trust',
    relatedExperiments: ['exp013', 'exp014', 'exp025'],
    readNext: ['what-does-success-mean', 'does-more-thinking-help'],
  },
  'from-audio-to-multimodal-sandbox': {
    slug: 'from-audio-to-multimodal-sandbox',
    title: 'AI가 오디오 파일을 듣지 못했을 때',
    lens: 'domain',
    topic: 'work',
    relatedExperiments: ['exp011', 'exp012', 'exp026'],
  },
  'what-does-success-mean': {
    slug: 'what-does-success-mean',
    title: '성공률 90.9%는 실제 업무 성공을 뜻하는가',
    lens: 'task',
    topic: 'trust',
    relatedExperiments: ['exp026'],
    readNext: ['how-far-to-trust-an-ai-grade', 'what-the-checker-saw'],
  },
  'why-build-a-sandbox': {
    slug: 'why-build-a-sandbox',
    title: 'AI가 일할 작업 공간을 직접 만든 이유',
    lens: 'experiment',
    topic: 'work',
    relatedExperiments: ['exp003', 'exp008', 'exp010', 'exp011', 'exp012', 'exp025', 'exp026', 'exp027'],
  },
  'how-far-to-trust-an-ai-grade': {
    slug: 'how-far-to-trust-an-ai-grade',
    title: 'AI가 매긴 점수를 어디까지 믿어도 될까',
    lens: 'experiment',
    topic: 'trust',
    relatedExperiments: ['exp003', 'exp035', 'exp042'],
    readNext: ['what-the-checker-saw', 'what-does-success-mean', 'honest-pipeline-lower-score'],
  },
  'what-the-checker-saw': {
    slug: 'what-the-checker-saw',
    title: '만점을 준 AI는 파일을 얼마나 봤을까',
    lens: 'task',
    topic: 'trust',
    relatedExperiments: ['exp042'],
    readNext: ['how-far-to-trust-an-ai-grade', 'what-does-success-mean'],
  },
  'does-more-thinking-help': {
    slug: 'does-more-thinking-help',
    title: 'AI를 더 오래 생각하게 하면 돈값을 할까',
    lens: 'experiment',
    topic: 'cost',
    relatedExperiments: ['exp017', 'exp018', 'exp019', 'exp020'],
    repositories: ['when-reasoning-pays-off', 'tune-shrink-serve'],
    readNext: ['when-an-ai-never-finishes', 'is-your-own-gpu-cheaper'],
  },
  'when-an-ai-never-finishes': {
    slug: 'when-an-ai-never-finishes',
    title: 'AI가 끝내지 못한 일에 드는 돈',
    lens: 'experiment',
    topic: 'cost',
    relatedExperiments: [],
    repositories: ['when-reasoning-pays-off', 'prompt-compression-billing-bench'],
    readNext: ['does-more-thinking-help', '360-minute-experiment'],
  },
  'is-your-own-gpu-cheaper': {
    slug: 'is-your-own-gpu-cheaper',
    title: '작은 모델을 직접 돌리면 더 쌀까',
    lens: 'engineering',
    topic: 'cost',
    relatedExperiments: [],
    repositories: ['tune-shrink-serve'],
    readNext: ['does-more-thinking-help', 'how-far-to-trust-an-ai-grade'],
  },
} as const satisfies Record<string, JournalLink>

export type NoteSlug = keyof typeof journalCatalog
export const isNoteSlug = (slug: string | undefined): slug is NoteSlug => slug !== undefined && Object.keys(journalCatalog).includes(slug)

const journalLinks: JournalLink[] = Object.values(journalCatalog)

const PUBLIC_EXPERIMENT_URLS: Record<string, string> = {
  exp026: 'https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp026',
}

export function getExperimentHref(experimentId: string) {
  return PUBLIC_EXPERIMENT_URLS[experimentId] ?? `/experiments/${experimentId}`
}

export function isExternalExperimentHref(href: string) {
  return href.startsWith('http')
}

export function getJournalLinksForExperiment(experimentId: string | undefined) {
  if (!experimentId) return []
  return journalLinks.filter((article) => article.relatedExperiments.includes(experimentId))
}