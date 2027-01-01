// The charts of "The AI gave full marks. How much had it seen?", counted again.
//
// The build reads data/notes/charts/what-the-checker-saw.yaml. Here the same
// numbers come from the four published grade files themselves, and by other
// fields where there are some: the pages from what the renderer wrote down, the
// verdicts from the points, the kind of a look from the ending of the file, and
// the times from the report and the grade files, not from the readout. What was
// sorted by reading is held against the words of the items. A test for each
// chart also holds the names: with two of them swapped the numbers are the same.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, groupBy, shownCharts } from '../note-charts-set.mjs'
import { importSource, readRepoFile } from '../note-text.mjs'

const { draw } = await importSource('scripts/__tests__/fixtures/note-charts-entry.tsx')

const SLUG = 'what-the-checker-saw'
everyChartIsRecounted(SLUG, import.meta.url)

/** One task is left out of this note. It is dropped before anything is counted. */
const isLeftOut = (id) => id.startsWith('0818571f')
const { repositories } = await importSource('src/data/repositories.ts')
const read = (path) => JSON.parse(gitShow(repositories['gdpval-realworks'], path))

/** The 211 tasks of exp042 that the grader was asked about, put together from its parts: a second attempt takes the place of the first. */
const tasks = (() => {
  const { parts } = read('data/grades/_composite/exp042_sol_full220.json')
  const all = new Map()
  for (const { grade_id: id } of parts) for (const task of read(`data/grades/${id}.json`).tasks) if (!isLeftOut(task.task_id)) all.set(task.task_id.slice(0, 8), task)
  assert.equal(all.size, 219)
  return new Map([...all].filter(([, task]) => task.error === null && task.judge_input_tokens > 0))
})()
assert.equal(tasks.size, 211)

const ending = (path) => path.split('.').at(-1).toLowerCase()
const isDocument = (look) => ['pdf', 'xlsx', 'docx', 'pptx'].includes(ending(look.path))
const isFilm = (look) => ending(look.path) === 'mp4'
const pagesOf = ({ renderer_metadata: { source_page_count: own, converted_page_count: printed } }) => own ?? printed
const items = [...tasks].flatMap(([task, { items: own }]) => own.filter((item) => item.verdict !== 'judge_error').map((item) => ({ task, id: item.rubric_item_id.slice(0, 8), item, looks: item.visual_provenance ?? [] })))
/** Items answered with a picture of a single document. */
const onOneDocument = items.filter(({ looks }) => looks.length === 1 && isDocument(looks[0]))
const saidNo = (list) => list.filter(({ looks }) => looks[0].vision.verdict === 'fail')
const noOnLonger = saidNo(onOneDocument).filter(({ looks }) => pagesOf(looks[0]) > 1)
const itemOf = (task, id) => items.find((one) => one.task === task && one.id === id)
const sum = (values) => values.reduce((all, value) => all + value, 0)
const middle = (values) => { const own = [...values].sort((a, b) => a - b); return (own[Math.floor((own.length - 1) / 2)] + own[Math.ceil((own.length - 1) / 2)]) / 2 }

/** Points as a share of what the item is worth: all, some or none. A deduction that was not made took no points and gave none. */
const markOf = ({ awarded_score: points, max_score: possible }) => (points === 0 || possible < 0 ? 'none' : points === possible ? 'full' : 'part')

const shown = async (id) => (await shownCharts(SLUG)).find((one) => one.id === id)
/** The rows of a table as a reader sees them. */
const rowsOf = ({ table }) => table.rows.map((row) => row.map(String).join(' | '))
/** What each colour and look of a drawing is called. */
const keysOf = ({ legend }) => legend.map(({ role, look, name }) => [role, look, name].filter(Boolean).join(' '))
/** Holds that these words stand in the drawing one below the other: a heading, and a row under it. */
const downThe = (view, words) => {
  const drawing = draw(view.layout(712).draw())
  const heights = words.map((word) => { const at = drawing.indexOf(`>${word}`); assert.ok(at > 0, `"${word}" is not in the drawing`); return Number(drawing.slice(drawing.lastIndexOf('<text', at), at).match(/ y="([\d.]+)"/)[1]) })
  assert.ok(heights.every((height, index) => !index || height > heights[index - 1]), `${words.join(', ')} stand at ${heights}`)
}

