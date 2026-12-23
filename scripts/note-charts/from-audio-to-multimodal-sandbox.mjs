/** The charts of the note on sound and video. `a` is sound, `b` is video, and `c` a kind of file our program used to throw away. */
import { mean } from 'd3-array'
import { PASS_MARK, byDate, must } from './sources.mjs'

const NOTE = 'from-audio-to-multimodal-sandbox'
/** Every experiment that has the four tasks with sound files and scored them itself. */
const RUNS = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011', 'exp012', 'exp013', 'exp014', 'exp017', 'exp018', 'exp019', 'exp020', 'exp021', 'exp022', 'exp023', 'exp024', 'exp025', 'exp026', 'exp027']
/** The one with the tools for sound and without the listening model. */
const TOOLS = 'exp011'
const LISTENING = 'exp012'
const SINCE_TOOLS = RUNS.slice(RUNS.indexOf(TOOLS))
/** New backing for a drum recording, a saxophone, a bass line, and the promotional video. */
const SOUND_TASKS = ['38889c3b', 'ff85ee58', '4b894ae3', '75401f7c']
/** The two commercials are named by how long they have to be, in seconds. */
const [SHORT, LONG] = [15, 30]

const round = (value, digits) => Number(value.toFixed(digits))
const passed = (score) => score !== null && score >= PASS_MARK
const low = (score) => score !== null && score < PASS_MARK
const count = (all, holds) => all.filter(holds).length

/** Whether a run had the tools for sound, and the model that listens first, by its settings file. */
async function stepsOf(settings, id) {
  const { condition_a: given } = await settings(id)
  return { tools: /\bsoundfile\b/.test(given.prompt?.suffix ?? ''), listens: (given.preprocessors ?? []).some((step) => step.type === 'audio_analyzer') }
}

