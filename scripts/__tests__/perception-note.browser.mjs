import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const perceptionPath = new URL('../../public/generated/perception-note.json', import.meta.url)
const reportsPath = new URL('../../public/generated/reports-index.json', import.meta.url)
const chapterTitles = [
  '파일을 여는 도구는 줬지만 소리를 들려주지는 못했다',
  '다른 모델이 먼저 듣고 글로 적어 주게 했다',
  '영상도 보게 하면서 다른 것까지 함께 바꿨다',
  '성공 25개, 24개, 23개를 그대로 비교할 수 없는 이유',
  '실패는 영상 과제에서 나왔고, 소리 과제는 모두 "성공"이었다',
  '설정에 넣은 것과 실제로 일어난 일을 따로 기록한다',
]
const chartTitle = '정보 산업 과제 25개의 성공률과 자체 점검 점수'
const sourceName = '이 글의 숫자가 나온 곳'
const mobileNavName = '세 실험의 상세 기록'

const clone = (value) => structuredClone(value)

async function assertPerceptionHidden(page) {
  for (const title of chapterTitles) {
    assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 0)
  }
  assert.equal(await page.locator('.grid.grid-cols-3.border-y').count(), 0)
  assert.equal(await page.getByRole('heading', { name: chartTitle }).count(), 0)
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
    let releasePerception
    await page.route('**/generated/perception-note.json*', async (route) => {
      await new Promise((resolve) => { releasePerception = resolve })
      await route.fulfill({ json: perceptionNote })
    })
    await page.goto(`${base}/notes/from-audio-to-multimodal-sandbox`)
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
        'exp011도구만 알려 줌25/25자체 점검 5.80점듣기·보기 0개',
        'exp012소리를 듣는 모델 추가24/25자체 점검 5.79점듣기·보기 1개',
        'exp026소리도 듣고 영상도 봄23/25자체 점검 6.00점듣기·보기 2개',
      ],
    )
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
    const chart = page.getByRole('heading', { name: chartTitle }).locator('xpath=ancestor::figure')
    assert.deepEqual(
      await chart.locator('.recharts-xAxis .recharts-cartesian-axis-tick-value').allTextContents(),
      ['도구만', '소리', '소리+영상'],
    )
    assert.match(await page.locator('.grid.grid-cols-3.border-y').innerText(), /25→24→23\s+25개 중 성공으로 기록된 과제[\s\S]*0→1→2\s+듣거나 보는 단계의 수[\s\S]*144\.1초/)
    assert.equal(await page.locator('[data-citation-id]').count(), 66)
    const failureSection = page.getByRole('heading', { name: chapterTitles[4], exact: true }).locator('xpath=ancestor::section')
    assert.deepEqual(
      await failureSection.locator('p').first().locator('[data-citation-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-citation-id'))),
      ['exp012-report', 'exp026-report', 'exp026-failure', 'audio-tasks'],
    )
    assert.deepEqual(await failureSection.locator('li').evaluateAll((nodes) => nodes.map((node) => node.lastElementChild.textContent)), [
      '6점 → 6점 → 6점: 드럼 녹음에 맞춰 새 반주 만들기',
      '6점 → 6점 → 6점: 어긋난 색소폰 녹음의 위치를 맞춰 다시 섞기',
      '6점 → 6점 → 7점: 베이스의 틀린 음을 고쳐 다시 섞기',
      '3점 → 3점 → 6점: 컴퓨터 그래픽 회사의 홍보 영상 편집하기',
    ])
    const resultsSection = page.getByRole('heading', { name: chapterTitles[3], exact: true }).locator('xpath=ancestor::section')
    assert.match(await resultsSection.innerText(), /exp011 25개\(100\.0%\), exp012 24개\(96\.0%\), exp026 23개\(92\.0%\)[\s\S]*"성공"의 기준이 중간에 바뀌었습니다[\s\S]*20개, 19개, 23개[\s\S]*30\.1초, 25\.6초, 144\.1초[\s\S]*조건을 맞춘 비교가 되지는 않습니다/)
    assert.equal(await page.locator('[data-evidence-id]').count(), 19)
    const reportCitation = page.locator('[data-citation-id="exp012-report"]').first()
    await reportCitation.click()
    assert.match(page.url(), /#evidence-exp012-report$/)
    const reportEvidence = page.locator('[data-evidence-id="exp012-report"]')
    assert.match(await reportEvidence.innerText(), /report\.md@11f042e · L1-L72/)
    const reportBackref = reportEvidence.getByRole('link', { name: /본문 1로 돌아가기/ })
    // The first place that cites the exp012 report is now the one-line summary.
    assert.equal(await reportBackref.getAttribute('href'), '#citation-thesis-exp012-report')
    assert.equal(
      await page.locator('[data-evidence-id="exp012-config"] a').first().getAttribute('href'),
      'https://github.com/hyeonsangjeon/gdpval-realworks/blob/11f042e51c2bf517aeffd9c49deb08b2cf9477cc/batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml#L1-L165',
    )
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)
    await page.evaluate(() => {
      globalThis.__perceptionChartMutations = 0
      new MutationObserver((records) => {
        for (const record of records) {
          if (record.target instanceof SVGElement && record.target.closest('.recharts-wrapper')) globalThis.__perceptionChartMutations += 1
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['d', 'width', 'height', 'transform'] })
    })
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(() => globalThis.__perceptionChartMutations), 0)

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.reload()
    await source.waitFor()
    const desktopHero = page.locator('figure').first().locator('svg:visible')
    for (const text of ['도구만 알려 줌', '소리를 듣는 모델 추가', '소리도 듣고 영상도 봄', '25 / 25', '24 / 25', '23 / 25', '듣기·보기 단계 0개', '듣기·보기 단계 1개', '듣기·보기 단계 2개']) {
      assert.equal(await desktopHero.getByText(text, { exact: true }).count(), 1)
    }
    const heroBox = await desktopHero.boundingBox()
    assert.ok(heroBox && heroBox.width > 900 && heroBox.height > 300)
    const firstSection = page.getByRole('heading', { name: chapterTitles[0], exact: true }).locator('xpath=ancestor::section')
    assert.equal(await firstSection.locator('h2').evaluate((node) => getComputedStyle(node).fontSize), '34px')
    assert.equal(await firstSection.locator('p').first().evaluate((node) => getComputedStyle(node).lineHeight), '34.85px')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)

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
