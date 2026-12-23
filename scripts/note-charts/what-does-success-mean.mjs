// DEMO SET
const STATES = ['success', 'failed', 'error']

export const charts = {
  'success-industries': ({ run, tasks }) => {
    const one = run('exp026')
    const sectors = [...new Set(tasks().map((task) => task.sector))]
    return { numbers: { run: one.id, total: one.total, failed: one.failed }, data: { rows: sectors.map((key) => { const own = tasks().filter((task) => task.sector === key); return { key, tasks: own.map((task) => task.index), cells: own.map((task) => STATES.indexOf(one.recorded(task.id))) } }) } }
  },
}
