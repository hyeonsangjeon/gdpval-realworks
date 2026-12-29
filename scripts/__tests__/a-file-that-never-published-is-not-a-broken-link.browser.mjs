/**
 * Deliverable file links on a run that never uploaded, checked in a browser.
 *
 * The task modal has always rendered every deliverable as a green "↓ Open"
 * pointing at `HyeonSang/<experiment_id>/resolve/main/<path>`. That dataset is
 * created by step 7, and a `dry_run` dispatch skips step 7 — so for such a run
 * the dataset does not exist and every one of those links is a 404. Measured
 * against the real hub before this file was written:
 *
 *   404  HyeonSang/exp034_codex_foundry_trial30/resolve/main/deliverable_files/…/soap_note_cs_2024-03-01.md
 *   404  HyeonSang/exp034_codex_foundry_trial30/resolve/main/self_report.json
 *
 * exp034 lists 107 of them across 22 of its 30 tasks. The self-report half of
 * that was fixed by serving the payload from this build; the files cannot be —
 * they are megabytes of .wav and .pdf living only in the workflow artifact, and
 * committing them is not a route. So the fix is to stop claiming a route
 * exists. A dead download link reads as "this run produced nothing"; the files
 * were produced, and the page has to say which of those two it means.
 *
 * Three states, and this file exists to keep them apart:
 *
 *   step7_upload_requested   a link. The dataset was asked for.
 *   dry_run_no_step7         a filename and a note. No dataset, no URL.
 *   (field absent)           a link. The v1 reports fetched from the hub
 *                            predate the field — "does not say" is not
 *                            "did not publish", and 26 published runs are in
 *                            exactly that state.
 *   composed_from_parts      a link per row into its part's dataset at the
 *                            pinned revision. exp042 has no dataset of its
 *                            own; each row names the run that holds its files.
 *
 * The first three payloads are synthetic and served by route interception. The
 * composed entry is the real built exp042 payload and grade card, read from
 * `public/generated/`; every request to HuggingFace is recorded and aborted, and
 * the run asserts none was made. No model is called.
 *
 * A made-up `composed-report-v2` entry follows, served the same way: the notes,
 * the comparison and the booked amounts its reader needs are on both its pages.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { V2_BLOCKS, V2_ID, V2_SHORT_ID, asV2 } from './fixtures/composed_report_v2.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const reportsPath = new URL('../../public/generated/reports-index.json', import.meta.url)
const GENERATED = join(ROOT, 'public', 'generated')

const COMPOSED_SHORT_ID = 'exp042'
const COMPOSED_ID = 'exp042_sol_full220'
const READOUT_URL =
  'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/sol220_readout_20261128.md'

/** Must match DELIVERABLES_NOT_PUBLISHED_NOTE in src/pages/ExperimentDetail.tsx. */
const NOT_PUBLISHED_NOTE =
  'This run was not uploaded to the hub — the files are in the run artifact and have no download URL'
/** Must match HF_BASE in src/hooks/useReports.ts. */
const HF_BASE = 'https://huggingface.co/datasets/HyeonSang'

const SHORT_ID = 'exp027'
const REPORTS_INDEX_GLOB = '**/generated/reports-index.json*'
const REPORT_GLOB = '**/resolve/main/self_report.json*'
const GRADES_GLOB = '**/generated/grades-index.json*'

/**
 * Nested, spaced, and extensioned on purpose.
 *
 * The unlinked branch has to reduce a path to a filename the same way the link
 * branch does — `relPath.split('/').pop()` — and a flat `a.xlsx` fixture would
 * pass whether it did or not. These are the shapes exp034 actually recorded.
 */
const FILES = [
  'deliverable_files/t-files/ECID Board Meeting Talking Points.pdf',
  'deliverable_files/t-files/stems/Deja Vu - Bass Stem.wav',
  'deliverable_files/t-files/generate_ecid_pdfs.py',
]
const FILENAMES = FILES.map((path) => path.split('/').pop())

