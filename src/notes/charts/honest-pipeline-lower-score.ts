import files from '../../generated/note-charts/honest-pipeline-lower-score.json'
import { dotStrip, dumbbell, flow, heatMap, histogram, overTime, pairedChange, scatter, stackedRows, timeLine, unitGrid } from '../../components/notes/charts/forms'
import type { Role } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/honest-pipeline-lower-score'
import { charts as english } from '../en/charts/honest-pipeline-lower-score'
import { noteCharts, type Common } from './define'
import { show } from './words'

const states = (text: Common['text']) => (['success', 'failed', 'error'] as const).map((role) => ({ role, name: text.states[role] }))

/** DEMO SET: one chart of each form. */
export default noteCharts<'honest-pipeline-lower-score'>()(files, korean, english, {
  'honest-grid': {
    at: { section: 1, after: 1 },
    view: (data, words, { text, taskName }) => {
      const order = data.grids[0].cells.map((_, task) => task).sort((a, b) => data.grids[0].cells[a] - data.grids[0].cells[b] || data.grids[1].cells[a] - data.grids[1].cells[b] || a - b)
      return unitGrid({
        grids: data.grids.map((grid) => ({ name: words.labels[grid.key as 'march' | 'may'], cells: order.map((task) => grid.cells[task]), tasks: order })),
        states: states(text), taskName, mark: words.marks, tableHead: [text.task, ...states(text).map((state) => state.name)],
      })
    },
  },
  'honest-scores': {
    at: { section: 2, after: 1 },
    view: (data, words) => histogram({
      bins: data.bins.map(String), series: data.series.map((one) => ({ name: words.labels[one.key as 'march' | 'may'], counts: one.counts })),
      line: { at: data.mark, name: words.labels.line }, roleOf: (score) => (score < data.mark ? 'failed' : 'success'), mark: words.marks, axis: words.labels.axis,
      tableHead: [words.labels.axis, words.labels.march, words.labels.may],
    }),
  },
  'honest-change': {
    at: { section: 2, after: 2 },
    view: (data, words, { taskName, text }) => pairedChange({ pairs: data.pairs, domain: data.domain, line: { at: data.mark, name: words.labels.line }, names: words.labels, taskName, mark: words.marks, tableHead: [words.labels.up, text.task] }),
  },
  'honest-flow': {
    at: { section: 2, after: 3 },
    view: (data, words, { text }) => flow({ from: states(text), to: states(text), links: data.links, heads: [words.labels.from, words.labels.to], mark: words.marks, tableHead: [words.labels.from, words.labels.to, text.task] }),
  },
  'honest-bars': {
    at: { section: 1, after: 2 },
    view: (data, words, { sector, text }) => stackedRows({ rows: data.rows.map((row) => ({ name: sector(row.key), parts: [row.value] })), parts: [{ role: 'a', name: words.labels.count }], mark: words.marks, tableHead: [text.sector, words.labels.count] }),
  },
  'honest-runs': {
    at: 'top',
    view: (data, words, { text, language }) => overTime({
      runs: data.runs.map((run) => ({ name: run.id, day: show(run.day, language), value: run.value, kind: run.model })),
      kinds: Object.fromEntries([...new Set(data.runs.map((run) => run.model))].map((model, index) => [model, { role: (['a', 'b', 'c'] as const)[index], name: show(model, language) }])),
      domain: [75, 100], unit: '%', breaks: [{ at: data.changed, name: words.labels.rule }], axis: words.labels.axis, mark: words.marks, tableHead: [text.experiment, words.labels.day, words.labels.model, words.labels.value],
    }),
  },
  'honest-sectors': {
    at: { section: 3, after: 1 },
    view: (data, words, { sector, text }) => dumbbell({ rows: data.rows.map((row) => ({ name: sector(row.key), from: row.from, to: row.to })), from: { role: 'a', name: words.labels.from }, to: { role: 'b', name: words.labels.to }, domain: data.domain, unit: '%', mark: words.marks, tableHead: [text.sector, words.labels.from, words.labels.to] }),
  },
  'honest-heat': {
    at: { section: 3, after: 2 },
    view: (data, words, { sector, language }) => heatMap({ rows: data.rows.map(sector), columns: data.columns, kinds: data.models.map((model) => ({ name: show(model, language) })), values: data.values, most: Math.max(...data.values.flat()), mark: words.marks, scale: { low: words.labels.low, high: words.marks.high }, tableHead: [words.labels.unit, ...data.columns] }),
  },
  'honest-rows': {
    at: { section: 3, after: 3 },
    view: (data, words, { text }) => stackedRows({ rows: data.rows.map((row) => ({ name: row.key, parts: row.parts })), parts: states(text), mark: words.marks, tableHead: [text.experiment, ...states(text).map((state) => state.name)] }),
  },
  'honest-scatter': {
    at: { section: 4, after: 1 },
    view: (data, words, { taskName }) => scatter({ points: data.points, x: { domain: data.x, name: words.labels.x, whole: true }, y: { domain: data.y, name: words.labels.y, unit: '%' }, role: 'a', taskName, mark: words.marks, bands: [25, 50, 75] }),
  },
  'honest-time': {
    at: { section: 3, after: 4 },
    view: (data, words, { text }) => timeLine({
      lanes: data.lanes.map((lane) => ({ name: words.labels[lane.key as 'stopped' | 'fixed'], spans: lane.spans.map(([from, to, kind]) => ({ from: Number(from), to: Number(to), kind: String(kind) })) })),
      kinds: { ran: { role: 'a' as Role, name: words.labels.ran }, spare: { role: 'context' as Role, name: words.labels.spare } }, marks: data.marks.map((line) => ({ at: line.at, name: words.labels.job })),
      domain: data.domain, unit: words.labels.unit, mark: words.marks, tableHead: [text.experiment, words.labels.kind, words.labels.starts, words.labels.ends],
    }),
  },
  'honest-strip': {
    at: { section: 4, after: 2 },
    view: (data, words, { taskName }) => dotStrip({ rows: data.rows.map((row, index) => ({ name: row.key, role: (['a', 'c', 'b'] as const)[index], values: row.values, middle: row.middle })), domain: data.domain, unit: '%', middle: words.labels.middle, taskName, mark: words.marks, cloud: true, tableHead: [words.labels.grade, ...data.rows.map((row) => row.key)] }),
  },
})
