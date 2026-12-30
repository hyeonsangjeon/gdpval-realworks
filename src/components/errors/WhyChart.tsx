import { useCallback, type CSSProperties } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { listed, monthOf } from '../results/readResults'
import { Finished, Key, Square, whyColour } from './Reasons'
import { month, percent, reasonsOf, squares, together, usesCommands, wordsOf, type Errors, type Failure, type Run } from './readErrors'

/** From this width on, the name of a run stands beside its row, and not above it. */
const WIDE = 640
const NAME = 224
const COUNT = 104
const STEP = 17
/** What stands above the first run of a part, and the room before the next part. */
const TITLE = 24
const GAP = 14

/** The runs in the parts of the drawing. In a small test every task gets a square, or one failure out of five would look better than nine out of 220. */
function partsOf(all: readonly Run[], tests: readonly Run[]) {
  return [
    { title: 'All 220 tasks, worked with commands (the Codex tool)', runs: all.filter(usesCommands), whole: false },
    { title: 'All 220 tasks, wrote a Python program that was then run', runs: all.filter((run) => !usesCommands(run)), whole: false },
    { title: 'Small tests, hollow squares for the tasks that finished', runs: tests, whole: true },
  ].filter(({ runs }) => runs.length > 0)
}

/** What the box says about one square. */
const says = (one: Failure, run: Run, name: string) => ({ value: name, name: `${one.job}, task ${one.id}. ${run.run}: ${one.word}` })

