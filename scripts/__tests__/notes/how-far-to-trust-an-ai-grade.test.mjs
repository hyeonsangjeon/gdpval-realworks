// What the note on AI grades says, held against the records in both languages:
// each number where it stands, and the sentences that keep a finding within its
// limits. What the charts show is counted again in ../note-charts/.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'

import { gitShow } from '../note-charts-set.mjs'
import { loadNotes, readRepoFile } from '../note-text.mjs'

const NOW = '9eeee47483a48dc054187f43ba8837211ca06793'
const { wholeNote, noteText } = await loadNotes()
const [ko, en] = ['ko', 'en'].map((language) => wholeNote('judge', language))
const facts = YAML.parse(await readRepoFile('data/notes/charts/how-far-to-trust-an-ai-grade.yaml'))
const sum = (list) => list.reduce((total, value) => total + value, 0)
const percent = (part, whole, digits = 1) => ((100 * part) / whole).toFixed(digits)
const thousands = (value) => value.toLocaleString('en-US')

/** Paragraph `at` of section `section`, both counted from 1. It has to hold these words, in this order. */
function says(section, at, korean, english) {
  for (const [note, words] of [[ko, korean], [en, english]]) {
    const text = section === 0 ? note.background.paragraphs[at - 1] : note.sections[section - 1].paragraphs[at - 1]
    let from = 0
    for (const word of words) {
      const place = text.indexOf(word, from)
      assert.ok(place >= 0, `section ${section}, paragraph ${at} does not say "${word}"${from ? ` after "${words[words.indexOf(word) - 1]}"` : ''}: ${text}`)
      from = place + word.length
    }
  }
}

/** A record as it stood when the note was written: a sentence reworded later, or one more grading, may not stop the site. */
const then = (path) => gitShow(NOW, path)
/** One grade file, found by its folder and by a piece of its name. */
function grade(folder, piece) {
  const at = `data/grades${folder && `/${folder}`}`
  const names = then(at).split('\n').filter((name) => name.includes(piece) && name.endsWith('.json'))
  assert.equal(names.length, 1, `${folder} ${piece}`)
  return JSON.parse(then(`${at}/${names[0]}`))
}
const FIRST_30 = '_diagnostic/82d14ac9bf9c3ad37920fb781ee961f5e20805c52618df0d0cdb9d5e677a7e8b'
const experts = await grade('_diagnostic/cef3a5b9f1305f19437d6ee337936a065965f979325b95a41d1001747e6bfa18', 'src_79c2f503')
const four = [await grade(`${FIRST_30}/_superseded`, 'src_8513975c'), await grade(FIRST_30, 'src_c33d9d55'), await grade(`${FIRST_30}/_repeats/run-002`, 'src_c33d9d55'), await grade(`${FIRST_30}/_repeats/run-003`, 'src_c33d9d55')]
/** Eight answers of exp035, graded again once the program picked other files for them. */
const NOVEMBER_9 = await grade('_diagnostic/b2ed72124660d52d20ffb3af870fa308a3ebdf3b2bbe4aed9dc495f240ac4851', 'src_02cbcf38')
const taskIn = (file, id) => file.tasks.find((task) => task.task_id.startsWith(id))
const itemIn = (file, id, words) => { const found = taskIn(file, id).items.filter((item) => item.criterion.includes(words)); assert.equal(found.length, 1, words); return found[0] }
const ofCommit = (commit, ...what) => execFileSync('git', ['show', '-s', ...what, commit], { cwd: fileURLToPath(new URL('../../..', import.meta.url)), encoding: 'utf8', env: { ...process.env, TZ: 'Asia/Seoul' } }).trim()
/** The day a change went into the program, in Korea. */
const dayOf = (commit) => ofCommit(commit, '--format=%ad', '--date=format-local:%Y-%m-%d')
const messageOf = (commit) => ofCommit(commit, '--format=%B')

test('how a grade comes about, and who gives it', () => {
  // The AI that only grades can be the model that did the work: in 12 of the 20 sets of AI answers it was.
  assert.deepEqual([facts.tally.length - 1, facts.tally.filter((row) => row[8] === 'gpt-5.6-sol').length], [20, 12])
  says(0, 1, ['이 파일을 답안이라고 부르겠습니다', '185개', '일을 한 것과 같은 모델이 채점할 때도 있습니다'], ['which this note calls answers', '185', 'Sometimes it is the same model that did the work'])
  says(0, 3, ['GPT-5.4-mini', 'GPT-5.4', '8월', 'GPT-5.6 Sol'], ['GPT-5.4-mini', 'GPT-5.4', 'August', 'GPT-5.6 Sol'])
  // The picture check is an AI too: the settings of the grading name its model.
  assert.equal(experts.judge.perception.visual.model, 'gpt-5.6-sol')
  // How a grade comes about, and that it is not OpenAI's own measure.
  assert.match(ko.background.paragraphs[1], /^채점표에는 .* OpenAI의 공식 평가와는 다릅니다\.$/)
  assert.match(en.background.paragraphs[1], /^A rubric splits .* side by side and choose one\.$/)
})

