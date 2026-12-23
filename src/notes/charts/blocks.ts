import files from '../../generated/note-charts/blocks.json'
import tasks from '../../generated/note-charts/tasks.json'
import { heatMap } from '../../components/notes/charts/forms'
import type { Block, Stand } from '../../components/notes/charts/blockScene'
import { say, type ChartView, type LegendItem } from '../../components/notes/charts/view'
import { charts as english } from '../en/charts/blocks'
import { charts as korean } from '../ko/charts/blocks'
import type { NoteLanguage } from '../language'
import { commonOf } from './define'
import { fillWords } from './words'

/*
 * What RunBlocks.tsx draws: every result that got stuck as one block, in two
 * stacks of the same blocks, and the same two seen from above as flat maps with
 * their tables. It is no set like the others, because one drawing here has two
 * bodies. The list page has the industries in the common order in both.
 */
const { numbers, data, sources, below } = files['list-same-blocks']
const words = { ko: fillWords(korean['list-same-blocks'], numbers, 'ko'), en: fillWords(english['list-same-blocks'], numbers, 'en') }

const sectors = tasks.industries.map(({ code }) => code)
const all: Block[] = data.stuck.flatMap((list, run) => list.map((code) => ({ run, task: code >> 1, sector: sectors.indexOf(tasks.sectors[code >> 1]), error: code % 2 === 1 })))
/** How often each task got stuck. */
const times = tasks.ids.map((_, task) => all.filter((block) => block.task === task).length)
/** Within an industry, the tasks by how often they got stuck. */
const ranked = sectors.map((code) => tasks.sectors.flatMap((sector, task) => (sector === code ? [task] : [])).sort((a, b) => times[b] - times[a] || a - b))
const rank = new Map(ranked.flatMap((list) => list.map((task, place) => [task, place] as const)))

// Errors go to the bottom of every stack.
export const blocks: readonly Block[] = all.sort((a, b) => Number(b.error) - Number(a.error) || a.run - b.run || a.task - b.task)

const stack = (across: (block: Block) => number): Stand => {
  const levels = new Map<string, number>()
  return blocks.map((block) => {
    const key = `${across(block)} ${block.sector}`
    const level = levels.get(key) ?? 0
    levels.set(key, level + 1)
    return [across(block), block.sector, level] as const
  })
}
export const stands = {
  run: { stand: stack((block) => block.run), floor: [data.runs.length, sectors.length] as const },
  task: { stand: stack((block) => rank.get(block.task) ?? 0), floor: [Math.max(...ranked.map((list) => list.length)), sectors.length] as const },
}
export const STAND_NAMES = ['run', 'task'] as const
export type StandName = typeof STAND_NAMES[number]

export const sameBlocks = {
  id: 'list-same-blocks', sources, words,
  /** The same blocks seen from above, as two flat maps, and the table of each. */
  flat: (language: NoteLanguage): Record<StandName, ChartView> & { legend: LegendItem[]; rows: string[]; rowsFromBack: string; blockName: (index: number) => { value: string; name: string } } => {
    const { labels, marks } = words[language]
    const { text, taskName, states, show, industries } = commonOf(language, below === 'own-score')
    const [low, error] = states('failed', 'error')
    const rows = industries.map((industry) => industry.name)
    const byRun = sectors.map((_, sector) => data.runs.map((_run, run) => blocks.filter((block) => block.sector === sector && block.run === run).length))
    const most = Math.max(...byRun.flat())
    /** The months stand over the runs, shortened to three letters where a run or two has no room for more. */
    const months = data.runs.map((run) => { const name = show(`--${run.date.slice(5, 7)}`); return { name, short: name.slice(0, 3) } })
    const width = stands.task.floor[0]
    const byTask = heatMap({
      rows, columns: Array.from({ length: width }, (_, place) => String(place)), values: ranked.map((list) => Array.from({ length: width }, (_, place) => (place < list.length ? times[list[place]] : null))), most: data.runs.length,
      mark: { value: marks.taskCell.replace('{runs}', String(data.runs.length)), name: '{row}' }, scale: { low: labels.none, high: marks.every }, kinds: Array.from({ length: width }, (_, place) => ({ name: place < width / 2 ? labels.often : labels.seldom })), tableHead: [], rowHeight: 46,
    })
    return {
      rows,
      /** The first row of the common order stands at the back of the picture in depth, however it is turned. */
      rowsFromBack: say(marks.fromBack, { first: rows[0], last: rows[rows.length - 1] }),
      legend: [low, error],
      blockName: (index) => {
        const block = blocks[index]
        const slots = { state: (block.error ? error : low).name, task: taskName(block.task), run: data.runs[block.run].id, day: show(data.runs[block.run].date) }
        return { value: say(marks.block, slots), name: say(marks.blockName, slots) }
      },
      run: {
        ...heatMap({ rows, columns: data.runs.map((run) => run.id), values: byRun, most, mark: { value: marks.runCell, name: marks.runCellName }, scale: { low: labels.none, high: marks.mostRun }, kinds: months, tableHead: [], rowHeight: 46 }),
        table: { head: [text.experiment, text.day_of, text.model, text.sum, ...rows], rows: data.runs.map((run, index) => [run.id, show(run.date), show(run.model), String(byRun.reduce((sum, row) => sum + row[index], 0)), ...byRun.map((row) => row[index])]) },
      },
      task: {
        ...byTask,
        // Every cell is a task, so it says which one. Retail has fewer tasks than the others: the places left over say nothing.
        layout: (wide) => {
          const drawing = byTask.layout(wide)
          return { ...drawing, marks: drawing.marks.flatMap((mark, index) => { const task = ranked[Math.floor(index / width)][index % width]; return task === undefined ? [] : [{ ...mark, name: taskName(task) }] }) }
        },
        table: { head: [labels.times, labels.tasks], rows: Array.from({ length: data.runs.length + 1 }, (_, time) => [time, times.filter((value) => value === time).length]) },
        total: undefined,
      },
    }
  },
}
