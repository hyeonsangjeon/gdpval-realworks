import files from '../../generated/note-charts/why-build-a-sandbox.json'
import { countedPairs, dotStrip, flow, slope, stateMap } from '../../components/notes/charts/forms'
import { outcomeTable } from '../../components/notes/charts/forms/outcomeTable'
import { thin } from '../../components/notes/charts/forms/looks'
import { change, say, written } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/why-build-a-sandbox'
import { charts as english } from '../en/charts/why-build-a-sandbox'
import { noteCharts } from './define'

/** The sign over the group of errors at this place: ① is the first of the circled numbers. */
const signOf = (group: number) => String.fromCodePoint(0x2460 + group)

/** The charts of this note, in reading order. a is our server, b is Azure and c is the sandbox. In the map of errors a is a wrong guess about a file, which only ever happened on our server. */
export default noteCharts<'why-build-a-sandbox'>()(files, korean, english, {
  'sandbox-azure-time': {
    at: { section: 2, after: 1 },
    view: ({ domain, first, rows }, { labels, marks }, { text, taskName }) => {
      const names = [labels.again, labels.azure]
      const times = (value: number) => say(marks.seconds, { seconds: written(value, 1) })
      const seconds = (value: number, digits?: number) => say(marks.seconds, { seconds: change(value, digits) })
      return dotStrip({
        rows: rows.map((row, index) => ({
          name: names[index], role: index ? 'b' : 'a', values: row.seconds.map((value, task) => [task, Number((value - first[task]).toFixed(1))]), middle: row.middle,
          sides: [say(marks.shorter, { count: row.shorter }), say(marks.longer, { count: row.longer })],
        })),
        domain, unit: labels.unit, split: 0, cloud: true, roleOf: (value, row) => (value > 0 ? (row ? 'b' : 'a') : thin('context')), outside: marks.off, middle: text.middle,
        print: (value) => seconds(value, 1), ticks: [-20, 0, 20, 40, 60].map((at) => ({ at, name: seconds(at) })), axis: labels.change, bands: [-20, -10, 0, 10, 20, 30, 40, 50], joint: labels.to,
        taskName, slots: (task, row) => ({ first: times(first[task]), second: times(rows[row].seconds[task]) }), mark: { value: marks.value, name: marks.name }, tableHead: [labels.change, ...names],
      })
    },
  },

  'sandbox-azure-scores': {
    at: { section: 2, after: 4 },
    view: ({ steps, pairs, line }, { labels, marks }, { text }) => countedPairs({
      steps: [text.states.error, ...steps.map(String)], pairs, line, x: { name: labels.x, role: 'a' }, y: { name: labels.y, role: 'b' },
      corners: { x: labels.serverOnly, y: labels.azureOnly, both: labels.both, neither: labels.neither }, keys: [labels.above, labels.beside], mark: marks, tableHead: labels.head,
    }),
  },

  'sandbox-what-stopped': {
    at: { section: 3, after: 2 },
    view: ({ runs, groups, tasks, cells }, { labels, marks }, { text, cause, show, taskName }) => {
      const azure = runs.length - 1
      const nameOf = (run: number) => (run === azure ? labels.azure : runs[run].id)
      // The other errors are lighter than the wrong guesses, not only of another colour, so that the two are told apart in gray as well.
      const roles = groups.map((_, index) => (index ? 'context' as const : 'a' as const))
      const states = [{ role: 'context' as const, name: labels.fine, quiet: true }, ...groups.map((group, index) => ({ role: roles[index], name: cause(group.code) }))]
      return {
        ...stateMap({
          states, columns: tasks.map(taskName), blocks: groups.map((group, index) => ({ name: signOf(index), columns: group.tasks })), groups: [{ rows: azure }, { rows: 1 }],
          rows: runs.map((run, index) => ({ name: nameOf(index), note: show(run.date), strong: index === azure, cells: cells[index].map((group) => group + 1) })),
          mark: marks, tableHead: [text.experiment, ...groups.map((group) => cause(group.code))],
        }),
        // That the same tasks come back is what the chart is about, so the table keeps them apart: a count for each experiment would lose it.
        total: undefined,
        table: { head: [text.task, ...runs.map((_, run) => nameOf(run))], rows: tasks.map((task, column) => [taskName(task), ...cells.map((row) => (row[column] < 0 ? null : signOf(row[column])))]) },
        legend: groups.map((group, index) => ({ role: roles[index], name: say(index ? marks.kind : marks.guess, { sign: signOf(index), cause: cause(group.code), count: group.tasks }) })),
      }
    },
  },

  'sandbox-three-runs': {
    at: { section: 5, after: 3 },
    view: ({ paths }, { labels, marks }, { text, states, taskName }) => {
      const nodes = states('success', 'failed', 'error').map((state) => ({ ...state, role: 'context-strong' as const }))
      const columns = [{ name: labels.without, note: labels.mayNote, nodes }, { name: labels.with, note: labels.sandboxNote, nodes }, { name: labels.without, note: labels.laterNote, nodes }]
      const outcome = (path: typeof paths[number], run: number) => { const { name } = nodes[path.through[run]]; const score = path.scores[run]; return score === null ? name : say(marks.scored, { state: name, score }) }
      return {
        ...flow({
          lines: true, taskName,
          panels: [{ columns, paths: paths.map((path) => ({ through: path.through, count: 1, tasks: [path.task], role: (['context', 'a', 'c', 'context'] as const)[path.kind], name: say(marks.path, { may: outcome(path, 0), sandbox: outcome(path, 1), later: outcome(path, 2) }) })) }],
          legend: [{ role: 'a', name: labels.also, shape: 'line' }, { role: 'c', name: labels.only, shape: 'line' }, { role: 'context', name: labels.rest, shape: 'line' }],
          mark: marks, tableHead: [text.task],
        }),
        // The tasks that changed come first, as they are what the chart is about.
        table: { head: [text.task, labels.mayHead, labels.sandboxHead, labels.laterHead], rows: [...paths.filter(({ kind }) => kind === 1 || kind === 2), ...paths.filter(({ kind }) => kind === 0 || kind === 3)].map((path) => [taskName(path.task), ...columns.map((_, run) => outcome(path, run))]) },
      }
    },
  },

  'sandbox-nineteen-times': {
    at: { section: 5, after: 4 },
    view: ({ lines, average }, { labels, marks }, { text, taskName }) => slope({
      axis: { domain: [0, 260], ticks: [0, 60, 120, 180, 240], unit: labels.unit, digits: 1 },
      lines: lines.map(([task, from, to], index) => ({ task, from, to, role: to > from ? 'c' : 'context', name: index ? undefined : labels.top })),
      average: { from: average[0], to: average[1], name: text.average }, from: { name: labels.without, note: labels.withoutNote }, to: { name: labels.with, note: labels.withNote }, taskName,
      legend: [{ role: 'c', name: labels.longer }, { role: 'context', name: labels.shorter }], mark: marks, tableHead: [text.task, labels.without, labels.with, labels.change],
    }),
  },

  'sandbox-left-over': {
    at: { section: 6, after: 2 },
    view: ({ groups }, { labels, marks }, { text, states, cause }) => {
      const known = states('success', 'failed', 'error')
      const columns = [{ name: labels.may, role: 'a' as const }, { name: labels.sandbox, role: 'c' as const, picked: true }, { name: labels.july, role: 'a' as const }]
      const ends = { web: labels.webBoth, files: labels.filesBoth, code: labels.codeBoth }
      const kinds = { web: labels.webKind, files: labels.filesKind, code: labels.codeKind }
      return outcomeTable({
        columns, states: known.map((state, index) => ({ ...state, look: (['solid', 'soft', 'outline'] as const)[index] })),
        groups: groups.map((group) => ({
          name: labels[group.code as keyof typeof ends], short: kinds[group.code as keyof typeof ends], end: ends[group.code as keyof typeof ends], ended: group.both,
          rows: group.rows.map((row) => ({
            name: labels[row.id as keyof typeof labels],
            cells: row.cells.map((cell) => {
              const state = known.findIndex((one) => one.role === cell.state)
              const { name } = known[state]
              return { state, text: cell.score === null ? name : String(cell.score), says: cell.cause && cell.cause !== 'other' ? say(marks.stopped, { state: name, cause: cause(cell.cause) }) : cell.score === null ? name : say(marks.scored, { state: name, score: cell.score }) }
            }),
          })),
        })),
        mark: { value: marks.value, name: marks.name }, tableHead: [text.task, labels.kind, ...columns.map((column) => column.name)],
      })
    },
  },
})
