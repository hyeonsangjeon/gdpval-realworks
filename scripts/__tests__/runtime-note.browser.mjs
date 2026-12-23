import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

import { assertEnglishTwin, assertOnlyTheMessage, pictureProblems, shapeOf } from './note-page.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const runtimePath = new URL('../../public/generated/runtime-note.json', import.meta.url)
const reportsPath = new URL('../../public/generated/reports-index.json', import.meta.url)
const chapterTitles = [
  '5시간 반을 돌린 실험이 꺼졌습니다',
  '다시 돌리는 동안에는 시간을 확인하지 않았습니다',
  '끝까지 돌았지만 모두 성공하지는 못했습니다',
  '시간 한도는 결과까지 바꿀 수 있습니다',
]
const chartTitle = '고친 뒤 두 실험은 어떻게 끝났나'
const sourceName = '이 글의 숫자가 나온 곳'

const clone = (value) => structuredClone(value)

async function assertBenchmarkHidden(page) {
  for (const title of chapterTitles) {
    assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 0)
  }
  assert.equal(await page.locator('.grid.grid-cols-3.border-y').count(), 0)
  assert.equal(await page.getByRole('heading', { name: chartTitle }).count(), 0)
  assert.equal(await page.getByRole('complementary', { name: sourceName }).count(), 0)
  assert.equal(await page.locator('[data-citation-id]').count(), 0)
  assert.equal(await page.locator('[data-evidence-id]').count(), 0)
}

