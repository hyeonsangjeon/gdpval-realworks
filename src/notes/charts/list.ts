import files from '../../generated/note-charts/list.json'
import tasks from '../../generated/note-charts/tasks.json'
import { heatMap } from '../../components/notes/charts/forms'
import type { Block, Stand } from '../../components/notes/charts/blockScene'
import type { ChartView, LegendItem } from '../../components/notes/charts/view'
import { charts as english } from '../en/charts/list'
import { charts as korean } from '../ko/charts/list'
import type { NoteLanguage } from '../language'
import { chartText } from './text'
import { fillWords, show } from './words'

const { numbers, data, sources } = files['list-every-task']
const words = { ko: fillWords(korean['list-every-task'], numbers, 'ko'), en: fillWords(english['list-every-task'], numbers, 'en') }

const inSector = (code: string) => tasks.sectors.flatMap((sector, task) => (sector === code ? [task] : []))
const all: Block[] = data.trouble.flatMap((list, run) => list.map((code) => ({ run, task: code >> 1, sector: 0, error: code % 2 === 1 })))
/** How often each task went wrong. */
const times = tasks.ids.map((_, task) => all.filter((block) => block.task === task).length)
/** The industries, the one with the most trouble at the back of the picture, so that it hides nothing. */
const sectors = [...new Set(tasks.sectors)].map((code) => ({ code, total: inSector(code).reduce((sum, task) => sum + times[task], 0) })).sort((a, b) => b.total - a.total || a.code.localeCompare(b.code, 'en')).map(({ code }) => code)
/** Within an industry, the tasks by how often they went wrong. */
const ranked = sectors.map((code) => inSector(code).sort((a, b) => times[b] - times[a] || a - b))
const rank = new Map(ranked.flatMap((list) => list.map((task, place) => [task, place] as const)))

export const blocks: readonly Block[] = all.map((block) => ({ ...block, sector: sectors.indexOf(tasks.sectors[block.task]) }))
  // Errors go to the bottom of every stack.
  .sort((a, b) => Number(b.error) - Number(a.error) || a.run - b.run || a.task - b.task)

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
export type StandName = keyof typeof stands

export const everyTask = {
  id: 'list-every-task', sources, words,
  /** The same blocks seen from above, as two flat maps, and the table of each. */
  flat: (language: NoteLanguage): Record<StandName, ChartView> & { legend: LegendItem[]; rows: string[]; blockName: (index: number) => { value: string; name: string } } => {
    const { labels, marks } = words[language]
    const text = chartText[language]
    const sectorName = (code: string) => (text.sectors as Readonly<Record<string, string>>)[code]
    const taskName = (task: number) => text.task_of((text.jobs as Readonly<Record<string, string>>)[tasks.occupations[task]], sectorName(tasks.sectors[task]))
    const rows = sectors.map(sectorName)
    const count = (sector: number, run: number) => blocks.filter((block) => block.sector === sector && block.run === run).length
    const byRun = sectors.map((_, sector) => data.runs.map((_, run) => count(sector, run)))
    const most = Math.max(...byRun.flat())
    const width = stands.task.floor[0]
    const swap = (text: string, slots: Readonly<Record<string, string | number>>) => text.replace(/\{(\w+)\}/g, (all, slot: string) => (slot in slots ? String(slots[slot]) : all))
    return {
      rows,
      legend: [{ role: 'failed', name: labels.low }, { role: 'error', name: labels.error }],
      blockName: (index) => {
        const { run, task, error } = blocks[index]
        const slots = { state: error ? labels.error : labels.low, task: taskName(task), run: data.runs[run].id, day: show(data.runs[run].date, language) }
        return { value: swap(marks.block, slots), name: swap(marks.blockName, slots) }
      },
      run: {
        ...heatMap({ rows, columns: data.runs.map((run) => run.id), values: byRun, most, mark: { value: marks.runCell, name: marks.runCellName.replace('{run}', '{column}').replace('{sector}', '{row}') }, scale: { low: labels.none, high: marks.mostRun }, kinds: data.runs.map((_, run) => ({ name: run < data.runs.length / 2 ? labels.first : labels.last })), tableHead: [], rowHeight: 46 }),
        table: { head: [labels.run, labels.day, labels.model, labels.sum, ...rows], rows: data.runs.map((run, index) => [run.id, show(run.date, language), show(run.model, language), String(byRun.reduce((sum, row) => sum + row[index], 0)), ...byRun.map((row) => row[index])]) },
      },
      task: {
        ...heatMap({
          rows, columns: Array.from({ length: width }, (_, place) => String(place)), values: ranked.map((list) => Array.from({ length: width }, (_, place) => (place < list.length ? times[list[place]] : null))), most: data.runs.length,
          mark: { value: marks.taskCell.replace('{runs}', String(data.runs.length)), name: '{row}' }, scale: { low: labels.none, high: marks.every }, kinds: Array.from({ length: width }, (_, place) => ({ name: place < width / 2 ? labels.often : labels.seldom })), tableHead: [], rowHeight: 46,
        }),
        table: { head: [labels.times, labels.tasks], rows: Array.from({ length: data.runs.length + 1 }, (_, time) => [time, times.filter((value) => value === time).length]) },
        total: undefined,
      },
    }
  },
}