/** What was sorted by reading, from the data file. */
const sorted = YAML.parse(await readRepoFile(`data/notes/charts/${SLUG}.yaml`))

test('seen-travel-plan-checks: 39 items, and the seven pictures are all of page one of the same file', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['seen-travel-plan-checks']
  const { items: own, total_max: points } = tasks.get('f5d428fd')
  const looked = own.filter((item) => item.perception_called)
  assert.equal(points, 53)
  assert.deepEqual([numbers.items, numbers.looked, numbers.words, numbers.lost], [own.length, looked.length, own.length - looked.length, own.filter((item) => item.awarded_score === 0).length])
  assert.deepEqual([numbers.items, numbers.looked, numbers.both, numbers.alone], [39, 7, 2, 5])
  assert.ok(looked.every((item) => item.visual_provenance.length === 1 && item.visual_provenance[0].scope.page === 1 && pagesOf(item.visual_provenance[0]) === 2))
  assert.equal(new Set(looked.map((item) => item.visual_provenance[0].source_sha256)).size, 1)
  // Alone: the grader called no tool that reads.
  assert.equal(looked.filter((item) => !item.tools_used.some((tool) => /read/.test(tool))).length, numbers.alone)
  assert.deepEqual(data.groups.flat().map(([id]) => id).sort(), own.map((item) => item.rubric_item_id.slice(0, 8)).sort())
  // Each name in the chart is a name for what that item asks.
  const asks = { '768250b0': /at least one photo/, '63ba568c': /no day missing an image/, '3fed7820': /^Overall formatting and style/, c87f4e3d: /watermark/, '34cf503a': /exactly 2 pages/, '5193c3c9': /centered within the header on page 1/, '27efd8af': /subtitle.*page 2/i, '806e13e1': /Highbourne Cay/, b697b52c: /safety/, fc679e70: /royalty‑free|permissive licenses/ }
  for (const [id, words] of Object.entries(asks)) assert.match(own.find((item) => item.rubric_item_id.startsWith(id)).criterion, words, id)
  const [chart] = await shownCharts(SLUG)
  for (const language of ['ko', 'en']) {
    const { marks } = chart.view(language).layout(712)
    assert.equal(new Set(marks.map((mark) => mark.name)).size, own.length, 'two squares have the same name')
    assert.equal(marks.filter((mark) => mark.same === -1).length, 2, 'the two items about the daily photo light up together')
  }
  assert.deepEqual(rowsOf(chart.view('en')), ['Words alone | 32 | 39 | 42', 'Words and picture | 2 | 2 | 2', 'Picture alone | 5 | 8 | 9'])
})