async function main() {
  const [runtimeNote, reportsIndex] = await Promise.all([
    readFile(runtimePath, 'utf8').then(JSON.parse),
    readFile(reportsPath, 'utf8').then(JSON.parse),
  ])
  const server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'silent',
  })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port')
  const base = `http://127.0.0.1:${address.port}/gdpval-realworks`
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()

  try {
    await page.goto(`${base}/notes/360-minute-experiment?lang=ko`)
    const source = page.getByRole('complementary', { name: sourceName })
    await source.waitFor()
    assert.equal(await source.locator('a').count(), 11)
    const exp026Links = page.locator('a[href="https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp026"]')
    assert.ok(await exp026Links.count() >= 2)
    for (const link of await exp026Links.all()) {
      assert.equal(await link.getAttribute('target'), '_blank')
      assert.equal(await link.getAttribute('rel'), 'noopener noreferrer')
    }
    for (const title of chapterTitles) {
      assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 1)
    }
    assert.equal(await page.getByRole('heading', { name: '읽기 전에', exact: true }).count(), 1)
    assert.equal(await page.getByRole('img', { name: /시간 한도 330분에 걸려 강제로 꺼졌고/ }).count(), 1)
    const citationHrefs = await page.locator('[data-citation-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    assert.ok(citationHrefs.length > 0)
    for (const href of new Set(citationHrefs)) assert.equal(await page.locator(href).count(), 1)
    assert.equal(await page.locator('[data-evidence-id]').count(), 17)
    assert.deepEqual(
      await page.getByRole('heading', { name: chartTitle })
        .locator('xpath=ancestor::figure')
        .locator('.recharts-xAxis .recharts-cartesian-axis-tick-value')
        .allTextContents(),
      ['5월 · exp025', '7월 · exp026'],
    )
    // Success and the rest, as the two reports carry them. Both bars add up to every task.
    for (const [label, shortId] of [['5월 · exp025', 'exp025'], ['7월 · exp026', 'exp026']]) {
      const { total_tasks: total, success_count: success } = reportsIndex.reports.find((report) => report.short_id === shortId).summary
      assert.equal(await page.getByRole('img', { name: new RegExp(`${label}: 성공 ${success}개, 성공하지 못함 ${total - success}개`) }).count(), 1)
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)

    await page.evaluate(() => {
      globalThis.__runtimeChartMutations = 0
      new MutationObserver((records) => {
        for (const record of records) {
          if (record.target instanceof SVGElement && record.target.closest('.recharts-wrapper')) {
            globalThis.__runtimeChartMutations += 1
          }
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['d', 'width', 'height', 'transform'] })
    })
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(() => globalThis.__runtimeChartMutations), 0)

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.reload()
    await source.waitFor()
    const desktopHero = page.locator('figure').first().locator('svg:visible')
    assert.equal(await desktopHero.getByText('5월 18일 · 강제로 꺼진 실행', { exact: true }).count(), 1)
    assert.equal(await desktopHero.getByText('5월 20일에 고친 뒤', { exact: true }).count(), 1)
    const heroLabels = [
      '실행 한 번의 한도 360분', '과제를 돌리는 시간 한도 330분', '첫 바퀴 · 약 250분', '실패한 과제 다시 돌리기', '약 330분에 강제로 꺼짐',
      '과제를 돌리는 시간 한도 350분', '여유 60분', '290분에 스스로 멈춤',
    ]
    const labelBoxes = await desktopHero.locator('text').evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect()
      return { text: node.textContent ?? '', left: box.left, right: box.right, top: box.top, bottom: box.bottom }
    }))
    for (const label of heroLabels) assert.equal(labelBoxes.filter((box) => box.text === label).length, 1, label)
    // Every label in the picture, not only the ones named above.
    const overlapping = labelBoxes.flatMap((box, index) => labelBoxes.slice(index + 1)
      .filter((other) => box.left < other.right && other.left < box.right && box.top < other.bottom - 2 && other.top < box.bottom - 2)
      .map((other) => `${box.text} / ${other.text}`))
    assert.deepEqual(overlapping, [])
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false)
    const korean = await shapeOf(page)

    const invalidPolicy = clone(runtimeNote)
    invalidPolicy.current_policy.step_timeout_minutes = 280
    await page.route('**/generated/runtime-note.json*', (route) => route.fulfill({ json: invalidPolicy }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /runtime-note\.json/)
    await assertBenchmarkHidden(page)
    await page.unroute('**/generated/runtime-note.json*')

    await page.route('**/generated/runtime-note.json*', (route) => route.fulfill({ body: 'null', contentType: 'application/json' }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /runtime-note\.json/)
    await assertBenchmarkHidden(page)
    await page.unroute('**/generated/runtime-note.json*')

    const invalidReports = clone(reportsIndex)
    invalidReports.reports.find((report) => report.short_id === 'exp026')
      .recovery_stats.resume_rounds.per_round['1'] = null
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: invalidReports }))
    await page.reload()
    assert.match(await page.getByRole('alert').innerText(), /exp026/)
    await assertBenchmarkHidden(page)
    await page.unroute('**/generated/reports-index.json*')

    await page.reload()
    await source.waitFor()
    await page.evaluate((url) => {
      history.pushState({}, '', url)
      dispatchEvent(new PopStateEvent('popstate'))
    }, '/gdpval-realworks/notes/honest-pipeline-lower-score?lang=ko')
    await page.getByRole('heading', { name: '성공으로 기록됐지만 정말 성공이었을까', exact: true }).waitFor()
    await page.route('**/generated/runtime-note.json*', (route) => route.abort())
    await page.evaluate((url) => {
      history.pushState({}, '', url)
      dispatchEvent(new PopStateEvent('popstate'))
    }, '/gdpval-realworks/notes/360-minute-experiment?lang=ko')
    assert.match(await page.getByRole('alert').innerText(), /Failed to fetch/)
    await assertBenchmarkHidden(page)
    await page.unroute('**/generated/runtime-note.json*')

    // In English: the same note on the same data, and the same silence when the data is wrong.
    await page.goto(`${base}/notes/360-minute-experiment?lang=en`)
    await page.locator('[data-evidence-id]').first().waitFor()
    await assertEnglishTwin(page, { title: 'Getting through 220 work tasks under a time limit', korean })
    assert.deepEqual(await pictureProblems(page), [])
    await page.route('**/generated/runtime-note.json*', (route) => route.fulfill({ json: invalidPolicy }))
    await page.reload()
    await assertOnlyTheMessage(page, /runtime-note\.json/)
    await page.unroute('**/generated/runtime-note.json*')
    await page.route('**/generated/reports-index.json*', (route) => route.fulfill({ json: invalidReports }))
    await page.reload()
    await assertOnlyTheMessage(page, /exp026/)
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
