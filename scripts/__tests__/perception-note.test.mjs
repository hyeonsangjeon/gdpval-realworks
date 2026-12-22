import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import {
  buildPerceptionNoteData,
  skillDirectoryNames,
} from '../aggregate-perception-note.mjs'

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

/** The per-task table of a checked-in report.md, one object per task. */
async function reportTasks(experimentId) {
  const report = await readRepoFile(`batch-runner/results/${experimentId}/report/report.md`)
  return report.split('\n').flatMap((line) => {
    const match = line.match(/^\| \d+ \| `([0-9a-f]{8})…` \| ([^|]+) \| [^|]+ \| \S+ (success|error|qa_failed) \| [^|]+ \| \d+ \| (?:(\d+)\/10|-) \|/)
    return match ? [{ id: match[1], sector: match[2].trim(), status: match[3], score: match[4] ? Number(match[4]) : null }] : []
  })
}

async function loadFixture() {
  const [selector, reportsIndex, source, exp011, exp012, exp026, skillEntries] = await Promise.all([
    importTypeScriptModule('src/lib/perceptionNoteBenchmark.ts'),
    readRepoFile('public/generated/reports-index.json').then(JSON.parse),
    readRepoFile('data/notes/perception-pipeline.yaml'),
    readRepoFile('batch-runner/experiments/exp011_GPT52Chat_domain_packages.yaml'),
    readRepoFile('batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
    readdir(new URL('../../batch-runner/skills/', import.meta.url), { withFileTypes: true }),
  ])
  const skills = skillDirectoryNames(skillEntries)
  const note = { ...buildPerceptionNoteData(source, { exp011, exp012, exp026 }, skills), _generated: '2026-07-18T00:00:00.000Z' }
  return { ...selector, reports: reportsIndex.reports, note }
}

test('perception selector joins three Information rows without inferring analyzer invocation', async () => {
  const { selectPerceptionBenchmark, reports, note } = await loadFixture()
  const selection = selectPerceptionBenchmark(reports, note)
  assert.equal(selection.status, 'ready')
  assert.deepEqual(selection.rows.map((row) => ({
    id: row.shortId,
    mode: row.mode,
    information: `${row.information.success}/${row.information.total}`,
    completion: row.information.successRatePct,
    qa: row.information.avgQaScore,
    latency: row.information.avgLatencyMs,
    paths: row.perceptionPaths,
  })), [
    { id: 'exp011', mode: 'subprocess', information: '25/25', completion: 100, qa: 5.8, latency: 30059, paths: [] },
    { id: 'exp012', mode: 'subprocess', information: '24/25', completion: 96, qa: 5.79, latency: 25553, paths: ['audio'] },
    { id: 'exp026', mode: 'sandbox', information: '23/25', completion: 92, qa: 6, latency: 144147, paths: ['audio', 'video'] },
  ])
  assert.equal(selection.interpretation.invocation_count_known, false)
  assert.equal(selection.interpretation.causal_attribution, false)
})

test('perception selector fails closed for missing, duplicate, malformed report, and malformed source', async () => {
  const { selectPerceptionBenchmark, reports, note } = await loadFixture()
  const matching = reports.filter((report) => ['exp011', 'exp012', 'exp026'].includes(report.short_id))
  assert.deepEqual(selectPerceptionBenchmark(matching.filter((report) => report.short_id !== 'exp012'), note), { status: 'missing', missingIds: ['exp012'] })
  assert.deepEqual(selectPerceptionBenchmark([...matching, matching.find((report) => report.short_id === 'exp026')], note), { status: 'invalid', invalidSources: ['exp026'] })
  const badSector = structuredClone(matching)
  badSector.find((report) => report.short_id === 'exp012').sector_breakdown[0].total = 17
  assert.deepEqual(selectPerceptionBenchmark(badSector, note), { status: 'invalid', invalidSources: ['exp012'] })
  const duplicateSector = structuredClone(matching)
  duplicateSector.find((report) => report.short_id === 'exp012').sector_breakdown.push({
    ...duplicateSector.find((report) => report.short_id === 'exp012').sector_breakdown[0],
    success: 23,
    success_rate_pct: 92,
  })
  assert.deepEqual(selectPerceptionBenchmark(duplicateSector, note), { status: 'invalid', invalidSources: ['exp012'] })
  const badSource = structuredClone(note)
  badSource.interpretation.causal_attribution = true
  assert.deepEqual(selectPerceptionBenchmark(matching, badSource), { status: 'invalid', invalidSources: ['perception-note.json'] })
  const badDate = structuredClone(note)
  badDate._generated = '2026-02-30T00:00:00.000Z'
  assert.deepEqual(selectPerceptionBenchmark(matching, badDate), { status: 'invalid', invalidSources: ['perception-note.json'] })
})

test('perception selector rejects report identity and source-contract drift independently', async () => {
  const { selectPerceptionBenchmark, reports, note } = await loadFixture()
  const matching = reports.filter((report) => ['exp011', 'exp012', 'exp026'].includes(report.short_id))
  const reportCases = [
    ['experiment', (report) => { report.meta.experiment_id = 'wrong' }],
    ['date', (report) => { report.meta.date = '2026-03-09' }],
    ['condition', (report) => { report.meta.condition_name = 'wrong' }],
    ['model', (report) => { report.meta.model = 'wrong' }],
    ['mode', (report) => { report.meta.execution_mode = 'code_interpreter' }],
    ['scope', (report) => { report.meta.report_scope = 'graded' }],
    ['success rate', (report) => { report.summary.success_rate_pct = 95.9 }],
    ['Information QA', (report) => { report.sector_breakdown[0].avg_qa_score = 11 }],
    ['Information latency', (report) => { report.sector_breakdown[0].avg_latency_ms = -1 }],
  ]
  for (const [name, mutate] of reportCases) {
    const invalid = structuredClone(matching)
    mutate(invalid.find((report) => report.short_id === 'exp012'))
    assert.deepEqual(selectPerceptionBenchmark(invalid, note), { status: 'invalid', invalidSources: ['exp012'] }, name)
  }
  const sourceCases = [
    ['path', (source) => { source.comparison.exp012.perception_paths = [] }],
    ['history', (source) => { source.history.audio_preprocessor_commit = '0'.repeat(40) }],
    ['skill catalog', (source) => { source.architecture.exp026.skill_catalog.pop() }],
    ['identity', (source) => { source.interpretation.missing_execution_identities[0] = 'unknown' }],
    ['metadata caveat', (source) => { source.interpretation.caveats.splice(2, 1) }],
  ]
  for (const [name, mutate] of sourceCases) {
    const invalid = structuredClone(note)
    mutate(invalid)
    assert.deepEqual(selectPerceptionBenchmark(matching, invalid), { status: 'invalid', invalidSources: ['perception-note.json'] }, name)
  }
})

test('perception article resolves observations from evidence without static outcome values', async () => {
  const [journal, page, hero] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
  ])
  const start = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const end = journal.indexOf("...journalCatalog['what-does-success-mean']")
  const article = journal.slice(start, end)
  const perceptionHero = hero.slice(hero.indexOf('function PerceptionVisual'), hero.indexOf('function TaskContrastVisual'))

  assert.match(article, /benchmark: \{ kind: 'perception' \}/)
  assert.match(article, /readingStyle: 'reflective'/)
  assert.match(article, /metrics: \[\]/)
  assert.match(article, /data: \[\]/)
  for (const narrative of ['baseline', 'audio', 'sandbox', 'results', 'failure', 'decision']) {
    assert.match(article, new RegExp(`benchmarkNarrative: 'perception-${narrative}'`))
  }
  assert.doesNotMatch(article, /25\/25|24\/25|23\/25|96\.0|92\.0|144\.1초/)
  assert.doesNotMatch(article, /성공(?:은|한 과제는)? ?(?:25|24|23)개|5\.80|5\.79|6\.00점/)
  assert.match(page, /usePerceptionNote\(usesPerceptionBenchmark\)/)
  assert.match(page, /selectPerceptionBenchmark\(reports, perceptionNote\)/)
  assert.match(page, /resolvePerceptionArticle\(article, readyPerceptionBenchmark\)/)
  assert.match(page, /generated\/perception-note\.json/)
  assert.match(page, /row\.information\.success/)
  assert.match(perceptionHero, /stage\.row\.information\.success/)
  assert.match(perceptionHero, /stage\.row\.information\.avgQaScore/)
  assert.doesNotMatch(perceptionHero, />25 \/ 25<|>24 \/ 25<|>23 \/ 25</)
})

