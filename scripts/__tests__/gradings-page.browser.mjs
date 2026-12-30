// The page "Grading" as a reader meets it: every dot, box, bar and row stands where the
// built file puts it and says what the file says, the search and the keyboard work, the
// tab does not load the large index of the gradings, a file of next week is drawn too,
// and all of it can be read on a phone and a desktop in both themes.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const file = JSON.parse(await readFile(new URL('../../dist/generated/judging.json', import.meta.url), 'utf8'))
const open = file.gradings.filter(({ why }) => !why)
const hidden = file.gradings.filter(({ why }) => why)
const full = open.filter(({ tasks }) => tasks === file.all)
const small = open.filter((one) => !full.includes(one))
const ids = (gradings) => gradings.map(({ grade }) => grade)

// What a reader should see, worked out from the file here and not with the code of the page.
const add = (list, of = (one) => one) => list.reduce((sum, one) => sum + of(one), 0)
const middle = (list) => { const sorted = [...list].sort((a, b) => a - b); const half = sorted.length >> 1; return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2 }
const mean = (list) => add(list) / list.length
const written = (value) => value.toLocaleString('en-US')
const one = (value) => String(Number(value.toFixed(1)))
const some = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`
const months = (date, month) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month }).replace('Sept', 'Sep')
const long = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' })
const daysOf = ({ from, date }) => (date ? `${from === date ? '' : `${from.slice(0, 7) === date.slice(0, 7) ? Number(from.slice(8)) : months(from, 'short')} to `}${months(date, 'short')} ${date.slice(0, 4)}` : '–')
const judgeOf = ({ judge, model }) => `by ${judge === model ? `itself (${judge})` : judge}`
const plain = (text) => text.replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim()
const near = (value, other, words, room = 1.5) => assert.ok(Math.abs(value - other) <= room, `${words}: ${value.toFixed(2)} instead of ${other.toFixed(2)}`)
const TITLES = ['What does a score of 80 look like?', 'How long is a checklist?', 'What happens when the same answers are judged again?', 'How often does a line get another mark?', 'What do the answers of experts score?']

/** Rows of dots with their scale and their upright line, in the numbers of the drawing. */
const rowsOf = (card) => card.locator('[data-plot] svg').evaluate((svg) => [...svg.querySelectorAll('[data-row]')].map((row) => {
  const at = (node, name) => Number(node.getAttribute(name))
  const scale = [...row.querySelectorAll('line:not([data-line])')].map((line) => at(line, 'x1'))
  return {
    from: scale[0], to: scale.at(-1), line: at(row.querySelector('[data-line]'), 'x1'),
    dots: [...row.querySelectorAll('[data-dot]')].map((dot) => ({ x: at(dot, 'cx'), y: at(dot, 'cy'), r: at(dot, 'r') })),
    texts: [...row.querySelectorAll('text')].map((text) => text.textContent),
  }
}))
/** What the box says about every mark of a drawing, read with the keys from the first mark to the last, where the ring stops. */
const boxesOf = (card) => card.locator('[data-plot]').evaluate(async (plot) => {
  const said = []
  const press = async (key) => { plot.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); await new Promise((done) => { setTimeout(done) }); const ring = plot.querySelector('[data-ring]'); return [ring && ['x', 'y', 'cx', 'cy'].map((name) => ring.getAttribute(name)).join(), plot.querySelector('[role="status"]').textContent] }
  await press('Escape')
  for (let now = await press('Home'), last = [null]; now[0] !== last[0] && said.length < 5000; last = now, now = await press('ArrowRight')) said.push(now[1])
  await press('Escape')
  return said
})
/** The table under "Show the numbers", its head first. */
const numbersOf = async (card) => (await card.locator('[data-numbers] tr').evaluateAll((rows) => rows.map((row) => [...row.cells].map((cell) => cell.textContent)))).map((row) => row.map(plain))

/** Every dot stands at its value, inside its row, and none on another one. */
function checkRows(rows, wanted, most, words) {
  assert.equal(rows.length, wanted.length, words)
  rows.forEach(({ from, to, line, dots }, index) => {
    const { values, at, name } = wanted[index]
    const x = (value) => from + (value / most) * (to - from)
    assert.equal(dots.length, values.length, `${words}, ${name}: one dot for each`)
    near(line, x(at), `${words}, ${name}: the upright line`, 0.5)
    ;[...values].sort((a, b) => a - b).forEach((value, dot) => near(dots[dot].x, x(value), `${words}, ${name}, ${value}`, dots[dot].r + 0.6))
    dots.forEach((dot, first) => assert.ok(dots.slice(first + 1).every((other) => Math.hypot(dot.x - other.x, dot.y - other.y) >= 2 * dot.r - 0.01), `${words}, ${name}: two dots lie on each other`))
  })
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const visit = async (path = '/?tab=grading', { theme = 'light', width = 1440, asked = [], other } = {}) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    if (other) await context.route('**/generated/judging.json*', (route) => route.fulfill({ json: other }))
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.on('request', (request) => asked.push(request.url()))
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await page.goto(`${base}${path}`)
    await page.locator('[data-grading]').first().waitFor()
    return page
  }
  const card = (page, name) => page.getByRole('region', { name, exact: true })
  const listed = (page) => page.locator('[data-grading]').evaluateAll((rows) => rows.map((row) => row.dataset.grading))

  try {
    // 1. The page answers its three questions in this order, from its own small file.
    const asked = []
    const page = await visit(undefined, { asked })
    await page.waitForLoadState('networkidle')
    assert.ok(asked.some((url) => url.includes('judging.json')) && !asked.some((url) => /grades-index|\/grades\//.test(url)), 'the page needs its own small file, and not the index of all gradings')
    assert.deepEqual((await page.locator('main h2, main h3').allInnerTexts()).map(plain), ['How the answers were judged', 'How one task is judged', ...TITLES.slice(0, 2), 'How far can you trust a score?', ...TITLES.slice(2), 'What these scores cannot tell you', 'All gradings'])
    const scores = file.experts.scores.map(([, score]) => score)
    assert.ok(plain(await page.locator('main header').innerText()).includes(`the answers of experts to ${scores.length} of these tasks got ${mean(scores).toFixed(1)} on average.`))
    const said = await page.locator('main').innerText()
    assert.doesNotMatch(said, /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u2014!]|NaN|null|undefined|Infinity/)
    // The words that readers did not understand, and every word that would make the list a ranking.
    assert.doesNotMatch(said, /pass rate|denominator|sub-judge|precheck|self-qa|rubric|\bbest\b|\bwinner\b/i)

    // 2. The four steps, each with its number.
    const [read, tasks] = ['read', 'tasks'].map((key) => add(open, (grading) => grading[key]))
    const lines = file.checklists.map((task) => task[3])
    const { met, partly, not, open: without, lines: marks } = file.marks
    const [worth, given] = [0, 1].map((at) => add(file.example.lines, (line) => line[at]))
    assert.deepEqual((await page.locator('[data-step] strong').allInnerTexts()).map(plain), [`${written(read)} of ${written(tasks)}`, `${Math.min(...lines)} to ${Math.max(...lines)}`, `${Math.round((100 * met) / (met + partly + not))} of 100`, `${one(given)} of ${worth}`])
    const steps = plain(await card(page, 'How one task is judged').innerText())
    const own = open.filter(({ judge, model }) => judge === model).length
    if (new Set(open.map(({ judge }) => judge)).size === 1) assert.ok(steps.includes(`The judge of all ${open.length} gradings is ${open[0].judge}. It is also one of the models that did the tasks, so in ${own} of them it marked its own work.`), steps)
    assert.ok(steps.includes(`(${written(without)} of ${written(marks)})`), 'the lines without a mark')

    // 3. One checklist: a box for each line, as wide as its points and filled as far as points were given.
    const answer = card(page, TITLES[0])
    const width = await answer.locator('[data-plot] svg').evaluate((svg) => svg.viewBox.baseVal.width)
    const kinds = [['Met', (all, got) => got === all], ['Partly met', (all, got) => got > 0 && got < all], ['Not met', (all, got) => got === 0]].map(([name, fits]) => ({ name, lines: file.example.lines.filter(([all, got]) => fits(all, got)) }))
    const unit = width / Math.max(...kinds.map((kind) => add(kind.lines, ([all]) => all)))
    for (const kind of kinds) {
      const group = answer.locator(`[data-mark="${kind.name}"]`)
      const boxes = await group.locator('g').evaluateAll((nodes) => nodes.map((node) => [...node.querySelectorAll('rect')].map((rect) => Number(rect.getAttribute('width')))))
      assert.equal(boxes.length, kind.lines.length, kind.name)
      const sorted = [...kind.lines].sort((a, b) => b[0] - a[0] || b[1] - a[1])
      boxes.forEach(([whole, filled = 0], at) => { near(whole + 2, sorted[at][0] * unit, `${kind.name}: box ${at + 1} is as wide as its points`, 0.1); near(filled / whole, sorted[at][1] / sorted[at][0], `${kind.name}: box ${at + 1} is filled as far as points were given`, 0.01) })
      assert.deepEqual((await group.locator('text').allTextContents()).map(plain), [`${kind.name}: ${some(kind.lines.length, 'line')}`, `${one(add(kind.lines, ([, got]) => got))} of ${some(add(kind.lines, ([all]) => all), 'point')}`])
    }
    assert.ok((await answer.locator('[data-plot] svg').innerHTML()).includes(`${one(given)} of ${worth} points make a score of ${file.example.score.toFixed(1)}`))
    assert.deepEqual((await boxesOf(answer)).sort(), kinds.flatMap(({ name, lines: list }) => list.map(([all, got]) => `Worth ${some(all, 'point')}, ${got === all ? 'all' : got ? one(got) : 'none'} given. A line that was ${name.toLowerCase()}`)).sort())

    // 4. The checklists and the answers of the experts, by kind of work.
    const taskOf = new Map(file.checklists.map((task) => [task[0], task]))
    const bySector = (list, valueOf) => file.sectors.map((name, sector) => { const values = list.filter(([id]) => taskOf.get(id)[1] === sector).map(valueOf); return { name, values, at: middle(values) } })
    const lengths = bySector(file.checklists, (task) => task[3])
    const experts = bySector(file.experts.scores, ([, score]) => score)
    for (const [title, wanted, most, word] of [[TITLES[1], lengths, 140, 'task'], [TITLES[4], experts, 100, 'answer']]) {
      const rows = await rowsOf(card(page, title))
      checkRows(rows, wanted, most, title)
      assert.deepEqual(rows.map(({ texts }) => texts), wanted.map(({ name, values }) => [name, some(values.length, word)]))
    }
    const saidOf = (id) => `${taskOf.get(id)[2]}, task ${id}`
    assert.deepEqual((await boxesOf(card(page, TITLES[1]))).sort(), file.checklists.map(([id, , , count, points]) => `${count} lines, ${points} points. ${saidOf(id)}`).sort())
    assert.deepEqual((await boxesOf(card(page, TITLES[4]))).sort(), file.experts.scores.map(([id, score]) => `${score.toFixed(1)}. ${saidOf(id)}`).sort())

    // 5. The same answers in every grading that they had. The one in hand is ringed in all the other rows.
    const again = card(page, TITLES[2])
    const { gradings, answers } = file.again
    const sixRows = await rowsOf(again)
    checkRows(sixRows, gradings.map(({ day, average }, at) => ({ name: day, values: answers.map((scores) => scores[at + 1]), at: average })), 100, TITLES[2])
    sixRows.forEach(({ texts }, at) => {
      const { day, judge, changed, average } = gradings[at]
      const by = at ? Math.round(average - gradings[at - 1].average) : null
      assert.deepEqual([texts[0], texts.slice(1, -2).join(' '), ...texts.slice(-2)], [`${long(day)}, ${judge}`, changed, average.toFixed(1), by === null ? 'on average' : by ? `${Math.abs(by)} ${by > 0 ? 'more' : 'less'}` : 'the same'])
    })
    const spoken = await boxesOf(again)
    assert.deepEqual(spoken.toSorted(), gradings.flatMap(({ day }, at) => answers.map((all) => `${all[at + 1].toFixed(1)}. ${saidOf(all[0])}, judged on ${long(day)}`)).toSorted())
    const plot = again.locator('[data-plot]')
    const speaks = () => plot.getByRole('status').textContent()
    await plot.focus()
    await page.keyboard.press('Home')
    for (let step = 0; step < 90; step += 1) await page.keyboard.press('ArrowRight')
    for (const { day } of gradings) {
      assert.ok((await speaks()).endsWith(`judged on ${long(day)}`), `${day}: the arrow keys go down from row to row`)
      assert.equal(await plot.locator('[data-same]').count(), gradings.length - 1, `${day}: the same answer in the other rows`)
      await page.keyboard.press('ArrowDown')
    }
    const row = sixRows[2]
    const pointed = row.dots[60]
    const box = await plot.locator('svg').boundingBox()
    await page.mouse.move(box.x + pointed.x, box.y + pointed.y)
    const [value, name] = await plot.locator('[data-tip] > div').allInnerTexts()
    const task = /task ([0-9a-f]{8}), judged on 4 June$/.exec(name)[1]
    assert.equal(value, answers.find(([id]) => id === task)[3].toFixed(1))
    const rings = await plot.locator('[data-same]').evaluateAll((nodes) => nodes.map((node) => [Number(node.getAttribute('cx')), Number(node.getAttribute('cy'))]))
    rings.forEach(([x], at) => { const other = at < 2 ? at : at + 1; near(x, sixRows[other].from + (answers.find(([id]) => id === task)[other + 1] / 100) * (sixRows[other].to - sixRows[other].from), `the ring in row ${other + 1}`, pointed.r + 0.6) })
    await page.mouse.move(0, 0)
    // Its average in the list is another one, and the card says why.
    const exp003 = open.find(({ run }) => run === file.again.run)
    assert.ok(plain(await again.innerText()).includes(`In the list below ${exp003.run} has ${exp003.average.toFixed(1)} and not ${gradings.at(-1).average.toFixed(1)}: there, ${exp003.zero} tasks without a file of the right type count as 0.`))

    // One colour for one model, on the whole page. The experts and the checklists are no model.
    const fills = (part) => part.evaluateAll((nodes) => [...new Set(nodes.map((node) => getComputedStyle(node).fill))])
    const chip = (run) => page.locator('[data-grading]', { has: page.getByText(run, { exact: true }) }).locator('span[style*="background"]').first().evaluate((node) => getComputedStyle(node).backgroundColor)
    assert.deepEqual(await fills(again.locator('[data-dot]')), [await chip(file.again.run)])
    assert.deepEqual(await fills(answer.locator('[data-given]')), [await chip(file.example.run)])
    const greys = await fills(card(page, TITLES[3]).locator('[data-bar]'))
    for (const title of [TITLES[1], TITLES[4]]) assert.deepEqual(await fills(card(page, title).locator('[data-dot]')), greys, title)
    for (const { run } of open) assert.ok(!greys.includes(await chip(run)), run)

    // 6. The bars, each with the line of the first one, and the numbers of every card one click away.
    const other = card(page, TITLES[3])
    const bars = await other.locator('[data-pair]').evaluateAll((groups) => groups.map((group) => ({ pair: group.dataset.pair, long: Number(group.querySelector('[data-bar]').getAttribute('width')), from: Number(group.querySelector('[data-bar]').getAttribute('x')), line: group.querySelector('line') && Number(group.querySelector('line').getAttribute('x1')), said: [...group.querySelectorAll('text')].at(-1).textContent })))
    assert.deepEqual(bars.map(({ pair }) => pair).sort(), file.changes.map(({ pair }) => pair).sort())
    const share = (pair) => { const { changed, lines: all } = file.changes.find((change) => change.pair === pair); return (100 * changed) / all }
    bars.forEach((bar, at) => {
      assert.equal(bar.said, share(bar.pair).toFixed(1), bar.pair)
      near(bar.long / bars[0].long, share(bar.pair) / share(bars[0].pair), `${bar.pair}: the length of its bar`, 0.01)
      if (at) near(bar.line, bar.from + bars[0].long, `${bar.pair}: the line of the first bar`, 0.1)
      else assert.equal(bar.line, null)
    })
    for (const summary of await page.locator('summary', { hasText: 'Show the numbers' }).all()) await summary.click()
    const three = (values) => [Math.min(...values), middle(values), Math.max(...values)]
    assert.deepEqual((await numbersOf(answer)).slice(1), [...kinds.map(({ name: kind, lines: list }) => [kind, String(list.length), String(add(list, ([all]) => all)), one(add(list, ([, got]) => got))]), ['Together', String(file.example.lines.length), String(worth), one(given)]])
    assert.deepEqual((await numbersOf(card(page, TITLES[1]))).slice(1).map((cells) => cells.slice(0, 5)), lengths.map(({ name: kind, values }) => [kind, String(values.length), ...three(values).map(one)]))
    assert.deepEqual((await numbersOf(card(page, TITLES[4]))).slice(1), [...experts, { name: 'All', values: scores }].map(({ name: kind, values }) => [kind, String(values.length), ...[...three(values), mean(values)].map((number) => number.toFixed(1))]))
    assert.deepEqual((await numbersOf(again)).slice(1), gradings.map(({ day, judge, changed, average, middle: half, moved }) => [long(day), judge, changed, average.toFixed(1), half.toFixed(1), moved === null ? '–' : String(moved)]))
    assert.deepEqual((await numbersOf(other)).slice(1).map((cells) => cells.slice(1)), bars.map(({ pair }) => file.changes.find((change) => change.pair === pair)).map((change) => [written(change.lines), written(change.changed), share(change.pair).toFixed(1), change.middle.toFixed(1), change.largest.toFixed(1)]))
    // Each day of the table leads to the page of that grading.
    assert.deepEqual(await again.locator('[data-numbers] a').evaluateAll((links) => links.map((link) => decodeURIComponent(link.pathname.split('/grades/')[1]))), ids(gradings))

    // 7. The list has every public grading, the newest first, and each average stands with its base.
    assert.deepEqual(await listed(page), [...ids(full), ...ids(small)])
    assert.deepEqual(await page.locator('[data-group]').evaluateAll((groups) => groups.map((group) => [group.dataset.group, group.querySelectorAll('[data-grading]').length])), [['full', full.length], ['small', small.length]])
    const seen = Object.fromEntries(await page.locator('[data-grading]').evaluateAll((rows) => rows.map((node) => [node.dataset.grading, {
      cells: [...node.children].map((cell) => cell.innerText), links: [...node.querySelectorAll('a')].map((link) => decodeURIComponent(link.pathname.split('/grades/')[1])), notes: [...node.querySelectorAll('[data-note]')].map((note) => [note.dataset.note, note.textContent]),
      parts: [...node.querySelector('[data-parts]').children].map((part) => part.getBoundingClientRect().width / part.parentElement.getBoundingClientRect().width),
    }])))
    const NOTES = { origin: () => 'Origin of the answers not verified', key: (count) => `${count} ${count === 1 ? 'answer holds' : 'answers hold'} content of the answer key`, open: (count, all) => `${count} of ${all} checklist lines have no mark`, part: () => 'Part of a larger run: we conclude nothing from its average alone', picked: () => 'Picked tasks: the average says nothing about the model' }
    for (const grading of open) {
      const { cells, links, notes, parts } = seen[grading.grade]
      const [run, judged, counted, average] = cells.map(plain)
      assert.ok(run.startsWith(`${grading.model} ${grading.run}`) && run.includes(grading.different), `${grading.run}: ${run}`)
      assert.equal(judged, `${daysOf(grading)} ${judgeOf(grading)}`)
      assert.equal(counted, `${grading.read + grading.zero} of ${grading.tasks}${grading.zero ? ` ${grading.zero} of them counted as 0` : ''}`)
      assert.equal(average, `${grading.average.toFixed(1)} over ${some(grading.base, 'task')}`)
      assert.deepEqual(links, [grading.grade], `${grading.run}: one link, to its page`)
      assert.deepEqual(notes, grading.marks.map(([kind, ...numbers]) => [kind, NOTES[kind](...numbers)]), grading.run)
      ;['read', 'zero'].forEach((kind, at) => near(parts[at], grading[kind] / grading.tasks, `${grading.run}: the bar of its tasks`, 0.01))
    }
    const missing = plain(await page.getByTestId('no-score').innerText())
    assert.ok(missing.startsWith(`Of the ${written(tasks)} tasks in these ${open.length} gradings, ${add(open, ({ none }) => none)} have no score, and ${add(open, ({ zero }) => zero)} count as 0 although the judge read no answer, ${exp003.zero} of them in exp003.`), missing)
    assert.ok(plain(await page.getByTestId('not-listed').innerText()).startsWith(`${hidden.length} more gradings are not in this list: `))
    const meanings = plain(await card(page, 'All gradings').locator('dl').innerText())
    assert.match(meanings, /this list is not a ranking/)
    const [least] = open.filter(({ unmarkedAsZero }) => unmarkedAsZero !== undefined).sort((a, b) => b.average - b.unmarkedAsZero - a.average + a.unmarkedAsZero)
    if (least) assert.ok(meanings.includes(`Counted as not met, they would take ${least.run} from ${least.average.toFixed(1)} to ${least.unmarkedAsZero.toFixed(1)}.`), meanings)
    assert.equal(await page.getByRole('link', { name: 'The evidence and its limits' }).getAttribute('href').then((href) => /answer_key_on_runner/.test(href)), true)

    // 8. The head leads to the list, and the keyboard goes on from there. The search and the menu stay in the address.
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.getByRole('button', { name: `all ${open.length} gradings` }).click()
    const heading = page.getByRole('heading', { name: 'All gradings' })
    assert.ok(await heading.evaluate((node) => node === document.activeElement && node.getBoundingClientRect().top >= 0 && node.getBoundingClientRect().top < innerHeight / 2), 'the heading of the list has the focus and is in sight')
    assert.equal(new URL(page.url()).search, '?tab=grading')
    const status = card(page, 'All gradings').getByRole('status')
    assert.equal(await status.innerText(), `${open.length} gradings, newest first.`)
    const search = page.getByLabel('Search the gradings')
    const [, example] = /^Search, such as (\w+)$/.exec(await search.getAttribute('placeholder'))
    await search.fill(example)
    const fits = [...full, ...small].filter(({ different }) => different.includes(example))
    assert.ok(fits.length > 0)
    await status.filter({ hasText: `${fits.length} of ${open.length} gradings shown, newest first.` }).waitFor()
    assert.deepEqual(await listed(page), ids(fits))
    await search.fill('')
    const [{ model }] = small
    const menu = page.getByLabel('Model', { exact: true })
    assert.deepEqual((await menu.locator('option').allInnerTexts()).slice(1).sort(), [...new Set(open.map((grading) => grading.model))].map((each) => `${each} (${open.filter((grading) => grading.model === each).length})`).sort())
    await menu.selectOption(model)
    await page.waitForURL((url) => url.searchParams.get('model') === model && !url.searchParams.has('q'))
    await page.reload()
    await page.locator('[data-grading]').first().waitFor()
    assert.deepEqual(await listed(page), ids([...full, ...small].filter((grading) => grading.model === model)))
    await search.fill('no such words')
    await page.getByText('No grading fits.').waitFor()
    await page.getByRole('button', { name: 'Show all gradings' }).click()
    await page.waitForURL((url) => url.search === '?tab=grading')
    assert.equal((await listed(page)).length, open.length)

    // 9. The rows that the public list leaves out are one click away, each with its reason, and the sentences above do not count them.
    const before = await page.getByTestId('no-score').innerText()
    await page.getByRole('link', { name: 'Show them too' }).click()
    await page.waitForURL((url) => url.searchParams.get('debug') === '1')
    assert.deepEqual(await listed(page), [...ids(full), ...ids(small), ...ids(hidden)])
    const WHY = { composed_part: ({ part }) => `Part of ${part}`, superseded: () => 'Judged again later', legacy: () => 'Judged again later', derived: () => 'The same marks, counted in another way', partial: () => 'A test of our own program', smoke: () => 'A test of our own program', demo: () => 'A made-up example' }
    const reasons = Object.fromEntries(await page.locator('[data-grading]:has([data-why])').evaluateAll((rows) => rows.map((node) => [node.dataset.grading, node.querySelector('[data-why]').textContent])))
    assert.deepEqual(reasons, Object.fromEntries(hidden.map((grading) => [grading.grade, WHY[grading.why](grading)])))
    assert.equal(await page.getByTestId('no-score').innerText(), before, 'a part is not counted a second time beside the result that holds it')
    assert.equal((await page.locator('[data-step] strong').first().innerText()), `${written(read)} of ${written(tasks)}`)
    await page.getByRole('link', { name: 'Hide them again' }).click()
    await page.waitForURL((url) => url.search === '?tab=grading')
    assert.equal((await listed(page)).length, open.length)
    // A row leads to the page of its grading, from the keyboard and from anywhere in the row.
    await page.locator(`[data-grading="${exp003.grade}"] a`).focus()
    await page.keyboard.press('Enter')
    await page.getByTestId('grade-score').waitFor()
    await page.goBack()
    await page.locator(`[data-grading="${exp003.grade}"]`).click({ position: { x: 500, y: 12 } })
    await page.waitForURL(`**/grades/${encodeURIComponent(exp003.grade)}`)
    await page.context().close()

    // 10. It fits, folded and open, in both themes.
    await Promise.all([[360, 'light'], [390, 'dark'], [768, 'light'], [1024, 'dark'], [1440, 'light'], [1440, 'dark']].map(async ([wide, theme]) => {
      const sized = await visit('/?tab=grading&debug=1', { width: wide, theme })
      await sized.waitForLoadState('networkidle')
      await sized.evaluate(() => document.fonts.ready)
      const at = `${wide}, ${theme}`
      for (const state of ['folded', 'open']) {
        if (state === 'open') await sized.evaluate(() => { for (const fold of document.querySelectorAll('main details')) fold.open = true })
        const found = await sized.evaluate(lookAtPage)
        assert.equal(found.dark, theme === 'dark', at)
        assert.ok(found.sideways <= 0, `${at}, ${state}: the page is ${found.sideways} pixels too wide`)
        for (const kind of ['small', 'out', 'over', 'faint']) assert.deepEqual(found[kind], [], `${at}, ${state}: ${kind}`)
      }
      for (const title of TITLES) {
        const drawing = card(sized, title).locator('[data-plot] svg')
        // Neither a line nor a word of a drawing crosses its edge.
        const crossed = await drawing.evaluate((svg) => { const edge = svg.getBoundingClientRect(); return [...svg.querySelectorAll('text, rect, circle, line')].filter((node) => { const { left, right } = node.getBoundingClientRect(); return left < edge.left - 1.5 || right > edge.right + 1.5 }).map((node) => node.textContent || node.nodeName) })
        assert.deepEqual(crossed, [], `${at}: ${title}`)
      }
      checkRows(await rowsOf(card(sized, TITLES[2])), gradings.map(({ day, average }, index) => ({ name: day, values: answers.map((all) => all[index + 1]), at: average })), 100, `${at}: ${TITLES[2]}`)
      // The upright line of the first bar crosses the bars, and no word.
      const struck = await card(sized, TITLES[3]).locator('[data-pair]').evaluateAll((groups) => groups.filter((group) => { const line = group.querySelector('line')?.getBoundingClientRect(); return line && [...group.querySelectorAll('text')].some((text) => { const words = text.getBoundingClientRect(); return line.left < words.right && line.right > words.left && line.top < words.bottom - 3 && line.bottom > words.top + 3 }) }).map((group) => group.dataset.pair))
      assert.deepEqual(struck, [], `${at}: the line of the first bar crosses words`)
      if (wide < 1024) {
        const narrow = Object.fromEntries(await sized.locator('[data-grading]').evaluateAll((rows) => rows.map((node) => [node.dataset.grading, node.innerText])))
        for (const { grade, run, judge, model: of, average, base: over, tasks: all, zero } of file.gradings) {
          const words = `${average.toFixed(1)} over ${over < all ? `${over} of ` : all > 1 ? 'all ' : ''}${some(all, 'task')}${zero ? `, ${zero} of them counted as 0` : ''}${judge === of ? ', judged by itself' : ''}`
          assert.ok(plain(narrow[grade]).endsWith(words), `${at}, ${run}: ${narrow[grade]}`)
        }
      }
      await sized.context().close()
    }))

    // 11. The lists of the weeks to come. A fifth full run without a day and without a line of its own, a second judge, and no example near 80.
    const [first] = full
    const next = structuredClone(file)
    next.gradings.unshift({ ...first, grade: 'exp906_later', run: 'exp906', model: 'gpt-6.2-astra', judge: 'gpt-6.3-astra', from: '', date: '', different: 'The Codex command-line tool.', marks: [], zero: 0, read: 219, none: 1, average: 85.2, base: 219 })
    const folded = next.gradings.find(({ why, tasks: all, judge, model: of }) => !why && all < file.all && judge !== of)
    Object.assign(folded, { why: 'composed_part', part: 'exp906' })
    const together = ['one', 'two', 'three', 'four', 'five', 'six'][new Set(next.gradings.flatMap(({ part }) => part ?? [])).size - 1]
    next.example = null
    await Promise.all([360, 1024, 1440].map(async (wide) => {
      const later = await visit('/?tab=grading&debug=1', { width: wide, other: next })
      await later.waitForLoadState('networkidle')
      const added = plain(await later.locator('[data-group="full"] [data-grading="exp906_later"]').innerText())
      assert.match(added, /^gpt-6\.2-astra exp906 The Codex command-line tool\./)
      assert.match(added, wide < 1024 ? /85\.2 over 219 of 220 tasks, judged by gpt-6\.3-astra/ : /– by gpt-6\.3-astra 219 of 220 85\.2 over 219 tasks/)
      assert.ok(plain(await card(later, 'How one task is judged').innerText()).includes(`${open.length - 1} gradings have gpt-5.6-sol as the judge and 1 has gpt-6.3-astra. In ${own} of them the judge marked the work of its own model.`))
      assert.equal(await card(later, TITLES[0]).count(), 0)
      assert.ok(plain(await later.getByTestId('not-listed').innerText()).includes(`parts of the ${together} results that were put together from several runs`))
      assert.equal(await later.locator('[data-why]', { hasText: 'Part of exp906' }).count(), 1)
      const found = await later.evaluate(lookAtPage)
      assert.ok(found.sideways <= 0)
      for (const kind of ['small', 'out', 'over', 'faint']) assert.deepEqual(found[kind], [], `another list, ${wide}: ${kind}`)
      assert.doesNotMatch(await later.locator('main').innerText(), /NaN|null|undefined|Infinity/)
      await later.context().close()
    }))

    // One full run and one small test, and nothing that is left out.
    const few = { ...structuredClone(file), gradings: [first, { ...small[0], tasks: 1, read: 0, zero: 0, none: 1, average: null, base: 0, marks: [] }].map((grading) => ({ ...grading })) }
    const lone = await visit(undefined, { other: few })
    assert.match(plain(await lone.locator('[data-group="small"]').innerText()), /^Gradings of fewer tasks 1 grading 1 task\. In a small test/)
    assert.match(plain(await lone.locator('[data-group="small"] [data-grading]').innerText()), /No task has a score$/)
    assert.equal(await lone.getByTestId('not-listed').count(), 0)
    assert.doesNotMatch(await lone.locator('main').innerText(), /NaN|null|undefined|Infinity/)
    await lone.context().close()

    // 12. Without its data the page says so, and what does not need it stays.
    const context = await browser.newContext()
    const lost = await context.newPage()
    await lost.route('**/generated/judging.json', (route) => route.fulfill({ status: 503, body: '' }))
    await lost.goto(`${base}/?tab=grading`)
    await lost.getByRole('alert').filter({ hasText: 'The gradings could not be loaded' }).waitFor()
    await lost.getByRole('heading', { name: 'How the answers were judged' }).waitFor()
    await context.close()
    assert.deepEqual(errors, [])
    console.log(`✓ the page of the gradings: ${open.length} rows and ${hidden.length} hidden ones, ${file.checklists.length + scores.length + gradings.length * answers.length} dots, ${file.example.lines.length} boxes, ${bars.length} bars`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
