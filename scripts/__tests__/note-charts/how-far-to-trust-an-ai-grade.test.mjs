// The numbers in the charts of the note on AI grades, counted again.
//
// The charts take them from data/notes/charts/how-far-to-trust-an-ai-grade.yaml,
// and its recipe takes them out of 34 grade files. Here they come from other
// records where there are some: the reports written after a grading, which list
// every task or give the sums, the sheet of the owner's scores, the table of
// the second grader, and the values the grading program itself has written into
// a grade file since September. For the main finding, that half of the grades
// moved once the grader could open the files, two grade files are read again,
// and the difference is added up item by item. What chance alone makes is drawn
// here with numbered draws. The chart has the exact value. Every record is read
// at the commit the note was written from, because new gradings go on arriving.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, shownCharts } from '../note-charts-set.mjs'
import { importSource, readRepoFile } from '../note-text.mjs'

const SLUG = 'how-far-to-trust-an-ai-grade'
everyChartIsRecounted(SLUG, import.meta.url)

const [facts, charts] = await Promise.all([readRepoFile(`data/notes/charts/${SLUG}.yaml`).then(YAML.parse), builtCharts(SLUG)])
/** A record as it stood when the note was written: a sentence reworded later, or one more grading, may not stop the site. */
const then = (path) => gitShow(facts.from[0].split('@')[1], path)
const catalog = JSON.parse(then('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'))
const placeOf = new Map(catalog.tasks.map((task, index) => [task.task_id.slice(0, 8), index]))
/** One task is left out of this note, as its text says. */
const LEFT_OUT = '0818571f'
const drawn = async (id) => (await shownCharts(SLUG)).find((chart) => chart.id === id)
const ordered = (list) => [...list].sort((a, b) => a - b)
const middle = (list) => { const all = ordered(list); return (all[Math.floor((all.length - 1) / 2)] + all[Math.ceil((all.length - 1) / 2)]) / 2 }
const sum = (list) => list.reduce((total, value) => total + value, 0)
const close = (found, wanted, by, what) => assert.ok(Math.abs(found - wanted) <= by, `${what}: ${found}, not ${wanted}`)

test('the task that is left out stands nowhere, and two notes our program wrote do not count as answers', () => {
  assert.ok(!JSON.stringify(facts).includes(LEFT_OUT))
  assert.ok(!JSON.stringify(charts).includes(LEFT_OUT))
  for (const [id, { data }] of Object.entries(charts)) if (data.rows?.[0]?.answers) for (const row of data.rows) for (const [task] of row.answers) assert.notEqual(task, placeOf.get(LEFT_OUT), `${id} ${row.code}`)
  assert.equal(facts.no_answer.length, 2)
  for (const name of ['four-days', 'mini-larger', 'larger-sol', 'excerpt-files']) for (const [task] of facts.moved[name]) assert.ok(!facts.no_answer.includes(task), `${name}: ${task}`)
})

