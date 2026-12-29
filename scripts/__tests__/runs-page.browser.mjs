// The page with every run as a reader meets it: the rows and the drawings say what
// the built file says, sorting and filters stay in the address, every row leads to a
// page, and all of it can be read on a phone and a desktop in both themes.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const file = JSON.parse(await readFile(new URL('../../dist/generated/runs.json', import.meta.url), 'utf8'))
const open = file.runs.filter(({ hidden }) => !hidden)
const full = open.filter(({ tasks }) => tasks === file.all)
const judged = open.filter(({ score }) => score !== null)
const ids = (runs) => runs.map(({ run }) => run)

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const visit = async (path, { theme = 'light', width = 1280 } = {}) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await page.goto(`${base}${path}`)
    await page.locator('[data-run]').first().waitFor()
    return page
  }
  const listed = (page) => page.locator('[data-run]').evaluateAll((rows) => rows.map((row) => row.dataset.run))
  const card = (page, name) => page.getByRole('region', { name, exact: true })

  try {
    // 1. Every public run has one row, the full runs apart from the others, newest first, and its numbers are those of the file.
    const page = await visit('/?tab=runs')
    assert.deepEqual(await listed(page), [...ids(full), ...ids(open.filter((run) => !full.includes(run)))])
    assert.deepEqual(await page.getByTestId('full-runs').locator('[data-run]').evaluateAll((rows) => rows.map((row) => row.dataset.run)), ids(full))
    for (const run of open) {
      const said = (await page.locator(`[data-run="${run.run}"]`).innerText()).replace(/\s+/g, ' ')
      const parts = [run.model, run.run, run.different, `${run.finished} of ${run.tasks}`]
      if (run.score !== null) parts.push(`${run.score.toFixed(1)} over ${run.counted === run.tasks ? 'all ' : `${run.counted} of `}${run.tasks}`, ...(run.read < run.counted ? [`${run.counted - run.read} of them as 0`] : []), ...(run.judge === run.model ? ['judged by itself'] : []))
      if (run.own !== null) parts.push(`${run.own.toFixed(1)} of 10`)
      if (run.runs) parts.push(`${run.runs} runs added up`)
      if (run.again) parts.push(`${run.again[0]} tried ${run.again[1]} failed tasks again: ${run.again[2]} of ${run.again[1]} finished.`)
      for (const part of parts) assert.ok(said.includes(part), `${run.run} does not say "${part}": ${said}`)
      assert.doesNotMatch(said, /NaN|null|undefined/)
    }
    const words = await page.locator('main').innerText()
    assert.doesNotMatch(words, /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u2014!]/)
    assert.match(words, /exp025 and exp026 also wanted it to pass the model's own check/)

    // 2. The drawings have one dot for each run, and their numbers are one click away.
    assert.equal(await card(page, 'How many tasks did each run finish?').locator('[data-dot]').count(), full.length)
    const scores = card(page, 'What did the judged runs score?')
    assert.equal(await scores.locator('[data-dot="full"]').count(), judged.filter(({ tasks }) => tasks === file.all).length)
    assert.equal(await scores.locator('[data-dot="small"]').count(), judged.filter(({ tasks }) => tasks !== file.all).length)
    assert.match(await scores.innerText(), /This is not a ranking\./)
    const swing = file.repeat.tasks.flatMap(({ scores: some }) => some).filter((score) => score !== null).length + file.repeat.runs.length
    assert.equal(await card(page, 'How much can a test of five tasks swing?').locator('[data-dot]').count(), swing)
    for (const summary of await page.locator('summary', { hasText: 'Show the numbers' }).all()) await summary.click()
    assert.equal(await page.getByRole('region', { name: 'The numbers: How many tasks did each run finish?' }).locator('tbody tr').count(), full.length)
    const drawing = scores.locator('[data-plot]')
    await drawing.focus()
    await page.keyboard.press('ArrowRight')
    await drawing.getByRole('status').filter({ hasText: /average of \d+ tasks?/ }).waitFor({ state: 'attached' })

    // 3. A column name sorts both ways, a sort by score says that it is no ranking, and the address keeps it.
    const head = (name) => page.getByRole('columnheader', { name, exact: true })
    const order = (sign) => [...full].sort((a, b) => (a.score === null || b.score === null ? (a.score === null) - (b.score === null) : sign * (a.score - b.score)) || b.date.localeCompare(a.date) || b.run.localeCompare(a.run))
    const ranking = page.getByRole('status').filter({ hasText: 'This is not a ranking: each average covers other tasks' })
    assert.equal(await ranking.count(), 0)
    for (const [sign, address, state] of [[-1, '-score', 'descending'], [1, 'score', 'ascending']]) {
      await head('Judged score').getByRole('button').click()
      await page.waitForURL((url) => url.searchParams.get('sort') === address)
      assert.equal(await head('Judged score').getAttribute('aria-sort'), state)
      assert.deepEqual((await listed(page)).slice(0, full.length), ids(order(sign)), address)
      await ranking.waitFor()
    }

    // 4. The filters narrow the list and the map below it, survive a reload, and one click takes them back.
    await page.getByLabel('Model', { exact: true }).selectOption('gpt-5.6-sol')
    await page.getByLabel('Judged runs only').check()
    await page.waitForURL((url) => url.searchParams.get('model') === 'gpt-5.6-sol' && url.searchParams.get('judged') === '1')
    await page.reload()
    const some = judged.filter(({ model }) => model === 'gpt-5.6-sol')
    await page.getByRole('status').filter({ hasText: `${some.length} of ${open.length} runs shown` }).waitFor()
    assert.deepEqual((await listed(page)).sort(), ids(some).sort())
    await page.locator('summary', { hasText: 'By kind of work' }).click()
    assert.deepEqual((await page.locator('[data-sectors]').evaluateAll((rows) => rows.map((row) => row.dataset.sectors))).sort(), ids(some).sort())
    await page.getByRole('button', { name: 'Show all runs' }).click()
    assert.equal((await listed(page)).length, open.length)
    for (const run of open) {
      const cells = await page.locator(`[data-sectors="${run.run}"] [role="cell"]`).evaluateAll((nodes) => nodes.map((node) => node.innerText.replace(/\s+/g, '')))
      assert.deepEqual(cells, run.sectors.map(([tasks, finished]) => (tasks === 0 ? '–notask' : run.tasks === file.all ? String(finished) : `${finished}of${tasks}`)), run.run)
    }
    await page.getByLabel('The score the model gave itself').check()
    assert.equal(await page.locator('[data-sectors]').count(), open.filter(({ own }) => own !== null).length)
    await page.getByLabel('Search the runs').fill('no such words')
    await page.getByText('No run fits.').waitFor()
    await page.context().close()

    // 5. Every row leads to the page of its run, or of its grading, and the keyboard reaches it.
    const links = await visit('/?tab=runs')
    const hrefs = await links.locator('[data-run] a').evaluateAll((nodes) => nodes.map((node) => decodeURIComponent(new URL(node.href).pathname.replace('/gdpval-realworks', ''))))
    assert.deepEqual([...hrefs].sort(), open.map((run) => (run.page ? `/experiments/${run.run}` : `/grades/${run.grade}`)).sort())
    await links.locator('[data-run="exp036"] a').focus()
    await links.keyboard.press('Enter')
    await links.getByTestId('grade-score').waitFor()
    await links.goBack()
    await links.locator('[data-run="exp003"]').click({ position: { x: 300, y: 12 } })
    await links.waitForURL(/\/experiments\/exp003$/)
    await links.context().close()

    // 6. The old address of the Trends page opens the list, and `?debug=1` still shows the hidden runs.
    const old = await visit('/?tab=trends&debug=1')
    assert.equal(await old.getByRole('link', { name: 'Runs', exact: true }).getAttribute('aria-current'), 'page')
    assert.equal(await old.getByRole('link', { name: 'Trends' }).count(), 0)
    assert.equal((await listed(old)).length, file.runs.length)
    await old.context().close()

    // 7. It fits, folded and open, and a phone sorts by a list.
    await Promise.all([[360, 'light'], [390, 'dark'], [768, 'light'], [1024, 'dark'], [1440, 'light'], [1440, 'dark']].map(async ([width, theme]) => {
      const sized = await visit('/?tab=runs', { width, theme })
      await sized.waitForLoadState('networkidle')
      await sized.evaluate(() => { for (const one of document.querySelectorAll('main details')) one.open = true; return document.fonts.ready })
      const at = `${width}, ${theme}`
      const found = await sized.evaluate(lookAtPage)
      assert.equal(found.dark, theme === 'dark', at)
      assert.ok(found.sideways <= 0, `${at}: the page is ${found.sideways} pixels too wide`)
      for (const kind of ['small', 'out', 'over', 'faint']) assert.deepEqual(found[kind], [], `${at}: ${kind}`)
      if (width < 1024) {
        await sized.getByLabel('Order').selectOption({ label: 'Judged: high first' })
        await sized.waitForURL((url) => url.searchParams.get('sort') === '-score')
      }
      await sized.context().close()
    }))

    // 8. Without its data the page says so.
    const context = await browser.newContext()
    const lost = await context.newPage()
    await lost.route('**/generated/runs.json', (route) => route.fulfill({ status: 503, body: '' }))
    await lost.goto(`${base}/?tab=runs`)
    await lost.getByRole('alert').filter({ hasText: 'The list of runs could not be loaded' }).waitFor()
    await context.close()
    assert.deepEqual(errors, [])
    console.log(`✓ the page of the runs: ${open.length} rows, ${full.length} of them full runs`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
