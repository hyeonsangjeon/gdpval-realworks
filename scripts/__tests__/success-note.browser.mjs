import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

import { assertEnglishTwin, assertOnlyTheMessage, pictureProblems, shapeOf } from './note-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const successPath = new URL('../../public/generated/success-note.json', import.meta.url)
const reportsPath = new URL('../../public/generated/reports-index.json', import.meta.url)
const chapterTitles = [
  '90.9%를 보고 일이 끝났다고 생각했습니다',
  '과제 두 개를 골라 파일을 직접 열었습니다',
  '엑셀은 열렸지만 회사가 대부분 빠져 있었습니다',
  '발표 자료는 모양을 갖췄지만 내용은 확인하지 못했습니다',
  '"성공"이라는 기록만 보고 결과물을 그대로 쓸 수는 없습니다',
  '네 가지 질문에 따로 답하기로 했습니다',
]
const chartTitle = '과제마다 모델이 스스로 매긴 점수'
const sourceName = '이 글의 숫자가 나온 곳'

const clone = (value) => structuredClone(value)

async function assertSuccessHidden(page) {
  for (const title of chapterTitles) {
    assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 0)
  }
  assert.equal(await page.locator('.grid.grid-cols-3.border-y').count(), 0)
  assert.equal(await page.getByRole('heading', { name: chartTitle }).count(), 0)
  assert.equal(await page.getByRole('complementary', { name: sourceName }).count(), 0)
  assert.equal(await page.getByText('직접 열어 본 결과 파일 두 개', { exact: true }).count(), 0)
  assert.equal(await page.locator('figure').first().locator('svg:visible').count(), 0)
  assert.equal(await page.locator('[data-citation-id]').count(), 0)
  assert.equal(await page.locator('[data-evidence-id]').count(), 0)
}

