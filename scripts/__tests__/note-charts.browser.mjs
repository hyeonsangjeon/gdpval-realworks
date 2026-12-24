// The charts of the Field Notes as a reader meets them: every note and the
// list, in both languages, on a small phone, a phone and a desktop. What each
// chart has to do is in note-charts-page.mjs; a new chart is checked by being there.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

import { assertChartsAnswer, assertControls, assertTables, chartShape, drawingProblems } from './note-charts-page.mjs'
import { cutInTwo, koreanOn, scrollsSideways, soon } from './note-page.mjs'
import { NOTE_SLUGS } from './note-text.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
/** A path that has an address part of its own keeps it: the language is added. */
const PAGES = [...Object.values(NOTE_SLUGS).map((slug) => `/notes/${slug}`), '/notes', '/notes?view=timeline']
const inLanguage = (path, language) => `${path}${path.includes('?') ? '&' : '?'}lang=${language}`
const BLOCKS = '[data-note-chart="list-same-blocks"]'

async function main() {
  // The browser first: if there is none, nothing is left running that would keep this from ending.
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const open = async (options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'light', reducedMotion: 'reduce', locale: 'ko-KR', ...options })
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    return page
  }
  const read = async (page, path) => {
    await page.goto(`${base}${path}`)
    await page.locator('[data-evidence-id], main h3').first().waitFor()
    await page.waitForLoadState('networkidle')
  }

  try {
    let seen = 0
    for (const [width, colorScheme] of [[320, 'dark'], [375, 'light'], [1280, 'light']]) {
      const page = await open({ viewport: { width, height: 900 }, colorScheme })
      for (const path of PAGES) {
        const shapes = []
        for (const language of ['ko', 'en']) {
          await read(page, inLanguage(path, language))
          const at = `${path} in ${language} at ${width}`
          assert.deepEqual(await drawingProblems(page), [], at)
          assert.deepEqual(await cutInTwo(page), [], at)
          assert.equal(await scrollsSideways(page), false, at)
          if (language === 'en') assert.deepEqual(await koreanOn(page), [], at)
          shapes.push(await chartShape(page))
          // A reader who asked for stillness gets it: nothing in a drawing changes by itself.
          const moved = await page.evaluate(async () => {
            let count = 0
            const watcher = new MutationObserver((records) => { count += records.length })
            for (const chart of document.querySelectorAll('[data-note-chart]')) watcher.observe(chart, { subtree: true, attributes: true, childList: true })
            await new Promise((done) => { setTimeout(done, 200) })
            return count
          })
          assert.equal(moved, 0, `${at}: a chart moves by itself`)
          if (width !== 375) await assertChartsAnswer(page)
          if (width !== 1280) await assertTables(page)
          if (width !== 320) await assertControls(page)
        }
        assert.deepEqual(shapes[1], shapes[0], `${path} at ${width}: the languages show different charts`)
        seen += shapes[0].length
      }
      await page.context().close()
    }
    assert.ok(seen > 0, 'no page has a chart')

    // ── The page keeps still while it loads and while a reader scrolls through it ──
    for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
      const page = await open({ viewport, reducedMotion: 'no-preference' })
      await page.addInitScript(() => {
        globalThis.shifts = []
        new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) globalThis.shifts.push([entry.value, entry.sources?.map(({ node }) => (node?.nodeType === 1 ? node : node?.parentElement)?.closest('figure, section, header')?.textContent.slice(0, 40))]) }).observe({ type: 'layout-shift', buffered: true })
      })
      // The web fonts are swapped in after the first text is drawn, on every page of the site and long before any chart: not what is measured here.
      await page.route(/fonts\.(?:googleapis|gstatic)\.com/, (route) => route.abort())
      // On a slow line the picture in depth comes after the reader is already looking at the flat one.
      await page.route(/blockScene/, async (route) => { await new Promise((done) => { setTimeout(done, 1000) }); await route.fallback() })
      for (const path of PAGES) {
        await read(page, inLanguage(path, 'ko'))
        for (let y = 0, end = await page.evaluate(() => document.documentElement.scrollHeight); y < end; y += 700) { await page.mouse.wheel(0, 700); await page.waitForTimeout(40) }
        if (path === '/notes' && viewport.width >= 768) { await page.locator('[data-depth="ready"] canvas').waitFor(); await page.waitForTimeout(200) }
        const shifts = await page.evaluate(() => globalThis.shifts)
        assert.ok(shifts.reduce((sum, [value]) => sum + value, 0) < 0.02, `${path} at ${viewport.width}: ${JSON.stringify(shifts)}`)
      }
      await page.context().close()
    }

    // ── A finger ──
    {
      const page = await open({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })
      for (const path of PAGES) {
        await read(page, inLanguage(path, 'ko'))
        for (const plot of await page.locator('[data-plot]:visible').all()) {
          const at = `${path}, ${await plot.evaluate((node) => node.closest('[data-note-chart]').dataset.noteChart)}`
          // Where a mark is, by the keys. A drawing has empty places too, so no fixed place would do.
          await plot.focus()
          await page.keyboard.press('Home')
          await plot.locator('[data-ring]').evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
          const ring = await plot.locator('[data-ring]').boundingBox()
          await page.keyboard.press('Escape')
          await soon(async () => assert.equal(await plot.locator('[data-tip]').count(), 0, at))
          // A finger misses by a little.
          await page.touchscreen.tap(ring.x + ring.width / 2 + 3, ring.y + ring.height / 2 + 5)
          await soon(async () => assert.equal(await page.locator('[data-tip]').count(), 1, `${at}: a tap says nothing`))
          await page.locator('h1').first().tap()
          await soon(async () => assert.equal(await page.locator('[data-tip]').count(), 0, `${at}: a tap elsewhere leaves the box open`))
          assert.equal(await plot.evaluate((node) => getComputedStyle(node).touchAction), 'pan-y', `${at}: a finger could not scroll the page from it`)
        }
      }
      await page.context().close()
    }

    // ── Paper ──
    {
      const page = await open({ colorScheme: 'dark' })
      for (const path of PAGES) {
        await read(page, inLanguage(path, 'ko'))
        await page.emulateMedia({ media: 'print', colorScheme: 'dark' })
        const paper = await page.evaluate(() => ({
          page: getComputedStyle(document.documentElement).getPropertyValue('--dash-page').trim(), least: getComputedStyle(document.documentElement).getPropertyValue('--chart-seq-0').trim(),
          buttons: [...document.querySelectorAll('[data-note-chart] button')].filter((button) => button.getBoundingClientRect().height > 0).length,
          empty: [...document.querySelectorAll('[data-note-chart]')].filter((chart) => ![...chart.querySelectorAll('[data-plot] svg')].some((svg) => svg.getBoundingClientRect().height > 40 && getComputedStyle(svg).visibility === 'visible')).map((chart) => chart.dataset.noteChart),
        }))
        assert.deepEqual(paper, { page: '220 20% 97%', least: '#ddebfe', buttons: 0, empty: [] }, path)
        await page.emulateMedia({ media: 'screen', colorScheme: 'dark' })
      }
      await page.context().close()
    }

    // ── The blocks: in depth where that can be, flat everywhere else ──
    {
      const asked = (page) => { const requests = []; page.on('request', (request) => { if (/blockScene/.test(request.url())) requests.push(request.url()) }); return requests }
      const wide = await open({ reducedMotion: 'no-preference' })
      const requests = asked(wide)
      await read(wide, '/notes?lang=ko')
      assert.equal(requests.length, 0, 'three.js is loaded before anybody has scrolled to it')
      await wide.locator(BLOCKS).scrollIntoViewIfNeeded()
      await soon(async () => assert.equal(await wide.locator('[data-depth="ready"] canvas').count(), 1, 'no picture in depth, though this browser can draw one'))
      const stage = await wide.locator('[data-depth]').boundingBox()
      // Somewhere along the middle of the stage stands a block, and it says which task and which run it is.
      const said = []
      for (let part = 0.25; part < 0.75 && !said.length; part += 0.05) {
        await wide.mouse.move(stage.x + stage.width * part, stage.y + stage.height * 0.45)
        await wide.waitForTimeout(60)
        said.push(...await wide.locator('[data-tip]').allInnerTexts())
      }
      assert.match(said.join(), /\S+\n.+exp\d{3}/)
      // In the other language the names around it are new, and each still stands at its own row.
      // The pointer is away first: letting go of a block draws the scene again and would hide the mistake.
      await wide.mouse.move(2, 2)
      await wide.waitForTimeout(300)
      await wide.locator('header nav a[hreflang="en"]').click()
      await soon(async () => {
        const places = await wide.locator('[data-depth] [data-row]').evaluateAll((all) => all.map((node) => [node.textContent, Math.round(node.getBoundingClientRect().top)]))
        assert.ok(places.some(([name]) => name === 'Government') && new Set(places.map(([, top]) => top)).size === places.length, `the names lie on each other: ${JSON.stringify(places)}`)
      })
      await wide.locator('[data-depth] canvas').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      await soon(async () => assert.equal(await wide.locator('[data-depth]').count(), 0))
      assert.equal(await wide.locator(`${BLOCKS} [data-flat] svg`).isVisible(), true, 'the flat map is gone with the picture in depth')
      await wide.context().close()

      // On a tablet it comes by itself too, so a finger has to get an answer from it.
      const tablet = await open({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' })
      await read(tablet, '/notes?lang=ko')
      await tablet.locator(BLOCKS).scrollIntoViewIfNeeded()
      await tablet.locator('[data-depth="ready"] canvas').waitFor()
      await tablet.locator('[data-depth]').evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
      const table = await tablet.locator('[data-depth]').boundingBox()
      const named = []
      for (let part = 0.3; part < 0.7 && !named.length; part += 0.05) {
        await tablet.touchscreen.tap(table.x + table.width * part, table.y + table.height * 0.5)
        await tablet.waitForTimeout(100)
        named.push(...await tablet.locator('[data-tip]').allInnerTexts())
      }
      assert.match(named.join(), /\S+\n.+exp\d{3}/, 'a tap on the picture in depth says nothing')
      await tablet.context().close()

      const without = await open({ reducedMotion: 'no-preference' })
      const none = asked(without)
      await without.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function getContext(kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest) } })
      await read(without, '/notes?lang=ko')
      await without.locator(BLOCKS).scrollIntoViewIfNeeded()
      await without.waitForTimeout(300)
      assert.equal(none.length, 0)
      assert.equal(await without.locator(`${BLOCKS} [data-flat] svg`).isVisible(), true)
      await without.context().close()

      for (const options of [{ reducedMotion: 'reduce' }, { reducedMotion: 'no-preference', viewport: { width: 375, height: 812 } }]) {
        const page = await open(options)
        const later = asked(page)
        await read(page, '/notes?lang=ko')
        await page.locator(BLOCKS).scrollIntoViewIfNeeded()
        await page.waitForTimeout(300)
        assert.equal(later.length, 0, 'three.js came unasked')
        await page.context().close()
      }
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    await server.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