test('section 1: the expert answers, and lowest grades that are not the fault of the answer', async () => {
  const grades = experts.tasks.map((task) => task.pct).sort((a, b) => a - b)
  assert.deepEqual([(sum(grades) / 185).toFixed(1), grades[92].toFixed(1)], ['79.5', '84.2'])
  says(1, 1, ['8월 31일', '185', '똑같은 채점표', '79.5', '84.2', '바로 견줄 수는 없습니다'], ['August 31', '185', 'same rubrics', '79.5', '84.2', 'cannot be set directly beside later ones'])
  // No answer by an AI was graded by the same state of the program.
  const sources = then('data/grades').split('\n').filter((name) => /^exp0(?:3[5-9]|[45]\d)_.*v2\.2\.json$/.test(name)).map((name) => name.match(/src_([0-9a-f]{16})/)[1])
  assert.ok(sources.length >= 20 && new Set(sources).size > 1 && sources.every((source) => !experts.grader_source_hash.startsWith(source)))
  // A long dash for a short one costs both points where the rubric says "exact", and none where it does not.
  const title = itemIn(experts, '36d567ba', 'exact title text')
  assert.ok(title.criterion.includes('Applicant - Risk') && title.evidence.includes('Applicant – Risk'))
  assert.deepEqual([title.awarded_score, title.max_score], [0, 2])
  const other = itemIn(experts, 'aa071045', 'includes the title text')
  assert.ok(other.criterion.includes('Form - Vehicle') && other.evidence.includes('Form – Vehicle') && !/exact/i.test(other.criterion))
  assert.deepEqual([other.awarded_score, other.max_score], [2, 2])
  says(1, 2, ['정확한 제목', '(-)', '(–)', '2점을 모두 잃었고', '2점을 다 받았습니다'], ['exact title', '2 points', '(–)', '(-)', 'got both points'])
  // The ZIP file, the two videos, the drawings.
  const { tasks } = JSON.parse(then('batch-runner/experiments/gold_corpus/gold_deliverable_manifest.json'))
  const zip = tasks.find((task) => task.task_id.startsWith('0e386e32')).files
  assert.equal(zip.length, 1)
  const shut = taskIn(experts, '0e386e32')
  assert.ok(shut.pct === 0 && shut.items.every((item) => item.evidence.includes('File is not a zip file')))
  assert.match(then('tasks/rebuilding_grading_task/PR3_FULL_GOLD_CORPUS.md').split('\n').slice(93, 107).join(' '), /`0e386e32` — 정답 파일이 zip이 아니다.*정답 파일이 손상돼 있다/)
  for (const [note, words] of [[ko, '94~107행'], [en, 'lines 94 to 107']]) assert.ok(note.evidence.find((source) => source.id === 'expert-report').detail.includes(words), words)
  const read = (id) => taskIn(experts, id).selected_deliverables.primary_targets.flatMap((target) => target.paths)
  for (const film of ['e222075d', '75401f7c']) {
    assert.match(read(film).join(), /^[^,]+\.mp4$/)
    const { items } = taskIn(experts, film)
    // Asked about the picture, the grader had only the word that the file holds no text, and said "not met" every time.
    const blind = items.filter((item) => /holds no text|no extractable text|"has_text_layer": false/.test(item.evidence))
    assert.ok(blind.length >= 9 && blind.every((item) => item.verdict === 'fail'), film)
    assert.ok(items.every((item) => !item.visual_provenance?.length), `${film}: a picture was shown`)
    // What it could check: length, resolution and sound.
    for (const seen of [/"duration_s": /, /"width": 1920, "height": 1080/, /audible|\bmusic\b|sound/i]) assert.ok(items.some((item) => item.verdict === 'pass' && seen.test(item.evidence)), `${film}: ${seen}`)
  }
  assert.deepEqual([read('5e2b6aab').length, taskIn(experts, '5e2b6aab').selected_deliverables.support_artifacts.filter((path) => /\.pdf$/i.test(path)).length], [1, 3])
  says(1, 3, ['0점', 'ZIP', '열리지 않습니다', '2편', '소리와 길이, 해상도', '대부분 미충족', 'PDF 3개'], ['got 0', 'ZIP', 'cannot be opened', '2 videos', 'the sound, the length and the resolution', 'most of the items', '3 PDF drawings'])
})

