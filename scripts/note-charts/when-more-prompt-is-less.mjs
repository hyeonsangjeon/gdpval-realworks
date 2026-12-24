/** The charts of the note on long instructions: `id: (ask) => ({ numbers, data })`. What `ask` can give is listed at the head of sources.mjs. */
import { mean } from 'd3-array'
import { byDate, must } from './sources.mjs'

const SLUG = 'when-more-prompt-is-less'
/** The first of the later runs. From this day on our program deleted the confidence number before it ran the code. */
const LATER = '2026-03-02'
const round = (value, digits = 1) => Number(value.toFixed(digits))
const textOf = (settings) => settings.condition_a.prompt.suffix.trim()
const wordsOf = (text) => text.trim().split(/\s+/)

/** The parts of the instructions, in the order the drawing and its table have them. */
const PARTS = ['short', 'rules', 'checks', 'libreoffice', 'confidence']
/** Where the five checks begin and what belongs to them, by the first words of a paragraph. */
const CHECKS = /^(?:Video files|Mandatory formatting checks|STEP \d|If any of these checks|This is IMPORTANT and MANDATORY)/

/**
 * Whether a task failed its first try, in the four runs this note compares.
 * A task was run again exactly when its first try had failed.
 */
async function firstTries({ table, firstRun }) {
  const [short, first, second, revised] = [await table('exp003'), await firstRun(), await table('exp004'), await table('exp005')]
  return [(task) => short.row(task).again, first.rerun, (task) => second.row(task).again, (task) => revised.row(task).again]
}

