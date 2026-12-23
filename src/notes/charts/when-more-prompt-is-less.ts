import files from '../../generated/note-charts/when-more-prompt-is-less.json'
import { lines, scatter, stateMap } from '../../components/notes/charts/forms'
import { bothWays } from '../../components/notes/charts/forms/bothWays'
import { bandNames } from '../../components/notes/charts/forms/parts'
import { textPages } from '../../components/notes/charts/forms/textPages'
import { say } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/when-more-prompt-is-less'
import { charts as english } from '../en/charts/when-more-prompt-is-less'
import { noteCharts } from './define'

/**
 * The charts of this note, in reading order. In all of them `a` is what
 * LibreOffice did, `b` the confidence number and `c` the page count.
 */
export default noteCharts<'when-more-prompt-is-less'>()(files, korean, english, {
  'prompt-instruction-text': {
    at: { section: 1, after: 3 },
    view: ({ paragraphs, pages, counts }, { labels, marks }) => {
      // The paragraphs of the long instructions from the first to the last, then the one that was revised.
      const names = [
        labels.files, labels.summary, labels.characters, labels.pictures, labels.makePdf, labels.fonts, labels.answer, labels.brief, labels.types, labels.videos, labels.before,
        labels.stepOne, labels.stepTwo, labels.stepThree, labels.stepFour, labels.stepFive, labels.again, labels.every, labels.writeNumber, labels.references, labels.stepTwoRevised,
      ]
      return textPages({
        pages: [{ name: labels.short, note: labels.shortWords, paragraphs: pages[0] }, { name: labels.long, note: labels.longWords, paragraphs: pages[1] }, { name: labels.revised, note: labels.revisedWords, paragraphs: pages[2] }],
        // The rules and the checks are one state in the drawing and two lines in the table.
        paragraphs: paragraphs.map(({ part, words }, index) => ({ part: [2, 3, 3, 0, 1][part], words, name: names[index] })),
        parts: [
          { role: 'a', name: labels.libreoffice, key: labels.libreofficeKey }, { role: 'b', name: labels.confidence, key: labels.confidenceKey },
          { role: 'context-strong', name: labels.inShort, key: labels.inShortKey }, { role: 'context', name: labels.others, key: labels.othersKey },
        ],
        named: [
          { spans: [[4, 4]], name: labels.pdf, strong: true }, { spans: [[2, 3], [5, 8]], name: labels.theRules }, { spans: [[11, 11]], name: labels.image, strong: true },
          { spans: [[9, 10], [12, 17]], name: labels.theChecks }, { spans: [[18, 18]], name: labels.number, strong: true },
        ],
        changed: { page: 2, paragraph: 20, name: labels.changed },
        mark: marks,
        table: { head: [labels.part, labels.short, labels.long, labels.revised], rows: [labels.inShort, labels.rules, labels.checks, labels.libreoffice, labels.confidence].map((name, part) => [name, ...counts.map((own) => own[part] || null)]) },
      })
    },
  },
  'prompt-same-tasks-twice': {
    at: { section: 2, after: 3 },
    view: ({ pairs }, { labels, marks }, { taskName }) => {
      const rows = [labels.sameRuns, labels.firstRuns, labels.secondRuns, labels.revisedRuns].map((note, index) => ({ name: index ? labels.changed : labels.same, note, left: pairs[index].better, right: pairs[index].worse }))
      return bothWays({
        rows, after: 1, taskName, mark: marks,
        left: { role: 'none', name: labels.better, note: labels.betterNote }, right: { role: 'less', name: labels.worse, note: labels.worseNote },
        table: {
          head: [labels.runs, labels.better, labels.worse, labels.failedBoth, labels.succeededBoth],
          rows: rows.map(({ name, note, left, right }, index) => [say(marks.pair, { name, runs: note }), left.length, right.length, String(pairs[index].failedBoth), String(pairs[index].succeededBoth)]),
        },
      })
    },
  },
  'prompt-pdf-tasks': {
    at: { section: 3, after: 3 },
    view: ({ pdf, rest, known, unknown, asked, installed }, { labels, marks }) => {
      const places = [labels.short, labels.first, labels.second, labels.revised]
      const lineOf = ({ failed, share }: typeof pdf) => ({ points: share.map((value, run) => [run, value]), labels: failed.map((tasks) => say(marks.count, { tasks })) })
      const drawn = lines({
        places,
        lines: [{ name: labels.pdf, role: 'a', strong: true, ...lineOf(pdf) }, { name: labels.rest, role: 'context', ...lineOf(rest) }],
        y: { domain: [0, 50], ticks: [0, 10, 20, 30, 40, 50], unit: '%', name: labels.share }, band: { from: 1, to: 2 },
        facts: [{ name: labels.asked, yes: asked }, { name: labels.installed, yes: installed }],
        mark: { value: marks.value, name: marks.name, each: marks.each }, tableHead: [labels.runs, labels.pdf, labels.rest],
      })
      return {
        ...drawn,
        legend: [...(drawn.legend ?? []), { name: labels.yes, shape: 'dot' }, { name: labels.no, role: 'none', shape: 'dot' }],
        table: {
          head: [labels.runs, labels.pdf, labels.rest, labels.known, labels.unknown],
          rows: places.map((name, run) => [name, ...[pdf, rest].map(({ failed, share }) => say(marks.cell, { tasks: failed[run], share: share[run] })), ...[known, unknown].map((own) => say(marks.tasks, { tasks: own[run] }))]),
        },
      }
    },
  },
  'prompt-failed-tasks': {
    at: { section: 3, after: 5 },
    view: ({ order, ids, rows, often }, { labels, marks }, { taskName, cause }) => {
      const states = [labels.ended, labels.libreoffice, labels.confidence, labels.pages, cause('other')]
      const runs = [labels.short, labels.first, labels.second, labels.revised]
      return {
        ...stateMap({
          states: [{ role: 'context', name: states[0], quiet: true }, { role: 'a', name: states[1] }, { role: 'b', name: states[2] }, { role: 'c', name: states[3] }, { role: 'context', name: states[4] }],
          columns: order.map(taskName), blocks: [{ name: labels.often, columns: often }, { name: labels.once, columns: order.length - often }],
          rows: runs.map((name, run) => ({ name, cells: rows[run] })), counts: true, stack: true, rowHeight: 28, mark: { value: marks.value, name: marks.name }, tableHead: [labels.what, ...states.slice(1)],
        }),
        // First how many tasks each cause stopped, then what became of each task.
        table: {
          head: [labels.what, ...runs],
          rows: [
            ...states.slice(1).map((name, state) => [name, ...rows.map((own) => own.filter((cell) => cell === state + 1).length || null)]),
            ...order.map((task, column) => [say(marks.task, { task: taskName(task), id: ids[column] }), ...rows.map((own) => states[own[column]])]),
          ],
        },
      }
    },
  },
  'prompt-confidence-number': {
    at: { section: 5, after: 2 },
    view: ({ pairs, step, bands }, { labels, marks }, { taskName }) => {
      const drawn = scatter({ points: pairs, role: 'b', diagonal: true, edges: step, x: { domain: [0, 100], name: labels.x, bands }, y: { domain: [0, 100], name: labels.y }, bands, taskName, mark: marks })
      return {
        ...drawn,
        legend: [{ name: labels.same, shape: 'rule' }, { name: labels.bars, role: 'b', look: 'half' }],
        // The bands of the second number are the columns, and one head says so for all of them.
        table: { ...drawn.table, head: [labels.table, ...bandNames([0, ...bands, 100], pairs.map(([, , second]) => second))] },
      }
    },
  },
  'prompt-length': {
    at: { section: 5, after: 3 },
    view: ({ rows }, { labels, marks }, { text, show }) => {
      const at = (...ids: string[]) => rows.flatMap((row, index) => (ids.includes(row.id) ? [index] : []))
      const late = at('exp017', 'exp018', 'exp019', 'exp020')
      return scatter({
        points: rows.map((row, index) => [index, row.words, row.failed]),
        x: { domain: [0, 950], name: labels.x, ticks: [0, 200, 400, 600, 800].map((value) => ({ at: value, name: show(value) })) }, y: { domain: [0, 80], name: labels.y },
        groups: [{ role: 'ink', name: labels.before }, { role: 'none', name: labels.after }], groupOf: (run) => Number(rows[run].after),
        labels: [
          { tasks: at('exp003'), name: labels.exp003 }, { tasks: at('exp004'), name: labels.exp004 }, { tasks: at('exp005'), name: labels.exp005 },
          ...['exp006', 'exp007', 'exp008', 'exp009', 'exp011'].map((id) => ({ tasks: at(id), name: id })), { tasks: late, name: labels.late },
        ],
        arrows: [{ from: at('exp004'), to: late }, { from: at('exp006'), to: at('exp007') }],
        taskName: (run) => rows[run].id, slots: (run) => ({ day: show(rows[run].date), atEnd: rows[run].atEnd, reruns: rows[run].reruns }), mark: marks,
        each: { head: [text.experiment, labels.words, labels.failed, labels.atEnd, labels.reruns, text.day_of], cells: (run) => [String(rows[run].atEnd), String(rows[run].reruns), show(rows[run].date)] },
      })
    },
  },
})
