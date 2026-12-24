import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import ts from 'typescript'
import { parse } from 'yaml'

import { importSource, loadNotes, textIn } from './note-text.mjs'

const readSource = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

const execFileAsync = promisify(execFile)
/** A file as it was at a commit. Some numbers here are only in a version that a later run replaced. */
const readAtCommit = async (commit, path) => {
  const { stdout } = await execFileAsync('git', ['show', `${commit}:${path}`], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    maxBuffer: 32 * 1024 * 1024,
  })
  return stdout
}

async function importTypeScriptModule(path) {
  const source = await readSource(path)
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2020 },
    reportDiagnostics: true,
  })
  assert.equal(result.diagnostics?.length ?? 0, 0)
  return import(`data:text/javascript;base64,${Buffer.from(result.outputText).toString('base64')}`)
}

/**
 * One top-level function, from its name to the `}` in column 0 that closes it.
 * The notes share one page file, and several writers add to it: a slice that
 * ran to the next function's name also read whatever another note put between.
 */
function functionSource(source, name) {
  const start = source.search(new RegExp(`^(?:export default )?function ${name}\\(`, 'm'))
  assert.notEqual(start, -1, `${name} is not in the file`)
  const end = source.indexOf('\n}\n', start)
  assert.notEqual(end, -1, `${name} is never closed`)
  return source.slice(start, end + 2)
}

test('prompt-complexity selector reads the report index used by experiment details', async () => {
  const [{ selectPromptComplexityBenchmark }, reportsIndex] = await Promise.all([
    importTypeScriptModule('src/lib/promptComplexityBenchmark.ts'),
    readSource('public/generated/reports-index.json').then(JSON.parse),
  ])

  const selection = selectPromptComplexityBenchmark(reportsIndex.reports)
  assert.equal(selection.status, 'ready')
  assert.deepEqual(
    selection.rows.map((row) => ({
      shortId: row.shortId,
      condition: row.condition,
      mode: row.executionMode,
      success: `${row.successCount}/${row.totalTasks}`,
      failedFirstPass: row.retriedCount,
      completion: row.successRatePct,
      qa: row.avgQaScore,
    })),
    [
      { shortId: 'exp003', condition: 'Baseline', mode: 'subprocess', success: '211/220', failedFirstPass: 37, completion: 95.9, qa: 6.18 },
      { shortId: 'exp004', condition: 'Elicit', mode: 'subprocess', success: '200/220', failedFirstPass: 72, completion: 90.9, qa: 5.87 },
      { shortId: 'exp005', condition: 'Elicit v2', mode: 'subprocess', success: '199/220', failedFirstPass: 59, completion: 90.5, qa: 6.16 },
    ],
  )
  assert.equal(selection.completionDeltaPctPoints, -5.5)
})

test('prompt-complexity selector reports missing benchmark rows', async () => {
  const { selectPromptComplexityBenchmark } = await importTypeScriptModule('src/lib/promptComplexityBenchmark.ts')
  const selection = selectPromptComplexityBenchmark([])

  assert.deepEqual(selection, {
    status: 'missing',
    missingIds: ['exp003', 'exp004', 'exp005'],
  })
})

test('prompt-complexity selector rejects duplicate and invalid benchmark rows', async () => {
  const [{ selectPromptComplexityBenchmark }, reportsIndex] = await Promise.all([
    importTypeScriptModule('src/lib/promptComplexityBenchmark.ts'),
    readSource('public/generated/reports-index.json').then(JSON.parse),
  ])
  const reports = reportsIndex.reports.filter((report) => ['exp003', 'exp004', 'exp005'].includes(report.short_id))

  const duplicate = selectPromptComplexityBenchmark([...reports, reports.find((report) => report.short_id === 'exp003')])
  assert.deepEqual(duplicate, { status: 'invalid', invalidIds: ['exp003'] })

  const cases = [
    ['non-string condition', (report) => { report.meta.condition_name = 42 }],
    ['wrong condition', (report) => { report.meta.condition_name = 'Elicit' }],
    ['non-string execution mode', (report) => { report.meta.execution_mode = 42 }],
    ['wrong execution mode', (report) => { report.meta.execution_mode = 'code_interpreter' }],
    ['zero total tasks', (report) => { report.summary.total_tasks = 0 }],
    ['non-integer total tasks', (report) => { report.summary.total_tasks = 220.5 }],
    ['negative success count', (report) => { report.summary.success_count = -1 }],
    ['success count over total', (report) => { report.summary.success_count = 221 }],
    ['non-integer success count', (report) => { report.summary.success_count = 210.5 }],
    ['non-integer first-pass failures', (report) => { report.summary.retried_count = 37.5 }],
    ['fewer first-pass failures than final failures', (report) => { report.summary.retried_count = 8 }],
    ['first-pass failures over total', (report) => { report.summary.retried_count = 221 }],
    ['no error list', (report) => { delete report.error_tasks }],
    ['fewer errors listed than tasks that failed', (report) => { report.error_tasks.pop() }],
    ['non-finite success rate', (report) => { report.summary.success_rate_pct = Number.NaN }],
    ['negative success rate', (report) => { report.summary.success_rate_pct = -1 }],
    ['success rate over 100', (report) => { report.summary.success_rate_pct = 101 }],
    ['success rate inconsistent with counts', (report) => { report.summary.success_rate_pct = 95.8 }],
    ['non-finite QA score', (report) => { report.summary.avg_qa_score = Number.NaN }],
    ['negative QA score', (report) => { report.summary.avg_qa_score = -1 }],
    ['QA score over 10', (report) => { report.summary.avg_qa_score = 11 }],
  ]

  for (const [name, mutate] of cases) {
    const invalid = structuredClone(reports)
    mutate(invalid.find((report) => report.short_id === 'exp003'))
    assert.deepEqual(
      selectPromptComplexityBenchmark(invalid),
      { status: 'invalid', invalidIds: ['exp003'] },
      name,
    )
  }
})

test('experiment detail summary uses the same report index snapshot as notes', async () => {
  const [{ applyReportIndexSnapshot }, reportsIndex, hook] = await Promise.all([
    importTypeScriptModule('src/lib/reportIndexSnapshot.ts'),
    readSource('public/generated/reports-index.json').then(JSON.parse),
    readSource('src/hooks/useReports.ts'),
  ])
  const entry = reportsIndex.reports.find((report) => report.short_id === 'exp003')
  const fullReport = {
    ...structuredClone(entry),
    short_id: 'stale',
    meta: { ...entry.meta, condition_name: 'stale condition' },
    summary: { ...entry.summary, success_count: 0, success_rate_pct: 0, avg_qa_score: 0 },
    task_results: [],
  }

  const merged = applyReportIndexSnapshot(fullReport, entry, 'exp003')
  assert.equal(merged.short_id, 'exp003')
  assert.deepEqual(merged.meta, entry.meta)
  assert.deepEqual(merged.summary, entry.summary)
  assert.deepEqual(merged.recovery_stats, entry.recovery_stats)
  assert.deepEqual(merged.narrative, entry.narrative)
  assert.deepEqual(merged.task_results, [])
  assert.match(hook, /applyReportIndexSnapshot\(data, entry, shortId\)/)
})

