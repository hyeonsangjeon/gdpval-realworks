import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { parse } from 'yaml'

const readSource = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

async function importTypeScriptModule(path) {
  const source = await readSource(path)
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2020 },
    reportDiagnostics: true,
  })
  assert.equal(result.diagnostics?.length ?? 0, 0)
  return import(`data:text/javascript;base64,${Buffer.from(result.outputText).toString('base64')}`)
}

/** `journal.ts` imports the note catalog, so it is bundled before it is loaded. */
async function importBundledModule(path) {
  const { build } = createRequire(import.meta.url)('esbuild')
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL(`../../${path}`, import.meta.url))],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node18',
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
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
  const [journal, catalog] = await Promise.all([
    readSource('src/data/journal.ts'),
    readSource('src/data/journalLinks.ts'),
  ])

  assert.match(catalog, /'when-more-prompt-is-less':[\s\S]*relatedExperiments: \['exp003', 'exp004', 'exp005'\]/)
  assert.match(journal, /articleSlug: 'when-more-prompt-is-less'/)
  assert.match(journal, /articleSlugs: \['when-more-prompt-is-less', 'why-build-a-sandbox'\]/)
  assert.match(journal, /benchmark: \{ kind: 'prompt-complexity' \}/)
  assert.match(journal, /benchmarkNarrative: 'prompt-complexity-results'/)
  assert.doesNotMatch(journal, /\{ label: 'exp003 Baseline', primary:/)
  assert.match(journal, /Elicit은 다른 모델이나 서비스의 이름이 아니라, GDPval 논문의 긴 지시문을 붙였다는 표시입니다/)
  assert.match(journal, /https:\/\/arxiv\.org\/pdf\/2510\.04374#page=37/)
})

