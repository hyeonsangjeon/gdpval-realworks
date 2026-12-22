import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { buildRuntimeNoteData } from '../aggregate-runtime-note.mjs'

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

async function loadRuntimeFixture() {
  const [selector, reportsIndex, workflow, incidents] = await Promise.all([
    importTypeScriptModule('src/lib/runtimeNoteBenchmark.ts'),
    readRepoFile('public/generated/reports-index.json').then(JSON.parse),
    readRepoFile('.github/workflows/batch-run.yml'),
    readRepoFile('data/notes/runtime-incidents.yaml'),
  ])
  const runtimeNote = {
    ...buildRuntimeNoteData(workflow, incidents),
    _generated: '2026-07-18T00:00:00.000Z',
  }
  return { ...selector, reports: reportsIndex.reports, runtimeNote }
}

test('runtime note selector joins report recovery with workflow policy', async () => {
  const { selectRuntimeNoteBenchmark, reports, runtimeNote } = await loadRuntimeFixture()
  const selection = selectRuntimeNoteBenchmark(reports, runtimeNote)

  assert.equal(selection.status, 'ready')
  assert.deepEqual(selection.rows.map((row) => ({
    id: row.shortId,
    mode: row.executionMode,
    duration: row.duration,
    success: `${row.successCount}/${row.totalTasks}`,
    errors: row.errorCount,
    retried: row.retriedCount,
  })), [
    { id: 'exp008', mode: 'subprocess', duration: '149m 7s', success: '215/220', errors: 5, retried: 26 },
    { id: 'exp010', mode: 'code_interpreter', duration: '183m 22s', success: '219/220', errors: 1, retried: 21 },
    { id: 'exp025', mode: 'subprocess', duration: '501m 32s', success: '181/220', errors: 17, retried: 66 },
    { id: 'exp026', mode: 'sandbox', duration: '5171m 24s', success: '200/220', errors: 6, retried: 105 },
  ])
  assert.deepEqual(selection.exp026.recoveryRounds, [
    { round: 1, attempted: 78, recovered: 78, stillFailed: 0 },
    { round: 2, attempted: 27, recovered: 7, stillFailed: 20 },
  ])
  assert.deepEqual(selection.currentPolicy, {
    scope: 'condition_a',
    watchdog_minutes: 290,
    step_timeout_minutes: 350,
    job_timeout_minutes: 360,
    step_timeout_headroom_minutes: 60,
  })
  assert.equal(selection.incident.approx_minute, 330)
  assert.equal(selection.incident.policy.step_timeout_minutes, 330)
  assert.equal(selection.incident.fix.step_timeout_after_minutes, 350)
  assert.equal(selection.incident.workflow_commit, '36b0e5bed5e9be2622e505f68d3746eec1b6cc12')
})

test('runtime note selector reports missing and duplicate reports', async () => {
  const { selectRuntimeNoteBenchmark, reports, runtimeNote } = await loadRuntimeFixture()
  const matching = reports.filter((report) => ['exp008', 'exp010', 'exp025', 'exp026'].includes(report.short_id))

  assert.deepEqual(
    selectRuntimeNoteBenchmark(matching.filter((report) => report.short_id !== 'exp008'), runtimeNote),
    { status: 'missing', missingIds: ['exp008'] },
  )
  assert.deepEqual(
    selectRuntimeNoteBenchmark([...matching, matching.find((report) => report.short_id === 'exp026')], runtimeNote),
    { status: 'invalid', invalidSources: ['exp026'] },
  )
})

