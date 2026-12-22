import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { buildRuntimeNoteData } from '../aggregate-runtime-note.mjs'
import { exportSource, importSource, loadNotes, textIn } from './note-text.mjs'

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
  assert.match(article, /label: '고친 것'[\s\S]*heading: '다시 돌리는 동안에는 시간을 확인하지 않았습니다'/)
  assert.match(article, /label: '결과'[\s\S]*heading: '끝까지 돌았지만 모두 성공하지는 못했습니다'/)
  assert.match(article, /label: '정리'[\s\S]*heading: '시간 한도는 결과까지 바꿀 수 있습니다'/)
  assert.match(article, /benchmarkNarrative: 'runtime-incident'/)
  assert.match(article, /benchmarkNarrative: 'runtime-policy'/)
  assert.match(article, /benchmarkNarrative: 'runtime-results'/)
  assert.doesNotMatch(article, /primary: \d|secondary: \d|value: '/)

  const timelineEvent = journal.slice(
    journal.indexOf("title: '다시 돌리던 실행이 약 330분에 강제로 끊김'") - 80,
    journal.indexOf("title: '다시 돌리던 실행이 약 330분에 강제로 끊김'") + 180,
  )
  assert.match(timelineEvent, /date: '2026-05-18'/)
  assert.doesNotMatch(timelineEvent, /2026-05-17/)
})