test('judge-expert-grades: every grade is the one in the report on the 185 expert answers', async () => {
  const report = then('tasks/rebuilding_grading_task/PR3_FULL_GOLD_CORPUS.md')
  const listed = [...report.matchAll(/^ {2}([0-9a-f]{8})-[0-9a-f-]{27} +(\d+\.\d\d)% +([\d.]+)\/(\d+) /gm)].map(([, task, grade]) => [task, Number(grade)])
  assert.equal(listed.length, 185)
  const { numbers, data } = charts['judge-expert-grades']
  const drawnGrades = new Map(data.grades)
  assert.equal(drawnGrades.size, 185)
  // The report rounded a grade that had been rounded before, so the last digit can differ by one.
  for (const [task, grade] of listed) close(drawnGrades.get(placeOf.get(task)), grade, 0.0101, task)
  const grades = listed.map(([, grade]) => grade)
  assert.deepEqual([numbers.answers, numbers.high, numbers.full, grades.filter((grade) => grade === 0).length], [185, grades.filter((grade) => grade >= 90).length, grades.filter((grade) => grade === 100).length, 1])
  close(numbers.half, middle(grades), 0.05, 'the grade in the middle')
  // Each dot stands over the step its grade falls in.
  data.tasks.forEach((tasks, bin) => { for (const task of tasks) { const grade = drawnGrades.get(task); assert.ok(grade >= data.bins[bin] && (grade < data.bins[bin] + 5 || (bin === 19 && grade === 100)), `${task}: ${grade}`) } })
  assert.equal(data.tasks.flat().length, 185)
  // The dots with a name are the lowest ones, and the caption counts those among the lowest ten.
  const ten = [...listed].sort((a, b) => a[1] - b[1]).slice(0, 10).map(([task]) => placeOf.get(task))
  const { cut, deductions, films, pictures, drawings } = data.named
  assert.deepEqual([cut, deductions], ten.slice(0, 2))
  const unseen = [cut, ...films, pictures, drawings]
  assert.equal(new Set(unseen).size, numbers.unseen)
  // It stands above the text, where nobody has read about these answers yet: every ring has its name in the drawing.
  const { at, view, words } = await drawn('judge-expert-grades')
  assert.equal(at, 'top')
  const { draw } = await importSource('scripts/__tests__/fixtures/note-charts-entry.tsx')
  for (const language of ['ko', 'en']) {
    const picture = draw(view(language).layout(712).draw()).replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
    const { cut: zip, deductions: penalties, film, pictures: letters, drawings: plans, full: marks } = words[language].labels
    for (const name of [zip, penalties, letters, plans, marks]) assert.ok(picture.includes(name.replace(/\s+/g, ' ')), `${language}: ${name}`)
    assert.equal(picture.split(` ${film} `).length - 1, films.length, `${language}: ${film}`)
  }
  assert.ok(unseen.every((task) => ten.includes(task)))
  assert.match(report, /55개 항목 전부 fail, evidence: "BadZipFile: File is not a zip file"/)
  // 4 penalties of 10 points each: the report has what is left, 4.5 of 50 points.
  assert.match(report, /6074bba3-[0-9a-f-]{27} +9\.00% +4\.50\/50 /)
  assert.deepEqual([numbers.cuts, numbers.each, numbers.rubric, numbers.second], [4, 10, 50, 9])
})

/** One grading of exp003, item by item. */
function gradedItems(ending) {
  const { tasks } = JSON.parse(then(`data/grades/exp003_GPT52Chat_baseline_runner_exec${ending}`))
  return new Map(tasks.filter((task) => !task.task_id.startsWith(LEFT_OUT)).map((task) => [task.task_id.slice(0, 8), new Map(task.items.map((item) => [item.rubric_item_id, [item.max_score, item.awarded_score, item.verdict, item.decided_by]]))]))
}

