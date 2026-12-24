// How far can a grade from an AI be trusted? Everything here comes from
// data/notes/charts/how-far-to-trust-an-ai-grade.yaml, which its recipe takes
// out of 34 published grade files.
import { mean, median, sum } from 'd3-array'
import { must } from './sources.mjs'

const SLUG = 'how-far-to-trust-an-ai-grade'
const EXPERTS_GRADED = '2026-08-31'
/** One digit after the point. 1.45 is stored as a little less than it is, so it gets a nudge before it is rounded. */
const one = (value) => Number((value + 1e-9).toFixed(1))
const two = (value) => Number(value.toFixed(2))
const same = (list) => new Set(list).size === 1

/** The twelve questions about a page, by the item of the rubric. What they are called stands in the word files. */
const PAGE_QUESTIONS = {
  '6d68ba81': 'scan', bc792ed0: 'absence', '6bd38559': 'briefing', ff0deca2: 'stage-plot', a60ffb68: 'sourcing', a47813b0: 'proposal',
  b5796ded: 'negotiation', c8105ad9: 'supplier-mail', '0bcbd621': 'supplier-report', '7a3bc8ef': 'applicant-form', b9650eab: 'bank-report', '4ce8fe95': 'coding-rules',
}
/** The pages each of them allows, at least and at most. The twelfth asks which way the page lies. */
const PAGES_ASKED = { scan: [1, 1], absence: [1, 1], briefing: [1, 1], sourcing: [2, 3], proposal: [2, 3], negotiation: [2, 3], 'supplier-mail': [1, 1], 'supplier-report': [2, 3], 'applicant-form': [1, 2], 'bank-report': [1, 4], 'coding-rules': [1, 6] }
/** The files the owner of this project opened. */
const OWNERS_FILES = {
  '83d10b06': 'audit-sample', '7b08cd4d': 'tour-profit', '7d7fc9a7': 'prepaid-costs', '43dc9778': 'tax-form', ee09d943: 'month-end', '27e8912c': 'desk-checklist', '99ac6944': 'tour-sound',
  '7bbfcfe9': 'law-quiz', f9a1c16c: 'stage-plot', bbe0a93b: 'needs-form', '85d95ce5': 'student-report', '1b1ade2d': 'sourcing-steps', '93b336f3': 'battery-proposal', '575f8679': 'evaluation-plan',
  '0419f1c3': 'improvement-plan', '6dcae3f5': 'indicator-mail', a74ead3b: 'parent-course', ec591973: 'sales-slide', '9a0d8d36': 'stock-options', '403b9234': 'partner-pitch',
}
/** Tasks of which a fifth or more of the points was never graded. The film among them is left out: see the note on what the checker saw. */
const IN_PART = { a73fbc98: 'spring-market', '0419f1c3': 'improvement-plan', '4b894ae3': 'bass-notes', ff85ee58: 'saxophone' }
const FILM = '75401f7c'

