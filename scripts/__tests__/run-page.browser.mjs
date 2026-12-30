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

/** A report that a page can read: the tasks, the failed ones with their messages and the number that the model's own check refused are the published ones. The rest is made up. One task takes far longer than all others. */
function standIn({ short_id: id, meta, summary, error_tasks: lost }) {
  const task = (task_id, index, more) => ({ task_id, ...jobs.get(task_id), status: 'success', retried: index % 7 === 0, files_count: 2, qa_score: summary.avg_qa_score === null ? null : 2 + (index % 9), qa_passed: null, qa_issues: ['A total does not match.'], qa_suggestion: 'Add a summary.', latency_ms: 14_000 + (index % 36) * 1000, instruction: 'x', deliverable_files: ['deliverable_files/a/A report with a long name for a phone.docx'], ...more })
  const ended = new Set(lost.map(({ task_id }) => task_id))
  const refused = summary.total_tasks - summary.success_count - summary.error_count
  const others = ALL.filter(({ task_id }) => !ended.has(task_id)).slice(0, summary.total_tasks - lost.length)
    .map(({ task_id }, index) => task(task_id, index, { ...(index < refused ? { status: 'qa_failed', retried: true } : {}), ...(task_id === LONGEST ? { latency_ms: 357_000 } : {}) }))
  return { short_id: id, meta, summary, task_results: [...lost.map((one, index) => task(one.task_id, index, { ...one, status: 'error', retried: false, files_count: 0, qa_score: null, deliverable_files: [] })), ...others] }
}

