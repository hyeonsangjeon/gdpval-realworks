// The page "Errors" as a reader meets it: every square, bar and cell has the place,
// the length, the colour and the number that the published runs give it, the choice
// of a model and the keyboard work, the long texts are one click away, and all of it
// can be read on a phone and a desktop.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { expected, listed, month, percent, tasksIn } from './errors-page-expected.mjs'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const read = async (path) => JSON.parse(await readFile(new URL(`../../dist/generated/${path}`, import.meta.url), 'utf8'))
const file = await read('errors.json')
const { reports } = await read('reports-index.json')
const { seen, full, small, oldest, all, count, reasonsIn, parts, sectors, repeated, inDetail, mostFrequent, sum } = expected(file)
const commands = full.filter(({ mode }) => mode === 'codex_foundry')
const drawn = [...commands, ...full.filter((run) => !commands.includes(run)), ...small]
const fillOf = (failure) => (failure === null || failure === undefined || failure.reason === 'none' ? 'none' : `var(--why-${failure.reason})`)
/** The link to the texts of the AI as a screen reader says it, at every width. */
const LINK = /^Read the AI analysis of this run ?: exp025$/
const plain = (text) => text.replaceAll('\u00a0', ' ').replaceAll('\u2060', '').replace(/\s+/g, ' ').trim()
/** Two places or lengths of a drawing that a reader cannot tell apart. */
const same = (one, other, words, room = 1.5) => assert.ok(Math.abs(one - other) <= room, `${words}: ${one.toFixed(1)} instead of ${other.toFixed(1)}`)

