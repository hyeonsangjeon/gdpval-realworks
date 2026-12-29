/**
 * What the pages of the runs say, checked in a browser against the records.
 *
 * The node test proves the helpers. It passes with the old pages too, because it
 * never opens one. This opens them, with the build's own data: whether a run was
 * judged and its average, zeros that no judge gave, scores that were never
 * there, retries over all rounds, a grading cost where nobody judged, and a page
 * whose grades did not load.
 *
 * Reports that live on Hugging Face are stood in for by the run's own row of the
 * index with one line for each graded task. Everything else outside the local
 * preview is aborted.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const generated = async (name) => JSON.parse(await readFile(new URL(`../../public/generated/${name}`, import.meta.url), 'utf8'))

/** A report in the shape a page reads, from what the index and the grade say about the run. */
function standIn(row, grade) {
  const failed = new Set((row.error_tasks ?? []).map((task) => task.task_id))
  const ids = (grade?.tasks ?? row.error_tasks ?? []).map((task) => task.task_id)
  return {
    ...row,
    task_results: ids.map((id) => ({
      task_id: id, sector: 'Information', occupation: 'Editors', status: failed.has(id) ? 'error' : 'success', retried: false,
      files_count: 1, qa_score: null, qa_passed: null, qa_issues: [], qa_suggestion: '', latency_ms: 1000, instruction: 'x', deliverable_files: [],
    })),
  }
}

