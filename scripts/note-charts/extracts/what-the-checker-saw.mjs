// The numbers of the note on how much of a file the grader had seen, taken out
// of the four published grade files that make up exp042, about 24 MB together:
// three first attempts and the ten tasks that were solved a second time.
//
// Each item of a rubric keeps in `visual_provenance` which file the picture
// check was shown, how many pages that file has, and what it answered. An item
// whose `tools_used` name `read_deliverable` was decided with the words of the
// file in hand as well.

/** One task is left out of this note, as its text says. It is dropped before anything is counted. */
const LEFT_OUT = '0818571f'

const RUBRIC = 'rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf'
const grade = (run, settings, cfg, inference, source) => `data/grades/${run}__judge_gpt-5_6-sol__${settings}_v2_sol_max__cfg_${cfg}__${RUBRIC}__inference_${inference}__src_${source}__v2.2.json`
const FIRST = [
  grade('exp037_sol_first25', 'exp037', '762dc4040b4b5ba8', 'a996421bd618fbc3ccb200b9486423c6be91de4f', '87edec6c804a433a'),
  grade('exp039_sol_next98', 'exp039', 'b1d01ade7e210fe7', 'ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06', 'f5fce752e314d028'),
  grade('exp040_sol_last97', 'exp040', '6d64eb6f39edb1cd', 'e8048ec75f0c582bce29c0f7263c76e6926bbbc9', 'ee5c88d4c83496a7'),
]
const AGAIN = grade('exp041_sol_retry10', 'exp041', '44d3801699c0582d', '08ac4b300b78c0c7f56a20a23d3e6746adacf377', 'e9595b1e599952d5')
const TIMES = 'batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json'
export const reads = { 'gdpval-realworks': [...FIRST, AGAIN, TIMES] }

/** The travel plan. */
const PLAN = 'f5d428fd'
const KINDS = ['pdf', 'xlsx', 'docx', 'pptx']
const ANSWERS = { pass: 'yes', partial: 'partly', fail: 'no' }
const MARKS = { pass: 'full', partial: 'part', fail: 'none' }
/** What our program says to the grader about a PDF that holds pictures. An item with this as its written evidence got its mark for that reason. */
const BEHIND_PICTURES = 'embedded image(s) whose content is not in the text above'

const short = (id) => id.slice(0, 8)
const kindOf = (look) => look.renderer_metadata.source_kind
const pagesOf = (look) => look.coverage_metadata.total_surface_count
const order = (...keys) => (a, b) => { for (const key of keys) { const [one, other] = [key(a), key(b)]; if (one < other) return -1; if (one > other) return 1 } return 0 }
const at = (place) => (row) => row[place]

