import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { buildSuccessNoteData } from '../aggregate-success-note.mjs'
import { gradeIdentityFromRaw } from '../grade-identity.mjs'

const readRepoFile = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

async function importTypeScriptModule(path) {
  const source = await readRepoFile(path)
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2020 }, reportDiagnostics: true })
  assert.equal(result.diagnostics?.length ?? 0, 0)
  return import(`data:text/javascript;base64,${Buffer.from(result.outputText).toString('base64')}`)
}

const HANGUL = /[\uAC00-\uD7AF]/

/** Every quoted string or template piece with Korean in it: what a reader can meet on the page. */
function koreanStrings(source) {
  const file = ts.createSourceFile('note.tsx', source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TSX)
  const found = []
  const visit = (node) => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && HANGUL.test(node.text)) {
      found.push(node.text.trim())
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

async function loadFixture() {
  const [selector, reportsIndex, source, report, entries] = await Promise.all([
    importTypeScriptModule('src/lib/successNoteBenchmark.ts'),
    readRepoFile('public/generated/reports-index.json').then(JSON.parse),
    readRepoFile('data/notes/success-layers.yaml'),
    readRepoFile('batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md'),
    readdir(new URL('../../data/grades/', import.meta.url), { withFileTypes: true }),
  ])
  const grades = []
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue
    const data = JSON.parse(await readRepoFile(`data/grades/${entry.name}`))
    grades.push({ path: entry.name, ...gradeIdentityFromRaw(entry.name, data) })
  }
  const note = { ...buildSuccessNoteData(source, report, grades), _generated: '2026-07-20T00:00:00.000Z' }
  return { ...selector, reports: reportsIndex.reports, note }
}

test('success selector joins exp026 summary, task QA, and pinned artifact facts', async () => {
  const { selectSuccessNoteBenchmark, reports, note } = await loadFixture()
  const selection = selectSuccessNoteBenchmark(reports, note)
  assert.equal(selection.status, 'ready')
  assert.deepEqual(selection.report, { shortId: 'exp026', totalTasks: 220, successCount: 200, successRatePct: 90.9, retriedCount: 105, avgQaScore: 6.24 })
  assert.equal(selection.workbook.observed.status, 'qa_failed')
  assert.equal(selection.workbook.observed.self_qa_score, 2)
  assert.equal(selection.workbook.inspection.company_rows, 35)
  assert.equal(selection.briefing.observed.status, 'success')
  assert.equal(selection.briefing.observed.self_qa_score, 9)
  assert.equal(selection.briefing.inspection.slide_count, 32)
  assert.equal(selection.interpretation.external_grade_available, false)
})

test('success selector fails closed for missing, duplicate, malformed report, and malformed source', async () => {
  const { selectSuccessNoteBenchmark, reports, note } = await loadFixture()
  const exp026 = reports.find((report) => report.short_id === 'exp026')
  assert.deepEqual(selectSuccessNoteBenchmark(reports.filter((report) => report.short_id !== 'exp026'), note), { status: 'missing', missingIds: ['exp026'] })
  assert.deepEqual(selectSuccessNoteBenchmark([...reports, exp026], note), { status: 'invalid', invalidSources: ['exp026'] })
  const badReport = structuredClone(reports)
  badReport.find((report) => report.short_id === 'exp026').task_qa['8079e27d-b6f3-4f75-a9b5-db27903c798d'] = 3
  assert.deepEqual(selectSuccessNoteBenchmark(badReport, note), { status: 'invalid', invalidSources: ['exp026'] })
  const badSource = structuredClone(note)
  badSource.tasks.workbook.inspection.company_rows = 36
  assert.deepEqual(selectSuccessNoteBenchmark(reports, badSource), { status: 'invalid', invalidSources: ['success-note.json'] })
  assert.deepEqual(selectSuccessNoteBenchmark(reports, null), { status: 'invalid', invalidSources: ['success-note.json'] })
})