test('judge-what-moves-a-grade: half of the grades moved by over 10 with the files open, and none when nothing changed', async () => {
  const { numbers, data } = charts['judge-what-moves-a-grade']
  const rows = Object.fromEntries(data.rows.map((row) => [row.code, row]))
  const moves = (code) => rows[code].answers.map(([, from, to]) => Math.abs(to - from))
  assert.deepEqual(data.rows.map((row) => row.answers.length), [30, 191, 20, 191, 191, 23, 191, 30, 30])
  assert.equal(sum(data.rows.map((row) => row.answers.length)), numbers.dots)
  for (const row of data.rows) close(row.middle, middle(moves(row.code)), 0.051, row.code)

  // May against June, from the grade files: the change of an answer is what its items gained and lost.
  const [may, june] = [gradedItems('__gpt-5_4-mini__11e7900__v1.json'), gradedItems('__judge_gpt-5_4-mini__rubric_v2_tools_mini.json')]
  let [items, other, far] = [0, 0, 0]
  for (const [place, from, to] of rows['excerpt-files'].answers) {
    const task = catalog.tasks[place].task_id.slice(0, 8)
    let [gained, worth] = [0, 0]
    for (const [id, [most, won, verdict, by]] of may.get(task)) {
      const [, later, now, byThen] = june.get(task).get(id)
      if (most <= 0 || by !== 'judge' || byThen !== 'judge' || [verdict, now].includes('judge_error')) continue
      gained += later - won
      worth += most
      items += 1
      other += Number(verdict !== now)
    }
    close(to - from, (100 * gained) / worth, 0.011, task)
    far += Number(Math.abs((100 * gained) / worth) > 10)
  }
  assert.deepEqual([far, items, other], [numbers.moved, ...facts.verdicts['excerpt-files'].slice(0, 2)])
  assert.ok(2 * far > numbers.files, 'more than half')
  // What the caption leaves out: the program decided these itself, without asking the AI.
  assert.deepEqual([may, june].map((file) => [...file.values()].flatMap((task) => [...task.values()]).filter(([, , , by]) => by === 'precheck').length), [495, 487])

  // The same model again: the report on the three gradings has the averages of all moves, over the items graded all three times.
  const report = then('data/grades/_validation/PR3_REPEAT_VARIATION.md')
  const [, absolute, largest] = report.match(/run-001 vs run-002 {2}signed -0\.4854pp {2}absolute ([\d.]+)pp {2}max ([\d.]+)pp/)
  close(sum(moves('same-day')) / 30, Number(absolute), 0.05, 'the average move')
  close(Math.max(...moves('same-day')), Number(largest), 0.25, 'the largest move')
  const again = ['same-day', 'four-days', 'weeks'].flatMap(moves)
  assert.deepEqual([again.length, again.filter((move) => move > 10).length], [numbers.again, 0])
  // Another model moves more than the same one, in each of the three rows, and open files more than any other model.
  const middles = data.rows.map((row) => row.middle)
  assert.ok(Math.min(...middles.slice(3, 6)) > Math.max(...middles.slice(0, 3)) && middles[6] > 2 * Math.max(...middles.slice(3, 6)))

  // The second grader, from the table that was made for it.
  const { table_c: table } = JSON.parse(then('batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout_both_judges.json')).second_judge.comparison
  const gaps = Object.values(table).flatMap((one) => one.rows.map((row) => Number(row.gap)))
  assert.equal(gaps.length, numbers.few)
  close(sum(rows['sol-astra'].answers.map(([, sol, astra]) => astra - sol)), sum(gaps), 0.02, 'the second grader')

  // The three dots that stand alone, each an expert answer.
  const alone = data.rows.slice(7).flatMap((row) => row.answers.filter(([, from, to]) => Math.abs(to - from) > 10))
  assert.deepEqual(new Set(alone.map(([task]) => task)), new Set(['2ea2e5b5', '38889c3b', '27e8912c'].map((task) => placeOf.get(task))))
  // One answer stands in up to four rows: 30 by experts, 191 of exp003, 20 of November and the 23 the second grader read.
  assert.equal(numbers.different, 30 + 191 + 20 + 23)
  assert.deepEqual([data.rows[1], data.rows[3], data.rows[4], data.rows[6]].map((row) => new Set([...row.answers, ...data.rows[1].answers].map(([task]) => task)).size), [191, 191, 191, 191])
  // The second row was graded 3 to 4 days after the first time, each answer for itself.
  const [first, second] = ['1c967673eb8081a6', '595c7254caf8fbd7'].map((source) => then('data/grades').split('\n').find((name) => name.startsWith('exp003_') && name.includes(source))).map((name) => new Map(JSON.parse(then(`data/grades/${name}`)).tasks.map((task) => [task.task_id, Date.parse(task.graded_at)])))
  const days = [...first].map(([task, at]) => (second.get(task) - at) / 86_400_000)
  assert.ok(Math.min(...days) >= numbers.daysFrom && Math.max(...days) <= numbers.days)
  // The largest move of the main row, from the file: 60.6 points.
  assert.equal(Math.max(...facts.moved['excerpt-files'].map(([, from, to]) => Math.abs(to - from))).toFixed(1), '60.6')
  // No dot is lost: what moved by less than 0.1 stands in the lane.
  const { view } = await drawn('judge-what-moves-a-grade')
  assert.equal(view('en').layout(343).marks.length, numbers.dots)
})

