// The page of one run as a reader meets it: the figures and the drawings say what
// the published report says, every task is in the list, the list can be sorted,
// narrowed down and searched, a task opens and closes with the way back, and all of
// it can be read on a phone and a desktop in both themes. Nothing leaves this
// computer: the runs whose report is on Hugging Face get a made-up one of the same shape.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { answerKeyNote } from '../../src/lib/scoreBasis.js'
import { lookAtPage } from './look-at-page.mjs'
import { openFolds, runDrawn } from './serve-run.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const read = async (path) => JSON.parse(await readFile(new URL(`../../dist/generated/${path}`, import.meta.url), 'utf8'))
const { reports } = await read('reports-index.json')
const [results, runs, errorsFile] = await Promise.all(['results.json', 'runs.json', 'errors.json'].map(read))
const local = reports.filter((report) => report.served_locally)
/** An answer of exp003 that the judge read. */
const LONGEST = (await read('runs/exp003.json')).grade.tasks.find((task) => !task.error && task.avg_score !== null && task.reached_judge !== false).task_id
/** Must match JUDGE_IS_SOLVER in src/data/tooltipTexts.ts. */
const JUDGE_IS_SOLVER = 'The judge is the same model that did the tasks.'
/** All 220 tasks with their jobs. Every run did some of them. */
const { task_results: ALL } = await read('reports/exp042.json')
const jobs = new Map(ALL.map(({ task_id: id, sector, occupation }) => [id, { sector, occupation }]))
/** What the judge gave in exp035. In its made-up report the good answers are the quick ones, so that the gap between its thirds is no chance. */
const { grade: { tasks: GIVEN } } = await read('runs/exp035.json')
const given = new Map(GIVEN.map((task) => [task.task_id, task.avg_score]))

