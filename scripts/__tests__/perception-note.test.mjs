import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { parse } from 'yaml'

import {
  buildPerceptionNoteData,
  skillDirectoryNames,
} from '../aggregate-perception-note.mjs'
import { gitShow } from './note-charts-set.mjs'
import { exportSource, importSource, loadNotes, textIn } from './note-text.mjs'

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
  const [journal, page, hero, words] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/pages/JournalArticle.tsx'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
    readRepoFile('src/notes/ko/from-audio-to-multimodal-sandbox.ts'),
  ])
  const start = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const end = journal.indexOf("...journalCatalog['what-does-success-mean']")
  const article = journal.slice(start, end)
  const resolver = exportSource(words, 'resolved')
  const perceptionHero = hero.slice(hero.indexOf('function PerceptionVisual'), hero.indexOf('function TaskContrastVisual'))

  assert.match(article, /benchmark: \{ kind: 'perception' \}/)
  assert.match(article, /readingStyle: 'reflective'/)
  assert.match(article, /metrics: \[\]/)
  for (const narrative of ['baseline', 'audio', 'sandbox', 'results', 'decision']) {
    assert.match(article, new RegExp(`benchmarkNarrative: 'perception-${narrative}'`))
  }
  assert.doesNotMatch(article, /25\/25|24\/25|23\/25|96\.0|92\.0|144\.1초/)
  assert.doesNotMatch(article, /성공(?:은|한 과제는)? ?(?:25|24|23)개|5\.80|5\.79|6\.00점/)
  assert.match(page, /usePerceptionNote\(usesPerceptionBenchmark\)/)
  assert.match(page, /selectPerceptionBenchmark\(reports, perceptionNote\)/)
  assert.match(page, /resolvePerceptionArticle\(article, readyPerceptionBenchmark, text\)/)
  assert.match(page, /generatedFile\('perception-note\.json'\)/)
  assert.match(resolver, /exp011\.information\.success\}개가 "성공"으로 기록됐습니다/)
  assert.match(resolver, /information\.successRatePct\.toFixed\(1\)/)
  assert.match(resolver, /formatSeconds\(row\.information\.avgLatencyMs\)/)
  assert.match(perceptionHero, /\{row\.information\.success\} \/ \{row\.information\.total\}/)
  assert.match(perceptionHero, /\{words\.selfChecks\[index\]\}/)
  assert.match(exportSource(words, 'picture'), /자체 점검 \$\{row\.information\.avgQaScore\.toFixed\(2\)\}점/)
  assert.doesNotMatch(perceptionHero, />25 \/ 25<|>24 \/ 25<|>23 \/ 25</)
})