test('runtime note selector rejects invalid report and policy invariants independently', async () => {
  const { selectRuntimeNoteBenchmark, reports, runtimeNote } = await loadRuntimeFixture()
  const matching = reports.filter((report) => ['exp008', 'exp010', 'exp025', 'exp026'].includes(report.short_id))
  const cases = [
    ['wrong experiment ID', (report) => { report.meta.experiment_id = 'exp026_wrong' }],
    ['wrong condition', (report) => { report.meta.condition_name = 'wrong condition' }],
    ['wrong execution mode', (report) => { report.meta.execution_mode = 'subprocess' }],
    ['wrong report scope', (report) => { report.meta.report_scope = 'graded' }],
    ['invalid duration', (report) => { report.meta.duration = 'unknown' }],
    ['non-benchmark total', (report) => { report.summary.total_tasks = 50 }],
    ['invalid success count', (report) => { report.summary.success_count = 221 }],
    ['invalid success rate', (report) => { report.summary.success_rate_pct = 90.8 }],
    ['invalid error count', (report) => { report.summary.error_count = -1 }],
    ['success and error exceed total', (report) => { report.summary.error_count = 21 }],
    ['retried over total', (report) => { report.summary.retried_count = 221 }],
    ['invalid QA', (report) => { report.summary.avg_qa_score = Number.NaN }],
    ['round sum mismatch', (report) => { report.recovery_stats.resume_rounds.per_round['2'].still_failed = 19 }],
    ['retried count mismatch', (report) => { report.summary.retried_count = 104 }],
    ['null round', (report) => { report.recovery_stats.resume_rounds.per_round['1'] = null }],
    ['missing round', (report) => { delete report.recovery_stats.resume_rounds.per_round['2'] }],
    ['wrong round count', (report) => { report.recovery_stats.resume_rounds.rounds_used = 1 }],
  ]

  for (const [name, mutate] of cases) {
    const invalid = structuredClone(matching)
    mutate(invalid.find((report) => report.short_id === 'exp026'))
    assert.deepEqual(
      selectRuntimeNoteBenchmark(invalid, runtimeNote),
      { status: 'invalid', invalidSources: ['exp026'] },
      name,
    )
  }

  const invalidPolicy = structuredClone(runtimeNote)
  invalidPolicy.current_policy.step_timeout_minutes = 280
  assert.deepEqual(
    selectRuntimeNoteBenchmark(matching, invalidPolicy),
    { status: 'invalid', invalidSources: ['runtime-note.json'] },
  )
  assert.deepEqual(
    selectRuntimeNoteBenchmark(matching, null),
    { status: 'invalid', invalidSources: ['runtime-note.json'] },
  )
  const invalidHistory = structuredClone(runtimeNote)
  invalidHistory.incident.policy.step_timeout_minutes = 350
  assert.deepEqual(
    selectRuntimeNoteBenchmark(matching, invalidHistory),
    { status: 'invalid', invalidSources: ['runtime-note.json'] },
  )
  const impossibleDate = structuredClone(runtimeNote)
  impossibleDate.incident.started_at = '2026-02-30T07:02:37Z'
  assert.deepEqual(
    selectRuntimeNoteBenchmark(matching, impossibleDate),
    { status: 'invalid', invalidSources: ['runtime-note.json'] },
  )
  const reversedDates = structuredClone(runtimeNote)
  reversedDates.incident.started_at = '2026-05-18T13:02:37Z'
  assert.deepEqual(
    selectRuntimeNoteBenchmark(matching, reversedDates),
    { status: 'invalid', invalidSources: ['runtime-note.json'] },
  )
  const invalidGenerated = structuredClone(runtimeNote)
  invalidGenerated._generated = '2026-02-30T00:00:00.000Z'
  assert.deepEqual(
    selectRuntimeNoteBenchmark(matching, invalidGenerated),
    { status: 'invalid', invalidSources: ['runtime-note.json'] },
  )
})

test('runtime article keeps reflective chapter rhythm without static chart values', async () => {
  const journal = await readRepoFile('src/data/journal.ts')
  const start = journal.indexOf("...journalCatalog['360-minute-experiment']")
  const end = journal.indexOf("...journalCatalog['honest-pipeline-lower-score']")
  const article = journal.slice(start, end)

  assert.match(article, /benchmark: \{ kind: 'runtime' \}/)
  assert.match(article, /readingStyle: 'reflective'/)
  assert.match(article, /metrics: \[\]/)
  assert.match(article, /data: \[\]/)
  assert.match(article, /label: '사건'[\s\S]*heading: '5시간 반을 돌린 실험이 꺼졌습니다'/)
  assert.match(article, /label: '위험'[\s\S]*heading: '꺼질 때마다 처음부터 돌리면 뒤쪽 과제가 빠집니다'/)
  assert.match(article, /label: '고친 것'[\s\S]*heading: '재실행 단계에는 타이머가 없었습니다'/)
  assert.match(article, /label: '결과'[\s\S]*heading: '끝까지 돌았지만 모두 성공하지는 못했습니다'/)
  assert.match(article, /label: '정리'[\s\S]*heading: '시간 제한도 실험 조건으로 적습니다'/)
  assert.match(article, /benchmarkNarrative: 'runtime-incident'/)
  assert.match(article, /benchmarkNarrative: 'runtime-policy'/)
  assert.match(article, /benchmarkNarrative: 'runtime-results'/)
  assert.doesNotMatch(article, /primary: 78|secondary: 20|value: '360분'|value: '약 330분'/)

  const timelineEvent = journal.slice(
    journal.indexOf("title: '다시 돌리던 실행이 약 330분에 강제로 끊김'") - 80,
    journal.indexOf("title: '다시 돌리던 실행이 약 330분에 강제로 끊김'") + 180,
  )
  assert.match(timelineEvent, /date: '2026-05-18'/)
  assert.doesNotMatch(timelineEvent, /2026-05-17/)
})

