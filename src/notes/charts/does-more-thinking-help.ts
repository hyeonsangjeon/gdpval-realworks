import files from '../../generated/note-charts/does-more-thinking-help.json'
import { dotStrip, lines, stateMap } from '../../components/notes/charts/forms'
import { causeRows } from '../../components/notes/charts/forms/causeRows'
import { say, written, type Role } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/does-more-thinking-help'
import { charts as english } from '../en/charts/does-more-thinking-help'
import { noteCharts } from './define'

/** One of the names a chart keeps under the code the build sends. */
const nameIn = (names: Readonly<Record<string, string>>, code: string) => {
  if (!names[code]) throw new Error(code)
  return names[code]
}
/** Hidden tokens go from the second step of "how much" to the last one: the first is nearly the ground. */
const STEPS = [1, 3, 4, 6]
/** Each of the twenty questions was asked three times at each setting. */
const TRIES = [1, 2, 3]

/** The charts of this note, in reading order. */
export default noteCharts<'does-more-thinking-help'>()(files, korean, english, {
  'effort-every-request': {
    at: { section: 1, after: 2 },
    view: ({ settings, rows }, { labels, marks }, { show }) => {
      const amounts = [labels.few, labels.some, labels.more, labels.most].map((name, step) => ({ amount: STEPS[step], name }))
      return {
        ...stateMap({
          states: [{ role: 'context', name: labels.zero, quiet: true }, ...amounts, { role: 'failed', look: 'crossed', name: labels.wrong }, { role: 'error', look: 'outline', name: labels.refused }],
          columns: settings.flatMap((setting) => TRIES.map((attempt) => say(marks.at, { setting: show(setting), attempt }))),
          blocks: settings.map((setting) => ({ name: show(setting), columns: TRIES.length })),
          rows: rows.map((row) => ({ name: nameIn(labels, row.question), cells: row.cells, values: row.hidden.map((hidden, place) => say(marks.cell, { hidden, seconds: written(row.tenths[place] / 10, 1) })) })),
          follow: 'row', mark: { value: marks.value, name: marks.name }, tableHead: [labels.question, ...amounts.map((one) => one.name), labels.wrong, labels.refused],
        }),
        legend: [{ role: 'context', look: 'soft', name: labels.zero }, ...amounts, { role: 'failed', look: 'crossed', name: labels.wrong }, { role: 'error', look: 'outline', name: labels.refused }], legendTitle: labels.hidden,
      }
    },
  },

  'effort-price-of-a-request': {
    at: 'top',
    view: ({ settings, questions, rows, longest, requests }, { labels, marks }) => {
      const money = (value: number) => say(marks.money, { amount: written(value, 2) })
      return dotStrip({
        rows: rows.map((row) => ({ name: row.setting, role: 'a', values: row.values, average: row.average, middle: row.middle, end: money(row.average), lane: row.lane })),
        domain: [0.5, 8.6], doubling: true, ticks: [0.5, 1, 2, 4, 8].map((at) => ({ at, name: money(at) })), pack: 'around', print: money, axis: labels.axis,
        average: labels.average, middle: labels.middle, lane: { name: labels.refused, mark: { value: marks.refused, name: marks.name } }, chosen: longest.map((task) => ({ task, name: nameIn(labels, questions[requests[task][0]]) })),
        taskName: (task) => { const [question, setting, attempt, hidden] = requests[task]; return say(marks.dot, { question: nameIn(labels, questions[question]), setting: settings[setting], attempt, hidden }) },
        mark: { value: marks.value, name: marks.name }, tableHead: [labels.setting, labels.asked, labels.refused, labels.average, labels.middle, labels.lowest, labels.highest],
      })
    },
  },

  'effort-same-setting': {
    at: { section: 3, after: 1 },
    view: ({ places, lines: all, takes }, { labels, marks }, { show }) => {
      const names = [labels.several, labels.short, labels.middle, labels.sol, labels.astra]
      const roles: Exclude<Role, 'none'>[] = ['a', 'ink', 'context', 'b', 'c']
      // Printed are the numbers of GPT-5.2: all but the 0 of its upper line, and of the lower one the last, which is in the title.
      const said = [(all: string[]) => all.map((text, at) => (at ? text : '')), (all: string[]) => all.map((text, at) => (at === all.length - 1 ? text : ''))]
      return {
        ...lines({
          places,
          lines: all.map(({ points }, index) => ({ name: names[index], role: roles[index], strong: index === 0, points, labels: said[index]?.(points.map(([, thought]) => show(thought))) })),
          y: { domain: [-7, 62], ticks: [0, 15, 30, 45, 60], name: labels.axis },
          facts: takes.map(({ model, yes }) => ({ name: show(model), yes })),
          mark: { value: marks.value, name: marks.name, each: marks.each }, tableHead: [labels.setting, ...names],
        }),
      }
    },
  },

  'effort-lost-points': {
    at: { section: 4, after: 2 },
    view: ({ met, missed }, { labels, marks }, { show }) => {
      const why: Readonly<Record<string, string>> = { 'one-sentence': marks.sentence, 'a-and-b': marks.variables, other: marks.other }
      const items = (row: typeof met[number]) => row.items.map((item) => ({ task: item.index, slots: { points: item.points, model: show(item.model), setting: item.setting === item.model ? '' : say(marks.setting, { setting: item.setting }), attempt: item.attempt, why: nameIn(why, item.reason) } }))
      return causeRows({
        groups: [
          { name: labels.met, state: { role: 'a', name: labels.met }, rows: met.map((row) => ({ name: nameIn(labels, row.question), items: items(row) })) },
          { name: labels.missed, state: { role: 'failed', name: labels.missed }, rows: missed.map((row) => ({ name: labels.missedLogin, items: items(row) })) },
        ],
        taskName: String, mark: { value: marks.value, name: marks.name },
        table: { head: [labels.question, labels.met, labels.missed], rows: met.map((row) => [nameIn(labels, row.question), row.items.length, missed.find((one) => one.question === row.question)?.items.length ?? 0]) },
      })
    },
  },

  'effort-never-arrived': {
    at: { section: 5, after: 3 },
    view: ({ rows, from, to }, { labels, marks }, { show }) => {
      const runs = rows.flatMap((row) => row.runs)
      const when = (run: typeof runs[number]) => say(marks.when, { id: run.id, day: show(run.day) })
      const ends = [from, to]
      return {
        ...dotStrip({
          rows: rows.map((row, index) => ({ name: show(row.model), role: index === 0 ? 'a' : 'context-strong', values: row.runs.map((run) => [runs.indexOf(run), run.passed]) })),
          domain: ends, ticks: [from, 155, 160, 165, to].map((at) => ({ at, name: show(at) })), axis: labels.axis,
          chosen: runs.map((run, task) => ({ task, name: nameIn(labels, run.label) })),
          taskName: (task) => say(marks.run, { when: when(runs[task]), label: nameIn(labels, runs[task].label) }),
          mark: { value: marks.value, name: marks.name }, tableHead: [labels.passed, ...rows.map((row) => show(row.model))],
        }),
        total: undefined,
        table: { head: [labels.model, labels.experiment, labels.label, labels.passed], rows: rows.flatMap((row) => row.runs.map((run) => [show(row.model), when(run), nameIn(labels, run.label), String(run.passed)])) },
      }
    },
  },

  'effort-long-thinking': {
    at: { section: 6, after: 1 },
    control: ({ stops, start }, { labels, marks }) => ({ kind: 'slide', name: labels.where, from: 0, to: stops.length - 1, start, page: 2, back: labels.back, says: (place) => say(marks.says, { stop: stops[place] }) }),
    view: ({ stops, rows }, { labels, marks }, { show }, place) => {
      const stop = stops[place]
      let task = 0
      return {
        ...dotStrip({
          // The name is always wider than the note under it, so the dots stay where they are while the reader moves the line.
          rows: rows.map(({ model, wrong, from, found }) => ({
            name: say(marks.row, { model: show(model), wrong: wrong.length }), role: 'failed', note: say(marks.note, { look: from[place], found: found[place] }),
            values: wrong.filter((hidden) => hidden > 0).map((hidden) => [task++, hidden]), lane: wrong.filter((hidden) => hidden === 0).map(() => task++),
          })),
          domain: [8, 2048], doubling: true, ticks: [8, 32, 128, 512, 2048].map((at) => ({ at, name: show(at) })), pack: 'around', split: stop, roleOf: (value) => (value >= stop ? 'failed' : 'context-strong'), print: written, axis: labels.axis,
          keys: [{ role: 'failed', name: labels.found }, { role: 'context-strong', name: labels.missed }], lane: { name: labels.lane, mark: { value: marks.none, name: marks.name } },
          taskName: () => labels.wrong, mark: { value: marks.value, name: marks.name }, tableHead: [labels.model, labels.wrong, labels.lane, '–', '×'],
        }),
        total: undefined,
        table: { head: [labels.model, labels.answers, labels.all, labels.foundHead, labels.wrong], rows: rows.map(({ model, answered, wrong, from, found }) => [show(model), from[place], answered, found[place], wrong.length]) },
      }
    },
  },
})