test('seen-pages-of-every-file: 185 files, 1,432 pages, and of each only the first was looked at', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['seen-pages-of-every-file']
  const files = new Map()
  for (const { task, looks } of items) for (const look of looks.filter(isDocument)) {
    assert.deepEqual(Object.values(look.scope), [1], `${task} was shown another page`)
    const key = `${task} ${look.source_sha256} ${look.path}`
    files.set(key, { kind: ending(look.path), pages: pagesOf(look), looks: (files.get(key)?.looks ?? 0) + 1 })
  }
  const all = [...files.values()]
  const pagesShown = (most, of = () => 1) => sum(all.map((file) => Math.min(file.pages, most) * of(file)))
  assert.deepEqual([numbers.files, numbers.pages, numbers.single, numbers.looks, numbers.most], [all.length, pagesShown(Infinity), all.filter((file) => file.pages === 1).length, sum(all.map((file) => file.looks)), Math.max(...all.map((file) => file.pages))])
  assert.deepEqual([numbers.files, numbers.pages, numbers.single, numbers.looks], [185, 1432, 41, 556])
  const pairs = (list) => list.map((pair) => pair.join()).sort()
  ;['pdf', 'xlsx', 'docx', 'pptx'].forEach((kind, place) => assert.deepEqual(pairs(data.kinds[place].map(([, pages, looks]) => [pages, looks])), pairs(all.filter((file) => file.kind === kind).map((file) => [file.pages, file.looks])), kind))
  // Files with pages that the grader was to read and that have no picture at all.
  const wanted = [...tasks].flatMap(([task, { selected_deliverables: { primary_targets: targets } }]) => [...new Set(targets.flatMap((target) => target.paths))].filter((path) => isDocument({ path })).map((path) => `${task} ${path}`))
  const seen = new Set(items.flatMap(({ task, looks }) => looks.map((look) => `${task} ${look.path}`)))
  assert.equal(numbers.unseen, wanted.filter((file) => !seen.has(file)).length)
  // The slider says what the page counts give, at both ends and in between.
  const chart = (await shownCharts(SLUG)).find((one) => one.id === 'seen-pages-of-every-file')
  for (const language of ['ko', 'en']) {
    const control = chart.control(language)
    assert.deepEqual([control.from, control.start, control.to], [0, 1, numbers.most])
    for (const shown of [0, 1, 2, 5, 20, 90]) {
      const said = control.says(shown).replace(/,/g, '').match(/\d+/g).map(Number)
      const whole = all.filter((file) => file.pages <= shown).length
      assert.deepEqual([...said].sort((a, b) => a - b), [shown, 185, whole, pagesShown(shown, (file) => file.looks)].sort((a, b) => a - b), control.says(shown))
      const { rows } = chart.view(language, shown).table
      assert.equal(sum(rows.map((row) => Number(row[4]))), pagesShown(shown))
      assert.equal(sum(rows.map((row) => Number(row[5]))), whole)
    }
    // The first page of a file was looked at once for every item that needed it, and the line under the title says how often that was in all.
    assert.ok(chart.words[language].description.includes(String(numbers.looks)), language)
  }
  assert.deepEqual(rowsOf(chart.view('en', 1)), ['PDF | 82 | 526 | 31 | 82 | 23', 'Excel | 55 | 576 | 90 | 55 | 8', 'Word | 33 | 188 | 33 | 33 | 9', 'PowerPoint | 15 | 142 | 19 | 15 | 1'])
})

test('seen-first-look-and-mark: no "no" on a single page, 133 on longer documents, and 107 of them earned points', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['seen-first-look-and-mark']
  const [ANSWERS, MARKS] = [['pass', 'partial', 'fail'], ['full', 'part', 'none']]
  for (const [place, own] of [onOneDocument.filter(({ looks }) => pagesOf(looks[0]) === 1), onOneDocument.filter(({ looks }) => pagesOf(looks[0]) > 1)].entries()) {
    assert.equal(sum(data.panels[place].map((row) => row[2])), own.length)
    for (const [answer, verdict] of ANSWERS.entries()) for (const [mark, name] of MARKS.entries()) {
      const count = own.filter(({ item, looks }) => looks[0].vision.verdict === verdict && markOf(item) === name).length
      assert.equal(data.panels[place].find((row) => row[0] === answer && row[1] === mark)?.[2] ?? 0, count, `${verdict}, ${name}`)
    }
  }
  assert.equal(saidNo(onOneDocument).length, noOnLonger.length, 'there is a "no" on a single page')
  assert.deepEqual([numbers.items, numbers.single, numbers.longer, numbers.no, numbers.full, numbers.part, numbers.none, numbers.some], [356, 41, 315, 133, 84, 23, 26, 107])
  // Sorted by reading: 9 whose subject was on page one. In the other 124 the picture check says that something is not there.
  const listed = new Set(sorted.onPageOne.map((pair) => pair.join()))
  assert.equal(noOnLonger.filter(({ task, id }) => listed.has(`${task},${id}`)).length, 9)
  const others = noOnLonger.filter(({ task, id }) => !listed.has(`${task},${id}`))
  assert.equal(others.length, 124)
  for (const { task, id, looks: [{ vision }] } of others) assert.match(`${vision.evidence} ${vision.reasoning}`, /\bno\b|\bnot\b|only|neither|none|absent|without|lacks|nothing|cannot|unrelated|different structure/i, `${task} ${id}`)
  // Left out of the chart, as its caption says: items answered with several files. There a single page did get a "no", for something that is in another of the files.
  const several = items.filter(({ looks }) => looks.length > 1).flatMap(({ looks }) => looks.filter((look) => isDocument(look) && pagesOf(look) === 1 && look.vision.verdict === 'fail'))
  assert.equal(several.length, 18)
  assert.deepEqual(keysOf((await shown('seen-first-look-and-mark')).view('en')), ['a Yes', 'context Partly', 'none No'])
  // Picture files are seen whole, and there the answer can be no.
  const pictures = items.flatMap(({ task, looks }) => looks.filter((look) => ['png', 'jpg', 'jpeg'].includes(ending(look.path))).map((look) => ({ file: task + look.path, no: look.vision.verdict === 'fail' })))
  assert.deepEqual([numbers.pictures, numbers.pictureLooks, numbers.pictureNo], [new Set(pictures.map((one) => one.file)).size, pictures.length, pictures.filter((one) => one.no).length])
})

