// What all pages of the dashboard share: the bar at the bottom of a phone, the way
// back to the place in a list, an address that leads nowhere, a file that changed
// since the last visit, a part of the site that a new version took away, and the
// fonts of the Notes, which only the Notes ask for.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { lookAtPage } from './look-at-page.mjs'

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url))
const read = async (path) => JSON.parse(await readFile(join(DIST, 'generated', path), 'utf8'))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }

/** The site as GitHub Pages gives it out: every file may be kept for ten minutes, and an address without a file gets the site's own page. `changed` holds new texts by path, null for a file that is gone until the page itself is asked for again. */
async function serve(changed) {
  const answers = []
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://x').pathname.replace(/^\/gdpval-realworks\//, '')
    const file = /^(assets|generated)\//.test(path)
    if (!file) for (const [gone, text] of changed) if (text === null) changed.delete(gone)
    let [name, body] = [path, changed.get(path)]
    if (body === undefined) body = await readFile(join(DIST, path || 'index.html')).catch(() => null)
    let status = 200
    if (body === null) { status = file ? 404 : 200; name = 'index.html'; body = await readFile(join(DIST, 'index.html')) }
    const tag = `"${createHash('sha256').update(body).digest('hex').slice(0, 16)}"`
    if (status === 200 && request.headers['if-none-match'] === tag) status = 304
    answers.push({ path, status })
    response.writeHead(status, { 'content-type': TYPES[extname(name) || '.html'] ?? 'application/octet-stream', 'cache-control': status === 404 ? 'no-store' : 'max-age=600', etag: tag })
    response.end(status === 304 ? undefined : body)
  })
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  return { server, answers, base: `http://127.0.0.1:${server.address().port}/gdpval-realworks` }
}

