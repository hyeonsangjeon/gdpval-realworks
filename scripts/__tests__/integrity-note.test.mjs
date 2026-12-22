import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { buildIntegrityNoteData } from '../aggregate-integrity-note.mjs'

const readRepoFile = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

async function importTypeScriptModule(path) {
  const source = await readRepoFile(path)
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2020 },
    reportDiagnostics: true,
  })
  assert.equal(result.diagnostics?.length ?? 0, 0)
  return import(`data:text/javascript;base64,${Buffer.from(result.outputText).toString('base64')}`)
}

async function loadFixture() {
  const [selector, reportsIndex, source, beforeConfig, afterConfig] = await Promise.all([
    importTypeScriptModule('src/lib/integrityNoteBenchmark.ts'),
    readRepoFile('public/generated/reports-index.json').then(JSON.parse),
    readRepoFile('data/notes/integrity-incidents.yaml'),
    readRepoFile('batch-runner/experiments/exp013_GPT54_reasoning_high.yaml'),
    readRepoFile('batch-runner/experiments/exp025_GPT54_high_postfix.yaml'),
  ])
  return {
    ...selector,
    reports: reportsIndex.reports,
    note: { ...buildIntegrityNoteData(source, beforeConfig, afterConfig), _generated: '2026-07-18T00:00:00.000Z' },
  }
}

test('integrity selector joins exp013 and exp025 report observations without causal attribution', async () => {
  const { selectIntegrityNoteBenchmark, reports, note } = await loadFixture()
  const selection = selectIntegrityNoteBenchmark(reports, note)
  assert.equal(selection.status, 'ready')
  assert.deepEqual(selection.rows.map((row) => ({
    id: row.shortId,
    success: `${row.successCount}/${row.totalTasks}`,
    completion: row.successRatePct,
    errors: row.errorCount,
    retries: row.retriedCount,
    qa: row.avgQaScore,
    residual: row.residualCount,
  })), [
    { id: 'exp013', success: '211/220', completion: 95.9, errors: 9, retries: 54, qa: 6.07, residual: 0 },
    { id: 'exp025', success: '181/220', completion: 82.3, errors: 17, retries: 66, qa: 6.47, residual: 22 },
  ])
  assert.equal(selection.observedGapPctPoints, -13.6)
  assert.equal(selection.successDifference, -30)
  assert.equal(selection.interpretation.causal_attribution, false)
})

test('integrity selector reports missing, duplicate, malformed report, and malformed source', async () => {
  const { selectIntegrityNoteBenchmark, reports, note } = await loadFixture()
  const matching = reports.filter((report) => ['exp013', 'exp025'].includes(report.short_id))
  assert.deepEqual(selectIntegrityNoteBenchmark(matching.filter((report) => report.short_id !== 'exp013'), note), { status: 'missing', missingIds: ['exp013'] })
  assert.deepEqual(
    selectIntegrityNoteBenchmark([...matching, matching.find((report) => report.short_id === 'exp013')], note),
    { status: 'invalid', invalidSources: ['exp013'] },
  )

  const invalidReport = structuredClone(matching)
  invalidReport.find((report) => report.short_id === 'exp025').summary.success_rate_pct = 82.4
  assert.deepEqual(selectIntegrityNoteBenchmark(invalidReport, note), { status: 'invalid', invalidSources: ['exp025'] })
  assert.deepEqual(selectIntegrityNoteBenchmark(matching, null), { status: 'invalid', invalidSources: ['integrity-note.json'] })

  const invalidSource = structuredClone(note)
  invalidSource.interpretation.causal_attribution = true
  assert.deepEqual(selectIntegrityNoteBenchmark(matching, invalidSource), { status: 'invalid', invalidSources: ['integrity-note.json'] })
})