test('section 2: the same model again, other models, and the same model with the files open', async () => {
  const report = then('data/grades/_validation/PR3_REPEAT_VARIATION.md')
  const averages = [...report.matchAll(/^ {2}run-00[123] {2}mean ([\d.]+)% {2}median [\d.]+% {2}stdev 10\.[234]\d*$/gm)].map(([, value]) => Number(value))
  assert.deepEqual(averages.map((value) => value.toFixed(1)), ['82.9', '83.1', '83.2'])
  assert.deepEqual(four.slice(1).map((file) => (sum(file.tasks.map((task) => task.pct)) / 30).toFixed(1)), ['82.9', '83.1', '83.2'])
  // Verdict by verdict, over the three files themselves.
  const verdicts = four.slice(1).map((file) => new Map(file.tasks.flatMap((task) => task.items.map((item) => [`${task.task_id} ${item.rubric_item_id}`, item.verdict]))))
  const changed = [...verdicts[0]].filter(([id, verdict]) => verdicts.some((one) => one.get(id) !== verdict)).length
  assert.deepEqual([verdicts[0].size, changed, percent(changed, verdicts[0].size, 0)], [1433, 100, '7'])
  assert.match(report, /verdict {7}204 pairs {2}4\.7453%/) // of all pairs of gradings: about 1 in 20
  for (const name of ['four-days', 'weeks']) assert.equal(percent(facts.verdicts[name][1], facts.verdicts[name][0], 0), '5', name)
  says(2, 1, ['8월 28일과 29일', '30개', '82.9점, 83.1점, 83.2점', '1,433개 가운데 100개로 7%', '20번에 1번꼴', '5%쯤'], ['August 28 and 29', '30', '82.9, 83.1 and 83.2', '100 of 1,433', '7%', '1 in 20', 'about 5%'])

  const share = (name) => `${percent(facts.verdicts[name][1], facts.verdicts[name][0])}%`
  assert.ok(['mini-larger', 'larger-sol', 'excerpt-files'].every((name) => facts.moved[name].length === 191))
  // A change of model: 12 to 14%, whether or not the items count that a fixed rule had decided in June. Which of the two is the larger depends on that, so the text gives no order.
  const both = ['mini-larger', 'larger-sol'].flatMap((name) => [facts.verdicts[name], facts.verdicts_with_rules[name]]).map(([items, other]) => Math.round((100 * other) / items))
  assert.deepEqual([Math.min(...both), Math.max(...both)], [12, 14])
  says(2, 2, ['GPT-5.2-chat', '2월', 'exp003', '6월', '8월', '191개', '과제 하나는 결과를 세기 전에 빼 두었습니다', '12~14%', '모두 모델 때문은 아닙니다'], ['exp003', 'GPT-5.2-chat', 'February', 'June', 'August', '191', 'one task was set aside before anything was counted', '12 to 14%', 'the model alone does not explain'])
  // The program between June 10 and August 22: the picture check is in no grading of June and in the one of August.
  assert.deepEqual([facts.verdicts['mini-larger'][4], facts.verdicts['larger-sol'][4]], [0, 417])
  const [june, august] = ['2026-06-10T18:17:57Z', '2026-08-22T17:53:27Z'].map((at) => execFileSync('git', ['rev-list', '-1', `--before=${at}`, NOW], { cwd: fileURLToPath(new URL('../../..', import.meta.url)), encoding: 'utf8' }).trim())
  assert.doesNotMatch(gitShow(june, 'batch-runner/prompts/grader_judge_v2.md'), /TRUSTED_VISUAL_EVIDENCE/)
  assert.match(gitShow(august, 'batch-runner/prompts/grader_judge_v2.md'), /TRUSTED_VISUAL_EVIDENCE/)

  // May: a set length of every file in the folder, with nothing said about input files.
  const commit = '29f9293e388126a5db58ff6d70325e3b7d6e566e'
  assert.match(gitShow(commit, 'batch-runner/grading_configs/default_gpt5pro.yaml'), /^ {2}deliverable_extract_max_chars: 1500 /m)
  assert.match(gitShow(commit, 'batch-runner/core/grader.py'), /def _summarize_deliverables[\s\S]{0,300}if len\(text\) > max_chars:\n +text = text\[:max_chars\]/)
  assert.match(gitShow(commit, 'batch-runner/prompts/grader_judge.md'), /The LLM under test produced the following files/)
  const [, otherwise, up, down] = facts.verdicts['excerpt-files']
  assert.ok(otherwise - up - down === 1047, 'the rest, with "partly met" on one side')
  const [, mixed, all] = then('tasks/0601_monday/bug2_selection.md').match(/echo된 task는 \*\*(\d+) \/ (\d+)\*\*/)
  assert.ok(Math.abs(mixed / all - 0.5) < 0.02, 'about half of the folders')
  says(2, 3, ['5월', '1,500자', '절반쯤', '입력 파일', '6월', share('excerpt-files'), thousands(up), String(down), '나머지는 일부 충족', '지시문도 함께 고쳤으니'], ['May', '1,500 characters', 'about half of the folders', 'input files', 'June', share('excerpt-files'), thousands(up), String(down), 'the rest', 'partly met', 'rewritten the instructions at the same time'])
  // Furthest on the whole: by the average and by the middle of the moves. Single answers moved further in another row, so the words stand wherever the claim does.
  const rows = Object.entries({ ...facts.moved, 'sol-astra': facts.second_grader }).map(([name, list]) => { const moves = list.map(([, from, to]) => Math.abs(to - from)).sort((a, b) => a - b); return [name, sum(moves) / moves.length, moves[Math.floor(moves.length / 2)], moves.at(-1)] })
  const [open, others] = [rows.find(([name]) => name === 'excerpt-files'), rows.filter(([name]) => name !== 'excerpt-files')]
  assert.equal(others.length, 8)
  assert.ok(others.every(([, average, middle]) => open[1] > 2 * average && open[2] > 2 * middle) && others.some(([, , , furthest]) => furthest > open[3]))
  const card = (language) => noteText[language].entries.find((entry) => entry.slug === ko.slug).answer
  for (const text of [ko.thesis, ko.sections[1].paragraphs[2], card('ko')]) assert.match(text, /대체로 가장 크게 움직/)
  for (const text of [en.thesis, en.sections[1].paragraphs[2], card('en')]) assert.match(text, /[Oo]n the whole, grades moved furthest/)

  // Too few answers and too small a difference to say that a grader is kind to its own model.
  const lead = (own) => { const list = facts.second_grader.filter((row) => row[3] === own).map(([, sol, astra]) => sol - astra); return [list.length, (sum(list) / list.length).toFixed(1)] }
  assert.deepEqual([lead(1), lead(0)], [[12, '3.2'], [11, '2.5']])
  says(2, 4, ['12월', '23개', 'GPT-6.3 Astra', '자기가 만든 답안 12개에 평균 3.2점', 'GPT-6 Astra가 만든 답안 11개에 2.5점', '말할 수 없습니다'], ['December', 'GPT-6.3 Astra', '23', '3.2 points more on average to 12 answers of its own', '2.5 more to 11 answers by GPT-6 Astra', 'cannot say either way'])
  // Whose answers these were, and how many of its own the grader has graded since August 31.
  assert.deepEqual(['exp048', 'exp049'].map((run) => facts.tally.find((row) => row[0] === run)[8]), ['gpt-6-astra', 'gpt-5.6-sol'])
  assert.equal(sum(facts.tally.filter((row) => row[8] === 'gpt-5.6-sol').map((row) => row[3] + row[4])), 275)
  for (const [note, words] of [[ko, ['12개에 평균 3.2점', 'GPT-6 Astra가 만든 답안 11개에 평균 2.5점', '804개 가운데 275개']], [en, ['3.2 points on average to 12', '2.5 to 11 answers by GPT-6 Astra', '275 of the 804']]]) for (const word of words) assert.ok(note.evidence.find((source) => source.id === 'second-grader').detail.includes(word), word)
})

