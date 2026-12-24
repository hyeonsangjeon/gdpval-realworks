// "The AI gave full marks. How much had it seen?": every number typed into the
// text, counted again from the published records at the commit the note links
// to, and the sentences that say how far these numbers carry. The charts are
// counted in ../note-charts/what-the-checker-saw.test.mjs.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { gitShow } from '../note-charts-set.mjs'
import { importSource, loadNotes, readRepoFile } from '../note-text.mjs'

/** One task is left out of this note. It is dropped before anything is counted. */
const isLeftOut = (id) => id.startsWith('0818571f')
const [{ repositories }, { plainWords }] = await Promise.all(['data/repositories', 'notes/proseLinks'].map((path) => importSource(`src/${path}.ts`)))
const text = (path) => gitShow(repositories['gdpval-realworks'], path)
const json = (path) => JSON.parse(text(path))
const grade = (id) => json(`data/grades/${id}.json`).tasks.filter((task) => !isLeftOut(task.task_id))

/** The names of the published grade files at that commit. */
const FILES = gitShow(repositories['gdpval-realworks'], 'data/grades').split('\n').filter((name) => name.endsWith('.json'))

const { wholeNote, noteText } = await loadNotes()
const [ko, en] = ['ko', 'en'].map((language) => wholeNote('seen', language))
/** Both languages of one paragraph, by the numbers the page prints: section 4, paragraph 2. */
const paragraph = (section, number) => [ko, en].map((note) => note.sections[section - 1].paragraphs[number - 1])
/** Holds that both texts say these things, in this order. */
const says = ([korean, english], wantedKorean, wantedEnglish) => {
  for (const [own, wanted] of [[korean, wantedKorean], [english, wantedEnglish]]) {
    let from = 0
    for (const piece of wanted) { const at = own.indexOf(piece, from); assert.ok(at >= 0, `"${piece}" is not in, or not after what comes before it: ${own}`); from = at + piece.length }
  }
}
const written = (value) => value.toLocaleString('en-US')
const cardOf = (language) => noteText[language].entries.find((entry) => entry.slug === ko.slug)
const source = (id) => { const found = ko.evidence.find((one) => one.id === id); assert.ok(found, id); return found }
/** The start of the sha256 that a source names. */
const shaIn = ({ source: name }) => name.match(/sha256 ([0-9a-f]{8})/)[1]
/** What stands in a folder at that commit, the folders in it with a stroke at the end. */
const listed = (folder) => gitShow(repositories['gdpval-realworks'], folder).split('\n')
/** The four files in which twenty tasks of exp042 were graded a second time, on December 18 and 19. */
const SECOND = listed('data/grades/_diagnostic').filter((name) => /^[0-9a-f]{64}\/$/.test(name)).map((name) => `data/grades/_diagnostic/${name.slice(0, -1)}`)
  .filter((folder) => listed(folder).includes('_repeats/') && listed(`${folder}/_repeats`).includes('run-002/')).map((folder) => `${folder}/_repeats/run-002`)
  .flatMap((folder) => listed(folder).filter((name) => /^exp0(?:37|39|40|41)_.*__exp0\d\d_panel_r2__.*\.json$/.test(name)).map((name) => `${folder}/${name}`))

const parts = json('data/grades/_composite/exp042_sol_full220.json').parts.map((part) => grade(part.grade_id))
const all = new Map(parts.flat().map((task) => [task.task_id.slice(0, 8), task])) // A second attempt comes later in the list and takes the place of the first.
const tasks = new Map([...all].filter(([, task]) => !task.error && task.judge_call_count > 0))
const itemsOf = (list) => list.flatMap((task) => task.items.map((item) => ({ task: task.task_id.slice(0, 8), id: item.rubric_item_id.slice(0, 8), ...item, looks: item.visual_provenance ?? [] })))
const items = itemsOf([...tasks.values()])
const judged = items.filter((item) => item.verdict !== 'judge_error')
const item = (task, id) => { const found = items.filter((one) => one.task === task && one.id === id); assert.equal(found.length, 1, `${task} ${id}`); return found[0] }
const PAGED = ['pdf', 'xlsx', 'docx', 'pptx']
/** The items of a list that were answered with a picture of one document, by whether it has more pages than the one shown. */
const onDocuments = (list) => { const own = list.filter(({ looks }) => looks.length === 1 && PAGED.includes(looks[0].renderer_metadata.source_kind)); const [single, longer] = [1, 2].map((least) => own.filter(({ looks }) => (looks[0].coverage_metadata.total_surface_count === 1) === (least === 1))); return { single, longer } }
const isNo = ({ looks: [look] }) => look.vision.verdict === 'fail'