test('integrity selector rejects identity, scope, count, and history drift independently', async () => {
  const { selectIntegrityNoteBenchmark, reports, note } = await loadFixture()
  const matching = reports.filter((report) => ['exp013', 'exp025'].includes(report.short_id))
  const cases = [
    ['experiment identity', (report) => { report.meta.experiment_id = 'wrong' }],
    ['date', (report) => { report.meta.date = '2026-05-21' }],
    ['condition', (report) => { report.meta.condition_name = 'wrong' }],
    ['model', (report) => { report.meta.model = 'wrong' }],
    ['mode', (report) => { report.meta.execution_mode = 'code_interpreter' }],
    ['scope', (report) => { report.meta.report_scope = 'graded' }],
    ['task count', (report) => { report.summary.total_tasks = 50 }],
    ['success count', (report) => { report.summary.success_count = 221 }],
    ['error count', (report) => { report.summary.error_count = 50 }],
    ['retry count', (report) => { report.summary.retried_count = 221 }],
    ['QA', (report) => { report.summary.avg_qa_score = Number.NaN }],
  ]
  for (const [name, mutate] of cases) {
    const invalid = structuredClone(matching)
    mutate(invalid.find((report) => report.short_id === 'exp025'))
    assert.deepEqual(selectIntegrityNoteBenchmark(invalid, note), { status: 'invalid', invalidSources: ['exp025'] }, name)
  }

  const badHistory = structuredClone(note)
  badHistory.history.core_fix_commit = '0'.repeat(40)
  assert.deepEqual(selectIntegrityNoteBenchmark(matching, badHistory), { status: 'invalid', invalidSources: ['integrity-note.json'] })

  const sourceCases = [
    ['compared field type', (source) => { source.comparison.compared_fields[0] = null }],
    ['compared field duplicate', (source) => { source.comparison.compared_fields[2] = 'condition_a' }],
    ['compared field replacement', (source) => { source.comparison.compared_fields[1] = 'condition_b' }],
    ['compared field addition', (source) => { source.comparison.compared_fields.push('extra') }],
    ['identity type', (source) => { source.interpretation.missing_execution_identities[0] = null }],
    ['identity duplicate', (source) => { source.interpretation.missing_execution_identities[3] = 'execution_git_sha' }],
    ['identity replacement', (source) => { source.interpretation.missing_execution_identities[1] = 'unrelated_identity' }],
    ['identity addition', (source) => { source.interpretation.missing_execution_identities.push('extra_identity') }],
  ]
  for (const [name, mutate] of sourceCases) {
    const invalid = structuredClone(note)
    mutate(invalid)
    assert.deepEqual(
      selectIntegrityNoteBenchmark(matching, invalid),
      { status: 'invalid', invalidSources: ['integrity-note.json'] },
      name,
    )
  }
})

test('integrity article and hero resolve from evidence without static measurement values', async () => {
  const [journal, hero, page] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
    readRepoFile('src/pages/JournalArticle.tsx'),
  ])
  const articleStart = journal.indexOf("...journalCatalog['honest-pipeline-lower-score']")
  const articleEnd = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const article = journal.slice(articleStart, articleEnd)
  const heroStart = hero.indexOf('function IntegrityVisual')
  const heroEnd = hero.indexOf('function PerceptionVisual')
  const integrityHero = hero.slice(heroStart, heroEnd)

  assert.match(article, /benchmark: \{ kind: 'integrity' \}/)
  assert.match(article, /readingStyle: 'reflective'/)
  assert.match(article, /metrics: \[\]/)
  assert.match(article, /data: \[\]/)
  assert.doesNotMatch(article, /95\.9|82\.3|211\/220|181\/220|13\.6|value: '66'/)
  assert.match(integrityHero, /before\.successRatePct/)
  assert.match(integrityHero, /after\.successRatePct/)
  assert.match(integrityHero, /observedGapPctPoints/)
  assert.doesNotMatch(integrityHero, />95\.9%<|>82\.3%<|-13\.6%p/)
  assert.match(integrityHero, /고친 효과를 잰 값이 아님/)
  assert.match(page, /useIntegrityNote\(usesIntegrityBenchmark\)/)
  assert.match(page, /selectIntegrityNoteBenchmark\(reports, integrityNote\)/)
  assert.match(page, /resolveIntegrityArticle\(article, readyIntegrityBenchmark\)/)
  assert.match(page, /generated\/integrity-note\.json/)
})