test('perception article starts with background and keeps every limit in plain Korean', async () => {
  const [journal, hero, words, { noteText, benchmarks }] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('src/components/notes/NoteHeroVisual.tsx'),
    readRepoFile('src/notes/ko/from-audio-to-multimodal-sandbox.ts'),
    loadNotes(),
  ])
  const start = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const article = journal.slice(start, journal.indexOf("...journalCatalog['what-does-success-mean']"))
  const resolver = exportSource(words, 'resolved')
  const desktopHero = hero.slice(hero.indexOf('function PerceptionVisual'), hero.indexOf('function TaskContrastVisual'))
  const mobileHero = hero.slice(hero.indexOf("if (variant === 'perception')"), hero.indexOf("if (variant === 'task-contrast')"))

  assert.match(article, /background: \{\s+paragraphs: \[/)
  assert.match(article, /revisedAt: '2026-12-24'/)

  // What the runs cannot show, in words a newcomer knows.
  assert.match(article, /실제로 썼는지 적어 두지 않았고 결과물을 따로 채점한 기록도 없어서, 들려준 것이 도움이 됐는지는 알 수 없습니다/)
  assert.match(article, /exp012는 정보 산업 과제 25개만 돌린 실험이고, 220개를 모두 돌린 exp011과 exp026에서는 그 25개만 떼어 봅니다/)
  assert.match(resolver, /이 숫자는 완성된 소리가 제대로 됐는지를 말해 주지 않습니다/)
  assert.match(resolver, /그렇다고 들려줘도 소용없다고 말할 수는 없습니다\. 자체 점검은 소리를 듣지 못하니/)
  assert.match(resolver, /그 모델을 썼는지, 답이 왔는지를 과제별로 적어 두지 않았습니다\. 게다가 두 실험 모두 한 번씩만 돌렸습니다/)
  assert.match(resolver, /한꺼번에 바꾸면 결과가 달라져도 무엇 때문인지 가려낼 수 없습니다/)
  assert.match(resolver, /영상을 만드는 도구까지 잘 돌아간 것은 아니었습니다/)
  assert.match(resolver, /"성공"의 기준도 중간에 바뀌었습니다/)
  // The clock leaves out listening and looking. It does not leave out a failed attempt that was repaired
  // inside the sandbox, so the note may not say that it does.
  assert.match(resolver, /소리와 영상을 분석한 시간은 들어 있지 않으니/)
  assert.match(resolver, /듣고 보느라 느려졌다고 할 수는 없습니다\. 모델과 실행 방식도 달라서 정확한 이유는 모릅니다/)
  assert.doesNotMatch(resolver, /실패한 시도는 빠진/)
  // Only the settings are known, and these three were not the only runs with a listener.
  assert.match(resolver, /어떤 도구와 단계를 설정했고 어떤 숫자가 기록됐는지는 확인할 수 있습니다/)
  assert.match(article, /여러 번 시험했고, 이 글은 그중 2026년 3월과 7월의 실험 세 개를 다룹니다/)
  assert.match(article, /이 글의 처음 두 실험에서 소리 파일이 딸린 과제 4개는/)
  assert.match(resolver, /missing_execution_identities/)
  assert.match(resolver, /들려준 것이 도움이 됐는지는 아직 말할 수 없습니다/)
  // exp011 and exp012 ran the same model in the same way. Only exp026 changed both, and both pictures say so.
  assert.match(resolver, /만드는 모델과 실행 방식은 \$\{exp011\.shortId\}과 같게 두었습니다/)
  const picture = noteText.ko.perception.picture(benchmarks.perception)
  assert.equal(picture.changedOnce, '모델과 실행 방식은 exp026에서만 바뀜')
  assert.match(desktopHero, /\{words\.changedOnce\}/)
  assert.match(picture.phoneNote, /^exp026에서는 모델과 실행 방식도 바뀌었습니다/)
  assert.match(mobileHero, /\{words\.phoneNote\}/)
  // The December audio runs have no published score yet, so the note does not tell their story.
  assert.doesNotMatch(`${article}\n${words}`, /exp05\d|gpt-6|astra-preregistration/i)

  // In-house words stay out of the page. File names and code names live in the evidence list.
  const evidenceStart = article.indexOf('\n    evidence: [')
  const visible = [
    ...koreanStrings(`const note = {${article.slice(0, evidenceStart).replace(/^[^\n]*\n/, '')}}`),
    // The results, both pictures, the data box and the messages.
    ...textIn(words),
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
  const [words, facts, catalog, exp027Yaml, exp011, exp012, exp026, exp011Report, exp012Report, exp026Report, exp011Yaml, exp012Yaml, exp026Yaml] = await Promise.all([
    readRepoFile('src/notes/ko/from-audio-to-multimodal-sandbox.ts'),
    importSource('src/lib/perceptionNoteBenchmark.ts'),
    readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json').then(JSON.parse),
    readRepoFile('batch-runner/experiments/exp027_GPT54_default_subprocess_bridge50.yaml').then(parse),
    reportTasks('exp011_GPT52Chat_domain_packages'),
    reportTasks('exp012_GPT52Chat_audio_multiagent'),
    reportTasks('exp026_sandbox_skills_multimodal'),
    readRepoFile('batch-runner/results/exp011_GPT52Chat_domain_packages/report/report.md'),
    readRepoFile('batch-runner/results/exp012_GPT52Chat_audio_multiagent/report/report.md'),
    readRepoFile('batch-runner/results/exp026_sandbox_skills_multimodal/report/report.md'),
    readRepoFile('batch-runner/experiments/exp011_GPT52Chat_domain_packages.yaml'),
    readRepoFile('batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
  ])
  const resolver = exportSource(words, 'resolved')
  assert.deepEqual([exp011.length, exp012.length, exp026.length], [220, 25, 220])

  // Tasks that ship sound or video, by the same file extensions the analyzers use. No task
  // ships both, so the third tile is what is left of the 25.
  const withFile = (extensions) => catalog.tasks.filter((task) => task.reference_file_extensions.some((extension) => extensions.includes(extension.toLowerCase())))
  const audio = withFile(['.wav', '.mp3', '.flac', '.ogg', '.m4a', '.aac', '.aiff'])
  const video = withFile(['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v'])
  const shortIds = (tasks) => tasks.map((task) => task.task_id.slice(0, 8))
  assert.ok([...audio, ...video].every((task) => task.sector === 'Information'))
  assert.deepEqual(shortIds(audio).filter((id) => shortIds(video).includes(id)), [])
  assert.equal(facts.AUDIO_TASK_COUNT, audio.length)
  assert.equal(facts.VIDEO_TASK_COUNT, video.length)
  assert.match(resolver, /\$\{AUDIO_TASK_COUNT\}개`, label: '소리 파일이 딸린 과제'/)
  assert.match(resolver, /\$\{VIDEO_TASK_COUNT\}개`, label: '영상 파일이 딸린 과제'/)
  assert.match(resolver, /total - AUDIO_TASK_COUNT - VIDEO_TASK_COUNT/)

  // The passing score is the same in all three settings files; what changed in May is what a miss means.
  for (const yaml of [exp011Yaml, exp012Yaml, exp026Yaml]) assert.match(yaml, /^ +min_score: 5\b/m)
  assert.equal(facts.PASSING_SCORE, 5)
  assert.match(resolver, /기준인 \$\{PASSING_SCORE\}점보다 낮아도 성공으로 남았습니다/)

  // The four audio tasks: a success in every run, and the same self-check scores before and after listening.
  const audioIds = ['38889c3b', 'ff85ee58', '4b894ae3', '75401f7c']
  assert.deepEqual(shortIds(audio).sort(), [...audioIds].sort())
  const runs = [exp011, exp012, exp026].map((tasks) => tasks.filter((task) => task.sector === 'Information'))
  const [scoresWithout, scoresWith] = runs.map((tasks) => audioIds.map((id) => {
    const task = tasks.find((entry) => entry.id === id)
    assert.equal(task.status, 'success', id)
    return task.score
  }))
  assert.deepEqual(scoresWithout, scoresWith)
  assert.deepEqual(facts.AUDIO_TASK_SCORES, scoresWithout)
  assert.match(resolver, /\$\{AUDIO_TASK_SCORES\.map\(/)
  // The showreel, last of the four: papers in place of the film, twice, and twice a success.
  assert.match(exp011Report, /^- Output substitutes planning documents for the required finished reel\.$/m)
  assert.match(exp012Report, /^- Output provides planning documents instead of executing the edit\.$/m)
  assert.match(resolver, /영상 대신 계획 문서만 내서 \$\{AUDIO_TASK_SCORES\[3\]\}점을 받았는데도/)

  // The guidance of our server told the model not to make a video, in exp011 and in exp012, and the one of the sandbox did not.
  const guidance = 'batch-runner/prompts/subprocess_occupation_codegen.yaml'
  const inExp011 = gitShow('57943f3a', guidance)
  assert.match(inExp011.split('\n')[42], /Do NOT use matplotlib\.animation, ffmpeg, or any video\/GIF encoding/)
  assert.equal(gitShow('0eb616c9', guidance), inExp011)
  assert.doesNotMatch(gitShow('8d5631bd', 'batch-runner/prompts/sandbox_occupation_codegen.yaml'), /Do NOT use[^\n]*(?:ffmpeg|video)/i)
  assert.match(resolver, /기본 안내에는 영상을 만들지 말라는 말이 그대로 있었습니다/)
  // What changed besides the tools: the files our program kept, five minutes before exp011 began, and the memory of the model's code.
  const [generated, minutes, seconds] = [exp011Report.match(/\*\*Generated At\*\* \| (\S+) \|/)[1], ...exp011Report.match(/\*\*Duration\*\* \| (\d+)m (\d+)s/).slice(1).map(Number)]
  const began = Date.parse(generated) - (minutes * 60 + seconds) * 1000
  const { KEPT_FILES_COMMIT: kept, MEMORY_LIMIT_COMMIT: memory } = Object.fromEntries([...(await readRepoFile('src/data/journal.ts')).matchAll(/^const (KEPT_FILES_COMMIT|MEMORY_LIMIT_COMMIT) = '([0-9a-f]{40})'/gm)].map(([, name, sha]) => [name, sha]))
  const madeAt = (commit) => Date.parse(execFileSync('git', ['show', '-s', '--format=%cI', commit], { cwd: new URL('../..', import.meta.url), encoding: 'utf8' }).trim())
  assert.ok(began - madeAt(kept) > 4.5 * 60_000 && began - madeAt(kept) < 6 * 60_000)
  assert.ok(began - madeAt(memory) > 3_600_000 && began - madeAt(memory) < 6 * 3_600_000)
  assert.match(gitShow(`${memory}~1`, 'batch-runner/core/subprocess_runner.py'), /RLIMIT_AS, \(2 \* 1024\*\*3/)
  assert.match(gitShow(memory, 'batch-runner/core/config.py'), /getenv\("SUBPROCESS_MEMORY_GB", "5"\)/)
  assert.match(resolver, /메모리의 한도도 2GB에서 5GB로 늘렸습니다/)

  // What did not succeed: commercials without a sound or a video file. Two stopped in MoviePy, one scored 4.
  const failed = runs.map((tasks) => tasks.filter((task) => task.status !== 'success'))
  assert.deepEqual(failed.map((tasks) => tasks.map((task) => `${task.id} ${task.status} ${task.score}`)), [
    [],
    ['c94452e4 error null'],
    ['e222075d error null', 'c94452e4 qa_failed 4'],
  ])
  assert.ok(failed.flat().every((task) => ![...shortIds(audio), ...shortIds(video)].includes(task.id)))
  assert.match(exp012Report, /c94452e4-[0-9a-f-]+, which failed because moviepy was unavailable/)
  assert.match(exp026Report, /e222075d-[0-9a-f-]+ failed from a MoviePy type mismatch/)
  assert.match(resolver, /그중 두 번은 영상 편집 도구 MoviePy에서 오류가 났고, 한 번은 자체 점검에서 4점을 받아 떨어졌습니다/)

  // exp027 ran fifty tasks, the four with sound among them.
  const bridgeTasks = exp027Yaml.data.filter.task_ids
  assert.ok(audio.every((task) => bridgeTasks.includes(task.task_id)))
  assert.ok(resolver.includes(`과제 ${bridgeTasks.length}개로 돌린 다른 실험 exp027`))
})

test('neither the model nor its self-check hears a sound file, and a failed listener stops nothing', async () => {
  const [preview, step2] = await Promise.all([
    readRepoFile('batch-runner/core/file_preview.py'),
    readRepoFile('batch-runner/step2_run_inference.py'),
  ])
  // Sound has no branch of its own: it falls to the last one, which prints a name, a size and a type.
  assert.doesNotMatch(preview, /\.wav|\.mp3/)
  assert.match(preview, /else:\s+return \(\s+f"📎 \{filename\} \(\{_fmt_size\(file_size\)\}\)\\n"\s+f"  Type: \{ext\} — preview not supported/)
  const selfCheck = step2.slice(step2.indexOf('def _run_self_qa('), step2.indexOf('# ── File saving'))
  assert.match(selfCheck, /generate_all_previews\(abs_paths\)/)
  assert.match(step2, /Preprocessor failure is non-fatal — returns "" so main execution continues\./)
})

test('the source list keeps what the settings files and the report disagree on', async () => {
  const [journal, report, exp012Yaml, exp026Yaml, bridge] = await Promise.all([
    readRepoFile('src/data/journal.ts'),
    readRepoFile('batch-runner/results/exp012_GPT52Chat_audio_multiagent/report/report.md'),
    readRepoFile('batch-runner/experiments/exp012_GPT52Chat_audio_multiagent.yaml'),
    readRepoFile('batch-runner/experiments/exp026_sandbox_skills_multimodal.yaml'),
    readRepoFile('tasks/0714_tuesday/EXP027_SUBPROCESS_BRIDGE50.md'),
  ])
  const start = journal.indexOf("...journalCatalog['from-audio-to-multimodal-sandbox']")
  const article = journal.slice(start, journal.indexOf("...journalCatalog['what-does-success-mean']"))
  const detailOf = (id) => article.match(new RegExp(`id: '${id}',\\n        label: '[^']+',\\n        detail: '([^']+)'`))[1]

  // A count nobody explained.
  assert.match(exp012Yaml, /Information sector only \(17 audio-heavy tasks\)/)
  assert.match(detailOf('exp012-config'), /소리가 중요한 과제가 17개라고 적혀 있지만, 무엇을 센 숫자인지 설명이 없습니다/)
  // A day apart: the report is stamped in UTC, and Korea is nine hours ahead.
  assert.match(exp012Yaml, /created_at: "2026-03-09"/)
  assert.match(detailOf('exp012-config'), /작성일은 3월 9일로, 보고서의 날짜와 하루 다릅니다/)
  const stamp = new Date(report.match(/\*\*Generated At\*\* \| (\S+\+00:00) \|/)[1])
  assert.equal(stamp.toISOString().slice(0, 10), '2026-03-08')
  assert.match(new Date(stamp.getTime() + 9 * 60 * 60 * 1000).toISOString(), /^2026-03-09T0[0-6]:/)
  assert.match(detailOf('exp012-report'), /세계 표준시라서 3월 8일이고, 한국 시간으로는 3월 9일 새벽입니다/)
  // A setting that was written down but never sent.
  assert.match(exp026Yaml, /reasoning_effort: "low"/)
  assert.match(bridge, /`exp026` declared\s+`reasoning_effort: low`, but `step1_prepare_tasks\.py` omitted that field/)
  assert.match(detailOf('exp026-config'), /"low\(낮음\)"로 적혀 있지만, 이 값은 모델에 전달되지 않았습니다/)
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
    'audio-tasks', 'exp011-report', 'exp012-report', 'perception-contract',
    'exp011-config', 'file-preview', 'success-rule', 'self-check-view',
    'exp012-config', 'audio-history', 'exp027-record', 'kept-files', 'memory-limit', 'exp026-config',
    'sandbox-history', 'docker-history', 'exp026-runner', 'exp026-report',
    'exp026-failure', 'server-guidance', 'latency-clock', 'listening-record', 'listening-test', 'grades-today',
  ]
  const citationIds = [...citations.matchAll(new RegExp(`'(${expectedIds.join('|')})'`, 'g'))].map((match) => match[1])

  assert.equal(evidenceIds.length, 24)
  assert.equal(new Set(evidenceIds).size, 24)
  assert.deepEqual(evidenceIds, expectedIds)
  assert.equal(citationIds.length, 52)
  assert.match(article, /tree\/\$\{REWRITE_SOURCE_SHA\}\/data\/grades/)
  // Every source is cited, and the list is numbered in the order a reader meets the citations.
  assert.deepEqual([...new Set(citationIds)], expectedIds)
  assert.match(citations, /benchmarkNarrative: 'perception-results'[\s\S]*paragraphCitations: \[\s+\['exp011-report', 'exp012-report', 'exp026-report', 'audio-tasks'\],\s+\['exp012-report', 'exp026-report', 'exp026-failure'\],/)
  assert.match(article, /report\.md@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1-L72/)
  assert.equal((article.match(/report\.md@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1-L75/g) ?? []).length, 2)
  assert.match(article, /exp011_GPT52Chat_domain_packages\.yaml@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1-L180/)
  assert.match(article, /sandbox_runner\.py@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1034-L1053/)
  assert.match(article, /exp026_sandbox_skills_multimodal\.yaml@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L50-L270/)
  assert.match(article, /commit\/\$\{AUDIO_PREPROCESSOR_COMMIT\}/)
  assert.match(article, /commit\/\$\{KEPT_FILES_COMMIT\}/)
  assert.match(article, /commit\/\$\{MEMORY_LIMIT_COMMIT\}/)
  assert.match(article, /blob\/\$\{EXP011_RESULTS_COMMIT\}\/batch-runner\/prompts\/subprocess_occupation_codegen\.yaml#L41-L43/)
  assert.match(article, /tree\/\$\{LISTENING_TEST_SHA\}\/batch-runner\/docs\/run_records\/audio_listening_test_20261222`/)
  assert.match(article, /commit\/\$\{SANDBOX_MULTIMODAL_COMMIT\}/)
  assert.match(article, /commit\/\$\{DOCKER_ALWAYS_COMMIT\}/)
  assert.match(article, /commit\/\$\{INTEGRITY_FIX\}/)
  assert.match(article, /commit\/\$\{PREPROCESSOR_RECORD_COMMIT\}/)
  assert.match(article, /file_preview\.py@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L54-L82/)
  assert.match(article, /step2_run_inference\.py@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L1417-L1439/)
  assert.match(article, /step2_run_inference\.py@\$\{PERCEPTION_SOURCE_SHA\.slice\(0, 7\)\} · L913-L943/)
  assert.match(article, /\$\{REWRITE_SOURCE\}\/batch-runner\/experiments\/execution_envelope\/gdpval_task_catalog\.json/)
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