test('section 3: what the program did not pass on', async () => {
  const [slides, sounds] = ['2ea2e5b5', '38889c3b'].map((id) => facts.moved.repaired.find(([task]) => task === id).slice(1).map((value) => (value + 1e-9).toFixed(1)))
  says(3, 1, ['맨 아래 두 줄', '3개', `${slides[0]}점이었다가 ${slides[1]}점`, `${sounds[0]}점에서 ${sounds[1]}점`], ['3 dots', 'bottom two rows', `from ${slides[0]} to ${slides[1]}`, `from ${sounds[0]} to ${sounds[1]}`])
  assert.match(messageOf('dd1306e5730ee0c70a6bdcf6a3f4077f3c3d9b33'), /read as 186 characters of\nslide titles while the fifteen-row table[\s\S]*An archive was an unreadable binary/)
  // The stage plot: told of 1 page and nothing else, four times. Then told that it lies on its side.
  for (const file of four) { const item = itemIn(file, 'f9a1c16c', 'orientation is landscape'); assert.deepEqual([item.awarded_score, item.evidence], [0, '"kind": "pdf", "page_count": 1']) }
  assert.deepEqual([itemIn(experts, 'f9a1c16c', 'orientation is landscape').awarded_score, itemIn(experts, 'f9a1c16c', 'orientation is landscape').evidence], [2, '"orientation": "landscape"'])
  // What we had told the grader to do when it finds nothing, in the instructions of that day and in today's, and that its reasons were not kept.
  const instructions = '6ad789a7e482a56f004bc8c24ce0c604679c30b5'
  const [thenSaid, nowSays] = [instructions, NOW].map((commit) => gitShow(commit, 'batch-runner/prompts/grader_judge_v2.md').split('\n'))
  assert.match(thenSaid.slice(31, 34).join(' '), /If a tool call returns nothing useful, say so in +`reasoning` and return `fail`/)
  assert.match(nowSays[39], /If nothing can ground a verdict, return `fail`/)
  assert.match(thenSaid[72], /"verdict": "pass" \| "partial" \| "fail"/)
  assert.equal(execFileSync('git', ['log', '--format=%H', `${instructions}..dd1306e5730ee0c70a6bdcf6a3f4077f3c3d9b33`, '--', 'batch-runner/prompts/grader_judge_v2.md'], { cwd: fileURLToPath(new URL('../../..', import.meta.url)), encoding: 'utf8' }), '', 'other instructions were in force on August 28')
  assert.ok(four.every((file) => file.tasks.every((task) => task.items.every((item) => item.judge_raw_response === null && !('reasoning' in item)))))
  // The coding rules: 144 paragraphs as the reason for "more than 6 pages".
  const coding = four.map((file) => itemIn(file, 'c2e8f271', 'no longer than 6 pages'))
  assert.ok(coding.every((item) => item.verdict === 'fail' && item.evidence.includes('"paragraph_count": 144')))
  assert.match(itemIn(experts, 'c2e8f271', 'no longer than 6 pages').evidence, /"converted_page_count": 5/)
  says(3, 2, ['우리가 지시문에', '1쪽짜리 PDF', '6쪽', '144개', '네 번 모두 미충족', '5쪽'], ['our own instructions', '1 page', '6 pages', '144 paragraphs', 'all four times', '5 pages'])
  assert.deepEqual([dayOf('df473c0948c62e7c4fc6511b9ffc7c607e3fa48f'), facts.page_questions.length], ['2026-08-29', 12])
  says(3, 3, ['8월 29일', '2점', '12개'], ['August 29', '2 points', '12 items'])
  // The change calls the 5 answers that were marked down on length the right length. By our own count two of them are over the limit.
  assert.match(gitShow('df473c0948c62e7c4fc6511b9ffc7c607e3fa48f', 'batch-runner/core/tools/read_deliverable.py'), /Five were marked down and the gold answers were the right length\./)
  const five = [...then('tasks/rebuilding_grading_task/PR3_GOLD_CEILING.md').matchAll(/^\| `([0-9a-f]{8})-[0-9a-f-]{27}` \| [^|]*쪽[^|]* \| (?:fail|partial) \|/gm)].map(([, id]) => id)
  const over = facts.page_questions.filter(([task, , , verdicts]) => five.includes(task) && verdicts[4] === 0).map(([task, , , , , , pages]) => [task, pages])
  assert.deepEqual([five.length, over], [5, [['f84ea6ac', 2], ['1b1ade2d', 4]]])
  for (const [note, words] of [[ko, '5개가 모두 알맞은 길이였다고 적혀 있지만, 8월 31일에 센 값으로는 2개가 정한 쪽수를 넘습니다(논문 조사 요약 2쪽, 조달 절차 문서 4쪽)'], [en, 'the 5 expert answers marked down on length were all the right length, but by the count of August 31 two of them are over the limit (the scan of research papers with 2 pages and the sourcing workflow with 4)']]) assert.ok(note.evidence.find((source) => source.id === 'page-count').detail.includes(words), words)

  // The rule that lost the Word file.
  const rule = '1f4082e3b08c51b1c5fcfd12da605b4b542481d0'
  assert.equal(dayOf(rule), '2026-08-29')
  assert.match(messageOf(rule), /정답이 잘못된 형식이라 거절당하는 과제: 6 → 0\./)
  const line = itemIn(experts, '27e8912c', 'is provided in Word (.docx) format').criterion.toLowerCase()
  const source = gitShow(rule, 'batch-runner/core/deliverable_selector.py')
  assert.ok(source.includes('_STANDALONE = r"(?<!\\S)"') && source.includes('(rf"(single|exactly one|final|primary|deliverable).*{_STANDALONE}\\.docx|single microsoft word|single word file", WORD_EXTENSIONS)'))
  assert.match(line, /(single|exactly one|final|primary|deliverable).*\.docx|single microsoft word|single word file/) // before
  assert.doesNotMatch(line, /(single|exactly one|final|primary|deliverable).*(?<!\S)\.docx|single microsoft word|single word file/) // since
  assert.deepEqual([...four, experts].map((file) => Math.round(taskIn(file, '27e8912c').pct)), [94, 94, 93, 93, 61])
  assert.deepEqual(taskIn(experts, '27e8912c').selected_deliverables.support_artifacts.map((path) => path.split('.').at(-1)), ['docx'])
  says(3, 4, ['네 번 모두 93점이나 94점', '8월 31일에 61점', '8월 29일에', '6개', '"Word (.docx)"', 'PDF만'], ['four times, at 93 or 94', 'August 31 it got 61', 'August 29', '6 expert answers', '"Word (.docx)"', 'only the PDF'])

  // A repair of September 22 knows one sentence with parentheses, and the rubric has another.
  assert.equal(dayOf('a8872bb1db11fa7420ca1e83e1efb66f853c5127'), '2026-09-22')
  const today = gitShow(NOW, 'batch-runner/core/deliverable_selector.py')
  assert.ok(today.includes('r"\\bdeliverable (?:is|must be) "') && today.includes('_STANDALONE = r"(?<!\\S)"'))
  assert.doesNotMatch(line, /\bdeliverable (?:is|must be) (?:(?:provided|submitted|delivered) )?(?:(?:as|in) )?(?:a )?(?:single )?(?:microsoft )?word \(\.docx\)/)

  // Found by a program and read one by one, so a lower bound. The state of the fault on the day of publication, and no promise.
  const graded = sum(facts.tally.map((row) => row[3] + row[4]))
  assert.deepEqual([graded, facts.called_missing.length, facts.tally[0][3] + facts.tally[0][4]], [804, 26, 185])
  // The one that was found last: a picture was asked for, the program graded the script that draws it.
  const board = taskIn(grade('', 'exp035_codex_foundry_full220__judge_gpt-5_6-sol'), 'b1a79ce1')
  assert.deepEqual([board.selected_deliverables.primary_targets.flatMap((target) => target.paths), board.selected_deliverables.support_artifacts].map((paths) => paths.map((path) => path.split('.').at(-1))), [['py'], ['png']])
  const wanted = board.items.find((item) => /PNG file format/.test(item.criterion))
  assert.ok(wanted.verdict === 'fail' && wanted.evidence.includes('generate_moodboard.py'))
  // For that one the fault is gone since November 6: graded again, the picture was read. The picking of files has not changed since.
  const mended = '788fdfcc51099d7082d79a0e86328a4bb3a6756c'
  assert.equal(dayOf(mended), '2026-11-06')
  assert.equal(gitShow(mended, 'batch-runner/core/deliverable_selector.py'), today)
  const again = itemIn(NOVEMBER_9, 'b1a79ce1', 'PNG file format')
  assert.ok(again.awarded_score === 5 && again.max_score === 5 && again.evidence.includes('music_video_moodboard.png'))
  // For the others it is not: the change picks the same files as before for the other answers of exp035, and what experts' answers lost, later answers to the same tasks lost too.
  const chosenAnew = JSON.parse(then('batch-runner/docs/run_records/exp035_parity_selection_20261106.json')).ordered_task_ids.map((id) => id.slice(0, 8))
  assert.deepEqual(facts.called_missing.filter(([id, run]) => run === 'exp035' && chosenAnew.includes(id)), [['b1a79ce1', 'exp035', 'png']])
  const since = facts.called_missing.filter(([, run]) => facts.tally.find((row) => row[0] === run)[1] > '2026-11-06')
  assert.ok(since.length === 18 && since.every(([, , kind]) => kind !== 'png'))
  assert.ok(facts.called_missing.filter(([, run]) => run === 'expert').every(([id]) => since.some(([task]) => task === id)))
  for (const [note, words] of [[ko, '11월 6일의 수정(788fdfc)'], [en, 'change of November 6 (788fdfc)']]) assert.ok(note.evidence.find((source) => source.id === 'rule-change').detail.includes(words), words)
  assert.deepEqual([facts.tally[0][1], facts.tally.at(-1)[1]], ['2026-08-31', '2026-12-23'])
  says(3, 5, ['8월 31일부터 12월 23일까지', '묶음 21개', '전문가의 것까지 804개', '적어도 26개', '사람이 아니라 AI 도우미가 하나씩 두 번', '2026년 12월 24일에도 이 오류는 남아 있고, 공개된 점수도 그대로입니다', '그림 파일을 빼놓는 경우만 11월에 고쳤습니다(26개 중 1개)'], ['21 sets', 'August 31 and December 23', '804', 'at least 26', 'AI assistants, not people, read each case twice', 'As of December 24, 2026, this fault is still there, and the published grades are unchanged', 'Only the case of a left-out picture was fixed, in November (1 of the 26)'])
})