test('perception article starts with background and keeps every limit in plain Korean', async () => {
  const [journal, page, hero] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
  ])
  const start = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const article = journal.slice(start, journal.indexOf("...journalCatalog['what-does-success-mean']"))
  const resolver = page.slice(page.indexOf('function resolvePerceptionArticle'), page.indexOf('function resolveSuccessArticle'))
  const dataSource = page.slice(page.indexOf('function PerceptionDataSource'), page.indexOf('function SuccessDataSource'))
  const desktopHero = hero.slice(hero.indexOf('function PerceptionVisual'), hero.indexOf('function TaskContrastVisual'))
  const mobileHero = hero.slice(hero.indexOf("if (variant === 'perception')"), hero.indexOf("if (variant === 'task-contrast')"))

  assert.match(article, /background: \{\s+paragraphs: \[/)
  assert.match(article, /revisedAt: '2026-12-22'/)

  // What the runs cannot show, each said once in words a newcomer knows.
  assert.match(article, /듣게 한 것이 도움이 됐는지는 이 기록으로 알 수 없습니다/)
  assert.match(resolver, /실제로 몇 번 불렀고 어떤 답이 왔는지는 알 수 없습니다/)
  assert.match(resolver, /header_declared_audio_heavy_tasks\}개라고 적었지만, 무엇을 센 숫자인지 설명이 없습니다/)
  assert.match(resolver, /config_created_at\)\}인데 보고서 날짜는/)
  assert.match(resolver, /같은 \$\{total\}개 과제를 돌렸다고 해서 조건을 맞춘 비교가 되지는 않습니다/)
  assert.match(resolver, /결과물을 따로 채점한 기록은 세 실험 모두 없습니다/)
  assert.match(resolver, /missing_execution_identities/)
  assert.match(resolver, /"성공"의 기준이 중간에 바뀌었습니다/)

  // In-house words stay out of the page. File names and code names live in the evidence list.
  const evidenceStart = article.indexOf('\n    evidence: [')
  const visible = [
    ...koreanStrings(`const note = {${article.slice(0, evidenceStart).replace(/^[^\n]*\n/, '')}}`),
    ...koreanStrings(resolver),
    ...koreanStrings(dataSource),
    ...koreanStrings(desktopHero),
    ...koreanStrings(`function mobile() { ${mobileHero} }`),
  ]
  assert.ok(visible.length > 60, `only ${visible.length} Korean strings were read`)
  for (const string of visible) {
    const text = string.replace(/\([\w-]+\.json\)/g, '')
    assert.doesNotMatch(text, /불변식|표면|경계|계약|정체성|병목|관측|배분|인과|태스크|완료율/, text)
    assert.doesNotMatch(text, /checked-in|snapshot|sector|pinned|runner|perception|baseline|fallback|trigger|latency|Completion|pre-grading|\bpath\b|\breport\b/i, text)
    assert.doesNotMatch(text, /!|—/, text)
  }
})

