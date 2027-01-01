/**
 * For browser tests that open the page of a run with made-up reports or
 * gradings. The page asks for one small file of its run, so a test that changes
 * the index changes that file too: here it is made by the build's own rule.
 */
import { runFiles } from '../aggregate-run-files.mjs'
import { loadOfficialFilter } from '../load-official-filter.mjs'
import { composedEntryOfGradeId } from '../../src/lib/officialExperimentScope.js'

const { experimentGradeFor, isHiddenGrade } = await loadOfficialFilter()

/** `data` returns the reports and the gradings of the moment. */
export const serveRuns = (target, data) => target.route('**/generated/runs/*.json*', (route) => {
  const { reports, grades } = data()
  const id = /\/runs\/([^/]+)\.json/.exec(route.request().url())[1]
  const file = runFiles({ reports, grades, prompts: [], experimentGradeFor, isHiddenGrade, composedEntryOfGradeId }).get(id)
  return file ? route.fulfill({ json: file }) : route.fulfill({ status: 404, body: '' })
})

/** Opens every folded part of a page. */
export const openFolds = (page) => page.locator('details:has(> summary h2)').evaluateAll((folds) => folds.forEach((fold) => { fold.open = true }))

/** Opens the window of a task by a click on its row, and closes the one that is open. */
export async function openTask(page, taskId) {
  const close = page.getByTestId('task-modal-close')
  if (await close.count()) {
    await close.click()
    await close.waitFor({ state: 'detached' })
  }
  await page.locator(`[data-task="${taskId.slice(0, 8)}"]`).click()
  const costs = page.getByTestId('task-cost')
  await costs.waitFor()
  return costs
}

/** The page has its costs, or it stopped with an error. Waiting for the costs alone would name the symptom. */
export async function runDrawn(page) {
  const boundary = page.locator('[data-testid="error-boundary"]')
  await page.locator('[data-testid="cost-summary"], [data-testid="error-boundary"]').first().waitFor({ state: 'attached' })
  if (await boundary.count()) throw new Error(`the error boundary replaced the page: ${await boundary.innerText()}`)
  await page.locator('[data-task]').first().waitFor()
  await openFolds(page)
}