test('success selector rejects identity, artifact hash, grade, and interpretation drift independently', async () => {
  const { selectSuccessNoteBenchmark, reports, note } = await loadFixture()
  const sourceCases = [
    ['HF revision', (source) => { source.huggingface.revision = '0'.repeat(40) }],
    ['workbook hash', (source) => { source.tasks.workbook.artifact_set.selected_primary.sha256 = '0'.repeat(64) }],
    ['briefing pages', (source) => { source.tasks.briefing.inspection.page_count = 31 }],
    ['quality claim', (source) => { source.interpretation.artifact_financial_accuracy_verified = true }],
    ['external grade', (source) => { source.grade_inventory.external_grade_matches = 1 }],
    ['caveat', (source) => { source.interpretation.caveats.pop() }],
  ]
  for (const [name, mutate] of sourceCases) {
    const invalid = structuredClone(note)
    mutate(invalid)
    assert.deepEqual(selectSuccessNoteBenchmark(reports, invalid), { status: 'invalid', invalidSources: ['success-note.json'] }, name)
  }
})

test('success article resolves all observations from evidence without static measurements', async () => {
  const [journal, page, hero] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
  ])
  const start = journal.indexOf("...journalCatalog['what-does-success-mean']")
  const end = journal.indexOf("...journalCatalog['why-build-a-sandbox']")
  const article = journal.slice(start, end)
  const taskHero = hero.slice(hero.indexOf('function TaskContrastVisual'), hero.indexOf('function SandboxVisual'))
  const successResolver = page.slice(page.indexOf('function resolveSuccessArticle'), page.indexOf('function BenchmarkDataSource'))

  assert.match(article, /benchmark: \{ kind: 'success' \}/)
  assert.match(article, /readingStyle: 'reflective'/)
  assert.match(article, /metrics: \[\]/)
  assert.match(article, /data: \[\]/)
  assert.match(article, /background: \{\s+paragraphs: \[/)
  assert.match(article, /revisedAt: '2026-12-22'/)
  for (const narrative of ['expectation', 'status', 'workbook', 'briefing', 'interpretation', 'decision']) {
    assert.match(article, new RegExp(`benchmarkNarrative: 'success-${narrative}'`))
  }
  assert.match(article, /label: '시작'[\s\S]*heading: '90\.9%를 보고 일이 끝났다고 생각했다'/)
  assert.match(article, /label: '확인 방법'[\s\S]*heading: '과제 두 개를 골라 파일을 직접 열었다'/)
  assert.match(article, /label: '첫 번째 결과물'[\s\S]*heading: '엑셀은 열렸지만 회사가 대부분 빠져 있었다'/)
  assert.match(article, /label: '두 번째 결과물'[\s\S]*heading: '발표 자료는 모양을 갖췄지만 내용은 확인하지 못했다'/)
  assert.match(article, /label: '알게 된 것'[\s\S]*heading: '"성공"이라는 기록만 보고 결과물을 넘길 수는 없다'/)
  assert.match(article, /label: '바꾼 것'[\s\S]*heading: '네 가지 질문에 따로 답하기로 했다'/)

  // What "성공" means is spelled out before the first number, and again where it is used.
  assert.match(article, /실행이 오류 없이 끝나고, 모델이 자기 결과물에 스스로 매긴 점수가 10점 만점에 5점 이상이면 성공입니다/)
  assert.match(successResolver, /자체 점검에서 \$\{passingScore\}점만 받아도 성공입니다/)
  assert.match(successResolver, /확인할 질문은 세 가지로 정했습니다/)
  // The spreadsheet failed its self-check: it must never read as one of the successes.
  assert.match(article, /탈락으로 기록된 엑셀에는/)
  assert.match(successResolver, /그래서 이 엑셀은 성공 \$\{report\.successCount\}개에 들어가지 않았습니다/)
  assert.match(successResolver, /두 파일에서 알게 된 것은 세 가지입니다/)
  assert.match(successResolver, /요청을 제대로 지켰는지는 "모름"으로 남겼습니다/)
  assert.match(successResolver, /"성공으로 기록된 비율"로만 남기고/)
  assert.doesNotMatch(successResolver, /완료율|실행 경로를 완료|프로세스가 끝났다는 신호|실행이 끝났음을 보여줬다/)
  assert.match(successResolver, /바로 넘겨도 된다는 처음 생각은 맞지 않았습니다/)
  assert.match(successResolver, /과제 두 개만 열어 봤으니 나머지가 어떤지는 모릅니다/)
  assert.match(successResolver, /문제가 모델에만 있지는 않았습니다/)
  assert.doesNotMatch(article, /value: '90\.9%'|value: '105'|value: '6\.24'|35\/500|2\/10|9\/10|32장|35곳|465곳|105개|6\.24/)
  assert.match(page, /useSuccessNote\(usesSuccessBenchmark\)/)
  assert.match(page, /selectSuccessNoteBenchmark\(reports, successNote\)/)
  assert.match(page, /resolveSuccessArticle\(article, readySuccessBenchmark\)/)
  assert.match(page, /generated\/success-note\.json/)
  assert.match(taskHero, /workbook\.inspection\.company_rows/)
  assert.match(taskHero, /briefing\.inspection\.slide_count/)
  // The recorded status is shown as a word, not as the code's own name for it.
  assert.match(hero, /const taskStatusNames[^=]*= \{\s+success: '성공',\s+qa_failed: '점검 탈락',\s+\}/)
  assert.match(successResolver, /const statusNames = \{ success: '성공', qa_failed: '점검 탈락' \} as const/)
  assert.match(taskHero, /taskStatusNames\[workbook\.observed\.status\]/)
  assert.match(taskHero, /taskStatusNames\[briefing\.observed\.status\]/)
  assert.doesNotMatch(taskHero, />2\/10<|>9\/10<|>35 \/ 500 companies<|500곳 중 35곳|만점에 [29]점/)

  // In-house words stay out of the page. File names and code names live in the evidence list.
  const dataSource = page.slice(page.indexOf('function SuccessDataSource'), page.indexOf('function ArticleBackground'))
  const mobileHero = hero.slice(hero.indexOf("if (variant === 'task-contrast')"), hero.indexOf('A CONTROLLED WORKSPACE'))
  const visible = [
    ...koreanStrings(`const note = {${article.slice(0, article.indexOf('\n    evidence: [')).replace(/^[^\n]*\n/, '')}}`),
    ...koreanStrings(successResolver),
    ...koreanStrings(dataSource),
    ...koreanStrings(taskHero),
    ...koreanStrings(`function mobile() { ${mobileHero}`),
  ]
  assert.ok(visible.length > 60, `only ${visible.length} Korean strings were read`)
  for (const string of visible) {
    const text = string.replace(/\([\w-]+\.json\)/g, '')
    assert.doesNotMatch(text, /불변식|표면|경계|계약|정체성|병목|관측|배분|인과|태스크|워크북|브리핑/, text)
    assert.doesNotMatch(text, /checked-in|snapshot|sector|pinned|runner|baseline|qa_failed|pre-grading|workbook|briefing|\bsuccess\b|\breport\b/i, text)
    assert.doesNotMatch(text, /!|—/, text)
  }
})