test('numbers written by hand in the perception article match the checked-in records', async () => {
  const [page, catalog, december, bridge, exp011, exp012, exp026, exp011Yaml, exp012Yaml, exp026Yaml] = await Promise.all([
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json').then(JSON.parse),
    readRepoFile('docs/astra-preregistration-amendment-11.md'),
    readRepoFile('tasks/0714_tuesday/EXP027_SUBPROCESS_BRIDGE50.md'),
    reportTasks('exp011_GPT52Chat_domain_packages'),
    reportTasks('exp012_GPT52Chat_audio_multiagent'),
    reportTasks('exp026_sandbox_skills_multimodal'),
    readRepoFile('batch-runner/experiments/exp011_GPT52Chat_domain_packages.yaml'),
    readRepoFile('batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
  ])
  const resolver = page.slice(page.indexOf('function resolvePerceptionArticle'), page.indexOf('function resolveSuccessArticle'))
  assert.deepEqual([exp011.length, exp012.length, exp026.length], [220, 25, 220])

  // Tasks that ship sound or video, by the same file extensions the analyzers use.
  const withFile = (extensions) => catalog.tasks.filter((task) => task.reference_file_extensions.some((extension) => extensions.includes(extension.toLowerCase())))
  const audio = withFile(['.wav', '.mp3', '.flac', '.ogg', '.m4a', '.aac', '.aiff'])
  const video = withFile(['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v'])
  assert.ok([...audio, ...video].every((task) => task.sector === 'Information'))
  assert.match(resolver, new RegExp(`const audioTaskCount = ${audio.length}\\n`))
  assert.match(resolver, new RegExp(`const videoTaskCount = ${video.length}\\n`))

  // One success rule for all three runs: finished, and at least the passing score.
  for (const yaml of [exp011Yaml, exp012Yaml, exp026Yaml]) assert.match(yaml, /^ +min_score: 5\b/m)
  assert.match(resolver, /const passingScore = 5\n/)
  const runs = [exp011, exp012, exp026].map((tasks) => tasks.filter((task) => task.sector === 'Information'))
  const recount = runs.map((tasks) => tasks.filter((task) => task.status === 'success' && task.score >= 5).length)
  assert.match(resolver, new RegExp(`const sameRuleSuccess = \\[${recount.join(', ')}\\]`))

  // The four audio tasks: a success in every run, with these self-check scores.
  const audioIds = ['38889c3b', 'ff85ee58', '4b894ae3', '75401f7c']
  assert.deepEqual(audio.map((task) => task.task_id.slice(0, 8)).sort(), [...audioIds].sort())
  const scoreRows = audioIds.map((id) => runs.map((tasks) => {
    const task = tasks.find((entry) => entry.id === id)
    assert.equal(task.status, 'success', id)
    return task.score
  }))
  const written = [...resolver.matchAll(/scores: \[(\d+), (\d+), (\d+)\]/g)].map((match) => match.slice(1).map(Number))
  assert.deepEqual(written, scoreRows)

  // What did not succeed: two commercials, neither with a sound file.
  const failed = runs.map((tasks) => tasks.filter((task) => task.status !== 'success'))
  assert.deepEqual(failed.map((tasks) => tasks.map((task) => `${task.id} ${task.status} ${task.score}`)), [
    [],
    ['c94452e4 error null'],
    ['e222075d error null', 'c94452e4 qa_failed 4'],
  ])
  assert.ok(failed.flat().every((task) => !audioIds.includes(task.id)))
  assert.match(resolver, /자체 점검에서 4점을 받아 떨어졌습니다/)

  // December: seven files sent, three refused, two tasks heard nothing, three answers too short.
  const decemberRows = [...december.matchAll(/^\| ([0-9a-f]{8}) \| (\d+)(?: of \d+)? \| (\d+) \| ([^|]+) \|/gm)]
    .map(([, id, sent, accepted, tokens]) => ({ id, sent: Number(sent), accepted: Number(accepted), tokens: (tokens.match(/\d+/g) ?? []).map(Number) }))
  assert.deepEqual(decemberRows.map((row) => row.id), audioIds)
  const sent = decemberRows.reduce((sum, row) => sum + row.sent, 0)
  const accepted = decemberRows.reduce((sum, row) => sum + row.accepted, 0)
  const answers = decemberRows.flatMap((row) => row.tokens)
  const unheard = decemberRows.filter((row) => row.accepted === 0).length
  assert.match(december, /Three of the four answers had 12, 15 and 72 tokens/)
  assert.ok(resolver.includes(`소리 파일 ${sent}개 중 ${sent - accepted}개를 거절했습니다. 그래서 과제 ${unheard}개는 아무 소리도 듣지 못한 채 진행됐습니다. 돌아온 답 ${answers.length}개 중 ${answers.filter((tokens) => tokens <= 72).length}개도`))

  // The reasoning setting that was written down but never sent.
  assert.match(exp026Yaml, /reasoning_effort: "low"/)
  assert.match(bridge, /`exp026` declared\s+`reasoning_effort: low`, but `step1_prepare_tasks\.py` omitted that field/)
})

test('perception article maps detailed inline evidence and pinned source links', async () => {
  const journal = await readRepoFile('src/data/journal.ts')
  const start = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const end = journal.indexOf("...journalCatalog['what-does-success-mean']")
  const article = journal.slice(start, end)
  const evidenceStart = article.indexOf('\n    evidence: [')
  const citations = article.slice(0, evidenceStart)
  const evidence = article.slice(evidenceStart)
  const evidenceIds = [...evidence.matchAll(/\bid: '([^']+)'/g)].map((match) => match[1])
  const expectedIds = [
    'exp011-report', 'exp012-report', 'exp026-report', 'exp011-config',
    'exp012-config', 'exp026-config', 'exp026-runner', 'exp026-failure',
    'audio-history', 'sandbox-history', 'docker-history', 'perception-contract',
    'audio-tasks', 'file-preview', 'success-rule', 'latency-clock',
    'listening-record', 'exp027-record', 'december-check',
  ]
  const citationIds = [...citations.matchAll(new RegExp(`'(${expectedIds.join('|')})'`, 'g'))].map((match) => match[1])

  assert.equal(evidenceIds.length, 19)
  assert.equal(new Set(evidenceIds).size, 19)
  assert.deepEqual([...evidenceIds].sort(), [...expectedIds].sort())
  assert.equal(citationIds.length, 66)
  assert.deepEqual([...new Set(citationIds)].sort(), [...expectedIds].sort())
  assert.match(citations, /benchmarkNarrative: 'perception-failure'[\s\S]*paragraphCitations: \[\s+\['exp012-report', 'exp026-report', 'exp026-failure', 'audio-tasks'\],\s+\['exp026-report', 'exp026-config', 'perception-contract'\],/)
  assert.match(article, /report\.md@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1-L72/)
  assert.equal((article.match(/report\.md@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1-L75/g) ?? []).length, 2)
  assert.match(article, /exp011_GPT52Chat_domain_packages\.yaml@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1-L180/)
  assert.match(article, /sandbox_runner\.py@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1034-L1053/)
  assert.match(article, /exp026_sandbox_skills_multimodal\.yaml@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L50-L270/)
  assert.match(article, /commit\/\$\{AUDIO_PREPROCESSOR_COMMIT\}/)
  assert.match(article, /commit\/\$\{SANDBOX_MULTIMODAL_COMMIT\}/)
  assert.match(article, /commit\/\$\{DOCKER_ALWAYS_COMMIT\}/)
  assert.match(article, /commit\/\$\{INTEGRITY_FIX\}/)
  assert.match(article, /commit\/\$\{PREPROCESSOR_RECORD_COMMIT\}/)
  assert.match(article, /file_preview\.py@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L54-L82/)
  assert.match(article, /step2_run_inference\.py@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1417-L1439/)
  assert.match(article, /astra-preregistration-amendment-10\.md@\$\{REWRITE_SOURCE_SHA\.slice\(0, 7\)\} · L21-L41/)
  assert.match(article, /astra-preregistration-amendment-11\.md@\$\{REWRITE_SOURCE_SHA\.slice\(0, 7\)\} · L7-L46/)
  assert.match(article, /exp027_GPT54_default_subprocess_bridge50\/blob\/\$\{EXP027_HF_REVISION\}\/self_report\.json/)
  assert.match(journal, /const REWRITE_SOURCE_SHA = 'e47ec38941b509664aa1d914f4f68cdf4af742d9'/)
  assert.match(journal, /const EXP027_HF_REVISION = '830d476f24da9d842882ac69ed785c546b362a91'/)
})

test('perception inputs and browser suite are wired into the Pages gate', async () => {
  const [packageJson, deploy] = await Promise.all([
    readRepoFile('package.json').then(JSON.parse),
    readRepoFile('.github/workflows/deploy.yml'),
  ])
  assert.match(packageJson.scripts.aggregate, /aggregate-perception-note\.mjs/)
  assert.match(packageJson.scripts.prebuild, /aggregate-perception-note\.mjs/)
  assert.match(packageJson.scripts['test:aggregate:prepared'], /aggregate-perception-note\.test\.mjs/)
  assert.match(packageJson.scripts['test:aggregate:prepared'], /perception-note\.test\.mjs/)
  assert.match(packageJson.scripts['test:notes-browser:dist'], /test:perception-browser:dist/)
  for (const path of [
    "batch-runner/skills/**",
    'package.json',
    'package-lock.json',
    '.github/workflows/deploy.yml',
    'data/notes/perception-pipeline.yaml',
  ]) {
    assert.match(deploy, new RegExp(`- '${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`))
  }
  assert.match(deploy, /Build[\s\S]*Verify aggregate contracts and pinned history[\s\S]*Verify Field Notes in browser[\s\S]*Upload Pages artifact/)
})