/** A report that a page can read: the tasks, the failed ones with their messages and the number that the model's own check refused are the published ones. The rest is made up. One task takes far longer than all others. */
function standIn({ short_id: id, meta, summary, error_tasks: lost }) {
  const task = (task_id, index, more) => ({ task_id, ...jobs.get(task_id), status: 'success', retried: meta.execution_mode !== 'codex_foundry' && index % 7 === 0, files_count: 2, qa_score: summary.avg_qa_score === null ? null : 2 + (index % 9), qa_passed: null, qa_issues: ['A total does not match.'], qa_suggestion: 'Add a summary.', latency_ms: 14_000 + (id === 'exp035' ? Math.round(100 - 100 * given.get(task_id)) : index % 36) * 1000 + index, instruction: 'x', deliverable_files: ['deliverable_files/a/A report with a long name for a phone.docx'], ...more })
  const ended = new Set(lost.map(({ task_id }) => task_id))
  const refused = summary.total_tasks - summary.success_count - summary.error_count
  const others = ALL.filter(({ task_id }) => !ended.has(task_id)).slice(0, summary.total_tasks - lost.length)
    .map(({ task_id }, index) => task(task_id, index, { ...(index < refused ? { status: 'qa_failed', retried: true } : {}), ...(task_id === LONGEST ? { latency_ms: 357_000 } : {}) }))
  return { short_id: id, meta, summary, task_results: [...lost.map((one, index) => task(one.task_id, index, { ...one, status: 'error', retried: false, files_count: 0, qa_score: null, deliverable_files: [] })), ...others] }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** `2026-11-10` and `2026-11-27` as the page writes them. */
const spokenDays = (dates) => {
  const [[year, month, day], [endYear, endMonth, end]] = [dates[0], dates.at(-1)].map((date) => date.split('-').map(Number))
  const last = `${end} ${MONTHS[endMonth - 1]} ${endYear}`
  if (dates[0] === dates.at(-1)) return last
  return `${day}${year === endYear && month === endMonth ? '' : ` ${MONTHS[month - 1]}`}${year === endYear ? '' : ` ${year}`} to ${last}`
}
const averageOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

/** A time as the page writes it, in milliseconds. */
const spoken = (text) => [...text.matchAll(/([\d.]+)\s(s|min|h)\b/g)].reduce((sum, [, count, unit]) => sum + count * { s: 1000, min: 60_000, h: 3_600_000 }[unit], 0)
/** Every bar is as high as its number asks, measured against the tallest one. Not one that counts something is lower than 2 pixels. */
function barsAreRight(bars, what) {
  const [tall, most] = [Math.max(...bars.map(({ height }) => height)), Math.max(...bars.map(({ tasks }) => tasks))]
  for (const { tasks, height } of bars) assert.ok(Math.abs(height - (tasks && Math.max(2, (tasks / most) * tall))) < 0.5, `${what}: the bar of ${tasks} is ${height} high, and that of ${most} is ${tall}`)
}
/** Two cards beside each other can be of different height, and one more so with its numbers open. The numbers of the shorter one follow its drawing, and the free room is below them. */
async function noHoles(page, what) {
  const cards = page.getByTestId('run-charts').locator('[data-card]')
  const unfold = (open) => cards.evaluateAll((all, chosen) => {
    const numbers = all.map((one) => one.querySelector(':scope > div > details'))
    numbers.forEach((one, index) => { one.open = index === chosen })
    return numbers.map(({ parentElement: box }) => Math.round(box.getBoundingClientRect().top - box.previousElementSibling.getBoundingClientRect().bottom))
  }, open)
  const count = await cards.count()
  assert.ok(count > 2, what)
  for (let open = -1; open < count; open += 1) {
    const holes = await unfold(open)
    assert.ok(holes.every((hole) => hole < 20), `${what}: with card ${open} open, holes of ${holes} pixels above the numbers`)
  }
  await unfold(-1)
}
const wasJudged = (task) => !task.error && task.avg_score !== null && task.reached_judge !== false
/** Near 0 and 100 the grading keeps a rounded score and the exact one beside it. */
const scoreOf = (task) => task.pct_exact ?? task.avg_score * 100
/** The sentence about the quickest and the slowest third, worked out once more from the times and the scores. Says whether their gap can be chance. */
function thirdsAreRight(sentence, judged, tasks, id) {
  const byTime = judged.map((one) => ({ score: scoreOf(one), ms: tasks.find(({ task_id: task }) => task === one.task_id).latency_ms })).sort((a, b) => a.ms - b.ms)
  const size = Math.floor(byTime.length / 3)
  const [quick, slow] = [byTime.slice(0, size), byTime.slice(-size)]
  const [low, high] = [quick, slow].map((some) => averageOf(some.map(({ score }) => score)))
  const gap = Math.abs(high - low)
  const reach = 1.96 * Math.sqrt([[quick, low], [slow, high]].reduce((sum, [some, average]) => sum + some.reduce((all, { score }) => all + (score - average) ** 2, 0) / (size - 1) / size, 0))
  const way = high < low ? 'lower' : 'higher'
  const [, first, one, start, two, points, rest] = /The quickest third \(up to (.+?)\) has ([\d.]+) on average, the slowest third \((.+?) or more\) has ([\d.]+): ([\d.]+ points \w+)\. (.+?) A task that takes long may also be a hard one/.exec(sentence)
  assert.deepEqual([one, two, points], [low.toFixed(1), high.toFixed(1), `${gap.toFixed(1)} points ${way}`], id)
  assert.ok(Math.abs(spoken(first) - quick.at(-1).ms) <= 30_000 && Math.abs(spoken(start) - slow[0].ms) <= 30_000, `${id}: ${first}, ${start}`)
  assert.equal(rest, gap <= reach ? 'A gap of this size can be chance.' : `The 95% range is ${(gap - reach).toFixed(1)} to ${(gap + reach).toFixed(1)} points ${way}. It covers only chance in the choice of the tasks.`, id)
  return gap <= reach
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const origin = `http://127.0.0.1:${address.port}`
  const base = `${origin}/gdpval-realworks`
  const errors = []
  const open = async (path, { theme = 'light', width = 1280, height = 900 } = {}) => {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.asked = []
    page.on('request', (request) => page.asked.push(request.url()))
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await context.route((url) => url.origin !== origin, (route) => {
      const report = reports.find(({ meta }) => route.request().url().includes(`/${meta.experiment_id}/resolve/main/self_report.json`))
      return report ? route.fulfill({ json: standIn(report), headers: { 'access-control-allow-origin': '*' } }) : route.abort()
    })
    await page.goto(`${base}${path}`)
    await runDrawn(page)
    return page
  }
  const words = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim()
  const card = (page, name) => page.getByRole('region', { name, exact: true })
  const ids = (page) => page.locator('[data-task]').evaluateAll((rows) => rows.map((row) => row.dataset.task))

  try {
    // 1. Every run whose report is here: the figures, the squares and the rows are those of the report and of the grading.
    assert.ok(local.length >= 3)
    await Promise.all(local.map(async ({ short_id: id, meta, summary }) => {
      const { task_results: tasks } = await read(`reports/${id}.json`)
      const { grade, different, about, again } = await read(`runs/${id}.json`)
      const page = await open(`/experiments/${id}`)
      const lost = tasks.filter(({ status }) => status === 'error')
      const all = summary.total_tasks === 220
      assert.equal(await words(page.getByRole('heading', { level: 1 })), `${meta.model} on ${all ? 'all ' : ''}${summary.total_tasks} tasks ${id}`)
      assert.ok((await words(page.getByTestId('run-finished'))).startsWith(`Finished ${tasks.length - lost.length} of ${tasks.length} ${lost.length} tasks ended without an answer.`), id)
      // What was different, in the words of the list of runs, and the settings file only as what it says of itself.
      assert.equal(different, runs.runs.find(({ run }) => run === id).different, id)
      assert.equal(await words(page.getByTestId('run-different')), different, id)
      const settings = page.getByTestId('settings-say')
      if (about) assert.match(await words(settings), /^Its settings file says: .+ What reached the model can differ from that\. The line under the title of this page says what was different\.$/, id)
      else assert.equal(await settings.count(), 0, id)
      assert.ok((await words(page.getByTestId('run-time'))).startsWith(meta.composition ? 'Running time ' : 'From start to end '), id)
      const dates = (meta.parts?.map(({ date }) => date) ?? [meta.date]).sort()
      assert.ok((await words(page.getByTestId('run-dates'))).endsWith(`tarted ${spokenDays(dates)}.`), `${id}: ${await words(page.getByTestId('run-dates'))}, not ${dates}`)
      const answers = await page.locator('header a[href^="https://huggingface.co/"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')))
      const from = meta.parts ?? (meta.publication_plan === 'dry_run_no_step7' ? [] : [meta])
      assert.equal(answers.length, from.length, id)
      from.forEach(({ experiment_id: one }, index) => assert.match(answers[index], new RegExp(`^https://huggingface\\.co/datasets/HyeonSang/${one}(/|$)`), id))
      const full = results.runs.find((run) => run.run === id)
      // The tries, as the page of the errors counts them.
      const tries = errorsFile.runs.find(({ run }) => run === id).again
      const said = await words(page.getByTestId('run-tried-again'))
      assert.ok(said.startsWith(`Tried again ${tries.tasks} `) && said.endsWith(`${tries.finished === tries.tasks ? `All ${tries.finished}` : tries.finished} of them finished then.`), `${id}: ${said}`)
      if (full) {
        const score = await words(page.getByTestId('run-judged-score'))
        for (const part of [`${grade.summary.avg_score_pct.toFixed(1)} published average of ${full.counted} of 220 tasks`, `${full.all.toFixed(1)} with 0 for every task that has no score`, `± ${grade.summary.ci_pct}`]) assert.ok(score.includes(part), `${id} does not say "${part}": ${score}`)
        assert.equal(score.includes(JUDGE_IS_SOLVER), meta.model === grade.judge_model, `${id}: the judge is one of the models`)
        assert.equal(full.again, tries.tasks, id)
        const spent = meta.composition.booked?.find(({ what }) => what === 'solving')
        if (spent) assert.ok((await words(page.getByTestId('run-cost'))).includes(spent.usd.toLocaleString('en-US', { style: 'currency', currency: 'USD' })), id)
        assert.doesNotMatch(await words(page.getByTestId('composition-money')), /_/, `${id}: the name of a price list as it stands in the records`)
        const ways = await page.getByTestId('run-to-grade').getAttribute('href')
        assert.ok(ways.endsWith(`/grades/${full.grade}`), ways)
      } else await page.getByTestId('run-not-judged').waitFor()

      // The way of running stands in plain words, with the recorded word behind them.
      await page.locator('details[data-fold="made"] dd').filter({ hasText: /^[A-Z][^()]+ \(\w+\)$/ }).waitFor()

      // A square for each task, and one for each that did not finish by its reason.
      const ended = await page.locator('[data-ended]').evaluateAll((nodes) => nodes.map((node) => node.dataset.ended))
      assert.equal(ended.length, tasks.length, id)
      assert.equal(ended.filter((one) => one === 'lost').length, lost.length, id)
      // A stroke through a square means "counts as 0" on the first page, so no square has one here.
      const forms = await page.locator('[data-ended]').evaluateAll((nodes) => [...new Set(nodes.map((node) => `${node.dataset.ended} ${node.querySelector('path') ? 'crossed out' : node.querySelector('[fill="none"]') ? 'an empty frame' : node.querySelector('[stroke]') ? 'a frame' : 'full'}`))])
      assert.ok(forms.every((form) => ['once full', 'again a frame', 'lost an empty frame'].includes(form)), `${id}: ${forms}`)
      // The key counts the squares, and a task that a run did a second time is one of the tasks of the page of the errors.
      const key = Object.fromEntries((await card(page, `What became of the ${tasks.length} tasks?`).locator('ul').first().locator('li').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim().split(': ')).map(([name, some]) => [name, Number(some)]))
      const second = new Set(again.which)
      const finishedLater = tasks.filter((task) => task.status !== 'error' && (task.retried || second.has(task.task_id.slice(0, 8)))).length
      assert.equal(finishedLater, tries.finished, id)
      assert.deepEqual(key, { 'Finished at once': tasks.length - lost.length - finishedLater, 'Finished after another try': finishedLater, 'Not finished': lost.length }, id)
      assert.equal(ended.filter((one) => one === 'again').length, finishedLater, id)
      const reasons = page.getByTestId('failure-breakdown').locator('[data-why]')
      const { failed } = errorsFile.runs.find(({ run }) => run === id)
      const counted = {}
      for (const [, word] of failed) { const { name } = errorsFile.reasons[errorsFile.words[word][1]]; counted[name] = (counted[name] ?? 0) + 1 }
      assert.deepEqual(Object.fromEntries(await reasons.evaluateAll((nodes) => nodes.map((node) => [node.dataset.why, node.querySelectorAll('svg > *').length]))), counted, `${id}: the reasons of the page of the errors`)
      assert.equal((await reasons.locator('svg > *').count()), lost.length, id)
      // In the colours of that page, and with its closer words.
      const drawn = await reasons.evaluateAll((nodes) => nodes.map((node) => [node.dataset.why, [...node.querySelectorAll('svg > *')].map((one) => one.outerHTML), [...node.querySelectorAll('[data-closer]')].map((one) => one.dataset.closer)]))
      for (const [name, squares, closer] of drawn) {
        const { id: reason } = errorsFile.reasons.find((one) => one.name === name)
        assert.ok(reason === 'none' || squares.every((one) => one.includes(`--why-${reason}`)), `${id}: ${name} has another colour than on the page of the errors`)
        const known = new Set(failed.filter(([, word]) => errorsFile.reasons[errorsFile.words[word][1]].name === name).map(([, word]) => errorsFile.words[word][0]))
        assert.ok(closer.every((word) => known.has(word)), `${id}: ${name}: ${closer}`)
        const recorded = await reasons.and(page.locator(`[data-why="${name}"]`)).locator('[data-failure-category]').count()
        assert.ok(closer.length > 0 || recorded > 0 || reason === 'none' || [...known].every((word) => name.toLowerCase().includes(word.toLowerCase())), `${id}: ${name} has no closer word, and could have ${[...known]}`)
      }
      // Each task that the card names stands beside its kind of work.
      const listed = await page.getByTestId('failure-breakdown').locator('li li').evaluateAll((nodes) => nodes.map((node) => [node.querySelector('button').title.replace('Task ', ''), node.lastElementChild.textContent]))
      assert.deepEqual(new Map(listed), new Map(failed.map(([task]) => errorsFile.tasks[task]).map(([short, sector]) => [short, errorsFile.sectors[sector][0]])), id)
      await noHoles(page, id)
      // The card that names its tasks has the whole width.
      const widths = await page.getByTestId('run-charts').evaluate((charts) => [charts.clientWidth, charts.querySelector('[data-testid="failure-breakdown"]').closest('[data-card]').offsetWidth])
      assert.equal(widths[0] === widths[1], lost.length <= 12, `${id}: ${widths}`)
      const steps = await page.locator('[data-step]').evaluateAll((nodes) => nodes.map((node) => Number(node.dataset.step)))
      assert.equal(steps.reduce((sum, some) => sum + some, 0), tasks.filter(({ latency_ms: ms }) => ms).length, id)
      barsAreRight(await page.locator('[data-step]').evaluateAll((nodes) => nodes.map((node) => ({ tasks: Number(node.dataset.step), height: Number(node.querySelector('rect').getAttribute('height')) }))), id)
      const took = tasks.map(({ latency_ms: ms }) => ms).filter(Boolean).sort((a, b) => a - b)
      const half = (took[Math.floor((took.length - 1) / 2)] + took[Math.ceil((took.length - 1) / 2)]) / 2
      const [, named] = /Half of them took less than (.+?)\. /.exec(await words(card(page, 'How long did the tasks take?')))
      assert.ok(Math.abs(spoken(named) - half) <= 500, `${id}: half of the tasks took less than ${half} ms, not ${named}`)
      const [, most] = /The longest took (.+?): /.exec(await words(card(page, 'How long did the tasks take?')))
      assert.ok(Math.abs(spoken(most) - took.at(-1)) <= 30_000, `${id}: the longest took ${took.at(-1)} ms, not ${most}`)
      if (full) {
        // Every dot stands at its time and its score, read off the drawing's own scale. A time beyond the scale stands beside it.
        const { dots, texts, wall } = await card(page, 'Did longer work score better?').locator('[data-plot] svg').evaluate((svg) => ({
          dots: [...svg.querySelectorAll('[data-dot]')].map((dot) => [Number(dot.getAttribute('cx')), Number(dot.getAttribute('cy'))]),
          texts: [...svg.querySelectorAll('text')].map((text) => ({ said: text.textContent, middle: text.getAttribute('text-anchor') === 'middle', x: Number(text.getAttribute('x')), y: Number(text.getAttribute('y')) })),
          wall: Number(svg.querySelector('[data-beyond] line')?.getAttribute('x1') ?? Infinity),
        }))
        const level = (score) => texts.find(({ said }) => said === String(score)).y
        const ticks = texts.filter(({ middle }) => middle).map(({ said, x }) => [Math.log(spoken(said)), x])
        const [[from, left], [to, right]] = [ticks[0], ticks[ticks.length - 1]]
        const judged = grade.tasks.filter(wasJudged)
        assert.equal(dots.length, judged.length, id)
        thirdsAreRight(await words(card(page, 'Did longer work score better?')), judged, tasks, id)
        for (const one of judged) {
          const x = left + ((Math.log(tasks.find(({ task_id: task }) => task === one.task_id).latency_ms) - from) / (to - from)) * (right - left)
          const y = level(0) - 4 + (scoreOf(one) / 100) * (level(100) - level(0))
          assert.ok(dots.some(([cx, cy]) => Math.abs(cy - y) < 0.6 && (Math.abs(cx - x) < 0.6 || (cx > wall && x > wall))), `${id}: no dot at the time and the score of ${one.task_id}`)
        }
      }

      // Every task is in the list, 25 of them at first.
      assert.equal((await ids(page)).length, 25, id)
      assert.equal(await page.locator('[data-task]').first().evaluate((row) => new Set([...row.children].map((cell) => getComputedStyle(cell).verticalAlign)).size), 1, `${id}: the cells of a row do not start on one line`)
      await page.getByRole('button', { name: `Show all ${tasks.length} tasks` }).click()
      // The keyboard goes on at the first row that this brought.
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('[data-task]')].indexOf(document.activeElement)), 25, `${id}: the focus after "Show all"`)
      assert.deepEqual((await ids(page)).sort(), tasks.map(({ task_id: task }) => task.slice(0, 8)).sort(), id)
      const cells = await page.locator('section[aria-labelledby="all-tasks"] table').evaluate((table) => {
        const [files, time] = ['Files', 'Time'].map((name) => [...table.tHead.rows[0].cells].findIndex(({ textContent }) => textContent.startsWith(name)))
        return [...table.tBodies[0].rows].map((row) => ({ id: row.dataset.task, files: row.cells[files].textContent, time: row.cells[time].textContent, mark: row.querySelector('[data-task-grade]')?.textContent, bar: parseFloat(row.querySelector('[data-task-grade] [style]')?.style.width) }))
      })
      for (const { id: short, files, time, mark, bar } of cells) {
        const is = ({ task_id: task }) => task.startsWith(short)
        assert.equal(files, String(tasks.find(is).files_count), `${id}, ${short}: its files`)
        const ms = tasks.find(is).latency_ms
        assert.ok(ms ? Math.abs(spoken(time) - ms) <= (ms < 3_600_000 ? 500 : 30_000) : time === '–', `${id}, ${short}: it took ${ms} ms, and the page says ${time}`)
        const one = full && grade.tasks.filter(wasJudged).find(is)
        if (one) assert.ok(Math.abs(mark - scoreOf(one)) <= 0.51 && Math.abs(bar - scoreOf(one)) < 0.1, `${id}, ${short}: the score is ${scoreOf(one)}, the page writes ${mark} and draws ${bar}`)
      }

      // The window of a task: its files, its time, and a text that the report cut says that it is only the beginning.
      const texts = (field, length) => [false, true].map((whole) => ({ whole, one: tasks.find((task) => task[field] && ([...task[field]].length < length) === whole) })).filter(({ one }) => one)
      for (const [field, length, testid, name] of [['deliverable_summary', 300, 'answer-text', 'what the model wrote about its answer'], ['instruction', 2000, 'task-text', 'the task, word for word']]) for (const { whole, one } of texts(field, length)) {
        await page.locator(`[data-task="${one.task_id.slice(0, 8)}"] button`).click()
        const inside = page.getByTestId('task-window')
        const facts = Object.fromEntries((await inside.locator('dl').first().locator('> div').evaluateAll((nodes) => nodes.map((node) => [node.querySelector('dt').textContent, node.querySelector('dd').textContent]))))
        assert.equal(facts.Files, String(one.files_count), `${id}, ${one.task_id}`)
        assert.ok(one.latency_ms ? Math.abs(spoken(facts.Time) - one.latency_ms) <= 30_000 : facts.Time === '–', `${id}, ${one.task_id}: ${facts.Time}`)
        const part = inside.getByTestId(testid)
        await part.evaluate((node) => { if (node.tagName === 'DETAILS') node.open = true })
        assert.equal(await part.locator('h3, summary').textContent(), whole ? name[0].toUpperCase() + name.slice(1) : `The beginning of ${name}`, `${id}, ${one.task_id}`)
        assert.equal((await part.locator('p').first().textContent()).endsWith(' ...'), !whole, `${id}, ${one.task_id}`)
        if (field === 'instruction') assert.equal(await part.locator('a[href="https://huggingface.co/datasets/openai/gdpval"]').count(), whole ? 0 : 1, `${id}, ${one.task_id}`)
        await page.keyboard.press('Escape')
        await inside.waitFor({ state: 'detached' })
      }

      // The run's page asks for nothing that it does not show: not the lists of all runs and gradings, not Hugging Face.
      const asked = page.asked.filter((url) => /grades-index|reports-index/.test(url) || !url.startsWith(origin))
      assert.deepEqual(asked, [], id)
      // The AI that wrote the texts did not see the second tries of exp034.
      assert.equal(await page.getByTestId('tries-denied').count(), id === 'exp034' ? 1 : 0, id)
      if (id === 'exp034') assert.match(await words(page.getByTestId('tries-denied')), new RegExp(`it is wrong: ${tries.tasks} tasks were tried again inside the run, and ${tries.finished} of them finished then\\.$`))
      const main = await page.locator('main').innerText()
      assert.doesNotMatch(main, /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/, id)
      assert.doesNotMatch(main, /\*\*|(?:^|[\s"'(])\/(?:home|tmp|Users|workspace|opt|mnt)\//m, `${id}: stars or a folder of a build machine`)
      assert.doesNotMatch(main, /[\u{1F300}-\u{1FAFF}]/u, id)
      await page.context().close()
    }))

    // 2. The list: sorted by a column, narrowed down, searched, and back to all of it.
    const page = await open('/experiments/exp059')
    const scores = async () => (await page.locator('[data-task-grade]').evaluateAll((cells) => cells.map((cell) => cell.innerText.trim().split('\n').at(-1)))).filter((text) => text !== 'no score').map(Number)
    const head = page.getByRole('columnheader', { name: 'Judged score' })
    await head.getByRole('button').click()
    assert.equal(await head.getAttribute('aria-sort'), 'ascending')
    const up = await scores()
    assert.equal(up.length, 25)
    assert.deepEqual(up, [...up].sort((a, b) => a - b))
    await head.getByRole('button').click()
    assert.equal(await head.getAttribute('aria-sort'), 'descending')
    const down = await scores()
    assert.deepEqual(down, [...down].sort((a, b) => b - a))
    assert.ok(down[0] > up[0])
    const list = page.getByRole('region', { name: 'All 220 tasks' })
    await page.getByLabel('Kind of work', { exact: true }).selectOption('Retail')
    assert.ok((await list.locator('[data-task]').allInnerTexts()).every((text) => text.includes('Retail')))
    await page.getByLabel('Search by job or task id').fill('no such job')
    await list.getByText('No task fits.').waitFor()
    await list.getByRole('button', { name: 'Show all tasks' }).click()
    await list.getByRole('status').filter({ hasText: 'Open a task to see' }).waitFor()
    const holder = () => page.evaluate(() => document.activeElement.id || document.activeElement.getAttribute('aria-label'))
    assert.equal(await holder(), 'all-tasks', 'the focus after "Show all tasks"')
    // The window of a task and the published files show its whole id, and the whole name of its kind of work.
    const [some] = ALL
    await page.getByLabel('Search by job or task id').fill(some.task_id)
    await list.getByRole('status').filter({ hasText: '1 of 220 tasks shown.' }).waitFor()
    assert.deepEqual(await ids(page), [some.task_id.slice(0, 8)])
    await page.getByLabel('Search by job or task id').fill('Health Care and Social Assistance')
    await list.getByRole('status').filter({ hasText: `${ALL.filter(({ sector }) => sector === 'Health Care and Social Assistance').length} of 220 tasks shown.` }).waitFor()
    await page.getByLabel('Search by job or task id').fill('')
    // Each choice says how many tasks it leaves, and leaves so many.
    for (const label of await page.getByLabel('Which tasks').locator('option').allTextContents()) {
      const [, count] = /\((\d+)\)$/.exec(label)
      await page.getByLabel('Which tasks').selectOption({ label })
      if (count !== '220') await list.getByRole('status').filter({ hasText: `${count} of 220 tasks shown.` }).waitFor()
    }
    await page.getByLabel('Which tasks').selectOption('all')

    // 3. A number under a reason leads to its tasks in the list.
    // The keyboard goes along with the screen: from the heading of the list, and not back up.
    const reason = page.getByTestId('failure-breakdown').locator('[data-why]').first()
    const number = reason.getByRole('button').first()
    const count = await number.textContent()
    assert.equal(await number.getAttribute('aria-label'), `${count} tasks: ${await reason.getAttribute('data-why')}. Show them`)
    await number.focus()
    await page.keyboard.press('Enter')
    await list.getByRole('status').filter({ hasText: `${count} of 220 tasks shown.` }).waitFor()
    assert.equal(await holder(), 'all-tasks', 'the focus after a number under a reason')
    const above = () => list.evaluate((node) => Math.round(node.getBoundingClientRect().top))
    assert.ok(await above() >= 0 && await above() < 200, `the list stands at ${await above()}`)
    await page.keyboard.press('Tab')
    assert.equal(await holder(), 'Search by job or task id')

    // 4. A task opens on a click and closes with the way back, and the page stays where it was.
    await page.getByLabel('Which tasks').selectOption('all')
    const row = page.locator('[data-task]').nth(12)
    await row.scrollIntoViewIfNeeded()
    const [place, task] = [await page.evaluate(() => window.scrollY), await row.getAttribute('data-task')]
    assert.ok(place > 1000)
    await row.click()
    const opened = page.getByTestId('task-window')
    await opened.waitFor()
    assert.equal(new URL(page.url()).search, `?task=${task}`)
    assert.equal(await page.evaluate(() => window.scrollY), place)
    await page.goBack()
    await opened.waitFor({ state: 'detached' })
    assert.equal(new URL(page.url()).search, '')
    assert.equal(await page.evaluate(() => window.scrollY), place)
    // The address of a task opens it, and Escape closes it.
    await page.goto(`${base}/experiments/exp059?task=${task}`)
    await opened.waitFor()
    await page.keyboard.press('Escape')
    await opened.waitFor({ state: 'detached' })
    assert.equal(new URL(page.url()).search, '')
    // The keyboard goes on from the row, however the window was closed.
    const [row13, button] = [page.locator(`[data-task="${task}"]`), page.locator(`[data-task="${task}"] button`)]
    const holds = () => row13.evaluate((node) => node.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON')
    for (const [way, start, close] of [
      ['Enter and Escape', async () => { await button.focus(); await page.keyboard.press('Enter') }, () => page.keyboard.press('Escape')],
      ['a click on the row and Close', () => row13.click({ position: { x: 4, y: 4 } }), () => page.getByTestId('task-modal-close').click()],
      ['a click on the name and the way back', () => button.click(), () => page.goBack()],
    ]) {
      await start()
      await opened.waitFor()
      await close()
      await opened.waitFor({ state: 'detached' })
      assert.equal(await holds(), true, `${way}: the focus is lost`)
    }

    // An answer that holds content of the answer key says so beside its score: a link can lead straight to its window.
    const [marked] = answerKeyNote('exp042_sol_full220').tasks
    const held = await open(`/experiments/exp042?task=${marked}`)
    assert.match(await words(held.getByTestId('task-window')), /This answer holds content of the answer key\. Do not compare its score with any other run's\./)
    await held.goto(`${base}/experiments/exp042?task=${ALL.find(({ status, task_id: id }) => status === 'success' && !answerKeyNote('exp042_sol_full220').tasks.includes(id.slice(0, 8))).task_id.slice(0, 8)}`)
    await held.getByTestId('task-window').waitFor()
    assert.equal(await held.getByTestId('holds-answer-key').count(), 0)
    await held.context().close()

    // 5. The keyboard reads a drawing, and the numbers behind it are one click away.
    const became = card(page, 'What became of the 220 tasks?')
    await became.locator('[data-plot]').focus()
    await page.keyboard.press('ArrowRight')
    await became.locator('[data-plot]').getByRole('status').filter({ hasText: /^(Finished|Not finished).+task [0-9a-f]{8}/ }).waitFor({ state: 'attached' })
    await became.getByText('Show the numbers').click()
    const counted = await became.locator('tbody tr').evaluateAll((rows) => rows.map((one) => Number(one.children[1].textContent)))
    assert.equal(counted.reduce((sum, some) => sum + some, 0), 220)
    await page.context().close()

    // 6. What a run did not record is a dash and a sentence, not a 0, and a few tasks make no picture.
    const old = await open('/experiments/exp025')
    const kept = reports.find(({ short_id: id }) => id === 'exp025').summary
    assert.ok((await words(old.getByTestId('run-finished'))).startsWith(`Finished ${kept.total_tasks - kept.error_count} of ${kept.total_tasks} ${kept.error_count} tasks ended without an answer. ${kept.total_tasks - kept.error_count - kept.success_count} of the ${kept.total_tasks - kept.error_count} answers did not pass the model's own check`), await words(old.getByTestId('run-finished')))
    assert.equal(await words(old.getByTestId('run-cost')), 'Cost of solving – It was not recorded, so nobody knows it.')
    // A word has a count only where its reason has others too, and the count never goes to the next line without its word.
    const why = await card(old, 'Why did tasks not finish?').textContent()
    assert.match(why, /ModuleNotFoundError\u00a0\(1\)/)
    assert.doesNotMatch(why, / \(\d+\)|SyntaxError\u00a0/)
    // An answer that the model's own check refused was tried again too. The row, the choice and the window say which ones these are.
    const refused = kept.total_tasks - kept.success_count - kept.error_count
    assert.equal(refused, 22)
    const REFUSED = "Did not pass the model's own check"
    assert.ok((await words(old.getByTestId('run-tried-again'))).startsWith(`Tried again ${kept.retried_count} In a later round, because they had failed or their answer had not passed the model's own check.`), await words(old.getByTestId('run-tried-again')))
    assert.match(await words(old.getByTestId('retry-rounds').locator('xpath=..')), /tasks that had failed and those whose answer had not passed the model's own check\./)
    assert.match(await words(card(old, 'What became of the 220 tasks?')), new RegExp(`${refused} of the \\d+ tasks that finished after another try still did not pass the model's own check\\.`))
    const own = standIn(reports.find(({ short_id: id }) => id === 'exp025')).task_results.map(({ qa_score: score }) => score)
    barsAreRight(await card(old, 'What did the model think of its own answers?').locator('[data-own]').evaluateAll((nodes) => nodes.map((node) => ({ own: Number([...node.querySelectorAll('text')].at(-1).textContent), at: Number(node.querySelector('rect').getAttribute('x')), height: Number(node.querySelector('rect').getAttribute('height')) }))).then((bars) => bars.sort((a, b) => a.at - b.at).map((bar, index) => { assert.equal(bar.own, index, 'the scores do not stand in their order'); return bar }).map(({ own: score, height }) => ({ height, tasks: own.filter((one) => one === score).length }))), 'the own scores of exp025')
    assert.ok((await words(old.getByTestId('run-own-score'))).startsWith(`The model's own score ${kept.avg_qa_score.toFixed(1)} of 10 `))
    const squares = card(old, 'What became of the 220 tasks?').locator('[data-plot]')
    await squares.focus()
    for (let step = 0; step < 220 && !/did not pass/.test(await squares.getByRole('status').textContent()); step += 1) await old.keyboard.press('ArrowRight')
    assert.match(await squares.getByRole('status').textContent(), /^Finished after another try, but it did not pass the model's own check\. /)
    await old.getByLabel('Which tasks').selectOption({ label: `${REFUSED} (${refused})` })
    await old.getByRole('region', { name: 'All 220 tasks' }).getByRole('status').filter({ hasText: `${refused} of 220 tasks shown.` }).waitFor()
    assert.ok((await old.locator('[data-task-finished]').allInnerTexts()).every((text) => text === "After another try, but it did not pass the model's own check"))
    await old.setViewportSize({ width: 390, height: 800 })
    assert.ok((await old.locator('[data-task]').allInnerTexts()).every((text) => text.includes(REFUSED)), 'a phone does not say it')
    await old.locator('[data-task]').first().click()
    assert.equal(await words(old.getByTestId('failed-own-check')), "The answer did not pass the model's own check, so this run did not count it as a success.")
    assert.match(await words(old.getByTestId('external-grade')), /This site shows no judged score for this run\.$/)
    assert.equal(await old.locator('details[data-fold="records"] h2').textContent(), 'Time, files and tries')
    await old.context().close()
    // In most runs every answer counted, so only a failure led to a second try. Their page says nothing about a check.
    const plain = reports.find(({ short_id: id, summary: s }) => s.retried_count > 1 && s.success_count + s.error_count === s.total_tasks && !results.runs.some(({ run }) => run === id)).short_id
    const early = await open(`/experiments/${plain}`)
    assert.match(await words(early.getByTestId('run-tried-again')), /In a later round, because they had failed\./, plain)
    assert.doesNotMatch(await words(early.locator('main')), /pass(ed)? the model's own check/, plain)
    await early.context().close()
    // One task, and its answer did not pass: a sentence for one, not "1 of the 1 answers".
    const one = await open('/experiments/exp026c')
    assert.match(await words(one.getByTestId('run-finished')), /The answer did not pass the model's own check, and this run did not count it as a success\.$/)
    assert.match(await words(one.getByTestId('run-tried-again')), /because it had failed or its answer had not passed the model's own check\. It did not pass then either\.$/)
    // Its record of the cost has no success either, though the task left an answer.
    await one.locator('details[data-fold="cost"]').evaluate((node) => { node.open = true })
    assert.match(await words(one.locator('[data-cost-summary-field="problem_solving_cost"]')), /For each success Not recorded Of it for tasks without a success 1 task, \$0\.2855/)
    assert.equal(await words(one.getByTestId('run-not-judged')), 'This site shows no judged score for this run. So it cannot say how good the answers are: a task that finished can still be wrong.')
    await one.context().close()
    const few = await open('/experiments/exp030')
    assert.equal(await few.getByTestId('run-charts').count(), 0)
    await few.getByRole('heading', { name: 'All 5 tasks' }).waitFor()
    await few.context().close()

    // 7. One task that took far longer than all others stands beside the scale of time, with its time.
    const long = await open('/experiments/exp003')
    await noHoles(long, 'exp003')
    const time = card(long, 'Did longer work score better?')
    assert.equal(spoken(await time.locator('[data-beyond] text').last().textContent()), 357_000)
    assert.match(await words(time), /One task took much longer than the others and stands at the right edge\./)
    const [wall, ...ends] = await time.locator('[data-beyond] line, [data-third]').evaluateAll((lines) => lines.map((line) => Number(line.getAttribute('x2'))))
    assert.ok(ends.length === 2 && ends.every((end) => end < wall), `the averages end at ${ends}, the scale at ${wall}`)
    const dots = await time.locator('[data-dot]').evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute('cx'))))
    assert.equal(dots.filter((dot) => dot > wall).length, 1, 'the dot of the long task stands in the scale')
    // On a phone the model's own score has no column beside the judge's. It stands under the job.
    await long.setViewportSize({ width: 390, height: 800 })
    await long.getByRole('columnheader', { name: 'Own score' }).waitFor({ state: 'hidden' })
    assert.ok((await long.locator('[data-task]').allInnerTexts()).some((text) => /own score \d+ of 10/.test(text)), 'a phone does not say the own score')
    // Nor has it a column for the time. A list of orders puts the longest task on top.
    await long.getByLabel('Order', { exact: true }).selectOption({ label: 'Longest first' })
    assert.equal((await ids(long))[0], LONGEST.slice(0, 8))
    await long.context().close()

    // 8. A link to the texts of the AI opens them, once the tasks above them are there. The way back leads to where the reader was.
    for (const width of [1280, 390]) {
      const texts = await open('/experiments/exp030', { width })
      // The report comes late, and the browser does not hold the place by itself while the list grows: not every browser does.
      await texts.context().route((url) => url.origin !== origin, async (route) => { await new Promise((done) => setTimeout(done, 400)); await route.fallback() })
      await texts.context().addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.head.append(Object.assign(document.createElement('style'), { textContent: '* { overflow-anchor: none }' })) }))
      const heading = texts.getByRole('heading', { name: 'What an AI wrote about this run' })
      const top = () => heading.evaluate((node) => Math.round(node.getBoundingClientRect().top))
      const stands = async (from, to, what) => { for (let calm = 0, tries = 0; calm < 4; tries += 1) { const at = await top(); if (tries > 60) assert.fail(`${what}, ${width}: the heading stands at ${at}`); calm = at >= from && at <= to ? calm + 1 : 0; await texts.waitForTimeout(100) } }
      for (const [what, arrive] of [['the texts', () => texts.goto(`${base}/experiments/exp025#ai-text`)], ['the texts after a reload', () => texts.reload()]]) {
        await arrive()
        await texts.locator('[data-task]').first().waitFor()
        await texts.locator('#ai-text').waitFor()
        assert.equal(await texts.locator('#ai-text').evaluate((node) => node.closest('details').open), true)
        await stands(57, 140, what)
      }
      await texts.evaluate(() => window.scrollBy({ top: -500, behavior: 'instant' }))
      const place = await top()
      await texts.getByRole('link', { name: 'Grading', exact: true }).filter({ visible: true }).click()
      await texts.waitForURL('**/?tab=grading')
      await texts.goBack()
      await texts.locator('#ai-text').waitFor()
      await stands(place - 8, place + 8, 'the way back')
      await texts.context().close()
    }

    // 9. Every number beside a second try is that of the page of the errors, also for a full run whose tasks stand on Hugging Face.
    const sol = await open('/experiments/exp035')
    const whole = reports.find(({ short_id: id }) => id === 'exp035')
    await noHoles(sol, 'exp035')
    const { again: tries, failed: ended } = errorsFile.runs.find(({ run }) => run === 'exp035')
    assert.match(await words(sol.getByTestId('run-tried-again')), new RegExp(`^Tried again ${tries.tasks} .+ ${tries.finished} of them finished then\\.$`))
    const became35 = await words(card(sol, 'What became of the 220 tasks?'))
    for (const part of [`Finished at once: ${220 - tries.finished - ended.length}`, `Finished after another try: ${tries.finished}`, `Not finished: ${ended.length}`]) assert.ok(became35.includes(part), became35)
    assert.equal(await sol.getByRole('link', { name: 'The answers on Hugging Face' }).getAttribute('href'), `https://huggingface.co/datasets/HyeonSang/${whole.meta.experiment_id}`)
    assert.equal(thirdsAreRight(await words(card(sol, 'Did longer work score better?')), GIVEN.filter(wasJudged), standIn(whole).task_results, 'exp035'), false, 'a gap beyond chance')
    // Its record has no rounds, so the part on time and files does not promise tries.
    assert.equal(await sol.locator('details[data-fold="records"] h2').textContent(), 'Time and files')
    // The record of its cost holds few calls, and the later count says on how many it stands.
    await sol.locator('details[data-fold="cost"]').evaluate((node) => { node.open = true })
    const costs = await words(sol.locator('[data-cost-summary-field="problem_solving_cost"]'))
    const { derived_cost: later, cost_summary: { problem_solving_cost: solving } } = whole
    for (const part of [`${later.calls_total} calls for all ${later.tasks_with_a_call} tasks. ${later.calls_measured} of the calls have a price.`, `Cost records that hold a call ${solving.receipt_tasks - solving.not_run_tasks} of 220`]) assert.ok(costs.includes(part), costs)
    await sol.context().close()

    // 10. The tasks under a reason: two of the same job are told apart by their id, and a finger can hit each of them.
    const twins = await open('/experiments/exp026', { width: 360, height: 740 })
    const names = await twins.getByTestId('failure-breakdown').locator('li li button').evaluateAll((links) => links.map((link) => ({ said: link.textContent, height: link.getBoundingClientRect().height })))
    assert.equal(names.length, 6)
    assert.equal(new Set(names.map(({ said }) => said)).size, names.length, names.map(({ said }) => said).join(', '))
    assert.equal(names.filter(({ said }) => /^Software Developers [0-9a-f]{8}$/.test(said)).length, 3)
    assert.ok(names.every(({ height }) => height >= 28), names.map(({ height }) => height).join())
    await twins.context().close()

    // 11. The way back leads to the list as the reader left it, if the list hands on its address. ?debug=1 goes along.
    const guest = await open('/experiments/exp042?debug=1')
    for (const testid of ['run-to-grade', 'run-way-back']) assert.match(await guest.getByTestId(testid).getAttribute('href'), /[?&]debug=1$/, testid)
    assert.equal(await words(guest.getByTestId('run-way-back')), 'All runs')
    await guest.goto(`${base}/?tab=runs&model=gpt-5.2-chat`)
    await guest.locator('[data-run]').first().waitFor()
    await guest.evaluate((path) => { history.pushState({ usr: { list: '/?tab=runs&model=gpt-5.2-chat' }, key: 'fromlist', idx: 9 }, '', path) }, '/gdpval-realworks/experiments/exp010')
    await guest.reload()
    await runDrawn(guest)
    const wayBack = guest.getByTestId('run-way-back')
    assert.deepEqual([await words(wayBack), await wayBack.getAttribute('href')], ['Back to the list', '/gdpval-realworks/?tab=runs&model=gpt-5.2-chat'])
    // It says the same behind an open task.
    await guest.locator('[data-task] button').first().click()
    await guest.getByTestId('task-window').waitFor()
    assert.equal(await words(wayBack), 'Back to the list')
    await guest.keyboard.press('Escape')
    await guest.getByTestId('task-window').waitFor({ state: 'detached' })
    await wayBack.click()
    await guest.waitForURL('**/?tab=runs&model=gpt-5.2-chat')
    await guest.context().close()

    // 12. A run without a report says what the list of all runs knows about it, and a part of a full run shows no notes of its settings file.
    const only = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const bare = await only.newPage()
    for (const id of ['exp061', 'exp044', 'exp048', 'exp063']) {
      const line = runs.runs.find(({ run }) => run === id)
      const { part_of: whole } = await read(`runs/${id}.json`)
      await bare.goto(`${base}/experiments/${id}`)
      const went = await words(bare.getByTestId('run-went'))
      for (const part of [`Finished ${line.finished} of ${line.tasks} `, `Judged score ${line.score.toFixed(1)} of 100 The average of ${line.counted === line.tasks ? 'all' : `${line.counted} of`} ${line.tasks} tasks`, `Date ${spokenDays([line.date])} `]) assert.ok(went.includes(part), `${id}: "${part}" is not in: ${went}`)
      const [, time] = /Time (.+?) (?:From start|It was)/.exec(went)
      assert.ok(line.seconds === null ? time === '–' : Math.abs(spoken(time) - line.seconds * 1000) <= 30_000, `${id}: ${time}`)
      const page = await words(bare.getByTestId('only-judged'))
      assert.doesNotMatch(page, /cannot show how the run went/)
      assert.equal(page.includes(JUDGE_IS_SOLVER), line.model === line.judge, `${id}: the judge is one of the models`)
      if (whole) assert.doesNotMatch(page, /settings file/, `${id}: notes of ours stand on the page`)
      assert.equal(await bare.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, id)
    }
    // It can be read at every size, like the page of a run with a report below.
    for (const [width, theme] of [[320, 'dark'], [360, 'light'], [768, 'dark'], [1440, 'light']]) {
      await bare.setViewportSize({ width, height: 800 })
      await bare.evaluate((mode) => localStorage.setItem('theme', mode), theme)
      await bare.goto(`${base}/experiments/exp061`)
      await bare.getByTestId('run-went').waitFor()
      assert.deepEqual(await bare.evaluate(lookAtPage), { sideways: 0, small: [], out: [], over: [], faint: [], dark: theme === 'dark' }, `exp061, ${width}`)
    }
    await only.close()

    // 13. It can be read at every size, in both themes, with everything unfolded, and so can the window of a task.
    const lost = (await read('reports/exp059.json')).task_results.find(({ status }) => status === 'error').task_id.slice(0, 8)
    const views = [['exp059', ''], ['exp034', ''], ['exp003', ''], ['exp025', ''], ['exp030', ''], ['exp059', `?task=${lost}`], ['exp042', `?task=${task}`]]
    const wrong = []
    const measure = async ([id, search, width, theme]) => {
      const sized = await open(`/experiments/${id}${search}`, { width, theme })
      await sized.waitForLoadState('networkidle')
      await sized.evaluate(() => document.fonts.ready)
      await openFolds(sized)
      await sized.locator('main details').evaluateAll((folds) => folds.forEach((fold) => { fold.open = true }))
      await sized.waitForTimeout(700)
      const found = await sized.evaluate(lookAtPage)
      const at = `${id}${search}, ${width}, ${theme}`
      assert.equal(found.dark, theme === 'dark', at)
      const cramped = await sized.locator('[aria-labelledby="run-figures"] dl p').evaluateAll((figures) => figures.filter((one) => one.scrollWidth > one.clientWidth).map((one) => one.textContent))
      const [list, frame] = await sized.locator('section[aria-labelledby="all-tasks"] .overflow-x-auto').evaluate((node) => [node.scrollWidth, node.clientWidth])
      if (list > frame) cramped.push(`the list of tasks, ${list} in ${frame} pixels`)
      // On a phone a field has text of 16 pixels, or Safari zooms in on it. At that size too there is room for its first choice.
      cramped.push(...await sized.locator('section[aria-labelledby="all-tasks"] select').evaluateAll((fields) => {
        if (innerWidth < 768) for (const field of fields) field.style.setProperty('font-size', '16px', 'important')
        return fields.filter((field) => {
          const alone = field.cloneNode()
          alone.append(field.options[0].cloneNode(true))
          alone.style.cssText += '; position: absolute; flex: none; width: auto'
          field.after(alone)
          const needs = alone.offsetWidth
          alone.remove()
          return field.offsetWidth < needs
        }).map((field) => `the choice "${field.options[0].text}"`)
      }))
      await sized.context().close()
      wrong.push(...cramped.map((text) => `${at}: wider than its place: ${text}`), ...(found.sideways > 0 ? [`${at}: ${found.sideways} pixels too wide`] : []), ...['small', 'out', 'over', 'faint'].flatMap((kind) => found[kind].map((text) => `${at}: ${kind}: ${text}`)))
    }
    // Eight pages at a time. All at once they ask for more connections than macOS keeps waiting, and it now and then refuses one.
    const sizes = views.flatMap((view) => [[320, 'dark'], [360, 'light'], [390, 'light'], [768, 'dark'], [1440, 'light']].map((size) => [...view, ...size]))
    await Promise.all(Array.from({ length: 8 }, async () => { while (sizes.length) await measure(sizes.shift()) }))
    assert.equal(wrong.length, 0, `\n${wrong.join('\n')}`)

    assert.deepEqual(errors, [])
    console.log(`run page: ${local.length} runs against their reports, ${views.length} views at five sizes`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