/** A reference file is hosted by the base dataset, which exists either way. */
const REFERENCE_URL =
  'https://huggingface.co/datasets/openai/gdpval/resolve/main/reference_files/brief.pdf'

const task = (taskId, { deliverables, references = [] }) => ({
  task_id: taskId,
  sector: 'Finance',
  occupation: 'Accountant',
  status: 'success',
  success: true,
  retried: false,
  files_count: deliverables.length,
  qa_score: 9,
  qa_passed: true,
  qa_issues: [],
  qa_suggestion: '',
  latency_ms: 42_000,
  instruction: `${taskId} instruction`,
  deliverable_files: deliverables,
  reference_file_urls: references,
})

const payload = () => ({
  short_id: SHORT_ID,
  task_results: [
    task('t-files', { deliverables: FILES, references: [REFERENCE_URL] }),
    task('t-nofiles', { deliverables: [] }),
  ],
})

// ── Assertions ──────────────────────────────────────────────────────────────

const section = (page) => page.locator('[data-testid="deliverable-files"]')

async function openTask(page, taskId) {
  // The modal's own backdrop covers the table, so a second open on the same
  // page load would time out clicking through it rather than reporting
  // anything about deliverables.
  const close = page.locator('[data-testid="task-modal-close"]')
  if (await close.count()) {
    await close.click()
    await close.waitFor({ state: 'detached' })
  }
  await page
    .locator('tbody tr')
    .filter({ has: page.locator('td[data-cost-field]') })
    .filter({ hasText: taskId })
    .first()
    .click()
  await page.locator('[data-testid="task-cost"]').waitFor()
}

/** Every file is named, whichever branch rendered it. Nothing may be hidden. */
async function assertAllFilesNamed(page, label) {
  const text = await section(page).innerText()
  // Case-insensitive: the header carries `uppercase`, so `innerText` reads it
  // back as the browser paints it, not as the source spells it.
  assert.match(text, /📦 Deliverable Files \(3\)/i, label)
  for (const filename of FILENAMES) {
    assert.ok(text.includes(filename), `${label}: ${filename} is not on screen`)
  }
}

async function assertLinked(page, experimentId, label) {
  await assertAllFilesNamed(page, label)

  const links = section(page).locator('a')
  assert.equal(await links.count(), FILES.length, `${label}: wrong link count`)
  const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
  assert.deepEqual(
    hrefs,
    FILES.map((path) => `${HF_BASE}/${experimentId}/resolve/main/${path}`),
    `${label}: link targets`,
  )

  assert.equal(
    await page.locator('[data-testid="deliverables-not-published"]').count(),
    0,
    `${label}: a run that uploaded must not carry the "not published" note`,
  )
  assert.doesNotMatch(await section(page).innerText(), /Recorded/, label)
}

async function assertUnlinked(page, label) {
  await assertAllFilesNamed(page, label)

  // The whole point: not one anchor in this section, so nothing offers a
  // download that would 404.
  assert.equal(
    await section(page).locator('a').count(),
    0,
    `${label}: a run that never uploaded must offer no download link`,
  )
  assert.equal(
    await section(page).locator('[href]').count(),
    0,
    `${label}: no element in the section may carry an href`,
  )

  const unlinked = section(page).locator('[data-deliverable-unlinked]')
  assert.equal(await unlinked.count(), FILES.length, `${label}: wrong row count`)
  assert.deepEqual(
    await unlinked.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-deliverable-unlinked')),
    ),
    FILENAMES,
    `${label}: rows must name the file, not the path`,
  )

  const note = page.locator('[data-testid="deliverables-not-published"]')
  assert.equal(await note.count(), 1, `${label}: missing the note`)
  assert.equal((await note.innerText()).trim(), NOT_PUBLISHED_NOTE, `${label}: note text`)
}

/**
 * The reference files are a different dataset — `openai/gdpval` — and it is
 * there whether or not this run published. Withdrawing those links too would
 * be the same mistake in the other direction.
 */
async function assertReferenceLinksSurvive(page, label) {
  const reference = page.locator(`a[href="${REFERENCE_URL}"]`)
  assert.equal(await reference.count(), 1, `${label}: the reference file link was withdrawn`)
}