test('numbers written by hand in the success article match the checked-in records', async () => {
  const [page, report, yaml, runner, readme, entries] = await Promise.all([
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
    readRepoFile('batch-runner/core/sandbox_runner.py'),
    readRepoFile('README_KR.md'),
    readdir(new URL('../../data/grades/', import.meta.url)),
  ])
  const resolver = page.slice(page.indexOf('function resolveSuccessArticle'), page.indexOf('function ExperimentDetailLink'))

  // "5점 이상이면 성공": the settings file names the score, and the report's table follows it.
  assert.match(yaml, /^ +min_score: 5$/m)
  assert.match(resolver, /const passingScore = 5\n/)
  const rows = [...report.matchAll(/^\| \d+ \| `[0-9a-f]{8}…` \| [^|]+ \| [^|]+ \| \S+ (success|error|qa_failed) \| [^|]+ \| \d+ \| (?:(\d+)\/10|-) \|/gm)]
    .map(([, status, score]) => ({ status, score: score ? Number(score) : null }))
  assert.equal(rows.length, 220)
  const successes = rows.filter((row) => row.status === 'success')
  assert.equal(successes.length, 200)
  assert.ok(successes.every((row) => row.score >= 5))
  assert.ok(rows.filter((row) => row.status === 'qa_failed').every((row) => row.score < 5))
  assert.match(resolver, new RegExp(`const successAtPassingScore = ${successes.filter((row) => row.score === 5).length}\\n`))

  // The internet was off in the sandbox, the README keeps the signals apart, and nothing has graded exp026.
  assert.match(runner, /"--network", "none"/)
  for (const signal of ['실행 완료', '산출물 무결성', 'Self-QA', '외부 채점']) assert.ok(readme.includes(`| ${signal} |`), signal)
  assert.deepEqual(entries.filter((name) => /^exp026_/.test(name)), [])
})