async function main() {
  const index = await generated('reports-index.json')
  const reports = Array.isArray(index) ? index : index.reports
  const grades = await generated('grades-index.json')
  const run = (id) => reports.find((report) => report.short_id === id)
  const gradeOf = (id) => grades.filter((grade) => grade.run_short_id === id && grade.tasks?.length === 220).at(-1)

  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`
  const base = `${origin}/gdpval-realworks`
  const browser = await chromium.launch({ headless: true })

  /** Open a page, look at it, close it. `gradesDown`: the file with the grades answers 503. */
  async function look(path, check, { gradesDown = false } = {}) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
    await context.addInitScript(() => localStorage.setItem('gdpval-about-seen', 'true'))
    await context.route((url) => url.origin !== origin, (route) => {
      const report = reports.find((row) => route.request().url().includes(`/${row.meta.experiment_id}/resolve/main/self_report.json`))
      return report
        ? route.fulfill({ json: standIn(report, gradeOf(report.short_id)), headers: { 'access-control-allow-origin': '*' } })
        : route.abort()
    })
    if (gradesDown) await context.route('**/grades-index.json*', (route) => route.fulfill({ status: 503, body: '' }))
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    try {
      await page.goto(base + path, { waitUntil: 'networkidle' })
      await check(page)
      assert.deepEqual(errors, [])
    } catch (error) {
      error.message = `${path}${gradesDown ? ' without its grades' : ''}: ${error.message}`
      throw error
    } finally {
      await context.close()
    }
  }
  const words = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ')

  try {
    const looks = await Promise.allSettled([
      // A judged run starts with the judge's average, and the two pages lead to each other.
      look('/experiments/exp003', async (page) => {
        await page.getByTestId('run-judged').waitFor()
        const card = await words(page.getByTestId('run-judged-score'))
        const { avg_score_pct: average } = gradeOf('exp003').summary
        assert.ok(card.includes(`${average.toFixed(2)}%`), card)
        assert.match(card, /Average over all 220 tasks\. No judge saw an answer to 23 of the 220: they count as 0\./)
        // Round 1 ran every failed task again, also those that went on to round 2.
        const rounds = run('exp003').recovery_stats.resume_rounds.per_round
        const [first, second] = Object.values(rounds)
        const table = await words(page.locator('table', { hasText: 'Still Failed' }))
        assert.ok(table.includes(`1 ${first.attempted + second.attempted} ${first.recovered} ${second.attempted}`), table)
        // A 0 that no judge gave says so, in the table and in the window of the task.
        const unseen = gradeOf('exp003').tasks.filter((task) => task.reached_judge === false && !task.error)
        assert.equal(unseen.length, 23)
        const cell = page.locator(`[data-task-grade="${unseen[0].task_id}"]`)
        assert.match(await cell.locator('span').first().getAttribute('title'), /No judge saw this task/)
        await cell.click()
        const shown = await words(page.getByTestId('external-grade'))
        assert.match(shown, /No judge saw this task/)
        assert.doesNotMatch(shown, /judge's score/i)
        await page.keyboard.press('Escape')
      }),
      look('/experiments/exp035', async (page) => {
        assert.match(await words(page.getByTestId('run-judged-score')), /Average over 142 of the 220 tasks\. The other 78 have no score and are left out\. With a 0 for each of them the average is 52\.32%\./)
        const cells = await page.locator('[data-task-grade]').allInnerTexts()
        assert.equal(cells.filter((text) => text.trim() === 'Not judged').length, 78)
        const cost = page.locator('td[data-cost-field="grading_cost"]')
        assert.equal((await cost.allInnerTexts()).filter((text) => text.trim() === 'Not judged').length, 78)
      }),
      // A run that nobody judged, and that never scored itself.
      look('/experiments/exp031', async (page) => {
        await page.getByTestId('run-not-judged').waitFor()
        assert.equal(await page.getByTestId('run-judged-score').count(), 0)
        const text = await words(page.locator('main, body').first())
        assert.match(text, /This run was not judged, so there is no grading cost\./)
        assert.match(text, /This run never scored itself/)
        assert.doesNotMatch(text, /\b0\.00\b/)
      }),
      look('/experiments/exp012', async (page) => {
        await page.getByTestId('run-not-judged').waitFor()
        assert.match(await words(page.locator('body')), /counts 185 tasks that needed a file, but the run had only 25 tasks/)
      }),
      // Grades that did not load say nothing about the run.
      look('/experiments/exp003', async (page) => {
        await page.getByTestId('grades-not-loaded').waitFor()
        assert.doesNotMatch(await words(page.locator('body')), /Not judged|This run was not judged/)
      }, { gradesDown: true }),
      look(`/grades/${gradeOf('exp003').id}`, async (page) => {
        await page.getByTestId('grade-to-run').first().click()
        await page.getByTestId('run-judged-score').waitFor()
        assert.match(page.url(), /\/experiments\/exp003$/)
      }),
      look(`/grades/${grades.find((grade) => grade.experiment_id.startsWith('exp057')).id}`, async (page) => {
        const text = await words(page.locator('body'))
        assert.match(text, /2 of 3 tasks/)
        assert.doesNotMatch(text, /±\s*\d/)
      }),
      // The first page and its tabs.
      look('/', async (page) => {
        assert.doesNotMatch(await words(page.locator('body')), /Awaiting LLM-Judge Grade/i)
        await page.getByRole('button', { name: /Errors/ }).or(page.getByRole('link', { name: /Errors/ })).first().click()
        const row = page.locator('[data-again="exp004"]')
        await row.waitFor()
        const stats = run('exp004').recovery_stats.resume_rounds.per_round
        const retried = Object.values(stats).reduce((sum, round) => sum + round.attempted, 0)
        const lost = Object.values(stats).at(-1).still_failed
        assert.ok((await row.textContent()).endsWith(`${retried - lost} of ${retried}`), await row.textContent())
        assert.ok((await row.getAttribute('data-parts')).endsWith(`after ${retried - lost}, lost ${lost}`), await row.getAttribute('data-parts'))
      }),
    ])
    const wrong = looks.filter((look) => look.status === 'rejected').map((look) => look.reason.message)
    assert.equal(wrong.length, 0, `\n${wrong.join('\n\n')}`)
  } finally {
    await browser.close()
    await server.close()
  }
  console.log('✓ the pages of the runs say what the records say')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