/** A time as the page writes it, in milliseconds. */
const spoken = (text) => [...text.matchAll(/([\d.]+) (s|min|h)\b/g)].reduce((sum, [, count, unit]) => sum + count * { s: 1000, min: 60_000, h: 3_600_000 }[unit], 0)
/** Every bar is as high as its number asks, measured against the tallest one. Not one that counts something is lower than 2 pixels. */
function barsAreRight(bars, what) {
  const [tall, most] = [Math.max(...bars.map(({ height }) => height)), Math.max(...bars.map(({ tasks }) => tasks))]
  for (const { tasks, height } of bars) assert.ok(Math.abs(height - (tasks && Math.max(2, (tasks / most) * tall))) < 0.5, `${what}: the bar of ${tasks} is ${height} high, and that of ${most} is ${tall}`)
}
const wasJudged = (task) => !task.error && task.avg_score !== null && task.reached_judge !== false
/** Near 0 and 100 the grading keeps a rounded score and the exact one beside it. */
const scoreOf = (task) => task.pct_exact ?? task.avg_score * 100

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
      const { grade, different, about } = await read(`runs/${id}.json`)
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
      const full = results.runs.find((run) => run.run === id)
      if (full) {
        const score = await words(page.getByTestId('run-judged-score'))
        for (const part of [`${grade.summary.avg_score_pct.toFixed(1)} published average of ${full.counted} of 220 tasks`, `${full.all.toFixed(1)} with 0 for every task that has no score`]) assert.ok(score.includes(part), `${id} does not say "${part}": ${score}`)
        assert.equal(score.includes(JUDGE_IS_SOLVER), meta.model === grade.judge_model, `${id}: the judge is one of the models`)
        assert.ok((await words(page.getByTestId('run-tried-again'))).startsWith(`Tried again ${full.again} `), id)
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
      const forms = await page.locator('[data-ended]').evaluateAll((nodes) => [...new Set(nodes.map((node) => `${node.dataset.ended} ${node.querySelector('path') ? 'crossed out' : node.querySelector('[stroke]') ? 'a frame' : 'full'}`))])
      assert.ok(forms.every((form) => ['once full', 'again a frame', 'lost crossed out'].includes(form)), `${id}: ${forms}`)
      const reasons = page.getByTestId('failure-breakdown').locator('[data-why]')
      const { failed } = errorsFile.runs.find(({ run }) => run === id)
      const counted = {}
      for (const [, word] of failed) { const { name } = errorsFile.reasons[errorsFile.words[word][1]]; counted[name] = (counted[name] ?? 0) + 1 }
      assert.deepEqual(Object.fromEntries(await reasons.evaluateAll((nodes) => nodes.map((node) => [node.dataset.why, node.querySelectorAll('svg > *').length]))), counted, `${id}: the reasons of the page of the errors`)
      assert.equal((await reasons.locator('svg > *').count()), lost.length, id)
      // The first two cards can be of very different height. The numbers of the shorter one follow its drawing, and the free room is below them.
      const gaps = await page.getByTestId('run-charts').evaluate((charts) => [...charts.querySelectorAll('[data-card]')].filter((one) => /^(What became of|Why did tasks not)/.test(one.querySelector('h3').textContent)).map((one) => { const numbers = one.querySelector(':scope > div > details').parentElement; return numbers.getBoundingClientRect().top - numbers.previousElementSibling.getBoundingClientRect().bottom }))
      assert.ok(gaps.length > 0 && gaps.every((gap) => gap < 20), `${id}: a hole of ${gaps} pixels in a card`)
      const steps = await page.locator('[data-step]').evaluateAll((nodes) => nodes.map((node) => Number(node.dataset.step)))
      assert.equal(steps.reduce((sum, some) => sum + some, 0), tasks.filter(({ latency_ms: ms }) => ms).length, id)
      barsAreRight(await page.locator('[data-step]').evaluateAll((nodes) => nodes.map((node) => ({ tasks: Number(node.dataset.step), height: Number(node.querySelector('rect').getAttribute('height')) }))), id)
      const took = tasks.map(({ latency_ms: ms }) => ms).filter(Boolean).sort((a, b) => a - b)
      const half = (took[Math.floor((took.length - 1) / 2)] + took[Math.ceil((took.length - 1) / 2)]) / 2
      const [, named] = /Half of them took less than (.+?)\. /.exec(await words(card(page, 'How long did the tasks take?')))
      assert.ok(Math.abs(spoken(named) - half) <= 500, `${id}: half of the tasks took less than ${half} ms, not ${named}`)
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
      assert.deepEqual((await ids(page)).sort(), tasks.map(({ task_id: task }) => task.slice(0, 8)).sort(), id)
      const cells = await page.locator('section[aria-labelledby="all-tasks"] table').evaluate((table) => {
        const files = [...table.tHead.rows[0].cells].findIndex(({ textContent }) => textContent.startsWith('Files'))
        return [...table.tBodies[0].rows].map((row) => ({ id: row.dataset.task, files: row.cells[files].textContent, mark: row.querySelector('[data-task-grade]')?.textContent, bar: parseFloat(row.querySelector('[data-task-grade] [style]')?.style.width) }))
      })
      for (const { id: short, files, mark, bar } of cells) {
        const is = ({ task_id: task }) => task.startsWith(short)
        assert.equal(files, String(tasks.find(is).files_count), `${id}, ${short}: its files`)
        const one = full && grade.tasks.filter(wasJudged).find(is)
        if (one) assert.ok(Math.abs(mark - scoreOf(one)) <= 0.51 && Math.abs(bar - scoreOf(one)) < 0.1, `${id}, ${short}: the score is ${scoreOf(one)}, the page writes ${mark} and draws ${bar}`)
      }

      // The run's page asks for nothing that it does not show: not the lists of all runs and gradings, not Hugging Face.
      const asked = page.asked.filter((url) => /grades-index|reports-index/.test(url) || !url.startsWith(origin))
      assert.deepEqual(asked, [], id)
      const said = await page.locator('main').innerText()
      assert.doesNotMatch(said, /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/, id)
      assert.doesNotMatch(said, /\*\*|(?:^|[\s"'(])\/(?:home|tmp|Users|workspace|opt|mnt)\//m, `${id}: stars or a folder of a build machine`)
      assert.doesNotMatch(said, /[\u{1F300}-\u{1FAFF}]/u, id)
      await page.context().close()
    }))

    // 2. The list: sorted by a column, narrowed down, searched, and back to all of it.
    const page = await open('/experiments/exp059')
    const scores = async () => (await page.locator('[data-task-grade]').evaluateAll((cells) => cells.map((cell) => cell.innerText.trim().split('\n').at(-1)))).filter((text) => text !== 'no score').map(Number)
    const head = page.getByRole('columnheader', { name: "Judge's score" })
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
    const reason = page.getByTestId('failure-breakdown').locator('[data-why]').first()
    const count = await reason.getByRole('button').first().textContent()
    await reason.getByRole('button').first().click()
    await list.getByRole('status').filter({ hasText: `${count} of 220 tasks shown.` }).waitFor()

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
    // An answer that the model's own check refused was tried again too. The row, the choice and the window say which ones these are.
    const refused = kept.total_tasks - kept.success_count - kept.error_count
    assert.equal(refused, 22)
    const REFUSED = "Did not pass the model's own check"
    assert.ok((await words(old.getByTestId('run-tried-again'))).startsWith(`Tried again ${kept.retried_count} In a later round, because they had failed or their answer had not passed the model's own check.`), await words(old.getByTestId('run-tried-again')))
    assert.match(await words(old.getByTestId('retry-rounds').locator('xpath=..')), /tasks that had failed and those whose answer had not passed the model's own check\./)
    assert.match(await words(card(old, 'What became of the 220 tasks?')), new RegExp(`${refused} of the \\d+ tasks that finished after another try still did not pass the model's own check\\.`))
    const own = standIn(reports.find(({ short_id: id }) => id === 'exp025')).task_results.map(({ qa_score: score }) => score)
    barsAreRight(await card(old, 'What did the model think of its own answers?').locator('[data-own]').evaluateAll((nodes) => nodes.map((node) => ({ own: Number(node.dataset.own), height: Number(node.querySelector('rect').getAttribute('height')) }))).then((bars) => bars.map(({ own: score, height }) => ({ height, tasks: own.filter((one) => one === score).length }))), 'the own scores of exp025')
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
    const time = card(long, 'Did longer work score better?')
    assert.equal(await time.locator('[data-beyond] text').last().textContent(), '5 min 57 s')
    assert.match(await words(time), /One task took much longer than the others and stands at the right edge\./)
    const [wall, ...ends] = await time.locator('[data-beyond] line, [data-third]').evaluateAll((lines) => lines.map((line) => Number(line.getAttribute('x2'))))
    assert.ok(ends.length === 2 && ends.every((end) => end < wall), `the averages end at ${ends}, the scale at ${wall}`)
    const dots = await time.locator('[data-dot]').evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute('cx'))))
    assert.equal(dots.filter((dot) => dot > wall).length, 1, 'the dot of the long task stands in the scale')
    // On a phone the model's own score has no column beside the judge's. It stands under the job.
    await long.setViewportSize({ width: 390, height: 800 })
    await long.getByRole('columnheader', { name: 'Own score' }).waitFor({ state: 'hidden' })
    assert.ok((await long.locator('[data-task]').allInnerTexts()).some((text) => /own score \d+ of 10/.test(text)), 'a phone does not say the own score')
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

    // 9. It can be read at every size, in both themes, with everything unfolded, and so can the window of a task.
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
