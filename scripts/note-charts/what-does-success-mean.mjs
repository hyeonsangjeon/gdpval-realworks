/** The charts of the note on what a success means. */
import { median } from 'd3-array'
import { CHECKED_RUNS, PASS_MARK, RULE_CHANGED, byDate, must } from './sources.mjs'

/** The two tasks whose files we opened: the spreadsheet of S&P 500 companies and the presentation on fintech in Latin America. */
const [WORKBOOK, BRIEFING] = ['8079e27d', '9e8607e7']
/** The experiment the note is about. */
const JULY = 'exp026'
/** What stands for an error where the other values are scores. */
const ERROR = -1

const placeOf = (tasks, id) => tasks.find((task) => task.id === id).index
const within = (low, high) => (score) => score !== null && score >= low && score <= high

export const charts = {
  'success-scores-of-220': ({ run, tasks }) => {
    const july = run(JULY)
    const bins = [ERROR, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const inBin = bins.map((bin) => tasks().filter((task) => (july.score(task.id) ?? ERROR) === bin).map((task) => task.index))
    must(inBin.flat().length === july.total, 'a score of July has no place in the drawing')
    const between = (low, high) => tasks().filter((task) => within(low, high)(july.score(task.id))).length
    return {
      numbers: {
        run: JULY, month: '--07', total: july.total, best: 10, pass: PASS_MARK, won: july.success, failed: july.failed, stopped: july.error,
        from: 5, to: 7, middle: between(5, 7), high: 8, highs: between(8, 10), workbook: july.score(WORKBOOK), briefing: july.score(BRIEFING), sp: 500,
      },
      data: { pass: PASS_MARK, bins, tasks: inBin, workbook: placeOf(tasks(), WORKBOOK), briefing: placeOf(tasks(), BRIEFING) },
    }
  },

  'success-44-jobs': async ({ run, tasks, causes }) => {
    const [july, causeOf] = [run(JULY), await causes(JULY)]
    const jobs = [...new Set(tasks().map((task) => task.occupation))]
    const inJob = (job) => tasks().filter((task) => task.occupation === job)
    const whole = jobs.filter((job) => inJob(job).every((task) => july.recorded(task.id) === 'success'))
    const developers = inJob('software-developers').filter((task) => july.recorded(task.id) === 'error')
    must(developers.every((task) => causeOf(task.id) === 'code-cut'), 'an error of the software developers is not a code that was cut off')
    return {
      numbers: { jobs: jobs.length, tasks: july.total, whole: whole.length, won: july.success, failed: july.failed, stopped: july.error },
      data: { pass: PASS_MARK, scores: tasks().map((task) => july.score(task.id)), opened: [WORKBOOK, BRIEFING].map((id) => placeOf(tasks(), id)) },
    }
  },

  'success-two-tasks-in-22-runs': ({ run }) => {
    const runs = byDate([...CHECKED_RUNS, 'exp027'].map(run))
    const of = (one, task) => (one.covered.includes(task) ? { score: one.score(task) ?? ERROR, recorded: one.recorded(task) } : null)
    const rows = runs.map((one) => ({ id: one.id, date: one.date, model: one.model, workbook: of(one, WORKBOOK), briefing: of(one, BRIEFING) }))
    const changed = rows.findIndex((row) => row.date >= RULE_CHANGED)
    const before = rows.slice(0, changed).filter((row) => row.workbook.recorded === 'success')
    must(rows.every((row) => (row.briefing === null) === (row.id === 'exp027')), 'another run than the last one has no presentation')
    return {
      numbers: {
        year: rows[0].date.slice(0, 4), from: `--${rows[0].date.slice(5, 7)}`, until: `--${rows.at(-1).date.slice(5, 7)}`,
        runs: rows.length, pass: PASS_MARK, best: 10, changed: RULE_CHANGED, before: changed, won: before.length, wonLow: before.filter((row) => row.workbook.score < PASS_MARK).length,
        briefings: rows.filter((row) => row.briefing).length, briefingsWon: rows.filter((row) => row.briefing?.recorded === 'success').length, sp: 500,
      },
      data: { pass: PASS_MARK, rows, changed },
    }
  },

  'success-what-the-check-wrote': async ({ run, tasks, selfCheck, note, facts }) => {
    const [july, wrote, opened, { self_check: sees }] = [run(JULY), await selfCheck(JULY), await note('success'), await facts('what-does-success-mean')]
    const kindOf = (task) => (wrote.count(task) === 0 ? 2 : wrote.unconfirmed(task) ? 0 : 1)
    const won = tasks().filter((task) => july.recorded(task.id) === 'success')
    const columns = [[5, 5], [6, 6], [7, 7], [8, 8], [9, 10]].map(([low, high]) => {
      const own = won.filter((task) => within(low, high)(july.score(task.id)))
      return { low, high, counts: [0, 1, 2].map((kind) => own.filter((task) => kindOf(task.id) === kind).length) }
    })
    const sum = (kind) => columns.reduce((all, column) => all + column.counts[kind], 0)
    must(sum(0) + sum(1) + sum(2) === july.success && kindOf(BRIEFING) === 2, 'the successes of July do not fill the drawing')
    return {
      numbers: {
        won: july.success, unconfirmed: sum(0), other: sum(1), none: sum(2), low: 5, briefing: july.score(BRIEFING),
        characters: sees.characters, pages: sees.pdf_pages, next: sees.pdf_pages + 1, slides: opened.tasks.briefing.inspection.page_count,
      },
      data: { columns, briefing: columns.findIndex((column) => within(column.low, column.high)(july.score(BRIEFING))) },
    }
  },

  'success-self-score-vs-grade': ({ run, tasks, grade, secondGrade }) => {
    const [own, given, other] = [run('exp003'), grade('exp003'), secondGrade('exp003')]
    const [half, near] = [50, 10]
    const checked = tasks().filter((task) => own.score(task.id) !== null)
    const read = checked.filter((task) => given.read(task.id))
    const rows = [9, 8, 7, 6, 5, 4, 3].map((score) => {
      const values = read.filter((task) => own.score(task.id) === score).map((task) => [task.index, given.score(task.id)])
      return {
        score, middle: Number(median(values, ([, value]) => value).toFixed(1)), values: values.map(([task, value]) => [task, Number(value.toFixed(1))]),
        unread: checked.filter((task) => own.score(task.id) === score && !given.read(task.id)).map((task) => task.index),
      }
    })
    const [high, low] = [read.filter((task) => own.score(task.id) >= PASS_MARK), read.filter((task) => own.score(task.id) < PASS_MARK)]
    must(rows.reduce((sum, row) => sum + row.values.length, 0) === read.length, 'a graded task has no row')
    const both = read.filter((task) => other.read(task.id))
    return {
      numbers: {
        run: 'exp003', month: '--02', july: JULY, total: own.total, best: 10, top: 100, graded: read.length, pass: PASS_MARK, half, zero: 0, near,
        high: high.length, highBelow: high.filter((task) => given.score(task.id) < half).length, low: low.length, lowAbove: low.filter((task) => given.score(task.id) >= half).length,
        unread: checked.length - read.length, stopped: own.error, judge: given.judge, otherJudge: other.judge, model: own.model,
        both: both.length, close: both.filter((task) => Number(Math.abs(given.score(task.id) - other.score(task.id)).toFixed(2)) <= near).length,
        first: rows[0].score, firstMiddle: Math.round(rows[0].middle), last: rows[rows.length - 1].score, lastMiddle: Math.round(rows[rows.length - 1].middle),
      },
      data: { rows },
    }
  },

  'success-missing-internet': async ({ run, tasks, selfCheck }) => {
    const [july, wrote] = [run(JULY), await selfCheck(JULY)]
    const groups = [[0, 4], [5, 5], [6, 6], [7, 7], [8, 10]].map(([low, high]) => {
      const own = tasks().filter((task) => within(low, high)(july.score(task.id)))
      const noted = own.filter((task) => wrote.internet(task.id))
      return { low, high, tasks: [...noted, ...own.filter((task) => !noted.includes(task))].map((task) => task.index), noted: noted.length }
    })
    must(groups[0].tasks.length === july.failed && groups.slice(1).reduce((sum, group) => sum + group.tasks.length, 0) === july.success, 'the groups are not those of the record')
    return {
      numbers: { failed: groups[0].tasks.length, failedNoted: groups[0].noted, won: july.success, wonNoted: groups.slice(1).reduce((sum, group) => sum + group.noted, 0), pass: PASS_MARK, stopped: july.error, sp: 500 },
      data: { pass: PASS_MARK, groups, workbook: placeOf(tasks(), WORKBOOK) },
    }
  },
}
