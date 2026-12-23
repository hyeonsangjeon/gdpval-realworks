import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

import { assertEnglishTwin, assertOnlyTheMessage, pictureProblems, shapeOf } from './note-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const integrityPath = new URL('../../public/generated/integrity-note.json', import.meta.url)
const reportsPath = new URL('../../public/generated/reports-index.json', import.meta.url)
const chapterTitles = [
  '같은 설정으로 돌렸는데 성공이 줄었습니다',
  '점검에서 떨어진 과제도 "성공"이었습니다',
  '줄어든 이유를 하나로 말할 수는 없습니다',
  '3월의 "성공"과 5월의 "성공"은 뜻이 다릅니다',
]
const pictureTitle = '과제 220개가 어떻게 기록됐나'
const sourceName = '이 글의 숫자가 나온 곳'
const mobileNavName = '고치기 전과 고친 뒤의 실험 페이지'

const clone = (value) => structuredClone(value)
const CONFIG_SOURCE_SHA = '4371ed67b1ae4bfff5392f0d29fab7a52e1effd0'

async function waitForCitationVisible(page, citationId) {
  await page.waitForFunction((id) => {
    const citation = document.getElementById(id)
    const header = document.querySelector('header')
    if (!citation || !header) return false
    const citationBox = citation.getBoundingClientRect()
    const headerBox = header.getBoundingClientRect()
    const visibleHeight = Math.min(citationBox.bottom, window.innerHeight)
      - Math.max(citationBox.top, headerBox.bottom)
    return visibleHeight > 0
  }, citationId)
}

async function assertIntegrityHidden(page) {
  for (const title of chapterTitles) {
    assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 0)
  }
  assert.equal(await page.locator('.grid.grid-cols-3.border-y').count(), 0)
  assert.equal(await page.getByText(pictureTitle, { exact: true }).count(), 0)
  assert.equal(await page.locator('[data-tasks]').count(), 0)
  assert.equal(await page.getByRole('complementary', { name: sourceName }).count(), 0)
  assert.equal(await page.getByRole('navigation', { name: mobileNavName }).count(), 0)
  assert.equal(await page.locator('[data-citation-id]').count(), 0)
  assert.equal(await page.locator('[data-evidence-id]').count(), 0)
}

/** The three parts of one bar, counted from the report index: passed the self-check, under 5 points, error. */
function expectedBar(reportsIndex, shortId) {
  const report = reportsIndex.reports.find((entry) => entry.short_id === shortId)
  const errorIds = new Set(report.error_tasks.map((task) => task.task_id))
  const scores = Object.entries(report.task_qa).filter(([taskId]) => !errorIds.has(taskId)).map(([, score]) => score)
  return [scores.filter((score) => score >= 5).length, scores.filter((score) => score < 5).length, errorIds.size]
}

/** Each bar carries the counts of its report, and its parts are as long as those counts. */
async function assertBars(bars, reportsIndex) {
  const parts = await bars.evaluateAll((nodes) => nodes.map((node) => ({
    tasks: Number(node.getAttribute('data-tasks')),
    width: node.getBoundingClientRect().width,
  })))
  const expected = [...expectedBar(reportsIndex, 'exp013'), ...expectedBar(reportsIndex, 'exp025')]
  assert.deepEqual(parts.map((part) => part.tasks), expected)
  for (const bar of [parts.slice(0, 3), parts.slice(3)]) {
    assert.equal(bar.reduce((sum, part) => sum + part.tasks, 0), 220)
    const width = bar.reduce((sum, part) => sum + part.width, 0)
    for (const part of bar) assert.ok(Math.abs(part.width / width - part.tasks / 220) < 0.005, `${part.tasks} tasks drawn ${part.width} of ${width} wide`)
  }
}

