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
import { lookAtPage } from './look-at-page.mjs'
import { openFolds, runDrawn } from './serve-run.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const read = async (path) => JSON.parse(await readFile(new URL(`../../dist/generated/${path}`, import.meta.url), 'utf8'))
const { reports } = await read('reports-index.json')
const results = await read('results.json')
const local = reports.filter((report) => report.served_locally)
/** Must match JUDGE_IS_SOLVER in src/data/tooltipTexts.ts. */
const JUDGE_IS_SOLVER = 'The judge is the same model that did the tasks.'
const SECTORS = ['Information', 'Retail Trade', 'Government', 'Health Care and Social Assistance', 'Professional, Scientific, and Technical Services']

/** A report that a page can read: the failed tasks and their messages are the published ones, the others are made up to the right number. */
function standIn({ short_id: id, meta, summary, error_tasks: lost }) {
  const sector = (index) => ({ sector: SECTORS[index % SECTORS.length], occupation: index % 2 ? 'First-Line Supervisors of Office and Administrative Support Workers' : 'Editors' })
  const task = (task_id, index, more) => ({ task_id, ...sector(index), status: 'success', retried: index % 7 === 0, files_count: 2, qa_score: summary.avg_qa_score === null ? null : 2 + (index % 9), qa_passed: null, qa_issues: ['A total does not match.'], qa_suggestion: 'Add a summary.', latency_ms: 4000 + index * 900, instruction: 'x', deliverable_files: ['deliverable_files/a/A report with a long name for a phone.docx'], ...more })
  const others = Array.from({ length: summary.total_tasks - lost.length }, (_, index) => task(`${String(index).padStart(8, 'a')}-0000-4000-8000-000000000000`, index))
  return { short_id: id, meta, summary, task_results: [...lost.map((one, index) => task(one.task_id, index, { ...one, status: 'error', retried: false, files_count: 0, qa_score: null, deliverable_files: [] })), ...others] }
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
      const { grade } = await read(`runs/${id}.json`)
      const page = await open(`/experiments/${id}`)
      const lost = tasks.filter(({ status }) => status === 'error')
      const all = summary.total_tasks === 220
      assert.equal(await words(page.getByRole('heading', { level: 1 })), `${meta.model} on ${all ? 'all ' : ''}${summary.total_tasks} tasks ${id}`)
      assert.ok((await words(page.getByTestId('run-finished'))).startsWith(`Finished ${tasks.length - lost.length} of ${tasks.length} ${lost.length} tasks ended without an answer.`), id)
      const full = results.runs.find((run) => run.run === id)
      if (full) {
        const score = await words(page.getByTestId('run-judged-score'))
        for (const part of [`${grade.summary.avg_score_pct.toFixed(1)} published average of ${full.counted} of 220 tasks`, `${full.all.toFixed(1)} with 0 for every task that has no score`]) assert.ok(score.includes(part), `${id} does not say "${part}": ${score}`)
        assert.equal(score.includes(JUDGE_IS_SOLVER), meta.model === grade.judge_model, `${id}: the judge is one of the models`)
        assert.ok((await words(page.getByTestId('run-tried-again'))).startsWith(`Tried again ${full.again} `), id)
        const spent = meta.composition.booked?.find(({ what }) => what === 'solving')
        if (spent) assert.ok((await words(page.getByTestId('run-cost'))).includes(spent.usd.toLocaleString('en-US', { style: 'currency', currency: 'USD' })), id)
        const ways = await page.getByTestId('run-to-grade').getAttribute('href')
        assert.ok(ways.endsWith(`/grades/${full.grade}`), ways)
      } else await page.getByTestId('run-not-judged').waitFor()

      // A square for each task, and one for each that did not finish by its reason.
      const ended = await page.locator('[data-ended]').evaluateAll((nodes) => nodes.map((node) => node.dataset.ended))
      assert.equal(ended.length, tasks.length, id)
      assert.equal(ended.filter((one) => one === 'lost').length, lost.length, id)
      const reasons = page.getByTestId('failure-breakdown').locator('[data-why]')
      assert.equal((await reasons.locator('svg > *').count()), lost.length, id)
      const steps = await page.locator('[data-step]').evaluateAll((nodes) => nodes.map((node) => Number(node.dataset.step)))
      assert.equal(steps.reduce((sum, some) => sum + some, 0), tasks.filter(({ latency_ms: ms }) => ms).length, id)
      if (full) assert.equal(await page.locator('[data-dot]').count(), grade.tasks.filter((task) => !task.error && task.avg_score !== null && task.reached_judge !== false).length, id)

      // Every task is in the list, 25 of them at first.
      assert.equal((await ids(page)).length, 25, id)
      await page.getByRole('button', { name: `Show all ${tasks.length} tasks` }).click()
      assert.deepEqual((await ids(page)).sort(), tasks.map(({ task_id: task }) => task.slice(0, 8)).sort(), id)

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
    await old.context().close()
    const few = await open('/experiments/exp030')
    assert.equal(await few.getByTestId('run-charts').count(), 0)
    await few.getByRole('heading', { name: 'All 5 tasks' }).waitFor()
    await few.context().close()

    // 7. It can be read at every size, in both themes, with everything unfolded, and so can the window of a task.
    const lost = (await read('reports/exp059.json')).task_results.find(({ status }) => status === 'error').task_id.slice(0, 8)
    const views = [['exp059', ''], ['exp034', ''], ['exp003', ''], ['exp030', ''], ['exp059', `?task=${lost}`], ['exp042', `?task=${task}`]]
    const wrong = (await Promise.all(views.flatMap(([id, search]) => [[320, 'dark'], [390, 'light'], [768, 'dark'], [1440, 'light']].map(async ([width, theme]) => {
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
      await sized.context().close()
      return [...cramped.map((text) => `${at}: wider than its place: ${text}`), ...(found.sideways > 0 ? [`${at}: ${found.sideways} pixels too wide`] : []), ...['small', 'out', 'over', 'faint'].flatMap((kind) => found[kind].map((text) => `${at}: ${kind}: ${text}`))]
    })))).flat()
    assert.equal(wrong.length, 0, `\n${wrong.join('\n')}`)

    assert.deepEqual(errors, [])
    console.log(`run page: ${local.length} runs against their reports, ${views.length} views at four sizes`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