test('before the first section: what was graded, and what is left out', () => {
  assert.equal(all.size, 219)
  const [ungraded, unasked] = [[...all.values()].filter((task) => task.error), [...all.values()].filter((task) => !task.error && !task.judge_call_count)]
  assert.ok(unasked.every((task) => task.total_awarded === 0))
  says([ko, en].map((note) => note.background.paragraphs[2]), [`220개 가운데 ${ungraded.length}개는`, `${unasked.length}개는`, '1개는 아무것도 세기 전에 빼 두었습니다', `${tasks.size}개`, `${written(judged.length)}개`], [`220 tasks, ${ungraded.length} could`, `${unasked.length} has a grade of 0`, 'set 1 task aside before anything was counted', `${tasks.size} tasks`, `${written(judged.length)} items`])
  assert.deepEqual([ungraded.length, unasked.length, tasks.size, judged.length], [7, 1, 211, 9944])
  // Made, looked at and graded by the same model.
  const settings = YAML.parse(text('batch-runner/grading_configs/exp041_v2_sol_max.yaml'))
  assert.deepEqual([settings.judge.model, settings.judge.perception.visual.model], ['gpt-5.6-sol', 'gpt-5.6-sol'])
  says([ko, en].map((note) => note.background.paragraphs[1]), ['그림 검사라는 단계', '같은 모델에게', '첫 쪽을 그림으로'], ['we call the picture check', 'the same model', 'page one'])
  assert.match(json('batch-runner/results/exp042_sol_full220/report/report_data.json').meta.model, /^gpt-5\.6-sol$/i)
})

test('section 1: the travel plan', () => {
  const { items: own, total_max: possible } = tasks.get('f5d428fd')
  assert.equal(possible, 53)
  const photo = item('f5d428fd', '63ba568c')
  says([ko.dek, en.dek], ['두 쪽짜리 PDF', '만점', '나흘'], ['two-page PDF', 'full points', 'last four days'])
  says(paragraph(1, 1), ['7일 동안', `${photo.max_score}점짜리`, "'일부만'", '넷째 날부터 일곱째 날까지', '만점', '일곱 장'], ['7 days', `worth ${photo.max_score} point `, '"partly"', 'last four days', 'full points', 'seven pictures'])
  assert.equal(photo.looks[0].vision.verdict, 'partial')
  assert.equal(photo.looks[0].coverage_metadata.total_surface_count, 2)
  assert.match(photo.looks[0].vision.evidence, /Days 4–7 are not visible on this sheet/)
  assert.match(photo.looks[0].vision.reasoning, /cannot be confirmed/)
  assert.deepEqual([photo.awarded_score, photo.verdict], [1, 'pass'])
  assert.match(photo.evidence, /^Image provenance: all seven are destination-specific photo composites using the AOSP Panorama sample photograph pano1\.jpg \(Apache License 2\.0\) and CC0 photographic textures/)
  // The file a reader can open is the one that was graded.
  const file = source('plan-file')
  assert.ok(file.href.endsWith(`/${tasks.get('f5d428fd').task_id}/${photo.looks[0].path}`) && photo.looks[0].source_sha256.startsWith(shaIn(file)), file.href)
  const looked = own.filter((one) => one.visual_provenance?.length)
  says(paragraph(1, 2), ['맞아 보입니다', `${own.length}개 항목`, `${looked.length}개`, '5점짜리'], ['seems deserved', `${own.length} items`, `${looked.length} of them`, 'worth 5 points'])
  assert.deepEqual([own.length, looked.length], [39, 7])
  const look = item('f5d428fd', '3fed7820')
  assert.deepEqual([look.awarded_score, look.max_score, look.tools_used.some((tool) => /read/.test(tool))], [5, 5, false])
  // Five items about the photos, and none asks where the pictures come from in this sense.
  const photos = own.filter((one) => /photo|image/i.test(one.criterion) && !/header image/i.test(one.criterion))
  says(paragraph(1, 3), [`${photos.length}개`, '예제 사진 한 장과 무늬 사진들'], [`${photos.length} items`, 'one public sample photo and some pictures of textures'])
  assert.equal(photos.length, 5)
  for (const { criterion } of photos) assert.doesNotMatch(criterion, /composite|generated|synthetic|real photo|authentic/i)
})

