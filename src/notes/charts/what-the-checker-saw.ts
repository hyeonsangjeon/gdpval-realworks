import files from '../../generated/note-charts/what-the-checker-saw.json'
import { dumbbell, flow, histogram, scatter } from '../../components/notes/charts/forms'
import { causeRows } from '../../components/notes/charts/forms/causeRows'
import { pageColumns } from '../../components/notes/charts/forms/pageColumns'
import { stillsOnFilm } from '../../components/notes/charts/forms/stillsOnFilm'
import { legendOf } from '../../components/notes/charts/forms/looks'
import { say, written, type State } from '../../components/notes/charts/view'
import { charts as english } from '../en/charts/what-the-checker-saw'
import { charts as korean } from '../ko/charts/what-the-checker-saw'
import { noteCharts } from './define'

/** The name of a task or an item, which stands among the labels under the first eight characters of its id. */
const nameOf = (labels: Readonly<Record<string, string>>, id: string) => {
  if (!labels[id]) throw new Error(id)
  return labels[id]
}

/**
 * `a` is what was seen as a picture and `b` is video. Context is what was not
 * seen, or was settled by words. Full and lost points are `success` and
 * `failed`, as in the other notes.
 */
export default noteCharts<'what-the-checker-saw'>()(files, korean, english, {
  'seen-travel-plan-checks': {
    at: { section: 1, after: 2 },
    view: ({ groups }, { labels, marks }) => {
      const kinds = [{ name: labels.words, note: labels.wordsNote, role: 'context-strong' }, { name: labels.both, note: labels.bothNote, role: 'a' }, { name: labels.picture, note: labels.pictureNote, role: 'a' }] as const
      // The two items that ask for the daily photo are one question, so that one lights up with the other.
      const same = groups[1][1][0]
      const flat = groups.flatMap((items) => items)
      const drawn = causeRows({
        groups: groups.map((items, g) => ({
          name: kinds[g].name, state: { role: kinds[g].role, name: kinds[g].name },
          rows: [{ name: kinds[g].note, items: items.map(([item, got, of]) => ({
            task: nameOf(labels, String(item)) === nameOf(labels, String(same)) ? -1 : flat.findIndex((one) => one[0] === item), look: got === 0 ? 'outline' as const : undefined, slots: { what: nameOf(labels, String(item)), got: Number(got), of: Number(of) },
          })) }],
        })),
        taskName: () => '', mark: { value: marks.value, name: say(marks.name, { what: '{what}', cause: '{group}' }) },
        table: {
          head: [labels.kind, labels.count, labels.got, labels.of],
          rows: groups.map((items, g) => [kinds[g].name, items.length, ...[1, 2].map((column) => String(items.reduce((sum, item) => sum + Number(item[column]), 0)))]),
        },
      })
      return { ...drawn, legend: [{ role: 'context-strong', look: 'outline', name: labels.lost }] }
    },
  },
  'seen-pages-of-every-file': {
    at: 'top',
    control: ({ kinds }, { labels, marks }) => {
      const all = kinds.flat()
      const looks = (shown: number) => all.reduce((sum, [, pages, items]) => sum + Math.min(pages, shown) * items, 0)
      return {
        kind: 'slide', name: labels.slide, from: 0, to: Math.max(...all.map(([, pages]) => pages)), start: 1, page: 10, back: labels.back,
        says: (shown) => say(marks.says, { shown, files: all.length, whole: all.filter(([, pages]) => pages <= shown).length, looks: looks(shown) }),
      }
    },
    view: ({ kinds }, { labels, marks }, { taskName }, shown) => {
      const names = [labels.pdf, labels.xlsx, labels.docx, labels.pptx]
      const pagesOf = (g: number, most = Infinity) => kinds[g].reduce((sum, [, pages]) => sum + Math.min(pages, most), 0)
      return pageColumns({
        groups: kinds.map((own, g) => ({
          name: names[g], notes: [say(marks.files, { count: own.length }), say(marks.pages, { count: pagesOf(g) })],
          tallest: say(marks.tallest, { pages: Math.max(...own.map(([, pages]) => pages)) }), files: own,
        })),
        shown, seen: { role: 'a', name: labels.seen }, rest: { role: 'context', name: labels.rest },
        axis: { ticks: [20, 40, 60, 80], name: labels.axis }, phoneRows: [[0], [1], [2, 3]],
        taskName, mark: marks,
        tableHead: [labels.kind, labels.fileCount, labels.pageCount, labels.longest, labels.shown, labels.whole],
        row: (g) => [names[g], String(kinds[g].length), pagesOf(g), String(Math.max(...kinds[g].map(([, pages]) => pages))), String(pagesOf(g, shown)), String(kinds[g].filter(([, pages]) => pages <= shown).length)],
      })
    },
  },
  'seen-first-look-and-mark': {
    at: { section: 3, after: 1 },
    view: ({ panels }, { labels, marks }) => {
      const answers = [{ role: 'a', name: labels.yes }, { role: 'context', name: labels.partly }, { role: 'none', name: labels.no }] as const
      const points = [{ role: 'success', name: labels.full }, { role: 'context-strong', name: labels.part }, { role: 'failed', name: labels.none }] as const
      const lengths = [{ role: 'context-strong', name: labels.single }, { role: 'context-strong', name: labels.longer }] as const
      // From the top node of the middle down, so that no two bands of one answer cross.
      const paths = panels.flatMap((own, length) => own.map(([answer, mark, count]) => ({ through: [length, answer, mark], count }))).sort((one, other) => one.through[1] - other.through[1] || one.through[0] - other.through[0])
      const drawn = flow({
        panels: [{ columns: [{ name: labels.document, nodes: lengths }, { name: labels.answer, nodes: answers }, { name: labels.points, nodes: points }], paths: paths.map((path) => ({ ...path, soft: true })) }],
        mark: marks, tableHead: [labels.document, labels.answer, labels.points, labels.count],
      })
      // On a narrow phone the bars in the middle have no room for their names.
      return { ...drawn, legend: legendOf(answers), legendTitle: labels.answer }
    },
  },
  'seen-how-sure-it-was': {
    at: { section: 3, after: 3 },
    view: ({ steps, answers, files: documents }, { labels, marks }, { taskName }) => {
      const inSteps = (from: number, to: number) => steps.map((_, step) => answers.flatMap(([, , own], index) => (own === step && index >= from && index < to ? [index] : [])))
      const bins = steps.map((from, step) => (step === steps.length - 1 ? String(from) : `${from}–${steps[step + 1] - 1}`))
      return histogram({
        bins, down: true, series: [{ name: labels.files, tasks: inSteps(0, documents) }, { name: labels.films, tasks: inSteps(documents, answers.length) }],
        roleOf: () => 'a', taskName: (index) => taskName(answers[index][0]), slots: (index) => ({ sure: answers[index][1] }),
        mark: marks, axis: labels.axis, tableHead: [labels.sure, labels.files, labels.films],
      })
    },
  },
  'seen-stills-of-a-film': {
    at: { section: 4, after: 2 },
    view: ({ ad, shot }, { labels, marks }) => {
      const textOf = (text: number) => (text ? String(text) : labels.none)
      const nameText = (text: number) => (text ? String(text) : labels.nothing)
      const [fits, misses]: State[] = [{ role: 'b', look: 'soft', name: labels.fits }, { role: 'ink', look: 'outline', name: labels.misses }]
      const time = (at: number) => at.toFixed(2)
      const about = (still: number, screen: number) => (still === screen ? (still ? marks.fits : marks.blank) : !still ? marks.late : !screen ? marks.early : marks.misses)
      return stillsOnFilm({
        films: [{
          name: labels.ad, end: labels.adEnd, seconds: ad.seconds, ticks: [0, 5, 10, 15].map((at) => ({ at, name: say(marks.second, { at }) })),
          stretches: ad.screen.map(([from, to, text]) => ({ from, to, text: textOf(text) })), full: Array.from({ length: Math.ceil(ad.seconds / ad.every) }, (_, index) => index * ad.every),
          stills: ad.stills.map(([printed, shown, still, screen]) => ({ printed, shown, text: textOf(still), fits: still === screen, value: say(marks.value, { shown }), about: say(about(still, screen), { printed: time(printed), still, screen }) })),
        }, {
          name: labels.shot, end: labels.shotEnd, seconds: shot.seconds, ticks: [0, 2, 4, 6, 8].map((at) => ({ at, name: say(marks.second, { at }) })),
          stretches: [{ from: 0, to: shot.vanishes, text: labels.before }, { from: shot.vanishes, to: shot.seconds, text: labels.after }], full: [0],
          stills: shot.stills.map(([printed, shown], index) => ({ printed, shown, text: '', fits: index === 0, value: say(marks.value, { shown }), about: say(marks.shot, { printed: time(printed) }) })),
        }],
        fits, misses, words: { full: labels.full },
        table: {
          head: [labels.film, labels.printed, labels.shown, labels.still, labels.screen],
          rows: [
            ...ad.stills.map(([printed, shown, still, screen]) => [labels.adName, time(printed), written(shown), nameText(still), nameText(screen)]),
            ...shot.stills.map(([printed, shown]) => [labels.shotName, time(printed), written(shown), labels.first, printed < shot.vanishes ? labels.before : labels.after]),
          ],
        },
      })
    },
  },
  'seen-how-far-a-mark-could-move': {
    at: { section: 5, after: 1 },
    view: ({ falls, rises }, { labels, marks }) => dumbbell({
      rows: [...falls, ...rises].map(([task, now, other, items]) => ({ name: nameOf(labels, String(task)), note: say(marks.items, { count: Number(items) }), from: Number(now), to: Number(other) })),
      groups: [{ name: labels.falls, rows: falls.length }, { name: labels.rises, rows: rises.length }],
      from: { role: 'ink', name: labels.now }, to: { role: 'none', name: labels.other }, domain: [55, 100], unit: '', difference: labels.difference, axis: { ticks: [60, 80, 100] },
      mark: marks, tableHead: [labels.row, labels.items, labels.now, labels.other, labels.difference],
    }),
  },
  'seen-making-and-checking-time': {
    at: { section: 6, after: 1 },
    view: ({ points, few, many, plan, slowestCheck, slowestMaking }, { labels, marks }, { taskName }) => scatter({
      points: points.map(([, making, checking], index) => [index, making, checking]),
      x: { domain: [0, 30], name: labels.making, bands: [5, 10, 15] }, y: { domain: [0, 55], name: labels.checking }, bands: [10, 20, 30], diagonal: true,
      groups: [{ role: 'a', look: 'outline', name: labels.few }, { role: 'a', name: labels.middle }, { role: 'ink', name: labels.many }], groupOf: (index) => (points[index][3] <= few ? 0 : points[index][3] < many ? 1 : 2),
      labels: [{ tasks: [plan], name: labels.plan }, { tasks: [slowestCheck], name: labels.slowestCheck }, { tasks: [slowestMaking], name: labels.slowestMaking }],
      taskName: (index) => taskName(points[index][0]), slots: (index) => ({ items: points[index][3] }), mark: marks,
    }),
  },
})
