import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

import { assertEnglishTwin, assertOnlyTheMessage, pictureProblems, shapeOf } from './note-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const perceptionPath = new URL('../../public/generated/perception-note.json', import.meta.url)
const reportsPath = new URL('../../public/generated/reports-index.json', import.meta.url)
const chapterTitles = [
  '파일을 여는 도구는 줬지만 소리를 들려주지는 못했습니다',
  '다른 모델이 먼저 듣고 글로 적어 주게 했습니다',
  '영상도 보게 하면서 다른 것까지 함께 바꿨습니다',
  '성공 25개, 24개, 23개를 그대로 비교할 수 없는 이유',
  '이제는 듣는 모델을 썼는지 과제마다 적습니다',
]
const sourceName = '이 글의 숫자가 나온 곳'
const mobileNavName = '세 실험의 실험 페이지'

const clone = (value) => structuredClone(value)

async function assertPerceptionHidden(page) {
  for (const title of chapterTitles) {
    assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 0)
  }
  assert.equal(await page.locator('.grid.grid-cols-3.border-y').count(), 0)
  assert.equal(await page.getByRole('complementary', { name: sourceName }).count(), 0)
  assert.equal(await page.getByRole('navigation', { name: mobileNavName }).count(), 0)
  assert.equal(await page.locator('figure').first().locator('svg:visible').count(), 0)
  assert.equal(await page.locator('[data-citation-id]').count(), 0)
  assert.equal(await page.locator('[data-evidence-id]').count(), 0)
}