// The thesis, the dek and the task-table counts are plain text: no data file
// carries them. They are recounted here from the two checked-in report tables,
// so the text and the reports cannot part ways without a failure.
test('integrity article text names the counts the two report tables carry', async () => {
  const [page, journal, exp013Report, exp025Report, exp013Config, exp025Config] = await Promise.all([
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/data/journal.ts'),
    readRepoFile('batch-runner/results/exp013_GPT54_reasoning_high/report/report.md'),
    readRepoFile('batch-runner/results/exp025_GPT54_high_postfix/report/report.md'),
    readRepoFile('batch-runner/experiments/exp013_GPT54_reasoning_high.yaml'),
    readRepoFile('batch-runner/experiments/exp025_GPT54_high_postfix.yaml'),
  ])
  const parseTaskRows = (report) => {
    const start = report.indexOf('## Task Results')
    const table = report.slice(start, report.indexOf('\n## ', start + 1))
    return new Map([...table.matchAll(/^\| (\d+) \| `([0-9a-f]{8})…` \|[^|]*\|[^|]*\| \S+ (\w+) \|[^|]*\|[^|]*\| ([^|]+) \|/gm)]
      .map(([, position, id, status, qa]) => [id, { position: Number(position), status, qa: qa === '-' ? null : Number.parseInt(qa, 10) }]))
  }
  const march = parseTaskRows(exp013Report)
  const may = parseTaskRows(exp025Report)
  const withStatus = (rows, status) => [...rows].filter(([, row]) => row.status === status)
  const article = journal.slice(
    journal.indexOf("...journalCatalog['honest-pipeline-lower-score']"),
    journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']"),
  )
  const prose = page.slice(page.indexOf('function resolveIntegrityArticle'), page.indexOf('function resolvePerceptionArticle'))

  assert.equal(march.size, 220)
  assert.deepEqual([...march.keys()].sort(), [...may.keys()].sort())

  // The pass mark both runs were configured with.
  for (const config of [exp013Config, exp025Config]) {
    assert.match(config, /\n    min_score: 5\n/)
    assert.match(config, /\n  resume_max_rounds: 2\n/)
  }

  const marchSuccess = withStatus(march, 'success')
  const maySuccess = withStatus(may, 'success')
  const mayQaFailed = withStatus(may, 'qa_failed')
  const marchBelowPassMark = marchSuccess.filter(([, row]) => row.qa < 5)
  assert.equal(marchBelowPassMark.length, 47)
  assert.match(page, new RegExp(`const EXP013_SUCCESS_BELOW_PASS_MARK = ${marchBelowPassMark.length}\\n`))
  assert.equal(maySuccess.filter(([, row]) => row.qa < 5).length, 0)
  assert.equal([...marchSuccess, ...maySuccess].every(([, row]) => row.qa !== null), true)
  assert.equal(withStatus(march, 'qa_failed').length, 0)
  assert.equal(mayQaFailed.length, 22)
  assert.equal(mayQaFailed.every(([id]) => march.get(id).status === 'success'), true)

  assert.ok(article.includes(`3월의 ${marchSuccess.length}개에서 5월의 ${maySuccess.length}개로`))
  assert.ok(article.includes(`3월의 "성공" ${marchSuccess.length}개에는 자체 점검에서 합격선에 못 미친 과제가 ${marchBelowPassMark.length}개`))
  assert.ok(article.includes(`5월의 ${maySuccess.length}개에는 하나도 없습니다`))
  assert.ok(article.includes(`"성공"으로 적힌 ${marchSuccess.length}줄 가운데 ${marchBelowPassMark.length}줄이 5점 미만`))
  assert.ok(article.includes(`"성공" ${maySuccess.length}줄에는 5점 미만이 없고, "점검 탈락"(qa_failed)이 ${mayQaFailed.length}줄`))

  // The example task: scored 2 both times, recorded two different ways.
  assert.deepEqual(march.get('f84ea6ac'), { position: 6, status: 'success', qa: 2 })
  assert.deepEqual(may.get('f84ea6ac'), { position: 6, status: 'qa_failed', qa: 2 })
  assert.match(exp013Report, /`f84ea6ac…` — score 2\/10\n- Document contains placeholder entries instead of actual researched articles\./)
  assert.match(prose, /학술 논문 다섯 편[\s\S]*2점을 줬습니다/)
  assert.match(prose, /같은 논문 과제는 5월에도 2점을 받았고/)
})