test('seen-how-sure-it-was: 99% in the middle for documents, 86% for films', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['seen-how-sure-it-was']
  const sureOf = (list) => list.map(({ looks }) => Math.round(looks[0].vision.confidence * 100))
  const onFilms = saidNo(items.filter(({ looks }) => looks.length === 1 && isFilm(looks[0])))
  assert.deepEqual([numbers.files, numbers.films], [noOnLonger.length, onFilms.length])
  assert.deepEqual([numbers.fileMiddle, numbers.filmMiddle, numbers.surest], [middle(sureOf(noOnLonger)), middle(sureOf(onFilms)), sureOf(noOnLonger).filter((sure) => sure === 99).length])
  assert.deepEqual([numbers.fileMiddle, numbers.filmMiddle], [99, 86])
  assert.deepEqual(data.answers.slice(0, data.files).map(([, sure]) => sure).sort(), sureOf(noOnLonger).sort())
  assert.deepEqual(data.answers.slice(data.files).map(([, sure]) => sure).sort(), sureOf(onFilms).sort())
  for (const [, sure, step] of data.answers) assert.ok(sure >= data.steps[step] && sure < (data.steps[step + 1] ?? 100))
  // "Spread out": no step holds a third of the answers on films, while one holds most of those on documents.
  const most = (from, to) => Math.max(...data.steps.map((_, step) => data.answers.slice(from, to).filter((row) => row[2] === step).length))
  assert.ok(most(data.files) <= onFilms.length / 3 && most(0, data.files) > noOnLonger.length * 0.8)
  const [head, ...rest] = [(await shown('seen-how-sure-it-was')).view('en').table].flatMap(({ head: names, rows }) => [names, ...rows])
  assert.deepEqual([head.slice(1), rest.at(-1).map(String)], [['Longer documents', 'Videos'], ['99', String(numbers.surest), String(sureOf(onFilms).filter((sure) => sure === 99).length)]])
})

