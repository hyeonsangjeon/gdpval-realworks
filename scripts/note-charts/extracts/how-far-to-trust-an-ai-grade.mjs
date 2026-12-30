// The numbers of the note on how far a grade can be trusted, taken out of 34
// published grade files, about 180 MB together. Git hands them over in one
// piece. They are parsed one after the other, and of each only what is needed
// is kept.
//
// "Graded both times" below means: an item that carries points (deductions are
// left out) and got a verdict in both gradings. Where two models are compared,
// or May and June, items that a fixed rule had decided are left out as well.
// The grade of an answer is worked out again on these items alone, so that an
// item which one of the two gradings left open moves nothing.

/** One task is left out of this note, as its text says. It is dropped before anything is counted. */
const LEFT_OUT = '0818571f'

const GRADES = 'data/grades'
const RUBRIC = 'rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf'
const V2 = 'v2.2.json'
const solGrade = (run, settings, cfg, inference, source) => `${run}__judge_gpt-5_6-sol__${settings}__cfg_${cfg}__${RUBRIC}__inference_${inference}__src_${source}__${V2}`
const EXP003 = 'exp003_GPT52Chat_baseline_runner_exec'

const FIRST_30 = `${GRADES}/_diagnostic/82d14ac9bf9c3ad37920fb781ee961f5e20805c52618df0d0cdb9d5e677a7e8b`
const gold30 = (source) => solGrade('exp_gold_baseline', 'gold_ceiling_30_v2_sol_max', 'd1bfc8217c9981d2', '11e7900cdcac61bc4daf59e65feb238acda98fbf', source)

