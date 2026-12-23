import files from '../../generated/note-charts/what-does-success-mean.json'
import { dotStrip, histogram, jobCells, overTime, unitGrid } from '../../components/notes/charts/forms'
import { mosaic } from '../../components/notes/charts/forms/mosaic'
import { say } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/what-does-success-mean'
import { charts as english } from '../en/charts/what-does-success-mean'
import { noteCharts } from './define'

/** The charts of this note, in reading order. */
export default noteCharts<'what-does-success-mean'>()(files, korean, english, {
  'success-scores-of-220': {
    at: { section: 1, after: 2 },
    view: ({ pass, bins, tasks, workbook, briefing }, { labels, marks }, { text, states, taskName }) => {
      const [success, failed, error] = states('success', 'failed', 'error')
      const stateOf = (bin: number) => (bins[bin] < 0 ? error : bins[bin] < pass ? failed : success)
      const scoreOf = new Map(tasks.flatMap((own, bin) => own.map((task) => [task, bin] as const)))
      return {
        ...histogram({
          bins: bins.map((bin) => (bin < 0 ? text.states.error : say(marks.bin, { score: bin }))), binNotes: tasks.map((own) => say(marks.count, { count: own.length })), apart: [0],
          series: [{ name: labels.run, tasks }],
          rings: [{ task: workbook, name: labels.workbook }, { task: briefing, name: labels.briefing }],
          line: { at: bins.indexOf(pass), name: labels.line }, roleOf: (bin) => stateOf(bin).role, axis: labels.axis, taskName,
          mark: { value: marks.value, name: marks.name }, tableHead: [labels.score, text.tasks],
          slots: (task) => { const bin = scoreOf.get(task) ?? 0; const { name } = stateOf(bin); return { is: bins[bin] < 0 ? name : say(marks.scored, { score: bins[bin], state: name }) } },
        }),
        legend: [{ role: success.role, name: labels.won, shape: 'dot' }, { role: failed.role, name: labels.failed, shape: 'dot' }, { role: error.role, name: labels.stopped, shape: 'dot' }],
      }
    },
  },

  'success-44-jobs': {
    at: { section: 2, after: 1 },
    view: ({ pass, scores, opened }, { labels, marks }, { text, industries, states }) => {
      const own = states('success', 'failed', 'error')
      const stateOf = (score: number | null) => (score === null ? 2 : score < pass ? 1 : 0)
      return jobCells({
        groups: industries.map(({ name, jobs }) => ({
          name, jobs: jobs.map((job) => ({
            name: job.name, short: job.short,
            cells: [...job.tasks].sort((a, b) => (scores[b] ?? -1) - (scores[a] ?? -1) || a - b).map((task) => { const score = scores[task]; return { task, state: stateOf(score), text: score === null ? undefined : String(score) } }),
          })),
        })),
        states: [{ ...own[0], look: 'soft' }, { ...own[1], look: 'round' }, { ...own[2], look: 'cross' }], rings: opened,
        hint: text.tapForJob, mark: { value: marks.value, name: marks.name }, tableHead: [text.job, text.sector, labels.scores],
        slots: (task) => { const score = scores[task]; const { name } = own[stateOf(score)]; return { is: score === null ? name : say(opened.includes(task) ? marks.opened : marks.scored, { score, state: name }) } },
      })
    },
  },

  'success-two-tasks-in-22-runs': {
    at: { section: 3, after: 4 },
    view: ({ pass, rows, changed }, { labels, marks }, { text, show, states }) => {
      type Result = { score: number; recorded: string } | null
      const names = Object.fromEntries(states('success', 'failed', 'error').map(({ role, name }) => [role, name]))
      const valueOf = (one: Result) => (one === null ? null : one.score < 0 ? 'error' as const : { value: one.score, kind: one.recorded })
      const cellOf = (one: Result) => (one === null ? null : one.score < 0 ? names[one.recorded] : say(marks.scored, { score: one.score, state: names[one.recorded] }))
      /** Both results as the box beside a mark says them: the score, and what was written down. */
      const saidOf = (workbook: Result, briefing: Result) => say(briefing ? marks.both : marks.alone, { workbook: cellOf(workbook) ?? '', briefing: cellOf(briefing) ?? '' })
      return {
        ...overTime({
          runs: rows.map((row) => ({ name: row.id, day: say(marks.when, { day: show(row.date), model: show(row.model) }), note: saidOf(row.workbook, row.briefing) })),
          kinds: { success: { role: 'success', name: labels.won }, failed: { role: 'failed', name: labels.failed } }, series: [labels.workbook, labels.briefing],
          panels: [{ values: rows.map((row) => valueOf(row.workbook)), second: rows.map((row) => valueOf(row.briefing)) }],
          domain: [1, 10], ticks: [2, 4, 6, 8, 10], unit: say(marks.point, { score: '' }), shade: { from: 1, to: pass - 0.5 }, errorName: text.states.error, panelTall: 208,
          breaks: [{ at: changed, name: labels.after, before: labels.before }], labels: [0, rows.length - 1, changed - 1].map((at) => ({ at, name: show(rows[at].date) })),
          mark: { value: marks.value, name: marks.name }, tableHead: [text.experiment],
        }),
        table: {
          head: [text.experiment, text.day_of, text.model, labels.workbook, labels.briefing],
          rows: rows.map((row) => [row.id, show(row.date), show(row.model), cellOf(row.workbook), cellOf(row.briefing)]),
        },
      }
    },
  },

  'success-what-the-check-wrote': {
    at: { section: 4, after: 3 },
    view: ({ columns, briefing }, { labels, marks }, { text }) => mosaic({
      columns: columns.map(({ low, high, counts }) => ({ name: low === high ? say(marks.one, { score: low }) : say(marks.span, { low, high }), counts })),
      states: [{ role: 'a', look: 'half', name: labels.unconfirmed, key: labels.unconfirmedKey }, { role: 'context', look: 'half', name: labels.other, key: labels.otherKey }, { role: 'none', name: labels.none, key: labels.noneKey }],
      chosen: { column: briefing, state: 2, name: labels.opened, mark: { value: labels.openedScore, name: labels.none } },
      count: text.count, axis: labels.axis, mark: { value: marks.value, name: marks.name }, tableHead: [labels.score, labels.unconfirmed, labels.other, labels.none, labels.share],
    }),
  },

  'success-self-score-vs-grade': {
    at: { section: 5, after: 2 },
    // Not in the colour of a success: every one of them was one then, also those that score low here.
    view: ({ rows }, { labels, marks }, { taskName, show }) => dotStrip({
      rows: rows.map((row) => ({ name: say(marks.row, { score: row.score }), role: 'context-strong', values: row.values, middle: row.middle, end: show(Math.round(row.middle)), lane: row.unread })),
      domain: [0, 100], ticks: [0, 25, 50, 75, 100].map((at) => ({ at, name: show(at) })), pack: 'around', middle: labels.middle, keys: [{ role: 'context-strong', name: labels.graded }],
      lane: { name: labels.unread, mark: { value: marks.none, name: marks.name } }, axis: labels.axis, taskName, mark: { value: marks.value, name: marks.name }, slots: (_, row) => ({ own: rows[row].score }),
      tableHead: [labels.own, labels.tasks, labels.none, labels.middleHead, labels.lowest, labels.highest],
    }),
  },

  'success-missing-internet': {
    at: { section: 6, after: 1 },
    view: ({ pass, groups, workbook }, { labels, marks }, { taskName }) => {
      const nameOf = ({ low, high }: { low: number; high: number }) => (high < pass ? say(marks.below, { score: pass }) : low === high ? say(marks.one, { score: low }) : say(marks.span, { low, high }))
      return unitGrid({
        grids: groups.map((group) => ({ name: nameOf(group), tasks: group.tasks, cells: group.tasks.map((_, place) => (place < group.noted ? 0 : 1)), note: say(marks.part, { tasks: group.tasks.length, noted: group.noted }) })),
        states: [{ role: 'a', name: labels.noted }, { role: 'context', look: 'half', name: labels.rest }], arrange: 'widths', line: { at: 1, names: [labels.failed, labels.won] }, rings: [workbook],
        taskName, mark: { value: marks.value, name: marks.name }, tableHead: [labels.score, labels.noted, labels.rest],
      })
    },
  },
})
