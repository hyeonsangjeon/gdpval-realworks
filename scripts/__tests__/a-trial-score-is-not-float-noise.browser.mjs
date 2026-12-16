/**
 * Trial scores on every published grade page, checked in a browser.
 *
 * The node test proves the formatter and that the page calls it. This proves
 * the reader sees it: it opens every grade page the build publishes, with the
 * build's own data, and fails on any visible number with five or more
 * decimals. Before the fix 24 of the 31 pages showed one by default.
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
// 0.9718000000000001.
const KNOWN = {
  grade:
    'exp044_ghcp_net5__judge_gpt-5_6-sol__exp044_v2_sol_max__cfg_170a652443e80824__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b37fef6c29076a7a089a53b50a79c63da7584a9a__src_9bd512aba9b8b978__v2.2',
  task: '2ea2e5b5',
  text: '0.97',
  title: '0.9718 (97.18%)',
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

  let pagesWithBadges = 0
  let badges = 0
  let fractionalBadges = 0
  let knownChecked = false
  try {
    for (const id of ids) {
      const page = await context.newPage()
      try {
        await page.goto(`${base}/grades/${encodeURIComponent(id)}`)
        const boundary = page.locator('[data-testid="error-boundary"]')
        const loadError = page.getByTestId('grade-load-error')
        const notFound = page.getByText('Grade result not found')
        const header = page.getByRole('columnheader', { name: 'Scores', exact: true })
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

        const text = await page.locator('body').innerText()
        const noise = [...text.matchAll(NOISE)].map((m) => m[0])
        assert.deepEqual(noise, [], `${id}: float noise on the page`)

        const texts = await page.locator('[data-testid="trial-score"]').allInnerTexts()
        if (texts.length) pagesWithBadges += 1
        badges += texts.length
        fractionalBadges += texts.filter((t) => t.includes('.')).length
        for (const t of texts) assert.match(t.trim(), /^(?:0|1|0\.\d{2,4}|[<>][01])$/, `${id}: badge ${t}`)

        if (id === KNOWN.grade) {
          const row = page.locator('tr', { hasText: `${KNOWN.task}…` })
          const badge = row.locator('[data-testid="trial-score"]')
          assert.equal((await badge.innerText()).trim(), KNOWN.text, 'the exp044 2ea2e5b5 badge text')
          assert.equal(await badge.getAttribute('title'), KNOWN.title, 'the exp044 2ea2e5b5 badge title')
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

  assert.ok(knownChecked, 'the exp044 2ea2e5b5 badge was never checked')
  assert.ok(pagesWithBadges >= 25, `only ${pagesWithBadges} grade pages showed a Scores badge`)
  assert.ok(fractionalBadges >= 100, `only ${fractionalBadges} fractional badges were seen`)
  console.log(`✓ trial scores on ${ids.length} grade pages: ${badges} badges, ${fractionalBadges} fractions, no float noise`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