/** The expert's answers: 30 of them before a repair of our reading tool, then three times in a row, and all 185 on August 31. */
export const EXPERTS = {
  before: `${FIRST_30}/_superseded/${gold30('8513975c188f31a6')}`,
  first: `${FIRST_30}/${gold30('c33d9d55703fbf5d')}`,
  second: `${FIRST_30}/_repeats/run-002/${gold30('c33d9d55703fbf5d')}`,
  third: `${FIRST_30}/_repeats/run-003/${gold30('c33d9d55703fbf5d')}`,
  all: `${GRADES}/_diagnostic/cef3a5b9f1305f19437d6ee337936a065965f979325b95a41d1001747e6bfa18/${solGrade('exp_gold_baseline', 'gold_ceiling_185_v2_sol_max', 'f9c5f7bab9bd1530', '11e7900cdcac61bc4daf59e65feb238acda98fbf', '79c2f5035c4aa826')}`,
}
/** The answers of exp003, five times. */
const [REGRADE, REGRADE_CFG, EXP003_ANSWERS] = ['regrade_exp003_v2_sol_max_score_excluded', '71c325eee0e48c13', '9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f']
export const AGAIN = {
  excerpt: `${GRADES}/${EXP003}__gpt-5_4-mini__11e7900__v1.json`,
  mini: `${GRADES}/${EXP003}__judge_gpt-5_4-mini__rubric_v2_tools_mini.json`,
  larger: `${GRADES}/${EXP003}__judge_gpt-5_4__rubric_v2_tools.json`,
  sol: `${GRADES}/${solGrade(EXP003, REGRADE, REGRADE_CFG, EXP003_ANSWERS, '1c967673eb8081a6')}`,
  solAgain: `${GRADES}/${solGrade(EXP003, REGRADE, REGRADE_CFG, EXP003_ANSWERS, '595c7254caf8fbd7')}`,
}
/** One grading by GPT-5.6 Sol for each set of answers since August 31, after the expert's: the last one published, without repeats and small checks. */
export const RUNS = Object.fromEntries([
  ['exp035_codex_foundry_full220', 'exp035_codex_foundry_full220_v2_sol_max', '89820de9d9c4e2e3', 'dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0', 'fd0db9d9d78d6d54'],
  ['exp036_sol_fixed5', 'exp036_v2_sol_max', '1794403983325602', '8708d9206ce4c9c9ba96f8bfba0745e12e597777', '6f8811acb9de0b81'],
  ['exp037_sol_first25', 'exp037_v2_sol_max', '762dc4040b4b5ba8', 'a996421bd618fbc3ccb200b9486423c6be91de4f', '87edec6c804a433a'],
  ['exp039_sol_next98', 'exp039_v2_sol_max', 'b1d01ade7e210fe7', 'ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06', 'f5fce752e314d028'],
  ['exp040_sol_last97', 'exp040_v2_sol_max', '6d64eb6f39edb1cd', 'e8048ec75f0c582bce29c0f7263c76e6926bbbc9', 'ee5c88d4c83496a7'],
  ['exp041_sol_retry10', 'exp041_v2_sol_max', '44d3801699c0582d', '08ac4b300b78c0c7f56a20a23d3e6746adacf377', 'e9595b1e599952d5'],
  ['exp043_ghcp_fixed5', 'exp043_v2_sol_max', 'c6adbdd9f7f3ca09', '059429fa2dda7d1be909140bad4d83096344d520', '6f17ba3c310b5a82'],
  ['exp044_ghcp_net5', 'exp044_v2_sol_max', '170a652443e80824', 'b37fef6c29076a7a089a53b50a79c63da7584a9a', '9bd512aba9b8b978'],
  ['exp045_ghcp_off5', 'exp045_v2_sol_max', 'd2223b8a22a631c4', 'd1d831e5d46fbdfd7fae296963896e440c9d4578', '39bf454d3596bbf5'],
  ['exp046_ghcp_net5b', 'exp046_v2_sol_max', '4e351c4cecb79415', '94120022c84ed924a4a2948b155f3412733a90c6', '01a68fca62aa4bf5'],
  ['exp047_astra_fixed5', 'exp047_v2_sol_max', '63c2f4f88ee9e3a8', 'bbe64749533e99ce96c87a411921773ce1d4827f', '14971c50fe495055'],
  ['exp048_astra_head20', 'exp048_v2_sol_max', 'fe5bab30c916773d', '3194c699e9805305dfec291a6bab265d4a985d68', 'bbfc8a0b15eba1c4'],
  ['exp049_sol_ctl20', 'exp049_v2_sol_max', '991c66cd36b556e0', 'be5134e92223595e8e4c57b573b8be62364c2052', '4ffa218163766c55'],
  ['exp050_astra_ext25', 'exp050_v2_sol_max', 'e89a5f79593da0b3', '785f585902754e710c289525b10973a41a46c3f0', 'c16b60c598dce88a'],
  ['exp051_sol_ctl25', 'exp051_v2_sol_max', '6ff9d70f7bb77591', 'a59c1c9f672a3685528687a29fd777efea6a6163', '137f59dc5579e72a'],
  ['exp052_astra_rest88', 'exp052_v2_sol_max', '054fde8e3c5df2f8', '0a8cb3983277105dd40d705a1baaf36d383da51d', '89f07c374a15e51f'],
  ['exp053_astra_rest87', 'exp053_v2_sol_max', '50e3bbc186f4bc22', '0db02c769faefc0276d100f74b443e8594c08782', 'a2ebd82f22241b95'],
  ['exp054_astra_audio4', 'exp054_v2_sol_max', '48b3d9deefe02fef', '564ff3a06fa40294cd64cda8e21859d86b4ad676', 'cd46bf48f891e104'],
  ['exp057_astra_notes3', 'exp057_v2_sol_max', '755c1385234c7e16', 'ffb6c18413e20c3852527ea98d6c094a9ad37899', 'a8d02b34a26c4eba'],
  ['exp058_sol_notes3', 'exp058_v2_sol_max', '44daba37ed12d466', '2138ad89665bfe9bd134934c54664b5c7ec18444', 'a5baae6b2623f531'],
].map(([run, ...rest]) => [run.slice(0, 6), `${GRADES}/${solGrade(run, ...rest)}`]))
/** 20 answers of November, graded a second time on December 18 and 19. */
export const LATER = Object.fromEntries([
  ['0da865d6d10ce9c3e2a505d9a221f3d609cf4bfb4e5a1fe4d9f99fcf45f7c27e', 'exp037_sol_first25', 'exp037_panel_r2', 'be367c3034f1ee1e', 'a996421bd618fbc3ccb200b9486423c6be91de4f', '9bb5203acfdd2fb9'],
  ['fd9233db152d2fa31ad6a6cb75454b9c97b72b4fa8259dbae1a1b1f590498cb8', 'exp039_sol_next98', 'exp039_panel_r2', 'f0befeaabf995c71', 'ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06', '4e5e964e7f7f2ec1'],
  ['705397470d3e2c673e83a3dca6caa28baaba0565011372b5134b4291cad20aea', 'exp040_sol_last97', 'exp040_panel_r2', '33b9fdb2a5f96d1f', 'e8048ec75f0c582bce29c0f7263c76e6926bbbc9', 'd27baf230a97e3b7'],
  ['f81b7bc2b0268c1d015aa5859f4478fe9dfae63073b9c710c86703063ce91c75', 'exp041_sol_retry10', 'exp041_panel_r2', 'a6f4951656c981ba', '08ac4b300b78c0c7f56a20a23d3e6746adacf377', '0c2dcb3e83c436f1'],
].map(([folder, run, ...rest]) => [run.slice(0, 6), `${GRADES}/_diagnostic/${folder}/_repeats/run-002/${solGrade(run, ...rest)}`]))
export const SECOND_GRADER = 'batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout_both_judges.json'
const OWNER = 'docs/human-in-the-loop/overall-style-gold.json'

