// The first screen as a reader meets it: what is drawn is what the published
// grades say, every page has an address, and all of it fits and can be read on a
// small phone and a desktop, in both themes.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { transform } from 'esbuild'
import { preview } from 'vite'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const file = JSON.parse(await readFile(new URL('../../dist/generated/results.json', import.meta.url), 'utf8'))
const load = async (name) => import(`data:text/javascript;base64,${Buffer.from((await transform(await readFile(new URL(`../../src/components/${name}.ts`, import.meta.url), 'utf8'), { loader: 'ts', format: 'esm' })).code).toString('base64')}`)
const [{ chanceGaps }, { readResults }] = await Promise.all(['grade/readGrade', 'results/readResults'].map(load))
const newest = file.pair.runs.map((index) => file.runs[index].model)
const TWO = `The same task, by ${newest[1]} and ${newest[0]}`
const APART = `How far apart are ${newest[1]} and ${newest[0]}?`

async function main() {
  // The browser first: if there is none, nothing is left running that would keep this from ending.
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const open = async ({ theme = 'light', width = 1280 } = {}, path = '/') => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await page.goto(`${base}${path}`)
    return page
  }
  const ready = (page) => page.getByTestId('full-run').first().waitFor()

  try {
    // 1. What is drawn is what the file says.
    const page = await open()
    await ready(page)
    assert.equal(await page.getByRole('dialog').count(), 0)
    assert.equal(await page.getByText('Got it').count(), 0, 'a window opened by itself over the first screen')
    const rows = page.getByTestId('full-run')
    assert.equal(await rows.count(), file.runs.length)
    for (const [index, run] of file.runs.entries()) {
      const row = rows.nth(index)
      assert.equal(await row.locator('[data-dot]').count(), run.judged, `${run.run}: dots`)
      const text = await row.innerText()
      for (const part of [run.model, run.run, run.average.toFixed(1), run.all.toFixed(1), `of ${run.counted} tasks`, 'of all 220']) assert.ok(text.includes(part), `${run.run} does not say "${part}": ${text}`)
      assert.ok(decodeURIComponent(await row.getByRole('link').getAttribute('href')).endsWith(`/grades/${run.grade}`), run.run)
    }
    const squares = await page.locator('[data-square]').evaluateAll((nodes) => nodes.map((node) => node.dataset.square))
    assert.equal(squares.length, file.runs.length * 220)
    for (const state of ['judged', 'zero', 'none']) assert.equal(squares.filter((one) => one === state).length, file.runs.reduce((sum, run) => sum + run[state], 0), state)
    assert.equal(await page.locator('[data-shade]').count(), file.shared.sectors.length * file.runs.length)
    const dots = page.getByRole('region', { name: TWO }).locator('[data-dot]')
    assert.equal(await dots.count(), file.pair.tasks)
    assert.equal(await dots.evaluateAll((nodes) => nodes.filter((node) => node.dataset.dot === 'marked').length), file.pair.marked.length)
    // The colours in the key are the dots that are drawn.
    const key = await page.getByRole('region', { name: TWO }).locator('li').allInnerTexts()
    const drawn = await dots.evaluateAll((nodes) => ['other', 'one', 'same'].map((who) => nodes.filter((node) => node.dataset.dot === who).length))
    assert.deepEqual(key.map((words) => Number(words.match(/: (\d+)$/)?.[1])), drawn)
    assert.deepEqual(await page.locator('[data-bar]').evaluateAll((nodes) => nodes.map((node) => Number(node.dataset.bar))), file.pair.spread.map(({ tasks }) => tasks))
    assert.equal(await page.locator('[data-lost]').count(), file.runs.reduce((sum, run) => sum + run.zero + run.none, 0))

    // 1b. And every mark stands where its number says, in the colour of its own model.
    const own = (name) => `var(--model-${name.replaceAll('.', '-')},`
    const [across, up] = newest
    for (const [index, run] of file.runs.entries()) {
      const row = rows.nth(index)
      const text = (await row.innerText()).replace(/\s+/g, ' ')
      assert.ok(text.includes(`Published average ${run.average.toFixed(1)} of ${run.counted} tasks`), `${run.run}: the published average`)
      assert.ok(text.includes(`Missing scores as 0 ${run.all.toFixed(1)} of all 220`), `${run.run}: the average over all`)
      const drawn = await row.locator('[data-plot] > svg').evaluate((svg) => ({ width: svg.viewBox.baseVal.width, line: Number(svg.querySelector('line.stroke-dash-heading').getAttribute('x1')), dots: [...svg.querySelectorAll('[data-dot]')].map((dot) => ['cx', 'r', 'fill'].map((name) => dot.getAttribute(name))) }))
      const radius = Number(drawn.dots[0][1])
      const at = (score) => radius + (score / 100) * (drawn.width - 2 * radius)
      assert.ok(Math.abs(drawn.line - at(run.average)) < 0.1, `${run.run}: the line of the average`)
      const scores = file.tasks.filter((task) => task[4][index] === 'j').map((task) => task[3][index]).sort((a, b) => a - b)
      drawn.dots.map(([cx]) => Number(cx)).sort((a, b) => a - b).forEach((cx, place) => assert.ok(Math.abs(cx - at(scores[place])) <= radius + 0.3, `${run.run}: dot ${place}`))
      assert.ok(drawn.dots.every(([, , fill]) => fill.startsWith(own(run.model))), `${run.run}: the colour of the dots`)
      const full = await page.locator(`[data-plot][aria-label^="The tasks of ${run.model}."] [data-square="judged"]`).evaluateAll((nodes) => nodes.map((node) => [node.getAttribute('y'), Number(node.getAttribute('fill-opacity')), node.getAttribute('fill')]))
      full.forEach(([y, much, fill], place) => assert.ok(fill.startsWith(own(run.model)) && (!place || full[place - 1][0] !== y || full[place - 1][1] >= much), `${run.run}: square ${place}`))
    }
    // The crosses are drawn last, on top of the dots.
    const crossed = (task) => Number(file.pair.marked.includes(task[0]))
    const pairs = [...file.tasks].sort((a, b) => crossed(a) - crossed(b)).map((task) => file.pair.runs.map((index) => task[3][index])).filter((pair) => !pair.includes(null))
    const scatter = await dots.evaluateAll((nodes) => { const lines = [...nodes[0].closest('svg').querySelectorAll('g > line')].map((line) => ['x1', 'x2', 'y1', 'y2'].map((name) => Number(line.getAttribute(name)))); return { left: lines[0][0], right: lines[8][0], floor: lines[1][2], top: lines[9][2], dots: nodes.map((node) => { const dot = node.querySelector('circle'); return dot && ['cx', 'cy', 'fill'].map((name) => dot.getAttribute(name)) }) } })
    scatter.dots.forEach((dot, place) => {
      if (!dot) return
      const [x, y] = pairs[place]
      assert.ok(Math.abs(Number(dot[0]) - (scatter.left + (x / 100) * (scatter.right - scatter.left))) < 0.5 && Math.abs(Number(dot[1]) - (scatter.floor - (y / 100) * (scatter.floor - scatter.top))) < 0.5, `dot ${place} of the two models`)
      if (Math.abs(x - y) > 5.01) assert.ok(dot[2].startsWith(own(y > x ? up : across)), `the colour of dot ${place}`)
    })
    const bars = await page.locator('[data-bar]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('fill')))
    file.pair.spread.forEach(({ from, to }, place) => assert.ok(from === -5 ? !bars[place].includes('--model-') : bars[place].startsWith(own(to <= -5 ? across : up)), `the colour of the bar from ${from}`))
    assert.deepEqual(await page.locator('[data-shade]').allInnerTexts(), file.shared.sectors.flatMap(({ averages }) => averages.map((average) => average.toFixed(0))))
    const why = await page.getByRole('region', { name: 'Why do some tasks have no judged score?' }).locator('table').first().locator('tbody tr').evaluateAll((lines) => lines.slice(0, -1).map((line) => [line.cells[0].firstChild.textContent, ...[...line.cells].slice(1).map((cell) => cell.querySelectorAll('[data-lost]').length)]))
    // The one reason whose name says nothing has its closer causes below it.
    const other = [...new Set(file.runs.flatMap((run) => run.reasons.find(({ id }) => id === 'other')?.what.map(({ name }) => name) ?? []))]
    if (other.length) assert.equal(await page.getByRole('rowheader', { name: /^Something else/ }).first().innerText(), `Something else\n${other.join(', ')}`)
    assert.deepEqual(why, [...file.reasons].sort((a, b) => Number(a.zero) - Number(b.zero)).map(({ id, name }) => [name, ...file.runs.map((run) => run.reasons.find((reason) => reason.id === id)?.tasks ?? 0)]).filter(([, ...counts]) => counts.some(Boolean)))

    // 2. It says what a reader has to know before comparing.
    const words = await page.locator('main').innerText()
    // Not that they did all of them: gpt-5.4 finished 150.
    assert.ok(words.includes(` AI models worked on all ${file.tasks.length} tasks of GDPval, and an AI judge scored their files.`))
    for (const said of [/This is not a ranking\./, /This comparison does not say which model is better\./, /a mistake of our own grader: the files fitted the task/, /Our grader is the program that picks the files and hands them to the judge\./]) assert.match(words, said)
    // The gaps that chance allows are those of the runs on the page, and not of two of them.
    const [apart, between] = Object.values(chanceGaps(readResults(file).tasks, file.runs.length)).map((ends) => `about ${[...new Set(ends.map((end) => end.toFixed(0)))].join(' to ')}`)
    assert.ok(words.includes(`By chance alone two kinds of work of one model can lie ${apart} points apart, and two models in one kind of work ${between}.`), `${apart}, ${between}`)
    // The gap holds tasks that the judge did not read for both, and the page says how many.
    const { runs: [first, second], marked, without } = file.pair
    const unread = file.tasks.filter(([id, , , scores]) => scores[first] !== null && scores[second] !== null && !marked.includes(id)).map(([, , , , states]) => [states[first], states[second]].filter((state) => state === 'z').length)
    for (const [zeros, whom] of [[2, 'for both, because the judge read neither answer'], [1, 'for one of them, because the judge did not read that answer']]) {
      const some = unread.filter((count) => count === zeros).length
      assert.equal(words.includes(` of the ${without.tasks} ${some === 1 ? 'counts' : 'count'} as 0 ${whom}.`), some > 0, whom)
      if (some) assert.ok(words.includes(`${some} of the ${without.tasks} `), whom)
    }
    // Any other two models can be set side by side on the page of a grading.
    if (file.runs.length > 2) {
      assert.match(await page.getByRole('region', { name: APART }).innerText(), /\. To set two other models side by side, open the grading of one and choose the other under "Compare with"\.$/m)
      assert.ok((await page.getByRole('link', { name: 'the grading of one' }).getAttribute('href')).endsWith(`/grades/${file.runs[second].grade}`))
    }
    if (file.runs.some(({ model, judge }) => model === judge)) assert.match(words, /marked its own work too/)
    // Two runs without a crossed answer have no word on crosses.
    assert.equal(/so do not compare (them|it)/.test(words), file.pair.marked.length > 0)
    // A model without a judged run over all tasks is named, with the way to its runs. Together they may cover all tasks, so the page does not say that only some were judged.
    const waiting = page.getByTestId('waiting')
    assert.equal(await waiting.count(), file.waiting.length ? 1 : 0)
    for (const model of file.waiting) assert.ok((await waiting.innerText()).includes(model), model)
    if (file.waiting.length === 1) {
      assert.equal((await waiting.innerText()).trim(), `${file.waiting[0]} has no judged run over all tasks yet. Its smaller runs are in the list of runs.`)
      assert.ok((await waiting.getByRole('link').getAttribute('href')).endsWith(`/?tab=runs&model=${file.waiting[0]}`))
    }
    // One word for the kind of work and one for the score on the whole page.
    assert.doesNotMatch(words, /\bsectors?\b/i)
    // The first card leads to the last one, and the way back leads up again.
    const pointer = page.getByRole('link', { name: 'the last card' })
    await pointer.scrollIntoViewIfNeeded()
    const from = await page.evaluate(() => window.scrollY)
    await pointer.click()
    await page.waitForFunction(() => { const { top } = document.querySelector('#apart').getBoundingClientRect(); return top >= 0 && top < innerHeight / 2 })
    await page.goBack()
    await page.waitForFunction((place) => Math.abs(window.scrollY - place) < 40, from)
    assert.doesNotMatch(words, /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/)
    await page.getByText('What differs').click()
    const differs = await page.locator('main').innerText()
    assert.match(differs, /By our own mistake it lay where/)
    assert.match(differs, /Our grader also changed between the runs/)
    for (const run of file.runs) assert.ok(differs.includes(run.again ? `${run.again} tasks, ${run.why}` : 'None'), `${run.run}: tried again`)

    // 3. The numbers of every drawing are one click away, and the keyboard reads a drawing too.
    for (const summary of await page.locator('summary', { hasText: 'Show the numbers' }).all()) await summary.click()
    assert.equal(await page.getByRole('region', { name: /^The numbers:/ }).count(), 6)
    const counted = await page.getByRole('region', { name: 'The numbers: All 220 tasks, one square each' }).locator('tbody tr').evaluateAll((lines) => lines.slice(0, -1).map((line) => [...line.cells].slice(1).map((cell) => Number(cell.innerText))))
    file.runs.forEach((run, index) => assert.equal(counted.reduce((sum, line) => sum + line[index], 0), run.judged, `${run.run}: the numbers under the squares`))
    const drawing = page.getByRole('region', { name: APART }).locator('[data-plot]')
    await drawing.focus()
    await page.keyboard.press('ArrowRight')
    await drawing.getByRole('status').filter({ hasText: /^\d+ tasks?\. .+ points higher$/ }).waitFor({ state: 'attached' })

    // 4. Every page has an address, and the browser's way back works.
    for (const [name, search, seen] of [['Runs', '?tab=runs', 'Each row is one run'], ['Errors', '?tab=errors', 'Tasks that ended without an answer'], ['Grading', '?tab=grading', 'How the answers were judged']]) {
      const link = page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name, exact: true })
      await link.click()
      await page.getByText(seen).first().waitFor()
      assert.equal(new URL(page.url()).search, search)
      assert.equal(await link.getAttribute('aria-current'), 'page')
    }
    await page.goBack()
    await page.getByText('Tasks that ended without an answer').first().waitFor()
    const hidden = await open({}, '/?tab=runs&debug=1')
    for (const id of ['', 'runs', 'errors', 'grading']) await hidden.locator(`header nav a[href$="?${id && `tab=${id}&`}debug=1"]`).waitFor()
    await hidden.context().close()
    await page.getByRole('link', { name: 'Results', exact: true }).click()
    await ready(page)
    assert.equal(new URL(page.url()).search, '')
    await page.getByRole('button', { name: 'How to read this' }).click()
    await page.getByRole('heading', { name: 'How to read this dashboard' }).waitFor()
    await page.keyboard.press('Escape')
    await page.context().close()

    // 5. It fits, and no word is smaller than 12 pixels.
    await Promise.all([[320, 'light'], [390, 'dark'], [768, 'light'], [1280, 'dark'], [1440, 'light']].map(async ([width, theme]) => {
      const sized = await open({ width, theme })
      await ready(sized)
      await sized.waitForLoadState('networkidle')
      await sized.evaluate(() => document.fonts.ready)
      const at = `${width}, ${theme}`
      const found = await sized.evaluate(lookAtPage)
      assert.equal(found.dark, theme === 'dark', at)
      assert.ok(found.sideways <= 0, `${at}: the page is ${found.sideways} pixels too wide`)
      for (const kind of ['small', 'out', 'over', 'faint']) assert.deepEqual(found[kind], [], `${at}: ${kind}`)
      await sized.context().close()
    }))

    // 6. Without its data the page says so, and the other pages still work.
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const lost = await context.newPage()
    await lost.route('**/generated/results.json', (route) => route.fulfill({ status: 503, body: '' }))
    await lost.goto(`${base}/`)
    await lost.getByRole('alert').filter({ hasText: 'The results could not be loaded' }).waitFor()
    await lost.getByRole('link', { name: 'Runs', exact: true }).click()
    await lost.getByText('Each row is one run').waitFor()
    await context.close()

    assert.deepEqual(errors, [])
    console.log(`first screen: ${file.runs.length} runs, ${newest.join(' and ')} side by side`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
