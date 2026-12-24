// The list page: every result of the 21 runs of all 220 tasks that got stuck, as one block each. Drawn by RunBlocks.tsx.
import { max, min, sum } from 'd3-array'
import { CHECKED_RUNS, byDate, must } from './sources.mjs'

export const charts = {
  'list-same-blocks': ({ run, tasks }) => {
    // In the order the reports were made, so that the floor of the picture is a calendar.
    const runs = byDate(CHECKED_RUNS.map(run))
    for (const one of runs) must(one.checked && one.total === 220, `${one.id} cannot stand here`)
    const states = runs.map((one) => tasks().map((task) => one.byOneRule(task.id)))
    const byTask = tasks().map((task) => sum(states, (row) => Number(row[task.index] !== 'success')))
    const byRun = states.map((row) => sum(row, (state) => Number(state !== 'success')))
    const stuck = sum(byRun)
    const fifth = tasks().length / 5
    const worst = [...byTask].sort((a, b) => b - a).slice(0, fifth)
    return {
      numbers: {
        runs: runs.length, tasks: tasks().length, stuck, never: byTask.filter((count) => count === 0).length,
        fifth, fifthShare: Math.round((100 * sum(worst)) / stuck), fewest: min(byRun), most: max(byRun),
        may: '--05', july: '--07', september: '--09', november: '--11',
      },
      data: {
        runs: runs.map((one) => ({ id: one.id, date: one.date, model: one.model })),
        // For each run the tasks that got stuck: twice their place in the task list, and one more for an error.
        stuck: states.map((row) => row.flatMap((state, index) => (state === 'success' ? [] : [index * 2 + Number(state === 'error')]))),
      },
    }
  },
}