export const reads = { 'gdpval-realworks': [...Object.values(EXPERTS), ...Object.values(AGAIN), ...Object.values(RUNS), ...Object.values(LATER), SECOND_GRADER, OWNER] }

// ── What a grade file says ──

const short = (id) => id.slice(0, 8)
const total = (list, of) => list.reduce((sum, one) => sum + of(one), 0)
const round = (value, digits = 2) => Number(value.toFixed(digits))
const extension = (path) => path.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()
const read = (task) => (task.selected_deliverables?.primary_targets ?? []).flatMap((target) => target.paths)
const setAside = (task) => task.selected_deliverables?.support_artifacts ?? []
/** Points of an item whose grading failed. They stand neither among the points won nor among the points there are. */
const open = (item) => item.score_excluded || item.verdict === 'judge_error'
const worth = (item) => Math.max(0, item.max_score)
/** Out of 100, from the points themselves: a grade that was rounded once is not rounded a second time. */
const gradeOf = (task) => (100 * Math.max(0, task.total_awarded)) / task.total_max

/** 0 not met, 1 partly met, 2 met, 3 no verdict */
const verdict = (item) => (open(item) ? 3 : { fail: 0, partial: 1, pass: 2 }[item.verdict])

/** all: every point graded, part: some of them, refused: the program gave up, unread: the wrong kind of file, a 0 that no grader gave, no-file: nothing was handed in */
function outcome(task) {
  if (task.error === 'no_deliverables') return 'no-file'
  if (task.selection_status === 'wrong_format_primary') return 'unread'
  if (task.error || !task.total_max) return 'refused'
  return task.items.some((item) => open(item) && worth(item) > 0) ? 'part' : 'all'
}

/** The same answers in two gradings: [task, first grade, second grade] on the items graded both times, and how many verdicts differ. */
function twice(one, other, wanted = () => true, byModel = false) {
  const later = new Map(other.map((task) => [task.id, task]))
  const count = { items: 0, changed: 0, up: 0, down: 0, looked: 0, lookedChanged: 0 }
  const answers = one.filter((task) => later.has(task.id) && wanted(task.id)).flatMap((task) => {
    const items = new Map(later.get(task.id).items.map((item) => [item.id, item]))
    const pairs = task.items.flatMap((item) => { const twin = items.get(item.id); return twin && item.worth > 0 && item.verdict !== 3 && twin.verdict !== 3 && (!byModel || (item.model && twin.model)) ? [[item, twin]] : [] })
    count.items += pairs.length
    count.changed += pairs.filter(([a, b]) => a.verdict !== b.verdict).length
    count.up += pairs.filter(([a, b]) => a.verdict === 0 && b.verdict === 2).length
    count.down += pairs.filter(([a, b]) => a.verdict === 2 && b.verdict === 0).length
    count.looked += pairs.filter(([, b]) => b.looked).length
    count.lookedChanged += pairs.filter(([a, b]) => b.looked && a.verdict !== b.verdict).length
    const most = total(pairs, ([item]) => item.worth)
    return most ? [[task.id, ...[0, 1].map((side) => round((100 * total(pairs, (pair) => pair[side].won)) / most))]] : []
  })
  return { answers, count: Object.values(count) }
}

