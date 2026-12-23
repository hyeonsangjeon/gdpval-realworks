import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { buildSuccessNoteData } from '../aggregate-success-note.mjs'
import { gradeIdentityFromRaw } from '../grade-identity.mjs'
import { gitShow } from './note-charts-set.mjs'
import { exportSource, textIn } from './note-text.mjs'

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

/** Status and self-check score of every task in exp026's checked-in report table. */
function reportRows(report) {
  return [...report.matchAll(/^\| \d+ \| `[0-9a-f]{8}…` \| [^|]+ \| [^|]+ \| \S+ (success|error|qa_failed) \| [^|]+ \| \d+ \| (?:(\d+)\/10|-) \|/gm)]
    .map(([, status, score]) => ({ status, score: score ? Number(score) : null }))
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
  // The scores the text counts from, checked against the report's own table.
  const rows = reportRows(await readRepoFile('batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md'))
  assert.equal(rows.length, 220)
  const scored = rows.filter((row) => row.score !== null)
  assert.deepEqual(selection.selfCheck, {
    passingScore: 5,
    byScore: [...new Set(scored.map((row) => row.score))].sort((left, right) => left - right)
      .map((score) => ({ score, tasks: scored.filter((row) => row.score === score).length })),
  })
  assert.ok(rows.every((row) => row.status === (row.score === null ? 'error' : row.score >= 5 ? 'success' : 'qa_failed')))
  assert.deepEqual(['success', 'qa_failed', 'error'].map((status) => rows.filter((row) => row.status === status).length), [200, 14, 6])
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
  // Scores that no longer add up to the summary: a success below the passing score, a missing score, a score off the scale.
  const scoreCases = [
    (scores, taskId) => { scores[taskId] = 4 },
    (scores, taskId) => { delete scores[taskId] },
    (scores, taskId) => { scores[taskId] = 11 },
  ]
  for (const mutate of scoreCases) {
    const badScores = structuredClone(reports)
    const scores = badScores.find((report) => report.short_id === 'exp026').task_qa
    mutate(scores, Object.keys(scores).find((taskId) => scores[taskId] === 5))
    assert.deepEqual(selectSuccessNoteBenchmark(badScores, note), { status: 'invalid', invalidSources: ['exp026'] })
  }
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
  const [journal, page, hero, words] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
    readRepoFile('src/notes/ko/what-does-success-mean.ts'),
  ])
  const start = journal.indexOf("...journalCatalog['what-does-success-mean']")
  const end = journal.indexOf("...journalCatalog['why-build-a-sandbox']")
  const article = journal.slice(start, end)
  // What the picture draws, and what it says.
  const taskHero = hero.slice(hero.indexOf('function TaskContrastVisual'), hero.indexOf('function SandboxVisual'))
  const pictureWords = exportSource(words, 'picture')
  const successResolver = exportSource(words, 'resolved')

  assert.match(article, /benchmark: \{ kind: 'success' \}/)
  assert.match(article, /readingStyle: 'reflective'/)
  assert.match(article, /metrics: \[\]/)
  assert.match(article, /background: \{\s+paragraphs: \[/)
  assert.match(article, /revisedAt: '2026-12-24'/)
  for (const narrative of ['expectation', 'status', 'workbook', 'briefing', 'interpretation', 'decision']) {
    assert.match(article, new RegExp(`benchmarkNarrative: 'success-${narrative}'`))
  }
  assert.match(article, /label: '시작'[\s\S]*heading: '90\.9%를 보고 일이 끝났다고 생각했습니다'/)
  assert.match(article, /label: '확인 방법'[\s\S]*heading: '과제 두 개를 골라 파일을 직접 열었습니다'/)
  assert.match(article, /label: '첫 번째 결과물'[\s\S]*heading: '엑셀은 열렸지만 회사가 대부분 빠져 있었습니다'/)
  assert.match(article, /label: '두 번째 결과물'[\s\S]*heading: '발표 자료는 모양을 갖췄지만 내용은 확인하지 못했습니다'/)
  assert.match(article, /label: '알게 된 것'[\s\S]*heading: '"성공"이라는 기록만 보고 결과물을 그대로 쓸 수는 없습니다'/)
  assert.match(article, /label: '바꾼 것'[\s\S]*heading: '네 가지 질문에 따로 답하기로 했습니다'/)

  // What "성공" means is spelled out before the first number, and again where it is used.
  assert.match(article, /코드가 오류 없이 끝나 결과 파일이 나오고, 모델이 자기 결과물에 스스로 매긴 점수\(자체 점검\)가 10점 만점에 5점 이상이면 성공입니다/)
  assert.match(article, /사람이나 다른 모델이 결과물을 확인한 것은 아닙니다\. 따로 채점하는 단계가 있지만, exp026은 아직 거치지 않았습니다/)
  assert.match(successResolver, /\$\{passingScore\}점만 받으면 성공으로 기록되기 때문입니다/)
  // Four questions, asked once and counted the same way everywhere.
  assert.match(successResolver, /결과물마다 아래 네 가지를 물었습니다/)
  assert.match(successResolver, /품질은 전문가가 채점해야 알 수 있어서 "모름"으로 남겼습니다/)
  // The third question stayed open for the presentation, and the note says so where it asks it.
  assert.match(successResolver, /발표 자료가 부탁한 내용을 제대로 갖췄는지는 답하지 못했습니다/)
  // The front page explains the four signals. It does not list them for every experiment.
  assert.match(successResolver, /각각 무엇을 말해 주고 무엇은 말해 주지 못하는지 나눠 적은 표를 넣었습니다/)
  assert.match(article, /benchmarkNarrative: 'success-status'[\s\S]*?points: \[\s+'실행: [^']+',\s+'파일: [^']+',\s+'내용: [^']+',\s+'품질: [^']+',\s+\]/)
  // The spreadsheet failed its self-check: it must never read as one of the successes.
  assert.match(article, /탈락한 엑셀에는/)
  assert.match(successResolver, /그래서 이 엑셀은 성공 \$\{report\.successCount\}개에 들어가지 않았습니다/)
  // Alphabet is listed twice, once per share class, so the 35 rows are 35 tickers and not 35 companies.
  assert.match(successResolver, /\$\{workbook\.inspection\.unique_tickers\}개 종목에서 끝났습니다/)
  assert.doesNotMatch(words, /중복 없이|(?:company_rows|unique_tickers)\}곳/)
  // The last slide only suggests adding current data. The note may not say that it must be added.
  assert.match(successResolver, /최근 투자 통계 같은 자료를 보태는 것을 고려하라는 내용입니다/)
  assert.match(successResolver, /어느 장에도 출처가 적혀 있지 않았고/)
  assert.match(successResolver, /내용이 믿을 만한지는 "모름"으로 남겼습니다/)
  assert.match(successResolver, /"성공으로 기록된 비율"이라고만 부르고/)
  assert.doesNotMatch(successResolver, /완료율|실행 경로를 완료|프로세스가 끝났다는 신호|실행이 끝났음을 보여줬다/)
  // Two files cannot prove the first idea wrong. They only fail to support it.
  assert.match(successResolver, /그대로 써도 된다는 처음 생각은 이 기록으로는 뒷받침되지 않았습니다/)
  assert.doesNotMatch(successResolver, /처음 생각은 (?:맞지 않았|틀렸)/)
  assert.match(successResolver, /모두 나쁘다는 뜻은 아닙니다\. 두 개만 열어 봤으니 나머지가 어떤지는 모릅니다/)
  assert.match(successResolver, /모델만 탓할 일은 아니었습니다/)
  assert.doesNotMatch(article, /value: '90\.9%'|value: '105'|value: '6\.24'|35\/500|2\/10|9\/10|32장|35곳|465곳|35개 종목|105개|39개|6\.24/)
  assert.match(page, /useSuccessNote\(usesSuccessBenchmark\)/)
  assert.match(page, /selectSuccessNoteBenchmark\(reports, successNote\)/)
  assert.match(page, /resolveSuccessArticle\(article, readySuccessBenchmark, text\)/)
  assert.match(page, /generatedFile\('success-note\.json'\)/)
  assert.match(pictureWords, /workbook\.inspection\.unique_tickers/)
  assert.match(pictureWords, /briefing\.inspection\.slide_count/)
  assert.match(taskHero, /\.\.\.words\.workbook[\s\S]*\.\.\.words\.briefing[\s\S]*card\.rows\.map/)
  // The model was shown the beginning of the files only, so the note may not say that it saw the last slide. It did see its own text, which says the same.
  assert.match(successResolver, /점검할 때 모델은 파일의 앞부분만 봐서 마지막 장의 안내는 보지 못했습니다\. 하지만 파일과 함께 쓴 답글에도 인터넷 없이 일반적인 시장 지식으로 썼다는 말이 있었고, 이 답글은 점검할 때 함께 봤습니다/)
  // The recorded status is shown as a word, not as the code's own name for it.
  assert.match(words, /\nconst statusNames = \{ success: '성공', qa_failed: '점검 탈락' \} as const\n/)
  assert.match(pictureWords, /\['기록된 상태', statusNames\[workbook\.observed\.status\]\]/)
  assert.match(pictureWords, /\['기록된 상태', statusNames\[briefing\.observed\.status\]\]/)
  for (const source of [taskHero, pictureWords]) assert.doesNotMatch(source, />2\/10<|>9\/10<|>35 \/ 500 companies<|500곳 중 35곳|만점에 [29]점/)

  // In-house words stay out of the page. File names and code names live in the evidence list.
  const visible = [
    ...koreanStrings(`const note = {${article.slice(0, article.indexOf('\n    evidence: [')).replace(/^[^\n]*\n/, '')}}`),
    // The results, both pictures, the data box and the messages.
    ...textIn(words),
  ]
  assert.ok(visible.length > 60, `only ${visible.length} Korean strings were read`)
  for (const string of visible) {
    const text = string.replace(/\([\w-]+\.json\)/g, '')
    assert.doesNotMatch(text, /불변식|표면|경계|계약|정체성|병목|관측|배분|인과|태스크|워크북|브리핑/, text)
    assert.doesNotMatch(text, /checked-in|snapshot|sector|pinned|runner|baseline|qa_failed|pre-grading|workbook|briefing|\bsuccess\b|\breport\b/i, text)
    assert.doesNotMatch(text, /!|—/, text)
  }
})