test('runtime hero and article resolve visuals and prose from source data', async () => {
  const [hero, page] = await Promise.all([
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
    readRepoFile('src/pages/JournalArticle.tsx'),
  ])
  const runtimeHero = hero.slice(hero.indexOf('function RuntimeVisual'), hero.indexOf('function IntegrityVisual'))

  assert.match(runtimeHero, /5월 18일 · 강제로 꺼진 실행/)
  assert.match(runtimeHero, /5월 20일에 고친 뒤/)
  assert.match(runtimeHero, /scaleX\(currentPolicy\.watchdog_minutes\)/)
  assert.match(runtimeHero, /incident\.approx_minute/)
  assert.match(runtimeHero, /incident\.policy\.step_timeout_minutes/)
  assert.match(runtimeHero, /currentPolicy\.step_timeout_minutes/)
  assert.match(runtimeHero, /currentPolicy\.job_timeout_minutes/)
  assert.doesNotMatch(runtimeHero, /value: '290'|value: '330'|value: '350'|value: '360'/)
  assert.doesNotMatch(runtimeHero, /(?:290|330|350|360)분/)
  assert.match(page, /useRuntimeNote\(usesRuntimeBenchmark\)/)
  assert.match(page, /selectRuntimeNoteBenchmark\(reports, runtimeNote\)/)
  assert.match(page, /resolveRuntimeArticle\(article, readyRuntimeBenchmark\)/)
  assert.match(page, /usesRuntimeBenchmark && !readyRuntimeBenchmark[\s\S]*\? \[\]/)
  assert.match(page, /generated\/runtime-note\.json/)
  assert.match(page, /actions\/runs\/\$\{benchmark\.incident\.action_run_id\}/)
  assert.match(page, /blob\/\$\{benchmark\.incident\.workflow_commit\}/)
  assert.match(page, /commit\/\$\{benchmark\.incident\.fix\.commit\}/)
  assert.match(page, /blob\/\$\{benchmark\.incident\.source_record_commit\}\/CHANGELOG\.md/)
  assert.match(page, /space-y-20 md:space-y-28/)
  assert.match(page, /text-\[16px\]\/\[2\.05\]/)
  assert.match(page, /지금 실행 설정에서 타이머의 기본값은 \{benchmark\.currentPolicy\.watchdog_minutes\}분/)
  assert.match(page, /실험의 첫 번째 조건\(condition_a\)을 돌리는 단계에 걸린 값입니다/)
  assert.match(page, /exp008과 exp010은 고치기 전에 돌렸고 제한에 걸리지도 않았으니/)
  assert.match(page, /여러 번 이어 돌린 exp025와 exp026에서는 실행 한 번의 시간과 같지 않습니다/)
})

// The dek, the background, the thesis and a few examples are plain text, so the
// numbers they name cannot come from the page's data. These two tests read the
// checked-in records instead and fail when the text and the records part ways.
const EXP026_REPORT = 'batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md'

const parseTaskRows = (report) => {
  const start = report.indexOf('## Task Results')
  const table = report.slice(start, report.indexOf('\n## ', start + 1))
  return [...table.matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|[^|]*\|[^|]*\| \S+ (\w+) \|[^|]*\|[^|]*\| ([^|]+) \| (\d+)ms \|$/gm)]
    .map(([, id, status, qa, ms]) => ({ id, status, qa: qa === '-' ? null : Number.parseInt(qa, 10), ms: Number(ms) }))
}

test('runtime article text names the counts the report index carries', async () => {
  const { selectRuntimeNoteBenchmark, reports, runtimeNote } = await loadRuntimeFixture()
  const { exp026, currentPolicy, incident } = selectRuntimeNoteBenchmark(reports, runtimeNote)
  const journal = await readRepoFile('src/data/journal.ts')
  const article = journal.slice(
    journal.indexOf("...journalCatalog['360-minute-experiment']"),
    journal.indexOf("...journalCatalog['honest-pipeline-lower-score']"),
  )
  const thesis = article.match(/\n    thesis: '([^']+)'/)[1]
  const background = article.slice(article.indexOf('background: {'), article.indexOf('\n    thesis:'))

  assert.match(article, /revisedAt: '2026-12-22'/)
  assert.ok(thesis.includes(`다시 돌린 ${exp026.retriedCount}개 가운데 ${exp026.recoveryRounds[1].stillFailed}개`))
  assert.ok(background.includes(`업무 과제 ${exp026.totalTasks}개`))
  assert.ok(background.includes(`${currentPolicy.job_timeout_minutes}분, 곧 ${currentPolicy.job_timeout_minutes / 60}시간`))
  assert.equal(incident.approx_minute / 60, 5.5)
  assert.match(article, /5시간 반 만에 꺼졌고/)
})