test('prompt-complexity note keeps its experiment and navigation contracts', async () => {
  const [journal, catalog, page, { noteText, benchmarks }] = await Promise.all([
    readSource('src/data/journal.ts'),
    readSource('src/data/journalLinks.ts'),
    readSource('src/pages/JournalArticle.tsx'),
    loadNotes(),
  ])

  assert.match(catalog, /'when-more-prompt-is-less':[\s\S]*relatedExperiments: \['exp003', 'exp004', 'exp005'\]/)
  assert.match(journal, /articleSlug: 'when-more-prompt-is-less'/)
  assert.match(journal, /articleSlugs: \['when-more-prompt-is-less', 'why-build-a-sandbox'\]/)
  assert.match(journal, /benchmark: \{ kind: 'prompt-complexity' \}/)
  assert.match(journal, /benchmarkNarrative: 'prompt-complexity-results'/)
  assert.doesNotMatch(journal, /\{ label: 'exp003 Baseline', primary:/)
  const { names } = noteText.ko.prompt.dataSource(benchmarks.prompt, '')
  assert.match(names, /세 지시문이 Baseline, Elicit, Elicit v2라는 이름으로 나옵니다\. Elicit은 다른 모델이나 서비스의 이름이 아니라, GDPval 논문의 긴 지시문을 붙였다는 표시입니다/)
  assert.match(functionSource(page, 'BenchmarkDataSource'), /text\.prompt\.dataSource\(benchmark, [\s\S]*, names\]\}/)
  // Appendix A.3. The PDF has 29 pages and the prompt is on page 18, so the old #page=37 opened nothing.
  assert.match(journal, /https:\/\/arxiv\.org\/html\/2510\.04374#A1\.SS3/)
  assert.doesNotMatch(journal, /2510\.04374#page=/)
})

test('prompt-complexity hero reflects the source five-step design', async () => {
  const [hero, words, { noteText, benchmarks }] = await Promise.all([
    readSource('src/components/notes/NoteHeroVisual.tsx'),
    readSource('src/notes/ko/when-more-prompt-is-less.ts'),
    loadNotes(),
  ])
  const picture = noteText.ko.prompt.picture(benchmarks.prompt)
  const promptSummary = hero.slice(
    hero.indexOf("if (variant === 'prompt-complexity')"),
    hero.indexOf("if (variant === 'runtime')"),
  )

  assert.match(words, /mode: '883단어 · 다섯 단계 점검'/)
  assert.match(words, /'2 · 이미지를 보고 확인하기'/)
  assert.match(words, /mode: '848단어 · 두 번째 단계만 고침'/)
  assert.match(words, /'2 · 이미지를 프로그램으로 검사하기'/)
  assert.match(hero, /promptBenchmark\.rows\.map/)
  assert.match(hero, /getExperimentHref\(row\.shortId\)/)
  assert.match(promptSummary, /aria-label=\{words\.cardsLabel\}/)
  assert.equal(picture.cardsLabel, '지시문별 실험 페이지')
  assert.doesNotMatch(promptSummary, /role="img"/)
  assert.doesNotMatch(hero, /success: '211 \/ 220'|\['Baseline', '기본 계약', '95\.9%'/)
  assert.doesNotMatch(hero, /checks: [367]/)
  assert.doesNotMatch(hero, /MORE CHECKS · FEWER FINISHES/)
  // The phone has no room for the steps, so it names the checks. Both pictures count tasks, not percent.
  assert.deepEqual(picture.cards.map((card) => card.phone.checks), ['점검 없음', '점검 다섯 단계', '둘째 단계만 고침'])
  assert.match(promptSummary, /\{card\.phone\.checks\}/)
  assert.match(promptSummary, /\{card\.phone\.success\}/)
  assert.match(functionSource(hero, 'PromptComplexityVisual'), /\{card\.success\}/)
  for (const [index, row] of benchmarks.prompt.rows.entries()) {
    assert.equal(picture.cards[index].phone.success, `${row.successCount}개`)
    assert.equal(picture.cards[index].success, `${row.successCount}개 성공`)
  }
  assert.match(words, /success: `\$\{row\.successCount\}개 성공`/)
})

test('journal article resolves visuals from reports and links to source details', async () => {
  const [article, reportsHook] = await Promise.all([
    readSource('src/pages/JournalArticle.tsx'),
    readSource('src/hooks/useReports.ts'),
  ])

  assert.match(article, /selectPromptComplexityBenchmark\(reports\)/)
  assert.match(article, /useReports\(usesReportBenchmark\)/)
  assert.match(article, /<JournalArticleContent key=\{slug \?\? 'missing'\} slug=\{slug\} \/>/)
  assert.match(article, /generatedFile\('reports-index\.json'\)/)
  assert.match(article, /const generatedFile = \(name: string\) => `\$\{import\.meta\.env\.BASE_URL\}generated\/\$\{name\}`/)
  assert.match(article, /const href = getExperimentHref\(experimentId\)/)
  assert.match(article, /experimentId=\{row\.shortId\}/)
  assert.match(article, /promptBenchmark=\{readyPromptBenchmark \?\? undefined\}/)
  assert.match(article, /promptBenchmark\?\.status === 'invalid'/)
  assert.match(reportsHook, /new AbortController\(\)/)
  assert.match(reportsHook, /signal: controller\.signal/)
  assert.match(reportsHook, /return \(\) => controller\.abort\(\)/)
  assert.match(reportsHook, /if \(err\.name === 'AbortError'\) return/)
})

test('legacy journal routes and the public exp026 detail link stay canonical', async () => {
  const [app, article, links, { noteText, benchmarks }] = await Promise.all([
    readSource('src/App.tsx'),
    readSource('src/pages/JournalArticle.tsx'),
    importTypeScriptModule('src/data/journalLinks.ts'),
    loadNotes(),
  ])

  assert.match(app, /pathname: slug \? `\/notes\/\$\{slug\}` : '\/notes'/)
  assert.match(app, /<Route path="\/journal\/:slug" element=\{<LegacyJournalRedirect \/>\} \/>/)
  assert.equal(
    links.getExperimentHref('exp026'),
    'https://hyeonsangjeon.github.io/gdpval-realworks/experiments/exp026',
  )
  assert.equal(links.isExternalExperimentHref(links.getExperimentHref('exp026')), true)
  assert.match(
    article,
    /function ExperimentDetailLink[\s\S]*target="_blank" rel="noopener noreferrer"/,
  )
  assert.match(functionSource(article, 'SuccessDataSource'), /<ExperimentDetailLink experimentId=\{report\.shortId\} label=\{text\.page\.experimentPage\(report\.shortId\)\}/)
  assert.equal(noteText.ko.page.experimentPage(benchmarks.success.report.shortId), 'exp026 실험 페이지')
})

// ── The prose ──
//
// The two notes and the list pages explain old runs in words, so some of their
// numbers are typed. The files they describe are frozen, but a typed number can
// still be wrong. Each one below is worked out again from the file it cites.

const PROSE_NOTES = ['when-more-prompt-is-less', 'why-build-a-sandbox']

async function loadProse() {
  const [journal, citations, index, { noteText, wholeNote }] = await Promise.all([
    importSource('src/data/journal.ts'),
    importTypeScriptModule('src/lib/journalCitations.ts'),
    readSource('public/generated/reports-index.json').then(JSON.parse),
    loadNotes(),
  ])
  const report = (shortId) => {
    const found = index.reports.filter((entry) => entry.short_id === shortId)
    assert.equal(found.length, 1, `${shortId} is not in the report index once`)
    return found[0]
  }
  const article = (slug) => journal.journalArticles.find((entry) => entry.slug === slug)
  /** The four paragraphs of the prompt note that carry its data, as the page prints them. */
  const promptResults = wholeNote('prompt', 'ko').sections.find((section) => section.benchmarkNarrative === 'prompt-complexity-results').paragraphs
  return { ...journal, ...citations, report, article, korean: noteText.ko, promptResults }
}

/** Everything of an article a reader sees that is not a file name or a link. */
function visibleStrings(article) {
  return [
    article.title, article.dek, article.thesis, article.period,
    ...article.background.paragraphs,
    ...article.metrics.flatMap((metric) => [metric.value, metric.label, metric.note ?? '']),
    article.hero.alt, article.hero.caption,
    ...article.sections.flatMap((section) => [
      section.label, section.heading, ...section.paragraphs, ...(section.points ?? []), section.callout ?? '',
    ]),
    ...article.evidence.flatMap((source) => [source.label, source.detail]),
  ]
}

const suffixWords = async (file) => {
  const config = parse(await readSource(`batch-runner/experiments/${file}.yaml`))
  return config.condition_a.prompt.suffix.trim().split(/\s+/).length
}
const failedWith = (report, pattern) => report.error_tasks
  .filter((task) => pattern.test(task.error))
  .map((task) => task.task_id)
const failedIds = (report) => new Set(report.error_tasks.map((task) => task.task_id))
const contains = (text, part) => assert.ok(text.includes(part), `missing from the note: ${part}`)

test('the two notes open with their background and cite every paragraph in reading order', async () => {
  const { article, journalTerms, validateJournalCitations, promptResults } = await loadProse()

  const wordInText = { gdpval: 'GDPval', experiment: 'exp0', successRate: '성공률', selfQa: '자체 점검', sandbox: '샌드박스' }
  assert.deepEqual(Object.keys(journalTerms).sort(), Object.keys(wordInText).sort())
  const sentences = (text) => text.match(/[다까]\.(?=\s|$)/g)?.length ?? 0

  for (const slug of PROSE_NOTES) {
    const note = article(slug)
    assert.ok(note.background.paragraphs.length >= 2 && note.background.paragraphs.length <= 3, `${slug} background`)
    assert.equal(note.revisedAt, '2026-12-24')
    const text = visibleStrings(note).join('\n')
    for (const term of note.background.terms) {
      assert.ok(journalTerms[term], `${term} is not a shared term`)
      contains(text, wordInText[term])
    }
    // The picture and the summary each say one thing once, and the sections explain it.
    assert.equal(sentences(note.hero.caption), 1, `${slug}: the caption is one sentence`)
    assert.ok(sentences(note.thesis) <= 2, `${slug}: the summary is at most two sentences`)

    const sections = note.sections.map((section) => {
      if (section.benchmarkNarrative !== 'prompt-complexity-results') return section
      assert.equal(promptResults.length, section.paragraphCitations.length, 'data-driven paragraphs and citation slots differ')
      return { ...section, paragraphs: promptResults }
    })
    for (const section of sections) {
      assert.equal(section.paragraphCitations?.length, section.paragraphs.length, `${slug}: ${section.heading}`)
      assert.ok(section.paragraphCitations.every((ids) => ids.length > 0), `${slug}: ${section.heading} has an uncited paragraph`)
    }
    assert.equal(validateJournalCitations(note, sections), null)

    const cited = [
      ...note.thesisCitations,
      ...sections.flatMap((section) => [...section.paragraphCitations.flat(), ...(section.calloutCitations ?? [])]),
    ]
    assert.deepEqual(note.evidence.map((source) => source.id), [...new Set(cited)], `${slug}: evidence is not numbered in reading order`)
  }
})

test('numbers typed into the prompt note match the reports, settings and grade it cites', async () => {
  const { article, report, korean, promptResults } = await loadProse()
  const note = article('when-more-prompt-is-less')
  const text = visibleStrings(note).join('\n')
  const liveText = promptResults.join('\n')
  const [exp003, exp004, exp005, exp006, exp007, exp008, exp009] = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009'].map(report)
  const won = (entry) => entry.summary.success_count
  const noProgram = /No such file or directory: '(?:libreoffice|soffice)'/
  const scoreInCode = /name 'CONFIDENCE' is not defined/

  contains(note.thesis, `${exp003.summary.total_tasks}개 중 ${won(exp003)}개에서 ${won(exp004)}개로`)
  assert.ok(exp004.error_tasks.length > 2 * exp003.error_tasks.length, 'the failures did not more than double')

  // The two causes: a program the instruction asked for was missing, and its score line ran as code.
  const missingProgram = failedWith(exp004, noProgram)
  const scoreLine = failedWith(exp005, scoreInCode)
  contains(text, `실패한 ${exp004.error_tasks.length}개 가운데 ${missingProgram.length}개가 여기서 멈췄습니다`)
  contains(text, `실패한 ${exp005.error_tasks.length}개 가운데 ${scoreLine.length}개가 자신감 숫자 때문에 멈췄습니다`)
  assert.equal(failedWith(exp003, noProgram).length + failedWith(exp003, scoreInCode).length, 0)
  assert.equal(failedWith(exp005, noProgram).length, 0)
  contains(text, `이 ${scoreLine.length}개와 앞의 ${missingProgram.length}개는 모두 짧은 지시문으로는 성공했던 과제입니다`)
  assert.ok([...missingProgram, ...scoreLine].every((id) => !failedIds(exp003).has(id)))
  assert.ok(scoreLine.every((id) => !missingProgram.includes(id)), 'a task is counted under both causes')
  assert.ok(missingProgram.every((id) => !failedIds(exp005).has(id)), 'one of the seven still failed once LibreOffice was there')
  // The two tasks named as examples are among the seven, and every one of the seven asks for a PDF.
  for (const id of ['211d0093', 'a69be28f']) assert.ok(missingProgram.some((task) => task.startsWith(id)), id)
  const { tasks } = JSON.parse(await readSource('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'))
  const answerFiles = missingProgram.map((id) => [id.slice(0, 8), tasks.find((task) => task.task_id === id).deliverable_file_extensions.join()])
  // 85d95ce5 has no expert answer in the public set. Its own instruction asks for "a PDF titled J.S.".
  assert.deepEqual(answerFiles.filter(([, extension]) => extension !== '.pdf'), [['85d95ce5', '']])
  assert.match(exp004.error_tasks.find((task) => task.task_id.startsWith('feb5eefc')).error, /CONFIDENCE\[85\]/)
  contains(text, '"CONFIDENCE[85]"')
  assert.equal(failedWith(exp005, /Page count is outside required range/)[0]?.slice(0, 8), 'cd9efc18')

  // exp004 ran twice. The second run replaced the first run's files, so the first is read from its commit.
  const folder = 'batch-runner/results/exp004_GPT52Chat_elicit_runner_exec'
  const [firstReport, firstErrors] = await Promise.all([
    readAtCommit('6fc3554ac7c72dae27db8f227d5d2f996aa66efb', `${folder}/report/report.md`),
    readAtCommit('6fc3554ac7c72dae27db8f227d5d2f996aa66efb', `${folder}/exp004_GPT52Chat_elicit_runner_exec.md`),
  ])
  const cell = (name) => firstReport.match(new RegExp(`\\| ${name} \\| ([^|]+) \\|`))[1].trim()
  const [, firstWon, firstRate] = cell('Success').match(/^(\d+) \(([\d.]+)%\)$/)
  contains(liveText, `처음 한 번에 ${cell('Retried Tasks')}개가 실패했고, 한 번 다시 돌린 뒤 ${firstWon}개가 성공했습니다(${firstRate}%)`)
  const firstScoreLine = firstErrors.match(/^NameError: name 'CONFIDENCE' is not defined$/gm).length
  contains(text, `실패한 ${cell('Errors')}개 가운데 ${firstScoreLine}개, 두 번째에는 ${exp004.error_tasks.length}개 가운데 ${failedWith(exp004, scoreInCode).length}개가 이렇게 끝났습니다`)

  // "Only the instruction changed": between the two runs, nothing but papers, results and exp004's own file.
  const { stdout: changed } = await execFileAsync('git', [
    'diff', '--name-only', '8b47573eae2cd770a644c82a6cd21fdf4d779af8', '83d206db875e5db1ead4c89de7f66d265a560108',
  ], { cwd: fileURLToPath(new URL('../..', import.meta.url)) })
  assert.deepEqual(
    changed.trim().split('\n').filter((path) => !/^(?:batch-runner\/)?README|^batch-runner\/results\//.test(path)),
    ['batch-runner/experiments/exp004_GPT52Chat_elicit_runner_exec.yaml'],
  )
  const settings = async (file) => parse(await readSource(`batch-runner/experiments/${file}.yaml`))
  const [short, long, revised] = await Promise.all([
    'exp003_GPT52Chat_baseline_runner_exec', 'exp004_GPT52Chat_elicit_runner_exec', 'exp005_GPT52Chat_elicit_v2_runner_exec',
  ].map(settings))
  assert.deepEqual(long.condition_a.model, short.condition_a.model)
  assert.deepEqual([short, long, revised].map((config) => config.execution.resume_max_rounds), [2, 2, 1])
  contains(text, '실패한 과제를 다시 돌리는 횟수는 두 번에서 한 번으로 줄였습니다')

  // The rest of the errors: most of them are of a kind the short instructions had too, and a wrong guess at a column is the most frequent.
  // Our own program cut the code of one task short in all four runs. How it can be seen: note-charts/when-more-prompt-is-less.test.mjs.
  contains(text, '나머지는 대부분 짧은 지시문에서도 나오던 오류입니다. 모델이 엑셀의 열 이름을 잘못 짐작한 경우가 가장 많습니다')
  const rest = [exp004, exp005].flatMap((entry) => entry.error_tasks.map((task) => task.error)).filter((error) => ![noProgram, scoreInCode, /Page count/].some((known) => known.test(error)))
  const guessed = rest.filter((error) => /KeyError|column not found/.test(error))
  assert.ok(guessed.length > rest.length / 2 && failedWith(exp003, /KeyError/).length > 0)
  contains(text, '고속도로 지도 자료를 뽑는 과제는 네 번 모두 실패했는데, 모델이 아니라 우리 프로그램 탓이었습니다')
  const MAP_TASK = '854f3814-681c-4950-91ac-55b0db0e3781'
  for (const entry of [exp003, exp004, exp005]) assert.match(entry.error_tasks.find((task) => task.task_id === MAP_TASK).error, /SyntaxError: unterminated/)
  // The source says where in the first result file of exp003 the cut-off rest stands, and that it goes on to the line that saves the file.
  const firstResults = await readAtCommit('fa8e992fc01688803d696d7f1f977325f97191d7', 'batch-runner/results/exp003_GPT52Chat_baseline_runner_exec/exp003_GPT52Chat_baseline_runner_exec.json')
  const cutOff = firstResults.split('\n').slice(7090, 7099).join('\n')
  assert.match(cutOff, new RegExp(`^ +"task_id": "${MAP_TASK}"`))
  assert.match(cutOff, /"deliverable_text": ".*output_path\.write_text\(content/)
  const cutter = (await readAtCommit('83d206db875e5db1ead4c89de7f66d265a560108', 'batch-runner/core/subprocess_runner.py')).split('\n').slice(160, 177).join('\n')
  assert.match(cutter, /def _extract_code[\s\S]*```python\\s\*\\n\(\.\*\?\)```/)

  contains(text, `${exp006.summary.total_tasks}개 중 ${won(exp006)}개가 성공했지만(${exp006.summary.success_rate_pct}%)`)
  contains(text, `실패가 ${failedWith(exp006, scoreInCode).length}개 남았습니다`)
  assert.equal(failedWith(exp007, /CONFIDENCE/).length, 0)
  contains(text, `이 실패가 없었고, ${won(exp007)}개가 성공했습니다`)

  const words = await Promise.all([
    'exp003_GPT52Chat_baseline_runner_exec', 'exp004_GPT52Chat_elicit_runner_exec', 'exp005_GPT52Chat_elicit_v2_runner_exec',
    'exp008_GPT52Chat_resume2_elicit_v2', 'exp009_GPT52Chat_lightweight_suffix_elicit',
  ].map(suffixWords))
  contains(text, `짧은 지시문은 영어 ${words[0]}단어입니다`)
  contains(text, `${words[1]}단어라 여덟 배쯤 깁니다`)
  assert.equal(Math.round(words[1] / words[0]), 8)
  contains(text, `${words[3]}단어 지시문을 쓴 exp008에서는 ${won(exp008)}개가, ${words[4]}단어로 줄인 exp009에서는 ${won(exp009)}개가 성공했습니다`)
  assert.deepEqual(Object.values(korean.prompt.instructions).map((instruction) => instruction.mobileMode), words.slice(0, 3).map((count) => `${count}단어`))

  const exp006Tokens = parse(await readSource('batch-runner/experiments/exp006_GPT52Chat_token16k_lite_elicit.yaml')).execution.tokens.code_generation
  contains(text, `4,000토큰에서 ${exp006Tokens.toLocaleString('en-US')}토큰으로`)
  assert.equal(Math.round(exp006Tokens / 4000), 4)
  contains(text, '답의 길이도 네 배로')

  // exp003 is the graded one of the three, and this is its published grade.
  const [grades, { OFFICIAL_GRADE_IDS }] = await Promise.all([
    readSource('public/generated/grades-index.json').then(JSON.parse),
    import(new URL('../../src/lib/officialExperimentScope.js', import.meta.url)),
  ])
  const official = grades.find((grade) => OFFICIAL_GRADE_IDS.has(grade.id) && grade.id.startsWith('exp003_'))
  contains(text, `이 실험은 ${exp003.summary.total_tasks}개 중 ${won(exp003)}개가 성공했지만(${exp003.summary.success_rate_pct}%), ${official.summary.graded_tasks}개 과제 전체의 평균 점수는 ${official.summary.avg_score_pct}%입니다`)
  // The tasks that stopped on an error are in that average, each as a zero.
  const { tasks: gradedTasks } = JSON.parse(await readSource(`data/grades/${official.id}.json`))
  const zeros = gradedTasks.filter((task) => failedIds(exp003).has(task.task_id) && task.pct === 0)
  assert.equal(zeros.length, exp003.error_tasks.length)
  contains(text, `실패한 ${zeros.length}개가 0점으로 들어 있고`)
  // So are those that had succeeded, but whose files the grading program took for the wrong kind: no judge ever saw them.
  const unread = gradedTasks.filter((task) => !failedIds(exp003).has(task.task_id) && task.judge_call_count === 0)
  assert.ok(unread.every((task) => task.pct === 0 && task.selection_status === 'wrong_format_primary'))
  contains(text, `찾던 종류의 파일이 없어서 채점하지 못한 ${unread.length}개도 0점으로 들어 있습니다`)
  const rows = official.tasks.filter((task) => task.reached_judge)
  assert.equal(rows.length, official.summary.graded_tasks - zeros.length - unread.length)
  assert.ok(note.evidence.find((source) => source.id === 'exp003-grade').detail.includes(`실제로 채점한 과제는 ${rows.length}개이고, 나머지 ${zeros.length + unread.length}개는 0점으로`))
  // The confidence number stands in the answers of most tasks, not of all.
  const { results } = JSON.parse(await readAtCommit('6fc3554ac7c72dae27db8f227d5d2f996aa66efb', 'batch-runner/results/exp004_GPT52Chat_elicit_runner_exec/exp004_GPT52Chat_elicit_runner_exec.json'))
  const withNumber = results.filter((task) => /CONFIDENCE\s*\[\d{1,3}\]/.test(task.deliverable_text ?? ''))
  assert.ok(note.evidence.find((source) => source.id === 'exp004-first-answers').detail.startsWith(`과제 ${results.length}개 중 ${withNumber.length}개에는`))
  assert.ok(!grades.some((grade) => /^exp00[45]_/.test(grade.id)), 'a second run of the three has a grade now')
})

test('numbers typed into the sandbox note match the runs it compares', async () => {
  const { article, report } = await loadProse()
  const note = article('why-build-a-sandbox')
  const text = visibleStrings(note).join('\n')
  const [exp004, exp008, exp010, exp011, exp012, exp026, exp027] = ['exp004', 'exp008', 'exp010', 'exp011', 'exp012', 'exp026', 'exp027'].map(report)
  const seconds = (entry) => Number((entry.summary.avg_latency_ms / 1000).toFixed(1))
  // The pass mark is 5. A task that stopped on an error has no score to count.
  const scored = (entry, keep) => Object.entries(entry.task_qa).filter(([id, score]) => !failedIds(entry).has(id) && keep(score)).map(([id]) => id)
  const passed = (entry) => scored(entry, (score) => score >= 5)
  const belowBar = (entry) => scored(entry, (score) => score < 5)

  contains(text, `없어서 ${failedWith(exp004, /No such file or directory: '(?:libreoffice|soffice)'/).length}개 과제가 멈췄습니다`)

  const wrongColumn = failedWith(exp008, /KeyError/)
  contains(text, `exp008에서는 ${exp008.summary.total_tasks}개 중 ${exp008.summary.success_count}개가 성공했습니다(${exp008.summary.success_rate_pct}%)`)
  contains(text, `끝내 실패한 ${exp008.error_tasks.length}개 가운데 ${wrongColumn.length}개는`)
  contains(text, `${exp010.summary.success_count}개가 성공해 ${exp010.summary.success_count - exp008.summary.success_count}개 늘었습니다(${exp010.summary.success_rate_pct}%)`)
  contains(text, `평균 ${seconds(exp008)}초에서 ${seconds(exp010)}초로`)
  contains(text, `실패한 ${wrongColumn.length}개 가운데 ${wrongColumn.filter((id) => !failedIds(exp010).has(id)).length}개가 여기서는 성공했으니`)
  // March counted a result the model scored below 5 as a success. Counted the later way, the order turns round.
  contains(text, `5점 이상을 준 것만 세면 exp008이 ${passed(exp008).length}개, exp010이 ${passed(exp010).length}개로 순서가 뒤집힙니다`)
  assert.ok(passed(exp008).length > passed(exp010).length && exp008.summary.success_count < exp010.summary.success_count)
  contains(text, `성공은 ${exp011.summary.success_count}개로 exp008보다 ${exp008.summary.success_count - exp011.summary.success_count}개 적었습니다`)
  const media = exp011.sector_breakdown.find((sector) => sector.sector === 'Information')
  assert.equal(media.success, media.total)
  contains(text, `과제 ${exp012.summary.total_tasks}개만 돌려 ${exp012.summary.success_count}개가 성공했는데, 듣는 모델이 없던 exp011에서는 같은 ${media.total}개가 모두 성공했습니다`)
  // Four of the 25 have sound to hear, and the one that failed is not among them.
  const { tasks: catalog } = JSON.parse(await readSource('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'))
  const withSound = catalog.filter((task) => task.sector === 'Information' && task.reference_file_extensions.some((extension) => /^\.(?:wav|mp3|aif|aiff|m4a|flac)$/i.test(extension)))
  assert.equal(exp012.error_tasks.length, 1)
  assert.ok(!withSound.some((task) => failedIds(exp012).has(task.task_id)))
  contains(text, `소리 파일이 딸린 과제는 ${withSound.length}개뿐이고 실패한 ${exp012.error_tasks.length}개에는 소리 파일이 없어서, 소리를 들려준 것이 도움이 됐는지는 알 수 없습니다`)

  // exp026 counts a result the model scored below 5 as a failure.
  const { summary } = exp026
  contains(text, `샌드박스에서 돌려 ${summary.success_count}개가 성공했습니다(exp026, ${summary.success_rate_pct}%)`)
  contains(text, `다시 돌린 과제가 적어도 ${summary.retried_count}개입니다`)
  contains(text, `${summary.total_tasks - summary.success_count}개는 실행 오류가 ${summary.error_count}개, 자체 점검에서 떨어진 것이 ${belowBar(exp026).length}개입니다`)
  assert.equal(summary.success_count + summary.error_count + belowBar(exp026).length, summary.total_tasks)
  contains(text, `3월의 ${exp008.summary.success_rate_pct}%보다 낮지만`)
  contains(text, `점검에서 떨어진 ${belowBar(exp026).length}개도 성공으로 셌을 것입니다`)
  const unclosed = exp026.error_tasks.filter((task) => /SyntaxError: unterminated/.test(task.error))
  assert.ok(unclosed.every((task) => task.occupation === 'Software Developers'))
  contains(text, `실행 오류 ${exp026.error_tasks.length}개 가운데 ${unclosed.length}개는 소프트웨어 개발 과제에서`)

  // The same fifty tasks, with the sandbox (exp026) and without it (exp027).
  const [config, sandboxConfig] = await Promise.all([
    'exp027_GPT54_default_subprocess_bridge50', 'exp026_sandbox_skills_multimodal',
  ].map(async (file) => parse(await readSource(`batch-runner/experiments/${file}.yaml`))))
  const fifty = new Set(config.data.filter.task_ids)
  const inFifty = (ids) => ids.filter((id) => fifty.has(id)).length
  assert.equal(fifty.size, exp027.summary.total_tasks)
  contains(note.thesis, `같은 ${fifty.size}개 과제가 샌드박스 없이는 ${exp027.summary.success_count}개, 샌드박스에서는 ${inFifty(passed(exp026))}개 성공했습니다`)
  contains(text, `샌드박스 쪽이 ${inFifty(passed(exp026)) - exp027.summary.success_count}개 더 성공했고`)
  // "줄어든 것은 실행 오류였습니다": as many failed the self-check in the sandbox as without it.
  contains(text, '줄어든 것은 실행 오류였습니다')
  assert.equal(belowBar(exp027).length, inFifty(belowBar(exp026)))
  assert.ok(inFifty([...failedIds(exp026)]) < exp027.error_tasks.length)
  const { group_a_non_success_union: failedBefore, group_b_media_controls: mediaControls, group_c_general_controls: otherControls } = config.selection
  contains(text, `성공하지 못한 ${failedBefore}개에, 두 번 다 성공한 ${mediaControls + otherControls}개를 더해 골랐습니다`)
  // "두 번까지" is true of exp027 alone. exp026 was handed from run to run, and every run counts its
  // rounds from 1 again, so its failed tasks went round more often and 105 is only the number marked.
  assert.equal(config.execution.resume_max_rounds, 2)
  assert.equal(sandboxConfig.execution.relay_max_runs, 10)
  const rerunCode = await readAtCommit('8d5631bd4a0497ecf15c4d7cf2aabad69206fb86', 'batch-runner/step2_run_inference.py')
  assert.match(rerunCode, /for round_num in range\(1, resume_max_rounds \+ 1\):/)
  assert.match(rerunCode, /result = _run_task_with_qa\(task\)\n\s+progress\["results"\]\.append\(result\)/)
  contains(text, '다시 돌린 횟수도 exp026이 더 많아서')
  assert.equal(config.condition_a.model.reasoning_effort, null)

  const [paired, trial, spec] = await Promise.all([
    readSource('tasks/0714_tuesday/EXP026_EXP027_PAIRED_ANALYSIS.md'),
    readSource('tasks/0701_wednesday/sandbox_ab_smoke_pr57.md'),
    readSource('docs/experiments/EXP030-032_SPECIFICATION.md'),
  ])
  // Not the all-task averages: exp027 often stopped early on an error, which makes it look faster than it was.
  assert.match(paired, /On the 19 tasks successful in both runs, mean latency changed from 84\.78s to\s+65\.72s/)
  contains(text, '둘 다 성공한 19개 과제에 평균 84.8초가 걸려, 65.7초인 샌드박스 없는 쪽보다 느렸습니다')
  const video = sandboxConfig.condition_a.preprocessors.find((step) => step.type === 'video_analyzer')
  assert.equal(video.model.deployment, 'gpt-5.4')
  // Our program picks the stills out of the film. The model only looks at them.
  contains(text, `우리 프로그램이 영상마다 장면 ${video.frames_per_video}장을 뽑고, GPT-5.4가 그 장면을 먼저 봅니다`)
  contains(text, `5GB에서 ${sandboxConfig.execution.sandbox.memory_gb}GB로`)
  assert.match(trial, /Round 0 OOM \(exit 137, 5 GB container limit\)/)
  assert.match(trial, /\*\*Video preprocessor was skipped in both rounds of B\.\*\*/)
  assert.match(spec, /^\*\*Status\*\*: Advance check ran 2026-09-01 .* the third run place produced no result$/m)
  // The limits stay in the note.
  for (const limit of [
    '3월과 7월의 성공률은 바로 비교할 수 없고', '어느 쪽도 결과물이 좋다는 뜻은 아닙니다', '4개 차이는 우연일 수도 있습니다',
    '샌드박스 덕분이라고 잘라 말할 수는 없습니다', '220개 전체에서도 같은 차이가 난다고 볼 수 없습니다', '무엇이 도움이 됐는지도 알 수 없습니다',
    '우연이 얼마나 섞였는지도 모릅니다', '결과물의 질도 아직 모릅니다', '도움이 되는지는 이 시험으로 알 수 없습니다', '아직 답이 없습니다', '5점에 못 미쳤고',
    '우리 서버에서도 사정은 비슷했습니다', '중간에 자른 것으로 보입니다', '같은 오류가 또 날 수 있습니다',
  ]) contains(text, limit)

  // The three tasks Azure saved from a wrong column, by their own scores there.
  const saved = wrongColumn.filter((id) => !failedIds(exp010).has(id)).map((id) => exp010.task_qa[id]).sort((a, b) => b - a)
  contains(text, `그 ${saved.length}개도 자체 점검에서는 ${saved.map((score) => `${score}점`).join(', ')}으로 5점에 못 미쳤고`)
  // They succeeded on our own server too, the next day.
  assert.ok(wrongColumn.filter((id) => !failedIds(exp010).has(id)).every((id) => !failedIds(exp011).has(id)))
  contains(text, '하루 뒤 우리 서버에서 돌린 exp011에서도 모두 성공했습니다')
  // In Azure a task was a success whatever had happened on the way: some have no file at all.
  const tableOf = async (entry) => [...(await readSource(`batch-runner/results/${entry.meta.experiment_id}/report/report.md`)).matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|[^|]*\|[^|]*\| \S+ (\w+) \| \S+ \| (\d+) \|/gm)].map(([, id, status, files]) => ({ id, status, files: Number(files) }))
  const withoutFile = (await tableOf(exp010)).filter((row) => row.status === 'success' && row.files === 0)
  contains(text, `성공한 ${exp010.summary.success_count}개 가운데 ${withoutFile.length}개는 결과 파일이 하나도 없는데, 우리 프로그램이 파일을 꼭 요구하지 않는 과제라서 성공으로 남았습니다`)
  assert.ok(withoutFile.every((row) => catalog.find((task) => task.task_id.startsWith(row.id)).deliverable_file_extensions.length === 0))
  // And one of the failures on our server was a code that our own program had cut.
  const cutShort = failedWith(exp008, /SyntaxError: unterminated/)
  contains(text, `우리 서버에서 실패한 ${exp008.error_tasks.length}개 가운데 ${cutShort.length}개는`)
  assert.ok(cutShort.every((id) => id.startsWith('854f3814')))
  // The internet: which tasks need it is written down for the chart, and its test looks every one up. The guidance of our server said not to use it.
  const { internet } = parse(await readSource('data/notes/charts/why-build-a-sandbox.yaml'))
  const needed = Object.keys(internet.value)
  const [inMay, inJuly] = await Promise.all([report('exp025'), exp027].map(tableOf))
  const failedTwice = needed.filter((task) => [inMay, inJuly].every((rows) => rows.find((row) => row.id === task).status !== 'success'))
  contains(text, `이런 과제 ${needed.length}개 가운데 ${failedTwice.length}개는 서버에서도 두 번 다 실패했습니다`)
  const guidance = 'batch-runner/prompts/subprocess_occupation_codegen.yaml'
  const inGuidance = note.evidence.find((source) => source.id === 'server-guidance')
  const [, commit] = inGuidance.href.match(/blob\/([0-9a-f]{40})\//)
  const line = (await readAtCommit(commit, guidance)).split('\n')[40]
  assert.match(line, /Do NOT use any external APIs or network requests/)
  assert.ok(inGuidance.detail.includes('Do NOT use any external APIs or network requests') && inGuidance.href.endsWith('#L41'))
  assert.equal(await readAtCommit('2a33c998', guidance), await readAtCommit(commit, guidance), 'exp027 had another guidance')
  // Our program still takes the code out of an answer the way it did for exp026.
  const taking = (source) => source.slice(source.indexOf('def extract_code('), source.indexOf('\n\n\n', source.indexOf('def extract_code(')))
  const [then, now] = await Promise.all([readAtCommit('8d5631bd4a0497ecf15c4d7cf2aabad69206fb86', 'batch-runner/core/subprocess_runner.py'), readSource('batch-runner/core/subprocess_runner.py')])
  assert.ok(taking(now).length > 400)
  assert.equal(taking(now), taking(then), 'the code is taken out of an answer in another way now: the note says that it is not')
  // The check of the syntax came the day after the last run this note compares. It is in both runners, and the second try only in the sandbox, which had it before.
  const syntaxCheck = 'aa6c35c985c3bdb11cf98f4e0c4a4747968d9f8c'
  contains(text, '오류를 알려 주고 한 번 고쳐 쓰게 했지만 이 3개는 그래도 멈췄습니다. exp026이 끝난 뒤인 7월 15일부터는 샌드박스가 코드를 돌리기 전에 문법부터 검사합니다')
  assert.match(await readAtCommit('8d5631bd4a0497ecf15c4d7cf2aabad69206fb86', 'batch-runner/core/sandbox_runner.py'), /if not result\.get\("success"\):[\s\S]*?blocking\.insert\(0, f"execution_failed: \{tail\}"\)[\s\S]*?reflection_for_next = self\._build_reflection\(/)
  assert.ok(note.evidence.find((source) => source.id === 'syntax-check').href.endsWith(syntaxCheck))
  const { stdout: day } = await execFileAsync('git', ['show', '-s', '--format=%cI', syntaxCheck], { cwd: fileURLToPath(new URL('../..', import.meta.url)) })
  assert.match(day, /^2026-07-15T.*\+09:00/)
  for (const entry of [exp026, exp027]) assert.ok(Date.parse(entry.generated_at) < Date.parse(day.trim()), entry.short_id)
  const [sandboxThen, launcher] = await Promise.all(['sandbox_runner', 'subprocess_runner'].map((file) => readAtCommit(syntaxCheck, `batch-runner/core/${file}.py`)))
  assert.match(launcher, /compile\(source, "solution\.py", "exec"[\s\S]*except SyntaxError[\s\S]*raise[\s\S]*runpy\.run_path\(/)
  assert.match(sandboxThen, /"syntax_preflight_failed: "\s+f"\{preflight\.get\('error_type', 'SyntaxError'\)\} at \{location\}"/)
  assert.match(sandboxThen, /self\.repair_cfg = \{"enabled": True, "max_attempts": 1/)
  assert.equal(sandboxConfig.execution.sandbox.repair.max_attempts, 1)
})

const REPORT_COMMITS = {
  // The code each kept report was made with: the parent of the commit that added the report.
  exp013: 'd0b0103ae2db94f91501240403876e32626a90ed',
  exp014: 'f7f82e3db2b5e1f92cafecc82ef2ba9e6e56a682',
  exp017: '2177934df8dad742bc0c60d1b3bd2876d739cc06',
  exp018: '35c5154f6ad38742bc9cca60735c13c07f87b4f9',
  exp019: '35c5154f6ad38742bc9cca60735c13c07f87b4f9',
  exp020: 'fe198505b54f8267c1d3c579382c4d2fe7eb675d',
  exp021: '2177934df8dad742bc0c60d1b3bd2876d739cc06',
  exp022: '35c5154f6ad38742bc9cca60735c13c07f87b4f9',
  exp023: '35c5154f6ad38742bc9cca60735c13c07f87b4f9',
  exp024: 'f7f82e3db2b5e1f92cafecc82ef2ba9e6e56a682',
  exp025: '6e0001503ad4f3760c007dc1981d3bdc53dd785d',
  exp026: '8d5631bd4a0497ecf15c4d7cf2aabad69206fb86',
}

test('the reasoning setting reached no model from exp013 to exp026, as the list and the timeline say', async () => {
  const { experimentGroups, timelineEvents, report, korean } = await loadProse()
  const experiments = await readdir(new URL('../../batch-runner/experiments', import.meta.url))
  const results = await readdir(new URL('../../batch-runner/results', import.meta.url))
  const prepare = 'batch-runner/step1_prepare_tasks.py'
  const infer = 'batch-runner/step2_run_inference.py'

  // Step 1 wrote the file Step 2 reads, and left the value out. So a setting of "high" was never sent.
  for (const commit of new Set(Object.values(REPORT_COMMITS))) {
    const [step1, step2] = await Promise.all([readAtCommit(commit, prepare), readAtCommit(commit, infer)])
    assert.match(step1, /"deployment": cond\.model\.deployment/)
    assert.doesNotMatch(step1, /reasoning_effort/, `${commit}: Step 1 kept the setting`)
    assert.match(step2, /reasoning_effort = condition\.get\("model", \{\}\)\.get\("reasoning_effort"\)/)
    assert.match(step2, /step1_tasks_prepared\.json/)
  }
  const [before, after] = await Promise.all([
    readAtCommit('4306fa55d5df32314c449e89243638c24e1d686a^', prepare),
    readAtCommit('4306fa55d5df32314c449e89243638c24e1d686a', prepare),
  ])
  assert.doesNotMatch(before, /reasoning_effort/)
  assert.match(after, /"reasoning_effort": cond\.model\.reasoning_effort/)

  const planned = Array.from({ length: 12 }, (_, index) => `exp${String(13 + index).padStart(3, '0')}`)
  const efforts = await Promise.all(planned.map(async (id) => {
    const file = experiments.find((name) => name.startsWith(`${id}_`))
    return String(parse(await readSource(`batch-runner/experiments/${file}`)).condition_a.model.reasoning_effort ?? 'none')
  }))
  assert.deepEqual(efforts, [...Array(3)].flatMap(() => ['high', 'medium', 'low', 'none']))
  const kept = planned.filter((id) => results.some((name) => name.startsWith(`${id}_`)))
  assert.deepEqual(planned.filter((id) => !kept.includes(id)), ['exp015', 'exp016'])
  assert.deepEqual(Object.keys(REPORT_COMMITS), [...kept, 'exp025', 'exp026'])

  const group = experimentGroups.find((entry) => entry.id === 'reasoning-effort')
  assert.equal(group.state, 'open')
  assert.match(group.finding, /이 실험들로는 알 수 없습니다/)
  // Only the runs that left results were checked, so the page counts those and names the other two.
  contains(group.finding, `그 설정이 모델에 전달되지 않아 결과가 남은 ${kept.length}개가 모두 기본값으로 돌았습니다`)
  contains(group.caveat, '나머지 exp015와 exp016은 결과가 남아 있지 않습니다')
  const plan = timelineEvents.find((entry) => entry.date === '2026-03-24')
  contains(plan.title, `실험 ${planned.length}개를 계획`)
  contains(plan.description, `결과가 남은 것은 ${kept.length}개인데`)
  assert.match(plan.description, /전달되지 않았다는 것을 7월 14일에야 알았습니다[\s\S]*알 수 없습니다/)
  const fix = timelineEvents.find((entry) => entry.title.includes('전달되지 않던 문제를 고침'))
  assert.equal(fix.date, '2026-07-14')
  contains(fix.description, `결과가 남은 실험 ${Object.keys(REPORT_COMMITS).length}개를 돌린 프로그램을 하나씩 확인해 보니 모두 그랬습니다`)
  // The two runs the repository itself corrected in July.
  assert.match(await readSource('tasks/0714_tuesday/EXP027_SUBPROCESS_BRIDGE50.md'), /omitted that field from the\s+prepared condition/)

  // Four runs under one condition: how far a success rate moves by itself.
  const rates = ['exp017', 'exp018', 'exp019', 'exp020'].map((id) => report(id).summary.success_rate_pct).sort((a, b) => a - b)
  contains(korean.list.readingNotes.map((note) => note.meaning).join('\n'), `같은 조건으로 네 번 돌렸을 때도 성공률이 ${rates[0]}%에서 ${rates.at(-1)}%까지 달랐으니`)
})

test('numbers typed into the note cards, the question list and the timeline match the reports', async () => {
  const { article, noteCards, journalArticles, experimentGroups, timelineEvents, report } = await loadProse()
  const group = (id) => {
    const found = experimentGroups.find((entry) => entry.id === id)
    return `${found.question}\n${found.finding}\n${found.caveat}`
  }
  const event = (date) => {
    const found = timelineEvents.filter((entry) => entry.date === date)
    return found.map((entry) => `${entry.title}\n${entry.description}`).join('\n')
  }
  const rate = (id) => report(id).summary.success_rate_pct
  const count = (id) => report(id).summary.success_count
  const failures = (id) => report(id).summary.total_tasks - count(id)
  const passed = (id) => Object.entries(report(id).task_qa).filter(([task, score]) => score >= 5 && !failedIds(report(id)).has(task)).length
  const media = (id) => report(id).sector_breakdown.find((sector) => sector.sector === 'Information')

  // One short question, one short answer, one short limit.
  assert.deepEqual(Object.keys(noteCards).sort(), journalArticles.map((entry) => entry.slug).sort())
  const sentences = (text) => text.match(/[다까]\.(?=\s|$)/g)?.length ?? 0
  for (const [slug, card] of Object.entries(noteCards)) {
    assert.ok(sentences(card.answer) <= 2, `${slug}: the answer is at most two sentences`)
    assert.equal(sentences(card.limit), 1, `${slug}: the limit is one sentence`)
  }
  for (const entry of experimentGroups) {
    assert.match(entry.question, /\?$/)
    assert.ok(sentences(entry.finding) <= 2 && sentences(entry.caveat) <= 2, entry.id)
  }

  // exp003 has a grade, so "not measured" would be wrong of all three. It is true of the long instruction.
  for (const text of [noteCards['when-more-prompt-is-less'].limit, group('prompt-strategy'), article('when-more-prompt-is-less').thesis]) {
    contains(text, '긴 지시문으로 만든 결과물은 따로 채점하지 않아서, 더 좋아졌는지는 모릅니다')
  }
  contains(noteCards['when-more-prompt-is-less'].answer, `${failures('exp003')}개에서 ${failures('exp004')}개로`)
  contains(noteCards['honest-pipeline-lower-score'].answer, `${count('exp013')}개에서 ${count('exp025')}개로`)
  contains(noteCards['360-minute-experiment'].limit, `5월 실험의 ${failures('exp025')}개, 7월 실험의 ${failures('exp026')}개는`)
  const [, sameTasks, withoutSandbox, insideSandbox] = article('why-build-a-sandbox').thesis.match(/같은 (\d+)개 과제가 샌드박스 없이는 (\d+)개, 샌드박스에서는 (\d+)개/)
  contains(noteCards['why-build-a-sandbox'].answer, `같은 과제 ${sameTasks}개를 돌려 보니 직접 만든 작업 공간에서는 ${insideSandbox}개, 그 공간 없이는 ${withoutSandbox}개가 성공했습니다`)

  contains(group('prompt-strategy'), `${count('exp003')}개에서 ${count('exp004')}개로`)
  contains(group('subprocess-reliability'), `${['exp006', 'exp007', 'exp008'].map((id) => `${failures(id)}개`).join(', ')}로 줄어 exp008에서는 220개 중 ${count('exp008')}개, ${rate('exp008')}%가 성공했습니다`)
  contains(group('subprocess-reliability'), `exp009에서는 ${failures('exp009')}개로 다시 늘었습니다`)
  contains(group('execution-mode'), `${rate('exp010')}%로, 우리 서버의 ${rate('exp008')}%보다 ${(rate('exp010') - rate('exp008')).toFixed(1)}%포인트`)
  contains(group('execution-mode'), `${((report('exp010').summary.avg_latency_ms - report('exp008').summary.avg_latency_ms) / 1000).toFixed(1)}초쯤`)
  contains(group('execution-mode'), `우리 서버가 ${passed('exp008')}개, Azure 환경이 ${passed('exp010')}개로 뒤집힙니다`)
  contains(group('domain-perception'), `과제 ${media('exp026').total}개에서 성공은 ${['exp011', 'exp012', 'exp026'].map((id) => `${media(id).success}개`).join(', ')}로`)
  const { tasks } = JSON.parse(await readSource('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'))
  const withSound = tasks.filter((task) => task.sector === 'Information' && task.reference_file_extensions.some((extension) => /^\.(?:wav|mp3|aif|aiff|m4a|flac)$/i.test(extension)))
  contains(group('domain-perception'), `소리 파일이 딸린 과제도 ${withSound.length}개뿐이었습니다`)
  contains(noteCards['from-audio-to-multimodal-sandbox'].limit, `소리 파일이 딸린 과제가 ${withSound.length}개뿐이고`)
  // These four may not claim an effect: the comparison moved more than one thing, or nothing at all.
  for (const id of ['execution-mode', 'domain-perception', 'integrity-boundary', 'sandbox-transition']) {
    assert.notEqual(experimentGroups.find((entry) => entry.id === id).state, 'finding', id)
  }
  // March kept these as successes; from May a score under 5 is a failure. The exp013/exp025 note says the same.
  contains(group('integrity-boundary'), `${rate('exp013')}%에서 ${rate('exp025')}%로`)
  contains(group('integrity-boundary'), `3월의 성공 ${count('exp013')}개에는 모델이 스스로 5점 미만을 줘서 5월부터는 성공으로 세지 않는 과제가 ${count('exp013') - passed('exp013')}개`)
  contains(article('honest-pipeline-lower-score').thesis, `3월의 "성공" ${count('exp013')}개에는 자체 점검에서 기준 점수에 못 미친 과제가 ${count('exp013') - passed('exp013')}개`)
  contains(group('sandbox-transition'), article('why-build-a-sandbox').thesis.split('. ')[0])
  contains(group('sandbox-transition'), `적어도 ${report('exp026').summary.retried_count}개를 다시 돌려야 했고, 결과물은 따로 채점하지 않았습니다`)
  // The models of the reasoning runs, by the names their reports use.
  const familyNames = ['exp013', 'exp017', 'exp021'].map((id) => report(id).meta.model.replace(/^gpt/, 'GPT'))
  for (const text of [group('reasoning-effort'), event('2026-03-24')]) contains(text, `${familyNames.join(', ')}마다`)

  contains(event('2026-02-25'), `긴 지시문(exp004)의 성공이 짧은 지시문(exp003)보다 ${count('exp003') - count('exp004')}개 적었습니다`)
  const seconds = (id) => (report(id).summary.avg_latency_ms / 1000).toFixed(1)
  contains(event('2026-03-05'), `exp008이 평균 ${seconds('exp008')}초, exp010이 ${seconds('exp010')}초`)
  contains(event('2026-03-05'), `exp010이 220개 중 ${count('exp010')}개로 ${count('exp010') - count('exp008')}개 더 많았지만`)
  // Until May every kept run was a GPT model, so the Anthropic fault changed no number here.
  const index = JSON.parse(await readSource('public/generated/reports-index.json'))
  assert.ok(index.reports.filter((entry) => entry.meta.date < '2026-05-17').every((entry) => entry.meta.model.startsWith('gpt-')))
  // Handing a run over dates from March 5. What May added is the clock while failed tasks are run again.
  contains(event('2026-05-18'), '다음 실행에 넘기는 기능은 3월 5일부터 있었지만')
  const handOver = await execFileAsync('git', ['show', '-s', '--format=%cs', 'b78c857f8c66e0fc2e5babe869ab6be75b5baea4'], { cwd: fileURLToPath(new URL('../..', import.meta.url)) })
  assert.equal(handOver.stdout.trim(), '2026-03-05')
  contains(event('2026-05-20'), `${rate('exp013')}%에서 ${rate('exp025')}%로`)

  // The round numbers start again in every run, so they do not say how often a task was run. The page may not use them.
  const { summary } = report('exp026')
  const scoredTooLow = Object.values(report('exp026').task_qa).filter((score) => score < 5).length
  const finished = event('2026-07-13')
  contains(finished, `220개 중 ${summary.success_count}개, ${summary.success_rate_pct}%가 성공`)
  contains(finished, `다시 돌린 과제는 적어도 ${summary.retried_count}개입니다`)
  assert.equal(failures('exp026') - summary.error_count, scoredTooLow)
  contains(finished, `끝내 성공하지 못한 ${failures('exp026')}개 가운데 ${summary.error_count}개는 실행 오류이고 ${scoredTooLow}개는`)
  contains(finished, `이 점수의 평균은 ${summary.avg_qa_score}점`)
  const fifty = article('why-build-a-sandbox').thesis.match(/같은 (\d+)개 과제가 샌드박스 없이는 (\d+)개, 샌드박스에서는 (\d+)개/)
  contains(event('2026-07-14'), `같은 ${fifty[1]}개 과제에서 샌드박스를 쓴 exp026은 ${fifty[3]}개, 쓰지 않은 exp027은 ${fifty[2]}개가 성공했습니다`)

  const dates = timelineEvents.map((entry) => entry.date)
  assert.ok(dates.every((date) => /^2026-\d\d-\d\d$/.test(date)))
  assert.deepEqual(dates, [...dates].sort())
})

test('every page says the same about how often exp026 was rerun', async () => {
  const { journalArticles, noteCards, experimentGroups, timelineEvents, report } = await loadProse()
  // Everything the page adds to the articles: one file per note, and one for what the pages share.
  const [successWords, ...otherWords] = await Promise.all([
    'what-does-success-mean', 'when-more-prompt-is-less', '360-minute-experiment', 'honest-pipeline-lower-score',
    'from-audio-to-multimodal-sandbox', 'why-build-a-sandbox', 'shared',
  ].map((name) => readSource(`src/notes/ko/${name}.ts`)))
  const { retried_count: marked } = report('exp026').summary
  const texts = [
    JSON.stringify(journalArticles), JSON.stringify(noteCards), JSON.stringify(experimentGroups), JSON.stringify(timelineEvents), successWords, ...otherWords,
  ]
  for (const text of texts) {
    // Not a count of first failures, not a limit of two, and no split by round.
    assert.doesNotMatch(text, /105개를 두 번까지|처음 한 번에 성공하지 못한 105개|105개는 한 번에|(?:78|27)개가? (?:성공|남)/)
  }
  // Each time the number is given, the same sentence says it is a lower bound.
  const sentences = texts.flatMap((text) => text.split(/(?<=[다까]\.) |\\n|\n/)).filter((sentence) => sentence.includes(`${marked}개`))
  assert.equal(sentences.length, 4)
  for (const sentence of sentences) assert.match(sentence, new RegExp(`적어도 ${marked}개|표시는 ${marked}개에 있지만`), sentence)
  assert.match(successWords, /다시 돌린 과제가 적어도 \$\{report\.retriedCount\}개였고/)
  assert.match(successWords, /label: '다시 돌렸다고 표시된 과제', note: '실제로는 더 많음'/)
})

test('the shared words of the notes are true of the runs they describe', async () => {
  const { journalTerms, journalArticles, report } = await loadProse()
  const { tasks } = JSON.parse(await readSource('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'))
  const withReferences = tasks.filter((task) => task.reference_file_extensions.length > 0)
  contains(journalTerms.gdpval.meaning, `공개된 과제는 ${tasks.length}개이고, ${new Set(tasks.map((task) => task.sector)).size}개 산업의 ${new Set(tasks.map((task) => task.occupation)).size}개 직업에서 나왔습니다`)
  contains(journalTerms.gdpval.meaning, `${withReferences.length}개에는 참고 파일도 딸려 있습니다`)
  assert.ok(tasks.some((task) => task.deliverable_file_extensions.length === 0), 'every task asks for a file now, so "대부분" is too weak')

  // What counts as a success, and the day the rule changed. A file that never came was an error before and after.
  const { successRate } = journalTerms
  // No run looked at the kind of the file: a task that asks for a video counted with a text file too.
  contains(successRate.meaning, '코드가 오류 없이 끝나고 결과 파일이 하나라도 나오면 성공입니다')
  contains(successRate.meaning, '2026년 5월 17일에 규칙을 바꾼 뒤로는 자체 점검 점수도 10점 만점에 5점 이상이어야 합니다')
  contains(successRate.meaning, '결과물이 좋다는 뜻은 아닙니다')
  const infer = 'batch-runner/step2_run_inference.py'
  const [before, after] = await Promise.all([
    readAtCommit('4ba399f9f9528ab355b2c8fc6d703aa14b310414^', infer), readAtCommit('4ba399f9f9528ab355b2c8fc6d703aa14b310414', infer),
  ])
  for (const code of [before, after]) assert.match(code, /if needs_files and not deliverable_files:\s+return \{\s+"task_id": task_id,\s+"status": "error"/)
  assert.doesNotMatch(before, /best_result\["status"\] = "qa_failed"/)
  assert.match(after, /best_result\["status"\] = "qa_failed"/)
  assert.ok(Object.entries(report('exp013').task_qa).some(([, score]) => score < 5))

  // Every entry is printed somewhere, so none can go stale unread.
  const printed = new Set(journalArticles.flatMap((entry) => entry.background.terms))
  assert.deepEqual([...printed].sort(), Object.keys(journalTerms).sort())
})

test('the shared page parts are in Korean, name where they lead, and keep words whole', async () => {
  const { journalArticles, korean } = await loadProse()
  const [page, list, hero, helper] = await Promise.all([
    readSource('src/pages/JournalArticle.tsx'), readSource('src/pages/Journal.tsx'), readSource('src/components/notes/NoteHeroVisual.tsx'),
    readSource('src/components/notes/KeepTogether.tsx'),
  ])
  assert.doesNotMatch(`${page}\n${list}`, /title="[A-Za-z ]+"/)
  assert.match(page, /title=\{text\.page\.toNotes\}/)
  assert.equal(korean.page.toNotes, '글 목록으로 돌아가기')
  assert.equal(korean.page.toDashboard, '대시보드로 돌아가기')
  // A source leads back to a named place, not to "본문 01".
  assert.match(page, /registerBackrefs\(article\.thesisCitations, 'thesis', text\.page\.inShort\)/)
  assert.equal(korean.page.inShort, '요약')
  assert.match(page, /text\.page\.paragraphOf\(sectionName, paragraphIndex \+ 1\)/)
  assert.equal(korean.page.paragraphOf('02 결과', 1), '02 결과, 1번째 문단')
  assert.match(page, /text\.page\.addedTo\(sectionName\)/)
  assert.equal(korean.page.addedTo('04 한계'), '04 한계, 덧붙인 글')
  assert.equal(korean.page.backTo('02 결과, 1번째 문단', 'exp003 보고서'), '02 결과, 1번째 문단으로 돌아가기 (근거: exp003 보고서)')
  assert.equal(korean.page.backTo('04 한계, 덧붙인 글', 'exp001 설정 파일'), '04 한계, 덧붙인 글로 돌아가기 (근거: exp001 설정 파일)')
  assert.doesNotMatch(page, /본문 \{String\(/)
  // One form of date above every title, with the same words after it.
  assert.match(page, /\{text\.page\.ranIn\(article\.period\)\}/)
  assert.equal(korean.page.ranIn('2026년 2월'), '2026년 2월에 돌린 실험')
  for (const entry of journalArticles) assert.match(entry.period, /^2026년 \d+월(?:(?:~|과 )\d+월)?$/, entry.slug)
  // Line numbers wrap at a space, and words are not cut in two on a phone.
  assert.doesNotMatch(page, /break-all/)
  assert.match(page, /\[overflow-wrap:anywhere\]"><KeepTogether>\{source\.source\}/)
  assert.equal(hero.match(/<figcaption className="[^"]*text-pretty break-keep[^"]*">/g)?.length, 2)
  // Every paragraph of the five data boxes is printed by one component, so all of them wrap the same way.
  assert.match(functionSource(page, 'DataSource'), /paragraphs\.map\(\(paragraph, index\) => \(\s+<div key=\{index\} className="mt-3 text-pretty break-keep text-dash-text-muted">/)
  assert.equal((page.match(/<DataSource\n/g) ?? []).length, 5)
  // "95.9%가", "(Self-QA)에서", a model name, a date and a range of lines each stay on one line.
  const together = new RegExp(helper.match(/KEEP_TOGETHER = \/(.+)\/\n/)[1])
  assert.deepEqual('성공률 95.9%가 나왔고(84.8초)는 아닙니다'.split(together), ['성공률 ', '95.9%가', ' 나왔고(', '84.8초)는', ' 아닙니다'])
  assert.deepEqual('GPT-5.2-chat으로 돌리고 gpt-audio-1.5를'.split(together), ['', 'GPT-5.2-chat', '으로 돌리고 ', 'gpt-audio-1.5', '를'])
  assert.deepEqual('exp003.yaml · L47-L60, L99'.split(together), ['exp003.yaml · ', 'L47-L60', ', L99'])
  assert.deepEqual('이 파일은 2026-12-22 18:11 UTC에'.split(together), ['이 파일은 ', '2026-12-22', ' 18:11 UTC에'])
})

test('the notes this file covers speak to a reader who has never seen the project', async () => {
  const { article, noteCards, experimentGroups, timelineEvents } = await loadProse()
  const [list, hero, ...words] = await Promise.all([
    readSource('src/pages/Journal.tsx'),
    readSource('src/components/notes/NoteHeroVisual.tsx'),
    // Everything these two notes and the pages around them add to the articles: results, pictures, data box, messages, buttons.
    readSource('src/notes/ko/when-more-prompt-is-less.ts'),
    readSource('src/notes/ko/why-build-a-sandbox.ts'),
    readSource('src/notes/ko/shared.ts'),
  ])
  const everyString = (source) => {
    const strings = textIn(source)
    assert.ok(strings.filter((string) => /[가-힣]/.test(string)).length > 10, 'a part of the notes holds no Korean text, so it was not read')
    return strings.join('\n')
  }
  const prose = [
    ...PROSE_NOTES.flatMap((slug) => visibleStrings(article(slug))),
    ...Object.values(noteCards).flatMap((card) => [card.answer, card.limit]),
    ...experimentGroups.flatMap((entry) => [entry.question, entry.finding, entry.caveat]),
    ...timelineEvents.flatMap((entry) => [entry.title, entry.description]),
    ...words.map(everyString),
  ].join('\n')

  for (const jargon of [
    'GDPVal', '태스크', '완료율', '불변식', '표면', '경계', '계약', '세대', '실행 정체성', '병목', '관측', '배분', '인과 효과',
    'checked-in', 'snapshot', 'pinned', 'runner', 'relay', 'resume round', 'watchdog', 'step ceiling', 'job cap', 'hard stop',
    'headless', 'baseline', 'perception', 'fallback', 'full run', 'pilot', 'latency', 'Completion', '—', '!',
  ]) assert.equal(prose.includes(jargon), false, `the notes still say "${jargon}"`)

  assert.doesNotMatch(list, /Featured note|Question tracks|question tracks|All notes|published notes|timeline events|Chronological record|Back to dashboard|Independent experiments/)
  assert.doesNotMatch(hero, /FROM A PROCESS|A CONTROLLED WORKSPACE|BASELINE →|Docker sandbox|deps\?|cleanup\?/)
})

test('the list page says what this is, what is here and where to start before anything else', async () => {
  const { journalArticles, experimentGroups, timelineEvents, korean } = await loadProse()
  const [list, words] = await Promise.all([readSource('src/pages/Journal.tsx'), readSource('src/notes/ko/shared.ts')])
  const firstScreen = list.slice(list.indexOf('<section'), list.indexOf('<main'))
  const intro = korean.list.intro({ notes: journalArticles.length, questions: experimentGroups.length, events: timelineEvents.length }).join('\n')

  assert.match(firstScreen, /list\.intro\(\{ notes: articles\.length, questions: groups\.length, events: events\.length \}\)/)
  assert.match(intro, /OpenAI가 GDPval이라는 이름으로 공개한 것입니다/)
  assert.match(intro, /모델이 파일을 만드는 코드를 써 주면, 우리가 그 코드를 돌려 결과 파일을 얻습니다/)
  // 220 is the public part of GDPval, not all of it, so the page may not call GDPval "220 tasks".
  assert.doesNotMatch(words, /GDPval은[^.]*220/)
  contains(intro, `글 ${journalArticles.length}편, 질문 ${experimentGroups.length}개의 짧은 답, 날짜별 기록 ${timelineEvents.length}건`)
  assert.match(words, /글 \$\{counts\.notes\}편, 질문 \$\{counts\.questions\}개의 짧은 답, 날짜별 기록 \$\{counts\.events\}건/)
  assert.match(firstScreen, /to=\{linkTo\(`\/notes\/\$\{startHere\.slug\}`\)\}[\s\S]*\{list\.startHere\}[\s\S]*\{startHere\.title\}/)
  assert.equal(korean.list.startHere, '처음이라면 이 글부터')
  assert.deepEqual(journalArticles.filter((entry) => entry.featured).map((entry) => entry.slug), ['when-more-prompt-is-less'])
  // The colour of a dot is not the only sign of what an entry is.
  assert.deepEqual(korean.list.kinds, { experiment: '실험', incident: '문제', decision: '결정' })
  assert.match(list, /\{list\.kinds\[event\.kind\]\}/)
})
