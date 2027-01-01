// The page of one grading as a reader meets it: the drawings say what the
// published grade says, the table can be sorted and narrowed down, another run can
// be set beside it, and all of it can be read on a phone and a desktop in both themes.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const read = async (path) => JSON.parse(await readFile(new URL(`../../dist/generated/${path}`, import.meta.url), 'utf8'))
const file = await read('results.json')
const { runs: judgedRuns } = await read('gradings.json')
const index = await read('grades-index.json')
const idOf = (experiment) => index.find((row) => row.experiment_id === experiment && row.judge_model === 'gpt-5.6-sol').id
const exact = (task) => (task.error || task.avg_score === null ? null : task.pct_exact ?? task.avg_score * 100)
const sum = (values) => values.reduce((total, value) => total + value, 0)

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const open = async (path, { theme = 'light', width = 1280, height = 900, shown = '[data-task]' } = {}) => {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await page.goto(`${base}${path}`)
    await page.locator(shown).first().waitFor()
    return page
  }
  const card = (page, name) => page.getByRole('region', { name, exact: true })
  const numbers = (locator, name) => locator.evaluateAll((nodes, key) => nodes.map((node) => Number(node.dataset[key])), name)

  try {
    // 1. Every full run: the figures, the bars, the squares and the rows are those of the grade.
    await Promise.all(file.runs.map(async (run, place) => {
      const grade = await read(`grades/${run.grade}.json`)
      const page = await open(`/grades/${run.grade}`)
      const judged = grade.tasks.filter((task) => exact(task) !== null && task.reached_judge !== false)
      const score = await page.getByTestId('grade-score').innerText()
      for (const part of [run.average.toFixed(1), run.counted < 220 ? `${run.counted} of 220 tasks` : 'all 220 tasks', ...(run.counted < 220 ? [run.all.toFixed(1)] : [])]) assert.ok(score.includes(part), `${run.run} does not say "${part}": ${score}`)
      assert.equal(await page.getByTestId('judge-is-solver').count(), run.model === run.judge ? 1 : 0, `${run.run}: does the judge mark its own model?`)
      assert.ok(score.includes('not a ranking'), run.run)
      // Every mark on the line stands at its number: the hollow point, the full one and the triangles.
      const [dots, tips] = await page.getByTestId('grade-score').locator('[data-plot] svg').evaluate((svg) => {
        const at = (x) => (100 * (x - 8)) / (svg.viewBox.baseVal.width - 16)
        return [[...svg.querySelectorAll('circle')].map((dot) => at(Number(dot.getAttribute('cx')))), [...svg.querySelectorAll('path')].map((tip) => at(Number.parseFloat(tip.getAttribute('d').slice(1)) + 5.5))]
      })
      const stands = (found, wanted) => assert.ok(found.length === wanted.length && found.every((one, index) => Math.abs(one - wanted[index]) < 0.1), `${run.run}: drawn at ${found}, not at ${wanted}`)
      stands(dots, [...(run.counted < 220 ? [run.all] : []), run.average])
      stands(tips, file.runs.filter((other) => other !== run).map(({ average }) => average))
      const bars = await numbers(page.locator('[data-step]'), 'step')
      assert.deepEqual(bars, Array.from({ length: 10 }, (_, step) => judged.filter((task) => Math.min(9, Math.floor(exact(task) / 10)) === step).length), run.run)
      const causes = await page.locator('[data-why]').evaluateAll((nodes) => nodes.map((node) => [node.dataset.why, Number(node.lastElementChild.textContent)]))
      for (const kind of ['zero', 'none']) assert.equal(sum(causes.filter(([one]) => one === kind).map(([, tasks]) => tasks)), run[kind], `${run.run}: ${kind}`)
      // Where our own grader is a reason, the page says what it is.
      const ours = await page.locator('[data-why]').evaluateAll((nodes) => nodes.some((node) => node.textContent.startsWith('Our grader')))
      assert.equal((await page.locator('main').innerText()).includes('Our grader is the program that picks the files and hands them to the judge.'), ours, run.run)
      assert.equal(await page.locator('[data-task]').count(), 25)
      await page.getByRole('button', { name: 'Show all 220 tasks' }).click()
      assert.equal(new Set(await page.locator('[data-task]').evaluateAll((rows) => rows.map((row) => row.dataset.task))).size, 220)
      const picker = page.getByLabel('Compare with')
      assert.equal(await picker.locator('option').count(), file.runs.filter(({ judge }) => judge === run.judge).length)
      // At first it stands beside the run with which it shares the most judged tasks.
      const shares = file.runs.map((other, at) => (other === run || other.judge !== run.judge ? -1 : file.tasks.filter(([, , , , states]) => states[place] === 'j' && states[at] === 'j').length))
      assert.equal(await picker.inputValue(), file.runs[shares.indexOf(Math.max(...shares))].run, run.run)
      // Each of the lowest tasks leads to its answer.
      const lowest = await page.locator('[data-weak]').evaluateAll((rows) => rows.map((row) => [row.dataset.weak, row.querySelector('a')?.getAttribute('href')]))
      assert.equal(lowest.length, 10)
      for (const [id, href] of lowest) assert.ok(href?.endsWith(`/experiments/${run.run}?task=${id}`), `${run.run}: ${id} leads to ${href}`)
      await page.context().close()
    }))

    // 2. The two newest models side by side stand on the tasks of the first page, without the crossed ones.
    const [one, two] = file.pair.runs.map((place) => file.runs[place])
    const page = await open(`/grades/${two.grade}?with=${one.run}`)
    assert.equal(await page.getByLabel('Compare with').inputValue(), one.run)
    const kinds = card(page, 'In which kinds of work?')
    const compared = file.pair.tasks - file.pair.marked.length
    // The page leaves the marked answers out, and says so with their number.
    const [lead, crossed] = [await kinds.innerText(), file.pair.marked.length]
    assert.ok(lead.includes(` tasks that the judge read for both${crossed ? `, without the ${crossed === 1 ? '1 answer that holds' : `${crossed} answers that hold`} content of the answer key` : ''}.`), lead)
    await kinds.getByText('Show the numbers').click()
    const counted = await kinds.locator('tbody tr').evaluateAll((rows) => rows.map((row) => Number(row.children[1].textContent)))
    // The first page also counts a 0 that no judge gave: it needs an answer from both, this needs a judge for both.
    assert.ok(sum(counted) <= compared && sum(counted) >= compared - two.zero - one.zero, `${sum(counted)} of ${compared}`)
    assert.equal(lead.includes(`Over all ${two.judged} judged tasks the averages and their order can differ`), two.judged > sum(counted), lead)
    // The dots stand the way round that the numbers say, and beside their own sector.
    const drawn = await kinds.locator('[data-sector]').evaluateAll((groups) => groups.map((group) => ({ dots: [...group.querySelectorAll('circle')].map((dot) => Number(dot.getAttribute('cx'))), off: Math.abs(group.querySelector('text').getAttribute('y') - group.querySelector('circle').getAttribute('cy')) })))
    const said = await kinds.locator('tbody tr').evaluateAll((rows) => rows.map((row) => row.children[2].textContent - row.children[3].textContent))
    drawn.forEach(({ dots: [theirs, ours], off }, row) => { assert.ok(off < 6, `the name in row ${row}`); if (Math.abs(said[row]) > 0.1) assert.equal(Math.sign(ours - theirs), Math.sign(said[row]), `dots of row ${row}`) })
    // A marked answer can have any score, so all rows first.
    await page.getByRole('button', { name: 'Show all 220 tasks' }).click()
    for (const id of file.pair.marked) assert.match(await page.locator(`[data-task="${id}"]`).innerText(), /do not compare/, id)
    // The column is this score minus the other one.
    const scoresOf = new Map(file.tasks.map(([id, , , scores]) => [id, scores]))
    const gaps = (await page.locator('[data-task]').evaluateAll((rows) => rows.map((row) => [row.dataset.task, row.children[3].textContent.replace('\u2212', '-')]))).filter(([, gap]) => /\d/.test(gap))
    assert.equal(gaps.length, sum(counted))
    for (const [id, gap] of gaps) assert.ok(Math.abs(Number(gap) - (scoresOf.get(id)[file.pair.runs[1]] - scoresOf.get(id)[file.pair.runs[0]])) < 0.52, `${id}: ${gap}`)
    await page.getByLabel('Compare with').selectOption('none')
    assert.equal(new URL(page.url()).search, '?with=none')
    assert.equal(await page.getByRole('columnheader', { name: /^Against/ }).count(), 0)
    await page.reload()
    await page.getByLabel('Compare with').waitFor()
    assert.equal(await page.getByLabel('Compare with').inputValue(), 'none', 'the address keeps the choice')

    // 3. The table: sort by a column, narrow down, search, and back to all of it.
    const scores = async () => (await page.getByTestId('task-score').allInnerTexts()).map((text) => Number.parseFloat(text.split('\n').at(-1)))
    const up = await scores()
    assert.deepEqual(up, [...up].sort((a, b) => a - b))
    const header = page.getByRole('columnheader', { name: 'Judged score', exact: true })
    assert.equal(await header.getAttribute('aria-sort'), 'ascending')
    await header.getByRole('button').click()
    assert.equal(await header.getAttribute('aria-sort'), 'descending')
    const down = await scores()
    assert.deepEqual(down, [...down].sort((a, b) => b - a))
    assert.ok(down[0] > 95)
    const sector = await page.getByLabel('Kind of work', { exact: true }).locator('option').nth(1).textContent()
    await page.getByLabel('Kind of work', { exact: true }).selectOption({ label: sector })
    const status = page.getByRole('region', { name: 'All 220 tasks' }).getByRole('status')
    await status.filter({ hasText: /^\d+ of 220 tasks fit\.$/ }).waitFor()
    assert.ok((await page.locator('[data-task]').allInnerTexts()).every((text) => text.includes(sector)))
    await page.getByLabel('Search by job or task id').fill('no such job')
    await page.getByText('No task fits.').waitFor()
    await page.getByRole('button', { name: 'Show all tasks' }).click()
    await status.filter({ hasText: 'Click a column name to sort by it.' }).waitFor()
    assert.doesNotMatch(await page.locator('main').innerText(), /\bsectors?\b/i, 'the page has one word for the kind of work')

    // 3b. A job leads to its task on the page of the run, and the way back leads to the same rows.
    await page.getByLabel('Search by job or task id').fill('editors')
    await status.filter({ hasText: /^\d+ of 220 tasks fit\.$/ }).waitFor()
    const left = await page.locator('[data-task]').evaluateAll((rows) => rows.map((row) => row.dataset.task))
    await page.locator(`[data-task="${left[0]}"]`).getByRole('link').first().click()
    await page.getByRole('dialog').waitFor()
    assert.ok(page.url().endsWith(`/experiments/${two.run}?task=${left[0]}`), page.url())
    await page.goBack()
    await page.waitForFunction((count) => document.querySelectorAll('[data-task]').length === count, left.length)
    assert.equal(await page.getByLabel('Search by job or task id').inputValue(), 'editors')
    await page.getByLabel('Search by job or task id').fill('')

    // 4. The keyboard reads a drawing.
    const drawing = card(page, 'How are the scores spread?').locator('[data-plot]')
    await drawing.focus()
    await page.keyboard.press('ArrowRight')
    await drawing.getByRole('status').filter({ hasText: /^\d+ tasks?\. .+ points$/ }).waitFor({ state: 'attached' })
    assert.doesNotMatch(await page.locator('body').innerText(), /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/)
    await page.context().close()

    // 4b. A click on a model far down the first page opens its grading at the top, under a name of its own, and the way back keeps the place.
    const phone = await open('/', { width: 390, height: 664, shown: '[data-card]' })
    const link = phone.locator(`a[href$="${two.grade}"]`).first()
    await link.scrollIntoViewIfNeeded()
    const from = await phone.evaluate(() => window.scrollY)
    assert.ok(from > 300, `the link stands at ${from}`)
    await link.click()
    await phone.getByTestId('grade-score').waitFor()
    assert.equal(await phone.evaluate(() => window.scrollY), 0)
    assert.match(await phone.title(), new RegExp(`${two.run}\\) \\| GDPVal RealWorks Dashboard$`))
    await phone.goBack()
    await phone.locator(`a[href$="${two.grade}"]`).first().waitFor()
    await phone.waitForFunction((place) => Math.abs(window.scrollY - place) < 40, from)
    assert.equal(await phone.title(), 'GDPVal RealWorks Dashboard')
    await phone.context().close()

    // 5. A part of a run is not compared, says how few tasks it has, and draws no picture that needs many.
    const few = await open(`/grades/${idOf('exp063_sol_marked6')}`)
    assert.match(await few.getByTestId('grade-score').innerText(), /too few for a ± range/)
    assert.equal(await few.getByLabel('Compare with').count(), 0)
    assert.equal(await few.locator('[data-step], [data-sector]').count(), 0)
    assert.equal(await few.locator('[data-weak]').count(), 0)
    // Its run has no page of its own: the grading leads to the answers, and no job looks like a link.
    assert.match(await few.getByTestId('grade-answers').getAttribute('href'), /^https:\/\/huggingface\.co\/datasets\/HyeonSang\/exp063_sol_marked6/)
    assert.equal(await few.locator('[data-task] a').count(), 0)
    await few.context().close()

    // 5b. Every grading of a part of the tasks says at the top which run it is: its sentence, its days and what it finished.
    const heads = []
    for (const run of judgedRuns.filter(({ tasks }) => tasks < 220)) {
      const one = await open(`/grades/${run.grade}`)
      await one.getByTestId('grade-run-ran').waitFor()
      assert.equal(await one.getByTestId('grade-run-different').innerText(), run.different, run.run)
      const finished = run.finished < run.tasks ? `${run.finished} of ${run.tasks} tasks` : `all ${run.tasks} tasks`
      assert.match(await one.getByTestId('grade-run-ran').innerText(), new RegExp(`^The run.* \\d{4},? finished ${finished}${run.seconds === null ? '' : ' in .+'}\\.`), run.run)
      assert.ok((await one.locator('main h1').innerText()).endsWith(` ${run.run}`), `${run.run} does not stand beside its title`)
      await one.getByRole('navigation', { name: 'Where you are' }).getByRole('link', { name: 'All runs' }).waitFor()
      heads.push((await one.locator('header h1').locator('..').innerText()))
      await one.context().close()
    }
    assert.equal(new Set(heads).size, heads.length, 'two gradings have the same head')

    // 5c. The short name of a run leads to its listed grading, and a name that does not exist to a page with a way out.
    const short = await open(`/grades/${two.run}?debug=1`)
    assert.ok(decodeURIComponent(short.url()).endsWith(`/grades/${two.grade}?debug=1`), short.url())
    await short.context().close()
    for (const name of ['exp777', 'no-such-grade', `${two.grade}__${'x'.repeat(200)}`]) {
      const nowhere = await open(`/grades/${name}`, { shown: '[data-testid="not-found"]', width: 360 })
      assert.match(await nowhere.locator('main').innerText(), /Grade result not found/)
      assert.ok(await nowhere.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: the page is too wide`)
      await nowhere.getByRole('link', { name: 'list of all runs' }).waitFor()
      await nowhere.context().close()
    }

    // 5d. The score needs only the grading's own file: not the index, and it waits for neither of the other two files.
    const slow = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const early = await slow.newPage()
    const asked = []
    early.on('request', (request) => asked.push(request.url()))
    for (const name of ['results.json', 'gradings.json']) await early.route(`**/generated/${name}`, () => {})
    await early.goto(`${base}/grades/${two.grade}`)
    assert.ok((await early.getByTestId('grade-score').innerText()).includes(two.average.toFixed(1)))
    assert.deepEqual(asked.filter((url) => url.includes('grades-index')), [], 'the page asked for the whole index')
    await slow.close()

    // 6. It can be read at every size, in both themes, with everything unfolded.
    const kindsOfPage = [file.runs.at(-1).grade, file.runs[0].grade, idOf('exp063_sol_marked6'), 'dummy_gpt5_baseline']
    const wrong = (await Promise.all(kindsOfPage.flatMap((id) => [[320, 'dark'], [390, 'light'], [768, 'dark'], [1440, 'light']].map(async ([width, theme]) => {
      const sized = await open(`/grades/${id}`, { width, theme })
      await sized.waitForLoadState('networkidle')
      await sized.evaluate(() => document.fonts.ready)
      await sized.locator('details').evaluateAll((folds) => folds.forEach((fold) => { fold.open = true }))
      const rest = sized.getByRole('button', { name: /^Show all \d+ tasks$/ })
      if (await rest.count()) await rest.click()
      await sized.waitForTimeout(700)
      assert.equal(await sized.getByRole('button', { name: /^$/ }).count(), 0, `${id.slice(0, 12)}, ${width}: a button without a name`)
      const found = await sized.evaluate(lookAtPage)
      const at = `${id.slice(0, 12)}, ${width}, ${theme}`
      assert.equal(found.dark, theme === 'dark', at)
      await sized.context().close()
      return [...(found.sideways > 0 ? [`${at}: ${found.sideways} pixels too wide`] : []), ...['small', 'out', 'over', 'faint'].flatMap((kind) => found[kind].map((words) => `${at}: ${kind}: ${words}`))]
    })))).flat()
    assert.equal(wrong.length, 0, `\n${wrong.join('\n')}`)

    assert.deepEqual(errors, [])

    // On a small phone the last column is not cut: of a −24 it would leave a −2. Such a phone has 360 pixels, and a next model may have a longer name.
    for (const run of file.runs) {
      const phone = await open(`/grades/${run.grade}`, { width: 350 })
      await phone.getByRole('button', { name: /^Show all \d+ tasks$/ }).click()
      for (const other of await phone.getByLabel('Compare with').locator('option').evaluateAll((options) => options.map(({ value }) => value))) {
        await phone.getByLabel('Compare with').selectOption(other)
        const [table, room] = await phone.locator('[data-task]').first().evaluate((row) => [row.closest('table').scrollWidth, row.closest('table').parentElement.clientWidth])
        assert.ok(table <= room, `${run.run} beside ${other}: a table of ${table} pixels in ${room}`)
      }
      await phone.context().close()
    }

    // 7. Without the file of the first page the grading still stands there, with its tasks and no comparison.
    const lone = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const bare = await lone.newPage()
    await bare.route('**/generated/results.json', (route) => route.fulfill({ status: 503, body: '' }))
    await bare.goto(`${base}/grades/${two.grade}`)
    await bare.locator('[data-task]').first().waitFor()
    assert.equal(await bare.locator('[data-task]').count(), 25)
    assert.equal(await bare.getByLabel('Compare with').count(), 0)
    await lone.close()

    console.log(`grade page: ${file.runs.length} full runs and ${kindsOfPage.length} kinds of page checked`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
