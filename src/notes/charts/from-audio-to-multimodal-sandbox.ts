import files from '../../generated/note-charts/from-audio-to-multimodal-sandbox.json'
import { dotStrip, overTime, stateMap, unitGrid } from '../../components/notes/charts/forms'
import { clock, soundLanes, type Lane } from '../../components/notes/charts/forms/soundLanes'
import { change, say, written } from '../../components/notes/charts/view'
import { charts as korean } from '../ko/charts/from-audio-to-multimodal-sandbox'
import { charts as english } from '../en/charts/from-audio-to-multimodal-sandbox'
import { noteCharts } from './define'

/** A name the build gives as a code: a task by the start of its id, or a sound. */
const called = (labels: Readonly<Record<string, string>>, code: string) => {
  const name = labels[code]
  if (!name) throw new Error(code)
  return name
}

/** A name in a table with many columns: no-break spaces keep it on one line. */
const whole = (text: string) => text.split(' ').join(String.fromCharCode(160))

/** The charts of this note, in reading order. `a` is sound, `b` is video, and `c` a kind of file our program used to throw away. */
export default noteCharts<'from-audio-to-multimodal-sandbox'>()(files, korean, english, {
  'perception-input-files': {
    at: { section: 1, after: 2 },
    view: ({ kinds }, { labels, marks }, { text, industries, taskName }) => {
      const states = [
        { role: 'a' as const, name: labels.sound, key: labels.soundKey }, { role: 'b' as const, name: labels.video, key: labels.videoKey },
        { role: 'context-strong' as const, name: labels.other, key: labels.otherKey }, { role: 'context' as const, name: labels.documents, key: labels.documentsKey },
        { role: 'none' as const, name: labels.none, key: labels.noneKey },
      ]
      return unitGrid({
        grids: industries.map((industry) => {
          const own = [...industry.tasks].sort((one, other) => kinds[one] - kinds[other] || one - other)
          return { name: industry.name, tasks: own, cells: own.map((task) => kinds[task]) }
        }),
        states, columns: 25, taskName, mark: marks, tableHead: [text.sector, ...states.map((state) => state.name)],
      })
    },
  },

  'perception-sound-scores': {
    at: { section: 2, after: 2 },
    view: ({ runs, at, tasks }, { labels, marks }, { text, show }) => {
      const notes = [labels.drumsNote, labels.saxNote, labels.bassNote, labels.filmNote]
      const names = tasks.map((task) => called(labels, task.id))
      const view = overTime({
        runs: runs.map((run) => ({ name: run.id, day: show(run.date), kind: run.kind, note: show(run.model) })),
        kinds: { before: { role: 'context', name: labels.before }, azure: { role: 'none', name: labels.azure }, tools: { role: 'ink', name: labels.only }, after: { role: 'a', name: labels.after } },
        panels: tasks.map((task, index) => ({
          name: names[index], note: notes[index], values: task.values.map((value) => value ?? 'error'),
          means: [{ from: 0, to: at - 1, value: task.before, kind: 'before' }, { from: at + 1, to: runs.length - 1, value: task.after, kind: 'after' }],
        })),
        domain: [0, 10], ticks: [0, 5, 10], unit: '', line: { at: 5, name: labels.line }, errorName: text.states.error, highlight: { at, name: runs[at].id },
        labels: [{ at: 0, name: show(runs[0].date) }, { at: runs.length - 1, name: show(runs[runs.length - 1].date) }, { at: at + 1, name: runs[at + 1].id }],
        mark: marks, tableHead: [text.experiment, text.day_of, labels.kind, ...names],
      })
      // Under "What was added" the names of the legend ("Before the audio tools") would be no answer, and too long for a phone.
      const added = { before: labels.nothing, azure: labels.nothingAzure, tools: labels.toolsAlone, after: labels.toolsAndModel }
      return {
        ...view, legend: [...(view.legend ?? []), { name: labels.average, role: 'none', shape: 'line' }],
        table: { ...view.table, rows: view.table.rows.map(([run, day, , ...scores], index) => [run, day, added[runs[index].kind as keyof typeof added], ...scores]) },
      }
    },
  },

  'perception-dropped-files': {
    at: { section: 2, after: 4 },
    view: ({ changes, asks, drums, named }, { labels, marks }, { text, taskName }) => {
      const short: Readonly<Record<string, string>> = { '2c249e0f': labels.yaml, '4b894ae3': labels.bass, 'ff85ee58': labels.saxophone, 'c7d83f01': labels.notebook }
      const own = new Map(named.map(({ id, task }) => [task, called(labels, id)]))
      const nameOf = (task: number) => own.get(task) ?? taskName(task)
      const print = (value: number) => change(value, 1)
      const row = new Map(changes.map(([task, from, to]) => [task, { from: written(from, 1), to: written(to, 1) }]))
      return {
        ...dotStrip({
          rows: [{ name: '', role: 'context', values: changes.map(([task, , , by]) => [task, by]), sides: [labels.fell, labels.rose] }],
          domain: [-4, 5], split: 0, pack: 'around', ticks: Array.from({ length: 10 }, (_, index) => ({ at: index - 4, name: change(index - 4) })), print, axis: labels.axis,
          chosen: [...asks.map(({ id, task }) => ({ task, role: 'c' as const, name: short[id] })), { task: drums, name: labels.drums }],
          keys: [{ role: 'c', name: labels.asked }, { role: 'context', name: labels.rest }],
          taskName: nameOf, slots: (task) => row.get(task) ?? {}, mark: marks, tableHead: [text.task, labels.change],
        }),
        // Every task, the largest rise first: the three of the title stand at the top.
        table: {
          head: [text.task, labels.kind, labels.first, labels.then, labels.change],
          rows: [...changes].sort((one, other) => other[3] - one[3]).map(([task, from, to, by]) => {
            const asked = asks.find((one) => one.task === task)
            return [nameOf(task), asked ? say(marks.kind, { kind: asked.kind }) : null, written(from, 1), written(to, 1), print(by)]
          }),
        },
        total: undefined,
      }
    },
  },

  'perception-video-stuck': {
    at: { section: 4, after: 2 },
    view: ({ runs, groups }, { labels, marks }, { text, show }) => {
      const states = [{ role: 'success' as const, look: 'soft' as const, name: labels.high }, { role: 'failed' as const, name: labels.low }, { role: 'error' as const, look: 'crossed' as const, name: text.states.error }]
      const rows = groups.flat()
      const says = (score: number | null) => (score === null ? text.states.error : say(marks.score, { score }))
      const strong = [runs[0].id, runs[1].id, runs[runs.length - 2].id]
      return {
        ...stateMap({
          states, follow: 'row',
          columns: runs.map((run) => say(marks.column, { run: run.id, model: show(run.model), day: show(run.date) })),
          ticks: runs.map((run, at) => ({ at, name: run.id, strong: strong.includes(run.id) })),
          groups: [[labels.film, labels.filmEnd], [labels.audio, labels.audioEnd], [labels.documents, labels.documentsEnd]].map(([name, end], group) => ({ name, end, rows: groups[group].length })),
          rows: rows.map((task) => ({ name: called(labels, task.id), cells: task.cells.map((score) => (score === -1 ? null : score === null ? 2 : score < 5 ? 1 : 0)), values: task.cells.map(says) })),
          mark: marks, tableHead: [text.task, ...states.map((state) => state.name)],
        }),
        table: {
          head: [text.task, labels.count, ...runs.map((run) => run.id)],
          rows: rows.map((task) => [whole(called(labels, task.id)), say(marks.count, { passed: task.passed, tries: task.cells.filter((score) => score !== -1).length }), ...task.cells.map((score) => (score === -1 ? null : score === null ? text.states.error : String(score)))]),
        },
        total: undefined,
      }
    },
  },

  'perception-same-rule': {
    at: { section: 4, after: 3 },
    view: ({ tasks, ids, runs }, { labels, marks }, { text }) => {
      const states = [
        { role: 'success' as const, name: labels.high }, { role: 'failed' as const, name: labels.low },
        { role: 'failed' as const, look: 'outline' as const, name: text.states.failed }, { role: 'error' as const, look: 'cross' as const, name: text.states.error },
      ]
      const names = [labels.firstName, labels.secondName, labels.thirdName]
      const nameOf = (task: number) => called(labels, ids[tasks.indexOf(task)])
      const scoreOf = (task: number, run: number) => runs[run].scores[tasks.indexOf(task)]
      return {
        ...unitGrid({
          grids: runs.map((run, index) => {
            const own = [...tasks.keys()].sort((one, other) => run.cells[one] - run.cells[other] || (run.scores[other] ?? 0) - (run.scores[one] ?? 0) || one - other)
            return { name: names[index], note: [labels.firstNote, labels.secondNote, labels.thirdNote][index], foot: [labels.firstFoot, labels.secondFoot, labels.thirdFoot][index], tasks: own.map((place) => tasks[place]), cells: own.map((place) => run.cells[place]) }
          }),
          states, columns: 5, arrange: 'beside', taskName: nameOf, slots: (task, run) => { const score = scoreOf(task, run); return { score: score === null ? '' : say(marks.score, { score }) } },
          mark: marks, tableHead: [text.experiment, ...states.map((state) => state.name)],
        }),
        table: {
          head: [text.task, ...names],
          rows: [
            [labels.recorded, ...runs.map((run) => String(run.recorded))], [labels.highAll, ...runs.map((run) => String(run.high))],
            ...ids.map((id, place) => [called(labels, id), ...runs.map((run) => { const score = run.scores[place]; return score === null ? text.states.error : say(marks.cell, { score, state: [text.states.success, text.states.success, text.states.failed][run.cells[place]] }) })]),
          ],
        },
        total: undefined,
      }
    },
  },

  'perception-what-it-heard': {
    at: { section: 5, after: 2 },
    view: ({ tasks, silent }, { labels, marks }, { text }) => {
      const taskNames = tasks.map((task) => called(labels, task.id))
      type Sound = { sound: string; seconds: number; loudness: (number | null)[]; ends: number[]; named: string[]; right: boolean }
      const saidOf = ({ ends }: Sound) => (ends.length > 1 ? say(marks.twice, { one: clock(ends[0]), other: clock(ends[1]) }) : clock(ends[0]))
      const namedOf = ({ named }: Sound) => called(labels, named[0])
      const row = (name: string, group: string | null, sound: Sound, verdict: string | null = sound.right ? labels.right : labels.missed) => [name, group, clock(sound.seconds), saidOf(sound), namedOf(sound), verdict]
      const last = silent.flatMap((sound) => sound.ends)
      return soundLanes({
        groups: [
          ...tasks.map(({ files: own }, index) => ({
            name: own.some((sound) => sound.ends.length > 1) ? say(marks.asked, { group: taskNames[index] }) : taskNames[index],
            lanes: own.map((sound): Lane => {
              const slots = { said: saidOf(sound), real: clock(sound.seconds), sound: called(labels, sound.sound), group: taskNames[index], named: namedOf(sound) }
              return { name: slots.sound, seconds: sound.seconds, loudness: sound.loudness, ends: sound.ends, wrong: !sound.right, end: say(marks.end, slots), value: say(marks.value, slots), about: say(marks.name, slots) }
            }),
          })),
          {
            name: labels.silence, end: say(marks.end, { said: say(marks.range, { from: clock(Math.min(...last)), to: clock(Math.max(...last)) }), real: clock(silent[0].seconds) }),
            lanes: silent.map((sound): Lane => ({ seconds: sound.seconds, ends: sound.ends, value: say(marks.value, { said: saidOf(sound), real: clock(sound.seconds) }), about: say(marks.silent, { named: namedOf(sound) }) })),
          },
        ],
        block: 10, minutes: [0, 1, 2, 3].map((at) => ({ at, name: say(marks.minutes, { at }) })), words: labels,
        table: {
          head: [labels.sound, text.task, labels.length, labels.said, labels.named, labels.verdict],
          rows: [
            ...tasks.flatMap(({ files: own }, index) => own.map((sound) => row(called(labels, sound.sound), taskNames[index], sound))),
            ...tasks.flatMap(({ clips }) => clips.map((sound) => row(say(marks.clip, { sound: called(labels, sound.sound), seconds: sound.seconds }), null, sound))),
            // No name is right for a silence, whatever the clip was called in the test.
            ...silent.map((sound) => row(say(marks.nothing, { seconds: sound.seconds }), null, sound, null)),
          ],
        },
      })
    },
  },
})