test('runtime article text names the times and limits the checked-in records carry', async () => {
  const [page, journal, report, changelog, config] = await Promise.all([
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/data/journal.ts'),
    readRepoFile(EXP026_REPORT),
    readRepoFile('CHANGELOG.md'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
  ])
  const prose = page.slice(page.indexOf('function resolveRuntimeArticle'), page.indexOf('function resolveIntegrityArticle'))
  const rows = parseTaskRows(report)
  const seconds = (id) => rows.find((row) => row.id === id).ms / 1000
  const sectorSeconds = (sector) => Number(report.match(new RegExp(`^\\| ${sector} \\|.*\\| ([\\d,]+)ms \\|$`, 'm'))[1].replace(',', '')) / 1000

  assert.equal(rows.length, 220)
  assert.ok(prose.includes(`기사로 쓰는 과제는 ${Math.round(seconds('3baa0009'))}초`))
  assert.ok(prose.includes(`합성하는 과제는 ${Math.floor(seconds('a941b6d8') / 60)}분`))
  assert.ok(journal.includes(`정보 산업의 과제는 평균 ${Math.round(sectorSeconds('Information'))}초, 제조업 과제는 평균 ${Math.round(sectorSeconds('Manufacturing'))}초`))

  // "Neither a success nor an error" is worded as a failed self-check, so every such row has to be one.
  assert.equal(rows.filter((row) => row.status === 'qa_failed').length, 14)
  assert.deepEqual([...new Set(rows.map((row) => row.status))].sort(), ['error', 'qa_failed', 'success'])

  assert.match(changelog, /Round 0 finished ~250min,\s+Resume Round 1 SIGKILLed at ~330min with no relay/)
  assert.match(prose, /약 250분이 걸렸고/)
  assert.match(config, /needs manual relay 6 continuation[\s\S]*relay_max_runs: 10/)
  assert.match(prose, /다섯 번까지만 하도록 정해 두었는데[\s\S]*한도를 열 번으로 늘려/)
})

test('runtime article maps inline citations to unique evidence IDs', async () => {
  const journal = await readRepoFile('src/data/journal.ts')
  const article = journal.slice(
    journal.indexOf("...journalCatalog['360-minute-experiment']"),
    journal.indexOf("...journalCatalog['honest-pipeline-lower-score']"),
  )
  const evidenceStart = article.indexOf('\n    evidence: [')
  const evidenceSource = article.slice(evidenceStart)
  const evidenceIds = [...evidenceSource.matchAll(/\bid: '([^']+)'/g)].map((match) => match[1])
  const citedIds = [...article.slice(0, evidenceStart).matchAll(new RegExp(`'(${evidenceIds.join('|')})'`, 'g'))]
    .map((match) => match[1])

  assert.equal(evidenceIds.length, 12)
  assert.equal(new Set(evidenceIds).size, evidenceIds.length)
  assert.deepEqual([...new Set(citedIds)].sort(), [...evidenceIds].sort())
  assert.equal((article.match(/paragraphCitations:/g) ?? []).length, 5)
  assert.match(evidenceSource, /href: `\$\{REPO\}\/CHANGELOG\.md`/)
  assert.match(evidenceSource, /href: `\$\{HF_EXP026\}\/blob\/main\/self_report\.json`/)
  assert.match(evidenceSource, /href: `\$\{REPO\}\/batch-runner\/results\/exp025_GPT54_high_postfix\/report\/report\.md`/)
  assert.match(evidenceSource, /href: `\$\{RUNTIME_COMMIT\}\/62471a4a682b2f2439bba81a7eb24335a8f4931f`/)
  assert.match(journal, /const RUNTIME_SOURCE_SHA = '4371ed67b1ae4bfff5392f0d29fab7a52e1effd0'/)
})

test('exp026 requires Docker and never advertises local fallback', async () => {
  const config = await readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml')

  assert.match(config, /use_docker: "always"/)
  assert.match(config, /fails loudly if[\s\S]*container execution becomes unavailable/)
  assert.match(config, /does not fall back to local[\s\S]*subprocess execution/)
  assert.doesNotMatch(config, /graceful local fallback|gracefully falls back/)
})