test('integrity article keeps its limits in plain words', async () => {
  const [page, journal] = await Promise.all([
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/data/journal.ts'),
  ])
  const article = journal.slice(
    journal.indexOf("...journalCatalog['honest-pipeline-lower-score']"),
    journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']"),
  )
  const prose = page.slice(page.indexOf('function resolveIntegrityArticle'), page.indexOf('function resolvePerceptionArticle'))
  const { note } = await loadFixture()

  // Each missing identity has a Korean label, so none falls through as a code name.
  for (const identity of note.interpretation.missing_execution_identities) {
    assert.match(page, new RegExp(`\\n  ${identity}: '[^']+',`))
  }
  assert.match(prose, /missing_execution_identities\s*\.map\(/)
  assert.match(prose, /"모델이 나빠졌다"거나 "프로그램을 고친 효과다"라고 말할 수는 없습니다/)
  assert.match(prose, /이것이 성공률을 올렸는지 내렸는지, 얼마나 움직였는지는 알 수 없습니다/)
  assert.match(prose, /점수가 아예 없는 과제는 고친 뒤에도 "성공"으로 둡니다/)
  assert.match(prose, /외부 채점을 받지 않았습니다/)
  assert.match(article, /그 이유를 수정 하나로 돌릴 증거는 없습니다/)
  assert.match(article, /Azure 모델만 쓴 두 실험의 비교에는 해당하지 않습니다/)
  assert.match(article, /revisedAt: '2026-12-22'/)
  assert.match(article, /background: \{/)
})

test('integrity source changes trigger the combined Field Notes browser gate', async () => {
  const deploy = await readRepoFile('.github/workflows/deploy.yml')
  assert.match(deploy, /- 'data\/notes\/integrity-incidents\.yaml'/)
  assert.match(deploy, /Verify Field Notes in browser[\s\S]*npm run test:notes-browser:dist/)
})

test('integrity article maps inline citations to unique detailed evidence IDs', async () => {
  const [journal, page] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/pages/JournalArticle.tsx'),
  ])
  const start = journal.indexOf("...journalCatalog['honest-pipeline-lower-score']")
  const end = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const article = journal.slice(start, end)
  const evidenceStart = article.indexOf('\n    evidence: [')
  const citationSource = article.slice(0, evidenceStart)
  const evidenceSource = article.slice(evidenceStart)
  const evidenceIds = [...evidenceSource.matchAll(/\bid: '([^']+)'/g)].map((match) => match[1])
  const expectedIds = [
    'exp013-report',
    'exp025-report',
    'exp013-tasks',
    'exp025-tasks',
    'paper-task',
    'available-files-before',
    'available-files-after',
    'qa-failed-before',
    'qa-failed-after',
    'exp013-config',
    'exp025-config',
    'pr38-merge',
    'measurement-contract',
    'grades-folder',
  ]
  const citationIds = [...citationSource.matchAll(new RegExp(`'(${expectedIds.join('|')})'`, 'g'))]
    .map((match) => match[1])

  assert.equal(evidenceIds.length, 14)
  assert.equal(new Set(evidenceIds).size, evidenceIds.length)
  assert.deepEqual([...evidenceIds].sort(), [...expectedIds].sort())
  assert.equal(citationIds.length, 37)
  assert.deepEqual([...new Set(citationIds)].sort(), [...expectedIds].sort())
  assert.equal((citationSource.match(/paragraphCitations:/g) ?? []).length, 5)
  assert.equal((citationSource.match(/calloutCitations:/g) ?? []).length, 1)
  assert.match(journal, /const INTEGRITY_SOURCE_SHA = '4371ed67b1ae4bfff5392f0d29fab7a52e1effd0'/)
  assert.match(article, /subprocess_runner\.py@2b41c06 · L244-L272/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/results\/exp013_GPT54_reasoning_high\/report\/report\.md#L82-L305/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/results\/exp025_GPT54_high_postfix\/report\/report\.md#L80-L303/)
  assert.match(article, /step2_run_inference\.py@4e0e43d · L1147-L1166/)
  assert.match(article, /exp013_GPT54_reasoning_high\.yaml@\$\{INTEGRITY_SOURCE_SHA\.slice\(0, 7\)\} · L33-L214/)
  assert.match(article, /exp025_GPT54_high_postfix\.yaml@\$\{INTEGRITY_SOURCE_SHA\.slice\(0, 7\)\} · L36-L217/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/experiments\/exp013_GPT54_reasoning_high\.yaml#L33-L214/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/experiments\/exp025_GPT54_high_postfix\.yaml#L36-L217/)
  assert.match(page, /data-citation-id=\{evidenceId\}/)
  assert.match(page, /data-evidence-id=\{sourceId\}/)
  assert.match(page, /className="inline-block scroll-mt-24"/)
  assert.match(page, /본문 \{String\(backrefIndex \+ 1\)\.padStart\(2, '0'\)\}/)
})

test('journal citation validator rejects malformed reference contracts', async () => {
  const { validateJournalCitations } = await importTypeScriptModule('src/lib/journalCitations.ts')
  const article = {
    slug: 'fixture',
    thesisCitations: ['source-a'],
    evidence: [
      { id: 'source-a', label: 'A', detail: 'A', href: '/a' },
      { id: 'source-b', label: 'B', detail: 'B', href: '/b' },
    ],
  }
  const sections = [{
    heading: 'Section',
    paragraphs: ['First'],
    paragraphCitations: [['source-b']],
  }]

  assert.equal(validateJournalCitations(article, sections), null)
  assert.match(
    validateJournalCitations(
      { ...article, evidence: [...article.evidence, article.evidence[0]] },
      sections,
    ),
    /duplicate rendered evidence ID/,
  )
  assert.match(
    validateJournalCitations(
      { ...article, evidence: [{ ...article.evidence[0], id: 'Bad ID' }, article.evidence[1]] },
      sections,
    ),
    /invalid evidence ID/,
  )
  assert.match(
    validateJournalCitations(
      {
        ...article,
        evidence: [
          { label: 'Fallback', detail: 'Fallback', href: '/fallback' },
          { ...article.evidence[0], id: 'source-1' },
        ],
      },
      sections,
    ),
    /duplicate rendered evidence ID/,
  )
  assert.match(
    validateJournalCitations(article, [{ ...sections[0], paragraphCitations: [['missing']] }]),
    /unknown citation/,
  )
  assert.match(
    validateJournalCitations(article, [{ ...sections[0], paragraphCitations: [['source-b', 'source-b']] }]),
    /duplicate citation/,
  )
  assert.match(
    validateJournalCitations(article, [{ ...sections[0], paragraphCitations: [] }]),
    /paragraph citation slots differ/,
  )
  assert.match(
    validateJournalCitations(article, [{ ...sections[0], calloutCitations: ['source-b'] }]),
    /callout citations lack a callout/,
  )
  assert.match(
    validateJournalCitations(
      { ...article, thesisCitations: undefined },
      sections,
    ),
    /unused citation evidence source-a/,
  )
})