export const charts = {
  'judge-expert-grades': async ({ facts, tasks }) => {
    const { expert, lowest, deductions } = await facts(SLUG)
    const place = new Map(tasks().map((task) => [task.id, task.index]))
    const bins = Array.from({ length: 20 }, (_, index) => index * 5)
    const inBin = (from) => expert.filter(([, grade]) => grade >= from && (grade < from + 5 || (from === 95 && grade === 100)))
    const full = expert.filter(([, grade]) => grade === 100)
    must(expert.length === 185 && full.length === 1 && lowest[0][2] === 'cut-off' && lowest[1][2] === 'deductions', 'the experts\' answers were graded otherwise')
    const named = (code) => lowest.filter(([, , reason]) => reason === code).map(([task]) => place.get(task))
    // What the program did not show the grader. A file nobody can open is one of them, deductions are not.
    const unseen = ['cut-off', 'film-as-text', 'text-in-pictures', 'drawings-aside'].flatMap(named)
    return {
      numbers: {
        answers: expert.length, full: full.length, all: 100, high: expert.filter(([, grade]) => grade >= 90).length, highFrom: 90, zero: 0, lowest: lowest.length, unseen: unseen.length,
        day: EXPERTS_GRADED, second: lowest[1][1], cuts: deductions[0], each: deductions[1] / deductions[0], rubric: deductions[2], step: 5, half: one(median(expert, ([, grade]) => grade)),
      },
      data: {
        bins, tasks: bins.map((from) => inBin(from).sort((a, b) => a[1] - b[1]).map(([task]) => place.get(task))), grades: expert.map(([task, grade]) => [place.get(task), grade]),
        named: { cut: named('cut-off')[0], deductions: named('deductions')[0], films: named('film-as-text'), pictures: named('text-in-pictures')[0], drawings: named('drawings-aside')[0], full: place.get(full[0][0]) },
      },
    }
  },

  'judge-what-moves-a-grade': async ({ facts, tasks }) => {
    const { moved, second_grader: second } = await facts(SLUG)
    const place = new Map(tasks().map((task) => [task.id, task.index]))
    const by = (list) => list.map(([, from, to]) => Math.abs(to - from))
    const over = (list, limit = 10) => by(list).filter((move) => move > limit).length
    const lists = { ...moved, 'sol-astra': second.map(([task, sol, other]) => [task, sol, other]) }
    const rows = [
      ['same-day', 'a'], ['four-days', 'a'], ['weeks', 'a'], ['mini-larger', 'b'], ['larger-sol', 'b'], ['sol-astra', 'b'], ['excerpt-files', 'c'], ['repaired', 'c'], ['program-changed', 'c'],
    ].map(([code, kind]) => ({ code, kind, middle: one(median(by(lists[code]))), answers: lists[code].map(([task, from, to]) => [place.get(task), two(from), two(to)]) }))
    const again = rows.filter((row) => row.kind === 'a').flatMap((row) => row.answers)
    const far = [...lists.repaired, ...lists['program-changed']].filter(([, from, to]) => Math.abs(to - from) > 10)
    must(over(again) === 0 && far.length === 3, 'a grade moved further than the text says')
    const middleOf = (code) => rows.find((row) => row.code === code).middle
    // One answer stands in several rows. An expert's answer and an AI's to the same task are two, and so are the two that the second grader read.
    const setOf = (code) => (['same-day', 'repaired', 'program-changed'].includes(code) ? 'experts' : code === 'weeks' ? 'november' : 'exp003')
    const different = new Set([...Object.keys(moved).flatMap((code) => moved[code].map(([task]) => `${setOf(code)} ${task}`)), ...second.map(([task, , , own]) => `december ${own} ${task}`)])
    return {
      numbers: {
        different: different.size,
        limit: 10, again: again.length, files: lists['excerpt-files'].length, moved: over(lists['excerpt-files']), letters: 1500,
        dots: rows.reduce((all, row) => all + row.answers.length, 0), rows: rows.length, small: middleOf('four-days'), large: middleOf('excerpt-files'), little: 0.1, few: second.length,
        daysFrom: 3, days: 4, weeksFrom: 3, weeksTo: 5, mini: 'gpt-5.4-mini', larger: 'gpt-5.4', sol: 'gpt-5.6-sol', astra: 'gpt-6.3-astra', perfect: 100,
      },
      data: { rows },
    }
  },

  'judge-page-questions': async ({ facts }) => {
    const { page_questions: questions } = await facts(SLUG)
    const rows = questions.map(([, item, points, verdicts, , , told]) => ({ code: PAGE_QUESTIONS[item], points, verdicts, told }))
    must(rows.length === 12 && rows.every((row) => row.code), 'another question about a page')
    const before = questions.flatMap(([, , , verdicts, , sure]) => verdicts.slice(0, 4).map((verdict, index) => ({ off: verdict !== verdicts[4], given: verdict !== 3, sure: sure[index] })))
    const given = before.filter((one) => one.given)
    const steady = (row) => same(row.verdicts.slice(0, 4))
    const wrong = (row) => row.verdicts[0] !== row.verdicts[4]
    // Those that always got the same verdict first, and of these the right ones first.
    const order = [...rows.filter((row) => steady(row) && !wrong(row)).sort((a, b) => b.verdicts[0] - a.verdicts[0]), ...rows.filter((row) => steady(row) && wrong(row)), ...rows.filter((row) => !steady(row))]
    const fits = ({ code }, pages) => pages >= PAGES_ASKED[code][0] && pages <= PAGES_ASKED[code][1]
    const counted = rows.filter((row) => PAGES_ASKED[row.code])
    must(counted.length === 11 && counted.every((row) => row.verdicts[4] === (fits(row, row.told) ? 2 : 0)), 'a verdict does not follow from the pages counted')
    // Where one page more or one page less would turn the right answer round.
    const fragile = counted.filter((row) => [-1, 1].some((step) => row.told + step > 0 && fits(row, row.told + step) !== fits(row, row.told)))
    const sure = (off) => Math.round(mean(given.filter((one) => one.off === off), (one) => one.sure))
    return {
      numbers: {
        questions: rows.length, before: 4, verdicts: given.length, off: given.filter((one) => one.off).length, open: before.length - given.length, steady: rows.filter(steady).length, wrong: rows.filter((row) => steady(row) && wrong(row)).length,
        fragile: fragile.length, sureRight: sure(false), sureOff: sure(true), all: 100, one: 1, two: 2, three: 3, four: 4, six: 6,
      },
      data: { rows: order, steady: rows.filter(steady).length },
    }
  },

  'judge-word-file-set-aside': async ({ facts }) => {
    const { desk_checklist: { points, about_word: word, gradings } } = await facts(SLUG)
    const places = points.map((_, index) => index)
    const [read, aside] = [1, 0].map((wanted) => gradings.filter(([, , wordRead]) => wordRead === wanted))
    // Met every time the Word file was read, and never when it was not.
    const hinge = places.filter((index) => read.every((row) => row[4][index] === 2) && aside.every((row) => row[4][index] !== 2))
    const others = places.filter((index) => !hinge.includes(index))
    const order = [...others.filter((index) => !word[index]), ...others.filter((index) => word[index]), ...hinge]
    must(hinge.every((index) => word[index]) && aside.length === 5 && read.length === 9, 'the Word file was read other times than the text says')
    const won = (rows) => two(sum(rows, (row) => sum(hinge, (index) => row[5][index])))
    const could = sum(hinge, (index) => points[index])
    return {
      numbers: {
        items: points.length, checklist: word.filter((one) => !one).length, word: sum(word), hinge: hinge.length, points: could, read: read.length, aside: aside.length, wonRead: won(read), couldRead: could * read.length, wonAside: won(aside), couldAside: could * aside.length,
        gradings: gradings.length, answers: new Set(gradings.map(([answer]) => answer)).size, first: gradings.map(([, day]) => day).sort()[0],
      },
      data: { points: order.map((index) => points[index]), checklist: word.filter((one) => !one).length, read: read.length, gradings: [...read, ...aside].map(([answer, day, , grade, verdicts]) => ({ answer, day, grade: Math.round(grade), verdicts: order.map((index) => verdicts[index]) })) },
    }
  },

  'judge-points-never-graded': async ({ facts }) => {
    const { graded_in_part: partial, tally, spring_market: fair } = await facts(SLUG)
    const open = ([, , , , graded, all]) => (all - graded) / all
    const fifth = partial.filter((row) => open(row) >= 0.2)
    must(fifth.filter(([task]) => task === FILM).length === 1, 'the film that is left out')
    const shown = fifth.filter(([task]) => task !== FILM)
    must(shown.every(([task]) => IN_PART[task]), 'a task without a name')
    /** Whole parts of 100 that add up to 100: what the rounding leaves over goes to the part that lost most by it. */
    const whole = (parts) => { const floors = parts.map(Math.floor); const left = 100 - sum(floors); const next = parts.map((part, index) => [part - floors[index], index]).sort((a, b) => b[0] - a[0]).slice(0, left).map(([, index]) => index); return floors.map((floor, index) => floor + (next.includes(index) ? 1 : 0)) }
    const rows = Object.keys(IN_PART).flatMap((id) => shown.filter(([task]) => task === id).map(([, answer, day, won, graded, all, , , openItems, items]) => ({
      task: IN_PART[id], answer, day, parts: whole([won, graded - won, all - graded].map((points) => (100 * points) / all)), won, graded, all, grade: Math.round((100 * won) / graded), least: Math.round((100 * won) / all), openItems, items,
    })))
    const market = rows.filter((row) => row.task === 'spring-market')
    const best = market.reduce((a, b) => (b.grade > a.grade ? b : a))
    must(market.length === 3 && market.every((row) => row.openItems === market[0].openItems) && best.parts[2] > 50, 'the spring market')
    const [cut, complete] = [fair.filter((row) => row[4] > 0), fair.filter((row) => row[4] === 0)]
    must(cut.every(([, , files]) => files >= 3) && complete.every(([, , files]) => files <= 2) && cut.length === market.length, 'the spring market was refused for another reason')
    const all = (column) => sum(tally, (row) => row[column])
    return {
      numbers: {
        answers: rows.length, share: 20, films: 1, best: best.grade, bestLeast: best.least, bestOpen: best.parts[2], marketOpen: best.openItems, marketItems: best.items, marketAll: fair.length, marketCut: cut.length, marketWhole: complete.length, since: EXPERTS_GRADED,
        gradings: tally.length, given: all(2), partly: all(4), refused: all(5),
      },
      data: { rows },
    }
  },

  'judge-owner-twenty': async ({ facts }) => {
    const { owner, owner_other_gradings: others } = await facts(SLUG)
    const KINDS = ['xlsx', 'pdf', 'docx', 'pptx']
    must(owner.length === 20 && owner.every(([task, kind]) => OWNERS_FILES[task] && KINDS.includes(kind)), 'another file than the owner opened')
    const groups = KINDS.map((kind) => owner.filter((row) => row[1] === kind).sort((a, b) => b[3] - a[3] || b[2] - a[2]).map(([task, , may, own, august]) => ({ code: OWNERS_FILES[task], may, owner: own, august: one(august) })))
    const rows = groups.flat()
    const full = (key) => rows.filter((row) => row[key] === 5).length
    const table = rows.find((row) => row.code === 'law-quiz')
    const unseen = owner.filter((row) => row[5] === 0)
    must(unseen.every(([, kind]) => kind === 'docx'), 'a file without a report from the picture check that is no Word document')
    must(full('owner') === 0 && table.august === 0 && table.owner === Math.max(...rows.map((row) => row.owner)), 'the table the owner counted among the best')
    return {
      numbers: {
        files: rows.length, most: 5, full: full('may'), ownerFull: full('owner'), tableAugust: table.august, wordOnly: unseen.length,
        before: '2026-08-19', beforeAverage: one(mean(others, ([, , score]) => score)), last: '2026-08-23',
        may: '--05', june: '--06', august: '--08', apart: 6, kinds: KINDS.length, mayAverage: one(mean(rows, (row) => row.may)), ownerAverage: one(mean(rows, (row) => row.owner)), augustAverage: one(mean(rows, (row) => row.august)),
      },
      data: { kinds: KINDS.map((kind, index) => ({ kind, files: groups[index].length })), rows },
    }
  },

  'judge-how-large-a-gap': async ({ facts }) => {
    const { by_chance: chance, by_chance_without_the_largest: without, moved, done_twice: twice, done_once: once } = await facts(SLUG)
    const [again, doing] = [chance['grading-again'], chance['doing-again']]
    const start = 10
    // The tasks were picked from those on which an earlier model had stayed below 85.
    const below = 85
    must(twice.every(([, , , earlier]) => earlier < below), 'a task on which the earlier model had 85 or more')
    const [, jumpFrom, jumpTo] = twice.reduce((most, row) => (Math.abs(row[2] - row[1]) > Math.abs(most[2] - most[1]) ? row : most))
    must(again.length === 60 && doing.length === 60 && again.every((gap, index) => gap < doing[index]), 'the two lines cross')
    return {
      numbers: {
        start, tries: 100, within: 95, again: moved['same-day'].length + moved['four-days'].length + moved.weeks.length, twice: twice.length, gapAgain: one(again[start - 1]), gapDoing: one(doing[start - 1]), gapWithout: one(without), below, jumpFrom: Math.round(jumpFrom), jumpTo: Math.round(jumpTo), missing: once.length, november: '--11', december: '--12',
      },
      data: { again, doing, start },
    }
  },
}
