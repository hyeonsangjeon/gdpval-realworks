// What the browser tests of the Field Notes share: how to read a note off the
// page in either language, and what has to be the same in both.
import assert from 'node:assert/strict'

/** Repeats a check until it holds, for up to five seconds: a page needs a moment to load or to change. */
export async function soon(check) {
  for (const end = Date.now() + 5000; ;) {
    try {
      return await check()
    } catch (error) {
      if (Date.now() > end) throw error
      await new Promise((resolve) => { setTimeout(resolve, 50) })
    }
  }
}

/** The language the page says it is in, to a reader, to a screen reader and in the browser tab. */
export const languageOf = (page) => page.evaluate(() => {
  const current = document.querySelectorAll('header nav a[aria-current="true"]')
  return {
    html: document.documentElement.lang,
    page: document.querySelector('#root > div')?.lang,
    marked: [...current].map((link) => link.textContent).join(),
    title: document.title,
  }
})

/**
 * Hangul anywhere on the page, in text or in a label, shown or hidden. Left out
 * is the switch, which names Korean in Korean.
 */
export const koreanOn = (page) => page.evaluate(() => {
  const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/
  const found = HANGUL.test(document.title) ? [document.title] : []
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (HANGUL.test(node.data)) found.push(`<${node.parentElement.tagName.toLowerCase()} id="${node.parentElement.id}"> ${node.data.trim()}`)
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE || ['SCRIPT', 'STYLE'].includes(node.tagName) || node.matches('a[hreflang="ko"][lang="ko"]')) return
    for (const { name, value } of node.attributes) if (HANGUL.test(value)) found.push(`${name}="${value}"`)
    node.childNodes.forEach(walk)
  }
  walk(document.body)
  return found
})

export const scrollsSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

/** Everything of a page that is not words. A page in Korean and the same page in English give the same. */
export const shapeOf = (page) => page.evaluate(() => {
  const root = document.querySelector('article') ?? document.querySelector('#root > div')
  const all = (selector) => [...root.querySelectorAll(selector)]
  const address = (link) => {
    const href = link.getAttribute('href')
    if (href.startsWith('#')) return href
    const url = new URL(href, location.href)
    if (url.origin !== location.origin) return url.href
    url.searchParams.delete('lang')
    return `${url.pathname}${url.search}${url.hash}`
  }
  return {
    blocks: Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'p', 'li', 'dt', 'dd', 'blockquote', 'figure', 'aside', 'time'].map((tag) => [tag, all(tag).length])),
    citations: all('[data-citation-id]').map((node) => node.getAttribute('data-citation-id')),
    backTo: all('[id^="citation-"]').map((node) => node.id),
    evidence: all('[data-evidence-id]').map((node) => node.getAttribute('data-evidence-id')),
    links: all('a[href]').filter((link) => !link.matches('header nav a')).map(address),
    dates: all('time').map((node) => node.textContent),
    // The drawn parts of the picture: cards, bars, limits, arrows.
    drawn: all('svg[viewBox="0 0 1200 460"] :is(rect, line, path)').map((node) => ['x', 'y', 'x1', 'x2', 'width', 'height', 'd', 'fill', 'stroke', 'data-tasks'].map((name) => node.getAttribute(name)).join(' ')),
    barLengths: all('[data-tasks]').map((node) => node.getAttribute('data-tasks')),
    charts: all('[data-note-chart]').map((node) => node.getAttribute('data-note-chart')),
  }
})

/**
 * What does not fit in the desktop picture, whose words do not wrap: a label
 * that leaves the picture or its card, or runs into another label.
 */
export const pictureProblems = (page) => page.evaluate(() => {
  const picture = [...document.querySelectorAll('svg[viewBox="0 0 1200 460"]')].find((svg) => svg.getBoundingClientRect().width > 0)
  if (!picture) return ['no picture on the page']
  const box = (node) => {
    const { left, right, top, bottom } = node.getBoundingClientRect()
    return { text: node.textContent, left, right, top, bottom }
  }
  const frame = box(picture)
  const boxes = [...picture.querySelectorAll('rect')].map(box)
  const labels = [...picture.querySelectorAll('text')].map(box)
  const problems = []
  labels.forEach((label, index) => {
    if (label.left < frame.left || label.right > frame.right) problems.push(`leaves the picture: ${label.text}`)
    const middle = [(label.left + label.right) / 2, (label.top + label.bottom) / 2]
    // The smallest box the label starts in or is centred on is the one it belongs to.
    const home = boxes
      .filter((card) => card.top < middle[1] && card.bottom > middle[1] && [label.left, middle[0]].some((x) => x >= card.left - 1 && x < card.right))
      .sort((a, b) => (a.right - a.left) - (b.right - b.left))[0]
    if (home && (label.right > home.right + 1 || label.left < home.left - 1)) problems.push(`leaves its box: ${label.text}`)
    for (const other of labels.slice(index + 1)) {
      if (label.left < other.right && other.left < label.right && label.top < other.bottom - 2 && other.top < label.bottom - 2) problems.push(`${label.text} / ${other.text}`)
    }
  })
  return problems
})

/** Names, dates and percentages that a line break has cut in two: "GPT-" / "5.4", "S&P" / "500", "2026-12-" / "22". */
export const cutInTwo = (page) => page.evaluate(() => {
  const cut = []
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (texts.nextNode()) {
    const { data, parentElement } = texts.currentNode
    if (parentElement.closest('.sr-only, svg, script, style')) continue
    for (const { 0: whole, index } of data.matchAll(/S&P 500|GPT-[\d.]+(?:-\w+)?|gpt-audio-[\d.]*\d|\bexp\d{3}\b|\d{4}-\d{2}-\d{2}|\d+(?:\.\d+)?%|L\d+-L\d+/g)) {
      const range = document.createRange()
      range.setStart(texts.currentNode, index)
      range.setEnd(texts.currentNode, index + whole.length)
      const lines = new Set([...range.getClientRects()].filter((box) => box.width > 0).map((box) => Math.round(box.top)))
      if (lines.size > 1) cut.push(`${whole} in "${data.slice(Math.max(0, index - 20), index + 30)}"`)
    }
  }
  return cut
})

/** The page is in English, all of it, and is the same note as `korean`, which is the shape of the Korean page. */
export async function assertEnglishTwin(page, { title, korean }) {
  await soon(async () => assert.deepEqual(await languageOf(page), { html: 'en', page: 'en', marked: 'English', title: `${title} | RealWorks Field Notes` }))
  if (await page.locator('article h1').count()) assert.equal(await page.locator('article h1').innerText(), title)
  await soon(async () => assert.deepEqual(await shapeOf(page), korean, 'the English page is not built like the Korean one'))
  assert.deepEqual(await koreanOn(page), [], 'Korean on an English page')
  assert.equal(await scrollsSideways(page), false, 'the English page scrolls sideways')
}

/** Nothing of a note that rests on its data: what an English page shows of it when the data is missing or wrong. */
export async function assertOnlyTheMessage(page, message) {
  const alert = page.getByRole('alert')
  assert.match(await alert.innerText(), message)
  assert.deepEqual(await koreanOn(page), [], 'Korean on an English page')
  for (const selector of ['[data-citation-id]', '[data-evidence-id]', '.grid.grid-cols-3.border-y', '[data-note-chart]', 'article aside', 'svg[viewBox="0 0 1200 460"]']) {
    assert.equal(await page.locator(selector).count(), 0, selector)
  }
}