/**
 * How far apart the averages of two equally good versions are in 95 of 100
 * tries, when each of `tasks` differences is drawn from `moves` and goes to
 * either side with the same chance. Nothing is drawn here: the sum of n such
 * differences has the n-th power of one difference's characteristic function,
 * and turning that back gives every chance exactly, in steps of 0.1 points.
 */
function widestByChance(moves, most) {
  const steps = moves.map((move) => Math.round(Math.abs(move) * 10))
  const size = 2 * Math.max(...steps) * most + 1
  const wave = Float64Array.from({ length: size }, (_, k) => total(steps, (step) => Math.cos((2 * Math.PI * k * step) / size)) / steps.length)
  return Array.from({ length: most }, (_, index) => {
    const tasks = index + 1
    const power = wave.map((value) => value ** tasks)
    /** The chance that the sum lies between -reach and reach. */
    const within = (reach) => { let sum = 2 * reach + 1; for (let k = 1; k < size; k++) sum += (power[k] * Math.sin(((2 * reach + 1) * Math.PI * k) / size)) / Math.sin((Math.PI * k) / size); return sum / size }
    let [low, high] = [0, Math.max(...steps) * tasks]
    while (low < high) { const middle = Math.floor((low + high) / 2); if (within(middle) >= 0.95) high = middle; else low = middle + 1 }
    return round(low / 10 / tasks)
  })
}

// ── The questions the note asks of them ──

const ASKS_ABOUT_PAGES = /\bpages?\b|length|orientation/i
const COUNTED = /"converted_page_count": (\d+)|"orientation": "([a-z]+)"/
const ABOUT_THE_WORD_FILE = /word document|\.docx|process section/i
const LOOKS = /^\s*overall formatting and style/i
const DESK_CHECKLIST = '27e8912c'
const SPRING_MARKET = 'a73fbc98'
/** How a rubric names a kind of file. */
const KINDS = { pdf: /\bpdf\b/i, docx: /\bword\b|\.docx|\bdocx\b/i, xlsx: /\bexcel\b|\.xlsx|workbook|spreadsheet/i, pptx: /powerpoint|\.pptx|presentation/i, png: /\bpng\b/i }

/** The kind of file an answer was asked for and had, but that the program set aside, so that the grader called it missing. */
function calledMissing(task) {
  if (outcome(task) !== 'all' && outcome(task) !== 'part') return null
  const had = new Set(read(task).map(extension))
  const aside = [...new Set(setAside(task).map(extension))].filter((kind) => KINDS[kind] && !had.has(kind))
  // An item of one sentence that failed on a look at the name or the kind of the file that was read.
  const failed = task.items.filter((item) => item.max_score > 0 && !open(item) && item.verdict === 'fail' && item.criterion.length < 230 && /"kind"|"filename"|"name"/.test(item.evidence ?? ''))
  return aside.sort().find((kind) => failed.some((item) => KINDS[kind].test(item.criterion))) ?? null
}

/** What the record itself says about a grade among the lowest ten. */
function reason(task) {
  const evidence = task.items.map((item) => item.evidence ?? '')
  if (evidence.every((text) => text.includes('File is not a zip file'))) return 'cut-off'
  if (read(task).every((path) => extension(path) === 'mp4')) return 'film-as-text'
  if (evidence.some((text) => /embedded image\(s\) whose content is not in the text/.test(text))) return 'text-in-pictures'
  if (setAside(task).length) return 'drawings-aside'
  return total(task.items, (item) => Math.min(0, item.awarded_score)) < 0 ? 'deductions' : 'none'
}

