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
      // A drawing does not clip, and the page has a margin of 16 px: a few px over the edge are still read, where the font is a little wider than reckoned.
      if (one.left < frame.left - 4 || one.right > frame.right + 4 || one.top < frame.top - 3 || one.bottom > frame.bottom + 4) problems.push(`cut off: ${one.text}`)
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

/** The button that changes a chart between its drawing and its table. It says what comes next, not what is there. */
const tableButton = (chart) => chart.locator('button[data-as-table]')

/** One press for the numbers, one more for the drawing. Nothing above the chart moves. */
export async function assertTables(page) {
  for (const chart of await page.locator('[data-note-chart]').all()) {
    const button = tableButton(chart)
    await button.scrollIntoViewIfNeeded()
    const top = (await chart.boundingBox()).y
    const says = await button.innerText()
    await button.click()
    const table = chart.getByRole('table')
    await table.waitFor()
    assert.notEqual(await button.innerText(), says, 'the button does not say how to get the drawing back')
    // Room for more than two rows, however low the drawing was.
    const [room, whole] = await table.evaluate((node) => [node.parentElement.clientHeight, node.offsetHeight])
    assert.ok(room >= Math.min(whole, 340), `${await chart.getAttribute('data-note-chart')}: ${room} px for a table of ${whole}`)
    assert.ok(await table.locator('tbody tr').count() > 0)
    assert.equal(await table.locator('thead th').count(), await table.locator('tbody tr').first().locator('th, td').count())
    assert.equal(await scrollsSideways(page), false, 'a table pushes the page wider')
    assert.ok(Math.abs((await chart.boundingBox()).y - top) < 2, 'the page jumped')
    await button.click()
    await soon(async () => assert.equal(await table.count(), 0))
  }
}

/**
 * What a reader can change, by its own keys: the next choice draws another
 * picture and fills the table with other numbers, a scale says where it stands
 * and has a way back, and the chart stays as tall as it was, wherever the
 * control stands.
 */
export async function assertControls(page) {
  for (const chart of await page.locator('[data-note-chart]:has([data-chart-control])').all()) {
    const id = await chart.getAttribute('data-note-chart')
    const kind = await chart.locator('[data-chart-control]').getAttribute('data-chart-control')
    const input = chart.locator(kind === 'pick' ? 'input[type="radio"]:checked' : 'input[type="range"]')
    const at = () => input.evaluate((node) => (node.type === 'radio' ? node.nextSibling.textContent : node.value))
    // Tag by tag, with the attributes in order: one that went and came back stands last in the markup, and the drawing is the same.
    const drawing = () => chart.locator('[data-plot] svg').evaluate((svg) => [...svg.querySelectorAll('*')].map((node) => `${node.tagName} ${[...node.attributes].map(({ name, value }) => `${name}="${value}"`).sort().join(' ')} ${node.childElementCount ? '' : node.textContent}`).join('\n'))
    const table = async () => {
      const button = tableButton(chart)
      await button.click()
      const text = await chart.getByRole('table').innerText()
      await button.click()
      return text
    }
    await input.scrollIntoViewIfNeeded()
    // The drawing in depth takes a moment to come, and has a legend of its own.
    await page.waitForTimeout(300)
    const before = { at: await at(), drawing: await drawing(), table: await table(), height: (await chart.boundingBox()).height }
    await input.focus()
    await page.keyboard.press('ArrowRight')
    await soon(async () => assert.notEqual(await at(), before.at, `${id}: the arrow key changes nothing`))
    if (kind === 'slide') await page.keyboard.press('PageUp')
    await soon(async () => assert.notEqual(await drawing(), before.drawing, `${id}: the drawing does not follow`))
    assert.notEqual(await table(), before.table, `${id}: the table does not follow`)
    assert.equal((await chart.boundingBox()).height, before.height, `${id}: the page jumped`)
    assert.equal(await scrollsSideways(page), false, id)
    if (kind === 'slide') {
      assert.ok((await chart.locator('[data-says]').innerText()).trim() && await input.getAttribute('aria-valuetext'), `${id}: nothing says where it stands`)
      const back = chart.locator('[data-chart-control] button')
      await back.focus()
      await page.keyboard.press('Enter')
      assert.equal(await back.getAttribute('aria-disabled'), 'true')
      assert.equal(await back.evaluate((node) => node === document.activeElement), true, `${id}: whoever presses the way back loses the place on the page`)
    } else {
      await input.focus()
      await page.keyboard.press('ArrowLeft')
    }
    await soon(async () => assert.deepEqual([await at(), await drawing()], [before.at, before.drawing], `${id}: no way back`))
    // Place by place, not only at the next one: a sentence of one line more would move the whole page below it.
    const heights = await chart.evaluate(async (figure) => {
      const rest = () => new Promise((done) => { setTimeout(done) })
      const seen = []
      const look = async (name) => { await rest(); seen.push([name, Math.round(figure.getBoundingClientRect().height)]) }
      const scale = figure.querySelector('input[type="range"]')
      if (scale) {
        const { value: start } = scale
        // React hears of a change only if the value is set past its own setter.
        const put = (value) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(scale, value); scale.dispatchEvent(new Event('input', { bubbles: true })) }
        for (let value = Number(scale.min); value <= Number(scale.max); value += 1) { put(value); await look(value) }
        put(start)
      } else {
        const options = [...figure.querySelectorAll('input[type="radio"]')]
        const start = options.find((option) => option.checked)
        for (const option of [...options, start]) { option.click(); await look(option.nextSibling.textContent) }
      }
      await rest()
      return seen
    })
    assert.ok(heights.length > 1 && heights.every(([, height]) => height === heights[0][1]), `${id}: the page moves with the control: ${JSON.stringify(heights)}`)
  }
}
