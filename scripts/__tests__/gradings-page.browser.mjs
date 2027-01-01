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
const daysOf = ({ from, date }) => (date ? `${from === date ? '' : `${from.slice(0, 7) === date.slice(0, 7) ? Number(from.slice(8)) : months(from, 'short')}${from.slice(0, 4) === date.slice(0, 4) ? '' : ` ${from.slice(0, 4)}`} to `}${months(date, 'short')} ${date.slice(0, 4)}` : '–')
const judgeOf = ({ judge, model }) => `by ${judge === model ? `itself (${judge})` : judge}`
const plain = (text) => text.replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim()
const near = (value, other, words, room = 1.5) => assert.ok(Math.abs(value - other) <= room, `${words}: ${value.toFixed(2)} instead of ${other.toFixed(2)}`)
const TITLES = ['What does a score of 80 look like?', 'How long is a checklist?', 'What happens when the same answers are judged again?', 'How far does one score move?', 'What do the answers of experts score?']

/** What each bar compares, typed by hand: its group, its name, the days of both gradings, and whose answers. */
const PAIRS = [
  ['The same judge again, gpt-5.6-sol', 'same-day', 'Nothing had changed', 'both on 28 August', '30 answers of experts'],
  ['', 'four-days', 'After small repairs to our program', '19 and 23 August', '191 answers of gpt-5.2-chat'],
  ['', 'weeks', 'Some weeks later, after small changes', '13 to 27 November and 18 to 19 December', '20 answers of gpt-5.6-sol'],
  ['The same judge, a changed program', 'repaired', 'gpt-5.6-sol, with a repaired reading tool', 'both on 28 August', '30 answers of experts'],
  ['', 'program-changed', 'gpt-5.6-sol, after several changes', '29 and 31 August', '30 answers of experts'],
  ['', 'excerpt-files', 'gpt-5.4-mini, picked files, new instructions', '29 May and 4 June', '191 answers of gpt-5.2-chat'],
  ['Another judge', 'mini-larger', 'gpt-5.4-mini, then gpt-5.4', '4 and 10 June', '191 answers of gpt-5.2-chat'],
  ['', 'larger-sol', 'gpt-5.4, then gpt-5.6-sol, changed program', '10 June and 23 August', '191 answers of gpt-5.2-chat'],
  ['', 'second-judge', 'gpt-5.6-sol, then gpt-6.3-astra', 'both on 19 December', '23 answers of gpt-5.6-sol and gpt-6-astra'],
]
const MOVES = ['2 points or less', '2 to 5 points', '5 to 10 points', 'more than 10 points']
/** The heads of the five tables, typed by hand, and what they leave out on a phone so that they fit. */
const HEADS = [
  ['Mark', 'Lines', 'Points they are worth', 'Points given'],
  ['Kind of work', 'Tasks', 'Fewest lines', 'Middle', 'Most lines', 'Points in the middle'],
  ['Judged', 'What changed', 'Average', 'Middle', 'Moved by over 10'],
  ['What was compared', 'Answers', '2 or less', '2 to 5', '5 to 10', 'Over 10', 'Average', 'Other marks', 'Of 100'],
  ['Kind of work', 'Answers', 'Low', 'Middle', 'High', 'Average'],
]
const TOO_WIDE = ['Tasks', 'What changed', 'Answers', '2 or less', '2 to 5', '5 to 10', 'Over 10']
const partsOf = ({ near: [two, five, ten], answers }) => [two, five - two, ten - five, answers - ten]
/** The tasks that count as 0. An average over all tasks counts those without a score as 0 as well. */
const zerosOf = ({ read, zero, none, base }) => zero + (base > read + zero ? none : 0)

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
    // The average of the experts stands only beside the warning not to set it beside a model's.
    assert.doesNotMatch(plain(await page.locator('main header').innerText()), /expert/)
    const changeOf = (pair) => file.changes.find((change) => change.pair === pair)
    const [same, rest] = [PAIRS.slice(0, 3), PAIRS.slice(3)].map((list) => list.map(([, pair]) => changeOf(pair)))
    const most = (list, key) => Math.max(...list.map((change) => Math.abs(change[key])))
    const { redone } = file
    const says = async (part, ...sentences) => { const all = plain(await part.innerText()); for (const sentence of sentences) assert.ok(all.includes(sentence), `${sentence}\n is not in \n${all}`) }
    await says(page.locator('main header'), 'A score of 80 means 80 of every 100 points on that checklist. It does not mean that 80% of the job was done.')
    await says(page.locator('main'),
      `When the same judge marked the same answers again, ${Math.round((100 * add(same, ({ near: [two] }) => two)) / add(same, ({ answers: count }) => count))} of 100 scores moved by 2 points or less, the others by up to ${most(same, 'largest').toFixed(1)}, and the averages by less than ${Math.ceil(most(same, 'average'))}. With another judge, or after a larger change in our program, an average moved by up to ${Math.round(most(rest, 'average'))} points and a single score by up to ${Math.round(most(rest, 'largest'))}.`,
      `${redone.model} did the same ${redone.tasks} tasks twice, and its two scores were ${redone.middle.toFixed(1)} points apart in the middle, and more than 10 points for ${redone.far} tasks`)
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
    assert.ok(steps.includes(`left out of the score: ${written(without)} of the ${written(marks)} lines in these gradings.`), 'the lines without a mark')
    const all = add(file.checklists, (task) => task[3])
    await says(card(page, 'How one task is judged'),
      `The first and the third number are counted over the ${open.length} gradings in the list below, where the same task can come up more than once. The second is over the ${file.checklists.length} checklists, and the fourth is one answer.`,
      `lines, ${one(middle(lines))} in the middle`, `lines were met, and ${Math.round((100 * partly) / (met + partly + not))} partly met`, `points make ${file.example.score.toFixed(1)}, as in the example below`,
      `Of the ${written(all)} lines on all ${file.checklists.length} checklists, ${written(add(file.checklists, (task) => task[5]))} take points away for a mistake.`)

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

    await says(answer, `One real answer to a task for ${file.example.job.toLowerCase()}, by ${file.example.model} in ${file.example.run}. Each box is one line of the checklist. It is as wide as the points that the line is worth, and filled as far as points were given.`)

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

    const worths = file.checklists.map((task) => 100 / task[4])
    await says(card(page, TITLES[1]), `One point on the checklist moves the score by ${one(middle(worths))} in the middle task, and by ${one(Math.min(...worths))} to ${one(Math.max(...worths))} at the ends.`)
    assert.equal(scores.filter((score) => score === 0).length, 1)
    await says(card(page, TITLES[4]), `the answer of an expert to ${scores.length} of the ${file.all} tasks. On ${long(file.experts.day)} the judge marked them against the same checklists.`, `All ${scores.length} together got ${mean(scores).toFixed(1)} on average and ${middle(scores).toFixed(1)} in the middle. The 0 is a ZIP file that cannot be opened, not even in the copy of OpenAI. Our program has changed since, so do not set these scores beside those of a model: a higher average does not show better work than an expert's.`)

    // 5. The same answers in every grading that they had. The one in hand is followed through all the rows.
    const again = card(page, TITLES[2])
    const { gradings, answers } = file.again
    const sixRows = await rowsOf(again)
    checkRows(sixRows, gradings.map(({ day, average }, at) => ({ name: day, values: answers.map((scores) => scores[at + 1]), at: average })), 100, TITLES[2])
    sixRows.forEach(({ texts }, at) => {
      const { day, judge, changed, average } = gradings[at]
      const by = at ? Math.round(average - gradings[at - 1].average) : null
      const ends = at === 1 ? [texts.at(-3), texts.slice(-2).join(' ')] : texts.slice(-2)
      assert.deepEqual([texts[0], texts.slice(1, at === 1 ? -3 : -2).join(' '), ...ends], [`${long(day)}, ${judge}`, changed, average.toFixed(1), `${by === null ? 'on average' : by ? `${some(Math.abs(by), 'point')} ${by > 0 ? 'more' : 'less'}` : 'the same'}${at === 1 ? ' than the row above' : ''}`])
    })
    const spoken = await boxesOf(again)
    const heard = (at, scoresOf) => `${scoresOf[at + 1].toFixed(1)} on ${long(gradings[at].day)}. ${saidOf(scoresOf[0])}. All six scores: `.replace('six', String(gradings.length)) + gradings.map(({ day }, row) => `${row ? (row === gradings.length - 1 ? ' and ' : ', ') : ''}${scoresOf[row + 1].toFixed(1)} on ${long(day)}`).join('')
    assert.deepEqual(spoken.toSorted(), gradings.flatMap((_, at) => answers.map((scoresOf) => heard(at, scoresOf))).toSorted())
    const plot = again.locator('[data-plot]')
    const speaks = () => plot.getByRole('status').textContent()
    /** The middles of the rings on the way of one answer, the one in hand last. */
    const way = () => plot.locator('[data-trace]').evaluate((path) => [...path.getAttribute('d').matchAll(/M([-\d.]+) ([-\d.]+)a([-\d.]+)/g)].map(([, x, y, r]) => [Number(x) + Number(r), Number(y)]))
    const follows = async (scoresOf, at) => {
      const rings = await way()
      assert.equal(rings.length, gradings.length + 1)
      rings.forEach(([x], ring) => { const here = ring < gradings.length ? ring : at; near(x, sixRows[here].from + (scoresOf[here + 1] / 100) * (sixRows[here].to - sixRows[here].from), `the ring in row ${here + 1}`, sixRows[here].dots[0].r + 0.6) })
    }
    await plot.focus()
    await page.keyboard.press('Home')
    for (let step = 0; step < 90; step += 1) await page.keyboard.press('ArrowRight')
    const held = answers.find((scoresOf) => heard(0, scoresOf) === spoken[90])
    for (let at = 0; at < gradings.length; at += 1) {
      assert.equal(await speaks(), heard(at, held), 'the down key stays on the same answer')
      await follows(held, at)
      await page.keyboard.press('ArrowDown')
    }
    const row = sixRows[2]
    const pointed = row.dots[60]
    const box = await plot.locator('svg').boundingBox()
    await page.mouse.move(box.x + pointed.x, box.y + pointed.y)
    const [value, name] = await plot.locator('[data-tip] > div').allInnerTexts()
    const task = /task ([0-9a-f]{8})\. All/.exec(name)[1]
    const shown = answers.find(([id]) => id === task)
    assert.equal(`${value}. ${name}`, heard(2, shown))
    await follows(shown, 2)
    await page.mouse.move(0, 0)
    // Its average in the list is another one, and the card says why, and what else had changed.
    const exp003 = open.find(({ run }) => run === file.again.run)
    const { left, fitted, model: did } = file.again
    await again.locator('summary').click()
    await says(again,
      `${did} did the ${file.all} tasks once, in February (${exp003.run}), and its answers have been judged in full six times since. Each dot is one of the ${answers.length} answers`,
      'The largest step came with the same judge, when three things had changed at once: our program now picked the files that are the answer, the judge opened them itself, and it had new instructions.',
      `In the list below ${exp003.run} has ${exp003.average.toFixed(1)} and not ${gradings.at(-1).average.toFixed(1)}: there, ${exp003.zero} tasks count as 0 because the judge read no answer to them. Results says why.`,
      `marked all six times: ${file.again.lines.map(written).join(' of ')}.`,
      `On 28 May two more models marked: ${gradings[0].with}.`,
      `${file.all - answers.length} of the ${file.all} tasks are not drawn: ${left.notRead} that count as 0 in the last grading, because the judge read no answer to them, ${left.gap} that the judge read only in May and in the last grading and ${left.aside} that we set aside before we counted anything.`,
      `For ${fitted.answers} of the ${left.notRead} the files fitted the task. The judge read them on 28 May and 29 May and gave ${Math.round(fitted.least)} to ${Math.round(fitted.most)} points. Since then our program has put them aside by mistake.`)
    const further = Number(/The last column is how many answers moved by more than (\d+) points from the row above\./.exec(plain(await again.innerText()))?.[1])
    assert.deepEqual(gradings.map((_, at) => (at ? answers.filter((scoresOf) => Math.abs(scoresOf[at + 1] - scoresOf[at]) > further).length : null)), gradings.map(({ moved }) => moved))
    await again.locator('summary').click()

    // One colour for one model, on the whole page. The experts and the checklists are no model.
    const fills = (part) => part.evaluateAll((nodes) => [...new Set(nodes.map((node) => getComputedStyle(node).fill))])
    const chip = (run) => page.locator('[data-grading]', { has: page.getByText(run, { exact: true }) }).locator('span[style*="background"]').first().evaluate((node) => getComputedStyle(node).backgroundColor)
    assert.deepEqual(await fills(again.locator('[data-dot]')), [await chip(file.again.run)])
    assert.deepEqual(await fills(answer.locator('[data-given]')), [await chip(file.example.run)])
    const greys = await fills(card(page, TITLES[1]).locator('[data-dot]'))
    assert.deepEqual(await fills(card(page, TITLES[4]).locator('[data-dot]')), greys)
    const shades = await fills(card(page, TITLES[3]).locator('[data-part]'))
    assert.equal(shades.length, 4)
    // A model that has no colour yet is grey as well, by src/lib/modelColour.ts.
    const coloured = await page.evaluate((models) => models.filter((model) => getComputedStyle(document.documentElement).getPropertyValue(`--model-${model.replace(/[^\w-]/g, '-')}`)), [...new Set(open.map(({ model }) => model))])
    assert.ok(coloured.includes(file.again.model) && coloured.includes(file.example.model), 'the charts show models in their own colours')
    for (const { run } of open.filter(({ model }) => coloured.includes(model))) assert.ok(![...greys, ...shades].includes(await chip(run)), run)

    // 6. The bars, each cut into four by how far the scores moved, and the numbers of every card one click away.
    const other = card(page, TITLES[3])
    const barsOf = (part) => part.locator('[data-pair]').evaluateAll((groups) => groups.map((group) => ({
      pair: group.dataset.pair, name: group.querySelector('[data-name]').textContent, small: [...group.querySelectorAll('[data-small]')].map((text) => text.textContent), moves: [...group.querySelectorAll('[data-moves]')].map((text) => text.textContent),
      boxes: [...group.querySelectorAll('[data-part]')].map((rect) => ({ part: Number(rect.dataset.part), x: Number(rect.getAttribute('x')), long: Number(rect.getAttribute('width')), said: rect.parentElement.querySelector('text')?.textContent })),
    })))
    const bars = await barsOf(other)
    assert.deepEqual(bars.map(({ pair, name: bar, small: line }) => [pair, bar, line.length > 1 ? `${line[0]}, ${line.slice(1).join(' ')}` : line[0]]), PAIRS.map(([, pair, bar, days, whose]) => [pair, bar, `${days}, ${whose}`]))
    assert.deepEqual(await other.locator('[data-plot] svg > text').allTextContents(), ['In the middle', 'At most', ...PAIRS.flatMap(([group]) => (group ? [group] : []))])
    assert.deepEqual((await other.locator('[data-key]').allInnerTexts()).map(plain), MOVES)
    const checkBars = (drawn, wide, at) => drawn.forEach(({ pair, boxes }) => {
      const change = changeOf(pair)
      const parts = partsOf(change)
      assert.deepEqual(boxes.map(({ part }) => part), parts.flatMap((count, part) => (count ? [part] : [])), `${at}, ${pair}`)
      let x = boxes[0].x
      for (const { part, x: from, long: across, said: number } of boxes) {
        const whole = (parts[part] / change.answers) * wide
        near(from, x, `${at}, ${pair}: where part ${part} begins`, 0.1)
        near(across, Math.max(1, whole - 1), `${at}, ${pair}: how long part ${part} is`, 0.1)
        assert.equal(number, whole >= 26 ? String(Math.round((100 * parts[part]) / change.answers)) : undefined, `${at}, ${pair}`)
        x += whole
      }
    })
    checkBars(bars, bars[0].boxes.at(-1).x + bars[0].boxes.at(-1).long + 1 - bars[0].boxes[0].x, 'wide')
    for (const { pair, moves } of bars) assert.deepEqual(moves, [changeOf(pair).middle.toFixed(1), changeOf(pair).largest.toFixed(1)], pair)
    assert.deepEqual(await boxesOf(other), PAIRS.flatMap(([, pair, bar, days, whose]) => partsOf(changeOf(pair)).flatMap((count, part) => (count ? [`${count} of ${changeOf(pair).answers} scores moved by ${MOVES[part]}. ${bar}, ${days}, ${whose}`] : []))))
    const share = (pair) => { const { changed, lines: every } = changeOf(pair); return every ? ((100 * changed) / every).toFixed(1) : '–' }
    await says(other, `when nothing had changed, ${share('same-day')} of 100 checklist lines still got another mark. We measured this only for gpt-5.6-sol, on answers of experts.`, `The largest move, by ${most(file.changes, 'largest').toFixed(1)} points, was for slides`)
    assert.equal(most(file.changes, 'largest'), changeOf('repaired').largest, 'the sentence about the largest move is about the repaired reading tool')
    await says(card(page, 'What these scores cannot tell you'),
      'There is no list of the right marks.', 'That is too few to say either way.', 'The judge counted it as missing.', 'In the official measure of OpenAI people put two results side by side and choose one.',
      `We asked a second judge, ${file.second.judge}. To ${file.second.own.answers} answers of gpt-5.6-sol it gave ${file.second.own.less.toFixed(1)} points less than gpt-5.6-sol had given, and ${file.second.other.less.toFixed(1)} less to ${file.second.other.answers} answers of gpt-6-astra.`,
      `Of ${file.setAside.answers} answers that it graded between ${long(file.setAside.from)} and ${long(file.setAside.to)}, those of the experts included, at least ${file.setAside.files} had a file that the task asked for but that our program had put aside.`)
    for (const summary of await page.locator('summary', { hasText: 'Show the numbers' }).all()) await summary.click()
    const three = (values) => [Math.min(...values), middle(values), Math.max(...values)]
    assert.deepEqual((await numbersOf(answer)).slice(1), [...kinds.map(({ name: kind, lines: list }) => [kind, String(list.length), String(add(list, ([all]) => all)), one(add(list, ([, got]) => got))]), ['Together', String(file.example.lines.length), String(worth), one(given)]])
    const tables = []
    for (const title of TITLES) tables.push(await numbersOf(card(page, title)))
    assert.deepEqual(tables.map(([head]) => head), HEADS)
    const points = bySector(file.checklists, (task) => task[4])
    assert.deepEqual((await numbersOf(card(page, TITLES[1]))).slice(1), lengths.map(({ name: kind, values }, at) => [kind, String(values.length), ...three(values).map(one), one(points[at].at)]))
    assert.deepEqual((await numbersOf(card(page, TITLES[4]))).slice(1), [...experts, { name: 'All', values: scores }].map(({ name: kind, values }) => [kind, String(values.length), ...[...three(values), mean(values)].map((number) => number.toFixed(1))]))
    assert.deepEqual((await numbersOf(again)).slice(1), gradings.map(({ day, judge, changed, average, middle: half, moved }) => [`${long(day)}${judge}`, changed, average.toFixed(1), half.toFixed(1), moved === null ? '–' : String(moved)]))
    assert.deepEqual((await numbersOf(other)).slice(1), PAIRS.map(([, pair, bar, days, whose]) => {
      const { answers: count, average, lines: every, changed } = changeOf(pair)
      return [`${bar}${days}${whose}`, String(count), ...partsOf(changeOf(pair)).map(String), `${average < 0 ? '−' : '+'}${Math.abs(average).toFixed(1)}`, every ? `${written(changed)} of ${written(every)}` : '–', share(pair)]
    }))
    // Short tables stand at full height, and only the page scrolls.
    assert.deepEqual(await page.locator('[data-numbers]').evaluateAll((boxes) => boxes.filter((node) => node.scrollHeight > node.clientHeight + 1).length), 0)
    // Each day of the table leads to the page of that grading.
    assert.deepEqual(await again.locator('[data-numbers] a').evaluateAll((links) => links.map((link) => decodeURIComponent(link.pathname.split('/grades/')[1]))), ids(gradings))

    // 7. The list has every public grading, the newest first, and each average stands with its base.
    assert.deepEqual(await listed(page), [...ids(full), ...ids(small)])
    assert.deepEqual(await page.locator('[data-group]').evaluateAll((groups) => groups.map((group) => [group.dataset.group, group.querySelectorAll('[data-grading]').length])), [['full', full.length], ['small', small.length]])
    const seen = Object.fromEntries(await page.locator('[data-grading]').evaluateAll((rows) => rows.map((node) => [node.dataset.grading, {
      cells: [...node.children].map((cell) => cell.innerText), links: [...node.querySelectorAll('a')].map((link) => decodeURIComponent(link.pathname.split('/grades/')[1])), notes: [...node.querySelectorAll('[data-note]')].map((note) => [note.dataset.note, note.textContent]), also: node.querySelector('[data-also]')?.textContent,
      parts: [...node.querySelector('[data-parts]').children].map((part) => part.getBoundingClientRect().width / part.parentElement.getBoundingClientRect().width),
    }])))
    const NOTES = { origin: () => 'Origin of the answers not verified', key: (count) => `${count} ${count === 1 ? 'answer holds' : 'answers hold'} content of the answer key`, open: (count, all) => `${count} of ${all} checklist lines have no mark`, part: () => 'Part of a larger run: we conclude nothing from its average alone', picked: () => 'Picked tasks: the average says nothing about the model', same: (count, others) => `The same ${count} tasks as ${others === 1 ? 'another grading' : `${others} other gradings`}, but their averages do not all count the same ones` }
    for (const grading of open) {
      const { cells, links, notes, parts, also } = seen[grading.grade]
      assert.equal(also, grading.also && `${grading.also[1]} did these tasks too, as a part of ${grading.also[0]}`, grading.run)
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
    assert.ok(missing.startsWith(`Of the ${written(tasks)} tasks in these ${open.length} gradings, ${add(open, ({ none }) => none)} have no score, and ${add(open, ({ zero }) => zero)} count as 0 although the judge read no answer, ${exp003.zero} of them in exp003. Results says why for the full runs. The page of a grading names the tasks of the others, and the reason where the record has it.`), missing)
    await says(page.getByTestId('kept-apart'), "The gradings of the experts' answers and the repeats that the charts above compare are kept apart from this list.")
    assert.ok(plain(await page.getByTestId('not-listed').innerText()).startsWith(`${hidden.length} more gradings are not in this list: `))
    const meanings = plain(await card(page, 'All gradings').locator('dl').innerText())
    for (const words of ['The average of the tasks with a score. Most of these gradings cover different tasks, so this list is not a ranking. To set two full runs side by side, open one of them and pick the other under "Compare with".', 'These answers hold content of it, and the averages still count them.', 'so they are left out of the score.', 'The scores are complete.']) assert.ok(meanings.includes(words), `${words}\n is not in \n${meanings}`)
    const five = open.filter(({ marks: notes }) => notes.some(([kind, , others]) => kind === 'same' && others === 5))
    if (five.length) assert.match(meanings, /The last chart on Runs does this for the six runs over the same five tasks\./)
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
    await page.goto(`${base}/?tab=grading&debug=1&q=nosuchword`)
    await page.getByText('No grading fits.').waitFor()
    assert.ok(plain(await page.getByTestId('not-listed').innerText()).startsWith(`${hidden.length} gradings are not in the public list: `), 'none of them is in sight, so nothing says that they are above')
    await page.goto(`${base}/?tab=grading`)
    await page.locator('[data-grading]').first().waitFor()

    // 9. The rows that the public list leaves out are one click away, each with its reason, and the sentences above do not count them.
    const before = await page.getByTestId('no-score').innerText()
    await page.getByRole('link', { name: 'Show them too' }).click()
    await page.waitForURL((url) => url.searchParams.get('debug') === '1')
    assert.deepEqual(await listed(page), [...ids(full), ...ids(small), ...ids(hidden)])
    const WHY = { composed_part: ({ part }) => `Part of ${part}`, superseded: () => 'Judged again later', legacy: () => 'Judged again later', derived: () => 'The same marks, counted in another way', partial: () => 'A test of our own program', smoke: () => 'A test of our own program', diagnostic: () => 'A test of our own program', demo: () => 'A made-up example' }
    const reasons = Object.fromEntries(await page.locator('[data-grading]:has([data-why])').evaluateAll((rows) => rows.map((node) => [node.dataset.grading, node.querySelector('[data-why]').textContent])))
    assert.deepEqual(reasons, Object.fromEntries(hidden.map((grading) => [grading.grade, WHY[grading.why](grading)])))
    // An old average can also count the tasks without a score as 0, and the row says how many.
    const old = Object.fromEntries(await page.locator('[data-grading]:has([data-why])').evaluateAll((rows) => rows.map((node) => [node.dataset.grading, [...node.children].slice(1).map((cell) => cell.innerText)])))
    for (const grading of hidden) {
      const { read: judged, zero, none, tasks: count, base: over, average, grade, judge } = grading
      const extra = zerosOf(grading) - zero
      const zeros = !zerosOf(grading) ? '' : !extra ? ` ${zero} of them counted as 0` : zero ? ` ${zero} of them counted as 0, the other ${none} too` : ` The other ${none === 1 ? 'one' : none} counted as 0`
      assert.deepEqual(old[grade].map(plain), [`${daysOf(grading)}${judge ? ` ${judgeOf(grading)}` : ''}`, `${judged + zero} of ${count}${zeros}`, `${average.toFixed(1)} over ${some(over, 'task')}`], grade)
    }
    assert.equal(await page.getByTestId('no-score').innerText(), before, 'a part is not counted a second time beside the result that holds it')
    assert.equal((await page.locator('[data-step] strong').first().innerText()), `${written(read)} of ${written(tasks)}`)
    await page.getByRole('link', { name: 'Hide them again' }).click()
    await page.waitForURL((url) => url.search === '?tab=grading')
    assert.equal((await listed(page)).length, open.length)
    // A row leads to the page of its grading, from the keyboard and from anywhere in the row.
    await page.locator(`[data-grading="${exp003.grade}"] a`).focus()
    await page.keyboard.press('Enter')
    await page.getByTestId('grade-score').waitFor()
    await page.getByLabel('Compare with', { exact: true }).waitFor()
    await page.goBack()
    await page.locator(`[data-grading="${exp003.grade}"]`).click({ position: { x: 500, y: 12 } })
    await page.waitForURL(`**/grades/${encodeURIComponent(exp003.grade)}`)
    // The page of a grading leads back to the list itself, and not to the head of a long page.
    await page.getByRole('link', { name: 'All gradings' }).click()
    await page.waitForURL((url) => url.search === '?tab=grading' && url.hash === '#all-gradings')
    const inSight = () => page.getByRole('heading', { name: 'All gradings' }).evaluate((node) => { const { top } = node.getBoundingClientRect(); return node === document.activeElement && top >= 60 && top < innerHeight / 2 })
    await page.locator('[data-grading]').first().waitFor()
    await page.waitForFunction(() => document.activeElement?.id === 'all-gradings')
    assert.ok(await inSight(), 'the list is in sight and has the focus')
    // Whoever comes back to the page lands where they left it, also after such a link.
    await page.evaluate(() => window.scrollTo(0, 900))
    await page.waitForTimeout(150)
    await page.locator('main header').getByRole('link', { name: 'Runs' }).evaluate((link) => link.click())
    await page.getByRole('heading', { name: 'Run by run' }).waitFor()
    await page.goBack()
    await page.locator('[data-grading]').first().waitFor()
    await page.waitForTimeout(700)
    near(await page.evaluate(() => window.scrollY), 900, 'the place where the reader was', 5)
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
      // On a phone a table leaves out some columns, and the others keep their numbers.
      for (const [index, title] of TITLES.entries()) {
        const kept = HEADS[index].flatMap((name, column) => (wide >= 700 || !TOO_WIDE.includes(name) ? [column] : []))
        const cells = (table) => table.map((row, line) => (line ? row.slice(1) : row))
        assert.deepEqual(cells(await numbersOf(card(sized, title))), cells(tables[index].map((row) => kept.map((column) => row[column]))), `${at}: the table of ${title}`)
      }
      assert.deepEqual(await sized.locator('[data-numbers]').evaluateAll((boxes) => boxes.map((box) => box.scrollWidth - box.clientWidth)), TITLES.map(() => 0), `${at}: a table of numbers is wider than its card`)
      for (const title of TITLES) {
        const drawing = card(sized, title).locator('[data-plot] svg')
        // Neither a line nor a word of a drawing crosses its edge.
        const crossed = await drawing.evaluate((svg) => { const edge = svg.getBoundingClientRect(); return [...svg.querySelectorAll('text, rect, circle, line')].filter((node) => { const { left, right } = node.getBoundingClientRect(); return left < edge.left - 1.5 || right > edge.right + 1.5 }).map((node) => node.textContent || node.nodeName) })
        assert.deepEqual(crossed, [], `${at}: ${title}`)
      }
      checkRows(await rowsOf(card(sized, TITLES[2])), gradings.map(({ day, average }, index) => ({ name: day, values: answers.map((all) => all[index + 1]), at: average })), 100, `${at}: ${TITLES[2]}`)
      // A number in a bar stands inside its own part, and no words lie on each other.
      const moved = card(sized, TITLES[3])
      const tight = await moved.locator('[data-pair] [data-part]').evaluateAll((rects) => rects.flatMap((rect) => { const text = rect.parentElement.querySelector('text')?.getBoundingClientRect(); const room = rect.getBoundingClientRect(); return text && (text.left < room.left || text.right > room.right || text.top < room.top - 2 || text.bottom > room.bottom + 2) ? [rect.parentElement.textContent] : [] }))
      assert.deepEqual(tight, [], `${at}: a number does not fit into its bar`)
      for (const title of [TITLES[2], TITLES[3]]) {
        const lying = await card(sized, title).locator('[data-plot] svg').evaluate((svg) => { const texts = [...svg.querySelectorAll('text')].map((node) => [node.textContent, node.getBoundingClientRect()]); return texts.flatMap(([first, one], index) => texts.slice(index + 1).filter(([, two]) => one.left < two.right - 1 && one.right > two.left + 1 && one.top < two.bottom - 4 && one.bottom > two.top + 4).map(([second]) => `${first} | ${second}`)) })
        assert.deepEqual(lying, [], `${at}: ${title}: words on words`)
      }
      const sizedBars = await barsOf(moved)
      assert.deepEqual(sizedBars.map(({ name: bar }) => bar), PAIRS.map(([, , bar]) => bar), at)
      checkBars(sizedBars, sizedBars[0].boxes.at(-1).x + sizedBars[0].boxes.at(-1).long + 1 - sizedBars[0].boxes[0].x, at)
      if (wide < 700) for (const { pair, moves } of sizedBars) assert.deepEqual(moves, [`${changeOf(pair).middle.toFixed(1)} points in the middle, ${changeOf(pair).largest.toFixed(1)} at most`], `${at}, ${pair}`)
      if (wide < 1024) {
        const narrow = Object.fromEntries(await sized.locator('[data-grading]').evaluateAll((rows) => rows.map((node) => [node.dataset.grading, node.innerText])))
        for (const grading of file.gradings) {
          const { grade, run, judge, model: of, average, base: over, tasks: all } = grading
          const zeros = zerosOf(grading)
          // With ?debug=1 the list has more than one judge, so every row names its own.
          const words = `Average ${average.toFixed(1)} over ${over < all ? `${over} of ` : all > 1 ? 'all ' : ''}${some(all, 'task')}${zeros ? `, ${zeros} of them counted as 0` : ''}${judge ? `, judged by ${judge === of ? 'itself' : judge}` : ''}`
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
      const inPublic = next.gradings.filter(({ why }) => !why)
      const by = (judge) => inPublic.filter((one) => one.judge === judge).length
      assert.ok(by('gpt-6.3-astra') > 0 && by('gpt-5.6-sol') + by('gpt-6.3-astra') === inPublic.length)
      await says(card(later, 'How one task is judged'), `${by('gpt-5.6-sol')} gradings have gpt-5.6-sol as the judge and ${by('gpt-6.3-astra')} ${by('gpt-6.3-astra') === 1 ? 'has' : 'have'} gpt-6.3-astra. In ${inPublic.filter(({ judge, model: of }) => judge === of).length} of them the judge marked the work of its own model.`)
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
