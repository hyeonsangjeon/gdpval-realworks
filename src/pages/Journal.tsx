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
import KeepTogether from '../components/notes/KeepTogether'
import LanguageSwitch from '../components/notes/LanguageSwitch'
import NoteChart from '../components/notes/charts/NoteChart'
import RunBlocks from '../components/notes/charts/RunBlocks'
import { ChartPatterns } from '../components/notes/charts/forms'
import { useTheme } from '../contexts/ThemeContext'
import type { ExperimentGroup, TimelineEvent } from '../data/journal'
import { NOTE_TOPICS } from '../data/journalLinks'
import { chartsIn, type ListPlace } from '../notes/charts/define'
import listCharts from '../notes/charts/list'
import { NOTES_NAME, NotesProvider, useNoteTitle, useNotes } from '../notes/NotesProvider'

const stateMeta: Record<ExperimentGroup['state'], { icon: typeof CheckCircle2; className: string }> = {
  finding: { icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400' },
  open: { icon: CircleAlert, className: 'text-amber-600 dark:text-amber-400' },
  caution: { icon: CircleAlert, className: 'text-rose-600 dark:text-rose-400' },
}

const kindMeta: Record<TimelineEvent['kind'], { dot: string; text: string }> = {
  experiment: { dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  incident: { dot: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-400' },
  decision: { dot: 'bg-blue-500', text: 'text-blue-700 dark:text-blue-400' },
}

export default function Journal() {
  return (
    <NotesProvider>
      <NoteList />
    </NotesProvider>
  )
}

/** The charts that stand in one place of this page, as wide as they may get. */
const ChartsIn = ({ place }: { place: ListPlace }) => (
  <>{chartsIn(listCharts, place).map((chart) => <div key={chart.id} className="mx-auto max-w-[940px]"><NoteChart chart={chart} /></div>)}</>
)

function NoteList() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isDark, toggle: toggleTheme } = useTheme()
  const { language, text, linkTo } = useNotes()
  const { page, list, entries, groups, events } = text
  const view = searchParams.get('view') === 'timeline' ? 'timeline' : 'questions'
  const startHere = entries.find((entry) => entry.featured) ?? entries[0]
  useNoteTitle(list.tagline)

  const changeView = (next: 'questions' | 'timeline') => {
    navigate(linkTo('/notes', next === 'timeline' ? { view: 'timeline' } : {}))
  }

  return (
    <div lang={language} className="min-h-screen bg-dash-page text-dash-text font-journal-sans">
      <header className="border-b border-dash-border bg-dash-page/90 backdrop-blur-md sticky top-0 z-40 print:static">
        {/* On a phone the switch goes under the tagline, where there is room for it. */}
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-3 grid grid-cols-[auto_auto_1fr_auto] sm:grid-cols-[auto_auto_1fr_auto_auto] items-center gap-x-3">
          <button
            onClick={() => navigate('/')}
            className="row-span-2 sm:row-span-1 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title={page.toDashboard}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <BookOpen className="row-span-2 sm:row-span-1 w-5 h-5 text-emerald-500" />
          <div>
            <h1 className="text-base font-semibold text-dash-heading">{NOTES_NAME}</h1>
            <p className="text-xs text-pretty break-keep text-dash-text-muted">{list.tagline}</p>
          </div>
          <LanguageSwitch className="col-start-3 row-start-2 sm:col-start-4 sm:row-start-1" />
          <button
            onClick={toggleTheme}
            className="col-start-4 row-start-1 row-span-2 sm:col-start-5 sm:row-span-1 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title={isDark ? page.lightMode : page.darkMode}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <section className="border-b border-dash-border bg-dash-surface">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8 md:py-16 grid gap-8 lg:grid-cols-[1fr_340px] lg:gap-16 lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-pretty break-keep text-emerald-700 dark:text-emerald-400 mb-4 md:mb-5">
              <FlaskConical className="w-4 h-4 flex-shrink-0" />
              {list.project}
            </div>
            <h2 className="font-journal-serif text-[32px] md:text-[48px] leading-[1.18] tracking-normal text-balance break-keep text-dash-heading mb-5">
              {list.heading}
            </h2>
            <div className="max-w-[700px] space-y-3 text-[15px]/[1.8] md:text-[17px]/[1.8] text-pretty break-keep text-dash-text-secondary">
              {list.intro({ notes: entries.length, questions: groups.length, events: events.length }).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </div>
          <Link
            to={linkTo(`/notes/${startHere.slug}`)}
            className="group block rounded-lg border border-emerald-600/40 bg-dash-card p-5 md:p-6 hover:border-emerald-600 transition-colors"
          >
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-3">{list.startHere}</div>
            <div className="font-journal-serif text-[21px] leading-[1.45] text-pretty break-keep text-dash-heading"><KeepTogether>{startHere.title}</KeepTogether></div>
            <div className="mt-4 flex items-center justify-between text-xs text-dash-text-secondary">
              <span className="inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5" /> {page.readingTime(startHere.readingMinutes)}</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">{page.read} <ArrowRight className="w-3.5 h-3.5" /></span>
            </div>
          </Link>
        </div>
      </section>

      <ChartPatterns />
      <main className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 md:py-16">
        <div className="inline-flex items-center gap-1 p-1 bg-dash-card border border-dash-border rounded-lg mb-12" aria-label={list.views}>
          <button
            onClick={() => changeView('questions')}
            aria-pressed={view === 'questions'}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors ${view === 'questions' ? 'bg-dash-card-active text-dash-heading' : 'text-dash-text-muted hover:text-dash-heading'}`}
          >
            <BookOpen className="w-4 h-4" />
            {list.notesAndQuestions}
          </button>
          <button
            onClick={() => changeView('timeline')}
            aria-pressed={view === 'timeline'}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors ${view === 'timeline' ? 'bg-dash-card-active text-dash-heading' : 'text-dash-text-muted hover:text-dash-heading'}`}
          >
            <CalendarDays className="w-4 h-4" />
            {list.timeline}
          </button>
        </div>

        {view === 'questions' ? (
          <div className="space-y-16 md:space-y-20">
            <section>
              <div className="mb-7">
                <p className="text-[11px] text-dash-text-muted mb-2">{list.noteCount(entries.length)}</p>
                <h3 className="font-journal-serif text-xl md:text-2xl text-pretty break-keep text-dash-heading">{list.notesHeading}</h3>
              </div>
              <div className="space-y-12 md:space-y-14">
                {NOTE_TOPICS.filter((topic) => entries.some((entry) => entry.topic === topic)).map((topic) => (
                  <section key={topic} aria-labelledby={`notes-${topic}`} className="grid gap-5 lg:grid-cols-[230px_1fr] lg:gap-10">
                    <div className="border-t border-dash-border-active pt-4">
                      <h4 id={`notes-${topic}`} className="font-journal-serif text-[18px] md:text-[20px] leading-[1.4] text-pretty break-keep text-dash-heading">{list.topics[topic].name}</h4>
                      <p className="mt-2 text-[12px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{list.topics[topic].about}</KeepTogether></p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4 md:gap-5">
                      {entries.filter((entry) => entry.topic === topic).map((entry) => (
                        <Link
                          key={entry.slug}
                          to={linkTo(`/notes/${entry.slug}`)}
                          className="group flex flex-col bg-dash-card border border-dash-border rounded-lg p-5 md:p-6 hover:border-dash-border-active hover:bg-dash-card-hover transition-colors"
                        >
                          <h5 className="font-journal-serif text-[19px] leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors mb-3">
                            <KeepTogether>{entry.title}</KeepTogether>
                          </h5>
                          <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{entry.answer}</KeepTogether></p>
                          <p className="mt-3 text-[12px]/[1.7] text-pretty break-keep text-dash-text-muted">
                            <span className="block font-semibold">{list.keepInMind}</span>
                            <KeepTogether>{entry.limit}</KeepTogether>
                          </p>
                          <div className="mt-auto pt-5 flex items-center justify-between gap-3 text-[11px] text-dash-text-muted">
                            <span className="break-keep">{entry.period}</span>
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">{page.readingTime(entry.readingMinutes)} <ArrowRight className="w-3 h-3" /></span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </section>

            <ChartsIn place="after-notes" />

            <section>
              <div className="mb-7">
                <p className="text-[11px] text-dash-text-muted mb-2">{list.questionCount(groups.length)}</p>
                <h3 className="font-journal-serif text-xl md:text-2xl text-pretty break-keep text-dash-heading">{list.questionsHeading}</h3>
                <p className="max-w-[760px] text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mt-3">
                  {list.questionsIntro}
                </p>
                <dl className="mt-5 grid gap-x-10 gap-y-4 md:grid-cols-2">
                  {list.readingNotes.map((note, index) => (
                    <div key={index}>
                      <dt className="text-[12px] font-semibold text-dash-heading mb-1">{note.term}</dt>
                      <dd className="text-[12px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{note.meaning}</KeepTogether></dd>
                    </div>
                  ))}
                </dl>
              </div>
              <ChartsIn place="before-questions" />
              <div className="border-t border-dash-border">
                {groups.map((group) => {
                  const meta = stateMeta[group.state]
                  const StateIcon = meta.icon
                  const content = (
                    <div className="grid md:grid-cols-[150px_1fr_270px] gap-4 md:gap-7 py-6 md:py-7 border-b border-dash-border group-hover:bg-dash-card/40 transition-colors">
                      <div>
                        <div className={`inline-flex items-center gap-1.5 text-[11px] font-medium mb-2 ${meta.className}`}>
                          <StateIcon className="w-3.5 h-3.5" /> {list.states[group.state]}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.experiments.map((experiment) => (
                            <span key={experiment} className="font-mono text-[10px] text-dash-text-muted">{list.experiments(experiment)}</span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-journal-serif text-[18px] md:text-[20px] leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading mb-2.5">{group.question}</h4>
                        <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{group.finding}</KeepTogether></p>
                      </div>
                      <div className="md:border-l md:border-dash-border md:pl-5">
                        <div className="text-[11px] font-semibold text-dash-text-muted mb-1">{list.keepInMind}</div>
                        <p className="text-[12px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{group.caveat}</KeepTogether></p>
                        {group.articleSlug && (
                          <span className="mt-2 inline-flex items-center gap-1 text-[12px] text-emerald-700 dark:text-emerald-400 group-hover:underline">
                            {list.fullNote} <ArrowRight className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    </div>
                  )
                  return group.articleSlug ? (
                    <Link key={group.id} to={linkTo(`/notes/${group.articleSlug}`)} className="group block">
                      {content}
                    </Link>
                  ) : (
                    <div key={group.id} className="group">{content}</div>
                  )
                })}
              </div>
            </section>

            <ChartsIn place="after-questions" />
            <div className="mx-auto max-w-[940px]"><RunBlocks /></div>
            <ChartsIn place="end" />
          </div>
        ) : (
          <section className="max-w-4xl">
            <div className="mb-10">
              <p className="text-[11px] text-dash-text-muted mb-2">{list.eventCount(events.length)}</p>
              <h3 className="font-journal-serif text-[28px] md:text-[32px] leading-[1.35] tracking-normal text-balance break-keep text-dash-heading">{list.timelineHeading}</h3>
              <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mt-3 max-w-2xl">
                {list.timelineIntro}
              </p>
            </div>
            <ChartsIn place="timeline" />
            <div className="relative border-l border-dash-border ml-2 md:ml-[132px]">
              {events.map((event) => {
                const kind = kindMeta[event.kind]
                return (
                  <div key={event.id} className="relative pl-6 md:pl-8 pb-12 last:pb-0">
                    <div className={`absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full border-2 border-dash-page ${kind.dot}`} />
                    <time className="block md:absolute md:right-[calc(100%+32px)] md:top-0 md:w-28 md:text-right font-mono text-[11px] text-dash-text-muted mb-2 md:mb-0">
                      {event.date}
                    </time>
                    <div className={`text-[11px] font-semibold mb-1.5 ${kind.text}`}>{list.kinds[event.kind]}</div>
                    <h4 className="font-journal-serif text-[17px] md:text-[18px] leading-[1.5] md:leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading mb-3"><KeepTogether>{event.title}</KeepTogether></h4>
                    <p className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary mb-4"><KeepTogether>{event.description}</KeepTogether></p>
                    <div className="flex flex-wrap gap-2">
                      {event.experiments.map((experiment) => (
                        <span key={experiment} className="font-mono text-[10px] text-dash-text-muted bg-dash-card border border-dash-border rounded px-1.5 py-0.5">
                          {list.experiments(experiment)}
                        </span>
                      ))}
                    </div>
                    {event.articleSlugs.length > 0 && (
                      // One link a line: side by side, two titles read as one sentence.
                      <div className="mt-2.5 flex flex-col items-start gap-1.5">
                        {event.articleSlugs.map((slug) => {
                          const article = entries.find((item) => item.slug === slug)
                          return article ? (
                            <Link
                              key={slug}
                              to={linkTo(`/notes/${slug}`)}
                              className="text-[11px] text-pretty break-keep text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                              {list.fullNote}: <KeepTogether>{article.title}</KeepTogether>
                            </Link>
                          ) : null
                        })}
                      </div>
                    )}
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