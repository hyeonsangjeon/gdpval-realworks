// What stands around every page, as a reader uses it: the window "How to read
// this" on a small phone and in a browser that keeps nothing, a line that drops,
// where the keyboard goes on after a change of page, a head that covers neither
// the link nor the mark in hand and moves nothing, two fingers and one on a
// chart, the small explanations, light or dark as the device has it until the
// reader chooses, and what the first pages load.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const require = createRequire(import.meta.url)
const PHONE = { width: 390, height: 844, touch: true }

/** A browser that is told to keep nothing throws when it is asked for its store. */
const keepsNothing = () => { for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { get() { throw new DOMException('The operation is insecure.', 'SecurityError') } }) }

/** The hook of the small files alone on a page, with a button for each name. */
async function hookAlone() {
  const contents = `
    import { createElement as el, useState } from 'react'
    import { createRoot } from 'react-dom/client'
    import { useGenerated } from './src/hooks/useGenerated.ts'
    const read = (file) => file.holds
    function Page() {
      const [name, setName] = useState('a.json')
      const { data, error } = useGenerated(name, read)
      const said = name + ' holds ' + data + (error ? ', error' : '')
      ;(window.drawn ??= []).push(said)
      return el('main', null, ['a.json', 'b.json', 'gone.json'].map((one) => el('button', { key: one, onClick: () => setName(one) }, one)), el('output', null, said))
    }
    createRoot(document.getElementById('root')).render(el(Page))`
  const { outputFiles: [{ text }] } = await require('esbuild').build({ stdin: { contents, resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', define: { 'import.meta.env.BASE_URL': '"/"', 'process.env.NODE_ENV': '"production"' }, logLevel: 'silent' })
  return text
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`
  const base = `${origin}/gdpval-realworks`
  const errors = []
  /** `quiet` where the test itself makes the page fail. */
  const open = async (path, { width = 1280, height = 800, theme = 'light', touch = false, before, quiet = false } = {}) => {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', hasTouch: touch, isMobile: touch })
    if (before) await context.addInitScript(before)
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    if (!quiet) page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    await context.route((url) => url.origin !== origin, (route) => route.abort())
    await page.goto(`${base}${path}`)
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await page.waitForLoadState('networkidle')
    return page
  }
  const help = (page) => page.getByRole('button', { name: /^(Help|How to read this)$/ }).filter({ visible: true })
  const about = (page) => page.getByRole('dialog', { name: 'How to read this dashboard' })
  const active = (page) => page.evaluate(() => { const { tagName, textContent } = document.activeElement; return [tagName, textContent.trim()] })
  /** Brings a place in the page to this height of the screen, whatever the page asks for. */
  const bring = async (locator, height) => { await locator.evaluate((node, top) => window.scrollBy({ top: node.getBoundingClientRect().top - top, behavior: 'instant' }), height); await locator.page().waitForTimeout(150) }
  const touches = async (page, steps) => {
    const line = await page.context().newCDPSession(page)
    for (const [index, touchPoints] of steps.entries()) { await line.send('Input.dispatchTouchEvent', { type: index ? 'touchMove' : 'touchStart', touchPoints }); await page.waitForTimeout(16) }
    await line.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(300)
  }

  const parts = {
    // 1. The window fits the screen, its end is reached by scrolling, and every way out works.
    async help() {
      await Promise.all([[360, 640], [360, 740], [390, 664], [768, 1024], [1440, 900]].flatMap(([width, height]) => ['light', 'dark'].map(async (theme) => {
        const at = `${width}x${height}, ${theme}`
        const page = await open('/', { width, height, theme, touch: width < 700 })
        const box = about(page)
        const ways = {
          'the cross': () => box.getByRole('button', { name: 'Close' }).click(),
          'the button at its end': () => box.getByRole('button', { name: 'Got it' }).click(),
          Escape: () => page.keyboard.press('Escape'),
          ...(width >= 768 && { 'a click beside it': () => page.mouse.click(5, 5) }),
        }
        for (const [name, leave] of Object.entries(ways)) {
          await help(page).click()
          await box.waitFor()
          const { y, height: tall } = await box.boundingBox()
          assert.ok(y >= 0 && y + tall <= height, `${at}: the window reaches from ${y} to ${y + tall}`)
          assert.ok(await box.getByRole('button', { name: 'Close' }).evaluate((node) => { const { top, bottom } = node.getBoundingClientRect(); return top >= 0 && bottom <= innerHeight }), `${at}: the cross is outside the screen`)
          if (name === 'the cross') {
            const found = await page.evaluate(lookAtPage)
            assert.deepEqual([found.sideways > 0, found.small, found.out, found.faint], [false, [], [], []], at)
          }
          await leave()
          assert.equal(await box.count(), 0, `${at}: ${name} does not close the window`)
          assert.equal(await help(page).evaluate((node) => node === document.activeElement), true, `${at}: after ${name} the focus is lost`)
        }
        await page.context().close()
      })))
      // The way back closes it too: it belongs to the page that it was opened on.
      const left = await open('/', PHONE)
      await left.locator('[data-bottom-bar] a[href$="tab=runs"]').click()
      await left.waitForURL('**/?tab=runs')
      await help(left).click()
      await about(left).waitFor()
      await left.goBack()
      await left.waitForURL((url) => !url.search)
      await about(left).waitFor({ state: 'detached' })
      await left.context().close()

      const page = await open('/', { ...PHONE, before: keepsNothing })
      await help(page).click()
      await about(page).getByRole('button', { name: 'Got it' }).click()
      assert.equal(await about(page).count(), 0)
      for (const path of ['/?tab=runs', '/?tab=errors', '/?tab=grading', '/experiments/exp059', '/notes']) {
        await page.goto(`${base}${path}`)
        await page.waitForLoadState('networkidle')
        assert.equal(await page.getByTestId('error-boundary').count(), 0, `${path} breaks in a browser that keeps nothing`)
      }
      await page.context().close()
    },

    // 2. The line drops: the frame stays, the way back works, and when the line is back so is the page.
    async line() {
      await Promise.all([
        ['/', '[data-bottom-bar] a[href$="tab=runs"]', 'main tr[data-run]'],
        ['/?tab=runs', 'main a[href*="/experiments/exp042"]', '#all-tasks'],
        ['/', '[data-bottom-bar] a[href$="/notes"]', 'a[href*="/notes/"]'],
      ].map(async ([path, link, drawn]) => {
        const page = await open(path, { ...PHONE, quiet: true })
        const lost = page.getByTestId('error-boundary')
        const told = async () => {
          await lost.getByRole('alert').getByText('The connection may have dropped.').waitFor()
          assert.equal(await page.locator('[data-bottom-bar]').isVisible(), true, `${link}: the pages at the bottom are gone`)
          assert.equal(await help(page).count(), 1, `${link}: the head is gone`)
        }
        await page.context().setOffline(true)
        await page.locator(link).filter({ visible: true }).first().click()
        await told()
        await lost.getByRole('button', { name: 'Try again' }).click()
        await lost.getByText('The server does not answer. Is this device online?').waitFor()
        await page.goBack()
        await page.locator(link).first().waitFor()
        assert.equal(await lost.count(), 0)
        await page.goForward()
        await told()
        await page.context().setOffline(false)
        await lost.getByRole('button', { name: 'Try again' }).click()
        await page.locator(drawn).first().waitFor()
        assert.equal(await lost.count(), 0)
        await page.context().close()
      }))
      // With the line back, the way that failed before leads there without a word.
      const page = await open('/?tab=runs', { ...PHONE, quiet: true })
      await page.context().setOffline(true)
      await page.locator('main a[href*="/experiments/exp042"]').first().click()
      await page.getByTestId('error-boundary').waitFor()
      await page.goBack()
      await page.locator('main tr[data-run]').first().waitFor()
      await page.context().setOffline(false)
      await page.goForward()
      await page.locator('#all-tasks').waitFor()
      await page.context().close()
    },

    // 3. After a change of page the keyboard goes on at its title, after the way back at the link that was used. The screen does not move for it.
    async focus() {
      /** On a tab the first heading is the name of the site, and the title of the page comes after it. */
      const title = (page) => page.evaluate(() => {
        const shown = (names) => [...document.querySelectorAll(names)].find((node) => node.getClientRects().length)
        const { tagName, textContent } = shown('h1:not([data-site])') ?? shown('main h2')
        return [tagName, textContent.trim()]
      })
      // On a slow line the page before stays in the document for a while, unseen, and a page is drawn once without its numbers and once with them.
      await Promise.all([
        ['/?tab=runs', 'main tr[data-run="exp042"] a[href*="/experiments/exp042"]'],
        ['/experiments/exp059', 'main a[href$="tab=runs"]'],
        ['/experiments/exp059', '[data-testid="run-to-grade"]'],
        // In a fold, which is closed again when the page is drawn anew.
        ['/experiments/exp059', 'main details a[href*="/grades/"]'],
        ['/experiments/exp999', '[data-testid="not-found"] a[href$="tab=runs"]'],
        ['/', 'header nav a[href$="/notes"]'],
        ['/notes?lang=en', 'a[href*="/notes/"]'],
        ['/notes/what-does-success-mean?lang=en', 'article a[href*="/notes/"]:has(h3)'],
        // A button leads on as well, but the way back leads to the title.
        ['/notes/what-does-success-mean?lang=en', 'header button'],
      ].map(async ([path, name]) => {
        const page = await open(path)
        let flying = 0
        page.on('request', () => { flying += 1 })
        for (const end of ['requestfinished', 'requestfailed']) page.on(end, () => { flying -= 1 })
        await page.context().route((url) => url.origin === origin, async (route) => { await new Promise((ok) => { setTimeout(ok, 150) }); await route.fallback() })
        /** Until nothing has been on its way for a while. */
        const drawn = async () => { for (let calm = 0; calm < 8; calm = flying ? 0 : calm + 1) await page.waitForTimeout(50) }
        const here = page.url()
        const fold = page.locator(name).first().locator('xpath=ancestor::details[not(@open)]/summary')
        if (await fold.count()) await fold.click()
        const sign = page.locator(name).filter({ visible: true }).first()
        await sign.focus()
        const place = await sign.evaluate((node) => { window.scrollTo({ top: node.closest('header') ? 900 : scrollY + node.getBoundingClientRect().top - 400, behavior: 'instant' }); return scrollY })
        const used = await active(page)
        await page.waitForTimeout(150)
        await page.keyboard.press('Enter')
        await page.waitForURL((url) => url.href !== here)
        await drawn()
        assert.deepEqual(await active(page), await title(page), `${path}, ${name}: the focus is not on the title of the new page`)
        assert.equal(await page.evaluate(() => scrollY), 0, `${path}, ${name}: the new page does not start at its top`)
        await page.goBack()
        await page.waitForURL(here)
        await drawn()
        assert.deepEqual(await active(page), used[0] === 'A' ? used : await title(page), `${path}, ${name}: the focus is lost on the way back`)
        // What has the focus may be drawn once more. The focus stays with it, and the screen where it is.
        await page.evaluate(() => { const node = document.activeElement; const anew = node.cloneNode(true); anew.removeAttribute('tabindex'); node.replaceWith(anew) })
        await page.waitForTimeout(100)
        assert.deepEqual(await active(page), used[0] === 'A' ? used : await title(page), `${path}, ${name}: the focus is lost when the page is drawn once more`)
        assert.ok(Math.abs((await page.evaluate(() => scrollY)) - place) <= 8, `${path}, ${name}: the way back does not lead to the place`)
        await page.context().close()
      }))
      // A filter changes the address, and nothing else.
      const page = await open('/?tab=runs')
      const words = page.getByRole('searchbox')
      await words.fill('astra')
      await page.waitForURL('**q=astra*')
      assert.equal(await words.evaluate((node) => node === document.activeElement), true, 'the search lost the focus')
      const choice = page.getByRole('combobox', { name: 'Model' })
      await choice.focus()
      await choice.selectOption({ index: 1 })
      await page.waitForURL(/[?&]model=/)
      assert.equal(await choice.evaluate((node) => node === document.activeElement), true, 'the choice lost the focus')
      await page.context().close()
    },

    // 4. The head of the page covers nothing that the keyboard stands on and that fits on the screen: neither a link on the way up, nor a mark in a chart. A step inside the head moves nothing.
    async head() {
      await Promise.all(['/', '/experiments/exp059', '/notes?lang=en', '/notes/what-does-success-mean?lang=en'].map(async (path) => {
        const page = await open(path)
        await page.locator('header button').filter({ visible: true }).last().focus()
        await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }))
        for (const key of ['Shift+Tab', 'Shift+Tab', 'Tab', 'Tab']) {
          await page.keyboard.press(key)
          await page.waitForTimeout(50)
          assert.deepEqual(await page.evaluate(() => [document.querySelector('header').contains(document.activeElement), scrollY]), [true, 900], `${path}: the page runs away under its head`)
        }
        await page.context().close()
      }))
      await Promise.all([['/'], ['/?tab=runs'], ['/?tab=errors'], ['/?tab=grading'], ['/experiments/exp059'], ['/notes/what-does-success-mean?lang=en'], ['/notes?lang=en', { width: 320, height: 568 }]].map(async ([path, size]) => {
        const page = await open(path, size)
        await page.evaluate(() => { window.scrollTo(0, 1e6); const end = document.body.appendChild(document.createElement('button')); end.focus() })
        let stops = 0
        for (; stops < 220; stops += 1) {
          await page.keyboard.press('Shift+Tab')
          await page.waitForTimeout(20)
          const covered = await page.evaluate(() => {
            const [here, head] = [document.activeElement, document.querySelector('header')]
            if (here === document.body || head.contains(here)) return 'end'
            const [ring, under] = [(document.querySelector('[data-ring]') ?? here).getBoundingClientRect(), head.getBoundingClientRect().bottom]
            // A card of a note can be higher than a small screen has room for. Then its lower end is what the browser shows.
            const fits = ring.height <= innerHeight - under - 8
            return fits && ring.top < under - 1 ? here.getAttribute('aria-label') ?? here.textContent.trim() : null
          })
          if (covered === 'end') break
          assert.equal(covered, null, `${path}: the head covers a stop of the keyboard`)
        }
        assert.ok(stops > 10, `${path}: ${stops} stops`)
        await page.context().close()
      }))
      await Promise.all(['/', '/?tab=runs', '/?tab=errors', '/?tab=grading', '/experiments/exp059'].flatMap((path) => [[720, 450], [390, 664]].map(async ([width, height]) => {
        const page = await open(path, { width, height })
        const plots = page.locator('[data-plot]')
        for (let index = 0; index < await plots.count(); index += 1) {
          if (!(await plots.nth(index).isVisible())) continue
          await plots.nth(index).focus()
          for (const key of ['Home', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'End', 'ArrowUp']) {
            await page.keyboard.press(key)
            const seen = await page.evaluate(() => {
              const box = (name) => document.querySelector(name)?.getBoundingClientRect()
              const [ring, tip, top, bar] = [box('[data-ring]'), box('[data-tip]'), box('header').bottom, box('[data-bottom-bar]')]
              const end = bar?.height ? bar.top : innerHeight
              return { mark: ring.top >= top - 4 && ring.bottom <= end + 4, box: tip.top >= top - 1 && tip.bottom <= end + 1 }
            })
            assert.deepEqual(seen, { mark: true, box: true }, `${path}, ${width}x${height}, chart ${index + 1}, ${key}`)
          }
        }
        await page.context().close()
      })))
    },

    // ?debug=1 shows what the site leaves out. No link to a run, a grading or a tab drops it, also not in a fold.
    async debug() {
      await Promise.all(['/', '/?tab=runs', '/?tab=errors', '/?tab=grading', '/experiments/exp059', '/experiments/exp035', '/experiments/exp061', '/experiments/exp053', '/grades/exp059', '/grades/exp042', '/grades/exp036', '/experiments/exp999'].map(async (path) => {
        const page = await open(`${path}${path.includes('?') ? '&' : '?'}debug=1`)
        await page.evaluate(() => document.querySelectorAll('details').forEach((one) => { one.open = true }))
        await page.waitForLoadState('networkidle')
        // One link turns it off, and says so.
        const links = await page.locator('a[href^="/gdpval-realworks/"]').evaluateAll((all) => all.filter(({ textContent }) => textContent !== 'Hide them again').map((one) => one.getAttribute('href').replace('/gdpval-realworks', '')).filter((to) => !to.startsWith('/notes')))
        assert.ok(links.length >= 4, `${path}: ${links.length} links`)
        assert.deepEqual([...new Set(links.filter((to) => !/[?&]debug=1(?:&|#|$)/.test(to)))], [], `${path}: these links drop ?debug=1`)
        await page.context().close()
      }))
    },

    // 5. On a chart two fingers make the page larger, one finger scrolls it and leaves no box behind, and the box of a tap is not under the head.
    async fingers() {
      const small = await open('/?tab=errors', PHONE)
      const plot = small.locator('[data-plot]').first()
      await bring(plot, 100)
      const { x, y, width, height } = await plot.boundingBox()
      const [across, down] = [x + width / 2, y + Math.min(height, 500) / 2]
      await touches(small, [40, 60, 80, 100].map((apart) => [{ x: across - apart, y: down, id: 0 }, { x: across + apart, y: down, id: 1 }]))
      assert.ok((await small.evaluate(() => visualViewport.scale)) > 1.5, 'two fingers on a chart do not make the page larger')
      // In the larger page one finger moves it sideways too.
      await small.waitForFunction(() => getComputedStyle(document.querySelector('[data-plot]')).touchAction === 'auto')
      await small.context().close()

      await Promise.all(['/', '/?tab=runs', '/?tab=errors', '/?tab=grading', '/experiments/exp059'].map(async (path) => {
        const page = await open(path, PHONE)
        const chart = page.locator('[data-plot]').nth(1)
        await bring(chart, 350)
        const from = (await chart.boundingBox()).y + 50
        const before = await page.evaluate(() => scrollY)
        await touches(page, Array.from({ length: 12 }, (_, step) => [{ x: 200, y: from - 20 * step }]))
        assert.ok((await page.evaluate(() => scrollY)) - before > 100, `${path}: a finger on the chart does not scroll the page`)
        assert.equal(await page.locator('[data-tip]').count(), 0, `${path}: a box stays after the page was scrolled`)
        // Close under the head, all the way down the chart.
        let boxes = 0
        for (let at = 12; at < (await chart.boundingBox()).height; at += 40) {
          await bring(chart, 75 - at)
          await page.touchscreen.tap(at % 80 < 40 ? 200 : 60, 75)
          await page.waitForTimeout(40)
          const top = await page.evaluate(() => { const tip = document.querySelector('[data-tip]'); return tip && tip.getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom })
          if (top === null) continue
          boxes += 1
          assert.ok(top >= -1, `${path}: the head covers the box of a mark at ${at}`)
        }
        assert.ok(boxes > 0, `${path}: no box`)
        await page.context().close()
      }))
    },

    // 6. A small explanation opens and closes by finger, mouse and keyboard, and does not press what is around it.
    async explanations() {
      const said = (page) => page.getByRole('tooltip')
      const sign = (page) => page.locator('main button[aria-label]:has(svg.lucide-info)').filter({ visible: true }).first()
      for (const width of [390, 820]) {
        const page = await open('/experiments/exp059', { width, height: 900, touch: true })
        // Safari gives a button no focus when it is tapped, so there is none that a tap elsewhere could take away.
        if (width === 390) await page.evaluate(() => document.addEventListener('mousedown', (event) => event.preventDefault()))
        const words = await sign(page).getAttribute('aria-label')
        await sign(page).tap()
        await page.waitForFunction(() => document.querySelector('[role="tooltip"]')?.getBoundingClientRect().left >= 0)
        assert.equal((await said(page).innerText()).trim(), words)
        const box = await said(page).boundingBox()
        assert.ok(box.x >= 0 && box.x + box.width <= width, `${width}: ${JSON.stringify(box)}`)
        await sign(page).tap()
        await said(page).waitFor({ state: 'detached' })
        await sign(page).tap()
        await said(page).waitFor()
        await page.getByRole('heading', { level: 1 }).last().tap()
        await said(page).waitFor({ state: 'detached' })
        await page.context().close()
      }
      const page = await open('/experiments/exp059')
      await sign(page).hover()
      await said(page).waitFor()
      await page.mouse.move(2, 400)
      await said(page).waitFor({ state: 'detached' })
      await page.keyboard.press('Tab')
      await sign(page).focus()
      await said(page).waitFor()
      await page.keyboard.press('Escape')
      await said(page).waitFor({ state: 'detached' })
      assert.ok(page.url().endsWith('/experiments/exp059'))
      await page.context().close()
    },

    // 7. Light or dark comes from the device, until the reader presses the button.
    async theme() {
      const page = await open('/', { theme: 'dark' })
      const dark = () => page.evaluate(() => document.documentElement.classList.contains('dark'))
      assert.equal(await dark(), true)
      await page.emulateMedia({ colorScheme: 'light' })
      await page.waitForFunction(() => !document.documentElement.classList.contains('dark'))
      await page.reload()
      assert.equal(await dark(), false, 'the first visit was kept as a choice')
      await page.getByRole('button', { name: /dark/i }).click()
      assert.equal(await dark(), true)
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.emulateMedia({ colorScheme: 'light' })
      await page.reload()
      assert.equal(await dark(), true, 'the choice of the reader was not kept')
      await page.context().close()
    },

    // 8. The hook that reads the small files gives the file that it was asked for, also when the name changes back.
    async hook() {
      const page = await (await browser.newContext()).newPage()
      const script = await hookAlone()
      await page.route('**/*', (route) => {
        const path = new URL(route.request().url()).pathname
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<div id="root"></div><script src="/hook.js"></script>' })
        if (path === '/hook.js') return route.fulfill({ contentType: 'text/javascript', body: script })
        const [, name] = /^\/generated\/(a|b)\.json$/.exec(path) ?? []
        return name ? route.fulfill({ json: { holds: name } }) : route.fulfill({ status: 404, body: '' })
      })
      await page.goto('http://hook.test/')
      for (const [name, says] of [['a', 'a.json holds a'], ['b', 'b.json holds b'], ['a', 'a.json holds a'], ['gone', 'gone.json holds null, error'], ['a', 'a.json holds a']]) {
        await page.getByRole('button', { name: `${name}.json` }).click()
        await page.waitForFunction((text) => document.querySelector('output').textContent === text, says, { timeout: 5000 }).catch(async () => assert.equal(await page.locator('output').innerText(), says))
      }
      const wrong = (await page.evaluate(() => window.drawn)).filter((text) => !/^(?:(a|b)\.json holds (?:null|\1)|gone\.json holds null(?:, error)?)$/.test(text))
      assert.deepEqual(wrong, [], 'a file was drawn under the name of another')
      await page.context().close()
    },

    // 9. The first pages do not ask for the library that moves things. Only the pages that use it do.
    async weight() {
      await Promise.all(['/', '/?tab=runs', '/?tab=errors', '/?tab=grading', '/experiments/exp059'].map(async (path) => {
        const page = await open(path)
        const scripts = await page.evaluate(async () => Promise.all(performance.getEntriesByType('resource').filter(({ name }) => name.endsWith('.js')).map(async ({ name }) => [name, await (await fetch(name)).text()])))
        assert.ok(scripts.length > 0)
        assert.deepEqual(scripts.filter(([, text]) => text.includes('whileHover')).map(([name]) => name), [], path)
        await page.context().close()
      }))
    },
  }

  try {
    // One after the other: a finger is a matter of time, and a busy machine would miss it.
    const failed = []
    for (const [name, part] of Object.entries(parts)) await part().catch((error) => failed.push(`${name}: ${error.message}`))
    assert.deepEqual(failed, [])
    assert.deepEqual(errors, [])
    console.log(`the frame: ${Object.keys(parts).join(', ')}`)
  } finally {
    await browser.close()
    await new Promise((resolve) => { server.httpServer.close(resolve); server.httpServer.closeAllConnections?.() })
  }
}

await main()
