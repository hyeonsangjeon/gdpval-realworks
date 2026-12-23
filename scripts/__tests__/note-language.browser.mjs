// The Field Notes in two languages, as a reader meets them: which language a
// page opens in, what the switch does, what the links carry, and that every
// note, the list and the timeline are the same page in both.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

import { assertEnglishTwin, assertEveryBarIsLabelled, assertTooltipsFit, cutInTwo, koreanOn, languageOf, pictureProblems, scrollsSideways, shapeOf, soon } from './note-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const NOTES = {
  'when-more-prompt-is-less': 'Does a more detailed prompt do better on real work?',
  '360-minute-experiment': 'Getting through 220 work tasks under a time limit',
  'honest-pipeline-lower-score': 'Recorded as a success, but was it really one?',
  'from-audio-to-multimodal-sandbox': 'When the AI could not hear the audio files',
  'what-does-success-mean': 'Does a 90.9% success rate mean the work got done?',
  'why-build-a-sandbox': 'Why we built our own workspace for the AI',
}
const DESKTOP = { width: 1280, height: 900 }
const PHONE = { width: 390, height: 844 }
const DASHBOARD_TITLE = 'GDPVal RealWork Dashboard'

const korean = (page) => page.locator('header nav').getByRole('link', { name: '한국어', exact: true })
const english = (page) => page.locator('header nav').getByRole('link', { name: 'English', exact: true })
const inKorean = { html: 'ko', page: 'ko', marked: '한국어' }
const inEnglish = { html: 'en', page: 'en', marked: 'English' }

const assertLanguage = (page, expected) => soon(async () => {
  const { title, ...language } = await languageOf(page)
  assert.deepEqual(language, expected)
})

const queryOf = (page) => new URL(page.url()).searchParams

/** Where a block stands: how far down the reader is in it, or how far below the header it starts. */
const placeOf = (block) => block.evaluate((element) => {
  const top = document.querySelector('header').getBoundingClientRect().bottom
  const box = element.getBoundingClientRect()
  return { text: element.textContent, read: Math.max(0, top - box.top) / box.height, gap: Math.max(0, box.top - top), height: box.height }
})

