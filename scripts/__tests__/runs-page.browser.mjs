// The page with every run as a reader meets it: the rows and the drawings say what
// the built file says, sorting and filters stay in the address, every row leads to a
// page, and all of it can be read on a phone and a desktop in both themes.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { answerKeyNote } from '../../src/lib/scoreBasis.js'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const file = JSON.parse(await readFile(new URL('../../dist/generated/runs.json', import.meta.url), 'utf8'))
const open = file.runs.filter(({ hidden }) => !hidden)
const full = open.filter(({ tasks }) => tasks === file.all)
const judged = open.filter(({ score }) => score !== null)
const ids = (runs) => runs.map(({ run }) => run)

// What a reader should see, worked out from the file here and not with the code of the page.
const day = (date, year = true) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) }).replace('Sept', 'Sep')
const daysOf = ({ from, date }) => (from === date ? day(date) : `${from.slice(0, 7) === date.slice(0, 7) ? Number(from.slice(8)) : day(from, from.slice(0, 4) !== date.slice(0, 4))} to ${day(date)}`)
const timeOf = ({ seconds }) => { if (seconds === null) return '–'; if (seconds < 60) return `${seconds} s`; const [large, small, units] = seconds < 3600 ? [Math.floor(seconds / 60), Math.round(seconds % 60), ['min', 's']] : [Math.floor(Math.round(seconds / 60) / 60), Math.round(seconds / 60) % 60, ['h', 'min']]; return `${large} ${units[0]}${small ? ` ${small} ${units[1]}` : ''}` }
const failed = ({ tasks, finished, again }) => tasks - finished + again[2]
const near = (one, other, within) => Math.abs(one - other) <= within

/** Where a chart by date draws a value and a day: read from the lines of its scale and from the marks of its months. */
const readChart = (svg) => {
  const lines = [...svg.querySelectorAll('[data-tick]')].map((line) => ({ tick: Number(line.dataset.tick), y: Number(line.getAttribute('y1')) }))
  const frames = [...svg.querySelectorAll('[data-frame]')].map((one) => { const [left, width] = ['x', 'width'].map((name) => Number(one.getAttribute(name))); return { left, right: left + width } })
  const months = [...svg.querySelectorAll('[data-month]')].map((line) => ({ day: Date.parse(line.dataset.month) / 86_400_000, x: Number(line.getAttribute('x1')) }))
  const dots = [...svg.querySelectorAll('circle[data-dot]')].map((dot) => ({ run: dot.dataset.of, x: Number(dot.getAttribute('cx')), y: Number(dot.getAttribute('cy')), r: Number(dot.getAttribute('r')) }))
  const words = [...svg.querySelectorAll('[data-beside]')].map((one) => { const { x, y, width, height } = one.getBBox(); return { run: one.dataset.beside, said: [...(one.matches('text') ? [one] : one.querySelectorAll('text'))].map((line) => line.textContent), left: x, right: x + width, top: y, bottom: y + height } })
  return { lines, frames, months, dots, words }
}
/** The words beside a dot are those of its run and stand at it, on any side, and the newest run has some. */
function checkWords({ dots, words }, runs, name, saysOf) {
  assert.ok(words.some(({ run }) => run === runs.findLast((one) => saysOf(one))?.run), `${name}: the newest run stands without its number`)
  for (const { run, said, left, right, top, bottom } of words) {
    const dot = dots.find((one) => one.run === run)
    assert.deepEqual(said, saysOf(runs.find((one) => one.run === run)), `${name}: the words beside ${run}`)
    const [across, down] = [Math.max(0, left - dot.x, dot.x - right), Math.max(0, top - dot.y, dot.y - bottom)]
    assert.ok(across <= dot.r + 12 && down <= dot.r + 9, `${name}: the words of ${run} stand ${across.toFixed(1)} beside its dot and ${down.toFixed(1)} above or below it`)
  }
}
/** Every dot stands at its value, near its day, inside a frame, and never left of an earlier run. */
function checkChart({ lines, frames, months, dots, words }, runs, value, name, saysOf) {
  checkWords({ dots, words }, runs, name, saysOf)
  assert.deepEqual(dots.map(({ run }) => run), ids(runs), `${name}: one dot for each run, the first one first`)
  const [low, high] = [lines[0], lines.reduce((top, line) => (line.tick > top.tick ? line : top))]
  assert.ok(high.y < low.y, `${name}: more stands higher`)
  dots.forEach((dot, at) => {
    const run = runs[at]
    const y = low.y + ((value(run) - low.tick) / (high.tick - low.tick)) * (high.y - low.y)
    assert.ok(near(dot.y, y, 1), `${name}, ${run.run}: drawn at ${dot.y}, its value stands at ${y}`)
    const frame = frames.find(({ left, right }) => dot.x >= left && dot.x <= right)
    assert.ok(frame && dot.x - dot.r >= frame.left - 0.1 && dot.x + dot.r <= frame.right + 0.1, `${name}, ${run.run}: its dot crosses the frame`)
    if (at) assert.ok(dot.x >= dots[at - 1].x - 0.01, `${name}: ${run.run} stands left of the earlier ${runs[at - 1].run}`)
    // The place of its day, from two months of the same frame. Dots that would cover each other stand beside it.
    const [one, other] = months.filter(({ x }) => x >= frame.left && x <= frame.right)
    const day = one.x + ((Date.parse(run.date) / 86_400_000 - one.day) / (other.day - one.day)) * (other.x - one.x)
    assert.ok(near(dot.x, day, 6 * dot.r), `${name}, ${run.run}: drawn ${(dot.x - day).toFixed(1)} beside its day`)
  })
}
/** The oldest first, and the run that finished the fewest tasks, the older one of two. */
const byDay = (runs) => [...runs].sort((a, b) => a.date.localeCompare(b.date) || a.run.localeCompare(b.run))
const fewestOf = (runs) => byDay(runs).reduce((least, run) => (run.finished < least.finished ? run : least))
/** What stands beside a dot: the finished tasks, for the first and the last of the busy weeks and every run after them, and the average with its base for a full run. */
const finishedBeside = (runs) => { const fewest = fewestOf(runs); return (run) => [run === fewest ? `${run.run}: ${run.finished}` : String(run.finished)] }
const scoreBeside = (run) => (run.tasks === file.all ? [run.score.toFixed(1), `${run.counted} tasks`] : null)