export const charts = {
  'prompt-instruction-text': async ({ settings }) => {
    const texts = (await Promise.all(['exp003', 'exp004', 'exp005'].map(settings))).map(textOf)
    const inShort = texts[0].split(/\n\s*\n/)
    const partOf = (text) => PARTS.indexOf(inShort.includes(text) ? 'short' : text.includes('LibreOffice') ? 'libreoffice' : text.includes('CONFIDENCE') ? 'confidence' : CHECKS.test(text) ? 'checks' : 'rules')
    // A paragraph that stands in two texts is listed once, in the order of the long one; the one that was revised comes last.
    const all = [...new Set([...texts[1].split(/\n\s*\n/), ...texts[0].split(/\n\s*\n/), ...texts[2].split(/\n\s*\n/)])]
    const pages = texts.map((text) => text.split(/\n\s*\n/).map((paragraph) => all.indexOf(paragraph)))
    const counts = pages.map((page) => PARTS.map((_, part) => page.filter((index) => partOf(all[index]) === part).reduce((sum, index) => sum + wordsOf(all[index]).length, 0)))
    const total = counts.map((own) => own.reduce((sum, count) => sum + count, 0))
    texts.forEach((text, index) => must(wordsOf(text).length === total[index], 'a word is in no paragraph'))
    must(all.length === 21 && pages[1].length === 20 && pages[2].at(12) === 20, 'the instructions have other paragraphs than the names in the word files')
    const of = (part) => counts[1][PARTS.indexOf(part)]
    const asked = of('libreoffice') + of('confidence')
    return {
      numbers: {
        short: total[0], long: total[1], revised: total[2], libreoffice: of('libreoffice'), confidence: of('confidence'), others: of('rules') + of('checks'),
        asked, share: round((100 * asked) / total[1], 0),
        // What stands between two spaces without a letter or a digit in it: the dash of a list, mostly.
        marks: wordsOf(texts[1]).filter((word) => !/[\p{L}\p{N}]/u.test(word)).length,
      },
      // A word is the number of its letters: what the instructions say stays in the settings files.
      data: { paragraphs: all.map((text) => ({ part: partOf(text), words: wordsOf(text).map((word) => [...word].length) })), pages, counts },
    }
  },

  'prompt-same-tasks-twice': async (ask) => {
    const failed = await firstTries(ask)
    const [SHORT, FIRST, SECOND, REVISED] = [0, 1, 2, 3]
    const pairs = [[FIRST, SECOND], [SHORT, FIRST], [SHORT, SECOND], [SHORT, REVISED]].map(([one, other]) => {
      const of = (before, after) => ask.tasks().filter((task) => failed[one](task.id) === before && failed[other](task.id) === after).map((task) => task.index)
      return { better: of(true, false), worse: of(false, true), failedBoth: of(true, true).length, succeededBoth: of(false, false).length }
    })
    const [same, first, second, revised] = pairs
    return {
      numbers: {
        better: same.better.length, worse: same.worse.length, changed: same.better.length + same.worse.length,
        firstBetter: first.better.length, firstWorse: first.worse.length, secondBetter: second.better.length, secondWorse: second.worse.length, revisedBetter: revised.better.length, revisedWorse: revised.worse.length,
      },
      data: { pairs },
    }
  },

  'prompt-pdf-tasks': async (ask) => {
    const failed = await firstTries(ask)
    const groupOf = (holds) => {
      const own = ask.tasks().filter(holds)
      const counts = failed.map((is) => own.filter((task) => is(task.id)).length)
      return { tasks: own.length, failed: counts, share: counts.map((count) => round((100 * count) / own.length)) }
    }
    const pdf = groupOf((task) => task.asks.includes('pdf'))
    const rest = groupOf((task) => !task.asks.includes('pdf'))
    const known = groupOf((task) => task.asks.length > 0 && !task.asks.includes('pdf'))
    const unknown = groupOf((task) => task.asks.length === 0)
    // How much of the rise from the short to the long instructions were PDF tasks: 22 of 31, and 24 of 35.
    const ofTheRise = [1, 2].map((run) => (100 * (pdf.failed[run] - pdf.failed[0])) / (pdf.failed[run] + rest.failed[run] - pdf.failed[0] - rest.failed[0]))
    const about = ofTheRise.map((share) => Math.round(share / 10) * 10)
    must(about[0] === about[1], 'the two runs have another share of PDF tasks')
    const files = await Promise.all(['exp003', 'exp004', 'exp004', 'exp005'].map(ask.settings))
    const { installed, asks_for_pdf: alsoPdf } = await ask.facts(SLUG)
    must(alsoPdf.value.every((id) => ask.tasks().find((task) => task.id === id).asks.length === 0), 'a task of the list has an expert answer')
    return {
      numbers: {
        pdf: pdf.tasks, rest: rest.tasks, unknown: unknown.tasks, known: known.tasks, alsoPdf: alsoPdf.value.length, about: about[0],
        pdfShort: pdf.failed[0], pdfFirst: pdf.failed[1], pdfSecond: pdf.failed[2], pdfRevised: pdf.failed[3],
        restShort: rest.failed[0], restFirst: rest.failed[1], restSecond: rest.failed[2], restRevised: rest.failed[3],
      },
      data: { pdf, rest, known: known.failed, unknown: unknown.failed, asked: files.map((file) => textOf(file).includes('LibreOffice')), installed: installed.value },
    }
  },

  'prompt-failed-tasks': async ({ tasks, causes, firstRun }) => {
    const CODES = ['none', 'libreoffice', 'confidence', 'pages', 'other']
    const OTHER = CODES.indexOf('other')
    const of = (cause) => (cause === null ? 0 : CODES.includes(cause) ? CODES.indexOf(cause) : OTHER)
    const runs = [await causes('exp003'), (await firstRun()).cause, await causes('exp004'), await causes('exp005')]
    const all = tasks().map((task) => ({ task: task.index, id: task.id, cells: runs.map((cause) => of(cause(task.id))), cut: runs.every((cause) => cause(task.id) === 'code-cut') })).filter(({ cells }) => cells.some(Boolean))
    const times = ({ cells }) => cells.filter(Boolean).length
    const first = ({ cells }) => cells.findIndex(Boolean)
    /** By which runs a task failed in, the earliest first. */
    const which = ({ cells }) => cells.map((cell) => (cell ? '0' : '1')).join('')
    const often = all.filter((one) => times(one) > 1).sort((a, b) => times(b) - times(a) || which(a).localeCompare(which(b), 'en') || a.task - b.task)
    const once = all.filter((one) => times(one) === 1).sort((a, b) => first(a) - first(b) || a.cells[first(a)] - b.cells[first(b)] || a.task - b.task)
    const byInstructions = all.filter(({ cells }) => cells.some((cell) => cell > 0 && cell < OTHER))
    const always = often.filter((one) => times(one) === runs.length)
    const order = [...often, ...once]
    return {
      numbers: {
        tasks: all.length, often: often.length, once: once.length, stopped: byInstructions.length, onlyThen: byInstructions.filter((one) => times(one) === 1).length, always: always.length,
        // In one of them our own program cut the code short, all four times.
        cut: always.filter((one) => one.cut).length,
      },
      data: { order: order.map((one) => one.task), ids: order.map((one) => one.id), rows: runs.map((_, run) => order.map((one) => one.cells[run])), often: often.length },
    }
  },

  'prompt-confidence-number': async ({ tasks, run, firstRun }) => {
    const [first, second] = [await firstRun(), run('exp004')]
    const both = tasks().filter((task) => first.recorded(task.id) === 'success' && second.recorded(task.id) === 'success')
    const own = both.filter((task) => first.confidence(task.id) !== null && first.confidenceInSecond(task.id) !== null)
    const pairs = own.map((task) => [task.index, first.confidence(task.id), first.confidenceInSecond(task.id)])
    const scores = own.map((task) => [task.index, first.score(task.id), second.score(task.id)])
    const apart = (values) => mean(values, ([, one, other]) => Math.abs(one - other))
    /** Every first value against every second one: the average over all the ways to pair the tasks at random. */
    const atRandom = (values) => mean(values.flatMap(([, one]) => values.map(([, , other]) => Math.abs(one - other))))
    return {
      // `now` is the month in which we last looked whether exp004 has a grade. The test of this set looks again.
      numbers: { now: '2026-12', pairs: pairs.length, apart: round(apart(pairs)), random: round(atRandom(pairs)), own: apart(scores).toFixed(1), ownRandom: atRandom(scores).toFixed(1), low: 0, high: 100, full: 10, step: 5 },
      // The bars at the edges go by five points, the lines of the table by ten from fifty on: below that there are five tasks.
      data: { pairs, step: 5, bands: [50, 60, 70, 80, 90] },
    }
  },

  'prompt-length': async ({ run, settings, firstRun, facts }) => {
    const ids = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp011', 'exp017', 'exp018', 'exp019', 'exp020']
    const published = await Promise.all(ids.map(async (id) => {
      const [one, file] = [run(id), await settings(id)]
      must(one.model === 'gpt-5.2-chat' && one.place === 'subprocess' && one.total === 220, `${id} is no run of all tasks with this model on our server`)
      return { id, date: one.date, words: wordsOf(textOf(file)).length, failed: one.again, atEnd: one.error, reruns: file.execution.resume_max_rounds }
    }))
    // Two experiments were run twice, and only the second time is in their reports.
    const { replaced, moved } = await facts(SLUG)
    const [one, other] = [await firstRun(), replaced.exp020]
    const wordsIn = (id) => published.find((row) => row.id === id).words
    const rows = byDate([
      ...published,
      { id: 'exp004', date: one.date, words: wordsIn('exp004'), failed: one.again, atEnd: one.error, reruns: replaced.exp004.reruns },
      { id: 'exp020', date: other.date, words: wordsIn('exp020'), failed: other.failed_first, atEnd: other.errors, reruns: other.reruns },
    ])
    const [early, late] = [rows.filter((row) => row.date < LATER), rows.filter((row) => row.date >= LATER)]
    const longest = Math.max(...early.map((row) => row.words))
    const [long, later] = [early.filter((row) => row.words === longest), late.filter((row) => row.words === wordsIn('exp017'))]
    const failed = (own) => own.map((row) => row.failed)
    return {
      numbers: {
        before: `--${early[0].date.slice(5, 7)}`, firstDay: Number(early[0].date.slice(8)), lastDay: Number(early.at(-1).date.slice(8)), from: LATER, month: `--${LATER.slice(5, 7)}`, end: `--${rows.at(-1).date.slice(5, 7)}`,
        all: 220, model: 'gpt-5.2-chat',
        long: longest, longFirst: long[0].failed, longSecond: long[1].failed, later: later[0].words, laterLeast: Math.min(...failed(later)), laterMost: Math.max(...failed(later)),
        runs: rows.length, least: Math.min(...failed(late)), lateMost: Math.max(...failed(late)),
        moved: moved.date, movedWords: moved.words,
        short: 'exp003', twice: 'exp004', edited: 'exp005', packages: 'exp011', first: 'exp017', last: 'exp020', lastShort: '020',
      },
      data: { rows: rows.map((row) => ({ ...row, after: row.date >= LATER })) },
    }
  },
}