async function main() {
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const browser = await chromium.launch({ headless: true })
  const errors = []
  const open = async (options = {}) => {
    const context = await browser.newContext({ viewport: DESKTOP, colorScheme: 'light', reducedMotion: 'reduce', ...options })
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    return page
  }

  try {
    // ── Which language ──
    for (const [locale, expected] of [['ko-KR', inKorean], ['en-US', inEnglish], ['fr-FR', inEnglish]]) {
      const page = await open({ locale })
      for (const path of ['/notes', '/notes/why-build-a-sandbox']) {
        await page.goto(`${base}${path}`)
        await assertLanguage(page, expected)
        assert.equal(queryOf(page).has('lang'), false, 'the address names a language nobody picked')
      }
      await page.context().close()
    }

    {
      const page = await open({ locale: 'ko-KR' })
      // A shared link opens in its own language and leaves the reader's alone.
      await page.goto(`${base}/notes/why-build-a-sandbox?lang=en`)
      await assertLanguage(page, inEnglish)
      await page.goto(`${base}/notes`)
      await assertLanguage(page, inKorean)

      // Picked with the switch: in the address, and remembered.
      await page.goto(`${base}/notes?view=timeline`)
      await english(page).click()
      await assertLanguage(page, inEnglish)
      assert.deepEqual([...queryOf(page)], [['view', 'timeline'], ['lang', 'en']])
      assert.equal(await page.locator('time').count(), 10)
      await page.goto(`${base}/notes/360-minute-experiment`)
      await assertLanguage(page, inEnglish)
      // The address still comes first, for a pick as for a browser.
      await page.goto(`${base}/notes/360-minute-experiment?lang=ko`)
      await assertLanguage(page, inKorean)
      await page.goto(`${base}/notes/360-minute-experiment?lang=xx`)
      await assertLanguage(page, inEnglish)

      // GitHub Pages sends a deep link round by 404.html, and the language comes along.
      await page.goto(`${base}/?/notes&view=timeline~and~lang=ko`)
      await assertLanguage(page, inKorean)
      assert.equal(new URL(page.url()).pathname, '/gdpval-realworks/notes')
      assert.deepEqual([...queryOf(page)], [['view', 'timeline'], ['lang', 'ko']])
      await page.goto(`${base}/journal/why-build-a-sandbox?lang=ko`)
      await page.waitForURL('**/notes/why-build-a-sandbox?lang=ko')
      await assertLanguage(page, inKorean)
      await page.context().close()
    }

    // ── Links carry the language, and Back leaves the page, not the language ──
    {
      const page = await open({ locale: 'ko-KR' })
      const noteLinks = () => page.locator('a[href^="/gdpval-realworks/notes"]:not(header nav a)').evaluateAll((links) => links.map((link) => link.getAttribute('href')))
      await page.goto(`${base}/notes`)
      await assertLanguage(page, inKorean)
      let links = await noteLinks()
      assert.ok(links.length >= 13 && links.every((href) => !href.includes('lang=')), 'a link names a language nobody picked')
      await english(page).click()
      await assertLanguage(page, inEnglish)
      links = await noteLinks()
      assert.ok(links.length >= 13, `${links.length} links from the list to the notes`)
      assert.deepEqual(links.filter((href) => !href.endsWith('?lang=en')), [])

      await page.getByRole('link', { name: NOTES['honest-pipeline-lower-score'] }).first().click()
      await page.getByRole('heading', { level: 1, name: NOTES['honest-pipeline-lower-score'] }).waitFor()
      await page.locator('article aside').waitFor()
      assert.equal(queryOf(page).get('lang'), 'en')
      links = await noteLinks()
      assert.ok(links.length >= 2, 'the name of the notes and the notes to read next')
      assert.deepEqual(links.filter((href) => !href.endsWith('?lang=en')), [])

      // Twice there and back in one note is one step in the history.
      await korean(page).click()
      await english(page).click()
      await korean(page).click()
      await assertLanguage(page, inKorean)
      await page.goBack()
      assert.equal(new URL(page.url()).pathname, '/gdpval-realworks/notes')
      // The list was left in English, but Korean was picked after that. The address and the links say so too.
      await assertLanguage(page, inKorean)
      await soon(async () => assert.equal(queryOf(page).get('lang'), 'ko'))
      assert.deepEqual((await noteLinks()).filter((href) => !href.endsWith('?lang=ko')), [])
      await page.goForward()
      await page.locator('article h1').waitFor()
      await assertLanguage(page, inKorean)

      // The buttons do what the links do.
      await page.goto(`${base}/notes/when-more-prompt-is-less?lang=en`)
      await page.locator('header button').first().click()
      await page.waitForURL('**/notes?lang=en')
      await page.locator('main button').nth(1).click()
      assert.deepEqual([...queryOf(page)], [['view', 'timeline'], ['lang', 'en']])
      await page.locator('main button').nth(0).click()
      assert.deepEqual([...queryOf(page)], [['lang', 'en']])

      // A note that does not exist says so in the reader's language and leads back in it.
      await page.goto(`${base}/notes/no-such-note?lang=en`)
      assert.equal(await page.locator('a').first().getAttribute('href'), '/gdpval-realworks/notes?lang=en')
      assert.deepEqual(await koreanOn(page), [])
      await page.context().close()
    }

    // ── To the dashboard and back ──
    {
      const page = await open({ locale: 'ko-KR' })
      await page.route('**/resolve/main/self_report.json*', (route) => route.fulfill({ json: { short_id: 'exp003', task_results: [] } }))
      await page.goto(`${base}/notes?lang=ko`)
      await assertLanguage(page, inKorean)
      await korean(page).click()
      await page.locator('header button').first().click()
      await page.waitForURL(/\/gdpval-realworks\/?$/)
      await page.getByRole('heading', { level: 1 }).waitFor()
      await page.waitForLoadState('networkidle')
      const { html, title } = await languageOf(page)
      assert.deepEqual({ html, title }, { html: 'en', title: DASHBOARD_TITLE }, 'the dashboard keeps the language of the notes')
      assert.deepEqual(await koreanOn(page), [], 'Korean on the dashboard, in a Korean browser, after a Korean note')

      // Its links to the notes name no language, so the reader's own decides.
      await page.goto(`${base}/experiments/exp003`)
      const card = page.getByRole('link', { name: NOTES['when-more-prompt-is-less'] })
      await card.click()
      await page.waitForURL('**/notes/when-more-prompt-is-less')
      await assertLanguage(page, inKorean)
      await english(page).click()
      await page.goto(`${base}/experiments/exp003`)
      await page.getByRole('link', { name: 'All notes' }).click()
      await page.waitForURL('**/notes')
      await assertLanguage(page, inEnglish)
      await page.context().close()
    }

    // ── The same place, in the middle of an article ──
    for (const viewport of [DESKTOP, PHONE]) {
      const page = await open({ viewport, locale: 'ko-KR' })
      for (const slug of ['why-build-a-sandbox', 'honest-pipeline-lower-score']) {
        await page.goto(`${base}/notes/${slug}?lang=ko`)
        await page.locator('[data-evidence-id]').first().waitFor()
        await page.waitForLoadState('networkidle')
        const places = [
          // Part of the way through a paragraph, just above a heading, and far down among the sources.
          [page.locator('article section p').nth(9), 0.4],
          [page.locator('article section h2').nth(4), -0.5],
          [page.locator('[data-evidence-id]').nth(11), 0.2],
        ]
        for (const [block, part] of places) {
          await block.evaluate((element, share) => {
            const top = document.querySelector('header').getBoundingClientRect().bottom
            const box = element.getBoundingClientRect()
            window.scrollTo({ top: window.scrollY + box.top - top + share * box.height, behavior: 'instant' })
          }, part)
          const before = await placeOf(block)
          for (const pick of [english, korean]) {
            await pick(page).click()
            await page.waitForTimeout(80)
            const after = await placeOf(block)
            const drift = part > 0 ? Math.abs(after.read - before.read) * after.height : Math.abs(after.gap - before.gap)
            assert.ok(drift <= 2, `${slug} at ${viewport.width}: ${drift}px away from "${before.text.slice(0, 40)}"`)
            assert.equal(after.text === before.text, pick === korean, 'the words did not change with the language')
          }
        }
      }
      // From a paragraph to its source, a switch there, and Back: the link they came from is where they left it.
      for (const start of ['?lang=ko', '']) {
        await page.evaluate(() => localStorage.clear())
        await page.goto(`${base}/notes/why-build-a-sandbox${start}`)
        await page.locator('[data-evidence-id]').first().waitFor()
        await page.waitForLoadState('networkidle')
        await assertLanguage(page, inKorean)
        const citation = page.locator('[data-citation-id]').nth(20)
        await citation.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
        const before = await citation.boundingBox()
        await citation.click()
        await page.waitForURL(/#evidence-/)
        await english(page).click()
        await assertLanguage(page, inEnglish)
        await page.goBack()
        await assertLanguage(page, inEnglish)
        await soon(async () => {
          const { y } = await citation.boundingBox()
          assert.ok(Math.abs(y - before.y) <= 2, `at ${viewport.width}: the citation was ${before.y}px down the screen, and is ${y}px down after Back`)
        })
      }
      // At the top of a page there is no place to keep.
      await page.goto(`${base}/notes?lang=ko`)
      await english(page).click()
      await assertLanguage(page, inEnglish)
      assert.equal(await page.evaluate(() => window.scrollY), 0)
      await page.context().close()
    }

    // ── By keyboard ──
    {
      const page = await open({ locale: 'en-US' })
      await page.goto(`${base}/notes/why-build-a-sandbox`)
      await assertLanguage(page, inEnglish)
      const focused = () => page.evaluate(() => document.activeElement.textContent)
      for (let presses = 0; presses < 6 && await focused() !== '한국어'; presses += 1) await page.keyboard.press('Tab')
      assert.equal(await focused(), '한국어', 'Tab does not reach the switch from the top of the page')
      assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none', 'the focus cannot be seen')
      await page.keyboard.press('Enter')
      await assertLanguage(page, inKorean)
      assert.equal(await focused(), '한국어', 'the focus jumped away from the switch')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await assertLanguage(page, inEnglish)
      // Big enough to hit with a finger, on the smallest phone too.
      await page.setViewportSize({ width: 320, height: 640 })
      for (const link of [korean(page), english(page)]) {
        const box = await link.boundingBox()
        assert.ok(box.height >= 24 && box.width >= 24, `${box.width} by ${box.height}`)
        assert.ok(box.x >= 0 && box.x + box.width <= 320)
      }
      await page.context().close()
    }

    // ── A browser that keeps nothing ──
    {
      const page = await open({ locale: 'en-US' })
      await page.context().addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError') } })
      })
      await page.goto(`${base}/notes/why-build-a-sandbox`)
      await assertLanguage(page, inEnglish)
      await korean(page).click()
      await assertLanguage(page, inKorean)
      // The address carries the pick from page to page.
      await page.locator('header a').first().click()
      await page.waitForURL('**/notes?lang=ko')
      await assertLanguage(page, inKorean)
      await page.context().close()
    }

    // ── Every page in both languages, on a desktop and on a phone ──
    for (const viewport of [DESKTOP, PHONE]) {
      const page = await open({ viewport, locale: 'en-US' })
      for (const [slug, title] of Object.entries(NOTES)) {
        await page.goto(`${base}/notes/${slug}?lang=ko`)
        await page.locator('[data-evidence-id]').first().waitFor()
        await page.waitForLoadState('networkidle')
        await assertLanguage(page, inKorean)
        const shape = await shapeOf(page)
        assert.ok(shape.evidence.length >= 16 && shape.citations.length >= 20, slug)
        assert.equal(await scrollsSideways(page), false, slug)
        assert.deepEqual(await cutInTwo(page), [], `${slug} in Korean at ${viewport.width}`)
        await assertEveryBarIsLabelled(page)
        if (viewport === DESKTOP) assert.deepEqual(await pictureProblems(page), [], `${slug} in Korean`)

        await english(page).click()
        await assertEnglishTwin(page, { title, korean: shape })
        assert.deepEqual(await cutInTwo(page), [], `${slug} in English at ${viewport.width}`)
        if (viewport === DESKTOP) assert.deepEqual(await pictureProblems(page), [], `${slug} in English`)
      }
      for (const path of ['/notes?lang=ko', '/notes?view=timeline&lang=ko']) {
        await page.goto(`${base}${path}`)
        await assertLanguage(page, inKorean)
        const { title } = await languageOf(page)
        assert.match(title, /^AI에게 실제 업무를 시켜 본 실험의 기록 \| RealWorks Field Notes$/)
        const shape = await shapeOf(page)
        assert.equal(await scrollsSideways(page), false, path)
        await english(page).click()
        const { title: englishTitle } = await languageOf(page)
        await assertEnglishTwin(page, { title: englishTitle.replace(' | RealWorks Field Notes', ''), korean: shape })
      }
      await page.context().close()
    }

    // ── The boxes over the bars, on the smallest phone ──
    {
      const page = await open({ viewport: { width: 320, height: 640 }, locale: 'en-US' })
      for (const slug of ['when-more-prompt-is-less', '360-minute-experiment', 'what-does-success-mean', 'why-build-a-sandbox']) {
        for (const language of ['ko', 'en']) {
          await page.goto(`${base}/notes/${slug}?lang=${language}`)
          await page.waitForLoadState('networkidle')
          await assertTooltipsFit(page)
        }
      }
      await page.context().close()
    }

    assert.deepEqual(errors, [])
    // The titles above are the ones the site has, all of them.
    const labels = await readFile(new URL('../../src/data/relatedNoteLabels.ts', import.meta.url), 'utf8')
    for (const [slug, title] of Object.entries(NOTES)) assert.ok(labels.includes(`'${slug}': '${title}'`), slug)
  } finally {
    await browser.close()
    await server.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