/** A task with no deliverables renders no section at all, as it always has. */
async function assertNoSectionWithoutFiles(page, label) {
  assert.equal(await section(page).count(), 0, `${label}: empty list must render nothing`)
}

// ── The composed entry: every file in the run that holds it ────────────────

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/

/** Every text node, `document.title` and every attribute, hidden or not: the dashboard routes are English. */
async function assertNoHangul(page, where) {
  const hits = await page.evaluate((source) => {
    const re = new RegExp(source)
    const found = []
    if (re.test(document.title)) found.push(`document.title: ${document.title}`)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (re.test(node.nodeValue)) found.push(`text: ${node.nodeValue.trim().slice(0, 80)}`)
    }
    for (const el of document.querySelectorAll('*')) {
      for (const attr of el.attributes) {
        if (re.test(attr.value)) found.push(`${el.tagName.toLowerCase()}[${attr.name}]: ${attr.value.slice(0, 80)}`)
      }
    }
    return found
  }, HANGUL.source)
  assert.deepEqual(hits, [], `${where}: Korean on a dashboard route`)
}

/** The grade page keeps its notes and the work of the judge folded. */
async function openFolds(page) {
  await page.locator('details:has(> summary h2)').evaluateAll((folds) => folds.forEach((fold) => { fold.open = true }))
}

const readGenerated = async (...parts) => JSON.parse(await readFile(join(GENERATED, ...parts), 'utf8'))

/** A part card as the index carries it, minus the item rows nothing here reads. */
async function lightCard(id) {
  const card = await readGenerated('grades', `${id}.json`)
  delete card.tasks_v1
  return card
}