export function take({ 'gdpval-realworks': records }) {
  const tasksIn = (path) => records.json(path).tasks.filter((task) => !task.task_id.startsWith(LEFT_OUT))
  const again = tasksIn(AGAIN)
  const second = new Set(again.map((task) => task.task_id))
  // A task counts if the grader was asked about it at least once: seven have no grade, and one has a 0 that nobody gave.
  const tasks = [...FIRST.flatMap(tasksIn).filter((task) => !second.has(task.task_id)), ...again].filter((task) => !task.error && task.judge_call_count > 0)
  const items = tasks.flatMap((task) => task.items.filter((item) => item.verdict !== 'judge_error').map((item) => ({ task: short(task.task_id), id: short(item.rubric_item_id), item, looks: item.visual_provenance ?? [] })))

  const files = new Map()
  for (const { task, looks } of items) for (const look of looks) if (KINDS.includes(kindOf(look))) {
    const key = `${task}/${look.path}`
    if (!files.has(key)) files.set(key, [task, kindOf(look), pagesOf(look), 0])
    files.get(key)[3] += 1
  }
  /** Files that are pictures themselves are seen whole: for each its task, the items it was looked at for, and how often the answer was no. */
  const pictures = new Map()
  for (const { task, looks } of items) for (const look of looks) if (kindOf(look) === 'image') {
    const key = `${task}/${look.path}`
    const [, all, no] = pictures.get(key) ?? [task, 0, 0]
    pictures.set(key, [task, all + 1, no + (look.vision.verdict === 'fail' ? 1 : 0)])
  }
  /** The files the grader was to read, by kind, of which not one page was looked at. */
  const neverShown = Object.fromEntries(KINDS.map((kind) => [kind, 0]))
  for (const task of tasks) for (const path of new Set(task.selected_deliverables.primary_targets.flatMap((target) => target.paths))) {
    const kind = path.split('.').at(-1).toLowerCase()
    if (KINDS.includes(kind) && !files.has(`${short(task.task_id)}/${path}`)) neverShown[kind] += 1
  }
  /** Items that were answered with a picture of exactly one file, so that the answer can be laid beside that file's pages. */
  const ofOneFile = items.filter(({ looks }) => looks.length === 1)
  const onPages = ofOneFile.filter(({ looks: [look] }) => KINDS.includes(kindOf(look)))
  const counts = new Map()
  for (const { item, looks: [look] } of onPages) { const key = [pagesOf(look) === 1 ? 'single' : 'longer', ANSWERS[look.vision.verdict], MARKS[item.verdict]].join(); counts.set(key, (counts.get(key) ?? 0) + 1) }
  const isNo = ({ looks: [look] }) => look.vision.verdict === 'fail'
  const films = new Map()
  for (const { task, looks } of items) for (const look of looks) if (kindOf(look) === 'video') {
    const { source_duration_s: seconds, sampled_timestamps_s: printed } = look.renderer_metadata
    const key = `${task}/${look.path}`
    if (!films.has(key)) films.set(key, [task, seconds, printed])
  }
  const times = new Map(records.json(TIMES).tasks.filter((row) => !row.task_id.startsWith(LEFT_OUT)).map((row) => [short(row.task_id), row]))
  return {
    // item, what stood in front of the grader (words, both, picture), points, points possible
    plan: items.filter(({ task }) => task === PLAN).map(({ id, item, looks }) => [id, !looks.length ? 'words' : item.tools_used.includes('read_deliverable') ? 'both' : 'picture', item.awarded_score, item.max_score]),
    // task, kind of file, pages, items for which its first page was looked at
    pages: [...files.values()].sort(order((row) => KINDS.indexOf(row[1]), at(2), at(0), at(3))),
    neverShown,
    pictures: [...pictures.values()].sort(order(at(0))),
    // files of a single page or longer ones, what the picture check answered, what the item got, how many items
    answers: [...counts].map(([key, count]) => [...key.split(','), count]).sort(order((row) => ['single', 'longer'].indexOf(row[0]), (row) => ['yes', 'partly', 'no'].indexOf(row[1]), (row) => ['full', 'part', 'none'].indexOf(row[2]))),
    // The items of longer files to which the picture check said no: task, item, how sure it was (%), points, points possible
    saidNo: onPages.filter(isNo).filter(({ looks: [look] }) => pagesOf(look) > 1).map(({ task, id, item, looks: [look] }) => [task, id, Math.round(100 * look.vision.confidence), item.awarded_score, item.max_score]).sort(order(at(0), at(1))),
    // The same for films
    filmNo: ofOneFile.filter(({ looks: [look] }) => kindOf(look) === 'video').filter(isNo).map(({ task, id, looks: [look] }) => [task, id, Math.round(100 * look.vision.confidence)]).sort(order(at(0), at(1))),
    // Items that got 0 because a PDF holds pictures nobody showed the grader: task, item, points possible
    behindPictures: items.filter(({ item }) => item.verdict === 'fail' && item.evidence?.includes(BEHIND_PICTURES)).map(({ task, id, item }) => [task, id, item.max_score]).sort(order(at(0), at(1))),
    // task, length in seconds, the times printed on its stills
    films: [...films.values()].sort(order(at(0))),
    // Tasks whose first attempt broke off and that were solved a second time. Everything here is about the second.
    solvedAgain: again.length,
    // task, points, points possible, items, seconds to make the files, seconds to grade them
    tasks: tasks.map((task) => { const row = times.get(short(task.task_id)); return [short(task.task_id), Number(task.total_awarded.toFixed(4)), task.total_max, task.items.length, Math.round(row.solve_seconds), Math.round(row.grading_seconds)] }).sort(order(at(0))),
  }
}

const NOTES = 'read in the AI\'s own notes and build scripts beside the films it handed in, huggingface.co/datasets/HyeonSang/exp040_sol_last97 at e8048ec75f0c582bce29c0f7263c76e6926bbbc9, folders c94452e4 and a941b6d8 of deliverable_files. No film was opened or measured.'
export const byHand = {
  onPageOne: 'sorted by AI assistants, who read all 133 remarks of `saidNo` twice: what the item asks about does stand on page one, and the answer is no all the same. In the other 124 it does not stand there.',
  needsEyes: 'sorted by AI assistants, who read the 107 items of `saidNo` that got points twice: the item names a chart, diagram, picture, screenshot, icon, colour or marking as the thing that has to be there or be right. The other 36 also accept a table, a list or words. This is a judgment, and a few could be sorted the other way.',
  pageOneOnly: 'sorted by AI assistants, who read the 26 items of `saidNo` that got 0 twice: what the item asks about does not stand on page one, and the written evidence is the picture of page one and nothing else.',
  ad: `${NOTES} Care_Not_Cutbacks_Media_and_Edit_Notes.txt, sha256 1acc7983cf8b7ab6afb1b1fa0f6813e69e50f8dd49f126c75bfb647ad100b430, and scripts/build_spot.py, sha256 4a72442487db0e5ec97f6b033a59a6e2038c3d2799a43fa56f4e1f1507f51a18.`,
  shot: `${NOTES} build_teleport_vfx.py, sha256 694d21bc6f00cc01d6a782f602e00fc81985444cf068eebe293e1f0698d157ba.`,
}