test('section 4: points that were never graded', async () => {
  const [first, later] = facts.same_answer_again.f1be6436
  assert.deepEqual([first, later], [[24.4, 45, 54.2, 17, 47], [30.75, 74, 41.6, 0, 47]])
  assert.deepEqual([((100 * 24.4) / 45).toFixed(1), ((100 * 30.75) / 74).toFixed(1)], ['54.2', '41.6'])
  assert.equal(Math.floor((Date.parse('2026-08-22T23:17:06Z') - Date.parse('2026-08-19T18:40:46Z')) / 86_400_000), 3)
  for (const [source, at] of [['1c967673', '2026-08-19T18:40:46Z'], ['595c7254', '2026-08-22T23:17:06Z']]) assert.equal(taskIn(grade('', `src_${source}`), 'f1be6436').graded_at, at)
  says(4, 1, ['8월 19일', '45점 가운데 24.4점', '54.2점', '47개 가운데 17개', '3일 뒤', '74점 가운데 30.75점', '41.6점'], ['24.4 of 45', 'August 19', '54.2', '47 items, 17', '3 days later', '30.75 of 74', '41.6'])
  // The spring market: what it needed, what the program allows, and the two ends of what the grade can be.
  const market = taskIn(await grade('', 'exp051_sol_ctl25'), 'a73fbc98')
  const open = market.items.filter((item) => item.score_excluded)
  assert.deepEqual(new Set(open.map((item) => item.evidence)), new Set(['task_visual_budget_exceeded:required_calls=136,cap=112']))
  const missing = sum(open.map((item) => item.max_score))
  const whole = market.total_max + missing
  assert.ok(open.every((item) => item.max_score > 0) && Math.abs(missing / whole - 0.5) < 0.01)
  assert.deepEqual([market.pct, (100 * market.total_awarded) / whole, (100 * (market.total_awarded + missing)) / whole].map(Math.round), [94, 47, 97])
  // 34 items, and for each of them a look at every one of the 4 files.
  assert.deepEqual([open.length, new Set(open.map((item) => item.selected_paths.length)), open.length * 4], [34, new Set([4]), 136])
  says(4, 2, ['절반', '파일 4개', '34개', '136번', '112번', '94점', '47점', '97점'], ['half', '4 files', '34 such items', '136 looks', '112', '94', '47', '97'])
  // All 931 tasks of these gradings: a grade, none although files came, a 0 without being read, or no file.
  const total = (column) => sum(facts.tally.map((row) => row[column]))
  assert.deepEqual([facts.tally.length, total(2), total(3) + total(4), total(4), total(5), total(6), total(7)], [21, 931, 804, 51, 16, 2, 109])
  assert.equal(dayOf('77ec989edd758b474d56d74d620ba5b55da6b9d7'), '2026-09-01')
  says(4, 3, ['804개', '51개', '이 채점에서는', '점수가 나오지 않은 답안도 16개', '9월 1일'], ['804', '51', 'In these gradings another 16 answers got no grade', 'September 1'])
  // Only in these: six of the 16 were graded again on November 9 and have a grade there.
  const refused = grade('', 'exp035_codex_foundry_full220__judge_gpt-5_6-sol').tasks.filter((task) => task.error === 'selection_error').map((task) => task.task_id)
  assert.deepEqual(NOVEMBER_9.tasks.filter((task) => refused.includes(task.task_id)).map((task) => [task.task_id.slice(0, 8), task.pct.toFixed(1)]), [['15d37511', '65.8'], ['15ddd28d', '77.0'], ['1aecc095', '77.6'], ['9a8c8e28', '58.7'], ['aad21e4c', '89.5'], ['cebf301e', '100.0']])
})

