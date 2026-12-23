// What a browser has to see in every chart. Used by note-charts.browser.mjs on every note, in both languages.
import assert from 'node:assert/strict'
import { scrollsSideways, soon } from './note-page.mjs'

/** Words of a drawing that are cut off, or that lie on each other. */
export const drawingProblems = (page) => page.evaluate(() => [...document.querySelectorAll('[data-note-chart]')].flatMap((chart) => {
  const problems = []
  for (const svg of chart.querySelectorAll('[data-plot] svg')) {
    if (!svg.getBoundingClientRect().width) { problems.push('an empty drawing'); continue }
    const frame = svg.getBoundingClientRect()
    const texts = [...svg.querySelectorAll('text')].map((node) => { const { left, right, top, bottom } = node.getBoundingClientRect(); return { text: node.textContent, left, right, top, bottom } })
    texts.forEach((one, index) => {
      if (one.left < frame.left - 1 || one.right > frame.right + 1 || one.top < frame.top - 3 || one.bottom > frame.bottom + 4) problems.push(`cut off: ${one.text}`)
      if (parseFloat(getComputedStyle(svg.querySelectorAll('text')[index]).fontSize) < 11) problems.push(`too small: ${one.text}`)
      // A dashed line may not run through a word either.
      for (const line of svg.querySelectorAll('line[stroke-dasharray]')) { const { left, right, top, bottom } = line.getBoundingClientRect(); if (right - left < 2 && left > one.left + 1 && right < one.right - 1 && top < one.bottom - 3 && bottom > one.top + 3) problems.push(`a line through: ${one.text}`) }
      for (const other of texts.slice(index + 1)) if (one.left < other.right - 1 && other.left < one.right - 1 && one.top < other.bottom - 3 && other.top < one.bottom - 3) problems.push(`${one.text} / ${other.text}`)
    })
  }
  return problems.map((problem) => `${chart.dataset.noteChart}: ${problem}`)
}))

/** The parts of the charts that have to be the same in both languages. */
export const chartShape = (page) => page.evaluate(() => [...document.querySelectorAll('[data-note-chart]')].map((chart) => ({
  id: chart.dataset.noteChart,
  counts: [...chart.querySelectorAll('[data-count]')].map((node) => node.dataset.count).join(' '),
  legend: chart.querySelectorAll('[data-legend] > span').length,
})))

/** The first and the last mark by pointer, then by keys: each opens a box that says something and stays on the screen. */
export async function assertChartsAnswer(page) {
  for (const plot of await page.locator('[data-plot]:visible').all()) {
    await plot.scrollIntoViewIfNeeded()
    const chart = await plot.evaluate((node) => node.closest('[data-note-chart]').dataset.noteChart)
    const tip = plot.locator('[data-tip]')
    const said = async (how) => soon(async () => {
      const box = await tip.boundingBox()
      const width = await page.evaluate(() => document.documentElement.clientWidth)
      assert.ok(box && box.x >= 0 && box.x + box.width <= width, `${chart}, ${how}: ${JSON.stringify(box)}`)
      const text = await tip.innerText()
      assert.match(text, /\S+\n\S+/, `${chart}, ${how}: "${text}"`)
      return text
    })
    await plot.focus()
    await page.keyboard.press('Home')
    const first = await said('Home')
    await page.keyboard.press('End')
    const last = await said('End')
    assert.notEqual(first, last, `${chart}: the keys lead nowhere`)
    assert.ok((await plot.locator('[role="status"]').textContent()).length > 3, `${chart}: a screen reader is told nothing`)
    // The same marks under the pointer.
    const ring = await plot.locator('[data-ring]').boundingBox()
    await page.keyboard.press('Escape')
    await soon(async () => assert.equal(await tip.count(), 0, `${chart}: Escape leaves the box open`))
    await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2)
    await said('pointer')
    assert.equal(await scrollsSideways(page), false, `${chart}: its box pushes the page wider`)
    await page.mouse.move(0, 0)
  }
}

/** One press for the numbers, one more for the drawing. Nothing above the chart moves. */
export async function assertTables(page) {
  for (const chart of await page.locator('[data-note-chart]').all()) {
    const button = chart.locator('button[aria-pressed]').last()
    await button.scrollIntoViewIfNeeded()
    const top = (await chart.boundingBox()).y
    await button.click()
    const table = chart.getByRole('table')
    await table.waitFor()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.ok(await table.locator('tbody tr').count() > 0)
    assert.equal(await table.locator('thead th').count(), await table.locator('tbody tr').first().locator('th, td').count())
    assert.equal(await scrollsSideways(page), false, 'a table pushes the page wider')
    assert.ok(Math.abs((await chart.boundingBox()).y - top) < 2, 'the page jumped')
    await button.click()
    await soon(async () => assert.equal(await table.count(), 0))
  }
}