export function take({ 'gdpval-realworks': records }) {
  /** One grade file, without the task that is left out. */
  const grade = (path) => { const { tasks, graded_at: at, inference_model: model } = records.json(path); return { day: at.slice(0, 10), model, tasks: tasks.filter((task) => short(task.task_id) !== LEFT_OUT) } }
  /** What two gradings are compared by: a few numbers for each item, so that the file itself can go. */
  const slim = ({ tasks }) => tasks.map((task) => ({ id: short(task.task_id), ok: task.selection_status === 'ok' && !task.error, paths: read(task), items: task.items.map((item) => ({ id: item.rubric_item_id, worth: item.max_score, won: item.awarded_score, verdict: verdict(item), model: item.decided_by === 'judge', looked: item.visual_provenance?.length > 0 })) }))
  const only = (file, id) => file.tasks.find((task) => short(task.task_id) === id)

  // The desk checklist: 37 items, those about the Word file last, in every grading of an answer to it.
  let order = null
  const desk = []
  const deskRow = (answer, file) => {
    const task = only(file, DESK_CHECKLIST)
    order ??= [...task.items].sort((a, b) => ABOUT_THE_WORD_FILE.test(a.criterion) - ABOUT_THE_WORD_FILE.test(b.criterion))
    const own = new Map(task.items.map((item) => [item.rubric_item_id, item]))
    const wordRead = !setAside(task).some((path) => extension(path) === 'docx')
    desk.push([answer, file.day, wordRead ? 1 : 0, round(gradeOf(task)), order.map(({ rubric_item_id: id }) => verdict(own.get(id))), order.map(({ rubric_item_id: id }) => round(own.get(id).awarded_score))])
  }

  // The expert's answers.
  const experts = {}
  const pages = {}
  const answers = { a328feea: [], f1be6436: [] }
  const points = (task) => { const shut = task.items.filter(open); return [round(task.total_awarded), task.total_max, round(gradeOf(task), 1), shut.length, task.items.length] }
  const tally = []
  const partial = []
  const missing = []
  const market = []
  const count = (run, file) => {
    const kinds = ['all', 'part', 'refused', 'unread', 'no-file']
    tally.push([run, file.day, file.tasks.length, ...kinds.map((kind) => file.tasks.filter((task) => outcome(task) === kind).length), run === 'expert' ? 'expert' : file.model])
    const fair = only(file, SPRING_MARKET)
    if (fair && !fair.error) market.push([run, file.day, read(fair).length, fair.items.length, fair.items.filter(open).length])
    for (const task of file.tasks) {
      const kind = calledMissing(task)
      if (kind) missing.push([short(task.task_id), run, kind])
      const shut = total(task.items.filter(open), worth)
      const every = task.total_max + shut
      if (outcome(task) === 'part' && shut / every >= 0.1) partial.push([short(task.task_id), run, file.day, round(task.total_awarded), task.total_max, every, round(gradeOf(task), 1), round((100 * Math.max(0, task.total_awarded)) / every, 1), task.items.filter(open).length, task.items.length])
    }
  }
  let expert, lowest, deductions, calls
  for (const [name, path] of Object.entries(EXPERTS)) {
    const file = grade(path)
    experts[name] = slim(file)
    for (const task of file.tasks) for (const item of task.items) if (ASKS_ABOUT_PAGES.test(item.criterion)) (pages[`${short(task.task_id)} ${item.rubric_item_id}`] ??= []).push([name, item.max_score, verdict(item), item.awarded_score, open(item) ? null : round(100 * item.judge_confidence, 0), item.evidence?.match(COUNTED)?.slice(1).find(Boolean)])
    if (name !== 'before' && name !== 'all') answers.a328feea.push(points(only(file, 'a328feea')))
    if (name !== 'all') deskRow('expert', file)
    else {
      expert = file.tasks.map((task) => [short(task.task_id), round(gradeOf(task))])
      lowest = [...file.tasks].sort((a, b) => a.pct - b.pct).slice(0, 10).map((task) => [short(task.task_id), round(gradeOf(task), 1), reason(task)])
      const cut = file.tasks.find((task) => short(task.task_id) === lowest.find((row) => row[2] === 'deductions')[0])
      deductions = [cut.items.filter((item) => item.awarded_score < 0).length, -total(cut.items, (item) => Math.min(0, item.awarded_score)), cut.total_max]
      calls = [total(file.tasks, (task) => task.judge_call_count), total(file.tasks, (task) => task.perception_call_count)]
      count('expert', file)
      experts.last = file
    }
  }
  const lastDesk = experts.last
  delete experts.last

  // The answers of exp003.
  const again = {}
  const looks = {}
  for (const [name, path] of Object.entries(AGAIN)) {
    const file = grade(path)
    again[name] = slim(file)
    deskRow('exp003', file)
    if (name.startsWith('sol')) answers.f1be6436.push(points(only(file, 'f1be6436')))
    looks[name] = new Map(file.tasks.flatMap((task) => { const item = task.items.find((one) => LOOKS.test(one.criterion) && one.max_score > 0); return item ? [[short(task.task_id), { won: item.awarded_score, worth: item.max_score, graded: !open(item) && (name === 'excerpt' || task.selection_status === 'ok'), seen: item.visual_provenance?.length > 0, kinds: read(task).map(extension) }]] : [] }))
  }
  deskRow('expert', lastDesk)

  // Every later grading, and the 44 tasks one model did in November and again in December.
  const september = new Map()
  const november = new Map()
  const once = []
  const pairs = []
  const lateOnes = []
  for (const [run, path] of Object.entries(RUNS)) {
    const file = grade(path)
    count(run, file)
    if (['exp035', 'exp039', 'exp050', 'exp051'].includes(run)) deskRow(run, file)
    if (['exp037', 'exp039', 'exp040', 'exp041'].includes(run)) for (const task of file.tasks) if (!task.error) november.set(short(task.task_id), round(gradeOf(task)))
    if (run === 'exp035') for (const task of file.tasks) if (!task.error) september.set(short(task.task_id), round(gradeOf(task)))
    if (['exp049', 'exp051'].includes(run)) for (const task of file.tasks) {
      const id = short(task.task_id)
      if (task.error === 'no_deliverables') once.push(id)
      else pairs.push([id, november.get(id), round(gradeOf(task)), september.get(id)])
    }
    if (LATER[run]) lateOnes.push(twice(slim(file), slim(grade(LATER[run]))))
  }
  const later = { answers: lateOnes.flatMap((one) => one.answers), count: lateOnes[0].count.map((_, index) => total(lateOnes, (one) => one.count[index])) }

  // What is compared in exp003: answers that all four gradings with tools have read. In two tasks the run had ended in an error,
  // and the only file was a note our own program had written about it: those are no answers.
  const ids = again.solAgain.map((task) => task.id).filter((id) => ['mini', 'larger', 'sol', 'solAgain'].every((name) => again[name].find((task) => task.id === id).ok))
  const noAnswer = again.solAgain.filter((task) => ids.includes(task.id) && task.paths.every((path) => path.endsWith('failed_to_generate.txt'))).map((task) => task.id)
  const wanted = (id) => ids.includes(id) && !noAnswer.includes(id)
  const moved = {
    'same-day': twice(experts.first, experts.second),
    'four-days': twice(again.sol, again.solAgain, wanted),
    weeks: later,
    'mini-larger': twice(again.mini, again.larger, wanted, true),
    'larger-sol': twice(again.larger, again.solAgain, wanted, true),
    'excerpt-files': twice(again.excerpt, again.mini, wanted, true),
    repaired: twice(experts.before, experts.first),
    'program-changed': twice(experts.third, experts.all),
  }
  const { comparison } = records.json(SECOND_GRADER).second_judge
  const isNumber = (value) => /^-?\d+(?:\.\d+)?$/.test(String(value))
  // [task, grade by GPT-5.6 Sol, grade by GPT-6.3 Astra, 1 if GPT-5.6 Sol wrote the answer]
  const second = [['exp048_sol', 'exp048_a63', 0], ['exp049_sol', 'exp049_a63', 1]].flatMap(([sol, other, own]) => comparison.table_a.filter((row) => short(row.task_id) !== LEFT_OUT && isNumber(row[sol]) && isNumber(row[other])).map((row) => [short(row.task_id), Number(row[sol]), Number(row[other]), own]))

  // Items at least one of the three gradings of August 28 and 29 decided otherwise.
  const three = ['first', 'second', 'third'].map((name) => new Map(experts[name].flatMap((task) => task.items.map((item) => [`${task.id} ${item.id}`, item.verdict]))))
  const everChanged = [...three[0]].filter(([id, was]) => three.some((one) => one.get(id) !== was)).map(([id]) => three.map((one) => one.get(id)))

  const owner = records.json(OWNER).items.map(({ task_id: id, kind, machine, owner_score: score }) => {
    const [may, august] = ['excerpt', 'solAgain'].map((name) => looks[name].get(short(id)))
    if (may.won !== machine.v1_mini) throw new Error(`${short(id)}: the review sheet has another score of May`)
    return [short(id), august.kinds.includes(kind) ? kind : august.kinds[0], may.won, score, round(august.won, 2), august.seen ? 1 : 0]
  })
  const others = owner.map(([id]) => [id, round(looks.larger.get(id).won), round(looks.sol.get(id).won)])
  const full = (one) => { const graded = [...one.values()].filter((look) => look.graded); return [graded.filter((look) => look.won >= look.worth).length, graded.length] }

  const moves = ['same-day', 'four-days', 'weeks'].flatMap((name) => moved[name].answers).map(([, from, to]) => to - from)
  const rewritten = pairs.map(([, from, to]) => to - from)
  const chance = [moves, rewritten].map((list) => widestByChance(list, 60))
  const largest = Math.max(...rewritten.map(Math.abs))
  const withoutLargest = widestByChance(rewritten.filter((move) => Math.abs(move) < largest), 60)

  return {
    // [task, grade] of the expert's answers, August 31, and what the record says of the ten lowest
    expert, lowest,
    // Of the one that lost most to deductions: how many, their points, the points of its rubric
    deductions,
    calls_for_185_answers: calls,
    // [task, grade, grade again]: the grades on the items graded both times
    moved: Object.fromEntries(Object.entries(moved).map(([name, { answers: list }]) => [name, list])),
    // [items graded both times, other verdict, not met then met, met then not met, items the picture check looked at the second time, other verdict among those]
    verdicts: Object.fromEntries(Object.entries(moved).map(([name, { count: six }]) => [name, six])),
    // The two changes of model again, with the items that a fixed rule had decided counted in: [items graded both times, other verdict]
    verdicts_with_rules: Object.fromEntries([['mini-larger', again.mini, again.larger], ['larger-sol', again.larger, again.solAgain]].map(([name, one, other]) => [name, twice(one, other, wanted).count.slice(0, 2)])),
    second_grader: second,
    no_answer: noAnswer,
    // Of all items, those with another verdict at least once in three gradings; and those that went between met and not met
    three_gradings: { items: three[0].size, changed: everChanged.length, 'met-and-not-met': everChanged.filter((own) => own.includes(0) && own.includes(2)).length },
    // [task, item, points, verdicts in five gradings, points given, how sure the grader was, pages counted by the program or the shape of the page]
    page_questions: Object.entries(pages).filter(([, five]) => five.length === 5 && five[4][5]).map(([id, five]) => [...id.split(' ').map(short), five[0][1], five.map((one) => one[2]), five.map((one) => round(one[3])), five.map((one) => one[4]), isNumber(five[4][5]) ? Number(five[4][5]) : five[4][5]]),
    desk_checklist: {
      points: order.map((item) => item.max_score), about_word: order.map((item) => (ABOUT_THE_WORD_FILE.test(item.criterion) ? 1 : 0)),
      // [answer, day, 1 if the Word file was read, grade, verdicts, points given]
      gradings: [...desk].sort((a, b) => b[2] - a[2]),
    },
    // [answers of, day, tasks, graded whole, in part, refused by the program, 0 without being read, no file, who wrote the answers]
    tally,
    // One task in all its gradings: [answers of, day, files read, items, items without a verdict]
    spring_market: market,
    // [task, answers of, day, points won, points graded, points of the rubric, grade, lowest it can be, items without a verdict, items]: a tenth of the points or more
    graded_in_part: partial.sort((a, b) => a[0].localeCompare(b[0], 'en') || a[2].localeCompare(b[2], 'en')),
    // [task, answers of, the kind of file the grader called missing although it was there]
    called_missing: missing,
    // [points won, points graded, grade, items without a verdict, items]
    same_answer_again: answers,
    // [task, kind of file, May, the owner in June, August, 1 if the picture check looked at it in August]
    owner,
    // The same 20: [task, GPT-5.4 in June, which had no pictures, GPT-5.6 Sol on August 19]
    owner_other_gradings: others,
    // The same question asked of every answer of exp003: [full points, answers graded on it]
    looks: { may: full(looks.excerpt), august: full(looks.solAgain) },
    // [task, November, December, an earlier model in September]: the same model at the same task
    done_twice: pairs,
    // of these tasks, those for which no file came in December
    done_once: once,
    // for 1 to 60 tasks: how far two averages are apart by chance, from grading again and from doing the tasks again
    by_chance: { 'grading-again': chance[0], 'doing-again': chance[1] },
    // the same for 10 tasks, without the task that changed most between November and December
    by_chance_without_the_largest: withoutLargest[9],
  }
}

export const byHand = {}