test('section 5: twenty files opened by hand, and the test that kept passing', async () => {
  const average = (column) => (sum(facts.owner.map((row) => row[column])) / 20).toFixed(1)
  assert.deepEqual([average(2), average(3), average(4)], ['4.4', '3.1', '2.6'])
  assert.deepEqual([facts.owner.filter((row) => row[2] === 5).length, facts.owner.some((row) => row[3] === 5)], [14, false])
  // The grader of June had no picture check and was no milder than the one of August.
  assert.equal((sum(facts.owner_other_gradings.map((row) => row[1])) / 20).toFixed(1), '2.5')
  const { tasks: june } = grade('', 'exec__judge_gpt-5_4__rubric_v2_tools.json')
  for (const [task, score] of facts.owner_other_gradings) { const item = june.find((one) => one.task_id.startsWith(task)).items.find((one) => /^\s*overall formatting and style/i.test(one.criterion) && one.max_score > 0); assert.ok(Math.abs(item.awarded_score - score) < 0.006 && !item.visual_provenance?.length, task) }
  says(5, 1, ['6월', '20개', '5월', '14개에 5점', '4.4점', '3.1점', 'GPT-5.4는 평균 2.5점', '8월', '2.6점'], ['June', '20', 'May', '14', '5 points', '4.4', '3.1', 'GPT-5.4 gave 2.5', '2.6 in August'])

  const found = then('tasks/0601_monday/bug2_selection.md')
  assert.match(found, /\*\*4건\*\*이 실제 파일 오선택으로 확인됐고, 그중 reference 오선택 \*\*3건\*\*/)
  const step = '73b91978ce58a589d68293cd60870d0d2ea82dfa'
  assert.equal(dayOf(step), '2026-06-03')
  assert.match(gitShow(step, 'batch-runner/tests/test_deliverable_selector.py'), /def test_gold_20_selector_targets_match_owner_targets/)
  says(5, 2, ['20개 가운데 4개', '3개', '6월 3일', '20개'], ['4 of the 20', '3', 'June 3', '20'])

  // Until July 22 the test read the original texts. Since then this task has one sentence and no item of the rubric.
  const change = 'a82776113d617b3fa4bd12c480f36b51cd7b16a3'
  assert.equal(dayOf(change), '2026-07-22')
  const path = 'batch-runner/tests/test_deliverable_selector.py'
  assert.match(gitShow(`${change}~1`, path), /instruction=task\["prompt"\],\n +rubric_items=task\["rubric_items"\]/)
  assert.match(gitShow(`${change}~1`, path), /train-00000-of-00001\.parquet/)
  const { tasks } = JSON.parse(gitShow(NOW, 'batch-runner/tests/fixtures/deliverable_selector_contract_v1.json'))
  assert.deepEqual([tasks['27e8912c'].instruction, tasks['27e8912c'].rubric_items], ['Provide two separate deliverable files: one Word document and one PDF.', []])
  says(5, 3, ['7월 22일', '우리가 쓴 한 문장', '워드 하나와 PDF 하나', '"Word (.docx)"', '8월 29일', '계속 통과했습니다'], ['July 22', 'one sentence of our own', 'one Word document and one PDF', '"Word (.docx)"', 'August 29', 'kept passing'])
})

