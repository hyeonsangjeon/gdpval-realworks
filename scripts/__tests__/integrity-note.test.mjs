import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { buildIntegrityNoteData } from '../aggregate-integrity-note.mjs'
import { exportSource, loadNotes, textIn } from './note-text.mjs'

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
  assert.deepEqual(selection.rows.map((row) => [row.belowPassMarkTaskIds.length, row.successBelowPassMark]), [[47, 47], [22, 0]])
  assert.equal(selection.belowPassMarkBothTimes, 18)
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
    ['task scores missing', (report) => { delete report.task_qa }],
    ['task score out of range', (report) => { report.task_qa[Object.keys(report.task_qa)[0]] = 11 }],
    ['a success without a score', (report) => { delete report.task_qa[Object.keys(report.task_qa)[0]] }],
    ['error list missing', (report) => { delete report.error_tasks }],
    ['a failed check that passed', (report) => { report.task_qa = Object.fromEntries(Object.keys(report.task_qa).map((id) => [id, 5])) }],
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

const integrityArticleSource = (journal) => journal.slice(
  journal.indexOf("...journalCatalog['honest-pipeline-lower-score']"),
  journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']"),
)
/** The part of the note that carries its data: `src/notes/ko/honest-pipeline-lower-score.ts`. */
const integrityProseSource = (words) => exportSource(words, 'resolved')