async function main() {
  const changed = new Map()
  const { server, answers, base } = await serve(changed)
  const browser = await chromium.launch({ headless: true })
  const errors = []
  const open = async (path, { width = 1280, height = 900, theme = 'light', quiet = false } = {}) => {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', hasTouch: width < 700 })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.asked = []
    page.on('request', (request) => page.asked.push(request.url()))
    if (!quiet) page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    // A route would switch the browser's own store of files off, and that store is what part 4 is about.
    if (!quiet) await context.route((url) => !url.href.startsWith(base), (route) => route.abort())
    await page.goto(`${base}${path}`)
    return page
  }
  const scrolled = (page) => page.evaluate(() => Math.round(window.scrollY))
  /** The page rests at a place, which `where` measures. */
  const rests = async (page, where, place) => {
    for (let calm = 0, tries = 0; calm < 4; tries += 1) {
      const off = Math.abs((await where()) - place)
      if (tries > 60) assert.fail(`${page.url()} is ${off} pixels away from its place`)
      calm = off <= 8 ? calm + 1 : 0
      await page.waitForTimeout(100)
    }
  }

  try {
    const { runs: full } = await read('results.json')
    const pages = [
      ['/', 'Results', 'page'], ['/?tab=runs', 'Runs', 'page'], ['/?tab=errors', 'Errors', 'page'], ['/?tab=grading', 'Grading', 'page'],
      ['/experiments/exp034', 'Runs', 'true'], [`/grades/${full[0].grade}`, 'Grading', 'true'], ['/experiments/exp999', 'Runs', 'true'], ['/nowhere', null, null],
    ]

    // 1. On a phone the pages are at the bottom of the screen, on every page, and the head is one line.
    await Promise.all(pages.flatMap((one) => [[360, 'light'], [390, 'dark']].map(async ([width, theme]) => {
      const [path, name, mark] = one
      const at = `${path}, ${width}`
      const page = await open(path, { width, height: 780, theme })
      await page.waitForLoadState('networkidle')
      const bar = page.locator('[data-bottom-bar]')
      await bar.waitFor()
      const links = bar.getByRole('link')
      assert.deepEqual(await links.allInnerTexts(), ['Results', 'Runs', 'Errors', 'Grading', 'Notes'], at)
      const boxes = await links.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()))
      assert.ok(boxes.every(({ height, width: wide, bottom }) => height >= 48 && wide >= 48 && Math.abs(bottom - 780) < 1), `${at}: ${JSON.stringify(boxes)}`)
      assert.deepEqual(await bar.locator('[aria-current]').evaluateAll((nodes) => nodes.map((node) => [node.textContent, node.getAttribute('aria-current')])), name ? [[name, mark]] : [], at)
      assert.ok((await page.locator('header').first().boundingBox()).height <= 56, `${at}: the head is more than one line`)
      // The end of the page can be read above the bar.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      const end = await page.locator('[data-build-provenance]').boundingBox()
      assert.ok(end.y + end.height <= boxes[0].top, `${at}: the bar covers the end of the page`)
      if (['/nowhere', '/experiments/exp999'].includes(path)) {
        const found = await page.evaluate(lookAtPage)
        assert.deepEqual([found.sideways > 0, found.small, found.out, found.faint], [false, [], [], []], at)
      }
      await page.context().close()
    })))
    const wide = await open('/', { width: 768 })
    await wide.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: 'Runs', exact: true }).waitFor()
    assert.equal(await wide.locator('[data-bottom-bar]').isVisible(), false)
    await wide.context().close()

    // 2. The way back leads to the place in the list, and a page that is opened starts at its top.
    await Promise.all([[1280, 900], [390, 780]].flatMap(([width, height]) => [
      ['/', '/grades/'], ['/?tab=grading', '/grades/'], ['/?tab=runs', '/experiments/', 'main tr[data-run] a[href*="/experiments/"]'], ['/notes', '/notes/'],
    ].map(async ([path, to, rows = `main a[href*="/gdpval-realworks${to}"]`]) => {
      const page = await open(path, { width, height })
      const links = page.locator(rows)
      await links.first().waitFor()
      await page.waitForLoadState('networkidle')
      const link = links.last()
      await link.evaluate((node) => window.scrollBy(0, node.getBoundingClientRect().top - 120))
      await page.waitForTimeout(150)
      assert.ok((await scrolled(page)) > 100, `${path}, ${width}: nothing to scroll`)
      const top = () => link.evaluate((node) => node.getBoundingClientRect().top)
      const place = await top()
      await link.click()
      await page.waitForURL(`**${to}*`)
      await page.getByRole('heading', { level: 1 }).waitFor()
      await rests(page, () => scrolled(page), 0)
      await page.goBack()
      await links.first().waitFor()
      await rests(page, top, place)
      await page.goForward()
      await page.waitForURL(`**${to}*`)
      await rests(page, () => scrolled(page), 0)
      await page.context().close()
    })))
    // The same when the header leads on, from a list that had no links of its own. A link to a part of a page is no way back.
    await Promise.all([[1280, 900], [390, 780]].map(async ([width, height]) => {
      const page = await open('/?tab=errors', { width, height })
      const to = (name) => page.getByRole('navigation', { name: 'Pages' }).filter({ visible: true }).getByRole('link', { name, exact: true }).click()
      const drawn = async () => { await page.locator('main table').first().waitFor({ state: 'attached' }); await page.waitForLoadState('networkidle') }
      await drawn()
      await page.evaluate(() => window.scrollTo(0, 935))
      await page.waitForTimeout(150)
      for (const name of ['Grading', 'Notes']) {
        await to(name)
        await page.getByRole('heading', { level: 1 }).waitFor()
        await rests(page, () => scrolled(page), 0)
        if (name === 'Grading') {
          await page.locator('a[href="#content"]').focus()
          await page.keyboard.press('Enter')
          await page.waitForURL('**#content')
          await rests(page, () => scrolled(page), 0)
          await page.goBack()
        }
        await page.goBack()
        await page.waitForURL('**/?tab=errors')
        await drawn()
        await rests(page, () => scrolled(page), 935)
      }
      await page.context().close()
    }))

    // 3. An address that leads nowhere says so and leads on. A run that was only judged leads to its scores.
    const lost = await open('/experiments/exp999')
    await lost.getByRole('heading', { name: 'Page not found' }).waitFor()
    await lost.getByText('This site has no page for a run with the name exp999.').waitFor()
    await lost.getByTestId('not-found').getByRole('link', { name: 'list of all runs' }).click()
    await lost.waitForURL('**/?tab=runs')
    await lost.goto(`${base}/no/such/page`)
    await lost.getByTestId('not-found').getByRole('link', { name: 'results' }).click()
    await lost.getByRole('heading', { name: 'How well do AI models do real office work?' }).waitFor()
    // One that stands alone and one that is a part of a full run, by the kind and not by the name: a run can become a part later.
    const only = (await Promise.all((await readdir(join(DIST, 'generated', 'runs'))).map((name) => read(`runs/${name}`)))).filter(({ report, scores }) => !report && scores.judged < scores.tasks)
    const [alone, part] = [only.find(({ part_of: whole }) => !whole), only.find(({ part_of: whole }) => whole)]
    assert.ok(alone && part)
    for (const { run: id, scores, part_of: whole } of [alone, part]) {
      await lost.goto(`${base}/experiments/${id}`)
      const text = (await lost.getByTestId('only-judged').innerText()).replace(/\s+/g, ' ')
      assert.ok(text.includes(`${scores.judged} of ${scores.tasks} tasks have a score.`), text)
      assert.doesNotMatch(text, /It was a trial/, id)
      assert.equal(text.includes(`The list of gradings shows ${whole} as a whole, so this part has no line of its own there.`), !scores.listed, text)
      assert.equal(await lost.getByTestId('part-of').count(), whole ? 1 : 0)
      await lost.getByTestId('run-to-grade').click()
      await lost.getByTestId('grade-score').waitFor()
      assert.ok(decodeURIComponent(lost.url()).endsWith(scores.grade))
    }
    await lost.context().close()

    // 4. A file that changed on the server is seen after a reload, one that did not is not sent again.
    const again = await open('/experiments/exp034', { quiet: true })
    await again.getByTestId('run-finished').waitFor()
    const file = await read('runs/exp034.json')
    file.report.summary.error_count += 1
    const before = file.report.summary.total_tasks - file.report.summary.error_count + 1
    assert.ok((await again.getByTestId('run-finished').innerText()).includes(String(before)))
    changed.set('generated/runs/exp034.json', JSON.stringify(file))
    answers.length = 0
    await again.reload()
    await again.getByTestId('run-finished').filter({ hasText: String(before - 1) }).waitFor()
    await again.getByRole('heading', { name: /^All \d+ tasks$/ }).waitFor()
    assert.deepEqual(answers.filter(({ path }) => path === 'generated/runs/exp034.json').map(({ status }) => status), [200])
    assert.deepEqual(answers.filter(({ path }) => path === 'generated/reports/exp034.json').map(({ status }) => status), [304], 'an unchanged file came a second time')
    assert.ok(answers.every(({ path }) => !/\?t=/.test(path)))
    await again.context().close()
    changed.clear()

    // 5. A new version of the site took away the code of a page: the page is loaded again once, and then it is there.
    const stale = await open('/', { quiet: true })
    await stale.locator('main a[href*="/grades/"]').first().waitFor()
    const html = await readFile(join(DIST, 'index.html'), 'utf8')
    const code = [...new Set([...(await readFile(join(DIST, /assets\/index-[\w-]+\.js/.exec(html)[0]), 'utf8')).matchAll(/assets\/GradeDetail-[\w-]+\.js/g)].map(([name]) => name))]
    assert.equal(code.length, 1)
    changed.set(code[0], null)
    let loads = 0
    stale.on('load', () => { loads += 1 })
    await stale.locator('main a[href*="/grades/"]').first().click()
    await stale.getByTestId('grade-score').waitFor()
    assert.equal(loads, 1)
    await stale.context().close()

    // 6. The fonts of the Notes come with the Notes. No other page asks anybody else for anything.
    for (const [path] of pages) {
      const page = await open(path)
      await page.waitForLoadState('networkidle')
      assert.deepEqual(page.asked.filter((url) => !url.startsWith(base)), [], path)
      await page.context().close()
    }
    const notes = await open('/notes')
    await notes.getByRole('heading', { level: 1 }).waitFor()
    assert.ok(notes.asked.some((url) => url.startsWith('https://fonts.googleapis.com/')), 'the Notes have lost their fonts')
    assert.equal(await notes.locator('[data-bottom-bar]').count(), 0)
    await notes.context().close()

    assert.deepEqual(errors, [])
    console.log(`every page: ${pages.length} pages on two phones, the way back from five lists, a changed file and a missing part`)
  } finally {
    await browser.close()
    server.close()
    server.closeAllConnections()
  }
}

await main()