async function main() {
  const [successNote, reportsIndex] = await Promise.all([
    readFile(successPath, 'utf8').then(JSON.parse),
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
    let releaseSuccess
    let markIntercepted
    const intercepted = new Promise((resolve) => { markIntercepted = resolve })
    const released = new Promise((resolve) => { releaseSuccess = resolve })
    await page.route('**/generated/success-note.json*', async (route) => {
      markIntercepted()
      await released
      await route.fulfill({ json: successNote })
    })
    await page.goto(`${base}/journal/what-does-success-mean?source=legacy&lang=ko`)
    await intercepted
    await page.waitForURL('**/notes/what-does-success-mean?source=legacy&lang=ko')
    await page.getByRole('status').waitFor()
    await assertSuccessHidden(page)
    releaseSuccess()
    const source = page.getByRole('complementary', { name: sourceName })
    await source.waitFor()
    await page.unroute('**/generated/success-note.json*')

    assert.equal(await source.locator('a').count(), 7)
    const exp026Detail = source.getByRole('link', { name: 'exp026 실험 페이지', exact: true })
    assert.equal(
      await exp026Detail.getAttribute('href'),
      'https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp026',
    )
    assert.equal(await exp026Detail.getAttribute('target'), '_blank')
    assert.equal(await exp026Detail.getAttribute('rel'), 'noopener noreferrer')
    for (const title of chapterTitles) {
      assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 1)
    }
    const taskSection = page.getByRole('heading', { name: chapterTitles[1], exact: true }).locator('xpath=ancestor::section')
    assert.match(await taskSection.innerText(), /2점을 받아 "점검 탈락"으로[\s\S]*9점을 받아 "성공"으로[\s\S]*아래 네 가지를 물었습니다[\s\S]*제대로 갖췄는지는 답하지 못했습니다[\s\S]*"모름"으로 남겼습니다[\s\S]*실행:[\s\S]*파일:[\s\S]*내용:[\s\S]*품질:/)
    assert.equal(await taskSection.locator('li').count(), 4)
    // The rule behind "성공" is in the box before the first number.
    const background = page.getByRole('region', { name: '읽기 전에' })
    assert.match(await background.innerText(), /실제 업무 과제 220개[\s\S]*10점 만점에 5점 이상이면 성공입니다[\s\S]*사람이나 다른 모델이 결과물을 확인한 것은 아닙니다[\s\S]*exp026은 아직 거치지 않았습니다/)
    const workbookSection = page.getByRole('heading', { name: chapterTitles[2], exact: true }).locator('xpath=ancestor::section')
    assert.match(await workbookSection.innerText(), /500곳을 모은 S&P 500[\s\S]*2025년 4월 11일을 기준으로[\s\S]*시트가 5개[\s\S]*35개 종목에서 끝났습니다[\s\S]*인터넷을 막아 둔 곳[\s\S]*성공 200개에 들어가지 않았습니다/)
    const hypothesisSection = page.getByRole('heading', { name: chapterTitles[4], exact: true }).locator('xpath=ancestor::section')
    const hypothesisText = await hypothesisSection.innerText()
    assert.match(hypothesisText, /처음 생각은 이 기록으로는 뒷받침되지 않았습니다[\s\S]*200개가 모두 나쁘다는 뜻은 아닙니다[\s\S]*나머지가 어떤지는 모릅니다[\s\S]*출처가 하나도 없는 발표 자료에는 9점을 줬습니다[\s\S]*확인을 건너뛸 수는 없습니다/)
    assert.doesNotMatch(hypothesisText, /프로세스가 끝났다는 신호|실행이 끝났음을 보여줬다|완료율|실행 경로를 완료/)
    const rootSection = page.getByRole('heading', { name: chapterTitles[5], exact: true }).locator('xpath=ancestor::section')
    const rootText = await rootSection.innerText()
    assert.match(rootText, /모델만 탓할 일은 아니었습니다[\s\S]*"성공" 한 칸에 모아 적은 것도 우리였습니다[\s\S]*"성공으로 기록된 비율"이라고만 부르고[\s\S]*규칙은 그대로입니다[\s\S]*2026년 12월 22일까지 exp026은 채점하지 않았습니다/)
    assert.doesNotMatch(rootText, /완료율|실행 경로를 완료/)
    const resultSection = page.getByRole('heading', { name: chapterTitles[3], exact: true }).locator('xpath=ancestor::section')
    assert.match(await resultSection.innerText(), /파워포인트 32장과 PDF 32쪽이 모두 열렸고[\s\S]*어느 장에도 출처가 적혀 있지 않았고[\s\S]*내용이 믿을 만한지는 "모름"으로 남겼습니다[\s\S]*보태는 것을 고려하라는 내용입니다/)
    const mobileHero = page.getByRole('img', { name: /S&P 500 기업 엑셀은 점검 탈락/ })
    assert.match(await mobileHero.innerText(), /점검 탈락[\s\S]*500곳 중 35개 종목만 있음[\s\S]*자체 점검 2점[\s\S]*성공[\s\S]*파워포인트 32장, PDF 32쪽 열림[\s\S]*자체 점검 9점[\s\S]*따로 채점한 기록은 둘 다 없습니다/)
    const metrics = page.locator('.grid.grid-cols-3.border-y')
    const metricsText = await metrics.innerText()
    assert.match(metricsText, /200\/220[\s\S]*"성공"으로 기록된 과제[\s\S]*점검 탈락 14개, 오류 6개[\s\S]*105개[\s\S]*다시 돌렸다고 표시된 과제[\s\S]*실제로는 더 많음[\s\S]*2개[\s\S]*파일을 직접 열어 본 과제/)
    assert.doesNotMatch(metricsText, /완료율|실행 경로를 완료/)
    const chart = page.getByRole('heading', { name: chartTitle }).locator('xpath=ancestor::figure')
    assert.deepEqual(await chart.locator('.recharts-xAxis .recharts-cartesian-axis-tick-value').allTextContents(), ['2점', '3점', '4점', '5점', '6점', '7점', '8점', '9점', '10점'])
    assert.match(await chart.innerText(), /5점부터 "성공"이고, 오류로 끝난 6개는 점수가 없어 뺐습니다[\s\S]*엑셀은 2점, 발표 자료는 9점을 받았습니다/)
    assert.equal(await page.getByRole('img', { name: /^과제마다 모델이 스스로 매긴 점수\. .*4점: 성공 0개, 점검 탈락 6개\. 5점: 성공 39개, 점검 탈락 0개/ }).count(), 1)
    assert.equal(await page.locator('[data-citation-id]').count(), 39)
    assert.equal(await page.locator('[data-evidence-id]').count(), 16)

    const artifactCitation = page.locator('[data-citation-id="workbook-artifact"]').first()
    await artifactCitation.click()
    assert.match(page.url(), /#evidence-workbook-artifact$/)
    const artifactEvidence = page.locator('[data-evidence-id="workbook-artifact"]')
    assert.match(await artifactEvidence.innerText(), /sp500_pe_deep_dive\.xlsx@47aed3c · sha256 fb26bf7b…/)
    assert.equal(
      await artifactEvidence.locator('a').first().getAttribute('href'),
      'https://huggingface.co/datasets/HyeonSang/exp026_sandbox_skills_multimodal/blob/47aed3c0b13eaa90eb02803bec9d5c75e559f416/deliverable_files/8079e27d-b6f3-4f75-a9b5-db27903c798d/sp500_pe_deep_dive.xlsx',
    )
    const backref = artifactEvidence.getByRole('link', { name: /^03 첫 번째 결과물, 2번째 문단으로 돌아가기/ })
    assert.equal(await backref.getAttribute('href'), '#citation-section-3-paragraph-2-workbook-artifact')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)

    await page.evaluate(() => {
      globalThis.__successChartMutations = 0
      new MutationObserver((records) => {
        for (const record of records) {
          if (record.target instanceof SVGElement && record.target.closest('.recharts-wrapper')) globalThis.__successChartMutations += 1
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['d', 'width', 'height', 'transform'] })
    })
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(() => globalThis.__successChartMutations), 0)

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.reload()
    await source.waitFor()
    const desktopHero = page.locator('figure').first().locator('svg:visible')
    for (const text of ['점검 탈락', '성공', '열림 · 시트 5개', '500곳 중 35개 종목만 있음', '열림 · 파워포인트 32장, PDF 32쪽', '세 주제 있음 · 내용이 맞는지는 모름', '결과물을 따로 채점한 기록: 둘 다 없음']) {
      assert.equal(await desktopHero.getByText(text, { exact: true }).count(), 1)
    }
    const heroBox = await desktopHero.boundingBox()
    assert.ok(heroBox && heroBox.width > 900 && heroBox.height > 300)
    const firstSection = page.getByRole('heading', { name: chapterTitles[0], exact: true }).locator('xpath=ancestor::section')
    assert.equal(await firstSection.locator('h2').evaluate((node) => getComputedStyle(node).fontSize), '34px')
    assert.equal(await firstSection.locator('p').first().evaluate((node) => getComputedStyle(node).lineHeight), '34.85px')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)
    const korean = await shapeOf(page)

    const invalidSource = clone(successNote)
    invalidSource.interpretation.external_grade_available = true
    await page.route('**/generated/success-note.json*', (route) => route.fulfill({ json: invalidSource }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /success-note\.json/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/success-note.json*')

    const gradeDrift = clone(successNote)
    gradeDrift.grade_inventory.external_grade_matches = 1
    await page.route('**/generated/success-note.json*', (route) => route.fulfill({ json: gradeDrift }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /success-note\.json/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/success-note.json*')

    await page.route('**/generated/success-note.json*', (route) => route.fulfill({ body: 'null', contentType: 'application/json' }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /success-note\.json/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/success-note.json*')

    await page.route('**/generated/success-note.json*', (route) => route.fulfill({ status: 404, body: 'missing' }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /Failed to fetch success note: 404/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/success-note.json*')

    const missingReport = clone(reportsIndex)
    missingReport.reports = missingReport.reports.filter((report) => report.short_id !== 'exp026')
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: missingReport }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp026/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    const duplicateReport = clone(reportsIndex)
    duplicateReport.reports.push(clone(duplicateReport.reports.find((report) => report.short_id === 'exp026')))
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: duplicateReport }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp026/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    const malformedReport = clone(reportsIndex)
    malformedReport.reports.find((report) => report.short_id === 'exp026').task_qa['8079e27d-b6f3-4f75-a9b5-db27903c798d'] = 3
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: malformedReport }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp026/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    await page.route('**/generated/success-note.json*', (route) => route.abort())
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /Failed to fetch/)
    await assertSuccessHidden(page)
    await page.unroute('**/generated/success-note.json*')

    // In English: the same two files and the same bars, and the same silence when the data is missing or wrong.
    await page.goto(`${base}/notes/what-does-success-mean?lang=en`)
    await page.locator('[data-evidence-id]').first().waitFor()
    await assertEnglishTwin(page, { title: 'Does a 90.9% success rate mean the work got done?', korean })
    assert.deepEqual(await pictureProblems(page), [])
    await page.route('**/generated/success-note.json*', (route) => route.fulfill({ status: 404, body: 'missing' }))
    await page.reload()
    await assertOnlyTheMessage(page, /Failed to fetch success note: 404/)
    await page.unroute('**/generated/success-note.json*')
    await page.route('**/generated/success-note.json*', (route) => route.fulfill({ json: invalidSource }))
    await page.reload()
    await assertOnlyTheMessage(page, /success-note\.json/)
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