async function main() {
  const [integrityNote, reportsIndex] = await Promise.all([
    readFile(integrityPath, 'utf8').then(JSON.parse),
    readFile(reportsPath, 'utf8').then(JSON.parse),
  ])
  const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', reducedMotion: 'reduce' })
  const page = await context.newPage()

  try {
    // The page also says that it is busy while its own code loads, so wait until it has asked for the data.
    let releaseIntegrity
    let markIntercepted
    const intercepted = new Promise((resolve) => { markIntercepted = resolve })
    const released = new Promise((resolve) => { releaseIntegrity = resolve })
    await page.route('**/generated/integrity-note.json*', async (route) => {
      markIntercepted()
      await released
      await route.fulfill({ json: integrityNote })
    })
    await page.goto(`${base}/notes/honest-pipeline-lower-score?lang=ko`)
    await intercepted
    await page.getByRole('status').waitFor()
    await assertIntegrityHidden(page)
    releaseIntegrity()
    const source = page.getByRole('complementary', { name: sourceName })
    await source.waitFor()
    await page.unroute('**/generated/integrity-note.json*')
    assert.equal(await source.locator('a').count(), 8)
    const citations = page.locator('[data-citation-id]')
    assert.equal(await citations.count(), 31)
    const citationTargets = page.locator('[id^="citation-"]')
    assert.equal(await citationTargets.count(), 31)
    const citationDomIds = await citationTargets.evaluateAll((nodes) => nodes.map((node) => node.id))
    assert.equal(new Set(citationDomIds).size, citationDomIds.length)
    const citationHrefs = await citations.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    for (const href of citationHrefs) {
      assert.ok(href?.startsWith('#evidence-'))
      assert.equal(await page.locator(href).count(), 1)
    }
    const citationLabels = await citations.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label')))
    assert.equal(citationLabels.every((label) => Boolean(label?.match(/^근거 \d+:/))), true)
    assert.match(
      await page.locator('[data-evidence-id="exp013-report"]').innerText(),
      /reports-index\.json → \/experiments\/exp013/,
    )
    const firstReportCitation = page.locator('[data-citation-id="exp013-tasks"]').first()
    assert.equal(await firstReportCitation.getAttribute('href'), '#evidence-exp013-tasks')
    await firstReportCitation.click()
    assert.match(page.url(), /#evidence-exp013-tasks$/)
    const exp013Evidence = page.locator('[data-evidence-id="exp013-tasks"]')
    await exp013Evidence.waitFor()
    assert.match(await exp013Evidence.innerText(), /report\.md@4371ed6 · L82-L305/)
    const exp013Backref = exp013Evidence.getByRole('link', { name: /^요약으로 돌아가기/ })
    assert.equal(await exp013Backref.innerText(), '요약')
    assert.equal(await exp013Backref.getAttribute('href'), '#citation-thesis-exp013-tasks')
    await exp013Backref.click()
    await waitForCitationVisible(page, 'citation-thesis-exp013-tasks')
    const evidence = page.locator('[data-evidence-id]')
    assert.equal(await evidence.count(), 16)
    const evidenceDomIds = await evidence.evaluateAll((nodes) => nodes.map((node) => node.id))
    assert.equal(new Set(evidenceDomIds).size, evidenceDomIds.length)
    for (const evidenceId of await evidence.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-evidence-id')))) {
      const forward = page.locator(`[data-citation-id="${evidenceId}"]`).first()
      await forward.click()
      assert.match(page.url(), new RegExp(`#evidence-${evidenceId}$`))
    }
    const exp013Backrefs = exp013Evidence.locator('a[href^="#citation-"]')
    // Each link back says where it leads: the number and label over the section, and the paragraph.
    assert.deepEqual((await exp013Backrefs.allInnerTexts()).map((text) => text.trim()), ['요약', '02 기록 규칙, 2번째 문단', '02 기록 규칙, 3번째 문단', '04 정리, 2번째 문단'])
    const returnHref = await exp013Backrefs.nth(1).getAttribute('href')
    await exp013Backrefs.nth(1).click()
    assert.match(page.url(), new RegExp(`${returnHref}$`))
    assert.equal(await page.locator(returnHref).count(), 1)
    const backrefBox = await exp013Backrefs.first().boundingBox()
    assert.ok(backrefBox && backrefBox.height >= 24)
    assert.match(
      await page.locator('[data-evidence-id="available-files-before"]').innerText(),
      /subprocess_runner\.py@2b41c06 · L244-L272/,
    )
    assert.equal(
      await page.locator('[data-evidence-id="exp013-config"] a').first().getAttribute('href'),
      `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${CONFIG_SOURCE_SHA}/batch-runner/experiments/exp013_GPT54_reasoning_high.yaml#L33-L212`,
    )
    assert.equal(
      await page.locator('[data-evidence-id="exp025-config"] a').first().getAttribute('href'),
      `https://github.com/hyeonsangjeon/gdpval-realworks/blob/${CONFIG_SOURCE_SHA}/batch-runner/experiments/exp025_GPT54_high_postfix.yaml#L36-L215`,
    )
    assert.deepEqual(
      await page.getByRole('navigation', { name: mobileNavName }).getByRole('link').allTextContents(),
      [
        '3월 · exp013 (고치기 전)오류 없이 파일이 나오면 성공성공 211개, 그중 5점 미만 47개. 오류 9개',
        '5월 · exp025 (고친 뒤)점검도 5점 이상이어야 성공성공 181개. 5점 미만이라 점검 탈락 22개. 오류 17개',
      ],
    )
    await assertBars(page.getByRole('navigation', { name: mobileNavName }).locator('[data-tasks]'), reportsIndex)
    assert.deepEqual(
      await page.locator('.grid.grid-cols-3.border-y .font-mono').allTextContents(),
      ['95.9%', '82.3%', '-13.6%p'],
    )
    for (const title of chapterTitles) {
      assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 1)
    }
    // One picture carries the counts, so no chart repeats them.
    assert.equal(await page.locator('.recharts-wrapper').count(), 0)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.reload()
    await source.waitFor()
    const hero = page.locator('figure').first().locator('svg:visible')
    for (const text of [
      pictureTitle, '성공 211개', '성공 181개', '5점 미만 47개', '점검 탈락 22개', '오류 9개', '오류 17개',
      '적는 규칙이 달라서 두 "성공"을 그대로 비교할 수 없습니다',
    ]) {
      assert.equal(await hero.getByText(text, { exact: true }).count(), 1, text)
    }
    await assertBars(hero.locator('[data-tasks]'), reportsIndex)
    const firstSection = page.getByRole('heading', { name: chapterTitles[0], exact: true }).locator('xpath=ancestor::section')
    assert.equal(await firstSection.locator('h2').evaluate((node) => getComputedStyle(node).fontSize), '34px')
    assert.equal(await firstSection.locator('p').first().evaluate((node) => getComputedStyle(node).lineHeight), '34.85px')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)
    const desktopCitation = page.locator('[data-citation-id="available-files-before"]').first()
    await desktopCitation.click()
    const availableEvidence = page.locator('[data-evidence-id="available-files-before"]')
    await availableEvidence.waitFor()
    await availableEvidence.getByRole('link', { name: /^03 비교, 3번째 문단으로 돌아가기/ }).click()
    await waitForCitationVisible(page, 'citation-section-3-paragraph-3-available-files-before')
    const korean = await shapeOf(page)

    const invalidSource = clone(integrityNote)
    invalidSource.interpretation.causal_attribution = true
    await page.route('**/generated/integrity-note.json*', (route) => route.fulfill({ json: invalidSource }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /integrity-note\.json/)
    await assertIntegrityHidden(page)
    await page.unroute('**/generated/integrity-note.json*')

    const invalidIdentity = clone(integrityNote)
    invalidIdentity.interpretation.missing_execution_identities[1] = 'unrelated_identity'
    await page.route('**/generated/integrity-note.json*', (route) => route.fulfill({ json: invalidIdentity }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /integrity-note\.json/)
    await assertIntegrityHidden(page)
    await page.unroute('**/generated/integrity-note.json*')

    await page.route('**/generated/integrity-note.json*', (route) => route.fulfill({ body: 'null', contentType: 'application/json' }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /integrity-note\.json/)
    await assertIntegrityHidden(page)
    await page.unroute('**/generated/integrity-note.json*')

    const duplicateReports = clone(reportsIndex)
    duplicateReports.reports.push(clone(duplicateReports.reports.find((report) => report.short_id === 'exp013')))
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: duplicateReports }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp013/)
    await assertIntegrityHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    await page.reload()
    await source.waitFor()
    await page.evaluate((url) => {
      history.pushState({}, '', url)
      dispatchEvent(new PopStateEvent('popstate'))
    }, '/gdpval-realworks/notes/from-audio-to-multimodal-sandbox?lang=ko')
    await page.getByRole('heading', { name: 'AI가 오디오 파일을 듣지 못했을 때', exact: true }).waitFor()
    await page.route('**/generated/integrity-note.json*', (route) => route.abort())
    await page.evaluate((url) => {
      history.pushState({}, '', url)
      dispatchEvent(new PopStateEvent('popstate'))
    }, '/gdpval-realworks/notes/honest-pipeline-lower-score?lang=ko')
    assert.match(await page.getByRole('alert').innerText(), /Failed to fetch/)
    await assertIntegrityHidden(page)
    await page.unroute('**/generated/integrity-note.json*')

    // In English: the same bars from the same two reports, and the same silence when the data is wrong.
    await page.goto(`${base}/notes/honest-pipeline-lower-score?lang=en`)
    await page.locator('[data-evidence-id]').first().waitFor()
    await assertEnglishTwin(page, { title: 'Recorded as a success, but was it really one?', korean })
    assert.deepEqual(await pictureProblems(page), [])
    await assertBars(page.locator('figure').first().locator('svg:visible [data-tasks]'), reportsIndex)
    await page.locator('[data-citation-id="exp013-tasks"]').first().click()
    await page.locator('[data-evidence-id="exp013-tasks"] a[href="#citation-thesis-exp013-tasks"]').click()
    await waitForCitationVisible(page, 'citation-thesis-exp013-tasks')
    await page.route('**/generated/integrity-note.json*', (route) => route.fulfill({ json: invalidSource }))
    await page.reload()
    await assertOnlyTheMessage(page, /integrity-note\.json/)
    await page.unroute('**/generated/integrity-note.json*')
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: duplicateReports }))
    await page.reload()
    await assertOnlyTheMessage(page, /exp013/)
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