async function composedEntry(browser, base) {
  const composite = await readGenerated('grades', `${COMPOSED_ID}.json`)
  const report = await readGenerated('reports', `${COMPOSED_SHORT_ID}.json`)
  const parts = report.meta.parts
  const partCards = await Promise.all(composite.composite.parts.map((p) => lightCard(p.grade_id)))
  const index = await readGenerated('grades-index.json')
  const exp036 = index.filter((g) => g.experiment_id === 'exp036_sol_fixed5')
  assert.ok(exp036.length >= 1, 'the exp036 pilot card is gone from the index')
  const exp036Cards = await Promise.all(exp036.map((g) => lightCard(g.id)))

  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    // A Korean browser: the dashboard routes must still render English, dates included.
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  })
  await context.addInitScript(() => localStorage.setItem('gdpval-about-seen', 'true'))
  const page = await context.newPage()
  const consoleErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`))

  const hfRequests = []
  await context.route('https://huggingface.co/**', (route) => {
    hfRequests.push(route.request().url())
    return route.abort()
  })
  const grades = { list: [composite] }
  await context.route(GRADES_GLOB, (route) => route.fulfill({ json: grades.list }))

  try {
    // 1. The experiment page: one dataset button per part, the composition panel.
    await page.goto(`${base}/experiments/${COMPOSED_SHORT_ID}`)
    await page.locator('[data-testid="cost-summary"]').waitFor()
    await page.locator('[data-testid="composition"]').waitFor()
    // The judged-only figures arrive with the grade card, a second fetch.
    await page.locator('[data-testid="composition-figures"]', { hasText: '86.46' }).waitFor()
    await assertNoHangul(page, `/experiments/${COMPOSED_SHORT_ID}`)
    const partLinks = await page.locator('[data-testid="hf-part-link"]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    assert.deepEqual(partLinks, parts.map((p) => `${HF_BASE}/${p.experiment_id}/tree/${p.revision}`))
    assert.equal(await page.locator(`a[href="${HF_BASE}/${COMPOSED_ID}"]`).count(), 0)
    const panel = await page.locator('[data-testid="composition"]').innerText()
    for (const figure of ['205/220', '215/220', '86.30', '86.46', '79.63', '83.71', '20261122.23.1']) {
      assert.ok(panel.includes(figure), `the composition panel does not show ${figure}`)
    }
    assert.equal(
      await page.locator('[data-testid="composition-readout-link"]').getAttribute('href'),
      READOUT_URL,
    )
    // exp042 was published before a payload carried reading notes, a comparison or booked amounts.
    for (const id of ['composed-reading', 'composition-comparison']) {
      assert.equal(await page.locator(`[data-testid="${id}"]`).count(), 0, `exp042 shows ${id}`)
    }
    // The dated note about the answer key stands in a box of its own, with its record, and the marked rows say so.
    const answerKey = async (where) => {
      const note = page.locator('[data-testid="answer-key-note"]')
      assert.match(await note.innerText(), /a mistake in our own setup[\s\S]+in the model's answers to 4 of these 220 tasks/, where)
      assert.match(await note.locator('a').getAttribute('href'), /\/answer_key_on_runner_20261225\.md$/, where)
      // All of them: a table that stopped at 50 rows once left out f2986c1f and passed a test for "some mark".
      const marked = await page.locator('td, th', { has: page.locator('[data-testid="answer-key-mark"]') })
        .evaluateAll((cells) => cells.map((cell) => cell.textContent.match(/[0-9a-f]{8}/)?.[0]))
      assert.deepEqual(marked.sort(), ['02aa1805', '0353ee0c', '1d4672c8', 'f2986c1f'], `${where}: marked rows`)
    }
    await answerKey(`/experiments/${COMPOSED_SHORT_ID}`)
    assert.doesNotMatch(await page.locator('[data-testid="composition-money"]').innerText(), /USD/)
    // Its name lists its runs. On one line that pushed the page wider than a tablet or a small laptop; on a phone the
    // model, the mode and the badge did.
    for (const width of [360, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 })
      const [wide, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
      assert.ok(wide <= screen, `at ${width} px the page is ${wide} px wide`)
    }
    // The date and duration are a range and a sum over four runs, said so.
    const runTime = await page.locator('[data-testid="header-run-time"]').innerText()
    assert.ok(runTime.includes('2026-11-10 – 2026-11-27'), `header date is not the parts' range: ${runTime}`)
    assert.ok(runTime.includes('Σ 4 runs 2100m 36s'), `header duration is not labelled a sum: ${runTime}`)
    // The superseded attempts' booked amounts are in the readout; the cost
    // table holds only their receipts.
    const superseded = await page.locator('[data-testid="composition-superseded"]').innerText()
    assert.ok(superseded.includes('stay in the parent runs and the readout'), superseded)
    assert.ok(superseded.includes('receipts for these 10 rows'), superseded)
    // The codes beside them are the readout's own words, so the page says what each one means.
    assert.ok(superseded.includes('unclassified_failure: the run recorded no cause, and its job log names a fault on the Azure side'), superseded)
    const costNote = await page.locator('[data-testid="cost-composed-note"]').innerText()
    assert.ok(costNote.includes('230'), 'the cost note does not count the 230 attempt rows')
    // The card's own counts are attempt rows too: 230 of them on a 220-task entry, never 230 tasks.
    const costText = await page.locator('[data-testid="cost-summary"]').innerText()
    assert.ok(costText.includes('230 / 230 attempt rows'), costText)
    assert.doesNotMatch(costText, /\b(?:15|17|230) tasks\b/, costText)
    assert.equal(
      await page.locator('[data-testid="composition-grade-link"]').count(),
      parts.length,
    )

    // The Grade column holds the card's own score for each task, and no judged entry says "pending".
    const gradeOf = (task) => (task.avg_score == null ? 'Not judged'
      : typeof task.pct_exact === 'number' ? `${task.pct_exact.toFixed(1)}%` : `${(task.avg_score * 100).toFixed(0)}%`)
    const gradeColumn = await page.locator('[data-task-grade]')
      .evaluateAll((nodes) => nodes.map((node) => [node.dataset.taskGrade, node.textContent.trim()]))
    assert.deepEqual(gradeColumn.sort(), composite.tasks.map((task) => [task.task_id, gradeOf(task)]).sort())
    assert.equal(gradeColumn.filter(([, text]) => text === 'Not judged').length, 7)

    // 2. One task with files from each part: every link into that part's dataset.
    let modalChecked = false
    for (const part of parts) {
      const row = report.task_results.find((t) => t.part === part.experiment_id && t.deliverable_files?.length)
      assert.ok(row, `${part.experiment_id} has no row with files`)
      await openTask(page, row.task_id)
      if (!modalChecked) {
        await assertNoHangul(page, `/experiments/${COMPOSED_SHORT_ID} task modal ${row.task_id}`)
        modalChecked = true
      }
      const hrefs = await section(page).locator('a')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
      assert.deepEqual(
        hrefs,
        row.deliverable_files.map((p) => `${HF_BASE}/${part.experiment_id}/resolve/${part.revision}/${p}`),
        `${part.experiment_id}: file links`,
      )
      assert.equal(await page.locator('[data-testid="deliverables-not-published"]').count(), 0)
      const external = await page.locator('[data-testid="external-grade"]').innerText()
      assert.ok(external.includes(gradeOf(composite.tasks.find((task) => task.task_id === row.task_id))), external)
      const partLine = await page.locator('[data-testid="task-part"]').innerText()
      assert.ok(partLine.includes(part.experiment_id), `${row.task_id}: the modal does not name its part`)
      assert.ok(partLine.includes(part.revision.slice(0, 8)), `${row.task_id}: the modal does not name the revision`)
      // Links to our own grade page carry the id too, and that page exists. A dataset link is absolute.
      const anyComposed = await page.locator('a[href^="http"]').evaluateAll(
        (nodes, id) => nodes.filter((node) => node.getAttribute('href').includes(id)).length,
        COMPOSED_ID,
      )
      assert.equal(anyComposed, 0, 'a link points into a dataset that does not exist')
    }

    // 3. The grade card's page names its parts.
    await page.goto(`${base}/grades/${COMPOSED_ID}`)
    await page.locator('[data-testid="grade-score"]').waitFor()
    await openFolds(page)
    await page.locator('[data-testid="grade-composition"]').waitFor()
    await page.getByRole('button', { name: `Show all ${composite.tasks.length} tasks` }).click()
    await assertNoHangul(page, `/grades/${COMPOSED_ID}`)
    const gradeParts = await page.locator('[data-testid="grade-part-link"]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    assert.deepEqual(
      gradeParts.map((href) => href.replace(/^.*\/grades\//, '/grades/')),
      composite.composite.parts.map((p) => `/grades/${p.grade_id}`),
    )
    await answerKey(`/grades/${COMPOSED_ID}`)
    // The table holds a row for every task of the run, not the first 50.
    assert.equal(await page.locator('[data-task-part]').count(), composite.tasks.length)
    // Each task without a judged score, by its cause: five content-filtered
    // solves left no file, one the grader could not choose a file for, one a
    // grading error. None of the seven is inside the judged-only 86.46. The
    // eighth, whose file type was wrong, counts as 0 in it.
    const score = await page.locator('[data-testid="grade-score"]').innerText()
    for (const piece of ['86.5', '83.7', 'published average of 213 of 220 tasks', 'The other 7 have no score and are left out']) {
      assert.ok(score.includes(piece), `the score does not say "${piece}": ${score}`)
    }
    const causes = await page.locator('[data-why]').evaluateAll((nodes) => nodes.map((node) => [
      node.dataset.why, node.children[0].firstChild.textContent, Number(node.lastChild.textContent), node.querySelectorAll('svg > *').length,
    ]))
    assert.equal(causes.filter(([kind]) => kind === 'none').reduce((sum, [, , tasks]) => sum + tasks, 0), 7, JSON.stringify(causes))
    assert.deepEqual(causes.filter(([kind]) => kind === 'zero'), [['zero', 'Our grader looked for the wrong file type: the files fitted the task', 1, 1]])
    assert.ok(causes.some(([, why, tasks]) => why === 'Stopped by the content filter' && tasks === 5), JSON.stringify(causes))
    for (const [, why, tasks, squares] of causes) assert.equal(squares, tasks, `${why}: a square for each task`)

    // 3b. C9: a grade page reads its item rows from its own file. The index
    //     row (as lightCard serves it) has none. The page counts the lines
    //     that the judge marked in those rows, and the published count in the
    //     index is another one, so the number can only come from
    //     generated/grades/<id>.json.
    grades.list = [composite, ...exp036Cards]
    const exp036Full = await readGenerated('grades', `${exp036Cards[0].id}.json`)
    assert.equal('tasks_v1' in exp036Cards[0], false)
    const marked = exp036Full.tasks_v1.filter((task) => !task.error && task.reached_judge !== false)
      .flatMap((task) => task.items).filter((item) => !item.score_excluded && item.verdict !== 'judge_error').length
    assert.ok(marked > 0 && marked !== exp036Full.summary_v1.wow.item_counts.rubric_items, `${marked} lines say nothing about the file`)
    await page.goto(`${base}/grades/${exp036Cards[0].id}`)
    await page.locator('[data-testid="grade-score"]').waitFor()
    await openFolds(page)
    await page.getByText(`The judge marked ${marked.toLocaleString('en-US')} lines.`).first().waitFor()
    await assertNoHangul(page, '/grades/<exp036>')
    // Only the index says a grade exists: an id it does not list is not found,
    // even before any grade file is asked for.
    await page.goto(`${base}/grades/no-such-grade`)
    await page.getByText('Grade result not found').waitFor()

    // 4. The grading tab: parts hidden by default, one ?debug=1 away; exp036 stays.
    grades.list = [composite, ...partCards, ...exp036Cards]
    const titles = async (url) => {
      await page.goto(url)
      await page.getByRole('link', { name: 'Grading', exact: true }).click()
      await page.locator('h4', { hasText: composite.label }).first().waitFor()
      return page.locator('h4').evaluateAll((nodes) => nodes.map((node) => node.textContent.trim()))
    }
    const shown = await titles(`${base}/`)
    await assertNoHangul(page, '/?tab=grading')
    assert.ok(shown.includes(composite.label), 'the composed card is not on the grading tab')
    assert.ok(shown.includes('exp036_sol_fixed5'), 'the exp036 pilot card left the grading tab')
    for (const card of partCards) {
      assert.equal(shown.includes(card.experiment_id), false, `${card.experiment_id} is shown by default`)
    }
    const cardParts = await page.locator('[data-testid="grade-card-parts"] a')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    assert.deepEqual(
      cardParts.map((href) => href.replace(/^.*\/grades\//, '/grades/')),
      composite.composite.parts.map((p) => `/grades/${p.grade_id}`),
    )
    const debugShown = await titles(`${base}/?debug=1`)
    for (const card of partCards) {
      assert.ok(debugShown.includes(card.experiment_id), `${card.experiment_id} is missing under ?debug=1`)
    }

    // 5. The Trends and Errors pages: four runs, not one.
    await page.goto(`${base}/`)
    await page.getByRole('link', { name: 'Trends', exact: true }).click()
    // exp042's own rows: another composed entry may stand beside it.
    const trendDuration = await page.locator('tr', { hasText: /^\s*exp042/ })
      .locator('[data-testid="trend-composed-duration"]').innerText()
    assert.equal(trendDuration.trim(), 'Σ 4 runs 2100m 36s')
    const trendRetry = await page.locator('[data-testid="trend-cross-run-retry"]', { hasText: /^\s*exp042/ }).innerText()
    assert.ok(trendRetry.includes('exp041') && trendRetry.includes('10/10'), trendRetry)
    await assertNoHangul(page, '/?tab=trends')
    await page.getByRole('link', { name: 'Errors', exact: true }).click()
    const errorsRetry = await page.locator('[data-testid="errors-cross-run-retry"] li', { hasText: 'exp041' }).innerText()
    assert.equal(errorsRetry, 'exp042: 15 tasks did not finish at first. 10 of them were tried again in another run, exp041, and all 10 finished. The other 5 were not tried again.')
    assert.ok((await page.locator('[data-again="exp042"]').textContent()).endsWith('10 of 10'))
    await assertNoHangul(page, '/?tab=errors')

    assert.deepEqual(hfRequests, [], 'the composed entry made requests to HuggingFace')
    assert.deepEqual(consoleErrors, [], 'the composed entry logged errors')
  } finally {
    await context.close()
  }
  console.log('✓ a composed entry links each file to the run that holds it')
}

// ── A made-up v2 entry: what its reader needs, on both its pages ───────────

async function readingEntry(browser, base, reportsIndex) {
  const card = await readGenerated('grades', `${COMPOSED_ID}.json`)
  Object.assign(card, { id: V2_ID, experiment_id: V2_ID, label: 'A made-up entry' })
  const report = asV2(await readGenerated('reports', `${COMPOSED_SHORT_ID}.json`))
  const index = structuredClone(reportsIndex)
  index.reports.push(asV2(index.reports.find((entry) => entry.short_id === COMPOSED_SHORT_ID)))

  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', locale: 'ko-KR' })
  await context.addInitScript(() => localStorage.setItem('gdpval-about-seen', 'true'))
  await context.route('https://huggingface.co/**', (route) => route.abort())
  await context.route(REPORTS_INDEX_GLOB, (route) => route.fulfill({ json: index }))
  await context.route(GRADES_GLOB, (route) => route.fulfill({ json: [card] }))
  await context.route(`**/generated/reports/${V2_SHORT_ID}.json*`, (route) => route.fulfill({ json: report }))
  await context.route(`**/generated/grades/${V2_ID}.json*`, (route) => route.fulfill({ json: card }))
  const page = await context.newPage()
  const errors = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

  const notesOn = async (where) => {
    const notes = page.locator('[data-testid="composed-reading"] li')
    await notes.first().waitFor()
    assert.deepEqual(
      await notes.evaluateAll((nodes) => nodes.map((node) => node.dataset.readingNote)),
      ['runs', 'no-score', 'judge', 'listening', 'served-model'],
      where,
    )
    // The one zero in the made-up entry that is the grader's, on a task the other entry has a score for.
    const zeros = await page.locator('[data-reading-note="no-score"]').innerText()
    assert.ok(zeros.includes('not even-handed: 5a2d70da.'), `${where}: ${zeros}`)
    const heard = await page.locator('[data-reading-note="listening"]').innerText()
    for (const task of V2_BLOCKS.listening.tasks) assert.ok(heard.includes(task.task_id.slice(0, 8)), `${where}: ${heard}`)
    assert.ok(await page.locator('[data-reading-note="listening"] a').getAttribute('href')
      .then((href) => href.endsWith(V2_BLOCKS.listening.evidence)), `${where}: the evidence is not linked`)
    await assertNoHangul(page, where)
  }

  try {
    // 1. The experiment page: the notes, the comparison, the amounts per basis.
    await page.goto(`${base}/experiments/${V2_SHORT_ID}`)
    await notesOn(`/experiments/${V2_SHORT_ID}`)
    const rows = await page.locator('[data-comparison-row]')
      .evaluateAll((nodes) => nodes.map((node) => [...node.children].map((cell) => cell.textContent.trim())))
    assert.deepEqual(rows, [
      ['The 204 tasks judged for both', '81.55', '86.66', '-5.12'],
      ['Judged tasks only', '81.44 (209)', '86.46 (213)', '—'],
      ['All tasks, unjudged ones as 0 (not even-handed, see above)', '75.33', '83.71', '-8.37'],
    ])
    const statistic = await page.locator('[data-testid="composition-statistic"]').innerText()
    assert.ok(statistic.includes('lower bound of -6.01'), statistic)
    const beside = await page.locator('[data-testid="composition-comparison"] a').first().getAttribute('href')
    assert.ok(beside.endsWith(`/experiments/${COMPOSED_SHORT_ID}`), beside)
    const money = await page.locator('[data-testid="composition-money"]').innerText()
    for (const piece of [
      'solving USD 1,234.50 on made_up_list_prices', 'judging USD 67.80 on made_up_observed_prices', 'it is not a bill',
    ]) assert.ok(money.includes(piece), money)
    assert.equal(money.includes('1,302.30'), false, `the page adds two bases: ${money}`)
    const receipts = await page.locator('[data-testid="cost-composed-note"]').innerText()
    assert.ok(receipts.includes('they do not say what the runs cost'), receipts)

    // 2. The grade page: the same notes, and where the rest is.
    await page.goto(`${base}/grades/${V2_ID}`)
    await page.locator('[data-testid="grade-score"]').waitFor()
    await openFolds(page)
    await notesOn(`/grades/${V2_ID}`)
    const rest = await page.locator('[data-testid="grade-composition-experiment"]').getAttribute('href')
    assert.ok(rest.endsWith(`/experiments/${V2_SHORT_ID}`), rest)
    assert.deepEqual(errors, [], 'the made-up entry logged errors')
  } finally {
    await context.close()
  }
  console.log('✓ a composed entry says how to read it, on both its pages')
}

// ── Run ─────────────────────────────────────────────────────────────────────

async function main() {
  const reportsIndex = JSON.parse(await readFile(reportsPath, 'utf8'))
  const entry = reportsIndex.reports.find((report) => report.short_id === SHORT_ID)
  if (!entry) throw new Error(`reports-index.json has no ${SHORT_ID} entry`)
  const experimentId = entry.meta.experiment_id

  const server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'silent',
  })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') {
    throw new Error('Vite preview did not expose a TCP port')
  }
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`

  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()

  const consoleErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })

  // `publication_plan` reaches the page on the *index entry*, not the fetched
  // payload: `applyReportIndexSnapshot` spreads the entry over the report and
  // the entry wins on every key it carries, `meta` included. Serving it only on
  // the fetch would test a path production never takes.
  const served = { plan: undefined }
  await page.route(REPORT_GLOB, (route) =>
    route.fulfill({
      status: 200,
      // A fulfilled cross-origin response still faces the browser's CORS check.
      headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
      body: JSON.stringify(payload()),
    }),
  )
  await page.route(GRADES_GLOB, (route) => route.fulfill({ json: [] }))
  await page.route(REPORTS_INDEX_GLOB, (route) => {
    const index = JSON.parse(JSON.stringify(reportsIndex))
    const target = index.reports.find((report) => report.short_id === SHORT_ID)
    delete target.served_locally
    if (served.plan === undefined) delete target.meta.publication_plan
    else target.meta.publication_plan = served.plan
    route.fulfill({ json: index })
  })

  const load = async (plan) => {
    served.plan = plan
    await page.goto(`${base}/experiments/${SHORT_ID}`)
    const boundary = page.locator('[data-testid="error-boundary"]')
    const quiet = (promise) => promise.catch(() => {})
    await Promise.race([
      quiet(page.locator('[data-testid="cost-summary"]').waitFor()),
      quiet(boundary.waitFor()),
    ])
    if (await boundary.count()) {
      throw new Error(`the error boundary replaced the page: ${await boundary.innerText()}`)
    }
    await page.locator('[data-testid="cost-summary"]').waitFor()
  }

  try {
    await load('step7_upload_requested')
    await openTask(page, 't-files')
    await assertLinked(page, experimentId, 'step7_upload_requested')
    await assertReferenceLinksSurvive(page, 'step7_upload_requested')

    await load('dry_run_no_step7')
    await openTask(page, 't-files')
    await assertUnlinked(page, 'dry_run_no_step7')
    await assertReferenceLinksSurvive(page, 'dry_run_no_step7')

    await openTask(page, 't-nofiles')
    await assertNoSectionWithoutFiles(page, 'dry_run_no_step7, no deliverables')

    await load(undefined)
    await openTask(page, 't-files')
    await assertLinked(page, experimentId, 'no publication_plan (v1 report)')

    assert.deepEqual(consoleErrors, [], 'the page logged errors')
    console.log('✓ a file that never published is not a broken link')

    await composedEntry(browser, base)
    await readingEntry(browser, base, reportsIndex)
  } finally {
    await context.close()
    await browser.close()
    await server.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
