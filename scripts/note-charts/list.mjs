// The list page: every task of every run that has a self-check score.
import { PASS_MARK } from './sources.mjs'
import { max, min, sum } from 'd3-array'

const RUNS = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011', 'exp013', 'exp014', 'exp017', 'exp018', 'exp019', 'exp020', 'exp021', 'exp022', 'exp023', 'exp024', 'exp025', 'exp026']

export const charts = {
  'list-every-task': ({ run, tasks }) => {
    // In the order the reports were made, so that the floor of the picture is a calendar.
    const runs = RUNS.map(run).sort((a, b) => a.date.localeCompare(b.date, 'en') || a.id.localeCompare(b.id, 'en'))
    for (const one of runs) if (!one.checked || one.total !== 220) throw new Error(`${one.id} cannot stand here`)
    // One letter for each task, in the order of the task list: fine, low score, error.
    const letters = { success: '.', failed: 'l', error: 'e' }
    const cells = runs.map((one) => tasks().map((task) => letters[one.byOneRule(task.id)]))
    const byTask = tasks().map((task) => sum(cells, (row) => Number(row[task.index] !== '.')))
    const byRun = cells.map((row) => sum(row, (letter) => Number(letter !== '.')))
    const trouble = sum(byRun)
    const worst = [...byTask].sort((a, b) => b - a)
    const fifth = tasks().length / 5
    return {
      numbers: {
        runs: runs.length, tasks: tasks().length, cells: runs.length * tasks().length, pass: PASS_MARK, trouble,
        never: byTask.filter((count) => count === 0).length, always: byTask.filter((count) => count === runs.length).length,
        fifth, fifthShare: Math.round(100 * sum(worst.slice(0, fifth)) / trouble), fewest: min(byRun), most: max(byRun),
      },
      // 1 a low score, 2 an error; the tasks that are fine are the gaps.
      data: { runs: runs.map((one) => ({ id: one.id, date: one.date, model: one.model })), trouble: cells.map((row) => row.flatMap((letter, index) => (letter === '.' ? [] : [index * 2 + Number(letter === 'e')]))) },
    }
  },
}