test('judge-page-questions: 25 of 47 verdicts differ from the one given once the pages were counted', async () => {
  const { numbers, data } = charts['judge-page-questions']
  const [told, before] = [facts.page_questions.map((row) => row[3][4]), facts.page_questions.map((row) => row[3].slice(0, 4))]
  const given = before.flatMap((four, row) => four.map((verdict) => [verdict, told[row]])).filter(([verdict]) => verdict !== 3)
  assert.deepEqual([given.length, given.filter(([verdict, right]) => verdict !== right).length, 12 * 4 - given.length], [numbers.verdicts, numbers.off, numbers.open])
  assert.deepEqual([numbers.verdicts, numbers.off, numbers.open, numbers.steady, numbers.wrong], [47, 25, 1, 7, 3])
  // The last verdict is what the count says: the pages asked for against the pages there are.
  const asked = { sourcing: [2, 3], proposal: [2, 3], 'supplier-mail': [0, 1], 'applicant-form': [1, 2], negotiation: [2, 3], 'coding-rules': [0, 6], scan: [0, 1], absence: [0, 1], briefing: [0, 1], 'supplier-report': [2, 3], 'bank-report': [0, 4] }
  for (const { code, told: pages, verdicts } of data.rows) assert.equal(verdicts[4], code === 'stage-plot' ? 2 : pages >= asked[code][0] && pages <= asked[code][1] ? 2 : 0, code)
  assert.equal(data.rows.find((row) => row.code === 'stage-plot').told, 'landscape')
  // One page more or less would turn the right answer round for these.
  const right = (code, pages) => pages >= asked[code][0] && pages <= asked[code][1]
  assert.equal(data.rows.filter(({ code, told: pages }) => code !== 'stage-plot' && (right(code, pages + 1) !== right(code, pages) || (pages > 1 && right(code, pages - 1) !== right(code, pages)))).length, numbers.fragile)
  // Those that always got one verdict stand first.
  data.rows.forEach((row, index) => assert.equal(new Set(row.verdicts.slice(0, 4)).size === 1, index < data.steady, row.code))
  // As sure when it was wrong as when it was right.
  const sure = (off) => { const own = facts.page_questions.flatMap((row) => row[3].slice(0, 4).map((verdict, index) => [verdict, row[5][index], verdict !== row[3][4]])).filter(([verdict, , isOff]) => verdict !== 3 && isOff === off).map(([, value]) => value); return Math.round(sum(own) / own.length) }
  assert.deepEqual([sure(false), sure(true)], [numbers.sureRight, numbers.sureOff])
  // The stage plot, as our report of September 3 tells it: 0 of 2, then 2 of 2.
  assert.match(then('tasks/rebuilding_grading_task/320-three-gaps-that-closed.md'), /\| 판정 \| \*\*fail 0\.0 \/ 2\*\* \| \*\*pass 2\.0 \/ 2\*\* \|/)
  assert.deepEqual(facts.page_questions.find(([task]) => task === 'f9a1c16c').slice(3, 5), [[0, 0, 0, 0, 2], [0, 0, 0, 0, 2]])
})

test('judge-word-file-set-aside: the same 11 items are met with the Word file and never without it', async () => {
  const { numbers, data } = charts['judge-word-file-set-aside']
  const { points, gradings } = facts.desk_checklist
  const [read, aside] = [gradings.filter((row) => row[2] === 1), gradings.filter((row) => row[2] === 0)]
  assert.deepEqual([read.length, aside.length, points.length], [numbers.read, numbers.aside, numbers.items])
  // The last 11 columns of the drawing, counted there and by points.
  const last = data.gradings.map((row) => row.verdicts.slice(-numbers.hinge))
  assert.ok(last.slice(0, 9).flat().every((verdict) => verdict === 2) && last.slice(9).flat().every((verdict) => verdict !== 2))
  assert.ok(data.gradings.slice(0, 9).every((row) => row.verdicts.length === 37))
  assert.equal(data.gradings.map((row) => row.verdicts[37 - numbers.hinge - 1]).every((verdict, row) => (verdict === 2) === (row < 9)), false, 'no twelfth item goes the same way')
  const worth = sum(data.points.slice(-numbers.hinge))
  assert.deepEqual([worth, worth * 9, worth * 5], [14, numbers.couldRead, numbers.couldAside])
  const hinge = points.map((_, index) => index).filter((index) => read.every((row) => row[5][index] === points[index]) && aside.every((row) => row[5][index] < points[index]))
  assert.equal(hinge.length, 11)
  const won = (rows) => sum(rows.flatMap((row) => hinge.map((index) => row[5][index])))
  assert.deepEqual([won(read), won(aside)], [numbers.wonRead, numbers.wonAside])
  // Our report of September 3 has the same two gradings of the expert's answer: 94.34 and 61.32, 35 items met and 23.
  assert.match(then('tasks/rebuilding_grading_task/320-three-gaps-that-closed.md'), /94\.34% → 61\.32%, pass가 35개에서\n23개로 줄었다/)
  const met = (grade) => gradings.filter((row) => row[0] === 'expert' && row[3] === grade).map((row) => row[4].filter((verdict) => verdict === 2).length)
  assert.deepEqual([met(94.34), met(61.32)], [[35], [23]])
  // The table says which files were read, as the headings in the drawing do.
  const { view } = await drawn('judge-word-file-set-aside')
  assert.deepEqual(view('en').table.rows.map((row) => row[2]), [...Array(9).fill('PDF and Word'), ...Array(5).fill('PDF only')])
  // Days in order within each group, from May to December.
  assert.deepEqual([ordered(gradings.map((row) => row[1].replaceAll('-', '')).map(Number))[0], numbers.first], [20260529, '2026-05-29'])
})

