export type JournalLens = 'experiment' | 'engineering' | 'task' | 'domain'

export interface JournalLink {
  slug: string
  title: string
  lens: JournalLens
  relatedExperiments: string[]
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
    relatedExperiments: ['exp003', 'exp004', 'exp005'],
  },
  '360-minute-experiment': {
    slug: '360-minute-experiment',
    title: '업무 220개를 시간 한도 안에서 끝까지 돌리기',
    lens: 'engineering',
    relatedExperiments: ['exp008', 'exp010', 'exp025', 'exp026'],
  },
  'honest-pipeline-lower-score': {
    slug: 'honest-pipeline-lower-score',
    title: '성공으로 기록됐지만 정말 성공이었을까',
    lens: 'experiment',
    relatedExperiments: ['exp013', 'exp014', 'exp025'],
  },
  'from-audio-to-multimodal-sandbox': {
    slug: 'from-audio-to-multimodal-sandbox',
    title: 'AI가 오디오 파일을 듣지 못했을 때',
    lens: 'domain',
    relatedExperiments: ['exp011', 'exp012', 'exp026'],
  },
  'what-does-success-mean': {
    slug: 'what-does-success-mean',
    title: '성공률 90.9%는 실제 업무 성공을 뜻하는가',
    lens: 'task',
    relatedExperiments: ['exp026'],
  },
  'why-build-a-sandbox': {
    slug: 'why-build-a-sandbox',
    title: 'AI가 일할 작업 공간을 직접 만든 이유',
    lens: 'experiment',
    relatedExperiments: ['exp003', 'exp008', 'exp010', 'exp011', 'exp012', 'exp025', 'exp026', 'exp027'],
  },
} as const satisfies Record<string, JournalLink>

export type NoteSlug = keyof typeof journalCatalog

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