test('integrity article and hero resolve from evidence without static measurement values', async () => {
  const [journal, hero, page, words, { noteText, benchmarks }] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/notes/ko/honest-pipeline-lower-score.ts'),
    loadNotes(),
  ])
  const article = integrityArticleSource(journal)
  const prose = integrityProseSource(words)
  const pictureWords = words.slice(words.indexOf('const barCounts'), words.indexOf('export const dataSource'))
  const integrityHero = hero.slice(hero.indexOf('const integrityBars'), hero.indexOf('function PerceptionVisual'))
  const phoneHero = hero.slice(hero.indexOf("if (variant === 'integrity')"), hero.indexOf("if (variant === 'perception')"))

  assert.match(article, /benchmark: \{ kind: 'integrity' \}/)
  assert.match(article, /readingStyle: 'reflective'/)
  assert.match(article, /metrics: \[\]/)
  assert.doesNotMatch(article, /95\.9|82\.3|211\/220|181\/220|13\.6|value: '66'/)

  // Every bar length and every number in the picture comes from the two reports.
  assert.match(integrityHero, /tasks: row\.successCount - row\.successBelowPassMark/)
  assert.match(integrityHero, /tasks: row\.belowPassMarkTaskIds\.length/)
  assert.match(integrityHero, /tasks: row\.errorCount/)
  assert.match(integrityHero, /\[benchmark\.before, benchmark\.after\]\.map\(\(row\) => \(\{/)
  assert.match(pictureWords, /성공 \$\{row\.successCount\}개/)
  assert.match(pictureWords, /점검 탈락 \$\{row\.residualCount\}개/)
  const picture = noteText.ko.integrity.picture(benchmarks.integrity)
  assert.equal(picture.notComparable, '적는 규칙이 달라서 두 "성공"을 그대로 비교할 수 없습니다')
  for (const source of [integrityHero, phoneHero, pictureWords]) assert.doesNotMatch(source, /(?:164|211|181|220|47|22|17|9)개/)
  // The picture may not be read as a before-and-after score of the model.
  for (const source of [integrityHero, phoneHero]) assert.match(source, /\{words\.notComparable\}/)
  assert.match(prose, /value: `\$\{before\.successRatePct\.toFixed\(1\)\}%`/)
  assert.match(prose, /value: `\$\{after\.successRatePct\.toFixed\(1\)\}%`/)
  assert.match(prose, /value: `\$\{observedGapPctPoints\.toFixed\(1\)\}%p`, label: '두 성공률의 차이', note: '이유를 하나로 말할 수 없음'/)

  assert.match(page, /useIntegrityNote\(usesIntegrityBenchmark\)/)
  assert.match(page, /selectIntegrityNoteBenchmark\(reports, integrityNote\)/)
  assert.match(page, /resolveIntegrityArticle\(article, readyIntegrityBenchmark, text\)/)
  assert.match(page, /generatedFile\('integrity-note\.json'\)/)
})

// The thesis, the dek and the task-table counts are plain text. They are
// recounted here from the two checked-in report tables, and so are the counts
// the page reads from the report index, so the text, the index and the reports
// cannot part ways without a failure.
test('integrity article text names the counts the two report tables carry', async () => {
  const [words, journal, exp013Report, exp025Report, exp014Report, exp013Config, exp025Config, fixture] = await Promise.all([
    readRepoFile('src/notes/ko/honest-pipeline-lower-score.ts'),
    readRepoFile('src/data/journal.ts'),
    readRepoFile('batch-runner/results/exp013_GPT54_reasoning_high/report/report.md'),
    readRepoFile('batch-runner/results/exp025_GPT54_high_postfix/report/report.md'),
    readRepoFile('batch-runner/results/exp014_GPT54_reasoning_medium/report/report.md'),
    readRepoFile('batch-runner/experiments/exp013_GPT54_reasoning_high.yaml'),
    readRepoFile('batch-runner/experiments/exp025_GPT54_high_postfix.yaml'),
    loadFixture(),
  ])
  const parseTaskRows = (report) => {
    const start = report.indexOf('## Task Results')
    const table = report.slice(start, report.indexOf('\n## ', start + 1))
    return new Map([...table.matchAll(/^\| (\d+) \| `([0-9a-f]{8})…` \|[^|]*\|[^|]*\| \S+ (\w+) \|([^|]*)\|[^|]*\| ([^|]+) \|/gm)]
      .map(([, position, id, status, retry, qa]) => [id, { position: Number(position), status, retried: retry.trim() === 'Yes', qa: qa === '-' ? null : Number.parseInt(qa, 10) }]))
  }
  const march = parseTaskRows(exp013Report)
  const may = parseTaskRows(exp025Report)
  const withStatus = (rows, status) => [...rows].filter(([, row]) => row.status === status)
  const article = integrityArticleSource(journal)
  const prose = integrityProseSource(words)
  const { before, after, belowPassMarkBothTimes } = fixture.selectIntegrityNoteBenchmark(fixture.reports, fixture.note)
  const reportDate = (shortId) => {
    const [, month, day] = fixture.reports.find((report) => report.short_id === shortId).meta.date.split('-').map(Number)
    return `(${shortId}, 보고서 날짜 ${month}월 ${day}일)`
  }
  assert.ok(article.includes(`3월에 돌린 실험${reportDate('exp013')}과 5월에 돌린 실험${reportDate('exp025')}을 비교합니다`))

  assert.equal(march.size, 220)
  assert.deepEqual([...march.keys()].sort(), [...may.keys()].sort())

  // The pass mark both runs were configured with. In a run, a handed-over task is run
  // once and then up to resume_max_rounds more times, which is the "세 번까지" of the text.
  for (const config of [exp013Config, exp025Config]) {
    assert.match(config, /\n    min_score: 5\n/)
    assert.match(config, /\n  resume_max_rounds: 2\n/)
  }
  assert.match(prose, /3월에는 점수가 낮은 과제를 다시 돌리지 않았지만, 5월에는 세 번까지 더 돌렸습니다/)

  const marchSuccess = withStatus(march, 'success')
  const maySuccess = withStatus(may, 'success')
  const mayQaFailed = withStatus(may, 'qa_failed')
  const marchBelowPassMark = marchSuccess.filter(([, row]) => row.qa < 5)
  assert.equal(marchBelowPassMark.length, 47)
  assert.equal(before.successBelowPassMark, marchBelowPassMark.length)
  assert.equal(after.successBelowPassMark, maySuccess.filter(([, row]) => row.qa < 5).length)
  assert.equal(after.successBelowPassMark, 0)
  assert.equal([...marchSuccess, ...maySuccess].every(([, row]) => row.qa !== null), true)
  assert.equal(withStatus(march, 'qa_failed').length, 0)
  assert.equal(mayQaFailed.length, 22)
  assert.equal(after.residualCount, mayQaFailed.length)
  assert.equal(mayQaFailed.every(([, row]) => row.qa < 5 && row.retried), true)
  assert.equal(mayQaFailed.every(([id]) => march.get(id).status === 'success'), true)

  // Most of the 22 had failed the check in March too. The others had passed it by a point or less.
  const failedBoth = mayQaFailed.filter(([id]) => march.get(id).qa < 5)
  assert.equal(failedBoth.length, 18)
  assert.equal(belowPassMarkBothTimes, failedBoth.length)
  assert.deepEqual([...new Set(mayQaFailed.map(([id]) => march.get(id).qa).filter((qa) => qa >= 5))].sort(), [5, 6])
  assert.match(prose, /개는 3월에 5점이나 6점을 받았던 과제입니다/)

  assert.ok(article.includes(`3월의 ${marchSuccess.length}개에서 5월의 ${maySuccess.length}개로`))
  assert.ok(article.includes(`3월의 "성공" ${marchSuccess.length}개에는 자체 점검에서 기준 점수에 못 미친 과제가 ${marchBelowPassMark.length}개`))
  assert.ok(article.includes(`5월의 ${maySuccess.length}개에는 하나도 없습니다`))
  assert.ok(article.includes(`"성공"으로 적힌 ${marchSuccess.length}줄 가운데 ${marchBelowPassMark.length}줄이 5점 미만`))
  assert.ok(article.includes(`"성공" ${maySuccess.length}줄에는 5점 미만이 없고, "점검 탈락"(qa_failed)이 ${mayQaFailed.length}줄`))

  // The same settings once more in March: as many successes, but many tasks came out differently from exp013.
  const again = parseTaskRows(exp014Report)
  const againSuccess = withStatus(again, 'success')
  assert.ok(article.includes(`한 번 더 돌린 실험이고, "성공" ${againSuccess.length}줄 가운데 ${againSuccess.filter(([, row]) => row.qa < 5).length}줄이 5점 미만입니다`))
  assert.match(exp014Report, /\| \*\*Date\*\* \| 2026-03-31 \|/)
  assert.match(prose, /3월 31일에 같은 조건으로 한 번 더 돌린 exp014에서도, exp013과 결과가 달라진 과제가 많았습니다/)
  const passes = (row) => row.qa !== null && row.qa >= 5
  assert.ok([...march].filter(([id, row]) => passes(row) !== passes(again.get(id))).length > 220 / 10)
  // In May a second session took over 70 tasks, which stand once more in the common order at the end of the table.
  const order = [...march.keys()]
  const takenOver = [...may].filter(([, row]) => row.position >= 151)
  const placesOf = (rows) => rows.map(([id]) => order.indexOf(id))
  for (const part of [[...may].filter(([, row]) => row.position < 151), takenOver]) assert.deepEqual(placesOf(part), [...placesOf(part)].sort((a, b) => a - b))
  assert.ok(placesOf(takenOver)[0] < placesOf([...may].filter(([, row]) => row.position === 150))[0])
  const unmarked = takenOver.filter(([, row]) => !row.retried)
  assert.ok(unmarked.every(([, row]) => row.status === 'success'))
  assert.ok(article.includes(`표의 151번부터는 두 번째 실행이 이어받은 과제 ${takenOver.length}개라서`) && article.includes(`그 가운데 ${unmarked.length}개는 이어받자마자 통과해서`))

  // The example task: scored 2 both times, recorded two different ways.
  assert.deepEqual(march.get('f84ea6ac'), { position: 6, status: 'success', retried: false, qa: 2 })
  assert.deepEqual(may.get('f84ea6ac'), { position: 6, status: 'qa_failed', retried: true, qa: 2 })
  assert.match(exp013Report, /`f84ea6ac…` — score 2\/10\n- Document contains placeholder entries instead of actual researched articles\./)
  assert.match(prose, /학술 논문 다섯 편[\s\S]*2점을 줬습니다/)
  assert.match(prose, /같은 논문 과제는 5월에도 2점을 받았고/)
})

test('integrity article keeps its limits in plain words', async () => {
  const [words, sharedWords, journal, bridgeDocument, { wholeNote }] = await Promise.all([
    readRepoFile('src/notes/ko/honest-pipeline-lower-score.ts'),
    readRepoFile('src/notes/ko/shared.ts'),
    readRepoFile('src/data/journal.ts'),
    readRepoFile('tasks/0714_tuesday/EXP027_SUBPROCESS_BRIDGE50.md'),
    loadNotes(),
  ])
  const article = integrityArticleSource(journal)
  const prose = integrityProseSource(words)
  const { note } = await loadFixture()

  // Each missing identity has a Korean label, so none falls through as a code name.
  const recordNames = exportSource(sharedWords, 'recordNames')
  for (const identity of note.interpretation.missing_execution_identities) {
    assert.match(recordNames, new RegExp(`\\n  ${identity}: '[^']+',`))
  }
  assert.match(prose, /missingRecords\(benchmark\.interpretation\.missing_execution_identities\)/)
  assert.ok(wholeNote('integrity', 'ko').sections[2].paragraphs[3].includes('보고서에는 실행한 프로그램의 버전, 과제 데이터의 버전, 모델의 세부 버전, 실행 서버의 환경이 적혀 있지 않습니다'))
  assert.match(prose, /"모델이 나빠졌다"거나 "프로그램을 고친 효과다"라고 말할 수는 없습니다/)
  assert.match(prose, /이 수정이 성공률을 올렸는지 내렸는지, 얼마나 움직였는지는 알 수 없습니다/)
  assert.match(prose, /오류가 왜 늘었는지는 이 기록만으로 알 수 없습니다/)
  assert.match(prose, /개를 빼고 5월의 \$\{after\.successCount\}개와 비교하는 것도 공평하지 않습니다/)
  assert.match(prose, /모델이 매번 같은 답을 내도록 고정하지도 않았습니다/)
  assert.match(prose, /합격인지 아닌지는 모델이 스스로 매긴 점수로 정한 것입니다\. 다른 모델이 채점표로 따로 채점한 결과는 두 실험 모두 아직 없습니다\(2026년 12월 22일 기준\)/)
  assert.match(article, /성공이 줄어든 까닭이 모델인지 프로그램을 고친 것인지는 이 기록만으로 말할 수 없습니다/)
  assert.match(article, /점수를 아예 받지 못한 과제는 고친 뒤에도 "성공"으로 둔다는 설명이 있는데, 이 글의 두 실험에는 그런 과제가 없었습니다/)
  assert.match(article, /Azure의 GPT-5\.4만 쓴 두 실험의 비교에는 해당하지 않습니다/)
  assert.match(article, /revisedAt: '2026-12-24'/)
  assert.match(article, /background: \{/)

  // Both settings files say "high", but the value never reached the model. The note may not claim it did.
  assert.match(bridgeDocument, /omitted that field from the\s+prepared condition/)
  assert.match(prose, /두 파일 모두 추론 강도\([^)]+\)를 높음으로 적었지만, 프로그램 오류 때문에 두 번 다 모델에 전달되지 않았습니다/)
  // Checked in the code, so it may not read as a guess.
  assert.doesNotMatch(prose, /않은 것도 같습니다/)
  assert.equal(`${article}\n${textIn(words).join('\n')}`.match(/높음/g).length, 1)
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
  const article = integrityArticleSource(journal)
  const evidenceStart = article.indexOf('\n    evidence: [')
  const citationSource = article.slice(0, evidenceStart)
  const evidenceSource = article.slice(evidenceStart)
  const evidenceIds = [...evidenceSource.matchAll(/\bid: '([^']+)'/g)].map((match) => match[1])
  // Numbered in the order a reader meets them.
  const expectedIds = [
    'exp013-tasks',
    'exp025-tasks',
    'measurement-contract',
    'exp013-report',
    'exp025-report',
    'qa-failed-before',
    'exp013-config',
    'pr38-merge',
    'paper-task',
    'qa-failed-after',
    'exp025-config',
    'reasoning-dropped',
    'exp025-reruns',
    'available-files-before',
    'available-files-after',
    'exp014-tasks',
    'exp014-config',
    'grades-folder',
  ]
  const citationIds = [...citationSource.matchAll(new RegExp(`'(${expectedIds.join('|')})'`, 'g'))]
    .map((match) => match[1])

  assert.equal(evidenceIds.length, 18)
  assert.equal(new Set(evidenceIds).size, evidenceIds.length)
  assert.deepEqual(evidenceIds, expectedIds)
  assert.equal(citationIds.length, 33)
  assert.deepEqual([...new Set(citationIds)], expectedIds)
  assert.equal((citationSource.match(/paragraphCitations:/g) ?? []).length, 4)
  assert.equal((citationSource.match(/callout/g) ?? []).length, 0)
  assert.match(journal, /const INTEGRITY_SOURCE_SHA = '4371ed67b1ae4bfff5392f0d29fab7a52e1effd0'/)
  assert.match(article, /subprocess_runner\.py@2b41c06 · L244-L272/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/results\/exp013_GPT54_reasoning_high\/report\/report\.md#task-results/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/results\/exp025_GPT54_high_postfix\/report\/report\.md#task-results/)
  assert.match(article, /step2_run_inference\.py@4e0e43d · L1147-L1166/)
  assert.match(article, /step2_run_inference\.py@6e00015 · L1250-L1364/)
  assert.match(article, /step1_prepare_tasks\.py@2b41c06 · L81-L89/)
  assert.match(article, /exp013_GPT54_reasoning_high\.yaml@\$\{INTEGRITY_SOURCE_SHA\.slice\(0, 7\)\} · L33-L212/)
  assert.match(article, /exp025_GPT54_high_postfix\.yaml@\$\{INTEGRITY_SOURCE_SHA\.slice\(0, 7\)\} · L36-L215/)
  assert.match(article, /exp014_GPT54_reasoning_medium\.yaml@\$\{INTEGRITY_SOURCE_SHA\.slice\(0, 7\)\} · L33-L211/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/results\/exp014_GPT54_reasoning_medium\/report\/report\.md#task-results/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/experiments\/exp013_GPT54_reasoning_high\.yaml#L33-L212/)
  assert.match(article, /\$\{INTEGRITY_SOURCE\}\/batch-runner\/experiments\/exp025_GPT54_high_postfix\.yaml#L36-L215/)
  assert.match(page, /data-citation-id=\{evidenceId\}/)
  assert.match(page, /data-evidence-id=\{sourceId\}/)
  assert.match(page, /className="inline-block scroll-mt-24"/)
  assert.match(page, /<ArrowLeft className="w-2\.5 h-2\.5" \/> \{place\}/)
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