test('judge-points-never-graded: the missing points are those the grading program wrote down itself', async () => {
  const { numbers, data } = charts['judge-points-never-graded']
  assert.equal(data.rows.length, numbers.answers)
  for (const row of data.rows) {
    assert.equal(sum(row.parts), 100, `${row.task} ${row.answer}`)
    assert.ok(row.all - row.graded >= 0.2 * row.all, `${row.task} ${row.answer}: less than a fifth is missing`)
    row.parts.forEach((part, index) => close(part, (100 * [row.won, row.graded - row.won, row.all - row.graded][index]) / row.all, 1, `${row.task} ${row.answer}`))
  }
  // Since September 1 a grade file states what is missing and the lowest grade.
  const files = then('data/grades').split('\n').filter((name) => /^exp05[01]_.*v2\.2\.json$/.test(name))
  assert.equal(files.length, 2)
  let held = 0
  for (const name of files) {
    const { tasks } = JSON.parse(then(`data/grades/${name}`))
    for (const [id, task] of [['a73fbc98', 'spring-market'], ['4b894ae3', 'bass-notes']]) {
      const [row, own] = [data.rows.find((one) => one.task === task && one.answer === name.slice(0, 6)), tasks.find((one) => one.task_id.startsWith(id))]
      if (!row) continue
      held += 1
      assert.deepEqual([own.score_excluded_max, own.score_excluded_items, Math.round(own.pct), Math.round(own.pct_full_denominator)], [row.all - row.graded, row.openItems, row.grade, row.least], `${name.slice(0, 6)} ${id}`)
    }
  }
  assert.equal(held, 3)
  // The spring market in every grading since August 31: more than two files, and the pictures are refused.
  const market = facts.tally.map(([run]) => run).filter((run) => run !== 'expert').flatMap((run) => {
    const name = then('data/grades').split('\n').filter((one) => one.startsWith(`${run}_`) && one.endsWith('v2.2.json') && (run !== 'exp036' || one.includes('src_6f8811ac')))
    assert.equal(name.length, 1, run)
    const task = JSON.parse(then(`data/grades/${name[0]}`)).tasks.find((one) => one.task_id.startsWith('a73fbc98') && !one.error)
    return task ? [[run, task.selected_deliverables.primary_targets.flatMap((target) => target.paths).length, task.items.filter((item) => item.score_excluded).length]] : []
  })
  assert.deepEqual(market, [['exp035', 1, 0], ['exp040', 4, 34], ['exp050', 2, 0], ['exp051', 4, 34]])
  assert.deepEqual([market.length + 1, market.filter((row) => row[2] > 0).length + 1, market.filter((row) => row[2] === 0).length], [numbers.marketAll, numbers.marketCut, numbers.marketWhole])
  assert.equal(facts.spring_market[0][2], 3)
  // The expert's answer in the same task, as the document on the limit tells it.
  assert.match(then('batch-runner/grading_configs/README.md'), /published 76\.74% is 33 points out of the 43 that were graded — from a\n {2}rubric worth 87/)
  const expert = data.rows.find((row) => row.answer === 'expert')
  assert.deepEqual([expert.won, expert.graded, expert.all, expert.grade], [33, 43, 87, 77])
  assert.deepEqual([numbers.best, numbers.bestLeast, numbers.bestOpen], [94, 47, 51])
  // The 21 gradings, added up.
  const total = (column) => sum(facts.tally.map((row) => row[column]))
  assert.deepEqual([facts.tally.length, total(2), total(4), total(5)], [numbers.gradings, numbers.given, numbers.partly, numbers.refused])
  assert.equal(total(3) + total(4) + total(5) + total(6) + total(7), numbers.given)
  // One video is left out, and the caption says so.
  assert.deepEqual(facts.graded_in_part.filter((row) => (row[5] - row[4]) / row[5] >= 0.2 && row[0] === '75401f7c').length, numbers.films)
})