test('seen-stills-of-a-film: six stills of the ad do not fit their label, and the picture check read on them what the drawing shows', async () => {
  const { numbers, data: { ad, shot } } = (await builtCharts(SLUG))['seen-stills-of-a-film']
  const filmOf = (task) => items.filter((one) => one.task === task).flatMap(({ looks }) => looks.filter(isFilm))
  for (const [task, film] of [['c94452e4', ad], ['a941b6d8', shot]]) for (const { renderer_metadata: { source_duration_s: seconds, sampled_timestamps_s: printed } } of filmOf(task)) {
    assert.equal(film.seconds, seconds)
    assert.deepEqual(film.stills.map(([at]) => at), printed)
    film.stills.forEach(([at], index) => assert.ok(Math.abs(at - (seconds * index) / 12) < 0.001, 'the stills are not at every twelfth of the length'))
  }
  // From the edit list and the build scripts the AI left beside its films, typed here a second time: the frames at which a text begins, at 30 a second, and the full pictures.
  const [BEGINS, FULL] = [[[0, 0], [27, 1], [86, 2], [141, 3], [206, 4], [275, 5], [336, 0], [336 + 0.15 * 30, 6], [336 + 1.3 * 30, 7]], 60]
  const textAt = (frame) => BEGINS.findLast(([from]) => (from === 0 ? 0 : from + 0.01) <= frame)[1]
  for (const [printed, shown, still, screen] of ad.stills) {
    const frame = Math.round(printed * 30 * 100) / 100
    const full = Math.floor(frame / FULL) * FULL
    assert.deepEqual([shown, still, screen], [full / 30, textAt(full), textAt(frame)], `the still labeled ${printed}`)
  }
  assert.deepEqual([numbers.wrong, ad.stills.filter(([, , still, screen]) => still !== screen).map(([printed]) => printed)], [6, [1.25, 3.75, 5, 7.5, 11.25, 13.75]])
  // Four of the six that fit in their text come from an earlier moment all the same, so the legend speaks of the text and not of the screen.
  assert.deepEqual(ad.stills.filter(([printed, shown, still, screen]) => still === screen && printed !== shown).map(([printed]) => printed), [2.5, 6.25, 8.75, 12.5])
  for (const [language, name] of [['ko', /글자가 같음$/], ['en', /^Same text /]]) assert.match((await shown('seen-stills-of-a-film')).view(language).legend[0].name, name)
  assert.deepEqual(shot.stills.map(([, shown]) => shown), Array(12).fill(0))
  assert.ok(Math.abs(shot.vanishes - (135 * 1001) / 24000) < 0.001)
  // The picture check wrote down which text it could read on which still, without knowing any of this.
  const readOn = { '9db95bbf': [1, [2.5, 3.75]], '69d7c330': [2, [5]], da9bdad4: [3, [6.25, 7.5]], '6d9d61d8': [4, [8.75]], '480126ca': [5, [10, 11.25]], '2b7df7cc': [6, [12.5, 13.75]] }
  for (const [id, [text, printed]] of Object.entries(readOn)) {
    const { evidence } = itemOf('c94452e4', id).looks[0].vision
    assert.deepEqual([...evidence.matchAll(/(\d+\.\d\d)s/g)].map(([, at]) => Number(at)), printed, evidence)
    assert.deepEqual(ad.stills.filter(([, , still]) => still === text).map(([at]) => at), printed)
  }
  assert.match(itemOf('c94452e4', 'ed879641').looks[0].vision.evidence, /t=1\.25s frame shows only a dark textured image; source text first appears at t=2\.50s/)
  const [first, last] = [rowsOf((await shown('seen-stills-of-a-film')).view('en'))].map((rows) => [rows[1], rows.at(-1)])[0]
  assert.deepEqual([first, last], ['The ad | 1.25 | 0 | none | 1', 'The vanishing | 7.80 | 0 | opening picture | Gone'])
  // Films in all, and those whose full pictures nobody knows.
  assert.equal(new Set(items.flatMap(({ task, looks }) => looks.filter(isFilm).map((look) => task + look.path))).size, numbers.films)
  assert.equal(numbers.others, numbers.films - 2)
})