test('what the success article says about its rules and grades matches the checked-in records', async () => {
  const [selector, yaml, step2, runner, readme, entries] = await Promise.all([
    readRepoFile('src/lib/successNoteBenchmark.ts'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
    readRepoFile('batch-runner/step2_run_inference.py'),
    readRepoFile('batch-runner/core/sandbox_runner.py'),
    readRepoFile('README_KR.md'),
    readdir(new URL('../../data/grades/', import.meta.url), { recursive: true }),
  ])

  // "5점 이상이면 성공": the settings file names the score, and the page's selector holds the same one.
  assert.match(yaml, /^ +min_score: 5$/m)
  assert.match(selector, /const PASSING_SCORE = 5 as const\n/)
  // How much of the files the self-check of exp026 saw, at the lines the source names.
  const linesAt = (path, from, to) => gitShow('865b3e43093ddcb6942f628eb81544e5de16e15c', path).split('\n').slice(from - 1, to).join('\n')
  assert.match(linesAt('batch-runner/step2_run_inference.py', 926, 928), /3000 chars[\s\S]*preview = preview\[:3000\]/)
  // The text the model wrote along with its files goes into the check too, at the line the source names. The settings of exp026 have a place for it.
  assert.match(linesAt('batch-runner/step2_run_inference.py', 939, 939), /deliverable_text=\(deliverable_text or ""\)\[:2000\]/)
  assert.match(yaml, /Text response: \{deliverable_text\}/)
  assert.match(linesAt('batch-runner/core/file_preview.py', 78, 79), /_fmt_size\(file_size\)[\s\S]*Type: \{ext\} — preview not supported/)
  assert.match(linesAt('batch-runner/core/file_preview.py', 250, 250), /pdf\.pages\[:5\]/)
  assert.doesNotMatch(gitShow('865b3e43093ddcb6942f628eb81544e5de16e15c', 'batch-runner/core/file_preview.py'), /pptx/)
  // "규칙은 그대로입니다": today's program still turns a miss into qa_failed.
  assert.match(step2, /- passed=False → 재시도 후에도 score < min_score 면 qa_failed/)

  // The internet was off in the sandbox, and the README keeps the four signals apart.
  assert.match(runner, /"--network", "none"/)
  for (const signal of ['실행 완료', '산출물 무결성', 'Self-QA', '외부 채점']) assert.ok(readme.includes(`| ${signal} |`), signal)

  // Nothing at any depth has graded exp026. The one name that looks like it, exp026c, is a one-task cost test.
  const named = entries.filter((path) => /(?:^|\/)exp026[^/]*$/.test(path))
  assert.ok(named.length > 0)
  assert.ok(named.every((path) => /^_diagnostic\/[0-9a-f]{64}\/exp026c_cost_receipt_smoke__/.test(path)), named.join('\n'))
  for (const path of named.filter((name) => name.endsWith('.json'))) {
    const grade = JSON.parse(await readRepoFile(`data/grades/${path}`))
    assert.equal(grade.source_inference_experiment_id ?? grade.experiment_id, 'exp026c_cost_receipt_smoke')
    assert.equal(grade.expected_task_count, 1)
  }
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
    'exp026-summary', 'success-rule', 'passing-score', 'briefing-artifacts', 'grades-today',
    'workbook-row', 'briefing-row', 'success-contract', 'grade-inventory', 'workbook-prompt',
    'workbook-artifact', 'workbook-qa', 'sandbox-network', 'briefing-prompt', 'self-check-view',
    'briefing-answer', 'readme-signals', 'rule-today',
  ]
  const citationIds = [...citations.matchAll(new RegExp(`'(${expectedIds.join('|')})'`, 'g'))].map((match) => match[1])
  assert.equal(evidenceIds.length, 18)
  assert.equal(new Set(evidenceIds).size, 18)
  assert.deepEqual(evidenceIds, expectedIds)
  assert.equal(citationIds.length, 41)
  // Every source is cited, and the list is numbered in the order a reader meets the citations.
  assert.deepEqual([...new Set(citationIds)], expectedIds)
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
  assert.match(article, /step2_run_inference\.py@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L926-L928/)
  assert.match(article, /exp026_sandbox_skills_multimodal\.yaml@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L213-L218/)
  assert.match(article, /sandbox_runner\.py@\$\{SUCCESS_SOURCE_SHA\.slice\(0, 7\)\} · L1181-L1188/)
  assert.match(article, /README_KR\.md@\$\{REWRITE_SOURCE_SHA\.slice\(0, 7\)\} · L87-L94/)
  assert.match(article, /tree\/\$\{REWRITE_SOURCE_SHA\}\/data\/grades/)
  assert.match(article, /step2_run_inference\.py@\$\{REWRITE_SOURCE_SHA\.slice\(0, 7\)\} · L4224-L4232/)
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
