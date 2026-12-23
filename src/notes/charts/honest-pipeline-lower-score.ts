import files from '../../generated/note-charts/honest-pipeline-lower-score.json'
import { dumbbell, flow, histogram, slope } from '../../components/notes/charts/forms'
import { countedSquares } from '../../components/notes/charts/forms/countedSquares'
import { dumbbellOfLosses } from '../../components/notes/charts/forms/dumbbellOfLosses'
import { change, say, stacked } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/honest-pipeline-lower-score'
import { charts as english } from '../en/charts/honest-pipeline-lower-score'
import { noteCharts } from './define'

/** The charts of this note, in reading order. */
export default noteCharts<'honest-pipeline-lower-score'>()(files, korean, english, {
  'integrity-score-dots': {
    at: { section: 2, after: 2 },
    view: ({ pass, bins, march, may }, { labels, marks }, { text, taskName }) => {
      const names = [labels.march, labels.may]
      const errors = bins.length
      const scoreOf = (bin: number) => (bin === errors ? text.states.error : say(marks.score, { score: bins[bin] }))
      const binOf = [march, may].map((all) => (task: number) => all.findIndex((own) => own.includes(task)))
      return histogram({
        bins: [...bins.map(String), text.states.error], apart: [errors], down: true, numbers: [3, 5, 8, errors],
        series: [{ name: names[0], counts: march.map((own) => own.length), tasks: march, note: labels.below }, { name: names[1], counts: may.map((own) => own.length), tasks: may, note: labels.belowMay }],
        line: { at: bins.indexOf(pass), name: labels.line }, roleOf: (bin) => (bin === errors ? 'error' : bins[bin] < pass ? 'failed' : 'success'),
        taskName, mark: { value: marks.value, name: marks.name }, slots: (task, month) => ({ score: scoreOf(binOf[month](task)), other: names[1 - month], otherScore: scoreOf(binOf[1 - month](task)) }),
        tableHead: [labels.score, ...names],
      })
    },
  },

  'integrity-low-scores-march-to-may': {
    at: { section: 2, after: 3 },
    view: ({ pass, lines }, { labels, marks }, { text, taskName }) => slope({
      steps: [
        ...[9, 8, 7, 6, 5, 4, 3, 2, 1].map((score) => ({ value: score, name: say(marks.score, { score }), role: score < pass ? 'failed' as const : 'success' as const })),
        { value: 0, name: text.states.error, role: 'error' },
      ],
      count: (tasks) => text.count(String(tasks)), lines: lines.map(([task, from, to]) => ({ task, from, to })), line: { under: pass, name: labels.line },
      from: { name: labels.march }, to: { name: labels.may }, taskName,
      legend: [{ role: 'success', name: labels.passed }, { role: 'failed', name: labels.below }, { role: 'error', name: labels.error }],
      mark: { value: marks.value, name: marks.name }, tableHead: [labels.march, labels.may, text.tasks],
    }),
  },

  'integrity-four-ways-to-count': {
    at: { section: 3, after: 2 },
    control: (_data, { labels }) => ({ kind: 'pick', name: labels.how, options: [labels.pickRecorded, labels.pickNoError, labels.pickPassMark, labels.pickFirstTry] }),
    view: ({ states: months, ways, totals }, { labels, marks }, { text, taskName }, way) => {
      const names = [labels.march, labels.may]
      const states = [
        { role: 'success' as const, name: labels.atOnce }, { role: 'success' as const, look: 'framed' as const, name: labels.later },
        { role: 'failed' as const, name: labels.below }, { role: 'error' as const, name: text.states.error },
      ]
      const rows = dumbbell({
        rows: [labels.recorded, labels.noError, labels.passMark, labels.firstTry].map((name, index) => ({ name, from: totals[index][0], to: totals[index][1] })),
        from: { role: 'none', name: labels.march }, to: { role: 'ink', name: labels.may }, domain: [120, 220], unit: '', difference: true, highlight: way,
        mark: { value: marks.rowValue, name: marks.rowName }, tableHead: [labels.rows, ...names, labels.difference],
      })
      const squares = countedSquares({
        blocks: months.map((own, month) => ({ name: names[month], states: own, upTo: ways[way][month], counted: say(marks.counted, { count: totals[way][month] }) })),
        groups: states, taskName, mark: { value: marks.value, name: marks.name },
        slots: (task, month) => ({ other: names[1 - month], otherGroup: states[months[1 - month][task]].name }), tableHead: [labels.rows, ...states.map((state) => state.name)],
      })
      // First what each way counts, then the groups it counts from: only those are single tasks, so only they are numbers here.
      const [march, may] = squares.table.rows.map((row) => row.slice(1).map(Number))
      return stacked([rows, squares], {
        total: squares.total,
        table: {
          head: rows.table.head,
          rows: [
            ...rows.table.rows.map(([name, ...counts], index) => [index === way ? say(marks.picked, { row: String(name) }) : name, ...counts]),
            ...states.map((state, group) => [state.name, march[group], may[group], change(may[group] - march[group])]),
          ],
        },
      })
    },
  },

  'integrity-same-run-again': {
    at: { section: 3, after: 4 },
    view: ({ paths }, { labels, marks }, { text }) => {
      const nodes = [{ role: 'success' as const, name: labels.passed }, { role: 'context' as const, name: labels.missed }]
      const [first, last] = [0, paths.length - 1]
      return flow({
        panels: [{
          columns: [{ name: labels.firstDay, note: labels.first, nodes }, { name: labels.againDay, note: labels.again, nodes }, { name: labels.laterDay, note: labels.later, nodes }],
          paths: paths.map(({ through, count }, index) => (
            index === first ? { through, count, role: 'success', name: labels.always }
              : index === last ? { through, count, role: 'context', name: labels.never }
                : { through, count, role: 'a', soft: [through[0] === through[1], through[1] === through[2]] }
          )),
          steps: [labels.stepAgain, labels.stepLater],
        }],
        labels: 'ends', legend: [{ role: 'a', name: labels.changed }, { role: 'a', look: 'soft', name: labels.unchanged }],
        mark: { value: marks.value, name: marks.name }, tableHead: [labels.firstDay, labels.againDay, labels.laterDay, text.tasks],
      })
    },
  },

  'integrity-every-earlier-run': {
    at: { section: 4, after: 1 },
    view: ({ rows, subject }, { labels, marks }, { text, show }) => dumbbellOfLosses({
      rows: rows.map(({ id, date, recorded, high }) => ({ name: id, note: show(date), from: recorded, to: high, strong: id === subject })),
      from: { role: 'none', name: labels.recorded }, to: { role: 'success', name: labels.high }, domain: [120, 220], unit: '', difference: labels.difference, axis: { ticks: [120, 140, 160, 180, 200, 220], name: labels.axis }, lost: { role: 'failed', name: labels.lost },
      mark: { value: marks.value, name: marks.name }, tableHead: [text.experiment, text.day_of, labels.recorded, labels.high, labels.difference],
    }),
  },
})