test('section 6: how far to trust it, what chance does, and what is corrected', async () => {
  assert.equal(sum(experts.tasks.map((task) => task.items.length)), 8816)
  says(6, 1, ['말할 수 없습니다', '정답표가 없어서', '파일이 있는지, 몇 쪽인지처럼 파일을 보면 바로 아는 것뿐', '한 회사의 모델', '영어'], ['cannot say how often', 'no list of right verdicts', 'settled by looking at the files, such as whether a file was there or how many pages it has', 'one company', 'in English'])
  const gaps = facts.done_twice.map(([, november, december]) => Math.abs(december - november)).sort((a, b) => a - b)
  assert.deepEqual([gaps.length, ((gaps[21] + gaps[22]) / 2).toFixed(1), gaps.filter((gap) => gap > 10).length, facts.by_chance['doing-again'][9].toFixed(1)], [44, '2.7', 4, '4.6'])
  says(6, 2, ['44개', '11월과 12월', '2.7점', '4개는 10점', '10개', '100번에 5번은 평균이 4.6점 넘게'], ['44', 'November', 'December', '2.7', '4 tasks', '10', '10 tasks', 'more than 4.6 points apart in 5 of 100 tries'])
  // The correction of December 25: the task that moved furthest is the one whose December answer holds the rubric's own words.
  const furthest = facts.done_twice.find(([, november, december]) => Math.abs(december - november) === gaps.at(-1))
  assert.deepEqual([furthest[0], facts.by_chance_without_the_largest.toFixed(1)], ['a74ead3b', '3.3'])
  assert.match(await readRepoFile('batch-runner/docs/run_records/answer_key_on_runner_20261225.md'), /^\| a74ead3b, [^|]+\| exp051 \| 95\.88 \| The checklist's own wording/m)
  says(6, 2, ['4.6점', '12월 25일', '우연만으로 생긴 것이 아닐 가능성이 매우 큽니다', '채점표에만 있는 표현', '우리 잘못', '읽지 말라고 알려 주지도 않았습니다', '3.3점'], ['4.6 points', 'December 25, 2026', 'very likely not chance alone', 'wording that stands only in the rubric', 'our mistake', 'nothing told it not to', '3.3'])
  // It names its source, and the task by the record's own number.
  assert.deepEqual(ko.sections[5].paragraphCitations[1], ['exp003-grades', 'rubric-within-reach'])
  for (const note of [ko, en]) assert.match(note.evidence.find((source) => source.id === 'rubric-within-reach').detail, /a74ead3b/)
  assert.deepEqual([ko.sections[5].points.length, en.sections[5].points.length], [2, 2])

  // The two settings stand in the grade files and in no request: the file that makes the requests does not know them.
  assert.deepEqual([experts.judge.temperature, experts.judge.seed], [0, 42])
  assert.doesNotMatch(gitShow(NOW, 'batch-runner/core/tool_calling_judge.py'), /\btemperature\b|\bseed\b/)
  assert.equal(dayOf('99f5750d1a5876af1dff37205c517fef953bce87'), '2026-05-21')
  // Before that day no call that carried them reached a model.
  assert.match(gitShow('99f5750d1a5876af1dff37205c517fef953bce87', 'batch-runner/tests/test_grader.py'), /where every judge call failed with\n +'Responses\.create\(\) got an unexpected keyword argument seed'/)
  // Our own report took the missing file for the ordinary movement, and did not see where the page count of Word was used.
  const report = then('tasks/rebuilding_grading_task/320-three-gaps-that-closed.md').split('\n')
  assert.ok(report.slice(68, 72).join(' ').includes('쓰이지 않았다') && report.slice(148, 152).join(' ').includes('고친 것이 없는 과제이고'))
  assert.equal(experts.tasks.flatMap((task) => task.items).filter((item) => item.evidence?.includes('"converted_page_count"')).length, 42)
  assert.match(then('tasks/rebuilding_grading_task/320-three-gaps-that-closed.md'), /94\.34% → 61\.32%[\s\S]{0,60}고친 것이 없는 과제이고 경로도 그대로다/)
  const about = (note) => note.evidence.find((source) => source.id === 'page-story').detail
  for (const [text, words] of [[ko.sections[5].callout, ['temperature 0과 seed 42', '전해진 적은 없습니다']], [en.sections[5].callout, ['temperature 0 and seed 42', 'never reached the model']], [about(ko), ['149~152행', '워드 파일이 빠진', '69~72행', '42개']], [about(en), ['Lines 149 to 152', 'missing Word file', 'Lines 69 to 72', '42 items']]]) for (const word of words) assert.ok(text.includes(word), word)
})

test('what the note must not say', () => {
  const textOf = (note) => [note.title, note.dek, note.thesis, ...note.background.paragraphs, ...note.sections.flatMap((section) => [section.heading, ...section.paragraphs, ...(section.points ?? []), section.callout ?? '']), ...note.evidence.flatMap(({ label, detail }) => [label, detail])]
  // The average of the experts is never set beside the average of an AI's own answers, and no grader is called the better one.
  for (const [note, own, better] of [[ko, /평균은? 7[0-8]|평균은? 8[5-9]/, /더 정확한 채점|채점을 더 잘/], [en, /average of (?:7[0-8]|8[5-9])/, /better grader|more accurate/i]]) for (const text of textOf(note)) {
    assert.doesNotMatch(text, better)
    if (text.includes('79.5')) assert.doesNotMatch(text, own)
  }
  // No repair is promised, and nothing is said of money.
  for (const text of [...textOf(ko), ...textOf(en)]) assert.doesNotMatch(text, /고칠 예정|곧 고|will be fixed|plan to fix|[$₩]\d|\d달러/)
  // The owner is named by the role, without a pronoun.
  for (const text of textOf(en)) assert.doesNotMatch(text, /\b(?:his|her|he|she)\b/i)
  // The limit a reader meets first is that nobody knows how often the grader is right.
  for (const [language, words] of [['ko', '모릅니다'], ['en', "don't know"]]) assert.ok(noteText[language].entries.find((entry) => entry.slug === ko.slug).limit.includes(words))
  assert.match(ko.thesis, /얼마나 자주 맞는지는 말할 수 없습니다\.$/)
  assert.match(en.thesis, /we cannot say how often the grader is right\.$/)
})