/** One row for each run and one square for each task that ended without an answer, in the colour of the reason. */
export default function WhyChart({ errors, all, tests }: { errors: Errors; all: readonly Run[]; tests: readonly Run[] }) {
  const layout = useCallback((width: number): Drawing => {
    const beside = width >= WIDE
    const left = beside ? NAME : 0
    const most = Math.max(1, ...all.map(({ failed }) => failed.length))
    const room = width - left - (beside ? COUNT : 0)
    const pitch = Math.max(beside ? 8.4 : 10, Math.min(12, room / most))
    const size = pitch - 2
    const step = Math.max(beside ? STEP : 0, pitch)
    const nameOf = new Map(errors.reasons.map(({ id, name }) => [id, name]))
    let y = 0
    const rows: { run: Run; y: number; whole: boolean; lines: number; right: number; cells: { x: number; y: number; one: Failure | null }[] }[] = []
    const titles: { title: string; y: number }[] = []
    for (const { title, runs, whole } of partsOf(all, tests)) {
      y += titles.length ? GAP : 0
      titles.push({ title, y: y + 12 })
      y += TITLE
      for (const run of runs) {
        const count = whole ? run.tasks : run.failed.length
        const { lines, cells } = squares(count, room, pitch)
        const top = beside ? y + (step - size) / 2 : y + 18
        rows.push({ run, y, whole, lines, right: left + (cells.length ? cells[Math.min(cells.length, Math.floor(room / pitch)) - 1].x + pitch : 0), cells: cells.map((cell, index) => ({ x: left + cell.x, y: top + cell.y, one: run.failed[index] ?? null })) })
        y += (beside ? step - pitch : 18) + lines * pitch + (beside ? 0 : 9)
      }
    }
    const inOneLine = beside && all.length > 0 && most * pitch <= room + 0.01
    // Tenths of a full run, where every row is one line. The small tests have another base.
    const grid = inOneLine ? [0.1, 0.2, 0.3].map((share) => ({ share, x: left + share * errors.full * pitch - 1 })).filter(({ x }) => x < width - 30) : []
    const floor = Math.max(...rows.filter(({ whole }) => !whole).map((row) => row.y)) + step
    return {
      height: y + 2,
      marks: rows.flatMap(({ run, cells }, row) => cells.flatMap(({ x, y: top, one }) => (one ? [{ x, y: top, w: size, h: size, row, same: one.id, ...says(one, run, nameOf.get(one.reason)!) }] : []))),
      draw: () => (
        <>
          {grid.map(({ share, x }) => (
            <g key={share}>
              <line x1={x} x2={x} y1={18} y2={floor} className="stroke-dash-border-subtle" />
              <text x={x} y={12} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{share * 100}%</text>
            </g>
          ))}
          {titles.map(({ title, y: at }) => <text key={title} x={0} y={at} className="fill-dash-text-secondary text-[12px] font-semibold">{beside ? title : title.replace('All 220 tasks, ', 'Full runs, ').replace(' (the Codex tool)', '').replace(' that was then run', '').replace(', hollow squares for the tasks that finished', ', hollow: finished')}</text>)}
          {rows.map(({ run, y: top, cells, right }) => {
            const line = beside ? top + step / 2 + 4.5 : top + 12
            return (
              <g key={run.run} data-run={run.run} data-failed={run.failed.length}>
                <text x={0} y={line} className="fill-dash-heading text-[13px] font-semibold">{run.model}</text>
                <text x={98} y={line} className="fill-dash-text-secondary text-[13px]">{run.run}</text>
                <text x={157} y={line} className="fill-dash-text-muted text-[13px]">{width >= 320 ? monthOf(run.date) : width >= 280 ? month(run.date) : ''}</text>
                {cells.map(({ x, y: at, one }, index) => (one
                  ? <Square key={index} x={x} y={at} w={size} reason={one.reason} />
                  : <Finished key={index} x={x} y={at} w={size} />))}
                <text x={beside ? right + 6 : width} y={line} textAnchor={beside ? 'start' : 'end'} strokeWidth={5} paintOrder="stroke" className="fill-dash-text stroke-dash-card text-[13px]">
                  <tspan className="font-semibold">{run.failed.length}</tspan> of {run.tasks}, {percent(run.failed.length, run.tasks)}
                </text>
              </g>
            )
          })}
        </>
      ),
    }
  }, [errors, all, tests])

  const counted = all.length > 0 ? all : tests
  const lost = counted.flatMap(({ failed }) => failed)
  // The key has every colour of the drawing, also one that only a small test has, and counts the full runs where there are any.
  const reasons = reasonsOf([...all, ...tests].flatMap(({ failed }) => failed), errors.reasons).map((reason) => ({ ...reason, tasks: lost.filter((one) => one.reason === reason.id).length }))
  const most = Math.max(1, ...reasons.map(({ tasks }) => tasks))
  const read = all.filter((run) => run.read).map(({ run }) => run)
  return (
    <ResultCard
      title="Why did tasks not finish?"
      lead={`One square for each task that ended without an answer, out of ${errors.full} in every full run, newest run first. The colour is the reason that the run recorded.${read.length ? ` For ${listed(read)}, we read the cause out of the record ourselves.` : ''}`}
      note="Point at a square, or tap it, to see the task, the reason in more detail, and the same task in the other runs. The colour says how a task ended. It does not say whose fault it was."
      table={{
        head: ['Run', ...reasons.map(({ name }) => name), 'All', 'In more detail'],
        words: [reasons.length + 2],
        rows: [...all, ...tests].map((run) => {
          const own = new Map(reasonsOf(run.failed, errors.reasons).map(({ id, tasks }) => [id, tasks]))
          return [together(`${run.run}, ${run.model}`), ...reasons.map(({ id }) => own.get(id) ?? 0), together(`${run.failed.length} of ${run.tasks}`), wordsOf(run.failed) || '–']
        }),
      }}
    >
      <div className="relative">
        {/* On a wide screen the key stands in the free room beside the short rows. */}
        <div className="mb-5 xl:absolute xl:right-0 xl:top-[var(--below)] xl:z-[1] xl:mb-0 xl:w-[520px] xl:rounded-md xl:border xl:border-dash-border xl:bg-dash-card xl:px-5 xl:py-4" style={{ '--below': `${2 * TITLE + GAP + all.filter(usesCommands).length * STEP + 24}px` } as CSSProperties}>
          <p className="mb-2.5 text-[13px] font-semibold text-dash-heading">{all.length > 0 ? `The ${all.length} full runs` : 'The small tests'} together: {lost.length} times without an answer</p>
          <Key reasons={reasons}>
            {({ id, name, tasks }) => (
              <>
                <span className="min-w-0 xl:w-[318px] xl:flex-none">{name}{'\u00a0'}<span className="tabular-nums text-dash-text-secondary xl:hidden">{tasks}</span></span>
                <span aria-hidden="true" className="mt-[2.5px] hidden h-3 flex-none rounded-[1.5px] xl:block" style={{ width: `${(tasks / most) * 104}px`, backgroundColor: whyColour(id) }} />
                <span className="hidden font-semibold tabular-nums xl:block">{tasks}</span>
              </>
            )}
          </Key>
        </div>
        <Plot
          layout={layout}
          alt={`Tasks without an answer in each run: ${[...all, ...tests].map((run) => `${run.run} ${run.failed.length} of ${run.tasks}`).join(', ')}.`}
          keys="Tasks without an answer. Left and right go from task to task, up and down from run to run."
        />
      </div>
    </ResultCard>
  )
}
