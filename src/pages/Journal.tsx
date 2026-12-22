import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FlaskConical,
  GitCommitHorizontal,
  Moon,
  Sun,
  Wrench,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTheme } from '../contexts/ThemeContext'
import {
  experimentGroups,
  journalArticles,
  lensLabels,
  timelineEvents,
  type JournalLens,
} from '../data/journal'

const lensStyles: Record<JournalLens, string> = {
  experiment: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20',
  engineering: 'text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/20',
  task: 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20',
  domain: 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/20',
}

const stateMeta = {
  finding: { label: '답을 얻음', icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400' },
  open: { label: '아직 모름', icon: CircleAlert, className: 'text-amber-600 dark:text-amber-400' },
  caution: { label: '비교할 때 주의', icon: CircleAlert, className: 'text-rose-600 dark:text-rose-400' },
}

export default function Journal() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isDark, toggle: toggleTheme } = useTheme()
  const view = searchParams.get('view') === 'timeline' ? 'timeline' : 'questions'
  const featured = journalArticles.find((article) => article.featured) ?? journalArticles[0]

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
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-12 md:py-20">
          <div className="max-w-4xl">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-5">
              <FlaskConical className="w-4 h-4" />
              OpenAI가 공개한 GDPval 과제로 해 본 독립 프로젝트
            </div>
            <h2 className="font-journal-serif text-[34px] md:text-[52px] leading-[1.15] tracking-normal text-balance break-keep text-dash-heading mb-5">
              AI에게 실제 업무를 시켜 보고 알게 된 것들
            </h2>
            <p className="max-w-[720px] text-[15px]/[1.8] md:text-[17px]/[1.8] text-pretty break-keep text-dash-text-secondary">
              GDPval은 회계 정리, 보고서 쓰기, 음악과 영상 편집처럼 사람이 하던 일 220가지를 모은 과제입니다.
              이 과제를 여러 모델에게 여러 방법으로 시켜 보면서 무엇이 됐고 무엇이 안 됐는지, 그래서 무엇을 고쳤는지를
              근거와 함께 적었습니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-8 text-xs text-dash-text-muted">
            <span>질문 <strong className="font-mono text-dash-heading">{experimentGroups.length}</strong>개</span>
            <span>글 <strong className="font-mono text-dash-heading">{journalArticles.length}</strong>편</span>
            <span>날짜별 기록 <strong className="font-mono text-dash-heading">{timelineEvents.length}</strong>건</span>
          </div>
        </div>
      </section>

      <main className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 md:py-16">
        <div className="inline-flex items-center gap-1 p-1 bg-dash-card border border-dash-border rounded-lg mb-12" aria-label="글을 찾는 방법">
          <button
            onClick={() => changeView('questions')}
            aria-pressed={view === 'questions'}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors ${view === 'questions' ? 'bg-dash-card-active text-dash-heading' : 'text-dash-text-muted hover:text-dash-heading'}`}
          >
            <FlaskConical className="w-4 h-4" />
            질문별
          </button>
          <button
            onClick={() => changeView('timeline')}
            aria-pressed={view === 'timeline'}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors ${view === 'timeline' ? 'bg-dash-card-active text-dash-heading' : 'text-dash-text-muted hover:text-dash-heading'}`}
          >
            <CalendarDays className="w-4 h-4" />
            날짜별
          </button>
        </div>

        {view === 'questions' ? (
          <div className="space-y-16 md:space-y-20">
            <section>
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[11px] text-dash-text-muted mb-2">추천</p>
                  <h3 className="font-journal-serif text-xl md:text-2xl text-dash-heading">먼저 읽을 글</h3>
                </div>
                <Wrench className="w-5 h-5 text-blue-500" />
              </div>
              <Link
                to={`/notes/${featured.slug}`}
                className="group block border-y border-dash-border py-8 md:py-10 hover:bg-dash-card/40 transition-colors"
              >
                <div className="grid md:grid-cols-[1fr_auto] gap-7 items-end">
                  <div className="max-w-3xl">
                    <span className={`inline-flex border rounded px-2 py-1 text-[10px] font-medium mb-4 ${lensStyles[featured.lens]}`}>
                      {lensLabels[featured.lens]}
                    </span>
                    <h4 className="font-journal-serif text-[28px] md:text-[40px] leading-[1.2] tracking-normal text-balance break-keep text-dash-heading group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors mb-4">
                      {featured.title}
                    </h4>
                    <p className="max-w-[720px] text-[15px]/[1.8] text-pretty break-keep text-dash-text-secondary">{featured.dek}</p>
                  </div>
                  <div className="flex md:flex-col md:items-end gap-3 text-xs text-dash-text-muted">
                    <span className="inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5" /> 읽는 데 {featured.readingMinutes}분</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">읽기 <ArrowRight className="w-3.5 h-3.5" /></span>
                  </div>
                </div>
              </Link>
            </section>

            <section>
              <div className="mb-7">
                <p className="text-[11px] text-dash-text-muted mb-2">질문별 정리</p>
                <h3 className="font-journal-serif text-xl md:text-2xl break-keep text-dash-heading">무엇이 궁금했고, 무엇을 알게 됐나</h3>
                <p className="max-w-[760px] text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mt-3">
                  exp003 같은 번호는 모델, 지시문, 실행 방법을 정해 놓고 과제를 처음부터 끝까지 한 번 돌린 실험의 이름입니다.
                  같은 질문에 답하려고 돌린 실험끼리 묶고, 알게 된 것과 읽을 때 조심할 점을 적었습니다.
                  성공률은 우리 프로그램이 성공으로 적은 과제의 비율이고, 결과물이 좋다는 뜻은 아닙니다.
                </p>
              </div>
              <div className="border-t border-dash-border">
                {experimentGroups.map((group) => {
                  const meta = stateMeta[group.state]
                  const StateIcon = meta.icon
                  const content = (
                    <div className="grid md:grid-cols-[180px_1fr_230px] gap-4 md:gap-7 py-6 md:py-7 border-b border-dash-border group-hover:bg-dash-card/40 transition-colors">
                      <div>
                        <div className={`inline-flex items-center gap-1.5 text-[10px] font-medium mb-2.5 ${meta.className}`}>
                          <StateIcon className="w-3.5 h-3.5" /> {meta.label}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.experiments.map((experiment) => (
                            <span key={experiment} className="font-mono text-[10px] text-dash-text-muted">{experiment}</span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-journal-serif text-[18px] md:text-[21px] leading-[1.45] tracking-normal break-keep text-dash-heading mb-3">{group.question}</h4>
                        <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary">{group.finding}</p>
                      </div>
                      <p className="text-xs/[1.7] text-pretty break-keep text-dash-text-secondary md:border-l md:border-dash-border md:pl-5">
                        {group.caveat}
                      </p>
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

            <section>
              <div className="mb-7">
                <p className="text-[11px] text-dash-text-muted mb-2">전체 글</p>
                <h3 className="font-journal-serif text-xl md:text-2xl break-keep text-dash-heading">글로 자세히 적은 것</h3>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                {journalArticles.map((article) => (
                  <Link
                    key={article.slug}
                    to={`/notes/${article.slug}`}
                    className="group bg-dash-card border border-dash-border rounded-lg p-6 hover:border-dash-border-active hover:bg-dash-card-hover transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <span className={`inline-flex border rounded px-2 py-1 text-[10px] font-medium ${lensStyles[article.lens]}`}>
                        {lensLabels[article.lens]}
                      </span>
                      <span className="text-[10px] text-dash-text-faint">{article.period}</span>
                    </div>
                    <h4 className="font-journal-serif text-[21px] md:text-[22px] leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors mb-4">
                      {article.title}
                    </h4>
                    <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mb-6">{article.dek}</p>
                    <div className="flex items-center justify-between text-[10px] text-dash-text-muted">
                      <span>{article.relatedExperiments.join(' · ')}</span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">읽는 데 {article.readingMinutes}분 <ArrowRight className="w-3 h-3" /></span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <section className="max-w-4xl">
            <div className="mb-10">
              <p className="text-[11px] text-dash-text-muted mb-2">날짜별 정리</p>
              <h3 className="font-journal-serif text-[28px] md:text-[32px] leading-[1.35] tracking-normal text-balance break-keep text-dash-heading">언제 무엇을 했고, 무엇이 잘못됐나</h3>
              <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mt-3 max-w-2xl">
                마지막 결과만 보면 중간에 무엇이 잘못됐는지 알 수 없습니다. 그래서 그때 한 일을 날짜별로 적고,
                나중에 알게 된 것은 언제 알았는지 따로 밝혔습니다. 2026년 2월부터 7월까지, exp003부터 exp027까지의 기록입니다.
                점의 색은 초록이 실험, 빨강이 문제, 파랑이 결정입니다.
              </p>
            </div>
            <div className="relative border-l border-dash-border ml-2 md:ml-[132px]">
              {timelineEvents.map((event) => (
                <div key={`${event.date}-${event.title}`} className="relative pl-6 md:pl-8 pb-12 last:pb-0">
                  <div className={`absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full border-2 border-dash-page ${event.kind === 'incident' ? 'bg-rose-500' : event.kind === 'decision' ? 'bg-blue-500' : 'bg-emerald-500'}`} />
                  <time className="block md:absolute md:right-[calc(100%+32px)] md:top-0 md:w-28 md:text-right font-mono text-[11px] text-dash-text-muted mb-2 md:mb-0">
                    {event.date}
                  </time>
                  <div className="flex items-start md:gap-3">
                    <GitCommitHorizontal className="hidden md:block w-4 h-4 text-dash-text-faint mt-0.5 flex-shrink-0" />
                    <div>
                      <h4 className="font-journal-serif text-[17px] md:text-[18px] leading-[1.5] md:leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading mb-3">{event.title}</h4>
                      <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mb-4">{event.description}</p>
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
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}