test('success article maps every reflective claim to pinned detailed evidence', async () => {
  const journal = await readRepoFile('src/data/journal.ts')
  const start = journal.indexOf("...journalCatalog['what-does-success-mean']")
  const end = journal.indexOf("...journalCatalog['why-build-a-sandbox']")
  const article = journal.slice(start, end)
  const evidenceStart = article.indexOf('\n    evidence: [')
  const citations = article.slice(0, evidenceStart)
  const evidence = article.slice(evidenceStart)
  const evidenceIds = [...evidence.matchAll(/\bid: '([^']+)'/g)].map((match) => match[1])
  const expectedIds = [
    'exp026-summary', 'workbook-row', 'workbook-qa', 'workbook-prompt', 'workbook-artifact',
    'briefing-row', 'briefing-prompt', 'briefing-artifacts', 'grade-inventory', 'success-contract',
    'success-rule', 'passing-score', 'sandbox-network', 'readme-signals', 'grades-today',
  ]
  const citationIds = [...citations.matchAll(new RegExp(`'(${expectedIds.join('|')})'`, 'g'))].map((match) => match[1])
  assert.equal(evidenceIds.length, 15)
  assert.equal(new Set(evidenceIds).size, 15)
  assert.deepEqual([...evidenceIds].sort(), [...expectedIds].sort())
  assert.equal(citationIds.length, 45)
  assert.deepEqual([...new Set(citationIds)].sort(), [...expectedIds].sort())
  assert.match(article, /report\.md@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L1-L56/)
  assert.match(article, /report\.md@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L1073-L1077/)
  assert.match(article, /self_report\.json@\$\{SUCCESS_HF_REVISION\.slice\(0, 7\)\} · task_results\[135\] · L5883-L5921 · sha256 ec93ad9a…/)
  assert.match(article, /self_report\.json@\$\{SUCCESS_HF_REVISION\.slice\(0, 7\)\} · task_results\[137\] · L5963-L5999 · sha256 ec93ad9a…/)
  assert.match(article, /sp500_pe_deep_dive\.xlsx@\$\{SUCCESS_HF_REVISION\.slice\(0, 7\)\} · sha256 fb26bf7b…/)
  assert.match(article, /tree\/\$\{SUCCESS_SOURCE_SHA\}\/data\/grades/)
  assert.match(journal, /const SUCCESS_CONTRACT_SHA = '99601b80b293364de29ce1d437712e6d648ac648'/)
  assert.match(article, /success-layers\.yaml@\$\{SUCCESS_CONTRACT_SHA\.slice\(0, 7\)\} · L1-L123/)
  assert.match(article, /\$\{SUCCESS_CONTRACT_SOURCE\}\/data\/notes\/success-layers\.yaml#L1-L123/)
  assert.match(article, /step2_run_inference\.py@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L2159-L2168/)
  assert.match(article, /exp026_sandbox_skills_multimodal\.yaml@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L213-L218/)
  assert.match(article, /sandbox_runner\.py@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L1181-L1188/)
  assert.match(article, /README_KR\.md@\$\{REWRITE_SOURCE_SHA\.slice\(0, 7\)\} · L87-L94/)
  assert.match(article, /tree\/\$\{REWRITE_SOURCE_SHA\}\/data\/grades/)
})

test('success source and browser suite are wired into the Pages gate', async () => {
  const [packageJson, deploy] = await Promise.all([
    readRepoFile('package.json').then(JSON.parse),
    readRepoFile('.github/workflows/deploy.yml'),
  ])
  assert.match(packageJson.scripts.aggregate, /aggregate-success-note\.mjs/)
  assert.match(packageJson.scripts.prebuild, /aggregate-success-note\.mjs/)
  assert.match(packageJson.scripts['test:aggregate:prepared'], /aggregate-success-note\.test\.mjs/)
  assert.match(packageJson.scripts['test:aggregate:prepared'], /success-note\.test\.mjs/)
  assert.match(packageJson.scripts['test:notes-browser:dist'], /test:success-browser:dist/)
  assert.match(deploy, /- 'data\/notes\/success-layers\.yaml'/)
  assert.match(deploy, /Build[\s\S]*Verify aggregate contracts and pinned history[\s\S]*Verify Field Notes in browser[\s\S]*Upload Pages artifact/)
})