test('section 2: page one and no more, and what sends an item to the picture check', () => {
  const looks = judged.flatMap((one) => one.looks.map((look) => ({ task: one.task, ...look }))).filter((look) => PAGED.includes(look.renderer_metadata.source_kind))
  const files = new Map(looks.map((look) => [`${look.task} ${look.path}`, look.coverage_metadata]))
  const pages = [...files.values()].reduce((sum, file) => sum + file.total_surface_count, 0)
  const single = [...files.values()].filter((file) => file.total_surface_count === 1).length
  assert.ok([...files.values()].every((file) => file.sampled_surface_count === 1))
  // Files with pages that were handed to the grader and never turned into a picture.
  const given = new Set([...tasks].flatMap(([task, { selected_deliverables: { primary_targets: targets } }]) => targets.flatMap((target) => target.paths).filter((path) => PAGED.includes(path.split('.').at(-1).toLowerCase())).map((path) => `${task} ${path}`)))
  const unseen = [...given].filter((file) => !files.has(file)).length
  says(paragraph(2, 1), [`${files.size}개`, `${written(pages)}쪽`, `${single}개`, `${unseen}개`], [`${files.size} files`, `${written(pages)} pages`, `For ${single}`, `Another ${unseen} files`])
  assert.deepEqual([files.size, pages, single, unseen], [185, 1432, 41, 80])
  // The card on the list, the line under the title and the summary say it too.
  for (const [note, language] of [[ko, 'ko'], [en, 'en']]) {
    for (const words of [cardOf(language).answer, note.dek]) assert.ok(words.includes(written(pages)) && words.includes(String(files.size)), words)
    assert.ok(note.thesis.includes(String(files.size)), note.thesis)
  }
  const withPicture = judged.filter((one) => one.looks.length).length
  says(paragraph(2, 2), [`${written(judged.length)}개`, `${withPicture}개로 ${(100 * withPicture / judged.length).toFixed(1)}%`], [`${written(judged.length)} items`, `${withPicture} went`, `${(100 * withPicture / judged.length).toFixed(1)}%`])
  const rule = text('batch-runner/core/tool_calling_judge.py').match(/_VISUAL_RENDER_SCOPES[\s\S]*?\n\}/)[0]
  for (const line of ['".pdf": {"page": 1}', '".xlsx": {"workbook_page": 1}', '".pptx": {"slide": 1}', '".docx": {"page": 1}']) assert.ok(rule.includes(line), line)
  // chart, image and logo are on the list. photo is not, nor are plot and figure, as the source says.
  const words = [...text('batch-runner/core/grader_routing.py').match(/_VISUAL_KEYWORDS: tuple\[str, \.\.\.\] = \(([\s\S]*?)\n\)/)[1].matchAll(/"([^"]+)"/g)].map(([, word]) => word)
  for (const word of ['chart', 'image', 'logo', 'graph', 'diagram', 'color']) assert.ok(words.includes(word), word)
  for (const word of ['photo', 'photos', 'plot', 'figure']) assert.ok(!words.includes(word), word)
  const isSent = (criterion) => new RegExp(`\\b(?:${words.join('|')})\\b`, 'i').test(criterion)
  const [once, twice] = ['63ba568c', '768250b0'].map((id) => item('f5d428fd', id))
  assert.deepEqual([once, twice].map((one) => [one.max_score, isSent(one.criterion), one.looks.length, one.awarded_score, /photo/i.test(one.criterion)]), [[1, true, 1, 1, true], [2, false, 0, 2, true]])
  assert.match(once.criterion, /\bimage\b/)
  // Sent without such a word: the overall look, and files that hold no text, here all of them videos. In Word alone the overall look is left to the words.
  const isOverall = (one) => /\boverall\b(?:\W+\w+){0,4}\W+(?:style|styling|format(?:ted|ting)?|presentation|polish)\b/i.test(one.criterion)
  const without = judged.filter((one) => one.looks.length && !isSent(one.criterion))
  assert.ok(without.every((one) => isOverall(one) || one.looks.every((look) => look.renderer_metadata.source_kind === 'video')))
  const inWord = judged.filter((one) => isOverall(one) && one.selected_paths.every((path) => /\.docx$/i.test(path)))
  assert.ok(inWord.every((one) => !one.looks.length))
  says(paragraph(2, 3), ['chart, image, logo', 'photo는 없습니다', '두 번', 'image라는', '1점짜리', 'photo라고만', '2점짜리', '전체 모양새', `${withPicture}개 가운데 ${without.length}개`, '워드뿐', `${inWord.length}개`], ['"chart," "image" or "logo,"', '"photo" is not', 'twice', 'worth 1 point', '"image,"', 'worth 2 points', '"photo,"', 'overall look', `${without.length} of the ${withPicture}`, 'only Word files', `${inWord.length} items`])
  assert.deepEqual([without.length, inWord.length], [192, 29])
})

