import files from '../../generated/note-charts/how-far-to-trust-an-ai-grade.json'
import { dotStrip, dumbbell, histogram, lines, stackedRows, stateMap } from '../../components/notes/charts/forms'
import { say, written } from '../../components/notes/charts/view'
import { charts as english } from '../en/charts/how-far-to-trust-an-ai-grade'
import { charts as korean } from '../ko/charts/how-far-to-trust-an-ai-grade'
import { noteCharts } from './define'

const KINDS = ['a', 'b', 'c'] as const

/**
 * The charts of this note, in reading order; the first stands above the text. In all of them `a` is the same
 * model grading again, `b` another model and `c` a grader that could read
 * something else. A verdict has the colours of a result: met, partly met, not
 * met, and hollow where there is none. No chart sets the answers of two models
 * beside each other by the name of the model.
 */
export default noteCharts<'how-far-to-trust-an-ai-grade'>()(files, korean, english, {
  'judge-expert-grades': {
    at: 'top',
    view: ({ bins, tasks, grades, named }, { labels, marks }, { taskName }) => {
      const gradeOf = new Map(grades.map(([task, grade]) => [task, grade]))
      return {
        ...histogram({
          bins: bins.map(String), series: [{ name: labels.answers, tasks }], numbers: [], roleOf: () => 'context-strong', axis: labels.axis,
          rings: [
            { task: named.cut, name: labels.cut }, { task: named.deductions, name: labels.deductions }, ...named.films.map((task) => ({ task, name: labels.film })),
            { task: named.pictures, name: labels.pictures }, { task: named.drawings, name: labels.drawings }, { task: named.full, name: labels.full },
          ],
          taskName, slots: (task) => ({ grade: gradeOf.get(task) ?? '–' }), mark: { value: marks.value, name: marks.name }, tableHead: [labels.grade, labels.count],
        }),
        table: { head: [labels.grade, labels.count], rows: bins.map((from, index) => [say(marks.band, { from, to: index === bins.length - 1 ? 100 : from + 4.99 }), tasks[index].length]) },
      }
    },
  },
  'judge-what-moves-a-grade': {
    at: { section: 2, after: 3 },
    view: ({ rows }, { labels, marks }, { text, taskName }) => {
      const names: Readonly<Record<string, string>> = {
        'same-day': labels.sameDay, 'four-days': labels.fourDays, weeks: labels.weeks, 'mini-larger': labels.miniLarger, 'larger-sol': labels.largerSol, 'sol-astra': labels.solAstra,
        'excerpt-files': labels.excerptFiles, repaired: labels.repaired, 'program-changed': labels.programChanged,
      }
      // One answer stands in several rows, so a dot is its row and its place in it.
      const dots = rows.flatMap((row, index) => row.answers.map(([task, from, to], place) => ({ id: index * 1000 + place, row: index, task, from, to, move: Math.round(Math.abs(to - from) * 100) / 100 })))
      const dotOf = new Map(dots.map((dot) => [dot.id, dot]))
      const moved = (row: number, still: boolean) => dots.filter((dot) => dot.row === row && still === dot.move < 0.1)
      const far = dots.filter((dot) => dot.row > 6 && dot.move > 10)
      const farName = (dot: typeof dots[number]) => (dot.row === 8 ? labels.checklist : dot.to > 90 ? labels.slides : labels.sounds)
      const points = (value: number) => say(marks.value, { value: written(value, 1) })
      const answers = (row: number) => say(['same-day', 'repaired', 'program-changed'].includes(rows[row].code) ? marks.experts : marks.ai, { count: rows[row].answers.length })
      const strip = dotStrip({
        rows: rows.map((row, index) => ({
          name: names[row.code], note: answers(index), role: KINDS[KINDS.findIndex((kind) => kind === row.kind)], middle: row.middle, end: points(row.middle),
          values: moved(index, false).map((dot) => [dot.id, dot.move]), lane: moved(index, true).map((dot) => dot.id),
        })),
        domain: [0.1, 90], doubling: true, ticks: [0.125, 0.25, 0.5, 1, 2, 4, 8, 16, 32, 64].map((at) => ({ at, name: written(at) })), pack: 'around', print: points, middle: text.middleKey, axis: labels.axis,
        lane: { name: labels.still, mark: { value: marks.still, name: marks.name } }, chosen: far.map((dot) => ({ task: dot.id, name: farName(dot) })),
        keys: [{ role: 'a', name: labels.sameModel }, { role: 'b', name: labels.otherModel }, { role: 'c', name: labels.otherReading }],
        taskName: (id) => taskName(dotOf.get(id)?.task ?? 0), slots: (id) => { const dot = dotOf.get(id); return { from: written(dot?.from ?? 0, 1), to: written(dot?.to ?? 0, 1) } },
        mark: { value: '{value}', name: marks.name }, tableHead: [labels.change],
      })
      return {
        ...strip,
        table: {
          head: [labels.change, labels.answers, text.middle, labels.over, labels.most],
          rows: rows.map((row, index) => {
            const own = dots.filter((dot) => dot.row === index)
            return [names[row.code], own.length, points(row.middle), written(own.filter((dot) => dot.move > 10).length), points(Math.max(...own.map((dot) => dot.move)))]
          }),
        },
      }
    },
  },
  'judge-page-questions': {
    at: { section: 3, after: 3 },
    view: ({ rows, steady }, { labels, marks }) => {
      const names: Readonly<Record<string, string>> = {
        sourcing: labels.sourcing, proposal: labels.proposal, 'supplier-mail': labels.mail, 'applicant-form': labels.form, negotiation: labels.negotiation, 'coding-rules': labels.coding, 'stage-plot': labels.stage,
        scan: labels.scan, absence: labels.absence, briefing: labels.briefing, 'supplier-report': labels.report, 'bank-report': labels.bank,
      }
      const states = [{ role: 'error' as const, name: labels.notMet }, { role: 'failed' as const, name: labels.partly }, { role: 'success' as const, look: 'soft' as const, name: labels.met }, { role: 'none' as const, name: labels.none }]
      const short = [labels.notMetShort, labels.partlyShort, labels.met, labels.none]
      const told = (value: string | number) => (typeof value === 'number' ? say(marks.pages, { count: value }) : labels.landscape)
      const columns = [...[1, 2, 3, 4].map((count) => say(marks.time, { count })), labels.after]
      const map = stateMap({
        states, columns, blocks: [{ name: labels.before, short: labels.beforeShort, columns: 4 }, { name: labels.after, columns: 1 }], groups: [{ name: labels.steady, rows: steady }, { name: labels.changing, rows: rows.length - steady }],
        rows: rows.map((row) => ({ name: names[row.code], cells: row.verdicts, values: row.verdicts.map((verdict, index) => (index === 4 ? told(row.told) : short[verdict])) })),
        print: true, rowHeight: 20, follow: 'row', mark: { value: marks.value, name: marks.name }, tableHead: [labels.question],
      })
      return { ...map, total: undefined, table: { head: [labels.question, ...columns, labels.told], rows: rows.map((row) => [names[row.code], ...row.verdicts.map((verdict) => states[verdict].name), told(row.told)]) } }
    },
  },
  'judge-word-file-set-aside': {
    at: { section: 3, after: 4 },
    view: ({ points, checklist, read, gradings }, { labels, marks }, { show }) => {
      const states = [{ role: 'error' as const, name: labels.notMet }, { role: 'failed' as const, name: labels.partly }, { role: 'success' as const, look: 'soft' as const, name: labels.met }]
      const name = (row: typeof gradings[number]) => say(marks.row, { answer: row.answer === 'expert' ? labels.expert : row.answer, grade: row.grade })
      return {
        ...stateMap({
          states, columns: points.map((worth, index) => say(index < checklist ? marks.item : marks.aboutWord, { points: worth })),
          blocks: [{ name: labels.checklist, short: labels.checklistShort, columns: checklist }, { name: labels.word, short: labels.wordShort, columns: points.length - checklist }],
          groups: [{ name: labels.read, rows: read }, { name: labels.aside, rows: gradings.length - read }],
          rows: gradings.map((row) => ({ name: name(row), note: show(row.day), cells: row.verdicts })), mark: { value: marks.value, name: marks.name }, tableHead: [labels.grading],
        }),
        table: { head: [labels.grading, labels.day, labels.files, labels.met, labels.partly, labels.notMet], rows: gradings.map((row, index) => [name(row), show(row.day), index < read ? labels.bothFiles : labels.onlyPdf, ...[2, 1, 0].map((state) => row.verdicts.filter((verdict) => verdict === state).length)]) },
      }
    },
  },
  'judge-points-never-graded': {
    at: { section: 4, after: 2 },
    view: ({ rows }, { labels, marks }, { show }) => {
      const tasks: Readonly<Record<string, string>> = { 'spring-market': labels.market, 'improvement-plan': labels.plan, 'bass-notes': labels.bass, saxophone: labels.saxophone }
      const parts = [{ role: 'success' as const, look: 'soft' as const, name: labels.won }, { role: 'error' as const, name: labels.lost }, { role: 'none' as const, name: labels.open }]
      const answer = (row: typeof rows[number]) => (row.answer === 'expert' ? labels.expert : row.answer)
      const slots = (row: typeof rows[number]) => ({ task: tasks[row.task], answer: answer(row), all: row.all, graded: row.graded })
      return {
        ...stackedRows({
          rows: rows.map((row, index) => ({ name: answer(row), parts: row.parts, end: String(row.grade), cells: [], group: index && rows[index - 1].task === row.task ? undefined : { name: tasks[row.task], note: say(marks.points, { all: row.all }) } })),
          parts, endName: labels.grade, slots: (index) => slots(rows[index]), mark: { value: marks.value, name: marks.name }, tableHead: [labels.answer],
        }),
        table: {
          head: [labels.answer, labels.day, ...parts.map((part) => say(marks.share, { part: part.name })), labels.grade, labels.least],
          rows: rows.map((row) => [say(marks.row, slots(row)), show(row.day), ...row.parts, say(marks.grade, { grade: row.grade }), say(marks.grade, { grade: row.least })]),
        },
      }
    },
  },
  'judge-owner-twenty': {
    at: { section: 5, after: 1 },
    view: ({ kinds, rows }, { labels, marks }) => {
      const files: Readonly<Record<string, string>> = {
        'audit-sample': labels.auditSample, 'tour-profit': labels.tourProfit, 'prepaid-costs': labels.prepaidCosts, 'month-end': labels.monthEnd, 'law-quiz': labels.lawQuiz, 'tax-form': labels.taxForm, 'desk-checklist': labels.deskChecklist, 'tour-sound': labels.tourSound,
        'stage-plot': labels.stagePlot, 'needs-form': labels.needsForm, 'student-report': labels.studentReport, 'sourcing-steps': labels.sourcingSteps, 'battery-proposal': labels.batteryProposal, 'evaluation-plan': labels.evaluationPlan, 'improvement-plan': labels.improvementPlan,
        'indicator-mail': labels.indicatorMail, 'parent-course': labels.parentCourse, 'sales-slide': labels.salesSlide, 'stock-options': labels.stockOptions, 'partner-pitch': labels.partnerPitch,
      }
      const kindNames: Readonly<Record<string, string>> = { xlsx: labels.xlsx, pdf: labels.pdf, docx: labels.docx, pptx: labels.pptx }
      return dumbbell({
        rows: rows.map((row) => ({ name: files[row.code], from: row.may, to: row.august, third: row.owner })), groups: kinds.map((kind) => ({ name: kindNames[kind.kind], rows: kind.files })),
        from: { role: 'none', name: labels.may }, to: { role: 'c', name: labels.august }, third: { role: 'ink', name: labels.owner }, domain: [0, 5], unit: '', axis: { ticks: [0, 1, 2, 3, 4, 5], name: labels.axis },
        mark: { value: marks.value, name: marks.name }, tableHead: [labels.file, labels.may, labels.august, labels.owner],
      })
    },
  },
  'judge-how-large-a-gap': {
    at: { section: 6, after: 2 },
    control: ({ again, doing, start }, { labels, marks }) => ({
      kind: 'slide', name: labels.tasks, from: 1, to: again.length, start, page: 5, back: labels.back,
      says: (tasks) => say(marks.says, { tasks, again: written(again[tasks - 1], 1), doing: written(doing[tasks - 1], 1) }),
    }),
    view: ({ again, doing }, { labels, marks }, { show }, picked) => {
      const points = (value: number) => say(marks.points, { value: written(value, 1) })
      const stop = (tasks: number) => say(marks.stop, { tasks })
      const at = (tasks: number) => [stop(tasks), points(again[tasks - 1]), points(doing[tasks - 1])]
      const chart = lines({
        lines: [{ name: labels.doing, role: 'ink', points: doing.map((gap, index) => [index + 1, gap]) }, { name: labels.again, role: 'a', points: again.map((gap, index) => [index + 1, gap]) }],
        x: { domain: [0, again.length], ticks: [1, 10, 20, 30, 40, 50, 60].map((tasks) => [tasks, show(tasks)] as const), name: labels.tasks }, y: { domain: [0, 12], ticks: [0, 2, 4, 6, 8, 10, 12], name: labels.gap },
        limits: [{ at: picked, name: '' }], stops: again.map((_, index) => index + 1), stopName: (tasks) => say(marks.value, { x: tasks }), mark: { value: '{x}', name: '{all}', each: '{y}' }, tableHead: [labels.tasks],
      })
      return {
        ...chart,
        // The lines go by hundredths, so that they are smooth, and the words by tenths, as under the scale.
        layout: (width) => {
          const drawing = chart.layout(width)
          return { ...drawing, marks: drawing.marks.map((mark, index) => ({ ...mark, name: say(marks.both, { doing: written(doing[index], 1), again: written(again[index], 1) }) })) }
        },
        // The number picked stands first, then a few others to hold it against.
        table: { head: [labels.tasks, labels.again, labels.doing], rows: [[say(marks.chosen, { tasks: picked }), ...at(picked).slice(1)], ...[1, 3, 5, 10, 20, 30, 40, 50, 60].map(at)] },
        alt: say(marks.alt, { tasks: picked, again: written(again[picked - 1], 1), doing: written(doing[picked - 1], 1) }),
      }
    },
  },
})