test('judge-owner-twenty: the scores of May and of the owner are those of the sheet', async () => {
  const { numbers, data } = charts['judge-owner-twenty']
  const { items } = JSON.parse(then('docs/human-in-the-loop/overall-style-gold.json'))
  const pairs = (list) => list.map(([may, owner]) => `${may} ${owner}`).sort()
  assert.deepEqual(pairs(data.rows.map((row) => [row.may, row.owner])), pairs(items.map((item) => [item.machine.v1_mini, item.owner_score])))
  assert.deepEqual([items.length, items.filter((item) => item.machine.v1_mini === 5).length, items.filter((item) => item.owner_score === 5).length], [numbers.files, numbers.full, numbers.ownerFull])
  const average = (key) => sum(data.rows.map((row) => row[key])) / 20
  close(average('may'), numbers.mayAverage, 0.05, 'May')
  close(average('owner'), numbers.ownerAverage, 0.05, 'the owner')
  close(average('august'), numbers.augustAverage, 0.05, 'August')
  // The earlier grading of August, from its own file, and who had no report from the picture check in the later one.
  const [earlier, later] = ['1c967673eb8081a6', '595c7254caf8fbd7'].map((source) => { const { tasks } = JSON.parse(then(`data/grades/${then('data/grades').split('\n').find((name) => name.startsWith('exp003_') && name.includes(source))}`)); return items.map((item) => tasks.find((task) => task.task_id === item.task_id).items.find((one) => /^\s*overall formatting and style/i.test(one.criterion) && one.max_score > 0)) })
  close(sum(earlier.map((item) => item.awarded_score)) / 20, numbers.beforeAverage, 0.05, 'August 19')
  assert.equal(later.filter((item) => !item.visual_provenance?.length).length, numbers.wordOnly)
  // The owner's sheet had two files under another kind: the program had recorded other files as the answers.
  const kinds = (list) => ['xlsx', 'pdf', 'docx', 'pptx'].map((kind) => list.filter((one) => one === kind).length)
  assert.deepEqual([kinds(items.map((item) => item.kind)), data.kinds.map((kind) => kind.files)], [[5, 6, 5, 4], [5, 6, 5, 4]])
  assert.deepEqual(facts.owner.filter(([task, kind]) => items.find((item) => item.task_id.startsWith(task)).kind !== kind).map(([task]) => task).sort(), ['7d7fc9a7', '99ac6944'])
  // A 0 for a table the owner counted among the best.
  const [best, table] = [Math.max(...data.rows.map((row) => row.owner)), data.rows.find((row) => row.code === 'law-quiz')]
  assert.deepEqual([table.owner, table.august], [best, 0])
  assert.match(items.find((item) => item.task_id.startsWith('7bbfcfe9')).owner_reason, /^Best xlsx of the set/)
  assert.match(then('docs/human-in-the-loop/overall-style-gold-selection.md'), /Machine disagreement picked: 6\n/)
})