async function main() {
  const [perceptionNote, reportsIndex] = await Promise.all([
    readFile(perceptionPath, 'utf8').then(JSON.parse),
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
    let releasePerception
    let markIntercepted
    const intercepted = new Promise((resolve) => { markIntercepted = resolve })
    const released = new Promise((resolve) => { releasePerception = resolve })
    await page.route('**/generated/perception-note.json*', async (route) => {
      markIntercepted()
      await released
      await route.fulfill({ json: perceptionNote })
    })
    await page.goto(`${base}/notes/from-audio-to-multimodal-sandbox?lang=ko`)
    await intercepted
    await page.getByRole('status').waitFor()
    await assertPerceptionHidden(page)
    releasePerception()
    const source = page.getByRole('complementary', { name: sourceName })
    await source.waitFor()
    await page.unroute('**/generated/perception-note.json*')

    assert.equal(await source.locator('a').count(), 9)
    assert.deepEqual(
      await page.getByRole('navigation', { name: mobileNavName }).getByRole('link').allTextContents(),
      [
        'exp011도구만 알려 줌25/25자체 점검 5.80점',
        'exp012소리를 듣는 모델 추가24/25자체 점검 5.79점',
        'exp026소리도 듣고 영상도 봄23/25자체 점검 6.00점',
      ],
    )
    assert.equal(await page.getByText('exp026에서는 모델과 실행 방식도 바뀌었습니다. 듣는 모델을 실제로 썼는지는 기록이 없습니다.', { exact: true }).count(), 1)
    const exp026Links = page.locator('a[href="https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp026"]')
    assert.ok(await exp026Links.count() >= 3)
    for (const link of await exp026Links.all()) {
      assert.equal(await link.getAttribute('target'), '_blank')
      assert.equal(await link.getAttribute('rel'), 'noopener noreferrer')
    }
    for (const title of chapterTitles) {
      assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 1)
    }
    // The box before the first number: what the project is, and the words the note uses.
    const background = page.getByRole('region', { name: '읽기 전에' })
    assert.match(await background.innerText(), /실제 업무 과제 220개[\s\S]*exp011[\s\S]*exp012[\s\S]*exp026[\s\S]*자체 점검 점수 \(Self-QA\)/)
    // The three tiles split the 25 tasks by what there was to hear or see. No chart repeats the cards.
    assert.match(await page.locator('.grid.grid-cols-3.border-y').innerText(), /4개\s+소리 파일이 딸린 과제[\s\S]*1개\s+영상 파일이 딸린 과제[\s\S]*20개\s+둘 다 없는 과제/)
    assert.equal(await page.locator('.recharts-wrapper').count(), 0)
    assert.equal(await page.locator('[data-citation-id]').count(), 47)
    const listeningSection = page.getByRole('heading', { name: chapterTitles[1], exact: true }).locator('xpath=ancestor::section')
    assert.match(await listeningSection.innerText(), /모델 gpt-audio-1\.5를 함께 썼습니다[\s\S]*소리 파일이 딸린 과제는 4개입니다\. 드럼 녹음[\s\S]*색소폰[\s\S]*베이스[\s\S]*홍보 영상[\s\S]*6점, 6점, 6점, 3점으로 똑같았습니다[\s\S]*과제별로 적어 두지 않았습니다/)
    const resultsSection = page.getByRole('heading', { name: chapterTitles[3], exact: true }).locator('xpath=ancestor::section')
    assert.deepEqual(
      await resultsSection.locator('p').first().locator('[data-citation-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-citation-id'))),
      ['exp011-report', 'exp012-report', 'exp026-report', 'audio-tasks'],
    )
    assert.match(await resultsSection.innerText(), /exp011이 100\.0%, exp012가 96\.0%, exp026이 92\.0%[\s\S]*듣거나 보는 단계가 쓰일 일이 없었습니다[\s\S]*"성공"의 기준도 중간에 바뀌었습니다[\s\S]*3점을 받았는데도 exp011과 exp012에서 성공이었습니다[\s\S]*30\.1초, 25\.6초, 144\.1초[\s\S]*느려졌다고 할 수는 없습니다[\s\S]*정확한 이유는 모릅니다/)
    assert.equal(await page.locator('[data-evidence-id]').count(), 20)
    const reportCitation = page.locator('[data-citation-id="exp012-report"]').first()
    await reportCitation.click()
    assert.match(page.url(), /#evidence-exp012-report$/)
    const reportEvidence = page.locator('[data-evidence-id="exp012-report"]')
    assert.match(await reportEvidence.innerText(), /report\.md@11f042e · L1-L72/)
    const reportBackref = reportEvidence.getByRole('link', { name: /^요약으로 돌아가기/ })
    // The first place that cites the exp012 report is now the one-line summary.
    assert.equal(await reportBackref.getAttribute('href'), '#citation-thesis-exp012-report')
    assert.equal(
      await page.locator('[data-evidence-id="exp012-config"] a').first().getAttribute('href'),
      'https://github.com/hyeonsangjeon/gdpval-realworks/blob/11f042e51c2bf517aeffd9c49deb08b2cf9477cc/batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml#L1-L165',
    )
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.reload()
    await source.waitFor()
    const desktopHero = page.locator('figure').first().locator('svg:visible')
    for (const text of ['도구만 알려 줌', '소리를 듣는 모델 추가', '소리도 듣고 영상도 봄', '25 / 25', '24 / 25', '23 / 25', '듣는 모델 없음', '모델과 실행 방식은 exp026에서만 바뀜']) {
      assert.equal(await desktopHero.getByText(text, { exact: true }).count(), 1, text)
    }
    assert.equal(await desktopHero.getByText('썼는지 기록 없음', { exact: true }).count(), 2)
    const heroBox = await desktopHero.boundingBox()
    assert.ok(heroBox && heroBox.width > 900 && heroBox.height > 300)
    // A reader who asked for less motion gets a still picture: the dots on the arrows do not move.
    await page.evaluate(() => {
      globalThis.__perceptionPictureMutations = 0
      new MutationObserver((records) => { globalThis.__perceptionPictureMutations += records.length })
        .observe(document.querySelector('figure svg'), { subtree: true, attributes: true })
    })
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(() => globalThis.__perceptionPictureMutations), 0)
    const firstSection = page.getByRole('heading', { name: chapterTitles[0], exact: true }).locator('xpath=ancestor::section')
    assert.equal(await firstSection.locator('h2').evaluate((node) => getComputedStyle(node).fontSize), '34px')
    assert.equal(await firstSection.locator('p').first().evaluate((node) => getComputedStyle(node).lineHeight), '34.85px')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)
    const korean = await shapeOf(page)

    const invalidSource = clone(perceptionNote)
    invalidSource.interpretation.causal_attribution = true
    await page.route('**/generated/perception-note.json*', (route) => route.fulfill({ json: invalidSource }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /perception-note\.json/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/perception-note.json*')

    await page.route('**/generated/perception-note.json*', (route) => route.fulfill({ body: 'null', contentType: 'application/json' }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /perception-note\.json/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/perception-note.json*')

    await page.route('**/generated/perception-note.json*', (route) => route.fulfill({ status: 404, body: 'missing' }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /Failed to fetch perception note: 404/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/perception-note.json*')

    const missingReport = clone(reportsIndex)
    missingReport.reports = missingReport.reports.filter((report) => report.short_id !== 'exp012')
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: missingReport }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp012/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    const duplicateReport = clone(reportsIndex)
    duplicateReport.reports.push(clone(duplicateReport.reports.find((report) => report.short_id === 'exp026')))
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: duplicateReport }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp026/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    const malformedReport = clone(reportsIndex)
    malformedReport.reports.find((report) => report.short_id === 'exp012').sector_breakdown[0].total = 17
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: malformedReport }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp012/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    const duplicateSector = clone(reportsIndex)
    const exp012Report = duplicateSector.reports.find((report) => report.short_id === 'exp012')
    exp012Report.sector_breakdown.push({ ...clone(exp012Report.sector_breakdown[0]), success: 23, success_rate_pct: 92 })
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: duplicateSector }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp012/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    await page.route('**/generated/perception-note.json*', (route) => route.abort())
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /Failed to fetch/)
    await assertPerceptionHidden(page)
    await page.unroute('**/generated/perception-note.json*')

    // In English: the same three runs, and the same silence when the data is missing or wrong.
    await page.goto(`${base}/notes/from-audio-to-multimodal-sandbox?lang=en`)
    await page.locator('[data-evidence-id]').first().waitFor()
    await assertEnglishTwin(page, { title: 'When the AI could not hear the audio files', korean })
    assert.deepEqual(await pictureProblems(page), [])
    for (const text of ['25 / 25', '24 / 25', '23 / 25']) {
      assert.equal(await page.locator('figure').first().locator('svg:visible').getByText(text, { exact: true }).count(), 1, text)
    }
    await page.route('**/generated/perception-note.json*', (route) => route.fulfill({ json: invalidSource }))
    await page.reload()
    await assertOnlyTheMessage(page, /perception-note\.json/)
    await page.unroute('**/generated/perception-note.json*')
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: missingReport }))
    await page.reload()
    await assertOnlyTheMessage(page, /exp012/)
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
