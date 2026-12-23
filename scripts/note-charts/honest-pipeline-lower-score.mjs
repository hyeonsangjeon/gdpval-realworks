// DEMO SET: one chart of each form, with real numbers, to try the shared parts on.
import { PASS_MARK, RULE_CHANGED } from './sources.mjs'
import { median } from 'd3-array'

const STATES = ['success', 'failed', 'error']
const round = (value, digits = 1) => Number(value.toFixed(digits))
const fixed = (value, digits = 1) => value.toFixed(digits)

export const charts = {
  'honest-grid': ({ run, tasks }) => {
    const [march, may] = ['exp013', 'exp025'].map(run)
    const cells = (one) => tasks().map((task) => STATES.indexOf(one.byOneRule(task.id)))
    const low = tasks().filter((task) => march.byOneRule(task.id) === 'failed').length
    return {
      numbers: { march: march.id, may: may.id, total: march.total, pass: PASS_MARK, marchRecorded: march.success, marchLow: low, mayFailed: may.failed },
      data: { states: STATES, grids: [{ key: 'march', cells: cells(march) }, { key: 'may', cells: cells(may) }] },
    }
  },
  'honest-scores': ({ run, tasks }) => {
    const [march, may] = ['exp013', 'exp025'].map(run)
    const scores = Array.from({ length: 11 }, (_, score) => score)
    const count = (one) => scores.map((score) => tasks().filter((task) => one.score(task.id) === score).length)
    return {
      numbers: { march: march.id, may: may.id, pass: PASS_MARK, marchLow: march.covered.filter((task) => march.score(task) !== null && march.score(task) < PASS_MARK).length, mayLow: may.failed },
      data: { bins: scores, mark: PASS_MARK, series: [{ key: 'march', counts: count(march) }, { key: 'may', counts: count(may) }] },
    }
  },
  'honest-change': ({ run, tasks }) => {
    const [march, may] = ['exp013', 'exp025'].map(run)
    const pairs = tasks().filter((task) => march.score(task.id) !== null && may.score(task.id) !== null)
      .map((task) => [task.index, march.score(task.id), may.score(task.id)])
    const down = pairs.filter(([, before, after]) => after < before).length
    const up = pairs.filter(([, before, after]) => after > before).length
    return { numbers: { march: march.id, may: may.id, both: pairs.length, up, down, same: pairs.length - up - down, pass: PASS_MARK }, data: { pairs, mark: PASS_MARK, domain: [0, 10] } }
  },
  'honest-flow': ({ run, tasks }) => {
    const [march, may] = ['exp013', 'exp025'].map(run)
    const links = STATES.flatMap((from, i) => STATES.map((to, j) => [i, j, tasks().filter((task) => march.byOneRule(task.id) === from && may.byOneRule(task.id) === to).length])).filter(([, , count]) => count > 0)
    return { numbers: { march: march.id, may: may.id, total: march.total, pass: PASS_MARK, stayed: links.find(([i, j]) => i === 1 && j === 1)[2] }, data: { from: STATES, to: STATES, links } }
  },
  'honest-sectors': ({ run, tasks }) => {
    const [march, may] = ['exp013', 'exp025'].map(run)
    const sectors = [...new Set(tasks().map((task) => task.sector))]
    const share = (one, sector) => { const inside = tasks().filter((task) => task.sector === sector); return round(100 * inside.filter((task) => one.byOneRule(task.id) === 'success').length / inside.length) }
    const rows = sectors.map((key) => ({ key, from: share(march, key), to: share(may, key) })).sort((a, b) => (b.to - b.from) - (a.to - a.from) || a.key.localeCompare(b.key, 'en'))
    return { numbers: { march: march.id, may: may.id, pass: PASS_MARK, risen: rows.filter((row) => row.to > row.from).length, usual: tasks().filter((task) => task.sector === 'finance').length, step: round(100 / tasks().filter((task) => task.sector === 'finance').length) }, data: { rows, domain: [40, 100] } }
  },
  'honest-heat': ({ run, tasks }) => {
    const ids = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011', 'exp013', 'exp014', 'exp017', 'exp018', 'exp019', 'exp020', 'exp021', 'exp022', 'exp023', 'exp024', 'exp025', 'exp026']
    const sectors = [...new Set(tasks().map((task) => task.sector))]
    const values = sectors.map((sector) => ids.map((id) => tasks().filter((task) => task.sector === sector && run(id).byOneRule(task.id) !== 'success').length))
    return { numbers: { runs: ids.length, pass: PASS_MARK, most: Math.max(...values.flat()), usual: tasks().filter((task) => task.sector === 'finance').length, retail: tasks().filter((task) => task.sector === 'retail').length }, data: { rows: sectors, columns: ids, models: ids.map((id) => run(id).model), values } }
  },
  'honest-rows': ({ run }) => {
    const rows = ['exp013', 'exp025', 'exp026'].map((id) => { const one = run(id); return { key: id, parts: [one.success, one.failed, one.error] } })
    return { numbers: { total: 220, pass: PASS_MARK, ruleDay: RULE_CHANGED, before: rows[0].parts[0], after: rows[1].parts[0] }, data: { parts: STATES, rows } }
  },
  'honest-scatter': ({ run, grade, tasks }) => {
    const [checked, graded] = [run('exp003'), grade('exp003')]
    const points = tasks().filter((task) => checked.score(task.id) !== null && graded.score(task.id) !== null).map((task) => [task.index, checked.score(task.id), round(graded.score(task.id))])
    return { numbers: { run: checked.id, points: points.length, average: fixed(graded.average) }, data: { points, x: [0, 10], y: [0, 100] } }
  },
  'honest-time': async ({ note }) => {
    const { current_policy: now, incident } = await note('runtime')
    return {
      numbers: { limit: now.job_timeout_minutes, stopped: incident.approx_minute, stops: now.watchdog_minutes, day: incident.started_at.slice(0, 10), fixDay: incident.fix.applied_at },
      data: {
        domain: [0, now.job_timeout_minutes],
        lanes: [{ key: 'stopped', spans: [[0, incident.approx_minute, 'ran']] }, { key: 'fixed', spans: [[0, now.watchdog_minutes, 'ran'], [now.watchdog_minutes, now.step_timeout_minutes, 'spare']] }],
        marks: [{ at: now.job_timeout_minutes, key: 'job' }],
      },
    }
  },
  'honest-bars': ({ run }) => {
    const one = run('exp025')
    const rows = one.sectors((sector) => sector.total - sector.success)
    return { numbers: { run: one.id, lost: rows.reduce((sum, row) => sum + row.value, 0), most: rows[0].value }, data: { rows } }
  },
  'honest-runs': ({ run }) => {
    const all = ['exp013', 'exp014', 'exp021', 'exp022', 'exp023', 'exp024', 'exp017', 'exp018', 'exp019', 'exp020', 'exp025', 'exp026'].map(run).sort((a, b) => a.date.localeCompare(b.date, 'en') || a.id.localeCompare(b.id, 'en'))
    return {
      numbers: { runs: all.length, ruleDay: RULE_CHANGED, pass: PASS_MARK, lowest: fixed(Math.min(...all.map((one) => (100 * one.success) / one.total))) },
      data: { runs: all.map((one) => ({ id: one.id, day: one.date, model: one.model, value: round((100 * one.success) / one.total) })), changed: all.findIndex((one) => one.date >= RULE_CHANGED) },
    }
  },
  'honest-strip': ({ grade, tasks }) => {
    const rows = ['exp003', 'exp035', 'exp042'].map((id) => { const one = grade(id); const values = tasks().filter((task) => one.score(task.id) !== null).map((task) => [task.index, round(one.score(task.id))]); return { key: id, values, middle: round(median(values, ([, value]) => value)) } })
    return { numbers: { graded: rows.map((row) => row.values.length).reduce((a, b) => a + b) }, data: { rows, domain: [0, 100] } }
  },
}
