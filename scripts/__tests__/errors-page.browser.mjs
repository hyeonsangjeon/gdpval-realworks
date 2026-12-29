// The page "Errors" as a reader meets it: every square, bar and row is what the
// published runs recorded, the choice of a model and the keyboard work, the long
// texts are one click away, and all of it can be read on a phone and a desktop.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { lookAtPage } from './look-at-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const read = async (path) => JSON.parse(await readFile(new URL(`../../dist/generated/${path}`, import.meta.url), 'utf8'))
const file = await read('errors.json')
const { reports } = await read('reports-index.json')
const shown = file.runs.filter(({ hidden }) => !hidden)
const full = shown.filter(({ tasks }) => tasks === file.full)
const small = shown.filter(({ tasks }) => tasks !== file.full)
const lostIn = (runs) => runs.reduce((sum, { failed }) => sum + failed.length, 0)

async function main() {
  const browser = await chromium.launch({ headless: true })
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const errors = []
  const open = async ({ search = '?tab=errors', theme = 'light', width = 1440 } = {}) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', locale: 'ko-KR' })
    await context.addInitScript((mode) => localStorage.setItem('theme', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error}`))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`) })
    await page.goto(`${base}/${search}`)
    await card(page, 'Why did tasks not finish?').waitFor()
    return page
  }
  const card = (page, name) => page.getByRole('region', { name, exact: true })
  const data = (locator, ...names) => locator.evaluateAll((nodes, keys) => nodes.map((node) => keys.map((key) => node.dataset[key])), names)

  try {
    const page = await open()

    // 1. One row for each run, newest first, with a square for each task without an answer. A small test also shows the others.
    const why = card(page, 'Why did tasks not finish?')
    const rows = await data(why.locator('[data-run]'), 'run', 'failed')
    const commands = ({ mode }) => mode === 'codex_foundry'
    assert.deepEqual(rows, [...full.filter(commands), ...full.filter((run) => !commands(run)), ...small].map(({ run, failed }) => [run, String(failed.length)]))
    const squares = await why.locator('[data-run]').evaluateAll((groups) => groups.map((group) => group.querySelectorAll('rect').length))
    assert.deepEqual(squares, [...full.filter(commands), ...full.filter((run) => !commands(run))].map(({ failed }) => failed.length).concat(small.map(({ tasks }) => tasks)))
    // The report of each run says the same number.
    for (const [run, failed] of rows) assert.equal(Number(failed), reports.find(({ short_id }) => short_id === run).summary.error_count, run)
    const key = await why.locator('[data-key] [data-reason]').evaluateAll((nodes) => nodes.map((node) => [node.dataset.reason, Number(node.lastElementChild.textContent)]))
    assert.deepEqual(key, file.reasons.flatMap(({ id }, at) => { const tasks = full.reduce((sum, { failed }) => sum + failed.filter(([, word]) => file.words[word][1] === at).length, 0); return tasks ? [[id, tasks]] : [] }))
    assert.ok((await why.innerText()).includes(`The ${full.length} full runs together: ${lostIn(full)} times without an answer`))

    // 2. Pointing at a square names the task and the word in the record. The keyboard reads the same.
    const drawing = why.locator('[data-plot]')
    const square = await why.locator('[data-run="exp035"] rect').first().boundingBox()
    await page.mouse.move(square.x + square.width / 2, square.y + square.height / 2)
    await drawing.locator('[data-tip]').filter({ hasText: /^Too many requests.*exp035 recorded: too many requests$/s }).waitFor()
    await page.mouse.move(0, 0)
    await drawing.focus()
    await page.keyboard.press('ArrowDown')
    await drawing.getByRole('status').filter({ hasText: new RegExp(`${full[1].run} recorded: `) }).waitFor({ state: 'attached' })

    // 3. What became of the tasks: the four parts of a bar are all tasks of the run, and the tries are counted over all rounds.
    const again = await data(page.locator('[data-again]'), 'again', 'parts')
    assert.deepEqual(again.map(([run]) => run), full.map(({ run }) => run))
    for (const [run, parts] of again) {
      const { again: tries, own, failed } = full.find((one) => one.run === run)
      const found = Object.fromEntries(parts.split(', ').map((part) => part.split(' ')).map(([id, tasks]) => [id, Number(tasks)]))
      assert.equal(Object.values(found).reduce((sum, tasks) => sum + tasks, 0), file.full, run)
      assert.deepEqual([found.after ?? 0, found.own ?? 0, found.lost ?? 0], [tries?.finished ?? 0, own, failed.length], run)
      assert.ok((await page.locator(`[data-again="${run}"]`).textContent()).endsWith(tries ? `${tries.finished} of ${tries.tasks}` : '–'), run)
    }

    // 4. The kinds of work, over all full runs and then over those of one model.
    const kinds = card(page, 'In which kinds of work?')
    const sectors = async () => (await data(kinds.locator('[data-sector]'), 'sector', 'lost', 'base')).map(([name, lost, out]) => [name, Number(lost), Number(out)])
    const expected = (runs) => file.sectors.map(([name, tasks], at) => [name, runs.reduce((sum, { failed }) => sum + failed.filter(([task]) => file.tasks[task][1] === at).length, 0), tasks * runs.length]).sort()
    assert.deepEqual((await sectors()).sort(), expected(full))
    const choice = kinds.getByLabel('Runs of')
    const models = [...new Set(full.map(({ model }) => model))]
    assert.equal(await choice.locator('option').count(), models.length + 1)
    for (const model of models) {
      await choice.selectOption(model)
      const own = full.filter((run) => run.model === model)
      await kinds.getByText(own.length === 1 ? 'in one full run' : `in ${own.length} full runs`).waitFor()
      const now = await sectors()
      assert.deepEqual([...now].sort(), expected(own), model)
      const shares = now.map(([, lost, out]) => lost / out)
      assert.deepEqual(shares, [...shares].sort((a, b) => b - a), `${model}: the largest share is on top`)
    }

    // 5. The tasks that fail again and again: a square for each full run, and all of them in the table.
    const times = new Map()
    for (const { failed } of full) for (const [task] of failed) times.set(file.tasks[task][0], (times.get(file.tasks[task][0]) ?? 0) + 1)
    const often = card(page, 'Which tasks fail again and again?')
    const repeated = await data(often.locator('[data-repeated]'), 'repeated', 'times')
    assert.deepEqual(new Map(repeated.map(([id, count]) => [id, Number(count)])), new Map([...times].filter(([, count]) => count >= Math.ceil(full.length / 4))))
    assert.ok((await often.locator('[data-repeated]').evaluateAll((groups) => groups.map((group) => group.querySelectorAll('rect').length))).every((count) => count === full.length))
    await often.getByText('Show the numbers').click()
    assert.equal(await often.locator('tbody tr').count(), times.size)

    // 6. A line for each run, with the way to its page, where the texts of the AI stand.
    const table = card(page, 'Run by run')
    await table.getByRole('button', { name: `Show all ${shown.length} runs` }).click()
    assert.deepEqual((await data(table.locator('[data-row]'), 'row')).flat(), shown.map(({ run }) => run))
    const cells = await table.locator('[data-row]').evaluateAll((lines) => lines.map((line) => [...line.cells].slice(2, 6).map((cell) => cell.innerText.trim())))
    assert.deepEqual(cells, shown.map(({ tasks, failed, again: tries }) => [tasks, tasks - failed.length, failed.length, tries?.tasks ?? '–'].map(String)))
    const written = reports.filter(({ narrative }) => narrative?.failure_patterns || narrative?.recommendations).map(({ short_id }) => short_id)
    assert.deepEqual((await table.locator('[data-row]').evaluateAll((lines) => lines.map((line) => [line.dataset.row, line.lastElementChild.textContent]))), shown.map(({ run }) => [run, `${written.includes(run) ? 'Read the AI analysis of this run' : 'Open the page of this run'}: ${run}`]))
    await table.locator('[data-row="exp025"]').getByRole('link', { name: /^Read the AI analysis of this run\b.*exp025$/ }).click()
    await page.waitForURL(/\/experiments\/exp025(?:[?#]|$)/)
    await page.goBack()
    await table.locator('[data-row="exp025"]').waitFor()
    assert.equal(await table.locator('[data-row]').count(), shown.length, 'the rows are still open on the way back')

    // 7. The page is three to four screens long, and starts with its charts.
    await page.reload()
    await card(page, 'Run by run').waitFor()
    await page.waitForLoadState('networkidle')
    const [height, first] = await page.evaluate(() => [document.documentElement.scrollHeight, document.querySelector('[data-plot]').getBoundingClientRect().top + window.scrollY])
    assert.ok(height < 3600 && first < 600, `the page is ${height} pixels high and its first chart starts at ${first}`)
    await page.context().close()

    // 8. With ?debug=1 the runs that the site leaves out are there too, one of them without any failure.
    const hidden = await open({ search: '?tab=errors&debug=1' })
    assert.equal(await hidden.locator('[data-run]').count(), file.runs.length)
    await hidden.context().close()

    // 9. It can be read at every size, in both themes, with everything unfolded.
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
      assert.doesNotMatch(await sized.locator('main').innerText(), /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]|NaN|undefined/, at)
      await sized.context().close()
      return [...(found.sideways > 0 ? [`${at}: ${found.sideways} pixels too wide`] : []), ...['small', 'out', 'over', 'faint'].flatMap((kind) => found[kind].map((words) => `${at}: ${kind}: ${words}`))]
    }))).flat()
    assert.equal(wrong.length, 0, `\n${wrong.join('\n')}`)

    // 10. Without its file the page says so, and nothing else breaks.
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await context.route('**/generated/errors.json*', (route) => route.fulfill({ status: 404, body: '' }))
    const missing = await context.newPage()
    await missing.goto(`${base}/?tab=errors`)
    await missing.getByRole('alert').filter({ hasText: 'The page could not be loaded (the server answered 404).' }).waitFor()
    await context.close()

    assert.deepEqual(errors, [])
    console.log(`errors page: ${shown.length} runs, ${lostIn(shown)} squares and 7 sizes checked`)
  } finally {
    await browser.close()
    await server.close()
  }
}

await main()