export const charts = {
  'perception-input-files': ({ tasks }) => {
    const KINDS = ['sound', 'video', 'other', 'documents', 'none']
    const kinds = tasks().map((task) => KINDS.indexOf(task.kind))
    const [sound, video, other, documents, none] = KINDS.map((_, kind) => count(kinds, (own) => own === kind))
    must(tasks().every((task) => !['sound', 'video'].includes(task.kind) || task.sector === 'information'), 'a task of another industry has sound or video')
    return { numbers: { tasks: kinds.length, both: sound + video, sound, video, other, documents, none, unread: sound + video + other, month: '--03' }, data: { kinds } }
  },

  'perception-sound-scores': async ({ run, settings }) => {
    const runs = byDate(RUNS.map(run))
    const at = runs.findIndex((one) => one.id === TOOLS)
    const kinds = await Promise.all(runs.map(async (one) => {
      const { tools, listens } = await stepsOf(settings, one.id)
      return listens ? 'after' : tools ? 'tools' : one.place === 'code_interpreter' ? 'azure' : 'before'
    }))
    must(runs[at + 1].id === LISTENING && kinds.every((kind, index) => (index < at ? ['before', 'azure'].includes(kind) : kind === (index === at ? 'tools' : 'after'))), 'the tools and the listening model came in another order')
    const tasks = SOUND_TASKS.map((task) => {
      const values = runs.map((one) => one.score(task))
      const average = (from, to) => mean(values.slice(from, to).filter((value) => value !== null))
      return { values, before: average(0, at), after: average(at + 1, runs.length) }
    })
    const [drums, sax, bass, film] = tasks
    const early = (task) => task.values.slice(0, at).filter((value) => value !== null)
    const scores = [...new Set([drums, sax, bass].flatMap((task) => [task.values[at], task.values[at + 1]]))]
    must(scores.length === 1, 'the three tasks scored differently')
    const high = [...new Set(early(drums).filter(passed))].sort()
    must(high.length === 2 && count(early(drums), passed) === 3, 'the drum task passed at other scores')
    return {
      numbers: {
        tasks: tasks.length, runs: runs.length, first: `--${runs[0].date.slice(5, 7)}`, last: `--${runs.at(-1).date.slice(5, 7)}`, best: 10, pass: PASS_MARK, tools: TOOLS, listening: LISTENING,
        six: scores[0], lower: high[0], higher: high[1], most: Math.max(...early(sax), ...early(bass)),
        drumsBefore: drums.before.toFixed(1), drumsAfter: drums.after.toFixed(1), saxBefore: sax.before.toFixed(1), saxAfter: sax.after.toFixed(1), bassBefore: bass.before.toFixed(1), bassAfter: bass.after.toFixed(1), filmBefore: film.before.toFixed(1), filmAfter: film.after.toFixed(1),
      },
      data: { at, runs: runs.map((one, index) => ({ id: one.id, date: one.date, model: one.model, kind: kinds[index] })), tasks: tasks.map(({ values, before, after }, index) => ({ id: SOUND_TASKS[index], values, before: round(before, 2), after: round(after, 2) })) },
    }
  },

  'perception-dropped-files': async ({ run, tasks, facts, settings }) => {
    const { kept, asks, lost } = await facts(NOTE)
    const [before, after] = [['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009'], [TOOLS, 'exp017', 'exp018', 'exp019', 'exp020']].map((ids) => ids.map(run))
    const all = [...before, ...after]
    must(all.every((one) => one.model === all[0].model && one.place === 'subprocess' && one.total === tasks().length), 'the runs differ in model, place or size')
    must(before.every((one) => one.date < after[0].date) && Object.values(asks.value).every((kind) => !kept.value.includes(kind)), 'the runs or the kinds of file are on the wrong side of the change')
    const listened = await Promise.all(after.map(async (one) => (await stepsOf(settings, one.id)).listens))
    must(!listened[0], `${TOOLS} had the listening model`)
    const scoresOf = (runs, id) => runs.map((one) => one.score(id)).filter((score) => score !== null)
    const changes = tasks().flatMap(({ id, index }) => {
      const [early, late] = [before, after].map((runs) => scoresOf(runs, id))
      return early.length && late.length ? [{ id, index, from: mean(early), to: mean(late), alone: after[0].score(id) }] : []
    })
    const nine = Object.keys(asks.value)
    const by = (value) => [...changes].sort((one, other) => value(other) - value(one)).slice(0, 3).map((change) => change.id)
    const top = by((change) => change.to - change.from)
    const alone = by((change) => (change.alone === null ? -Infinity : change.alone - change.from))
    must(top.every((id) => nine.includes(id)) && [...top].sort().join() === [...alone].sort().join(), 'the three that rose most are others')
    const riseOf = (id) => { const change = changes.find((one) => one.id === id); return change.to - change.from }
    const film = nine.filter((id) => asks.value[id] === 'mp4')
    must(lost.runs.every((id) => before.some((one) => one.id === id)) && [...top].sort().join() === Object.keys(lost.value).sort().join(), 'the record of the lost files is of other runs or other tasks')
    return {
      numbers: {
        tools: TOOLS, kinds: kept.value.length, model: all[0].model, before: before.length, after: after.length, tasks: changes.length, nine: nine.length, others: changes.length - nine.length, left: tasks().length - changes.length,
        recorded: lost.runs.length, yamlLost: lost.value['2c249e0f'], bassLost: lost.value['4b894ae3'], saxLost: lost.value['ff85ee58'],
        top: top.length, least: round(riseOf(top[2]), 1), highest: round(riseOf(top[0]), 1), film: film.length, short: SHORT, long: LONG, filmMost: round(Math.max(...film.map(riseOf)), 1), listened: count(listened, Boolean),
        near: 1, within: count(changes, (change) => Math.abs(change.to - change.from) <= 1), fourth: round([...changes].map((change) => change.to - change.from).sort((a, b) => b - a)[3], 1),
      },
      data: {
        changes: changes.map(({ index, from, to }) => [index, round(from, 2), round(to, 2), round(to - from, 3)]),
        asks: nine.map((id) => ({ id, task: tasks().find((task) => task.id === id).index, kind: asks.value[id] })), drums: tasks().find((task) => task.id === SOUND_TASKS[0]).index,
        // The tasks this note calls by a name of their own.
        named: tasks().filter((task) => task.sector === 'information' || nine.includes(task.id)).map((task) => ({ id: task.id, task: task.index })),
      },
    }
  },

  'perception-video-stuck': async ({ run, tasks, facts, causes }) => {
    const { asks, sound } = await facts(NOTE)
    const runs = byDate(SINCE_TOOLS.map(run))
    const own = tasks().filter((task) => task.sector === 'information')
    const kindOf = (id) => (asks.value[id] === 'mp4' ? 0 : sound.value.includes(id) ? 1 : 2)
    /** The score of each task in each run: null for an error, -1 where the run did not have the task. */
    const rows = own.map(({ id, index }) => {
      const cells = runs.map((one) => (one.covered.includes(id) ? one.score(id) : -1))
      const tries = cells.filter((cell) => cell !== -1)
      return { id, task: index, kind: kindOf(id), cells, passed: count(tries, passed), tries: tries.length }
    })
    const groups = [0, 1, 2].map((kind) => rows.filter((row) => row.kind === kind).sort((one, other) => one.passed / one.tries - other.passed / other.tries || one.task - other.task))
    const sum = (group, key) => group.reduce((all, row) => all + row[key], 0)
    const why = (await Promise.all(runs.map(async (one, column) => { const of = await causes(one.id); return groups[0].flatMap((row) => (row.cells[column] === null ? [of(row.id)] : [])) }))).flat()
    const [film, audio, documents] = groups
    must(film.length === 4 && audio.length === 3, 'other tasks hand in video or sound')
    must(runs.every((_, column) => film.every((row) => row.cells[column] !== -1)), 'a run had not all of the video tasks')
    /** How many of the video tasks stopped or scored too low in the run in which the fewest did. */
    const fewest = Math.min(...runs.map((_, column) => count(film, (row) => !passed(row.cells[column]))))
    const inSandbox = runs.filter((one) => one.place === 'sandbox')
    must(inSandbox.length === 1 && runs.every((one) => ['sandbox', 'subprocess'].includes(one.place)), 'the runs ran in other places than the text says')
    return {
      numbers: {
        tools: TOOLS, last: `--${runs.at(-1).date.slice(5, 7)}`, runs: runs.length, tasks: own.length, pass: PASS_MARK, film: film.length, fewest, server: runs.length - 1, sandboxRun: inSandbox[0].id, short: SHORT, long: LONG,
        filmPassed: sum(film, 'passed'), filmTries: sum(film, 'tries'), audioPassed: sum(audio, 'passed'), audioTries: sum(audio, 'tries'), documentsPassed: sum(documents, 'passed'), documentsTries: sum(documents, 'tries'),
        stopped: why.length, moviepy: count(why, (cause) => cause === 'moviepy'), memory: count(why, (cause) => cause === 'memory'),
      },
      data: { runs: runs.map((one) => ({ id: one.id, date: one.date, model: one.model })), groups: groups.map((group) => group.map(({ id, cells, passed: high }) => ({ id, cells, passed: high }))) },
    }
  },

  'perception-same-rule': async ({ run, tasks, table }) => {
    const own = tasks().filter((task) => task.sector === 'information')
    const runs = [TOOLS, LISTENING, 'exp026'].map(run)
    const cells = runs.map((one) => own.map(({ id }) => { const state = one.recorded(id); return state === 'error' ? 3 : state === 'failed' ? 2 : low(one.score(id)) ? 1 : 0 }))
    const again = await Promise.all(runs.map(async (one) => { const { row } = await table(one.id); return count(own, ({ id }) => row(id).again) }))
    const [first, second, third] = runs.map((one) => ({ recorded: count(own, ({ id }) => one.recorded(id) === 'success'), high: count(own, ({ id }) => passed(one.score(id))), low: count(own, ({ id }) => one.recorded(id) === 'success' && low(one.score(id))) }))
    must(first.low === second.low && third.low === 0, 'the two runs of March have different numbers of low successes')
    return {
      numbers: {
        tasks: own.length, pass: PASS_MARK, short: SHORT, long: LONG, march: '--03', july: '--07', low: first.low, first: runs[0].id, second: runs[1].id, third: runs[2].id,
        highA: first.high, highB: second.high, highC: third.high, recordedA: first.recorded, recordedB: second.recorded, recordedC: third.recorded, againA: again[0], againB: again[1], againC: again[2],
      },
      data: { tasks: own.map((task) => task.index), ids: own.map((task) => task.id), runs: runs.map((one, index) => ({ id: one.id, cells: cells[index], scores: own.map(({ id }) => one.score(id)), recorded: [first, second, third][index].recorded, high: [first, second, third][index].high })) },
    }
  },

  'perception-what-it-heard': async ({ listening }) => {
    const sounds = await listening()
    const files = sounds.filter((sound) => sound.own)
    const silent = sounds.filter((sound) => sound.silent)
    const answers = (some) => some.flatMap((sound) => sound.answers.map((answer) => ({ ...answer, seconds: sound.seconds })))
    const [ofSounds, ofSilence] = [sounds.filter((sound) => !sound.silent), silent].map(answers)
    must(ofSounds.every((answer) => answer.ends < answer.seconds) && ofSilence.every((answer) => answer.ends > answer.seconds && answer.hears), 'an end is on the other side of the real one')
    must(files.every((sound) => new Set(sound.answers.map((answer) => answer.right)).size === 1), 'a file was named right once and wrong once')
    const tasksOf = SOUND_TASKS.map((task) => sounds.filter((sound) => sound.task === task))
    const plain = ({ sound, seconds, loudness, answers: said }) => ({ sound, seconds, loudness, ends: said.map((answer) => answer.ends), named: said.map((answer) => answer.named), right: said[0].right })
    return {
      numbers: {
        day: '2026-12-22', year: '2026', listener: 'gpt-audio-1.5', files: files.length, block: 10, choices: 5, clip: 30, filesRight: count(files, (sound) => sound.answers[0].right),
        answers: ofSounds.length, right: count(ofSounds, (answer) => answer.right), silent: silent.length, march: '--03', july: '--07',
      },
      data: { tasks: tasksOf.map((own, index) => ({ id: SOUND_TASKS[index], files: own.filter((sound) => sound.own).map(plain), clips: own.filter((sound) => !sound.own).map(plain) })), silent: silent.map(plain) },
    }
  },
}
