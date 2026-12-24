import files from '../../generated/note-charts/when-an-ai-never-finishes.json'
import { dotStrip, flow, scatter, stackedRows, stateMap } from '../../components/notes/charts/forms'
import { PHONE, say, stacked, written } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/when-an-ai-never-finishes'
import { charts as english } from '../en/charts/when-an-ai-never-finishes'
import { noteCharts } from './define'

type Names = Readonly<Record<string, string>>

/**
 * The charts of this note, in reading order. In all of them `a` is text the model wrote, `b` text it read that had been sent before,
 * and `c` runs from which a shortening program removed text. `success` and `failed` are passed and not passed. A run that was never graded is hollow, and
 * has the colour of the text where it is what the chart is about.
 */
export default noteCharts<'when-an-ai-never-finishes'>()(files, korean, english, {
  'agent-same-task-other-runs': {
    at: 'top',
    view: ({ rows, runs }, { labels, marks }) => {
      const names: Names = labels
      const states = [{ role: 'success', name: labels.passed }, { role: 'failed', name: labels.failed }, { role: 'ink', look: 'outline', name: labels.open }] as const
      const of = (run: number) => runs[`r${run}` as keyof typeof runs]
      const print = (usd: number) => say(marks.dollars, { usd: written(usd, 2) })
      const all = rows.flatMap((row) => row.values)
      const endOf = (run: number) => {
        const { calls, why } = of(run)
        const state = states[all.find(([id]) => id === run)![2]].name
        const reason = why ? say(marks.why, { text: state, why: names[why] }) : state
        return calls ? say(marks.calls, { text: reason, calls }) : reason
      }
      const nameOf = (task: string) => (task === 'alone' ? labels.aloneRow : names[task])
      return {
        ...dotStrip({
          rows: rows.map((row) => ({ name: nameOf(row.task), role: 'context', values: row.values })),
          domain: [0.1, 32], doubling: true, pack: 'around', print, axis: labels.axis, ticks: [0.25, 1, 4, 16].map((at) => ({ at, name: say(marks.dollars, { usd: at }) })), keys: states,
          taskName: (run) => names[of(run).task], slots: (run) => ({ end: endOf(run) }), mark: { value: marks.value, name: marks.name }, tableHead: [labels.task],
        }),
        table: {
          head: [labels.task, ...states.map((state) => state.name)],
          rows: rows.map((row) => [nameOf(row.task), ...states.map((_, state) => row.values.filter((one) => one[2] === state).map(([, usd]) => print(usd)).reduce((list, one) => (list ? say(marks.and, { list, one }) : one), '') || null)]),
        },
        total: undefined,
      }
    },
  },
  'agent-one-run-call-by-call': {
    at: { section: 1, after: 2 },
    view: ({ rows }, { labels, marks }) => {
      const headings = [labels.done, labels.percentage, labels.revenue, labels.headcount]
      const steps = [[labels.answer], [labels.calculator, labels.answer], [labels.both, labels.adds, labels.answer], [labels.nothing, labels.found, labels.refused, labels.again, labels.answer]]
      const bars = rows.flatMap((row, r) => row.calls.map((call, c) => ({ ...call, name: steps[r][c], cost: say(marks.dollars, { usd: written(call.again + call.first + call.written, 2) }), group: c ? undefined : { name: headings[r], note: say(marks.heading, { usd: row.cost }) } })))
      return {
        ...stackedRows({
          rows: bars.map((bar) => ({ name: bar.name, parts: [bar.again, bar.first, bar.written], end: bar.cost, cells: [], group: bar.group })),
          parts: [{ role: 'b', name: labels.before }, { role: 'context', name: labels.first }, { role: 'a', name: labels.written }],
          endName: labels.cost, slots: (bar) => ({ before: bars[bar].tokens[0], fresh: bars[bar].tokens[1], written: bars[bar].tokens[2] }), mark: marks, tableHead: [labels.call],
        }),
        // Amounts with their two digits, which add up to no count.
        total: undefined,
        table: {
          head: [labels.call, labels.before, labels.first, labels.written, labels.sum],
          rows: bars.map((bar) => [bar.group ? say(marks.first, { question: bar.group.name, call: bar.name }) : bar.name, ...[bar.again, bar.first, bar.written].map((usd) => say(marks.dollars, { usd: written(usd, 2) })), bar.cost]),
        },
      }
    },
  },
  'agent-360-runs': {
    at: { section: 2, after: 1 },
    view: ({ blocks, hard, setups }, { labels, marks }) => {
      const amounts = [0, 1, 2, 3, 5, 6]
      const steps = [labels.stepA, labels.stepB, labels.stepC, labels.stepD, labels.stepE, labels.stepF]
      const plain = amounts.map((amount, index) => ({ amount, name: steps[index] }))
      // Points: 2 is a pass. The cross stands on the step of the cost.
      const crossed = plain.map((state) => ({ ...state, look: 'crossed' as const }))
      const empty = { role: 'none' as const, name: labels.empty }
      const stateOf = ([step, , , points]: readonly (number | null)[]) => (step === null ? 2 * steps.length : step + (points === 2 ? 0 : steps.length))
      const questions = blocks.reduce((sum, count) => sum + count, 0)
      const tries = setups[0].runs.length / questions
      const nameOf = (question: number) => (labels as Names)[`q${question}`]
      const own = [labels.older, labels.none, labels.low, labels.medium, labels.high, labels.xhigh]
      return {
        ...stateMap({
          states: [...plain, ...crossed, empty], stack: true,
          columns: Array.from({ length: questions * tries }, (_, column) => say(marks.column, { question: nameOf(Math.floor(column / tries) + 1), attempt: (column % tries) + 1 })),
          blocks: [labels.noTool, labels.oneTool, labels.several].map((name, block) => ({ name, columns: blocks[block] * tries })),
          ticks: hard.map((question, index) => ({ at: (question - 1) * tries + 1, name: [labels.greeting, labels.headcount][index], strong: true })),
          rows: setups.map(({ runs }, setup) => ({
            name: own[setup], cells: runs.map(stateOf),
            values: runs.map(([step, usd, calls, points]) => say(step === null ? marks.emptyCell : marks.cell, { usd: written(usd ?? 0, 2), calls: calls ?? 0, points: points ?? 0, most: 2 })),
          })),
          mark: marks, tableHead: [labels.setup],
        }),
        legendTitle: labels.legend, legend: [...plain, { name: labels.missed, shape: 'cross' }, empty],
        table: {
          head: [labels.setup, ...steps, labels.empty, labels.average, labels.passed],
          rows: setups.map(({ runs, average, passed }, setup) => [own[setup], ...[...steps.keys(), null].map((step) => runs.filter((run) => run[0] === step).length), say(marks.dollars, { usd: average }), say(marks.of, { all: runs.length, passed })]),
        },
      }
    },
  },
  'agent-one-question': {
    at: { section: 2, after: 3 },
    view: ({ paths, runs, setups }, { labels, marks }) => {
      const names: Names = { ...labels, 'gpt-4o': labels.older, none: setups[1], low: setups[2], medium: setups[3], high: setups[4], xhigh: setups[5] }
      const columns = [
        { name: labels.first, nodes: [{ role: 'context', name: labels.nothing }, { role: 'none', name: labels.stopped }] },
        { name: labels.second, nodes: [{ role: 'context', name: labels.found }, { role: 'context', name: labels.nothingAgain }, { role: 'none', name: labels.never }] },
        { name: labels.calculator, nodes: [{ role: 'context', name: labels.refused }, { role: 'context', name: labels.atOnce }, { role: 'context', name: labels.noNumber }, { role: 'none', name: labels.never }] },
        { name: labels.mark, nodes: [{ role: 'success', name: labels.passed }, { role: 'context-strong', name: labels.half }, { role: 'failed', name: labels.missed }] },
      ] as const
      const ends = ['success', 'context-strong', 'failed'] as const
      /** The steps from one column to another, each line in the colour of how its run ended. */
      const steps = (from: number, to: number) => flow({
        lines: true,
        panels: [{ columns: columns.slice(from, to), paths: paths.map(({ through, tasks }) => ({ through: through.slice(from, to), role: ends[through[3]], tasks, count: tasks.length })) }],
        taskName: (run) => say(marks.run, { setup: names[setups[runs[run][0]]], attempt: runs[run][1] }),
        mark: { value: marks.value, name: marks.name }, tableHead: [labels.run, ...columns.slice(from, to).map((column) => column.name)],
      })
      const whole = steps(0, columns.length)
      // On a phone there is no room for names at the bars in the middle. Two halves, one under the other, have none in the middle.
      const halves = stacked([steps(0, 2), steps(2, columns.length)])
      return { ...whole, layout: (width) => (width < PHONE ? halves : whole).layout(width) }
    },
  },
  'agent-text-removed': {
    at: { section: 3, after: 2 },
    view: ({ rows, runs, highest }, { labels, marks }) => {
      const names: Names = labels
      const of = (run: number) => runs[`r${run}` as keyof typeof runs]
      const times = (value: number) => say(marks.times, { times: written(value, value < 1.995 ? 2 : 1) })
      const heads = [labels.rowA, labels.rowB, labels.rowC]
      const sides = [[labels.lessA, labels.moreA], [labels.lessB, labels.moreB], [labels.lessC, labels.moreC]] as const
      const strip = dotStrip({
        rows: rows.map((row, index) => ({ name: heads[index], role: index ? 'c' : 'context-strong', values: row.values, middle: row.middle, sides: sides[index] })),
        domain: [0.2, 22], doubling: true, pack: 'around', print: times, split: 1, middle: labels.middle, axis: labels.axis,
        ticks: [{ at: 0.25, name: say(marks.part, { whole: 1, part: 4 }) }, { at: 0.5, name: marks.half }, { at: 1, name: labels.same }, ...[2, 4, 8, 16].map((at) => ({ at, name: say(marks.times, { times: at }) }))],
        chosen: [{ task: highest, name: labels.highest, role: 'context-strong' }],
        taskName: (run) => names[of(run).task], slots: (run) => { const { way, cost, before, calls, callsBefore } = of(run); return { way: names[way], cost, before, calls, callsBefore } },
        mark: { value: marks.value, name: marks.name }, tableHead: [labels.touched],
      })
      return {
        ...strip,
        table: {
          head: [labels.touched, labels.cheaper, labels.dearer, labels.middle],
          rows: rows.map((row, index) => [heads[index], row.values.filter(([, value]) => value < 1).length, row.values.filter(([, value]) => value > 1).length, times(row.middle)]),
        },
        legend: [...strip.legend ?? [], { name: labels.same, shape: 'rule' }],
      }
    },
  },
  'agent-what-the-money-bought': {
    at: { section: 4, after: 5 },
    view: ({ rows }, { labels, marks }) => {
      const names: Names = labels
      const ends: Names = { passed: labels.passed, 'not-passed': labels.failed, 'no-grade': labels.open }
      const named = rows.map((row) => ({ ...row, name: say(marks.row, { task: names[row.task], calls: row.calls }), usd: say(marks.dollars, { usd: row.cost }) }))
      const firstOpen = rows.findIndex((row) => row.grade === 'no-grade')
      return {
        ...stackedRows({
          rows: named.map((row, index) => ({ name: row.name, parts: row.shares, end: row.usd, cells: [], group: index === 0 ? { name: labels.graded } : index === firstOpen ? { name: labels.unfinished } : undefined })),
          parts: [{ role: 'context', name: labels.full }, { role: 'b', name: labels.again }, { role: 'a', name: labels.written }], endName: labels.cost,
          slots: (index) => { const { shares: [full, again, wrote], grade, way } = rows[index]; return { full, again, written: wrote, grade: ends[grade], way: names[way] } },
          mark: marks, tableHead: [labels.run],
        }),
        // Shares of an amount add up to no count.
        total: undefined,
        table: { head: [labels.run, labels.end, labels.full, labels.again, labels.written, labels.cost], rows: named.map((row) => [row.name, ends[row.grade], ...row.shares.map((share) => `${written(share, 1)}%`), row.usd]) },
      }
    },
  },
  'agent-where-to-stop': {
    at: { section: 5, after: 2 },
    control: ({ stops, start }, { labels, marks }) => ({
      kind: 'slide', name: labels.limit, from: 0, to: stops.length - 1, start, page: 4, back: labels.back,
      says: (at) => { const { limit, cut, by: [passed, failed, none], usd } = stops[at]; return say(marks.says, { limit, cut, passed, failed, none, usd }) },
    }),
    view: ({ points, runs, stops, total }, { labels, marks }, _, at) => {
      const names: Names = labels
      const states = [{ role: 'success', name: labels.passed }, { role: 'failed', name: labels.failed }, { role: 'ink', look: 'outline', name: labels.open }] as const
      const gradeOf = new Map(points.map(([run, , , grade]) => [run, grade]))
      const costOf = new Map(points.map(([run, , usd]) => [run, written(usd, usd < 0.1 ? 3 : 2)]))
      const { limit, cut, by, usd, paid } = stops[at]
      const [passed, failed, none] = by
      const field = scatter({
        points: points.map(([run, calls, dollars]) => [run, calls, dollars]), limit,
        x: { domain: [1.6, 1100], name: labels.x, doubling: true, ticks: [2, 8, 32, 128, 512].map((calls) => ({ at: calls, name: written(calls) })) },
        y: { domain: [0.009, 34], name: labels.y, doubling: true, ticks: [0.02, 0.1, 0.5, 2.5, 12.5].map((value) => ({ at: value, name: written(value) })) },
        groups: states, groupOf: (run) => gradeOf.get(run) ?? 0, taskName: (run) => names[runs[`r${run}` as keyof typeof runs]],
        slots: (run) => ({ usd: costOf.get(run) ?? '', end: states[gradeOf.get(run) ?? 0].name }), mark: { value: marks.value, name: marks.name },
      })
      return {
        ...field, legend: [...field.legend ?? [], { name: labels.line, shape: 'rule' }], total: undefined,
        table: { head: [labels.result, labels.all, labels.cut, labels.paid], rows: states.map((state, index) => [state.name, total[index], by[index], say(marks.dollars, { usd: paid[index] })]) },
        alt: say(marks.alt, { runs: points.length, limit, cut, passed, failed, none, usd }),
      }
    },
  },
})
