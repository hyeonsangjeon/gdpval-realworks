import files from '../../generated/note-charts/is-your-own-gpu-cheaper.json'
import { dotStrip, lines, scatter, unitGrid } from '../../components/notes/charts/forms'
import { bothWays } from '../../components/notes/charts/forms/bothWays'
import { change, say, written } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/is-your-own-gpu-cheaper'
import { charts as english } from '../en/charts/is-your-own-gpu-cheaper'
import { chartText, type ChartText } from './text'
import { noteCharts } from './define'

const range = (count: number, from = 0) => Array.from({ length: count }, (_, index) => from + index)
/** An amount of money: in cents under a dollar, in dollars from there on. The build gives four decimals, and half a tenth of a cent goes up. */
const money = (marks: { cents: string; dollars: string }, usd: number) => (usd < 0.995 ? say(marks.cents, { cents: written(Math.round(usd * 1000) / 10, 1) }) : say(marks.dollars, { dollars: written(usd, 2) }))
/** So many questions a day. Korean counts from ten thousand on in ten-thousands. */
const aDay = (marks: { few: string; many: string }, text: ChartText, count: number) => (count < 10_000 ? say(marks.few, { count }) : say(marks.many, { count: text === chartText.ko ? count / 10_000 : count }))

/** The charts of this note, in reading order. In all of them `a` is our model in its original size on the rented GPU (hollow: late, or before its extra training), `b` its compressed copy and `c` a paid API. */
export default noteCharts<'is-your-own-gpu-cheaper'>()(files, korean, english, {
  'serving-price-and-answers': {
    at: 'top',
    view: ({ apis, ours, untuned, floor }, { labels, marks }, { show }) => {
      const ways = [labels.way0, labels.way1, labels.way2, labels.way3, labels.way4, labels.way5, labels.way6, labels.way7, labels.way8]
      const things = [
        ...apis.map((api) => ({ name: show(api.model), usd: api.usd, right: api.right, kind: 0, rest: [api.lost, api.won, api.stopped, api.cut].map(String) as (string | null)[] })),
        ...ours.usd.map((usd, way) => ({ name: say(marks.ours, { way: ways[way] }), usd, right: ours.right, kind: 1, rest: [null, null, null, null] as (string | null)[] })),
        { name: labels.untuned, usd: untuned.usd, right: untuned.right, kind: 2, rest: [null, null, null, null] as (string | null)[] },
      ]
      return {
        ...scatter({
          // The scatter has an even axis, so it gets the doublings above one cent instead of the price.
          points: things.map(({ usd, right }, index) => [index, Math.log2(usd * 100), right]),
          x: { domain: [0, 8.6], name: labels.x, ticks: range(9).map((step) => ({ at: step, name: show(2 ** step) })) },
          y: { domain: [floor, 3009], name: labels.y, ticks: [floor, 2100, 2400, 2700, 3000].map((at) => ({ at, name: show(at) })) },
          groups: [{ role: 'c', name: labels.apis }, { role: 'a', name: labels.ours }, { role: 'a', look: 'outline', name: labels.untuned }], groupOf: (index) => things[index].kind,
          labels: [...apis.map((api, index) => ({ tasks: [index], name: show(api.model) })), { tasks: [apis.length + 8], name: labels.all }, { tasks: [apis.length], name: labels.single }],
          taskName: (index) => things[index].name, slots: (index) => ({ price: money(marks, things[index].usd) }), mark: marks,
        }),
        total: undefined,
        table: { head: [labels.model, labels.right, labels.price, labels.lost, labels.won, labels.stopped, labels.cut], rows: things.map((one) => [one.name, show(one.right), money(marks, one.usd), ...one.rest]) },
      }
    },
  },
  'serving-one-cent': {
    at: { section: 1, after: 2 },
    view: ({ rows }, { labels, marks }) => unitGrid({
      grids: rows.map(({ key, questions }, row) => ({ name: labels[key as 'one' | 'reuse' | 'eight' | 'batch'], tasks: range(questions, row * 1000), cells: range(questions).map(() => 0), end: say(marks.end, { count: questions }) })),
      states: [{ role: 'a', name: labels.answered }], columns: 50, taskName: () => '', slots: (_, row) => ({ count: rows[row].questions }), mark: marks, tableHead: [labels.how, labels.answered],
    }),
  },
  'serving-same-questions-again': {
    at: { section: 2, after: 2 },
    view: ({ original, compressed }, { labels, marks }) => {
      const line = (name: string, role: 'a' | 'b', values: readonly number[]) => ({ name, role, strong: true, points: values.map((value, place) => [place, value]), labels: values.map(String) })
      return lines({
        places: [labels.nothing, labels.shared, labels.all], lines: [line(labels.compressed, 'b', compressed), line(labels.original, 'a', original)],
        // The axis begins under zero, so that the numbers under the lower line have room.
        y: { domain: [-75, 600], ticks: [0, 200, 400, 600], name: labels.y }, band: { from: 2, to: 2 }, mark: { value: '{x}', name: '{all}', each: marks.each }, tableHead: [labels.stored, labels.compressed, labels.original],
      })
    },
  },
  'serving-in-time': {
    at: { section: 3, after: 1 },
    view: ({ asked, at, on, off }, { labels, marks }) => ({
      ...unitGrid({
        grids: at.map((count, row) => ({ name: say(marks.at, { count }), tasks: range(asked, row * asked), cells: range(asked).map((place) => (place < on.inTime[row] ? 0 : 1)), end: say(marks.end, { cents: written(on.cents[row], 1), per: 1000 }) })),
        states: [{ role: 'a', name: labels.met }, { role: 'a', look: 'outline', name: labels.late }], columns: 43, taskName: () => '', mark: { value: '{state}', name: marks.name }, tableHead: [labels.at],
      }),
      total: undefined,
      table: {
        head: [labels.at, labels.reuse, labels.met, labels.price, labels.middle, labels.slowest],
        rows: at.flatMap((count, row) => ([[on, labels.on], [off, labels.off]] as const).map(([one, name]) => [say(marks.at, { count }), name, String(one.inTime[row]), written(one.cents[row], 1), written(one.wait[row], 2), written(one.slowest[row], 2)])),
      },
    }),
  },
  'serving-line-at-the-door': {
    at: { section: 3, after: 3 },
    view: ({ at, original, compressed, middle, middleSmall }, { labels, marks }) => ({
      ...lines({
        lines: ([[labels.original, 'a', original], [labels.compressed, 'b', compressed]] as const).map(([name, role, values]) => ({ name, role, points: at.map((count, place) => [count, values[place]]) })),
        x: { domain: [0, 64], ticks: at.map((count) => [count, String(count)] as const), name: labels.x }, y: { domain: [0, 2], ticks: [0, 1, 2], name: labels.y },
        stops: at, stopName: (x) => say(marks.stop, { x }), mark: { value: '{x}', name: '{all}', each: marks.each }, tableHead: [labels.x, labels.original, labels.compressed],
      }),
      // The lines are the end of the queue. The middle of it stands in the table and in the caption.
      table: { head: [labels.x, labels.original, labels.compressed, labels.middle, labels.middleSmall], rows: at.map((count, place) => [say(marks.stop, { x: count }), ...[original, compressed, middle, middleSmall].map((values) => written(values[place], 2))]) },
    }),
  },
  'serving-only-the-seed': {
    at: { section: 5, after: 2 },
    view: ({ rows }, { labels, marks }) => {
      const names = labels as Readonly<Record<string, string>>
      const from = rows.map((_, row) => rows.slice(0, row).reduce((sum, one) => sum + one.lost + one.won, 0))
      return bothWays({
        rows: rows.map(({ key, lost, won }, row) => ({ name: names[key], note: say(marks.net, { net: change(won - lost) }), left: range(lost, from[row]), right: range(won, from[row] + lost) })), after: 1,
        left: { role: 'none', name: labels.lost, note: labels.lostNote }, right: { role: 'more', name: labels.won, note: labels.wonNote }, taskName: () => '', mark: { value: '{side}', name: '{row}' },
        table: { head: [labels.changed, labels.lost, labels.won, labels.net], rows: rows.map(({ key, lost, won }) => [names[key], lost, won, change(won - lost)]) },
      })
    },
  },
  'serving-idle-hours': {
    at: { section: 6, after: 2 },
    control: ({ stops, start, dayUsd, perSecond }, { labels, marks }, { text }) => ({
      kind: 'slide', name: labels.volume, from: 0, to: stops.length - 1, start, page: 3, back: labels.back,
      says: (stop) => {
        const exact = stops[stop] / perSecond / 60
        const minutes = Math.round(exact)
        const busy = stop === stops.length - 1 ? marks.always : exact < 1 ? say(marks.under, { minutes: 1 }) : minutes < 60 ? say(marks.minutes, { minutes }) : say(marks.hours, { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
        return say(marks.says, { questions: aDay(marks, text, stops[stop]), busy, per: 1000, price: money(marks, (dayUsd / stops[stop]) * 1000) })
      },
    }),
    view: ({ stops, dayUsd, ours, apis }, { labels, marks }, { show, text }, stop) => {
      const gpu = (dayUsd / stops[stop]) * 1000
      const all = [...apis.map((api) => ({ name: show(api.model), usd: api.usd, right: api.right, even: (api.even > stops[stops.length - 1] ? say(marks.beyond, { count: api.even }) : show(api.even)) as string | null, own: false })), { name: labels.gpu, usd: gpu, right: ours, even: null, own: true }].sort((one, other) => other.right - one.right)
      return {
        ...dotStrip({
          rows: all.map((one, index) => ({ name: one.name, role: one.own ? 'a' : one.usd < gpu ? 'c' : 'none', values: [[index, one.usd]], end: show(one.right) })),
          domain: [0.04, 200], doubling: true, pack: 'around', print: (value) => money(marks, value), split: gpu, axis: labels.axis,
          ticks: [0.1, 1, 10, 100].map((at) => ({ at, name: at < 1 ? say(marks.cents, { cents: at * 100 }) : say(marks.dollars, { dollars: at }) })),
          chosen: all.flatMap(({ own }, index) => (own ? [{ task: index, role: 'a' as const }] : [])), keys: [{ role: 'a', name: labels.gpu }, { role: 'c', name: labels.cheaper }, { role: 'none', look: 'solid', name: labels.dearer }],
          taskName: (index) => all[index].name, mark: { value: '{value}', name: '{task}' }, tableHead: [labels.model],
        }),
        total: undefined,
        alt: say(marks.alt, { questions: aDay(marks, text, stops[stop]), per: 1000, price: money(marks, gpu), cheaper: all.filter(({ own, usd }) => !own && usd < gpu).length }),
        table: { head: [labels.model, labels.right, labels.price, labels.even], rows: all.map((one) => [one.name, show(one.right), money(marks, one.usd), one.even]) },
      }
    },
  },
})