test('prompt-complexity hero reflects the source five-step design', async () => {
  const [hero, benchmark] = await Promise.all([
    readSource('src/components/notes/NoteHeroVisual.tsx'),
    readSource('src/lib/promptComplexityBenchmark.ts'),
  ])
  const promptSummary = hero.slice(
    hero.indexOf("if (variant === 'prompt-complexity')"),
    hero.indexOf("if (variant === 'runtime')"),
  )

  assert.match(benchmark, /mode: '883단어 · 다섯 단계 점검'/)
  assert.match(benchmark, /'2 · 이미지를 보고 확인하기'/)
  assert.match(benchmark, /mode: '848단어 · 두 번째 단계만 고침'/)
  assert.match(benchmark, /'2 · 이미지를 프로그램으로 검사하기'/)
  assert.match(hero, /promptBenchmark\.map/)
  assert.match(hero, /getExperimentHref\(row\.shortId\)/)
  assert.match(promptSummary, /aria-label="지시문별 실험 결과 화면"/)
  assert.doesNotMatch(promptSummary, /role="img"/)
  assert.doesNotMatch(hero, /success: '211 \/ 220'|\['Baseline', '기본 계약', '95\.9%'/)
  assert.doesNotMatch(hero, /checks: [367]/)
  assert.doesNotMatch(hero, /MORE CHECKS · FEWER FINISHES/)
})

test('journal article resolves visuals from reports and links to source details', async () => {
  const [article, reportsHook] = await Promise.all([
    readSource('src/pages/JournalArticle.tsx'),
    readSource('src/hooks/useReports.ts'),
  ])

  assert.match(article, /selectPromptComplexityBenchmark\(reports\)/)
  assert.match(article, /useReports\(usesReportBenchmark\)/)
  assert.match(article, /<JournalArticleContent key=\{slug \?\? 'missing'\} slug=\{slug\} \/>/)
  assert.match(article, /generated\/reports-index\.json/)
  assert.match(article, /const href = getExperimentHref\(experimentId\)/)
  assert.match(article, /experimentId=\{row\.shortId\}/)
  assert.match(article, /promptBenchmark=\{readyPromptBenchmark\?\.rows\}/)
  assert.match(article, /promptBenchmark\?\.status === 'invalid'/)
  assert.match(reportsHook, /new AbortController\(\)/)
  assert.match(reportsHook, /signal: controller\.signal/)
  assert.match(reportsHook, /return \(\) => controller\.abort\(\)/)
  assert.match(reportsHook, /if \(err\.name === 'AbortError'\) return/)
})

test('comparison chart preserves mobile labels and reduced-motion behavior', async () => {
  const chart = await readSource('src/components/notes/NoteComparisonChart.tsx')

  assert.match(chart, /interval=\{chart\.kind === 'dual' \? 0 : undefined\}/)
  assert.match(chart, /const reduceMotion = useReducedMotion\(\)/)
  assert.equal(chart.match(/isAnimationActive=\{!reduceMotion\}/g)?.length, 4)
})

test('legacy journal routes and the public exp026 detail link stay canonical', async () => {
  const [app, article, links] = await Promise.all([
    readSource('src/App.tsx'),
    readSource('src/pages/JournalArticle.tsx'),
    importTypeScriptModule('src/data/journalLinks.ts'),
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
  assert.match(article, /<ExperimentDetailLink[\s\S]*experimentId="exp026"[\s\S]*label="exp026 상세"/)
})

// ── The prose ──
//
// The two notes and the list pages explain old runs in words, so some of their
// numbers are typed. The files they describe are frozen, but a typed number can
// still be wrong. Each one below is worked out again from the file it cites.

const PROSE_NOTES = ['when-more-prompt-is-less', 'why-build-a-sandbox']

async function loadProse() {
  const [journal, citations, index] = await Promise.all([
    importBundledModule('src/data/journal.ts'),
    importTypeScriptModule('src/lib/journalCitations.ts'),
    readSource('public/generated/reports-index.json').then(JSON.parse),
  ])
  const report = (shortId) => {
    const found = index.reports.filter((entry) => entry.short_id === shortId)
    assert.equal(found.length, 1, `${shortId} is not in the report index once`)
    return found[0]
  }
  const article = (slug) => journal.journalArticles.find((entry) => entry.slug === slug)
  return { ...journal, ...citations, report, article }
}

/** Everything of an article a reader sees that is not a file name or a link. */
function visibleStrings(article) {
  const chart = article.comparisonChart
  return [
    article.title, article.dek, article.thesis, article.period,
    ...article.background.paragraphs,
    ...article.metrics.flatMap((metric) => [metric.value, metric.label, metric.note ?? '']),
    article.hero.alt, article.hero.caption,
    chart.title, chart.description, chart.caveat, chart.primary.label, chart.secondary.label,
    ...chart.data.map((datum) => datum.label),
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
  const { article, journalTerms, validateJournalCitations } = await loadProse()
  const page = await readSource('src/pages/JournalArticle.tsx')
  const resolver = page.slice(page.indexOf('function resolvePromptComplexityArticle('), page.indexOf('function resolveRuntimeArticle('))
  const resolvedParagraphs = resolver.match(/^ {8}`.*`,$/gm) ?? []

  const wordInText = {
    gdpval: 'GDPval', experiment: 'exp0', successRate: '성공률', selfQa: '자체 점검', subprocess: '직접 실행',
    codeInterpreter: '코드 인터프리터', sandbox: '샌드박스', resumeRound: '재실행 회차', reasoning: '추론 강도', prompt: '프롬프트',
  }

  for (const slug of PROSE_NOTES) {
    const note = article(slug)
    assert.ok(note.background.paragraphs.length >= 2 && note.background.paragraphs.length <= 3, `${slug} background`)
    assert.equal(note.revisedAt, '2026-12-22')
    const text = visibleStrings(note).join('\n')
    for (const term of note.background.terms) {
      assert.ok(journalTerms[term], `${term} is not a shared term`)
      contains(text, wordInText[term])
    }

    const sections = note.sections.map((section) => {
      if (section.benchmarkNarrative !== 'prompt-complexity-results') return section
      assert.equal(resolvedParagraphs.length, section.paragraphCitations.length, 'data-driven paragraphs and citation slots differ')
      return { ...section, paragraphs: resolvedParagraphs }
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
  const { article, report } = await loadProse()
  const note = article('when-more-prompt-is-less')
  const text = visibleStrings(note).join('\n')
  const [exp003, exp004, exp005, exp006, exp007, exp008, exp009] = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009'].map(report)
  const won = (entry) => entry.summary.success_count

  contains(note.thesis, `${exp003.summary.total_tasks}개 중 ${won(exp003)}개에서 ${won(exp004)}개로`)
  assert.ok(exp004.error_tasks.length > 2 * exp003.error_tasks.length, 'the failures did not more than double')

  // The two causes: a program the instruction asked for was missing, and its score line ran as code.
  const missingProgram = failedWith(exp004, /No such file or directory: '(?:libreoffice|soffice)'/)
  const scoreLine = failedWith(exp005, /name 'CONFIDENCE' is not defined/)
  contains(text, `실패한 ${exp004.error_tasks.length}개 가운데 ${missingProgram.length}개가 이 프로그램을 찾지 못해`)
  contains(text, `이 ${missingProgram.length}개는 짧은 지시문으로는 모두 성공했던 과제입니다`)
  contains(text, `실패한 ${exp005.error_tasks.length}개 가운데 ${scoreLine.length}개가 이렇게 끝났고, 이 ${scoreLine.length}개도 짧은 지시문으로는 모두 성공했던`)
  assert.ok(missingProgram.every((id) => !failedIds(exp003).has(id) && !failedIds(exp005).has(id)))
  assert.ok(scoreLine.every((id) => !failedIds(exp003).has(id)))
  // The two tasks named as examples are among the seven.
  for (const id of ['211d0093', 'a69be28f']) assert.ok(missingProgram.some((task) => task.startsWith(id)), id)
  assert.equal(failedWith(exp005, /Page count is outside required range/)[0]?.slice(0, 8), 'cd9efc18')

  contains(text, `${exp006.summary.total_tasks}개 중 ${won(exp006)}개, ${exp006.summary.success_rate_pct}%가 성공했습니다`)
  contains(text, `실패가 ${failedWith(exp006, /name 'CONFIDENCE' is not defined/).length}개 남았습니다`)
  assert.equal(failedWith(exp007, /CONFIDENCE/).length, 0)
  contains(text, `이 실패가 없었고, ${won(exp007)}개가 성공했습니다`)

  const words = await Promise.all([
    'exp003_GPT52Chat_baseline_runner_exec', 'exp004_GPT52Chat_elicit_runner_exec', 'exp005_GPT52Chat_elicit_v2_runner_exec',
    'exp008_GPT52Chat_resume2_elicit_v2', 'exp009_GPT52Chat_lightweight_suffix_elicit',
  ].map(suffixWords))
  contains(text, `짧은 지시문은 영어 ${words[0]}단어입니다`)
  contains(text, `긴 지시문은 ${words[1]}단어로 여덟 배쯤`)
  assert.equal(Math.round(words[1] / words[0]), 8)
  contains(text, `${words[3]}단어 지시문을 쓴 exp008에서는 ${won(exp008)}개가, ${words[4]}단어로 줄인 exp009에서는 ${won(exp009)}개가 성공했습니다`)
  const benchmark = await readSource('src/lib/promptComplexityBenchmark.ts')
  for (const count of words.slice(0, 3)) assert.match(benchmark, new RegExp(`mobileMode: '${count}단어'`))

  const exp006Tokens = parse(await readSource('batch-runner/experiments/exp006_GPT52Chat_token16k_lite_elicit.yaml')).execution.tokens.code_generation
  contains(text, `4,000토큰에서 ${exp006Tokens.toLocaleString('en-US')}토큰으로`)

  // exp003 is the graded one of the three, and this is its published grade.
  const [grades, { OFFICIAL_GRADE_IDS }] = await Promise.all([
    readSource('public/generated/grades-index.json').then(JSON.parse),
    import(new URL('../../src/lib/officialExperimentScope.js', import.meta.url)),
  ])
  const official = grades.find((grade) => OFFICIAL_GRADE_IDS.has(grade.id) && grade.id.startsWith('exp003_'))
  contains(text, `평균 ${official.summary.avg_score_pct}%`)
})

test('numbers typed into the sandbox note match the runs it compares', async () => {
  const { article, report } = await loadProse()
  const note = article('why-build-a-sandbox')
  const text = visibleStrings(note).join('\n')
  const [exp004, exp008, exp010, exp011, exp026, exp027] = ['exp004', 'exp008', 'exp010', 'exp011', 'exp026', 'exp027'].map(report)
  const seconds = (entry) => Number((entry.summary.avg_latency_ms / 1000).toFixed(1))

  assert.deepEqual(note.comparisonChart.data, [
    { label: 'exp008 직접 실행', primary: exp008.summary.success_rate_pct, secondary: seconds(exp008) },
    { label: 'exp010 코드 인터프리터', primary: exp010.summary.success_rate_pct, secondary: seconds(exp010) },
  ])
  contains(text, `없어서 ${failedWith(exp004, /No such file or directory: '(?:libreoffice|soffice)'/).length}개 과제가`)

  const wrongColumn = failedWith(exp008, /KeyError/)
  contains(text, `exp008로, ${exp008.summary.total_tasks}개 중 ${exp008.summary.success_count}개, ${exp008.summary.success_rate_pct}%였습니다`)
  assert.ok(['exp006', 'exp007', 'exp009'].every((id) => report(id).summary.success_count < exp008.summary.success_count))
  contains(text, `끝내 실패한 ${exp008.error_tasks.length}개 가운데 ${wrongColumn.length}개는`)
  contains(text, `성공은 ${exp010.summary.success_count}개, ${exp010.summary.success_rate_pct}%로 ${exp010.summary.success_count - exp008.summary.success_count}개 늘었습니다`)
  contains(text, `평균 ${seconds(exp008)}초에서 ${seconds(exp010)}초로`)
  contains(text, `평균 ${exp008.summary.avg_qa_score}점에서 ${exp010.summary.avg_qa_score}점으로`)
  contains(text, `실패한 ${wrongColumn.length}개 가운데 ${wrongColumn.filter((id) => !failedIds(exp010).has(id)).length}개가 여기서는 성공했습니다`)
  contains(text, `성공은 ${exp011.summary.success_count}개로 exp008보다 ${exp008.summary.success_count - exp011.summary.success_count}개 적었습니다`)

  // exp026 counts a result the model scored below 5 as a failure. March runs did not.
  const belowBar = (entry) => Object.entries(entry.task_qa).filter(([id, score]) => score < 5 && !failedIds(entry).has(id)).length
  const { summary } = exp026
  contains(text, `성공은 ${summary.success_count}개로 ${summary.success_rate_pct}%였습니다`)
  contains(text, `못한 ${summary.retried_count}개를 다시 돌렸고, 그러고도 ${summary.total_tasks - summary.success_count}개는`)
  contains(text, `${summary.error_count}개는 실행 오류로 끝났고, ${belowBar(exp026)}개는 자체 점검 점수가`)
  assert.equal(summary.success_count + summary.error_count + belowBar(exp026), summary.total_tasks)
  contains(text, `exp008의 성공 ${exp008.summary.success_count}개에는 그런 과제가 ${belowBar(exp008)}개`)

  // The same fifty tasks, with the sandbox (exp026) and without it (exp027).
  const config = parse(await readSource('batch-runner/experiments/exp027_GPT54_default_subprocess_bridge50.yaml'))
  const fifty = config.data.filter.task_ids
  const withSandbox = fifty.filter((id) => !failedIds(exp026).has(id) && exp026.task_qa[id] >= 5).length
  const errorsWithSandbox = fifty.filter((id) => failedIds(exp026).has(id)).length
  assert.equal(fifty.length, exp027.summary.total_tasks)
  contains(note.thesis, `같은 ${fifty.length}개 과제가 샌드박스 없이는 ${exp027.summary.success_count}개, 샌드박스에서는 ${withSandbox}개`)
  assert.equal(note.metrics[0].value, `${exp027.summary.success_count}→${withSandbox}`)
  assert.equal(note.metrics[1].value, `${summary.success_count}/${summary.total_tasks}`)
  assert.equal(note.metrics[2].value, `${summary.retried_count}개`)
  contains(text, `실행 오류는 ${errorsWithSandbox}개에서 ${exp027.error_tasks.length}개로`)
  contains(text, `${fifty.length}개 중 ${config.selection.group_a_non_success_union}개는 전에 성공하지 못한`)
  const paired = await readSource('tasks/0714_tuesday/EXP026_EXP027_PAIRED_ANALYSIS.md')
  // Not the all-task averages: exp027 often stopped early on an error, which makes it look faster than it was.
  assert.match(paired, /On the 19 tasks successful in both runs, mean latency changed from 84\.78s to\s+65\.72s/)
  contains(text, '두 쪽 모두 성공한 19개 과제를 보면 샌드박스는 평균 84.8초, 샌드박스 없이는 65.7초였습니다')
  // The limits stay in the note.
  for (const limit of ['전체로 넓혀 말할 수 없습니다', '무엇이 도움이 됐는지도 알 수 없습니다', '우연이 얼마나 섞였는지도 모릅니다', '결과물의 질은 아직 모릅니다']) contains(text, limit)
})

test('numbers typed into the question list and the timeline match the reports', async () => {
  const { experimentGroups, timelineEvents, report } = await loadProse()
  const group = (id) => {
    const found = experimentGroups.find((entry) => entry.id === id)
    return `${found.question}\n${found.finding}\n${found.caveat}`
  }
  const event = (title) => timelineEvents.find((entry) => entry.title.includes(title)).description
  const rate = (id) => report(id).summary.success_rate_pct
  const count = (id) => report(id).summary.success_count
  const span = (ids) => {
    const rates = ids.map(rate).sort((a, b) => a - b)
    return `${rates[0]}%에서 ${rates.at(-1)}% 사이`
  }

  contains(group('prompt-strategy'), `${count('exp003')}개에서 ${count('exp004')}개로`)
  contains(group('subprocess-reliability'), `exp008이 220개 중 ${count('exp008')}개, ${rate('exp008')}%로 가장 많이`)
  assert.ok(['exp006', 'exp007', 'exp009'].every((id) => count(id) < count('exp008')))
  contains(group('execution-mode'), `${rate('exp010')}%로, 우리 서버의 ${rate('exp008')}%보다 ${(rate('exp010') - rate('exp008')).toFixed(1)}%포인트`)
  contains(group('execution-mode'), `${((report('exp010').summary.avg_latency_ms - report('exp008').summary.avg_latency_ms) / 1000).toFixed(1)}초쯤`)
  assert.ok(report('exp010').summary.avg_qa_score < report('exp008').summary.avg_qa_score)
  contains(group('gpt52-reasoning'), span(['exp017', 'exp018', 'exp019', 'exp020']))
  contains(group('mini-reasoning'), span(['exp021', 'exp022', 'exp023', 'exp024']))
  contains(group('integrity-boundary'), `${rate('exp013')}%에서 ${rate('exp025')}%로`)
  contains(timelineEvents.find((entry) => entry.date === '2026-05-20').description, `${rate('exp013')}%에서 ${rate('exp025')}%로`)

  // The reasoning setting never reached the model, so these three groups may not name an effect.
  assert.match(await readSource('tasks/0714_tuesday/EXP027_SUBPROCESS_BRIDGE50.md'), /omitted that field from the\s+prepared condition/)
  for (const id of ['gpt54-reasoning', 'gpt52-reasoning', 'mini-reasoning']) {
    assert.notEqual(experimentGroups.find((entry) => entry.id === id).state, 'finding')
    assert.match(group(id), /알 수 없습니다/)
    assert.match(group(id), /전달되지 않/)
  }

  // A task keeps only its last round, so round 1 lists the tasks that ended there, not all that were tried.
  const rounds = report('exp026').recovery_stats.resume_rounds.per_round
  const { summary } = report('exp026')
  contains(event('20개는 성공하지 못함'), `${summary.retried_count}개를 다시 돌렸습니다`)
  assert.equal(rounds[1].attempted + rounds[2].attempted, summary.retried_count)
  contains(event('20개는 성공하지 못함'), `${rounds[1].recovered}개가 성공했고, 남은 ${rounds[2].attempted}개를 한 번 더 돌려 ${rounds[2].recovered}개가`)
  contains(event('결과 보고서가 나옴'), `220개 중 ${summary.success_count}개, ${summary.success_rate_pct}%가`)
  contains(event('결과 보고서가 나옴'), `평균 ${summary.avg_qa_score}점`)

  const dates = timelineEvents.map((entry) => entry.date)
  assert.deepEqual(dates, [...dates].sort())
})

test('the notes this file covers speak to a reader who has never seen the project', async () => {
  const { article, experimentGroups, timelineEvents } = await loadProse()
  const [list, page, hero, benchmark] = await Promise.all([
    readSource('src/pages/Journal.tsx'),
    readSource('src/pages/JournalArticle.tsx'),
    readSource('src/components/notes/NoteHeroVisual.tsx'),
    readSource('src/lib/promptComplexityBenchmark.ts'),
  ])
  const between = (source, from, to) => source.slice(source.indexOf(from), source.indexOf(to))
  const korean = (source) => (source.match(/[^\n]*[가-힣][^\n]*/g) ?? []).join('\n')
  const prose = [
    ...PROSE_NOTES.flatMap((slug) => visibleStrings(article(slug))),
    ...experimentGroups.flatMap((entry) => [entry.question, entry.finding, entry.caveat]),
    ...timelineEvents.flatMap((entry) => [entry.title, entry.description]),
    korean(list),
    korean(between(page, 'function resolvePromptComplexityArticle(', 'function resolveRuntimeArticle(')),
    korean(between(page, 'function BenchmarkDataSource(', 'function RuntimeDataSource(')),
    korean(between(hero, 'function PromptComplexityVisual(', 'type ReadyRuntimeBenchmark')),
    korean(between(hero, 'function SandboxVisual(', 'function MobileVisualSummary(')),
    korean(benchmark),
  ].join('\n')

  for (const jargon of [
    'GDPVal', '태스크', '완료율', '불변식', '표면', '경계', '계약', '세대', '실행 정체성', '병목', '관측', '배분', '인과 효과',
    'checked-in', 'snapshot', 'pinned', 'runner', 'relay', 'resume round', 'watchdog', 'step ceiling', 'job cap', 'hard stop',
    'headless', 'baseline', 'perception', 'fallback', 'full run', 'pilot', 'latency', 'Completion', '—', '!',
  ]) assert.equal(prose.includes(jargon), false, `the notes still say "${jargon}"`)

  assert.doesNotMatch(list, /Featured note|Question tracks|question tracks|All notes|published notes|timeline events|Chronological record|Back to dashboard|Independent experiments/)
  assert.doesNotMatch(hero, /FROM A PROCESS|A CONTROLLED WORKSPACE|BASELINE →|Docker sandbox|deps\?|cleanup\?/)
})
