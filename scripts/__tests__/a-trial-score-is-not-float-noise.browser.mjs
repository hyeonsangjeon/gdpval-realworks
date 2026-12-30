/**
 * The scores of the tasks on every published grade page, checked in a browser.
 *
 * The node test proves the formatter and that the page calls it. This proves
 * the reader sees it: it opens every grade page the build publishes, with the
 * build's own data, and fails on any visible number with five or more
 * decimals. Before the fix 24 of the 31 pages showed one by default. The table
 * gives a task's score as a whole number, and the scores of the single judgements
 * only where a task was judged more than once.
 *
 * Only requests to the local preview are served; everything else is aborted,
 * so no request leaves for HuggingFace and no model is called.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const indexPath = new URL('../../public/generated/grades-index.json', import.meta.url)
const NOISE = /\d\.\d{5,}/g

// exp044, task 2ea2e5b5: stored 0.9718, which the page used to print as
// 0.9718000000000001. It was judged once.
const KNOWN = {
  grade:
    'exp044_ghcp_net5__judge_gpt-5_6-sol__exp044_v2_sol_max__cfg_170a652443e80824__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b37fef6c29076a7a089a53b50a79c63da7584a9a__src_9bd512aba9b8b978__v2.2',
  task: '2ea2e5b5',
  text: '97',
}

async function main() {
  const index = JSON.parse(await readFile(indexPath, 'utf8'))
  const ids = index.map((row) => row.id)
  assert.ok(ids.length >= 25, `grades-index.json lists only ${ids.length} grades`)
  assert.ok(ids.includes(KNOWN.grade), 'the exp044 grade is not published')

  const server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'silent',
  })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') {
    throw new Error('Vite preview did not expose a TCP port')
  }
  const origin = `http://127.0.0.1:${address.port}`
  const base = `${origin}/gdpval-realworks`

  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  })
  await context.route((url) => url.origin !== origin, (route) => route.abort())

  let scores = 0
  let badges = 0
  let knownChecked = false
  try {
    for (const id of ids) {
      const page = await context.newPage()
      try {
        await page.goto(`${base}/grades/${encodeURIComponent(id)}`)
        const boundary = page.locator('[data-testid="error-boundary"]')
        const loadError = page.getByTestId('grade-load-error')
        const notFound = page.getByText('Grade result not found')
        const header = page.locator('[data-testid="task-score"]').first()
        const quiet = (promise) => promise.catch(() => {})
        await Promise.race([
          quiet(header.waitFor({ timeout: 60_000 })),
          quiet(boundary.waitFor({ timeout: 60_000 })),
          quiet(loadError.waitFor({ timeout: 60_000 })),
          quiet(notFound.waitFor({ timeout: 60_000 })),
        ])
        if (await boundary.count()) throw new Error(`the error boundary replaced the page: ${await boundary.innerText()}`)
        if (await loadError.count()) throw new Error('the page could not load its grade file')
        if (await notFound.count()) throw new Error('the page says the grade was not found')
        await header.waitFor({ timeout: 5_000 })

        for (const more of await page.getByRole('button', { name: /^Show all \d+ tasks$/ }).all()) await more.click()
        await page.locator('details').evaluateAll((folds) => folds.forEach((fold) => { fold.open = true }))
        const text = await page.locator('body').innerText()
        const noise = [...text.matchAll(NOISE)].map((m) => m[0])
        assert.deepEqual(noise, [], `${id}: float noise on the page`)

        const texts = await page.locator('[data-testid="trial-score"]').allInnerTexts()
        scores += await page.locator('[data-testid="task-score"]').count()
        badges += texts.length
        for (const t of texts) assert.match(t.trim(), /^(?:0|1|0\.\d{2,4}|[<>][01])$/, `${id}: badge ${t}`)

        if (id === KNOWN.grade) {
          const row = page.locator(`[data-task="${KNOWN.task}"]`)
          assert.equal((await row.locator('[data-testid="task-score"]').innerText()).trim(), KNOWN.text, 'the exp044 2ea2e5b5 score')
          assert.equal(await row.locator('[data-testid="trial-score"]').count(), 0, 'one judgement needs no list of scores')
          knownChecked = true
        }
      } catch (error) {
        error.message = `${id}: ${error.message}`
        throw error
      } finally {
        await page.close()
      }
    }
  } finally {
    await context.close()
    await browser.close()
    await server.close()
  }

  assert.ok(knownChecked, 'the exp044 2ea2e5b5 score was never checked')
  assert.ok(scores >= 2000, `only ${scores} scores were seen`)
  assert.ok(badges >= 100, `only ${badges} scores of single judgements were seen`)
  console.log(`✓ trial scores on ${ids.length} grade pages: ${scores} scores, ${badges} of single judgements, no float noise`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