test('seen-how-far-a-mark-could-move: 0.6 points for the average, 36.5 for one task', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['seen-how-far-a-mark-could-move']
  // Asks for something that has to be looked at. The items were sorted by reading them; this only holds the list against their words.
  const EYES = /chart|graph|image|visual|screenshot|diagram|heatmap|color|icon|plot|map\b/i
  const given = sorted.needsEyes.map(([task, id]) => itemOf(task, id))
  for (const { task, id, item, looks } of given) {
    assert.ok(noOnLonger.some((one) => one.task === task && one.id === id) && item.awarded_score > 0, `${task} ${id}`)
    assert.match(item.criterion, EYES, `${task} ${id}`)
    assert.equal(looks[0].vision.verdict, 'fail')
  }
  const behind = items.filter(({ item }) => item.awarded_score === 0 && /^this PDF also carries \d+ embedded image\(s\) whose content is not in the text above/.test(item.evidence ?? ''))
  const pageOne = sorted.pageOneOnly.map(([task, id]) => itemOf(task, id))
  for (const { task, id, item, looks: [{ vision }] } of pageOne) assert.equal(item.evidence, vision.evidence, `${task} ${id} has other evidence than the picture of page one`)
  const refused = [...behind, ...pageOne]
  assert.deepEqual([numbers.given, numbers.refused, behind.length], [given.length, refused.length, 11])
  assert.deepEqual([given.length, refused.length], [71, 17])
  const other = (list, change) => [...groupBy(list, (one) => one.task)].map(([task, own]) => { const { pct, total_max: possible } = tasks.get(task); return [task, pct, pct + (100 * sum(own.map(({ item }) => change(item)))) / possible, own.length] })
  const [falls, rises] = [other(given, (item) => -item.awarded_score), other(refused, (item) => item.max_score)]
  for (const [drawn, made] of [[data.falls, falls], [data.rises, rises]]) {
    assert.equal(drawn.length, made.length)
    for (const [task, now, then, count] of made) {
      const row = drawn.find((one) => one[0] === task)
      assert.ok(Math.abs(row[1] - now) < 0.06 && Math.abs(row[2] - then) < 0.06 && row[3] === count, task)
    }
    const changes = drawn.map(([, now, then]) => Math.abs(then - now))
    assert.ok(changes.every((change, index) => !index || change <= changes[index - 1] + 0.11), 'the rows are not sorted by how far they move')
  }
  assert.deepEqual([numbers.falls, numbers.rises, numbers.drawn, numbers.twice], [14, 9, 21, 2])
  const average = (list) => (sum(list.map(([, now, then]) => Math.abs(then - now))) / tasks.size).toFixed(1)
  assert.deepEqual([average(falls), average(rises)], ['0.6', '0.2'])
  assert.deepEqual([numbers.down, numbers.most], ['0.6', Math.max(...falls.map(([, now, then]) => now - then)).toFixed(1)])
  const view = (await shown('seen-how-far-a-mark-could-move')).view('en')
  downThe(view, ['With items that earned points unseen', 'Work-time slides', 'With items that got 0 for something not shown', 'Heat shield', 'Rental damage'])
  assert.deepEqual(keysOf(view), ['ink Grade it got', 'none If it had gone the other way'])
})

test('seen-making-and-checking-time: grading took longer in 155 of 211 tasks, and the more items the more often', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['seen-making-and-checking-time']
  // Another record of the same runs: the report has the time to make the files, the grade file the time to grade them.
  const report = new Map(read('batch-runner/results/exp042_sol_full220/report/report_data.json').task_results.filter((row) => !isLeftOut(row.task_id)).map((row) => [row.task_id.slice(0, 8), row.latency_ms / 60_000]))
  const own = [...tasks].map(([task, { grading_wall_time_ms: ms, items: { length: count } }]) => ({ task, making: report.get(task), grading: ms / 60_000, count }))
  const longer = (list) => list.filter((one) => one.grading > one.making).length
  assert.deepEqual([numbers.tasks, numbers.longer, numbers.making, numbers.checking], [own.length, longer(own), middle(own.map((one) => one.making)).toFixed(1), middle(own.map((one) => one.grading)).toFixed(1)])
  assert.deepEqual([numbers.longer, numbers.making, numbers.checking], [155, '8.7', '12.3'])
  const [few, between, many] = [own.filter((one) => one.count <= numbers.few), own.filter((one) => one.count > numbers.few && one.count < numbers.many), own.filter((one) => one.count >= numbers.many)]
  assert.deepEqual([numbers.fewTasks, numbers.fewLonger, numbers.manyTasks, numbers.manyLonger], [few.length, longer(few), many.length, longer(many)])
  const [low, mid, high] = [few, between, many].map((list) => longer(list) / list.length)
  assert.ok(low < mid && mid < high)
  assert.deepEqual(keysOf((await shown('seen-making-and-checking-time')).view('en')), [`a outline ${numbers.few} items or fewer`, 'a In between', `ink ${numbers.many} items or more`])
  // The three named dots.
  const at = (place) => own.toSorted((a, b) => (a.task < b.task ? -1 : 1))[place]
  assert.equal(at(data.plan).task, 'f5d428fd')
  assert.equal(at(data.slowestCheck).grading, Math.max(...own.map((one) => one.grading)))
  assert.equal(at(data.slowestMaking).making, Math.max(...own.map((one) => one.making)))
  assert.equal(numbers.again, read('data/grades/_composite/exp042_sol_full220.json').retry_replaces.length)
})
