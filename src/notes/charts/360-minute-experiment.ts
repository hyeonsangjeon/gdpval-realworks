import files from '../../generated/note-charts/360-minute-experiment.json'
import { dotStrip, flow, lines, unitGrid } from '../../components/notes/charts/forms'
import { percent } from '../../components/notes/charts/forms/parts'
import { runningOrder } from '../../components/notes/charts/forms/runningOrder'
import { say } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/360-minute-experiment'
import { charts as english } from '../en/charts/360-minute-experiment'
import { noteCharts } from './define'

/** The charts of this note, in reading order. In all of them `a` is the experiment of May and `b` that of July. `c` is a task that failed for whatever reason: it has neither the colour of a low score nor that of an error. */
export default noteCharts<'360-minute-experiment'>()(files, korean, english, {
  'runtime-one-pass-against-the-limit': {
    at: { section: 1, after: 1 },
    view: ({ passes, stop, limit, film }, { labels, marks }, { text, show }) => {
      const roles = ['context', 'context', 'a', 'b'] as const
      const minutes = (value: number) => say(marks.minutes, { minutes: value })
      return {
        ...lines({
          lines: passes.map((pass, index) => ({
            name: say(marks.line, { month: show(pass.month), run: pass.id }), role: roles[index],
            points: [[0, 0], ...pass.minutes.map((value, place) => [value, place + 1])], end: [show(pass.month), pass.id, minutes(pass.all)],
          })),
          x: { domain: [0, 380], ticks: [0, 1, 2, 3, 4, 5, 6].map((hour) => [hour * 60, hour ? say(marks.hours, { hours: hour }) : show(0)] as const), name: labels.x },
          y: { domain: [0, 220], ticks: [0, 55, 110, 165, 220], name: labels.y },
          limits: [{ at: stop, name: labels.stop }, { at: limit, name: labels.limit }], band: { from: stop, to: 380 }, notes: [{ at: [film.minute, film.task], text: labels.film }, { at: [stop, passes[3].done], text: labels.reached }],
          stops: Array.from({ length: 37 }, (_, index) => (index + 1) * 10), stopName: minutes,
          mark: { value: marks.value, name: marks.name, each: marks.each }, tableHead: [text.experiment],
        }),
        table: {
          head: [text.experiment, text.model, labels.half, labels.all, labels.done, labels.whole],
          rows: passes.map((pass) => [say(marks.line, { month: show(pass.month), run: pass.id }), show(pass.model), minutes(pass.half), minutes(pass.all), show(pass.done), minutes(pass.whole)]),
        },
      }
    },
  },
  'runtime-time-per-task-by-industry': {
    at: { section: 2, after: 3 },
    view: ({ rows, quick, longest, ended }, { labels, marks }, { text, sector, states, taskName }) => {
      const ends = states('success', 'failed', 'error')
      const inSeconds = (value: number) => say(marks.seconds, { seconds: Math.round(value) })
      const print = (value: number) => {
        const all = Math.round(value)
        const [minutes, seconds] = [Math.floor(all / 60), all % 60]
        return minutes ? say(seconds ? marks.both : marks.minutes, { minutes, seconds }) : inSeconds(value)
      }
      const strip = dotStrip({
        rows: rows.map((row) => ({ name: sector(row.sector), role: 'b', values: row.values, middle: row.middle, average: row.average, note: say(marks.average, { seconds: Math.round(row.average) }) })),
        domain: [18, 1000], doubling: true, ticks: [30, 60, 120, 240, 480, 960].map((at) => ({ at, name: print(at) })), pack: 'around', print, split: quick,
        middle: text.middleKey, average: text.average, chosen: [{ task: longest, name: labels.film }],
        taskName, slots: (task) => ({ end: ends[ended[task]].name }), mark: { value: marks.value, name: marks.name }, tableHead: [text.sector],
      })
      return {
        ...strip,
        legend: [...strip.legend ?? [], { name: labels.line, shape: 'rule' }],
        // The averages in seconds, as the text of the note and the caption give them.
        table: {
          head: [text.sector, text.tasks, text.average, text.middle, labels.shortest, labels.longest],
          rows: rows.map((row) => {
            const seconds = row.values.map(([, value]) => value)
            return [sector(row.sector), row.values.length, inSeconds(row.average), inSeconds(row.middle), print(Math.min(...seconds)), print(Math.max(...seconds))]
          }),
        },
      }
    },
  },
  'runtime-first-pass-to-final-record': {
    at: { section: 3, after: 3 },
    view: ({ may, july }, { labels, marks }, { text, states }) => {
      const [success, , error] = states('success', 'failed', 'error')
      // What failed in the first pass was an error or a low score, so it has the colour of neither.
      const first = [success, { role: 'context' as const, name: labels.failed }, { role: 'none' as const, name: labels.waiting }]
      const end = [success, { role: 'failed' as const, name: labels.low }, error]
      const panel = (name: string, links: readonly (readonly number[])[], left: typeof first) => ({
        name, columns: [{ name: labels.first, nodes: left }, { name: labels.end, nodes: end }], paths: links.map(([from, to, count]) => ({ through: [from, to], count })),
      })
      return flow({ panels: [panel(labels.mayPanel, may, first.slice(0, 2)), panel(labels.julyPanel, july, first)], mark: marks, tableHead: [text.experiment, labels.first, labels.end, text.tasks] })
    },
  },
  'runtime-same-tasks-failed-twice': {
    at: { section: 3, after: 4 },
    view: ({ kinds, may, july }, { labels, marks }, { text, industries, taskName }) => {
      const record = (score: number | null) => (score === null ? text.states.error : say(marks.score, { score }))
      return unitGrid({
        grids: industries.map((industry) => {
          const own = [...industry.tasks].sort((a, b) => kinds[a] - kinds[b] || a - b)
          return { name: industry.name, tasks: own, cells: own.map((task) => kinds[task]), end: say(marks.twice, { count: own.filter((task) => kinds[task] === 0).length }) }
        }),
        states: [
          { role: 'c', name: labels.both }, { role: 'c', look: 'half', name: labels.onlyMay },
          { role: 'c', look: 'outline', name: labels.onlyJuly }, { role: 'context', look: 'soft', name: labels.neither },
        ],
        columns: 25, taskName, slots: (task) => ({ before: labels.may, after: labels.july, may: record(may[task]), july: record(july[task]) }),
        mark: { value: marks.value, name: marks.name }, tableHead: [text.sector, labels.both, labels.onlyMay, labels.onlyJuly, labels.neither],
      })
    },
  },
  'runtime-where-the-first-pass-stops': {
    at: { section: 4, after: 1 },
    control: ({ places, stop: start }, { labels, marks }) => ({
      kind: 'slide', name: labels.where, from: 1, to: places.length - 1, start, page: 5, back: labels.back,
      says: (stop) => say(marks.says, { stop, missing: places.length - stop, share: percent(places.length - stop, places.length) }),
    }),
    view: ({ places, stop: actual }, { labels, marks }, { text, industries, show }, stop) => {
      const total = places.length
      const endOf = (missing: number, count: number) => say(missing === 0 ? marks.endNone : missing === count ? marks.endAll : marks.endSome, { count, missing })
      const endOfIndustry = (tasks: readonly number[]) => endOf(tasks.filter((task) => places[task] > stop).length, tasks.length)
      return {
        ...runningOrder({
          rows: industries.map(({ name, jobs }) => ({ name, blocks: jobs.map((job) => ({ name: job.name, from: Math.min(...job.tasks.map((task) => places[task])) })) })),
          endOf, total, size: 5, stop, stopName: say(marks.stop, { stop }), actual: { at: actual, name: labels.actual },
          ran: { role: 'context', name: labels.ran }, missing: { role: 'less-2', name: labels.missing }, sumName: text.sum,
          ticks: [1, 50, 100, 150, 200].map((at) => ({ at, name: show(at) })), axis: labels.axis, mark: marks, tableHead: [text.sector, labels.ran, labels.missing, labels.share],
        }),
        alt: say(marks.alt, { total, stop, missing: total - stop, all: industries.map(({ name, tasks }) => say(marks.each, { row: name, end: endOfIndustry(tasks) })).reduce((list, one) => say(marks.and, { list, one })) }),
      }
    },
  },
})
