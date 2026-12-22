import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FlaskConical,
  Moon,
  Sun,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTheme } from '../contexts/ThemeContext'
import {
  experimentGroups,
  journalArticles,
  lensLabels,
  noteCards,
  timelineEvents,
  type JournalLens,
  type TimelineEvent,
} from '../data/journal'

const lensStyles: Record<JournalLens, string> = {
  experiment: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20',
  engineering: 'text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/20',
  task: 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20',
  domain: 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/20',
}

const stateMeta = {
  finding: { label: '결과 있음', icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400' },
  open: { label: '아직 모름', icon: CircleAlert, className: 'text-amber-600 dark:text-amber-400' },
  caution: { label: '비교할 때 주의', icon: CircleAlert, className: 'text-rose-600 dark:text-rose-400' },
}

const kindMeta: Record<TimelineEvent['kind'], { label: string; dot: string; text: string }> = {
  experiment: { label: '실험', dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  incident: { label: '문제', dot: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-400' },
  decision: { label: '결정', dot: 'bg-blue-500', text: 'text-blue-700 dark:text-blue-400' },
}

/** What a reader needs before the first question, in the order the answers use it. */
const readingNotes = [
  {
    term: '실험 번호',
    meaning: 'exp003 같은 번호는 실험의 이름입니다. 모델과 지시문, 실행 방법을 정해 과제를 한 바퀴 돌릴 때마다 번호를 붙였습니다.',
  },
  {
    term: '성공',
    meaning: '코드가 오류 없이 끝나고 필요한 파일이 나왔다는 뜻입니다. 5월부터는 모델이 스스로 매긴 점수도 10점 만점에 5점 이상이어야 합니다. 결과물이 좋다는 뜻은 아닙니다.',
  },
  {
    term: '코드를 돌린 곳',
    meaning: '모델이 쓴 코드는 주로 GitHub에서 빌려 쓰는 우리 서버에서 돌렸습니다. Azure가 관리하는 환경과 직접 만든 작업 공간(샌드박스)에서도 돌려 봤습니다.',
  },
  {
    term: '작은 차이',
    meaning: '대부분 한 번씩만 돌린 실험입니다. 같은 조건으로 네 번 돌렸을 때도 성공률이 94.5%에서 97.3%까지 달랐으니, 몇 %포인트 차이는 우연일 수 있습니다.',
  },
]

/** A line can break between "%" and the Korean ending after it, which leaves a lone "가" on the next line. */
function KoreanText({ children }: { children: string }) {
  return (
    <>
      {children.split(/(\d[\d.]*%[가-힣]+)/).map((part, index) => (
        index % 2 === 1 ? <span key={index} className="whitespace-nowrap">{part}</span> : part
      ))}
    </>
  )
}

export default function Journal() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isDark, toggle: toggleTheme } = useTheme()
  const view = searchParams.get('view') === 'timeline' ? 'timeline' : 'questions'
  const startHere = journalArticles.find((article) => article.featured) ?? journalArticles[0]

  const changeView = (next: 'questions' | 'timeline') => {
    setSearchParams(next === 'timeline' ? { view: 'timeline' } : {})
  }

  return (
    <div lang="ko" className="min-h-screen bg-dash-page text-dash-text font-journal-sans">
      <header className="border-b border-dash-border bg-dash-page/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title="대시보드로 돌아가기"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <BookOpen className="w-5 h-5 text-emerald-500" />
          <div>
            <h1 className="text-base font-semibold text-dash-heading">RealWorks Field Notes</h1>
            <p className="text-xs break-keep text-dash-text-muted">AI에게 실제 업무를 시켜 본 실험의 기록</p>
          </div>
          <button
            onClick={toggleTheme}
            className="ml-auto inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title={isDark ? '라이트 모드' : '다크 모드'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <section className="border-b border-dash-border bg-dash-surface">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8 md:py-16 grid gap-8 lg:grid-cols-[1fr_340px] lg:gap-16 lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium break-keep text-emerald-700 dark:text-emerald-400 mb-4 md:mb-5">
              <FlaskConical className="w-4 h-4 flex-shrink-0" />
              OpenAI가 공개한 업무 과제로 실험하는 독립 프로젝트
            </div>
            <h2 className="font-journal-serif text-[32px] md:text-[48px] leading-[1.18] tracking-normal text-balance break-keep text-dash-heading mb-5">
              AI에게 실제 업무를 시켜 보고 알게 된 것들
            </h2>
            <div className="max-w-[700px] space-y-3 text-[15px]/[1.8] md:text-[17px]/[1.8] text-pretty break-keep text-dash-text-secondary">
              <p>
                사람이 하던 일을 AI가 얼마나 해내는지 알아보려고, 엑셀 정리와 보고서 쓰기, 음악과 영상 편집 같은
                업무 과제 220개를 여러 모델에게 시켜 봤습니다. 과제는 OpenAI가 GDPval이라는 이름으로 공개한 것입니다.
                모델이 파일을 만드는 코드를 써 주면, 우리가 그 코드를 돌려 결과 파일을 얻습니다.
              </p>
              <p>
                무엇이 됐고 무엇이 안 됐는지, 그래서 무엇을 고쳤는지를 근거와 함께 적었습니다.
                글 {journalArticles.length}편, 질문 {experimentGroups.length}개의 짧은 답, 날짜별 기록 {timelineEvents.length}건이 있습니다.
              </p>
            </div>
          </div>
          <Link
            to={`/notes/${startHere.slug}`}
            className="group block rounded-lg border border-emerald-600/40 bg-dash-card p-5 md:p-6 hover:border-emerald-600 transition-colors"
          >
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-3">처음이라면 이 글부터</div>
            <div className="font-journal-serif text-[21px] leading-[1.45] text-pretty break-keep text-dash-heading">{startHere.title}</div>
            <div className="mt-4 flex items-center justify-between text-xs text-dash-text-secondary">
              <span className="inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5" /> 읽는 데 {startHere.readingMinutes}분</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">읽기 <ArrowRight className="w-3.5 h-3.5" /></span>
            </div>
          </Link>
        </div>
      </section>

      <main className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 md:py-16">
        <div className="inline-flex items-center gap-1 p-1 bg-dash-card border border-dash-border rounded-lg mb-12" aria-label="글을 찾는 방법">
          <button
            onClick={() => changeView('questions')}
            aria-pressed={view === 'questions'}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors ${view === 'questions' ? 'bg-dash-card-active text-dash-heading' : 'text-dash-text-muted hover:text-dash-heading'}`}
          >
            <BookOpen className="w-4 h-4" />
            글과 질문
          </button>
          <button
            onClick={() => changeView('timeline')}
            aria-pressed={view === 'timeline'}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors ${view === 'timeline' ? 'bg-dash-card-active text-dash-heading' : 'text-dash-text-muted hover:text-dash-heading'}`}
          >
            <CalendarDays className="w-4 h-4" />
            날짜별 기록
          </button>
        </div>

        {view === 'questions' ? (
          <div className="space-y-16 md:space-y-20">
            <section>
              <div className="mb-7">
                <p className="text-[11px] text-dash-text-muted mb-2">글 {journalArticles.length}편</p>
                <h3 className="font-journal-serif text-xl md:text-2xl break-keep text-dash-heading">한 가지씩 자세히 적은 글</h3>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                {journalArticles.map((article) => {
                  const card = noteCards[article.slug as keyof typeof noteCards]
                  return (
                    <Link
                      key={article.slug}
                      to={`/notes/${article.slug}`}
                      className="group flex flex-col bg-dash-card border border-dash-border rounded-lg p-5 md:p-6 hover:border-dash-border-active hover:bg-dash-card-hover transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <span className={`inline-flex border rounded px-2 py-1 text-[10px] font-medium whitespace-nowrap ${lensStyles[article.lens]}`}>
                          {lensLabels[article.lens]}
                        </span>
                        <span className="text-[11px] text-right break-keep text-dash-text-muted">{article.period}</span>
                      </div>
                      <h4 className="font-journal-serif text-[20px] leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors mb-3">
                        <KoreanText>{article.title}</KoreanText>
                      </h4>
                      <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KoreanText>{card.answer}</KoreanText></p>
                      <p className="mt-3 text-[12px]/[1.7] text-pretty break-keep text-dash-text-muted">
                        <span className="font-semibold">조심할 점</span> <KoreanText>{card.limit}</KoreanText>
                      </p>
                      <div className="mt-auto pt-5 flex items-center justify-end text-[11px] text-dash-text-muted">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">읽는 데 {article.readingMinutes}분 <ArrowRight className="w-3 h-3" /></span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </section>

            <section>
              <div className="mb-7">
                <p className="text-[11px] text-dash-text-muted mb-2">질문 {experimentGroups.length}개</p>
                <h3 className="font-journal-serif text-xl md:text-2xl break-keep text-dash-heading">무엇이 궁금했고, 무엇을 알게 됐나</h3>
                <p className="max-w-[760px] text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mt-3">
                  2026년 2월부터 7월까지 돌린 실험(exp003~exp027)을 질문별로 묶었습니다.
                </p>
                <dl className="mt-5 grid gap-x-10 gap-y-4 md:grid-cols-2">
                  {readingNotes.map((note) => (
                    <div key={note.term}>
                      <dt className="text-[12px] font-semibold text-dash-heading mb-1">{note.term}</dt>
                      <dd className="text-[12px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KoreanText>{note.meaning}</KoreanText></dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="border-t border-dash-border">
                {experimentGroups.map((group) => {
                  const meta = stateMeta[group.state]
                  const StateIcon = meta.icon
                  const content = (
                    <div className="grid md:grid-cols-[150px_1fr_270px] gap-4 md:gap-7 py-6 md:py-7 border-b border-dash-border group-hover:bg-dash-card/40 transition-colors">
                      <div>
                        <div className={`inline-flex items-center gap-1.5 text-[11px] font-medium mb-2 ${meta.className}`}>
                          <StateIcon className="w-3.5 h-3.5" /> {meta.label}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.experiments.map((experiment) => (
                            <span key={experiment} className="font-mono text-[10px] text-dash-text-muted">{experiment}</span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-journal-serif text-[18px] md:text-[20px] leading-[1.45] tracking-normal break-keep text-dash-heading mb-2.5">{group.question}</h4>
                        <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KoreanText>{group.finding}</KoreanText></p>
                      </div>
                      <div className="md:border-l md:border-dash-border md:pl-5">
                        <div className="text-[11px] font-semibold text-dash-text-muted mb-1">조심할 점</div>
                        <p className="text-[12px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KoreanText>{group.caveat}</KoreanText></p>
                        {group.articleSlug && (
                          <span className="mt-2 inline-flex items-center gap-1 text-[12px] text-emerald-700 dark:text-emerald-400 group-hover:underline">
                            자세한 글 <ArrowRight className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    </div>
                  )
                  return group.articleSlug ? (
                    <Link key={group.id} to={`/notes/${group.articleSlug}`} className="group block">
                      {content}
                    </Link>
                  ) : (
                    <div key={group.id} className="group">{content}</div>
                  )
                })}
              </div>
            </section>
          </div>
        ) : (
          <section className="max-w-4xl">
            <div className="mb-10">
              <p className="text-[11px] text-dash-text-muted mb-2">날짜별 기록 {timelineEvents.length}건</p>
              <h3 className="font-journal-serif text-[28px] md:text-[32px] leading-[1.35] tracking-normal text-balance break-keep text-dash-heading">언제 무엇을 했고, 무엇이 잘못됐나</h3>
              <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mt-3 max-w-2xl">
                2026년 2월부터 7월까지 실험을 돌리며 한 일을 날짜 순서로 적었습니다. exp003 같은 번호는 실험의 이름입니다.
                제목 위의 표시는 실험을 돌렸는지, 문제를 찾았는지, 방법을 정했는지를 뜻합니다. 8월부터의 실험은 아직 여기에 없습니다.
              </p>
            </div>
            <div className="relative border-l border-dash-border ml-2 md:ml-[132px]">
              {timelineEvents.map((event) => {
                const kind = kindMeta[event.kind]
                return (
                  <div key={`${event.date}-${event.title}`} className="relative pl-6 md:pl-8 pb-12 last:pb-0">
                    <div className={`absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full border-2 border-dash-page ${kind.dot}`} />
                    <time className="block md:absolute md:right-[calc(100%+32px)] md:top-0 md:w-28 md:text-right font-mono text-[11px] text-dash-text-muted mb-2 md:mb-0">
                      {event.date}
                    </time>
                    <div className={`text-[11px] font-semibold mb-1.5 ${kind.text}`}>{kind.label}</div>
                    <h4 className="font-journal-serif text-[17px] md:text-[18px] leading-[1.5] md:leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading mb-3"><KoreanText>{event.title}</KoreanText></h4>
                    <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mb-4"><KoreanText>{event.description}</KoreanText></p>
                    <div className="flex flex-wrap items-center gap-2">
                      {event.experiments.map((experiment) => (
                        <span key={experiment} className="font-mono text-[10px] text-dash-text-muted bg-dash-card border border-dash-border rounded px-1.5 py-0.5">
                          {experiment}
                        </span>
                      ))}
                      {event.articleSlugs.map((slug) => {
                        const article = journalArticles.find((item) => item.slug === slug)
                        return article ? (
                          <Link
                            key={slug}
                            to={`/notes/${slug}`}
                            className="text-[11px] break-keep text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            자세한 글: {article.title}
                          </Link>
                        ) : null
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}