/** The rows of a drawing with the box, the fill and the shape of each of their rectangles, and with their texts. A line around a rectangle belongs to its box. */
const drawingOf = (rows) => rows.evaluateAll((groups) => groups.map((group) => ({
  data: { ...group.dataset },
  rects: [...group.querySelectorAll('rect')].map((rect) => {
    const { left, right, top, bottom } = rect.getBoundingClientRect()
    const look = getComputedStyle(rect)
    const line = look.stroke === 'none' ? 0 : parseFloat(look.strokeWidth) / 2
    return { left: left - line, right: right + line, top: top - line, bottom: bottom + line, width: right - left + 2 * line, fill: rect.getAttribute('fill') ?? 'none', strength: rect.getAttribute('fill-opacity') ?? '1', line: line > 0, shape: rect.closest('[data-square]')?.dataset.square, parts: rect.parentNode.matches('[data-square]') ? rect.parentNode.children.length : 1 }
  }),
  texts: [...group.querySelectorAll('text')].map((text) => { const { left, right, top, bottom } = text.getBoundingClientRect(); return { said: [...text.childNodes].filter((node) => node.nodeName !== 'title').map((node) => node.textContent).join(''), whole: text.querySelector('title')?.textContent, left, right, top, bottom } }),
})))
/** What the box says about every mark of a drawing, read with the keys, from the first mark to the last. */
const boxesOf = (card) => card.locator('[data-plot]').evaluate(async (plot) => {
  const said = []
  const press = async (key) => { plot.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); await new Promise((done) => { setTimeout(done) }); return plot.querySelector('[role="status"]').textContent }
  await press('Escape')
  for (let now = await press('Home'), last = null; now !== last && said.length < 5000; last = now, now = await press('ArrowRight')) said.push(now)
  await press('Escape')
  return said
})
/** The words that stand in a drawing beside its rows, with their places. */
const wordsIn = (card) => card.locator('[data-plot] svg > text').evaluateAll((texts) => texts.map((text) => { const { left, right, top } = text.getBoundingClientRect(); return { said: text.textContent, left, right, middle: (left + right) / 2, top } }))
/** Squares are read like words: each one stands to the right of the one before it, or in the next line. */
const inLines = (rects, words) => rects.forEach(({ left, top }, at) => { if (at) assert.ok(top > rects[at - 1].top + 5 || (Math.abs(top - rects[at - 1].top) < 1 && left > rects[at - 1].left + 5), `${words}: square ${at + 1} comes after the one before it`) })
/** No mark of a row lies on the words of that row. */
const apart = ({ rects, texts }, words) => rects.forEach((rect) => texts.forEach((text) => assert.ok(rect.right < text.left + 1 || rect.left > text.right - 1 || rect.bottom < text.top + 2 || rect.top > text.bottom - 2, `${words}: a mark lies on "${text.said}"`)))
/** The table under "Show the numbers", its head first. */
const numbersOf = async (card) => (await card.locator('[data-numbers] tr').evaluateAll((rows) => rows.map((row) => [...row.cells].map((cell) => cell.textContent)))).map((row) => row.map(plain))

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const open = async ({ search = '?tab=errors', theme = 'light', width = 1440, asked = [], written } = {}) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    if (written) await context.route('**/generated/errors.json*', (route) => route.fulfill({ json: written }))
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.on('request', (request) => asked.push(request.url()))
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await page.goto(`${base}/${search}`)
    await card(page, 'Why did tasks not finish?').waitFor()
    return page
  }
  const card = (page, name) => page.getByRole('region', { name, exact: true })

  try {
    const asked = []
    const page = await open({ asked })
    await page.waitForLoadState('networkidle')
    assert.ok(asked.some((url) => url.includes('errors.json')) && !asked.some((url) => url.includes('reports-index')), 'the page needs its own small file and not the index of all reports')
    assert.equal(await page.getByLabel('Dashboard data generation time').count(), 0)
    const lost = full.map(({ failures }) => failures.length)
    assert.ok(plain(await page.locator('main header').innerText()).includes(`In each of the ${full.length} full runs, ${Math.min(...lost)} to ${Math.max(...lost)} of them ended without an answer.`))

    // 1. One row for each run, newest first, with a square for each task without an answer in the colour of its reason. A small test also shows the others.
    const why = card(page, 'Why did tasks not finish?')
    const checkRuns = async (place, titles) => {
      const rows = await drawingOf(place.locator('[data-run]'))
      assert.deepEqual(rows.map(({ data }) => data.run), drawn.map(({ run }) => run))
      for (const [index, { data, rects, texts }] of rows.entries()) {
        const { run, model, date, tasks, failures } = drawn[index]
        assert.equal(failures.length, reports.find(({ short_id }) => short_id === run).summary.error_count, `${run}: the report says another number`)
        assert.equal(Number(data.failed), failures.length, run)
        assert.deepEqual(rects.map(({ fill }) => fill), Array.from({ length: tasks === file.full ? failures.length : tasks }, (_, at) => fillOf(failures[at])), `${run}: the colours of the squares`)
        // "Something else" and a failure without a reason have a shape of their own, and no other square has one.
        assert.deepEqual(rects.map(({ shape, parts: drawnParts }) => [shape, drawnParts > 1]), rects.map((_, at) => [failures[at]?.reason ?? 'finished', ['other', 'none'].includes(failures[at]?.reason)]), `${run}: the shapes of the squares`)
        assert.deepEqual(texts.map(({ said }) => plain(said)), [model, run, `${month(date)} ${date.slice(0, 4)}`, `${failures.length} of ${tasks}, ${percent(failures.length, tasks)}`])
        if (index) assert.ok(texts[0].top > rows[index - 1].texts[0].top, `${run} stands under the row before it`)
        inLines(rects, run)
        apart(rows[index], run)
      }
      // The title of a group of runs stands above the first of them and under the group before it.
      const groups = [commands, full.filter((run) => !commands.includes(run)), small]
      const above = await wordsIn(place)
      assert.deepEqual(above.map(({ said }) => said), titles.filter((_, at) => groups[at].length))
      groups.filter((runs) => runs.length).forEach(([{ run }], at) => { const first = rows.findIndex(({ data }) => data.run === run); assert.ok(above[at].top < rows[first].texts[0].top && (!first || above[at].top > rows[first - 1].texts[0].top), `"${above[at].said}" stands above ${run}`) })
      return rows
    }
    const rows = await checkRuns(why, ['All 220 tasks, worked with commands (the Codex tool)', 'All 220 tasks, wrote a Python program that was then run', 'Small tests, hollow squares for the tasks that finished'])
    rows.forEach(({ data, rects }) => assert.ok(rects.every(({ top }) => Math.abs(top - rects[0].top) < 1), `${data.run}: all squares stand in one line`))
    // The lines for 10, 20 and 30 of 100: a tenth of a full run is 22 squares.
    const longest = rows.filter((_, index) => drawn[index].tasks === file.full).reduce((most, row) => (row.rects.length > most.rects.length ? row : most)).rects
    const pitch = longest[1].left - longest[0].left
    const lines = await why.locator('[data-plot] svg > g:not([data-run])').evaluateAll((groups) => groups.map((group) => [group.querySelector('text').textContent, group.querySelector('line').getBoundingClientRect().left]))
    assert.deepEqual(lines.map(([said]) => said), ['10%', '20%', '30%'])
    lines.forEach(([said, x], at) => same(x, longest[0].left + ((at + 1) * file.full / 10) * pitch - 1, `the line at ${said}`))
    // The key: every colour with its name, how many tasks it stands for, and a bar of that length.
    const inKey = reasonsIn([...full, ...small].flatMap(({ failures }) => failures)).map((reason) => ({ ...reason, tasks: count(all, reason.id) }))
    const keyOf = (place) => place.locator('[data-key] [data-reason]').evaluateAll((nodes) => nodes.map((node) => ({ id: node.dataset.reason, fill: node.querySelector('rect').getAttribute('fill') ?? 'none', said: node.innerText.replace(/\s+/g, ' ').trim(), bar: node.querySelector('span[style]')?.getBoundingClientRect().width })))
    const key = await keyOf(why)
    assert.deepEqual(key.map(({ id, fill, said }) => [id, fill, said]), inKey.map(({ id, name, tasks }) => [id, fillOf({ reason: id }), `${name} ${tasks}`]))
    const most = Math.max(...inKey.map(({ tasks }) => tasks))
    key.forEach(({ id, bar }, at) => same(bar, (inKey[at].tasks / most) * Math.max(...key.map((one) => one.bar)), `the bar of ${id} in the key`))
    assert.ok((await why.innerText()).includes(`The ${full.length} full runs together: ${all.length} times without an answer`))
    const readByUs = full.filter((run) => run.read).map(({ run }) => run)
    assert.ok(plain(await why.innerText()).includes(readByUs.length ? `For ${listed(readByUs)}, we read the cause out of the record ourselves.` : 'The colour is the reason that the run recorded. '))

    // 2. The box of every square names the task, the run and the reason. The pointer and the keyboard read the same.
    const says = ({ run }) => ({ name, job, id, said }) => `${name}. ${job}, task ${id}. ${run}: ${said}`
    assert.deepEqual((await boxesOf(why)).sort(), drawn.flatMap((run) => run.failures.map(says(run))).sort())
    const drawing = why.locator('[data-plot]')
    const square = await why.locator('[data-run="exp035"] rect').first().boundingBox()
    await page.mouse.move(square.x + square.width / 2, square.y + square.height / 2)
    await drawing.locator('[data-tip]').filter({ hasText: /^Too many requests.+, task [0-9a-f]{8}\. exp035: too many requests$/s }).waitFor()
    // The same task gets a frame in all other runs that did not finish it.
    const [{ id: frequent }] = repeated
    const having = drawn.filter(({ failures }) => failures.some(({ id }) => id === frequent))
    const one = await why.locator(`[data-run="${having[0].run}"] rect`).nth(having[0].failures.findIndex(({ id }) => id === frequent)).boundingBox()
    await page.mouse.move(one.x + one.width / 2, one.y + one.height / 2)
    await drawing.locator('[data-tip]').filter({ hasText: `task ${frequent}. ${having[0].run}: ` }).waitFor()
    assert.equal(await drawing.locator('[data-same]').count(), having.length - 1, `the frames for ${frequent}`)
    await page.mouse.move(0, 0)
    await drawing.focus()
    await page.keyboard.press('ArrowDown')
    await drawing.getByRole('status').filter({ hasText: `. ${drawn.filter(({ failures }) => failures.length)[1].run}: ` }).waitFor({ state: 'attached' })

    // 3. What became of the tasks: a bar is all tasks of the run, each part as long as its share, and the tries are counted over all rounds.
    const again = card(page, 'Did trying again help?')
    const checkTries = async (place, words) => {
      const bars = await drawingOf(place.locator('[data-again]'))
      assert.deepEqual(bars.map(({ data }) => data.again), full.map(({ run }) => run))
      assert.deepEqual((await wordsIn(place)).map(({ said }) => said), words)
      const [left, right] = [bars[0].rects[0].left, bars[0].rects.at(-1).right]
      const room = await place.locator('[data-plot]').evaluate((plot) => { const { left: from, right: to } = plot.getBoundingClientRect(); return { from, to } })
      assert.ok(left - room.from < 150 && room.to - right < 70, 'a bar fills the room between the name of its run and the last column')
      for (const [index, { data, rects, texts }] of bars.entries()) {
        const run = full[index]
        const own = parts(run)
        assert.equal(sum(own.map(({ tasks }) => tasks)), file.full, run.run)
        assert.equal(data.parts, own.map(({ id, tasks }) => `${id} ${tasks}`).join(', '))
        assert.deepEqual(rects.map(({ fill, strength, line }) => [fill, strength !== '1', line]), own.map(({ fill, soft }) => [fill, soft === true, soft === true]), `${run.run}: the colours of the parts`)
        same(rects[0].left, left, `${run.run}: the start of the bar`, 0.5)
        same(rects.at(-1).right, right, `${run.run}: the end of the bar`, 0.5)
        // One or two tasks get three pixels, so that they can be seen. The longest part gives them.
        const given = sum(own.map(({ tasks }) => Math.max(0, 4 - (tasks / file.full) * (right - left))))
        const widest = Math.max(...own.map(({ tasks }) => tasks))
        rects.forEach(({ left: from, width }, at) => {
          assert.ok(width >= 2.9, `${run.run}: ${own[at].id} can be seen`)
          if (at) assert.ok(from >= rects[at - 1].right, `${run.run}: ${own[at].id} begins after the part before it`)
          const share = (own[at].tasks / file.full) * (right - left)
          if (share >= 4) same(width, share, `${run.run}: the length of ${own[at].id}`, own[at].tasks === widest ? 1.5 + given : 1.5)
        })
        assert.deepEqual(texts.map(({ said }) => said), [run.model, run.run, run.again ? `${run.again.finished} of ${run.again.tasks}` : '–'])
        apart(bars[index], run.run)
      }
    }
    await checkTries(again, ['220 tasks', 'then finished'])
    assert.deepEqual(await boxesOf(again), full.flatMap((run) => parts(run).map(({ name, tasks }) => `${tasksIn(tasks)}, ${percent(tasks, run.tasks)}. ${name}. ${run.run}, ${run.model}`)))
    const meanings = await again.locator('ul').first().locator('li').evaluateAll((nodes) => nodes.map((node) => { const rect = node.querySelector('rect'); return [node.textContent, rect.getAttribute('fill'), (rect.getAttribute('fill-opacity') ?? '1') !== '1'] }))
    const wanted = new Map(full.flatMap(parts).map(({ name, fill, soft }) => [name === 'Finished' ? 'Finished at once' : name, [fill, soft === true]]))
    assert.deepEqual(new Map(meanings.map(([name, ...look]) => [name, look])), wanted)
    const refused = full.filter(({ own }) => own > 0)
    if (refused.length) assert.ok(plain(await again.innerText()).includes(`In ${listed(refused.map(({ run }) => run))} a task was also tried again when its answer failed the model's own check. ${listed(refused.map(({ own }) => own))} answers still failed it at the end. This page counts them as finished, because an answer is there. Only the last column leaves them out: with them it would say ${listed(refused.map(({ own, again: { tasks, finished } }) => `${own + finished} of the ${tasks}`))}.`))
    // Another run tried some of the tasks again, or a run left some of its tasks alone: how many.
    const tries = await page.getByTestId('errors-cross-run-retry').locator('li').allInnerTexts()
    const alone = ({ own, failures, again: count }) => failures.length + own - (count.tasks - count.finished)
    const told = full.filter((run) => run.again && (run.again.where || alone(run) > 0))
    assert.equal(tries.length, told.length)
    told.forEach((run, at) => {
      const { before, tasks, where } = run.again
      if (where) assert.ok(tries[at].startsWith(`${run.run}: ${before} tasks did not finish at first. ${tasks} of them w`) && tries[at].includes(where.join(' and ')) && (before === tasks || tries[at].endsWith(` ${before - tasks} were not tried again.`) || before - tasks === 1), tries[at])
      else assert.equal(tries[at], `${run.run}: ${alone(run)} of the ${run.failures.length} tasks that did not finish ${alone(run) === 1 ? 'was' : 'were'} not tried again.`)
    })

    // 4. The kinds of work, over all full runs and then over those of one model: the bars are as long as the shares.
    const kinds = card(page, 'In which kinds of work?')
    const checkKinds = async (runs, words) => {
      const should = sectors(runs)
      const shown = await drawingOf(kinds.locator('[data-sector]'))
      assert.deepEqual(shown.map(({ data }) => [data.sector, Number(data.lost), Number(data.base)]), should.map(({ name, base: out, failures }) => [name, failures.length, out]), words)
      const share = ({ failures, base: out }) => failures.length / out
      const length = ({ rects }) => (rects.length ? rects.at(-1).right - rects[0].left : 0)
      shown.forEach((bar, at) => {
        const { name, base: out, failures, reasons } = should[at]
        assert.deepEqual(bar.rects.map(({ fill }) => fill), reasons.map(({ id }) => fillOf({ reason: id })), `${words}, ${name}: the colours`)
        same(length(bar), (share(should[at]) / share(should[0])) * length(shown[0]), `${words}, ${name}: the length of the bar`)
        bar.rects.forEach(({ width }, part) => same(width, (reasons[part].tasks / failures.length) * length(bar), `${words}, ${name}: the part ${reasons[part].id}`))
        assert.deepEqual(bar.texts.map(({ said }) => plain(said)), [name, `${percent(failures.length, out)} ${failures.length} of ${out}`])
      })
      assert.ok(length(shown[0]) > 200, `${words}: the longest bar fills its room`)
      const together = reasonsIn(runs.flatMap(({ failures }) => failures))
      assert.deepEqual((await keyOf(kinds)).map(({ fill, said }) => [fill, said]), together.map(({ id, name, tasks }) => [fillOf({ reason: id }), `${name} ${tasks}`]), words)
      assert.deepEqual(await boxesOf(kinds), should.flatMap(({ name, reasons }) => reasons.map((reason) => `${reason.name}. ${tasksIn(reason.tasks)} in ${name}`)), words)
      assert.deepEqual(await numbersOf(kinds), [
        ['Kind of work', 'Not finished', 'Out of', 'Share', ...together.map(({ name }) => name)],
        ...should.map(({ name, base: out, failures }) => [name, `${failures.length}`, `${out}`, percent(failures.length, out), ...together.map(({ id }) => `${count(failures, id)}`)]),
      ], words)
    }
    await checkKinds(full, 'all models')
    const [[, usual], retail] = [file.sectors.find(([name]) => name !== 'Retail'), file.sectors.find(([name]) => name === 'Retail')[1]]
    assert.ok(plain(await kinds.innerText()).includes(`A full run has ${usual} tasks of each kind, and ${retail} in Retail.`))
    const choice = kinds.getByLabel('Runs of')
    const models = [...new Set(full.map(({ model }) => model))]
    assert.equal(await choice.locator('option').count(), models.length + 1)
    for (const model of models) {
      await choice.selectOption(model)
      const own = full.filter((run) => run.model === model)
      await kinds.getByText(own.length === 1 ? 'in one full run' : `in ${own.length} full runs`).waitFor()
      if (own.some(({ failures }) => failures.length)) await checkKinds(own, model)
    }

    // 5. The tasks that fail again and again: a square for each full run under its number, and all of them in the table.
    const often = card(page, 'Which tasks fail again and again?')
    const least = Math.ceil(full.length / 4)
    const top = repeated.filter(({ times }) => times >= least)
    const checkGrid = async (place, of) => {
      const grid = await drawingOf(place.locator('[data-repeated]'))
      assert.deepEqual(grid.map(({ data }) => [data.repeated, Number(data.times)]), top.map(({ id, times }) => [id, times]))
      grid.forEach(({ rects, texts }, at) => {
        const { id, job, places, times } = top[at]
        assert.deepEqual(rects.map(({ fill }) => fill), places.map(fillOf), `${id}: the colours of the squares`)
        inLines(rects, id)
        apart(grid[at], id)
        rects.forEach((rect, column) => same(rect.left, grid[0].rects[column].left, `${id}: square ${column + 1}`, 0.5))
        assert.deepEqual([texts[0].whole ?? texts[0].said, texts[1].said, texts[2].said], [job, id, `${times}${of}`])
        if (texts[0].whole) assert.ok(job.length > (of ? 55 : 38) && job.startsWith(texts[0].said.replace(/…$/, '')), `${job} is cut although there is room`)
      })
      return grid
    }
    const grid = await checkGrid(often, ` of ${full.length}`)
    // Above each column stands its run, and above the first run of a month the month, with room between two of them.
    const above = await wordsIn(often)
    const overColumn = ({ said, middle }, column) => { const { left, right } = grid[0].rects[column]; same(middle, (left + right) / 2, `${said} above its column`) }
    const numbers = above.filter(({ said }) => /^\d/.test(said))
    assert.deepEqual(numbers.map(({ said }) => `exp${said}`), oldest.map(({ run }) => run))
    numbers.forEach(overColumn)
    const firsts = oldest.flatMap(({ date }, column) => (column && month(date) === month(oldest[column - 1].date) ? [] : [[month(date), column]]))
    const months = above.filter(({ said }) => /^[A-Z][a-z]{2}$/.test(said))
    assert.deepEqual(months.map(({ said }) => said), firsts.map(([name]) => name))
    months.forEach((one, at) => { overColumn(one, firsts[at][1]); if (at) assert.ok(one.left - months[at - 1].right > 0.5, `${months[at - 1].said} and ${one.said} touch`) })
    assert.deepEqual((await keyOf(often)).map(({ fill, said }) => [fill, said]), reasonsIn(top.flatMap(({ places }) => places.filter(Boolean))).map(({ id, name, tasks }) => [fillOf({ reason: id }), `${name} ${tasks}`]))
    assert.deepEqual((await boxesOf(often)).sort(), top.flatMap(({ job, id, places }) => places.flatMap((one, column) => (one ? [`${one.name}. ${job}, task ${id}. ${oldest[column].run}, ${oldest[column].model}: ${one.said}`] : []))).sort())
    const oftenSaid = plain(await often.innerText())
    assert.ok(oftenSaid.includes(`The ${top.length} tasks that ended without an answer in ${least} or more of the ${full.length} full runs`), oftenSaid)
    assert.ok(oftenSaid.includes(`${repeated.length} of the ${file.full} tasks ended without an answer in at least one full run, ${repeated.filter(({ times }) => times === 1).length} of them in only one.`), oftenSaid)
    const withCommands = oldest.filter((run) => commands.includes(run))
    const squaresOfThem = sum(top.map(({ places }) => places.filter((one, column) => one && withCommands.includes(oldest[column])).length))
    assert.ok(!withCommands.length || oftenSaid.includes(`${listed(withCommands.map(({ run }) => run))}, which worked with commands, ${withCommands.length === 1 ? 'has' : 'have'} ${squaresOfThem || 'none'} of the coloured squares above.`), oftenSaid)

    // 6. "Show the numbers" gives the same numbers as the drawings. The one of the sectors was read above, for every model.
    const together = reasonsIn([...full, ...small].flatMap(({ failures }) => failures))
    assert.deepEqual(await numbersOf(why), [
      ['Run', ...together.map(({ name }) => name), 'All', 'In more detail'],
      ...[...full, ...small].map(({ run, model, tasks, failures }) => [`${run}, ${model}`, ...together.map(({ id }) => `${count(failures, id)}`), `${failures.length} of ${tasks}`, inDetail(failures)]),
    ])
    assert.deepEqual(await numbersOf(again), [
      ['Run', 'At once', 'After another try', 'Failed own check', 'Not finished', 'Tried again', 'Then finished'],
      ...full.map((run) => { const own = new Map(parts(run).map(({ id, tasks }) => [id, tasks])); return [`${run.run}, ${run.model}`, ...['atOnce', 'after', 'own', 'lost'].map((id) => own.get(id) ?? 0), run.again?.tasks ?? '–', run.again?.finished ?? '–'].map(String) }),
    ])
    assert.deepEqual(await numbersOf(often), [
      ['Job', 'Task', 'Kind of work', 'Runs without an answer', 'Which runs (exp), oldest first'],
      ...repeated.map(({ job, id, sector, times, places }) => [job, id, sector, `${times} of ${full.length}`, oldest.filter((_, column) => places[column]).map(({ run }) => run.replace('exp', '')).join(', ')]),
    ])

    // 7. A line for each run, with the way to its page, where the texts of the AI stand. After the button a keyboard goes on in the first new line.
    const table = card(page, 'Run by run')
    const absent = table.getByTestId('no-report')
    const { runs: without, lost: leaving, tasks: left } = file.withoutReport
    assert.equal(await absent.innerText(), `${without} runs are not on this page, because this site has their scores but no report of them. ${leaving} of them left ${left} tasks without an answer. See the judged runs`)
    assert.match(await absent.getByRole('link').getAttribute('href'), /\?tab=runs&judged=1$/)
    assert.equal((await table.locator('p').first().innerText()).includes('A dash: there is no count of tries for this run.'), seen.some((run) => !run.again), 'a dash is explained where there is one, and only there')
    assert.equal(await table.locator('[data-row]').count(), 5)
    await table.getByRole('button', { name: `Show all ${seen.length} runs` }).focus()
    await page.keyboard.press('Enter')
    assert.deepEqual(await page.evaluate(() => [document.activeElement.tagName, document.activeElement.closest('[data-row]')?.dataset.row]), ['A', seen[5].run])
    const cells = await table.locator('[data-row]').evaluateAll((nodes) => nodes.map((node) => [...node.cells].slice(1, -1).map((cell) => cell.innerText)))
    assert.deepEqual(cells.map((row) => row.map(plain)), seen.map(({ date, tasks, failures, again: tries }) => [`${Number(date.slice(8))} ${month(date)} ${date.slice(0, 4)}`, `${tasks}`, `${tasks - failures.length}`, `${failures.length}`, `${tries?.tasks ?? '–'}`, mostFrequent(failures)]))
    assert.deepEqual((await table.locator('[data-row] th').allInnerTexts()).map(plain), seen.map(({ run, model }) => `${model} ${run}`))
    const written = new Set(reports.filter(({ narrative }) => narrative?.failure_patterns || narrative?.recommendations).map(({ short_id }) => short_id))
    const links = await table.locator('[data-row] a').evaluateAll((nodes) => nodes.map((node) => [node.textContent, node.getAttribute('href').replace(/^.*(?=\/experiments\/)/, '')]))
    const link = ({ run }) => (written.has(run) ? [`Read the AI analysis of this run: ${run}`, `/experiments/${run}#ai-text`] : [`Open the page of this run: ${run}`, `/experiments/${run}`])
    // Each line has the link twice, once for a phone.
    assert.deepEqual(links, seen.flatMap((run) => [link(run), link(run)]))
    // On the way back the rows are still open and the chosen model is still chosen.
    await choice.selectOption(models[0])
    await table.locator('[data-row="exp025"]').getByRole('link', { name: LINK }).click()
    await page.waitForURL(/\/experiments\/exp025#ai-text$/)
    await page.goBack()
    await table.locator('[data-row="exp025"]').waitFor()
    assert.equal(await table.locator('[data-row]').count(), seen.length, 'the rows are still open on the way back')
    assert.equal(await choice.inputValue(), models[0], 'the model is still chosen on the way back')
    await kinds.getByText(`in ${full.filter(({ model }) => model === models[0]).length === 1 ? 'one full run' : `${full.filter(({ model }) => model === models[0]).length} full runs`}`).waitFor()

    // 8. The page is three to four screens long, and starts with its charts.
    await page.reload()
    await card(page, 'Run by run').waitFor()
    await page.waitForLoadState('networkidle')
    const [height, first] = await page.evaluate(() => [document.documentElement.scrollHeight, document.querySelector('[data-plot]').getBoundingClientRect().top + window.scrollY])
    assert.ok(height < 3600 && first < 600, `the page is ${height} pixels high and its first chart starts at ${first}`)
    await page.context().close()

    // 9. With ?debug=1 the runs that the site leaves out are there too, one of them without any failure.
    const hidden = await open({ search: '?tab=errors&debug=1' })
    assert.equal(await hidden.locator('[data-run]').count(), file.runs.length)
    await hidden.context().close()

    // 10. A phone gets drawings of its own: the same squares and bars in the same order, and in words what a desktop has in columns.
    const phone = await open({ width: 390 })
    await phone.getByRole('button', { name: /^Show all/ }).click()
    await checkRuns(card(phone, 'Why did tasks not finish?'), ['Full runs, worked with commands', 'Full runs, wrote a Python program', 'Small tests, hollow: finished'])
    // A finger has no pointer: the note says what it can do, and a tap opens the box.
    const squares = card(phone, 'Why did tasks not finish?')
    assert.ok((await squares.innerText()).includes('Point at a square, or tap it, to see the task'))
    await squares.locator('[data-run="exp035"] rect').first().click()
    await squares.locator('[data-tip]').filter({ hasText: /^Too many requests/ }).waitFor()
    await checkTries(card(phone, 'Did trying again help?'), ['finished of those tried again'])
    await checkGrid(card(phone, 'Which tasks fail again and again?'), '')
    const ends = await wordsIn(card(phone, 'Which tasks fail again and again?'))
    assert.deepEqual(ends.map(({ said }) => said), [oldest[0], oldest.at(-1)].map(({ run, date }) => `${run}, ${month(date)}`))
    assert.ok(ends[0].right < ends[1].left, 'the first run on the left, the last on the right')
    const said = (await card(phone, 'Run by run').locator('[data-row] th').allInnerTexts()).map(plain)
    seen.forEach(({ run, model, date, tasks, failures, again: count }, at) => {
      const [link] = links[2 * at]
      assert.equal(said[at].replace(' : ', ': '), `${model} ${run} ${Number(date.slice(8))} ${month(date)} ${date.slice(0, 4)} ${failures.length} of ${tasks} tasks not finished${count ? `, ${count.tasks} tried again` : ''}.${failures.length ? ` Most frequent: ${mostFrequent(failures)}.` : ''} ${link}`)
    })
    await phone.context().close()

    // 11. It can be read at every size, in both themes, with everything unfolded, and a table under a drawing stays in the width of its card on a tablet.
    const wrong = (await Promise.all([[320, 'dark', ''], [360, 'light', '&debug=1'], [390, 'dark', ''], [768, 'light', '&debug=1'], [1024, 'dark', ''], [1440, 'light', ''], [1440, 'dark', '&debug=1']].map(async ([width, theme, more]) => {
      const sized = await open({ search: `?tab=errors${more}`, width, theme })
      await sized.waitForLoadState('networkidle')
      await sized.evaluate(() => document.fonts.ready)
      await sized.getByRole('button', { name: /^Show all \d+ runs$/ }).click()
      await sized.locator('main details').evaluateAll((folds) => folds.forEach((fold) => { fold.open = true }))
      await sized.waitForTimeout(500)
      const found = await sized.evaluate(lookAtPage)
      const at = `${width}, ${theme}`
      assert.equal(found.dark, theme === 'dark', at)
      assert.doesNotMatch(await sized.locator('main').innerText(), /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]|NaN|undefined|Infinity/, at)
      const [wide, room] = await card(sized, 'Which tasks fail again and again?').locator('[data-numbers]').evaluate((box) => [box.querySelector('table').offsetWidth, box.clientWidth])
      if (width >= 768) assert.ok(wide <= room, `${at}: the table of the tasks is ${wide} wide in ${room}`)
      assert.equal(await sized.getByRole('link', { name: LINK }).count(), 1, `${at}: the whole name of the link`)
      // Whether a part of a bar has room for the shape of its reason: parts of one width have one look.
      const looks = new Map()
      for (const { shape, width: wide, parts: drawnParts } of (await drawingOf(card(sized, 'In which kinds of work?').locator('[data-sector]'))).flatMap(({ rects }) => rects)) {
        if (shape !== 'other' && shape !== 'none') continue
        const key = `${shape}, ${wide.toFixed(1)} wide`
        assert.equal(drawnParts, looks.get(key) ?? drawnParts, `${at}: a part of a bar (${key}) has two looks`)
        looks.set(key, drawnParts)
      }
      const turned = await sized.locator('[data-row] a:visible').evaluateAll((nodes) => nodes.filter((node) => node.offsetHeight > 32).length)
      assert.equal(turned, 0, `${at}: a link in the table of the runs takes more than one line`)
      await sized.context().close()
      return [...(found.sideways > 0 ? [`${at}: ${found.sideways} pixels too wide`] : []), ...['small', 'out', 'over', 'faint'].flatMap((kind) => found[kind].map((words) => `${at}: ${kind}: ${words}`))]
    }))).flat()
    assert.equal(wrong.length, 0, `\n${wrong.join('\n')}`)

    // 12. Without its file the page says so, and with small tests alone it draws those. Nothing else breaks.
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await context.route('**/generated/errors.json*', (route) => route.fulfill({ status: 404, body: '' }))
    const missing = await context.newPage()
    await missing.goto(`${base}/?tab=errors`)
    await missing.getByRole('alert').filter({ hasText: 'The page could not be loaded (the server answered 404).' }).waitFor()
    await context.close()
    const only = await open({ written: { ...file, runs: file.runs.filter(({ tasks }) => tasks !== file.full) } })
    assert.deepEqual(await only.locator('[data-run]').evaluateAll((nodes) => nodes.map((node) => node.dataset.run)), small.map(({ run }) => run))
    assert.doesNotMatch(await only.locator('main').innerText(), /NaN|undefined|Infinity|0 full runs/)
    await only.context().close()

    // 13. A run may write a word that nobody has given a plain name, or no reason at all. The page shows both, each with a shape of its own.
    // One made-up failure of each kind, whatever the published runs hold: a failure of theirs without a reason gets another one here.
    const strange = structuredClone(file)
    const at = (id) => strange.reasons.findIndex((reason) => reason.id === id)
    strange.words = strange.words.map(([said, reason]) => (reason === at('none') ? ['the content filter', at('filter')] : [said, reason]))
    strange.words.push(['quota frozen', at('other')], ['no reason recorded', at('none')])
    const latest = strange.runs.find(({ run, failed }) => full.some((one) => one.run === run) && failed.length > 1)
    latest.failed[0][1] = strange.words.length - 2
    latest.failed[1][1] = strange.words.length - 1
    for (const width of [390, 1440]) {
      const odd = await open({ written: strange, width })
      const own = card(odd, 'Why did tasks not finish?')
      const [{ rects }] = await drawingOf(own.locator(`[data-run="${latest.run}"]`))
      assert.deepEqual(rects.slice(-2).map(({ shape, parts: drawnParts }) => [shape, drawnParts]), [['other', 2], ['none', 2]], `${width}: ${JSON.stringify(rects.map(({ shape }) => shape))}`)
      assert.ok(rects.every(({ width: wide }) => Math.abs(wide - rects[0].width) < 0.6), `${width}: all squares are equally large`)
      assert.ok((await keyOf(own)).some(({ said }) => said === 'No reason recorded 1'))
      const boxes = await boxesOf(own)
      assert.equal(boxes.filter((said) => said.startsWith('Something else.') && said.endsWith(`${latest.run}: quota frozen`)).length, 1)
      assert.equal(boxes.filter((said) => said.startsWith('No reason recorded.') && said.endsWith(`${latest.run}: no reason recorded`)).length, 1)
      const bars = await drawingOf(card(odd, 'In which kinds of work?').locator('[data-sector]'))
      assert.equal(bars.flatMap(({ rects: some }) => some).filter(({ shape, width: wide }) => shape === 'none' && wide >= 1.4).length, 1, `${width}: a part of a bar for it`)
      const found = await odd.evaluate(lookAtPage)
      assert.deepEqual([found.sideways <= 0, found.over, found.faint], [true, [], []], `${width}: with a new word`)
      await odd.context().close()
    }

    assert.deepEqual(errors, [])
    console.log(`errors page: ${seen.length} runs, ${sum(seen.map(({ failures }) => failures.length))} squares, every bar, box and cell, and 7 sizes checked`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