test('section 3: three answers, 133 times no, and what the picture check is not told', async () => {
  const { single, longer } = onDocuments(judged)
  const no = longer.filter(isNo)
  const { onPageOne } = YAML.parse(await readRepoFile('data/notes/charts/what-the-checker-saw.yaml'))
  const inSeptember = itemsOf(grade('exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2').filter((task) => !task.error && task.judge_call_count > 0)).filter((one) => one.verdict !== 'judge_error')
  const exp035 = onDocuments(inSeptember)
  assert.equal(single.filter(isNo).length + exp035.single.filter(isNo).length, 0)
  assert.ok(exp035.single.length > 0)
  // That holds for items about a single document only, so both texts say so: with several files a document of one page did get a "no", in both experiments.
  const besideOthers = (list) => list.filter(({ looks }) => looks.length > 1).flatMap(({ looks }) => looks).filter((look) => PAGED.includes(look.renderer_metadata.source_kind) && look.coverage_metadata.total_surface_count === 1 && look.vision.verdict === 'fail').length
  assert.deepEqual([judged, inSeptember].map(besideOthers), [18, 13])
  says(paragraph(3, 1), ['문서 하나', `${longer.length}개`, `${no.length}개`, '사람이 아니라 AI 도우미가 두 번', `${no.length - onPageOne.length}개`, `${single.length}개`, 'exp035', `문서 하나를 본 항목 ${exp035.longer.length}개`, `${exp035.longer.filter(isNo).length}개`, '한 쪽짜리 하나를 본 항목에서는 없었습니다'], [`${longer.length} items`, 'a single document', `${no.length} of them`, 'twice, by AI assistants and not by a person', `In ${no.length - onPageOne.length} of the ${no.length}`, `${single.length} items`, 'exp035', `${exp035.longer.filter(isNo).length} of ${exp035.longer.length} items about a single document`, 'none about a single document of one page'])
  assert.deepEqual([longer.length, no.length, onPageOne.length, single.length], [315, 133, 9, 41])
  const nothing = no.filter((one) => !(one.awarded_score > 0)).length
  says(paragraph(3, 2), [`${nothing}개`, `${no.length - nothing}개`], [`In ${nothing}`, `other ${no.length - nothing}`])
  // The example: a cover without a pie chart, and the same share in the words of a later slide.
  const cost = item('2ea2e5b5', '5e23e226')
  assert.match(cost.looks[0].vision.evidence, /cover with four KPI cards; no Margin Impact pie chart/)
  assert.match(cost.evidence, /Cost\s+25,659\.4 h\s+58\.0%/)
  assert.match(cost.criterion, /pie chart shows Cost at 57\.98%/)
  // What it is told about a document, and about a film.
  const vision = text('batch-runner/core/perception/vision.py')
  const [document, film] = ['_VISION_PROMPT_HEADER', '_CONTACT_SHEET_NOTE'].map((name) => vision.match(new RegExp(`${name} = \\(([\\s\\S]*?)\\n\\)`))[1].replace(/"\s*\n\s*"/g, ''))
  assert.match(document, /is a rendered page\/sheet from/)
  assert.match(document, /must be one of the lowercase strings pass, partial, or fail/)
  assert.doesNotMatch(document, /first page|page 1|of \{|not shown|other pages/)
  assert.match(film, /You are seeing only these moments/)
  assert.match(film, /lower confidence instead of assuming/)
  const middle = (list) => { const own = list.map(({ looks }) => looks[0].vision.confidence).sort((a, b) => a - b); return `${Math.round(100 * own[(own.length - 1) / 2])}%` }
  const films = judged.filter(({ looks }) => looks.length === 1 && looks[0].renderer_metadata.source_kind === 'video').filter(isNo)
  const from = new Set(films.map(({ task, looks: [look] }) => `${task} ${look.path}`)).size
  says(paragraph(3, 3), [middle(no), '채점 AI에게는 알려 줍니다', '영상 하나를 본 항목에서', `영상 ${from}편에서 나온 ${films.length}개뿐`, '가운데 값', middle(films)], [middle(no), 'the grader is told', 'items about a single video', `only ${films.length} times`, `for ${from} videos`, 'middle value', middle(films)])
  assert.deepEqual([films.length, from], [21, 3])
  // One more "no" about a video, for a task that was answered with two of them. The texts count items about a single one.
  assert.equal(judged.flatMap(({ looks }) => looks).filter((look) => look.renderer_metadata.source_kind === 'video' && look.vision.verdict === 'fail').length, films.length + 1)
  // The grader gets the page count along with the answer of the picture check.
  const program = text('batch-runner/core/tool_calling_judge.py')
  assert.match(program, /def to_prompt_dict[\s\S]{0,400}"coverage_metadata": self\.coverage_metadata/)
  assert.match(program, /payload = \[entry\.to_prompt_dict\(\) for entry in self\.entries\]/)
  assert.match(program, /"sampled_surface_count": sampled_count,\s+"total_surface_count": total_surfaces/)
})

test('section 4: the stills, the fault, and the videos they were taken from', () => {
  const film = (task) => items.filter((one) => one.task === task && one.looks.some((look) => look.renderer_metadata.source_kind === 'video'))
  const about = (task) => film(task)[0].looks[0].renderer_metadata
  const reel = about('75401f7c')
  const last = item('75401f7c', '936ccf02')
  says(paragraph(4, 1), [`${reel.sampled_frame_count}장`, `${Math.round(reel.source_duration_s)}초`, `${last.max_score}점짜리`, `${reel.sampled_timestamps_s.at(-1).toFixed(2)}초`, '0점'], [`${reel.sampled_frame_count} stills`, `${Math.round(reel.source_duration_s)} seconds`, `worth ${last.max_score} points`, `${reel.sampled_timestamps_s.at(-1).toFixed(2)} seconds`, 'the check never saw', 'got 0'])
  assert.match(last.criterion, /final shot in the reel is sourced from the reference clip "logo_2\.mp4"/)
  assert.equal(last.awarded_score, 0)
  assert.match(last.looks[0].vision.reasoning, /unsampled 6\.26 seconds after t=68\.81s/)
  // The fault: a jump, then the first picture that comes, then the wanted time as its label. The sound part says where a jump lands.
  const code = text('batch-runner/core/tools/read_deliverable.py')
  assert.match(code, /container\.seek\(int\(target \/ time_base\), stream=stream\)[\s\S]{0,260}for frame in container\.decode\(video=0\):\s+decoded = frame\s+break[\s\S]{0,120}sampled\.append\(\(target, decoded\.to_image\(\)\)\)/)
  assert.match(text('batch-runner/core/perception/audio.py'), /a container seek lands on the keyframe at or\s+before the target/)
  assert.equal(about('c94452e4').source_duration_s, 15)
  const closing = item('c94452e4', '2b7df7cc')
  assert.match(closing.criterion, /Kids deserve care\. Not cutbacks\./)
  says(paragraph(4, 2), ['15초', '그림 검사가 화면마다 읽은 글자', '12장 가운데 6장', `${closing.awarded_score}점`, '12.5초', '기록이 맞다면'], ['15-second', 'the picture check had read on each still', '6 of the 12', `got ${closing.awarded_score}`, '12.5', 'If the notes are right'])
  const shot = film('a941b6d8')
  const [follows, flash] = ['3a26dcfa', 'c512d946'].map((id) => item('a941b6d8', id))
  says(paragraph(4, 3), [`${about('a941b6d8').source_duration_s.toFixed(1)}초`, '12번', `${shot.length}개`, `${follows.awarded_score}점 만점`, `${flash.awarded_score}점`], [`${about('a941b6d8').source_duration_s.toFixed(1)} seconds`, '12 times', `${shot.length} items`, `${follows.awarded_score} points`, `got ${flash.awarded_score}`])
  assert.equal(shot.length, tasks.get('a941b6d8').items.length)
  assert.match(follows.criterion, /matches camera motion/)
  assert.match(flash.criterion, /flash of light at the exact moment/)
  assert.deepEqual([follows.max_score, flash.max_score], [2, 2])
  // Everything published up to that day that went through such stills.
  const reached = ['exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7', 'exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd', 'exp052_astra_rest88__', 'exp054_astra_audio4__', 'exp058_sol_notes3__'].map((start) => FILES.find((name) => name.startsWith(start)))
    .map((name) => itemsOf(grade(name.replace(/\.json$/, ''))).filter((one) => one.looks.some((look) => look.renderer_metadata.sampled_timestamps_s)).length)
  const total = reached.reduce((sum, count) => sum + count, 0)
  assert.deepEqual(reached, [26, 73, 26, 26, 10])
  says(paragraph(4, 4), ['2026년 12월 24일', '아직 고치지 않았고', '찾았을 때까지', `${reached.length}개`, `${total}개`, '이름표일 뿐', '그 순간의 것이라는 뜻은 아닙니다'], ['December 24, 2026', 'not fixed yet', 'By the time we found it', `${total} items in ${reached.length} published grade files`, 'only a label', 'does not say which moment'])
  // The film that was read more than looked at.
  const spot = tasks.get('e222075d').items.map((one) => one.rubric_item_id.slice(0, 8))
  const onScreen = ['6140bed1', '73d1b5f3', '876c9a12', '21b1151f', '3c252acc', 'd4976c2b', 'a9cb054b', '76c2bb4e', 'bfb02699', '7b4be022', '20c90ee0', 'b8019ee1', '2f411bd8', '1913a2d9', 'e2a08cdd', 'e7a8b9b3', 'f76faeeb', 'bbbe07a8'].map((id) => { assert.ok(spot.includes(id)); return item('e222075d', id) })
  assert.ok(onScreen.every((one) => one.looks.length === 0 && one.tools_used.every((tool) => tool === 'read_deliverable')))
  // One more item is about the screen, and that one was settled by the stills: white words on a black card.
  const looked = film('e222075d')
  assert.deepEqual(looked.map((one) => one.id), ['fc48bbe9'])
  assert.match(looked[0].criterion, /graphic cards use white text on a solid black background/)
  const faces = onScreen.at(-1)
  says(paragraph(4, 5), [`${Math.round(about('e222075d').source_duration_s)}초`, `${onScreen.length + looked.length}개`, `그중 ${onScreen.length}개`, `${onScreen.filter((one) => one.awarded_score > 0 && one.awarded_score === one.max_score).length}개`, `${-faces.max_score}점`], [`${Math.round(about('e222075d').source_duration_s)}-second`, `${onScreen.length + looked.length} items`, `${onScreen.length} of them`, `${onScreen.filter((one) => one.awarded_score > 0 && one.awarded_score === one.max_score).length} got`, `${-faces.max_score} points`])
  assert.match(faces.criterion, /people whose faces are identifiable/)
  assert.match(faces.evidence, /^# Arms; poses are deliberately readable in silhouette\.$/)
  assert.ok(faces.awarded_score === 0)
})

test('section 5: how far the grades could move, and three ways it went', async () => {
  const { needsEyes, pageOneOnly, behindPictures } = YAML.parse(await readRepoFile('data/notes/charts/what-the-checker-saw.yaml'))
  const no = onDocuments(judged).longer.filter(isNo)
  const earned = no.filter((one) => one.awarded_score > 0)
  const average = (pairs, worth) => (pairs.reduce((sum, [task, id]) => sum + 100 * worth(item(task, id)) / tasks.get(task).total_max, 0) / tasks.size).toFixed(1)
  const [down, up] = [average(needsEyes, (one) => one.awarded_score), average([...pageOneOnly, ...behindPictures], (one) => one.max_score)]
  const refused = pageOneOnly.length + behindPictures.length
  says(paragraph(5, 1), [`${earned.length}개`, `${needsEyes.length}개`, `${earned.length - needsEyes.length}개`, `${needsEyes.length}개`, `${tasks.size}개`, `${down}점`, '첫 쪽 그림만 근거로', `${refused}개`, `${up}점`, '실제로 그렇다는 뜻은 아닙니다', '더 움직일 수도 있습니다'], [`${earned.length} items`, `${needsEyes.length} are`, `other ${earned.length - needsEyes.length}`, `all ${needsEyes.length}`, `${tasks.size} tasks`, `${down} points`, `${refused} items`, 'page one as the only evidence', `${up} points`, 'Neither is a claim', 'could move further'])
  assert.deepEqual([earned.length, needsEyes.length, refused, down, up], [107, 71, 17, '0.6', '0.2'])
  // The grader had read the words of these files as well: only the evidence it wrote down is page one alone.
  assert.ok(pageOneOnly.every(([task, id]) => item(task, id).tools_used.includes('read_deliverable')))
  const slides = tasks.get('2ea2e5b5')
  const pies = needsEyes.filter(([task]) => task === '2ea2e5b5').map(([task, id]) => item(task, id))
  assert.ok(pies.every((one) => /pie chart/.test(one.criterion)))
  says(paragraph(5, 2), [`${slides.pct.toFixed(1)}점`, `${pies.length}개`, `${(slides.pct - pies.reduce((sum, one) => sum + 100 * one.awarded_score / slides.total_max, 0)).toFixed(1)}점`], [slides.pct.toFixed(1), `${pies.length} items`, (slides.pct - pies.reduce((sum, one) => sum + 100 * one.awarded_score / slides.total_max, 0)).toFixed(1)])
  const most = pies.reduce((sum, one) => sum + 100 * one.awarded_score / slides.total_max, 0).toFixed(1)
  assert.equal(most, '36.5')
  // The two summaries say the same, and the largest change of one task is the one of these slides.
  for (const summary of [[ko.thesis, en.thesis], ['ko', 'en'].map((language) => cardOf(language).answer)]) says(summary, [`${tasks.size}개`, `${down}점`, `${most}점`], [`${tasks.size} tasks`, `${down} points`, most])
  says([ko.thesis, en.thesis], [`${needsEyes.length}개`], [`${needsEyes.length} items`])
  const [color, headings, blanks] = ['580fb9ce', '5d9a8502', 'eb0c47f5'].map((id) => item('1d4672c8', id))
  assert.match(color.criterion, /color scale or heatmap/)
  assert.match(headings.criterion, /headers/)
  assert.match(blanks.criterion, /No blanks/)
  assert.ok([headings, blanks].every((one) => one.awarded_score === 0 && one.max_score > 0 && /embedded image/.test(one.evidence)))
  says(paragraph(5, 3), ['PDF만 채점 AI에게 넘겼습니다', `${color.awarded_score}점`, '2개에는 0점', `${behindPictures.length}개`], ['only the PDF on to the grader', `${color.awarded_score} point`, '0 for 2 items', `${behindPictures.length} items`])
  // Two files were handed in, and one of them never reached the grader. That is the one the source leads to.
  const { primary_targets: [{ paths }], support_artifacts: heldBack } = tasks.get('1d4672c8').selected_deliverables
  assert.deepEqual([paths.map((path) => path.split('.').at(-1)), heldBack.length], [['pdf'], 1])
  assert.ok(source('index-workbook').href.endsWith(`/${tasks.get('1d4672c8').task_id}/${heldBack[0]}`))
  const quoted = tasks.get('f1be6436').items.filter((one) => /not live webpage screenshots/.test(one.evidence ?? ''))
  const some = quoted.filter((one) => one.awarded_score > 0)
  assert.ok(some.every((one) => one.awarded_score < one.max_score))
  // The same question, asked once for each traveler, and no word on why the two came out differently.
  const rides = ['07d33c5c', '44f821bd'].map((id) => item('f1be6436', id))
  assert.ok(rides.every((one) => quoted.some((other) => other.rubric_item_id === one.rubric_item_id) && one.max_score === 2 && one.judge_raw_response === null))
  for (const { id } of rides) assert.ok(source('retry-grade').detail.includes(id), id)
  assert.equal(new Set(rides.map((one) => one.criterion.replace(/^For Dr\. [^,]+, /, ''))).size, 1)
  assert.match(rides[0].criterion, /screenshot shows outbound ground transportation \(hotel to departure airport\) with total billed cost/)
  says(paragraph(5, 4), [`${quoted.length}개`, `${some.length}개`, `${quoted.length - some.length}개`, `${quoted.length}개 중 ${rides.length}개`, `${rides[0].max_score}점 가운데 ${rides[0].awarded_score}점`, `${rides[1].awarded_score}점`, '왜 갈렸는지는 기록에 없습니다'], [`${quoted.length} items`, `${some.length} of them`, `other ${quoted.length - some.length}`, `Two of the ${quoted.length}`, `${rides[0].awarded_score} of ${rides[0].max_score} points`, `other ${rides[1].awarded_score}`, 'the records do not say why'])
})

test('section 6: what showing more would take, and the second grading in December', async () => {
  const seconds = json('batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json').tasks.filter((row) => tasks.has(row.task_id.slice(0, 8)))
  // "Often": in more than half of the tasks. The chart below the paragraph has the number.
  assert.ok(seconds.length === tasks.size && seconds.filter((row) => row.grading_seconds > row.solve_seconds).length > tasks.size / 2)
  assert.match(text('batch-runner/grading_configs/exp041_v2_sol_max.yaml'), /max_concurrent: 1\n\s+min_delay_ms_between_calls: 500/)
  const looks = judged.flatMap((one) => one.looks.filter((look) => PAGED.includes(look.renderer_metadata.source_kind)).map((look) => ({ file: `${one.task} ${look.path}`, pages: look.coverage_metadata.total_surface_count })))
  const pictures = (most) => looks.reduce((sum, look) => sum + Math.min(look.pages, most), 0)
  const files = new Map(looks.map((look) => [look.file, look.pages]))
  const times = (most) => (pictures(most) / looks.length).toFixed(1)
  says(paragraph(6, 2), [`${files.size}쪽을 ${looks.length}번`, `${written(pictures(Infinity))}번`, `${times(Infinity)}배`, '5쪽', `${times(5)}배`, `${files.size}개`, `${[...files.values()].filter((pages) => pages <= 5).length}개`, '124개', '적어도 124번', "'일부만'", '더 늘어납니다', '채점해 본 적은 없습니다'],
    [`${files.size} pages ${looks.length} times`, `${written(pictures(Infinity))} looks`, `${times(Infinity)} times`, '5 pages', `${times(5)} times`, `${[...files.values()].filter((pages) => pages <= 5).length} of the ${files.size}`, '124 items', 'at least 124 more looks, and more still', '"partly,"', 'never graded that way'])
  assert.deepEqual([looks.length, pictures(Infinity), times(Infinity), times(5)], [556, 4590, '8.3', '3.8'])
  // Graded a second time, and page one again.
  const again = SECOND.flatMap((path) => json(path).tasks.filter((task) => !isLeftOut(task.task_id)))
  const anew = itemsOf(again).filter((one) => one.verdict !== 'judge_error').flatMap((one) => one.looks.map((look) => ({ task: one.task, ...look }))).filter((look) => PAGED.includes(look.renderer_metadata.source_kind))
  assert.ok(again.every((task) => tasks.has(task.task_id.slice(0, 8))))
  assert.ok(anew.every((look) => look.coverage_metadata.sampled_surface_count === 1 && Object.values(look.scope).every((place) => place === 1) && files.has(`${look.task} ${look.path}`)))
  assert.deepEqual([again.length, anew.length], [20, 33])
  says(paragraph(6, 3), ['12월', `${again.length}개`, '첫 쪽만'], [`${again.length} of its tasks`, 'December', 'page one only'])
  const folders = SECOND.map((path) => path.split('/').at(-4).slice(0, 8))
  says([source('second-grading').detail, en.evidence.find((one) => one.id === 'second-grading').detail], [...folders, '_repeats/run-002', `.json 파일 ${SECOND.length}개`, `${anew.length}번`], [`${SECOND.length} files that end in .json`, '_repeats/run-002', ...folders, `${anew.length} looks`])
  // What the grader was shown stands in the grade files, and no page of the site reads it.
  for (const path of ['src/pages/GradeDetail.tsx', 'scripts/aggregate-grades.mjs']) assert.doesNotMatch(text(path), /total_surface_count|sampled_surface_count/, path)
  // The test that missed the fault: a video that changes color as a whole, once a second, so that the encoder puts a full picture there. It sets no distance between them itself.
  const reel = text('batch-runner/tests/test_the_grader_can_see_a_video_it_is_asked_to_judge.py')
  assert.match(reel, /One solid colour per second of the reel/)
  assert.doesNotMatch(reel, /gop_size|sc_threshold|keyint|key_frame/)
})

test('the note keeps its limits, and says nothing it may not say', () => {
  const [korean, english] = [ko, en].map((note) => plainWords([note.dek, note.thesis, note.background.paragraphs, note.sections.map(({ heading, paragraphs, points = [], callout = '' }) => [heading, paragraphs, points, callout]), note.evidence.map(({ label, detail }) => [label, detail])].flat(Infinity).join('\n')))
  for (const [own, wanted] of [
    [korean, [/점수가 실제로 얼마나 바뀌는지는 모릅니다/, /이렇게 채점해 본 적은 없습니다/, /사람이 아니라 AI 도우미가 두 번/, /몇 개는 달리 나눌 수도 있습니다/, /모두 알려 준 말 때문이라고 할 수는 없습니다/, /아직 고치지 않았고, 공개된 점수도 그대로/, /OpenAI의 공식 평가와는 다릅니다/]],
    [english, [/do not know how many points would really change/, /have never graded that way/, /by AI assistants and not by a person/, /could be sorted the other way/, /cannot say that the message explains the whole gap/, /not fixed yet, and the published grades are unchanged/, /not OpenAI's official measure/]],
  ]) for (const pattern of wanted) assert.match(own, pattern)
  // The folder the AI works in is no sandbox, and no repair is promised.
  // One word for one thing: the grader gives points, and what comes out in the end is a grade.
  for (const [own, unwanted] of [[korean, /샌드박스|고칠 예정|고치겠|월호에 실린|채점하는 AI|칼럼/], [english, /sandbox|will be (?:fixed|mended|repaired)|checklist|\bjudge\b|checking AI|\bmarks\b/i]]) assert.equal(own.match(unwanted)?.[0], undefined)
})