test('runtime hero and article resolve visuals and prose from source data', async () => {
  const [hero, page, words, { noteText, benchmarks, wholeNote }] = await Promise.all([
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/notes/ko/360-minute-experiment.ts'),
    loadNotes(),
  ])
  const runtimeHero = hero.slice(hero.indexOf('function RuntimeVisual'), hero.indexOf('const integrityColors'))
  // What the picture draws is in the component, and what it says is in the note's text.
  const pictureWords = exportSource(words, 'picture')
  const picture = noteText.ko.runtime.picture(benchmarks.runtime)

  assert.equal(picture.stoppedRun, '5월 18일 · 강제로 꺼진 실행')
  assert.equal(picture.fixedRun, '5월 20일에 고친 뒤')
  assert.match(runtimeHero, /\{words\.stoppedRun\}[\s\S]*\{words\.fixedRun\}/)
  assert.match(runtimeHero, /scaleX\(currentPolicy\.watchdog_minutes\)/)
  assert.match(runtimeHero, /scaleX\(incident\.approx_minute\)/)
  assert.match(runtimeHero, /scaleX\(STOPPED_RUN_FIRST_PASS_MINUTES\)/)
  assert.match(pictureWords, /incident\.policy\.step_timeout_minutes/)
  assert.match(pictureWords, /currentPolicy\.step_timeout_minutes/)
  assert.match(pictureWords, /currentPolicy\.step_timeout_headroom_minutes/)
  assert.match(pictureWords, /currentPolicy\.job_timeout_minutes/)
  for (const source of [runtimeHero, pictureWords]) {
    assert.doesNotMatch(source, /value: '290'|value: '330'|value: '350'|value: '360'/)
    assert.doesNotMatch(source, /(?:60|250|290|330|350|360)분/)
  }
  assert.deepEqual([picture.desktop.jobLimit, picture.desktop.stepLimitBefore, picture.desktop.stopsItself, picture.desktop.spare], [
    '실행 한 번의 한도 360분', '과제를 돌리는 시간 한도 330분', '290분에 스스로 멈춤', '여유 60분',
  ])
  assert.match(page, /useRuntimeNote\(usesRuntimeBenchmark\)/)
  assert.match(page, /selectRuntimeNoteBenchmark\(reports, runtimeNote\)/)
  assert.match(page, /resolveRuntimeArticle\(article, readyRuntimeBenchmark, text\)/)
  assert.match(page, /usesRuntimeBenchmark && !readyRuntimeBenchmark[\s\S]*\? \[\]/)
  assert.match(page, /generatedFile\('runtime-note\.json'\)/)
  assert.match(page, /const \{ incident, sources \} = benchmark/)
  assert.match(page, /actions\/runs\/\$\{incident\.action_run_id\}/)
  assert.match(page, /blob\/\$\{incident\.workflow_commit\}/)
  assert.match(page, /commit\/\$\{incident\.fix\.commit\}/)
  assert.match(page, /blob\/\$\{incident\.source_record_commit\}\/CHANGELOG\.md/)
  assert.match(page, /space-y-20 md:space-y-28/)
  assert.match(page, /text-\[16px\]\/\[2\.05\]/)
  const dataBox = exportSource(words, 'dataSource')
  assert.match(page, /paragraphs=\{\[words\.explanation\]\}/)
  assert.match(dataBox, /지금 실행 설정에서 타이머의 기본값은 \$\{currentPolicy\.watchdog_minutes\}분/)
  assert.match(dataBox, /설정 파일의 Step 2a\(condition_a\) 단계에 걸린 값입니다/)
  assert.match(dataBox, /여러 번 이어 돌린 exp025와 exp026에서는 실행 한 번의 시간과 같지 않습니다/)
  assert.match(dataBox, /실행과 실행 사이에 멈춰 있던 시간도 들어 있습니다/)

  // The bars are the four counts of the two reports, not typed values.
  const [, , exp025, exp026] = benchmarks.runtime.rows
  assert.deepEqual(wholeNote('runtime', 'ko').comparisonChart.data, [
    { label: '5월 · exp025', primary: exp025.successCount, secondary: exp025.totalTasks - exp025.successCount },
    { label: '7월 · exp026', primary: exp026.successCount, secondary: exp026.totalTasks - exp026.successCount },
  ])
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

const runtimeArticleSource = (journal) => journal.slice(
  journal.indexOf("...journalCatalog['360-minute-experiment']"),
  journal.indexOf("...journalCatalog['honest-pipeline-lower-score']"),
)
/** The part of the note that carries its data: `src/notes/ko/360-minute-experiment.ts`. */
const runtimeProseSource = (words) => exportSource(words, 'resolved')

test('runtime article text names the counts the report index carries', async () => {
  const { selectRuntimeNoteBenchmark, reports, runtimeNote } = await loadRuntimeFixture()
  const { rows, exp025, exp026, currentPolicy, incident } = selectRuntimeNoteBenchmark(reports, runtimeNote)
  const article = runtimeArticleSource(await readRepoFile('src/data/journal.ts'))
  const thesis = article.match(/\n    thesis: '([^']+)'/)[1]
  const background = article.slice(article.indexOf('background: {'), article.indexOf('\n    thesis:'))

  assert.match(article, /revisedAt: '2026-12-22'/)
  // Both experiments left tasks behind, so naming one of them would read as if the other had none.
  assert.ok(thesis.includes(`exp025에서는 ${exp025.totalTasks - exp025.successCount}개, exp026에서는 ${exp026.totalTasks - exp026.successCount}개가 여러 번 다시 돌리고도 끝내 성공하지 못했습니다`))
  assert.ok(background.includes(`업무 과제 ${exp026.totalTasks}개`))
  assert.ok(background.includes(`${currentPolicy.job_timeout_minutes}분, 곧 ${currentPolicy.job_timeout_minutes / 60}시간`))
  assert.equal(incident.approx_minute / 60, 5.5)
  assert.match(article, /5시간 반 만에 강제로 꺼졌고/)

  // The report marks 105 reruns, but a task handed over to the next run and run
  // again there gets no mark. So the count may appear once, with that limit.
  assert.ok(article.includes(`성공 ${exp026.successCount}개, 오류 ${exp026.errorCount}개가 적혀 있습니다. 다시 돌렸다는 표시는 ${exp026.retriedCount}개에 있지만`))
  assert.match(article, /실제로 다시 돌린 과제는 이보다 많습니다/)
  assert.equal(article.split(`${exp026.retriedCount}개`).length - 1, 1)

  // Two March experiments that fit into one run each.
  for (const row of rows.slice(0, 2)) {
    assert.ok(Number.parseInt(row.duration, 10) < currentPolicy.job_timeout_minutes)
    assert.ok(article.includes(`${row.duration.replace('m', '분').replace('s', '초')}로 적혀 있습니다`))
  }
})

test('runtime article text names the times and limits the checked-in records carry', async () => {
  const [words, journal, { HANDOVER_COUNTS, STOPPED_RUN_FIRST_PASS_MINUTES }, report, changelog, config] = await Promise.all([
    readRepoFile('src/notes/ko/360-minute-experiment.ts'),
    readRepoFile('src/data/journal.ts'),
    importSource('src/lib/runtimeNoteBenchmark.ts'),
    readRepoFile(EXP026_REPORT),
    readRepoFile('CHANGELOG.md'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
  ])
  const article = runtimeArticleSource(journal)
  const prose = runtimeProseSource(words)
  const rows = parseTaskRows(report)
  const seconds = (id) => rows.find((row) => row.id === id).ms / 1000
  const sectorSeconds = (sector) => Number(report.match(new RegExp(`^\\| ${sector} \\|.*\\| ([\\d,]+)ms \\|$`, 'm'))[1].replace(',', '')) / 1000

  assert.equal(rows.length, 220)
  assert.ok(prose.includes(`합성하는 과제는 ${Math.floor(seconds('a941b6d8') / 60)}분이 걸렸습니다`))
  assert.ok(article.includes(`정보 산업 과제는 평균 ${Math.round(sectorSeconds('Information'))}초, 제조업 과제는 평균 ${Math.round(sectorSeconds('Manufacturing'))}초`))

  // "Neither a success nor an error" is worded as a failed self-check, so every such row has to be one.
  assert.equal(rows.filter((row) => row.status === 'qa_failed').length, 14)
  assert.deepEqual([...new Set(rows.map((row) => row.status))].sort(), ['error', 'qa_failed', 'success'])
  assert.ok(rows.filter((row) => row.status === 'qa_failed').every((row) => row.qa < 5))

  // Why those tasks failed is the report's own reading, and the note says so.
  assert.match(report, /depends on live external sourcing[\s\S]*?in most qa_failed tasks/)
  assert.match(report, /`0818571f…` — score 3\/10\n- Did not source 5-10 active listings/)
  assert.match(prose, /대부분, 공개 매물 사이트에서 쇼핑센터를 찾는 일처럼 인터넷에서 자료를 찾아와야 하는 과제입니다/)
  assert.match(prose, /이 지적도 모델이 쓴 것이라, 실패한 까닭을 따로 확인한 것은 아닙니다/)

  assert.match(changelog, /Round 0 finished ~250min,\s+Resume Round 1 SIGKILLed at ~330min with no relay/)
  assert.match(prose, /약 250분을 쓴 다음/)
  assert.equal(STOPPED_RUN_FIRST_PASS_MINUTES, 250)
  assert.match(config, /needs manual relay 6 continuation[\s\S]*relay_max_runs: 10/)
  assert.match(prose, /다섯 번까지로 막아 두었습니다[\s\S]*첫 실행까지 모두 여섯 번을 돌고[\s\S]*한도를 열 번으로 늘려/)

  // No file here carries the checkpoint counts. The page and the evidence list state them separately and must agree.
  const {
    exp025LeftForSecondRun: leftOver, exp026FirstRun: { tried, cleanupErrors }, exp026AtTheStop: atTheStop, exp026AfterTheFix: afterTheFix,
  } = HANDOVER_COUNTS
  for (const name of ['exp025LeftForSecondRun', 'exp026FirstRun.tried', 'exp026FirstRun.cleanupErrors', 'exp026AtTheStop', 'exp026AfterTheFix']) {
    assert.ok(prose.includes(`\${HANDOVER_COUNTS.${name}}개`), `${name} is not read from the shared counts`)
  }
  assert.ok(article.includes(`남은 과제가 ${leftOver}개로 적혀 있습니다`))
  assert.ok(article.includes(`돌려 본 ${tried}개 가운데 ${cleanupErrors}개가 임시 파일 오류로 적혀 있습니다. 성공은 7월 11일에 마지막으로 올린 파일에 ${atTheStop}개, 13일에 올린 파일에 ${afterTheFix}개입니다`))
})

test('runtime article keeps its limits and stays within its evidence', async () => {
  const [words, journal] = await Promise.all([
    readRepoFile('src/notes/ko/360-minute-experiment.ts'),
    readRepoFile('src/data/journal.ts'),
  ])
  const article = runtimeArticleSource(journal)
  const prose = runtimeProseSource(words)
  // The picture, the data box and the messages may not say more than the text does.
  const everything = `${article}\n${textIn(words).join('\n')}`

  assert.match(prose, /직접 마련한 서버를 연결하면 한도가 달라집니다/)
  assert.match(prose, /이 \$\{policy\.step_timeout_headroom_minutes\}분이 늘 남는 것은 아닙니다/)
  assert.match(prose, /\$\{policy\.job_timeout_minutes\}분은 도구를 설치하는 준비 시간부터 세기 때문에/)
  assert.match(prose, /exp008과 exp010도 \$\{exp008\.totalTasks\}개를 끝까지 돌았지만, 고치기 전에 실행 한 번으로 끝난 실험이라 이번에 고친 것이 효과가 있었는지는 보여 주지 못합니다/)
  // The run that was killed was an exp025 run too, so the count of two says that it leaves it out.
  assert.match(prose, /value: '2번', label: `5월 \$\{exp025\.shortId\}가 쓴 실행 횟수`, note: `\$\{formatHours\(exp025\.duration\)\} \(꺼진 실행은 빼고 셈\)`/)
  assert.match(prose, /성공이 늘어난 것을 다시 돌린 덕분이라고만 할 수는 없습니다/)
  assert.match(article, /"성공"은 우리 프로그램이 남긴 기록이고, 결과물이 좋다는 뜻은 아닙니다/)
  assert.match(article, /다른 모델이 채점표로 따로 채점한 결과는 네 실험 모두 아직 없습니다\(2026년 12월 22일 기준\)/)

  // A round number starts again in every run, so it does not say how often a task was rerun.
  assert.doesNotMatch(everything, /[12]회차|재실행/)
  // The settings files name a reasoning effort, but the value never reached the model.
  assert.doesNotMatch(everything, /추론 강도/)
})

test('runtime article maps inline citations to unique evidence IDs', async () => {
  const journal = await readRepoFile('src/data/journal.ts')
  const article = runtimeArticleSource(journal)
  const evidenceStart = article.indexOf('\n    evidence: [')
  const evidenceSource = article.slice(evidenceStart)
  const evidenceIds = [...evidenceSource.matchAll(/\bid: '([^']+)'/g)].map((match) => match[1])
  const citedIds = [...article.slice(0, evidenceStart).matchAll(new RegExp(`'(${evidenceIds.join('|')})'`, 'g'))]
    .map((match) => match[1])

  assert.equal(evidenceIds.length, 17)
  assert.equal(new Set(evidenceIds).size, evidenceIds.length)
  // Numbered in the order a reader meets them.
  assert.deepEqual([...new Set(citedIds)], evidenceIds)
  assert.equal((article.match(/paragraphCitations:/g) ?? []).length, 4)
  assert.match(evidenceSource, /href: `\$\{REPO\}\/CHANGELOG\.md`/)
  assert.match(evidenceSource, /href: `\$\{HF_EXP026\}\/blob\/main\/self_report\.json`/)
  assert.match(evidenceSource, /href: `\$\{REPO\}\/batch-runner\/results\/exp025_GPT54_high_postfix\/report\/report\.md`/)
  assert.match(evidenceSource, /href: `\$\{RUNTIME_COMMIT\}\/62471a4a682b2f2439bba81a7eb24335a8f4931f`/)
  assert.match(evidenceSource, /blob\/36b0e5bed5e9be2622e505f68d3746eec1b6cc12\/\.github\/workflows\/batch-run\.yml#L42-L355/)
  assert.match(evidenceSource, /href: 'https:\/\/docs\.github\.com\/en\/actions\/reference\/limits'/)
  assert.match(journal, /const RUNTIME_SOURCE_SHA = '4371ed67b1ae4bfff5392f0d29fab7a52e1effd0'/)
})

test('exp026 requires Docker and never advertises local fallback', async () => {
  const config = await readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml')

  assert.match(config, /use_docker: "always"/)
  assert.match(config, /fails loudly if[\s\S]*container execution becomes unavailable/)
  assert.match(config, /does not fall back to local[\s\S]*subprocess execution/)
  assert.doesNotMatch(config, /graceful local fallback|gracefully falls back/)
})