/** What the box says about every dot of a drawing, read with the keys from the first one to the last. */
const readBoxes = async (plot) => {
  const said = []
  const press = async (key) => { plot.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); await new Promise((done) => { setTimeout(done) }); return plot.querySelector('[role="status"]').textContent }
  for (let now = await press('Home'), last = null; now !== last && said.length < 500; last = now, now = await press('ArrowRight')) said.push(now)
  await press('Escape')
  return said
}

/** The tasks that several runs shared: where a drawing has each score, read from the numbers of its scale. */
const readShared = (svg) => {
  const [zero, hundred] = [0, 100].map((tick) => Number(svg.querySelector(`[data-tick="${tick}"]`).dataset.at))
  const row = (one) => [one.dataset.sameTask, Object.fromEntries([...one.querySelectorAll('[data-dot]')].map((dot) => { const { x, width } = dot.getBBox(); return [dot.dataset.of, { kind: dot.dataset.dot, at: ((x + width / 2 - zero) / (hundred - zero)) * 100, colour: dot.getAttribute('fill') ?? dot.getAttribute('stroke') }] }))]
  return Object.fromEntries([...svg.querySelectorAll('[data-same-task]')].map(row))
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const visit = async (path, { theme = 'light', width = 1280 } = {}) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await page.goto(`${base}${path}`)
    await page.locator('[data-run]').first().waitFor()
    return page
  }
  const listed = (page) => page.locator('[data-run]').evaluateAll((rows) => rows.map((row) => row.dataset.run))
  const card = (page, name) => page.getByRole('region', { name, exact: true })

  try {
    // 1. Every public run has one row, the full runs apart from the others, newest first, and its numbers are those of the file.
    const page = await visit('/?tab=runs')
    assert.deepEqual(await listed(page), [...ids(full), ...ids(open.filter((run) => !full.includes(run)))])
    assert.deepEqual(await page.getByTestId('full-runs').locator('[data-run]').evaluateAll((rows) => rows.map((row) => row.dataset.run)), ids(full))
    const rows = Object.fromEntries(await page.locator('[data-run]').evaluateAll((some) => some.map((row) => [row.dataset.run, {
      said: row.innerText.replace(/\s+/g, ' '),
      cells: [...row.querySelectorAll('[role="cell"]')].map((cell) => cell.innerText.replace(/\s+/g, ' ').trim()),
      bars: [...row.querySelectorAll('[data-bar]')].map((bar) => bar.firstElementChild.getBoundingClientRect().width / bar.getBoundingClientRect().width),
    }])))
    const marked = (run) => answerKeyNote(run.grade?.split('__')[0])?.tasks ?? []
    for (const run of open) {
      const { said, cells, bars } = rows[run.run]
      assert.equal(cells[0], `${daysOf(run)}${run.dayOfJudging ? ', day of the judging' : ''}`, `${run.run}: its days`)
      assert.equal(cells[1], String(run.tasks), `${run.run}: its tasks`)
      assert.ok(cells.at(-1).startsWith(timeOf(run)), `${run.run}: its time is ${timeOf(run)}, and the row says ${cells.at(-1)}`)
      const lengths = [run.finished / run.tasks, ...(run.score === null ? [] : [run.score / 100])]
      assert.ok(bars.length === lengths.length && bars.every((bar, at) => near(bar, lengths[at], 0.02)), `${run.run}: bars of ${bars}, and its numbers are ${lengths}`)
      const parts = [run.model, run.run, run.different, `${run.finished} of ${run.tasks}`]
      if (run.score !== null) parts.push(`${run.score.toFixed(1)} over ${run.counted === run.tasks ? 'all ' : `${run.counted} of `}${run.tasks}`, ...(run.read < run.counted ? [`${run.counted - run.read} of them counted as 0`] : []), ...(run.judge === run.model ? ['judged by itself'] : []), ...(marked(run).length ? [`${marked(run).length} answer${marked(run).length === 1 ? '' : 's'} with content of the answer key`] : []))
      if (run.own !== null) parts.push(`${run.own.toFixed(1)} of 10`)
      if (run.runs) parts.push(`${run.runs} runs added up`)
      if (run.again) parts.push(`${run.again[0]} tried ${run.again[1]} of the ${failed(run)} failed tasks again: ${run.again[2]} finished.`)
      for (const part of parts) assert.ok(said.includes(part), `${run.run} does not say "${part}": ${said}`)
      assert.doesNotMatch(said, /NaN|null|undefined/)
    }
    // The page says how many runs it has, and which ones a reader could look for and not find.
    const composed = ids(open.filter((run) => run.runs)).sort()
    const trials = ids(file.runs.filter((run) => run.hidden && run.page)).sort()
    const absent = page.getByTestId('not-listed')
    assert.match(await page.locator('main').innerText(), new RegExp(`This page has ${open.length} runs of ${new Set(open.map(({ model }) => model)).size} models since February 2026: `))
    assert.deepEqual((await absent.locator('a').allTextContents()), [...trials, ...composed])
    assert.match(await absent.innerText(), /^Not listed: .+, and runs without published results\. The parts of .+ stand in their rows\.$/)
    const words = await page.locator('main').innerText()
    assert.doesNotMatch(words, /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u2014!]/)
    assert.match(words, /exp025 and exp026 also wanted it to pass the model's own check/)
    // It never promises every run, because some have a page of their own and are not in this list.
    assert.doesNotMatch(words, /\b(every|all) runs?\b/i)
    assert.equal(await page.locator('dt', { hasText: /^Answer key$/ }).count(), judged.some((run) => marked(run).length) ? 1 : 0, 'the mark of an answer with content of the answer key is explained')

    // 2. The drawings have one dot for each run, at its value and its day, and their numbers are one click away.
    const scores = card(page, 'What did the judged runs score?')
    checkChart(await card(page, 'How many tasks did each run finish?').locator('[data-plot] svg').evaluate(readChart), byDay(full), ({ finished }) => finished, 'finished', finishedBeside(full))
    checkChart(await scores.locator('[data-plot] svg').evaluate(readChart), byDay(judged), ({ score }) => score, 'judged', scoreBeside)
    const span = (values, digits = 0) => [Math.min(...values), Math.max(...values)].map((value) => value.toFixed(digits))
    const fewest = fewestOf(full)
    const finished = await card(page, 'How many tasks did each run finish?').innerText()
    assert.ok(finished.includes(`${fewest.run} finished ${fewest.finished}, every other run ${span(full.filter((run) => run !== fewest).map((run) => run.finished)).join(' to ')}.`), finished)
    assert.ok(finished.includes('by the day it started, or for a run of several parts the day its last part started'))
    const tests = judged.filter(({ tasks }) => tasks !== file.all)
    assert.ok((await scores.innerText()).includes(`${judged.length} of the ${open.length} runs were read by an AI judge.`))
    assert.ok((await scores.innerText()).includes(`Hollow: the ${tests.length} over fewer`))
    assert.ok((await scores.innerText()).includes(`The averages of the smaller tests lie far apart, from ${span(tests.map(({ score }) => score), 1).join(' to ')}.`))
    assert.equal(await scores.locator('[data-dot="full"]').count(), judged.filter(({ tasks }) => tasks === file.all).length)
    assert.equal(await scores.locator('[data-dot="small"]').count(), judged.filter(({ tasks }) => tasks !== file.all).length)
    assert.match(await scores.innerText(), /This is not a ranking\./)
    const [judge, ...others] = new Set(judged.map((run) => run.judge))
    if (!others.length && judged.some(({ model }) => model === judge)) assert.ok((await scores.innerText()).includes(`The judge is ${judge}, which judged its own runs too.`))
    // Answers with content of the answer key stand in some averages, and the page says in which.
    const [keys] = /Some answers of ([^.]*) hold content of it\./.exec(await scores.innerText())?.slice(1) ?? ['']
    assert.deepEqual(keys.match(/exp\d+[a-z]*/g)?.sort() ?? [], ids(judged.filter((run) => marked(run).length)).sort(), 'the runs whose answers hold content of the answer key')
    const same = page.getByRole('region', { name: /^How far apart are .+ runs over the same .+ tasks\?$/ })
    const five = await same.innerText()
    // Every score stands at its place. One that nobody should compare is a cross, and no average here counts it.
    const shared = await same.locator('[data-plot] svg').evaluate(readShared)
    assert.deepEqual(Object.keys(shared).sort(), ['average', ...file.repeat.tasks.map(({ id }) => id)].sort())
    const crossed = (run, id) => marked(open.find((one) => one.run === run)).includes(id)
    const fair = file.repeat.runs.map((run, at) => { const own = file.repeat.tasks.flatMap(({ id, scores: some }) => (some[at] === null || crossed(run, id) ? [] : [some[at]])); return { run, base: own.length, average: own.reduce((sum, score) => sum + score, 0) / own.length } })
    const atItsPlace = (row, run, score, kind) => { const dot = shared[row][run]; assert.ok(dot?.kind === kind && near(dot.at, score, 0.3), `${row}, ${run}: ${JSON.stringify(dot)}, and its score is ${score}`) }
    for (const { run, average } of fair) atItsPlace('average', run, average, 'scored')
    for (const { id, scores: some } of file.repeat.tasks) {
      assert.equal(Object.keys(shared[id]).length, some.filter((score) => score !== null).length, id)
      file.repeat.runs.forEach((run, at) => { if (some[at] !== null) atItsPlace(id, run, some[at], crossed(run, id) ? 'crossed' : 'scored') })
    }
    const models = file.repeat.runs.map((run) => open.find((one) => one.run === run).model)
    const often = (model) => models.filter((one) => one === model).length
    const most = models.reduce((best, one) => (often(one) > often(best) ? one : best))
    assert.ok(five.includes(`averages go from ${span(fair.filter((_, at) => models[at] === most).map(({ average }) => average), 1).join(' to ')}.`), five)
    for (const { run, base, average } of fair) {
      const { score, counted } = open.find((one) => one.run === run)
      const said = `${run}'s average here is ${average.toFixed(1)} over ${base} task${base === 1 ? '' : 's'}, not the published ${score.toFixed(1)} over ${counted}`
      assert.equal(five.includes(said), base < counted, `${run}: ${said}`)
    }
    assert.match(five, /Average of the run \(\d( or \d| to \d)? of \d tasks\)/, 'an average never stands without its base')
    for (const { id, scores: some } of file.repeat.tasks) file.repeat.runs.forEach((run, at) => { if (some[at] !== null && crossed(run, id)) assert.ok(five.includes(`${run}'s answer for`), `${run}: its answer to ${id} holds content of the answer key`) })
    for (const summary of await page.locator('summary', { hasText: 'Show the numbers' }).all()) await summary.click()
    assert.equal(await page.getByRole('region', { name: 'The numbers: How many tasks did each run finish?' }).locator('tbody tr').count(), full.length)
    const table = page.getByRole('region', { name: /^The numbers: How far apart/ })
    assert.equal((await table.innerText()).match(/\d+\.\d, do not compare/g)?.length ?? 0, file.repeat.tasks.flatMap(({ id, scores: some }) => file.repeat.runs.filter((run, at) => some[at] !== null && crossed(run, id))).length)
    for (const name of ['How many tasks did each run finish?', 'What did the judged runs score?']) assert.ok((await page.getByRole('region', { name: `The numbers: ${name}` }).locator('thead').innerText()).includes('Date'), `${name}: a date that is not the last day of a run`)
    // The box of every dot says the same as its row, and it counts the tasks without a score.
    const tasksIn = (count) => `${count} ${count === 1 ? 'task' : 'tasks'}`
    const unscored = ({ tasks, counted }) => (counted < tasks ? `. ${tasks - counted} of its ${tasks} tasks ${tasks - counted === 1 ? 'has' : 'have'} no score` : '')
    assert.deepEqual((await scores.locator('[data-plot]').evaluate(readBoxes)).sort(), judged.map((run) => `${run.score.toFixed(1)}, average of ${tasksIn(run.counted)}. ${run.model}, ${run.run}, ${daysOf(run)}${unscored(run)}`).sort())
    assert.deepEqual((await card(page, 'How many tasks did each run finish?').locator('[data-plot]').evaluate(readBoxes)).sort(), full.map((run) => `${run.finished} of ${tasksIn(run.tasks)}. ${run.model}, ${run.run}, ${daysOf(run)}`).sort())

    // 3. A column name sorts both ways, a sort by score says that it is no ranking, and the address keeps it.
    const head = (name) => page.getByRole('columnheader', { name, exact: true })
    const order = (sign) => [...full].sort((a, b) => (a.score === null || b.score === null ? (a.score === null) - (b.score === null) : sign * (a.score - b.score)) || b.date.localeCompare(a.date) || b.run.localeCompare(a.run))
    const ranking = page.getByRole('status').filter({ hasText: 'This is not a ranking: each average covers other tasks' })
    assert.equal(await ranking.count(), 0)
    for (const [sign, address, state] of [[-1, '-score', 'descending'], [1, 'score', 'ascending']]) {
      await head('Judged score').getByRole('button').click()
      await page.waitForURL((url) => url.searchParams.get('sort') === address)
      assert.equal(await head('Judged score').getAttribute('aria-sort'), state)
      assert.deepEqual((await listed(page)).slice(0, full.length), ids(order(sign)), address)
      await ranking.waitFor()
    }

    // 4. The filters narrow the list and the map below it, survive a reload, and one click takes them back.
    await page.getByLabel('Model', { exact: true }).selectOption('gpt-5.6-sol')
    await page.getByLabel('Judged runs only').check()
    await page.waitForURL((url) => url.searchParams.get('model') === 'gpt-5.6-sol' && url.searchParams.get('judged') === '1')
    await page.reload()
    const some = judged.filter(({ model }) => model === 'gpt-5.6-sol')
    await page.getByRole('status').filter({ hasText: `${some.length} of ${open.length} runs shown` }).waitFor()
    assert.deepEqual((await listed(page)).sort(), ids(some).sort())
    await page.locator('summary', { hasText: 'By kind of work' }).click()
    assert.deepEqual((await page.locator('[data-sectors]').evaluateAll((rows) => rows.map((row) => row.dataset.sectors))).sort(), ids(some).sort())
    await page.getByRole('button', { name: 'Show all runs' }).click()
    assert.equal((await listed(page)).length, open.length)
    for (const run of open) {
      const cells = await page.locator(`[data-sectors="${run.run}"] [role="cell"]`).evaluateAll((nodes) => nodes.map((node) => node.innerText.replace(/\s+/g, '')))
      assert.deepEqual(cells, run.sectors.map(([tasks, finished]) => (tasks === 0 ? '–notask' : run.tasks === file.all ? String(finished) : `${finished}of${tasks}`)), run.run)
    }
    await page.getByLabel('The score the model gave itself').check()
    assert.equal(await page.locator('[data-sectors]').count(), open.filter(({ own }) => own !== null).length)
    const search = page.getByLabel('Search the runs')
    const example = /^Search, such as (\w+)$/.exec(await search.getAttribute('placeholder'))[1]
    await search.fill(example)
    await page.getByRole('status').filter({ hasText: /^[1-9]\d* of \d+ runs shown/ }).waitFor()
    assert.ok((await listed(page)).length > 0, `the example of the search field, "${example}", finds a run`)
    await search.fill('no such words')
    await page.getByText('No run fits.').waitFor()
    await page.context().close()

    // 5. Every row leads to the page of its run, or of its grading, and the keyboard reaches it.
    const links = await visit('/?tab=runs')
    const row = (run) => links.locator(`[data-run="${run}"] a:not([data-run-link])`)
    const hrefs = await links.locator('[data-run] a:not([data-run-link])').evaluateAll((nodes) => nodes.map((node) => decodeURIComponent(new URL(node.href).pathname.replace('/gdpval-realworks', ''))))
    assert.deepEqual([...hrefs].sort(), open.map((run) => (run.page ? `/experiments/${run.run}` : `/grades/${run.grade}`)).sort())
    // A run that a row names is a link too, and it lies over the link of the row.
    const named = await links.locator('[data-run]').evaluateAll((some) => some.map((one) => ({ run: one.dataset.run, links: [...one.querySelectorAll('[data-run-link]')].map((link) => {
      link.scrollIntoView({ block: 'center' })
      const { left, top, width, height } = link.getBoundingClientRect()
      return { said: link.textContent, to: new URL(link.href).pathname.split('/').at(-1), hit: document.elementFromPoint(left + width / 2, top + height / 2) === link }
    }) })))
    for (const { run, links: some } of named) {
      const { different, again } = open.find((one) => one.run === run)
      assert.deepEqual(some, [...`${different} ${again?.[0] ?? ''}`.matchAll(/exp\d+[a-z]?/g)].map(([id]) => ({ said: id, to: id, hit: true })), `${run}: the runs that its row names`)
    }
    assert.ok(named.some(({ links: some }) => some.length))
    await links.locator('[data-run="exp008"] [data-run-link]').first().click()
    await links.waitForURL(/\/experiments\/exp007$/)
    await links.goBack()
    await row('exp036').focus()
    await links.keyboard.press('Enter')
    await links.getByTestId('grade-score').waitFor()
    await links.goBack()
    await links.locator('[data-run="exp003"]').click({ position: { x: 300, y: 12 } })
    await links.waitForURL(/\/experiments\/exp003$/)
    await links.context().close()
    // The page of a run leads back to the list as the reader left it, also after a task was opened there.
    const narrow = await visit(`/?tab=runs&model=${full[0].model}`)
    const before = await listed(narrow)
    assert.ok(before.length < open.length)
    await narrow.locator(`[data-run="${full[0].run}"]`).getByRole('link').first().click()
    await narrow.locator('[data-task] button').first().click()
    await narrow.getByRole('dialog').waitFor()
    await narrow.keyboard.press('Escape')
    await narrow.getByRole('dialog').waitFor({ state: 'detached' })
    await narrow.getByRole('link', { name: 'Back to the list' }).click()
    await narrow.locator('[data-run]').first().waitFor()
    assert.equal(new URL(narrow.url()).search, `?tab=runs&model=${full[0].model}`)
    assert.deepEqual(await listed(narrow), before)
    await narrow.context().close()

    // 6. The old address of the Trends page opens the list, and `?debug=1` still shows the hidden runs.
    const old = await visit('/?tab=trends&debug=1')
    assert.equal(await old.getByRole('link', { name: 'Runs', exact: true }).getAttribute('aria-current'), 'page')
    assert.equal(await old.getByRole('link', { name: 'Trends' }).count(), 0)
    assert.equal((await listed(old)).length, file.runs.length)
    assert.match(await old.getByTestId('not-listed').innerText(), /^Not listed: runs without published results\./)
    await old.context().close()

    // 7. It fits, folded and open, and a phone sorts by a list.
    await Promise.all([[360, 'light'], [390, 'dark'], [768, 'light'], [1024, 'dark'], [1280, 'light'], [1440, 'light'], [1440, 'dark']].map(async ([width, theme]) => {
      const sized = await visit('/?tab=runs', { width, theme })
      await sized.waitForLoadState('networkidle')
      await sized.evaluate(() => { for (const one of document.querySelectorAll('main details')) one.open = true; return document.fonts.ready })
      const at = `${width}, ${theme}`
      const found = await sized.evaluate(lookAtPage)
      assert.equal(found.dark, theme === 'dark', at)
      assert.ok(found.sideways <= 0, `${at}: the page is ${found.sideways} pixels too wide`)
      for (const kind of ['small', 'out', 'over', 'faint']) assert.deepEqual(found[kind], [], `${at}: ${kind}`)
      const bars = await sized.locator('[data-bar]').evaluateAll((some) => some.filter((bar) => bar.getBoundingClientRect().width >= 60).length)
      assert.equal(bars, open.length + judged.length, `${at}: a bar for each finished part and each score`)
      if (width >= 768) assert.ok(await sized.getByRole('navigation', { name: 'Pages' }).evaluate((row) => row.scrollWidth <= row.clientWidth), `${at}: a tab is cut off`)
      // Every cell of the map has a heading, also where only a screen reader gets the first one.
      const cells = await sized.locator('[data-sectors]').first().locator('[role="rowheader"], [role="cell"]').count()
      assert.equal(await sized.getByRole('table', { name: /^By kind of work/ }).getByRole('columnheader').count(), cells, `${at}: the headings of the map`)
      const took = await sized.locator('[data-run="exp035"]').innerText()
      assert.equal(/Took\s*24\sh/.test(took), width < 1024, `${at}: a time without a heading above it says what it is: ${took}`)
      if (width < 1024) {
        await sized.getByLabel('Order').selectOption({ label: 'Judged: high first' })
        await sized.waitForURL((url) => url.searchParams.get('sort') === '-score')
      }
      for (const name of ['Judged runs only', 'All 220 tasks only']) await sized.getByLabel(name).check()
      const crossed = await sized.locator('main [role=columnheader], main label').evaluateAll((some) => some.filter((one) => {
        const words = document.createRange()
        words.selectNodeContents(one)
        const [text, box] = [words.getBoundingClientRect(), one.getBoundingClientRect()]
        return box.width > 0 && (text.left < box.left - 0.5 || text.right > box.right + 0.5)
      }).map((one) => one.textContent))
      assert.deepEqual(crossed, [], `${at}: words run out of their heading or their box`)
      await sized.context().close()
    }))

    // 8. A list with other runs than today's is drawn too: one between the busy weeks and May, one of next year, none of
    // the four with the same set-up, no small test with a score, and one that was judged without any score. The one of
    // next year finished as few tasks as an older run, which then keeps its name in the drawing.
    const odd = structuredClone(file)
    const pattern = odd.runs.find(({ run }) => run === 'exp020')
    odd.runs = [
      { ...pattern, run: 'exp902', from: '2027-02-03', date: '2027-02-03', seconds: null, finished: fewest.finished },
      { ...pattern, run: 'exp901', from: '2026-04-20', date: '2026-04-20', dayOfJudging: true, grade: 'a-grade', judge: 'gpt-5.6-sol' },
      ...odd.runs.filter(({ run, tasks }) => !['exp017', 'exp018', 'exp019', 'exp020'].includes(run) && tasks === odd.all),
    ]
    odd.repeat = null
    const later = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const drawn = await later.newPage()
    drawn.on('pageerror', (error) => errors.push(`another list: ${error}`))
    await drawn.route('**/generated/runs.json', (route) => route.fulfill({ json: odd }))
    await drawn.goto(`${base}/?tab=runs`)
    await drawn.locator('[data-run="exp901"]').waitFor()
    assert.deepEqual((await listed(drawn)).sort(), ids(odd.runs).sort())
    checkChart(await card(drawn, 'How many tasks did each run finish?').locator('[data-plot] svg').evaluate(readChart), byDay(odd.runs), ({ finished }) => finished, 'another list', finishedBeside(odd.runs))
    assert.match(await drawn.locator('[data-run="exp901"]').innerText(), /day of the judging/)
    assert.doesNotMatch(await drawn.locator('main').innerText(), /NaN|null|undefined|Infinity/)
    await later.close()

    // Full runs of the weeks to come stand close together. No number may lie on another one, each stands at its own dot,
    // and the newest run has its two. A single later run has them beside its dot, because older ones take the room below.
    const after = (days) => new Date(Date.parse(byDay(open).at(-1).date) + days * 86_400_000).toISOString().slice(0, 10)
    const last = full.find(({ score }) => score !== null)
    const lists = [[['exp903', after(7), 83.3, 214]], [['exp905', after(24), 86.7, 217], ['exp904', after(12), 84.2, 216], ['exp903', after(7), 87.2, 213]]]
    await Promise.all(lists.flatMap((made) => [360, 768, 1024, 1280].map(async (width) => {
      const more = [...made.map(([run, date, score, finished]) => ({ ...last, run, from: date, date, score, finished, again: null })), ...open]
      const crowd = await browser.newContext({ viewport: { width, height: 900 } })
      const crowded = await crowd.newPage()
      await crowded.route('**/generated/runs.json', (route) => route.fulfill({ json: { ...file, runs: more } }))
      await crowded.goto(`${base}/?tab=runs`)
      await crowded.locator(`[data-run="${made[0][0]}"]`).waitFor()
      await crowded.evaluate(() => document.fonts.ready)
      const at = `${width}, ${made.length} more`
      assert.deepEqual((await crowded.evaluate(lookAtPage)).over, [], `${at}: words on other words`)
      const chartOf = (name) => card(crowded, name).locator('[data-plot] svg').evaluate(readChart)
      checkWords(await chartOf('How many tasks did each run finish?'), byDay(more.filter(({ tasks }) => tasks === file.all)), `${at}, finished`, finishedBeside(more.filter(({ tasks }) => tasks === file.all)))
      checkWords(await chartOf('What did the judged runs score?'), byDay(more.filter(({ score }) => score !== null)), `${at}, judged`, scoreBeside)
      await crowd.close()
    })))

    // 9. Without its data the page says so.
    const context = await browser.newContext()
    const lost = await context.newPage()
    await lost.route('**/generated/runs.json', (route) => route.fulfill({ status: 503, body: '' }))
    await lost.goto(`${base}/?tab=runs`)
    await lost.getByRole('alert').filter({ hasText: 'The list of runs could not be loaded' }).waitFor()
    await context.close()
    assert.deepEqual(errors, [])
    console.log(`✓ the page of the runs: ${open.length} rows, ${full.length} of them full runs`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