test('judge-how-large-a-gap: draws from the same differences give the same lines', async () => {
  const { numbers, data } = charts['judge-how-large-a-gap']
  const differences = (lists) => lists.flatMap((list) => list.map(([, from, to]) => to - from))
  const pools = { again: differences(['same-day', 'four-days', 'weeks'].map((name) => facts.moved[name])), doing: differences([facts.done_twice]) }
  assert.deepEqual([pools.again.length, pools.doing.length], [numbers.again, numbers.twice])
  let state = 20261224
  const random = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  for (const [name, pool] of Object.entries(pools)) for (const tasks of [1, 3, 10, 30, 60]) {
    const gaps = Float64Array.from({ length: 20_000 }, () => { let all = 0; for (let n = 0; n < tasks; n++) all += pool[Math.floor(random() * pool.length)] * (random() < 0.5 ? 1 : -1); return Math.abs(all) / tasks }).sort()
    close(gaps[Math.ceil(0.95 * gaps.length) - 1], data[name][tasks - 1], 0.04 * data[name][tasks - 1] + 0.02, `${name}, ${tasks} tasks`)
  }
  // The tasks were picked where an earlier model had stayed below 85, and that is so for each. One of 45 got no file in December.
  assert.match(then('docs/astra-preregistration.md'), /published exp035 grade[\s\S]{0,80}is judged with\n +`pct` below 85/)
  assert.ok(facts.done_twice.every((row) => row[3] < numbers.below))
  assert.deepEqual([facts.done_once.length, facts.done_twice.length + facts.done_once.length], [numbers.missing, 45])
  // One task makes nearly half of the squares. Without it the same draws stay closer together.
  const largest = ordered(pools.doing.map(Math.abs)).at(-1)
  assert.ok(facts.done_twice.some(([, from, to]) => Math.abs(to - from - largest) < 1e-9 && Math.round(from) === numbers.jumpFrom && Math.round(to) === numbers.jumpTo))
  const rest = pools.doing.filter((move) => Math.abs(move) < largest)
  const closer = Float64Array.from({ length: 20_000 }, () => { let all = 0; for (let n = 0; n < 10; n++) all += rest[Math.floor(random() * rest.length)] * (random() < 0.5 ? 1 : -1); return Math.abs(all) / 10 }).sort()
  close(closer[Math.ceil(0.95 * closer.length) - 1], numbers.gapWithout, 0.2, 'without the largest')
  // Both lines fall all the way, and having the work done again always makes the larger gap.
  for (const line of [data.again, data.doing]) for (let index = 1; index < 60; index++) assert.ok(line[index] <= line[index - 1] + 1e-9, String(index))
  assert.ok(data.doing.every((gap, index) => gap > data.again[index]))
  // The sentence under the scale and the table say what the lines say.
  const chart = await drawn('judge-how-large-a-gap')
  assert.equal(chart.control('en').says(10), `With 10 tasks, the gap mostly stays within ${numbers.gapAgain} points when only graded again, and within ${numbers.gapDoing} with the work done again.`)
  assert.deepEqual(chart.view('en', 25).table.rows[0].slice(1), [data.again[24], data.doing[24]].map((gap) => `${gap.toFixed(1)} points`))
})

test('a name stands beside its own number, and a colour has the name of what it stands for', async () => {
  const views = Object.fromEntries((await shownCharts(SLUG)).map((chart) => [chart.id, chart.view('en')]))
  const rows = (id, wanted) => views[id].table.rows.filter((row) => wanted.some((name) => String(row[0]).startsWith(name))).map((row) => row.map(String).join(' | '))
  const keys = (id) => views[id].legend.filter(({ role }) => role).map(({ role, name }) => `${role}: ${name}`)
  assert.deepEqual(rows('judge-page-questions', ['Stage plot', 'Coding rules', 'Scan']), [
    'Stage plot, landscape | Not met | Not met | Not met | Not met | Met | Landscape', 'Coding rules, up to 6 pages | Not met | Not met | Not met | Not met | Met | 5 pages', 'Scan of research papers, 1 page | Partly met | Not met | Partly met | Not met | Not met | 2 pages',
  ])
  assert.deepEqual(rows('judge-what-moves-a-grade', ['Excerpt', 'The same day']), ['The same day | 30 | 0.8 points | 0 | 5.5 points', 'Excerpt → whole files | 191 | 10.1 points | 96 | 60.6 points'])
  assert.deepEqual(rows('judge-owner-twenty', ['Law quiz', 'Stage plot']), ['Law quiz | 5 | 0 | 4', 'Stage plot | 2 | 4 | 3'])
  assert.deepEqual(keys('judge-owner-twenty'), ['none: AI grader, May', 'c: AI grader, August', 'ink: Owner, June'])
  assert.deepEqual(keys('judge-how-large-a-gap'), ['ink: Work done again', 'a: Only graded again'])
  assert.deepEqual(keys('judge-points-never-graded'), ['success: Points won', 'error: Points lost', 'none: Points without a verdict'])
  for (const id of ['judge-page-questions', 'judge-word-file-set-aside']) assert.deepEqual(keys(id).slice(0, 3), ['error: Not met', 'failed: Partly met', 'success: Met'], id)
})
