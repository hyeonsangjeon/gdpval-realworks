// The one drawing of the list page that regroups in depth, counted again from
// the task tables of the 21 reports. The chart was made from the report index.
import assert from 'node:assert/strict'
import test from 'node:test'

import { builtCharts, everyChartIsRecounted, reportEntry, reportText } from '../note-charts-set.mjs'
import { readRepoFile } from '../note-text.mjs'

everyChartIsRecounted('blocks', import.meta.url)

test('list-same-blocks: every block is a task that got stuck, and they pile up on a few tasks', async () => {
  const { numbers, data, below } = (await builtCharts('blocks'))['list-same-blocks']
  const tasks = JSON.parse(await readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json')).tasks.map((task) => task.task_id.slice(0, 8))
  const stuck = new Map()
  const perRun = {}
  for (const { id } of data.runs) {
    const rows = [...(await reportText(id)).matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|.*?\| \S+ (success|error|qa_failed) \| (?:Yes|-) \| \d+ \| (?:(\d+)\/10|-) \|/gm)]
    assert.equal(rows.length, 220, id)
    const own = rows.filter(([, , status, score]) => status === 'error' || Number(score) < 5)
    // Which tasks they are, and which of them stopped with an error: twice the place in the task list, and one more for an error.
    assert.deepEqual(data.stuck[data.runs.findIndex((run) => run.id === id)], own.map(([, task, status]) => 2 * tasks.indexOf(task) + Number(status === 'error')).sort((a, b) => a - b), id)
    perRun[id] = own.length
    for (const [, task] of own) stuck.set(task, (stuck.get(task) ?? 0) + 1)
  }
  const counts = Object.values(perRun)
  const total = counts.reduce((sum, count) => sum + count, 0)
  const most = [...stuck.values()].sort((a, b) => b - a)
  assert.deepEqual([numbers.runs, numbers.tasks, numbers.stuck, numbers.never], [21, 220, total, 220 - stuck.size])
  assert.deepEqual([numbers.stuck, numbers.never, numbers.fifth], [1177, 48, 44])
  assert.equal(numbers.fifthShare, Math.round((100 * most.slice(0, 44).reduce((sum, count) => sum + count, 0)) / total))
  assert.deepEqual([numbers.fewest, numbers.most], [Math.min(...counts), Math.max(...counts)])
  assert.deepEqual(data.stuck.map((list) => list.length), data.runs.map(({ id }) => perRun[id]))
  // "Every experiment has some", and the runs of May and July have the fewest.
  assert.ok(counts.every((count) => count > 0))
  assert.deepEqual(Object.entries(perRun).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([id]) => id).sort(), ['exp025', 'exp026'])
  // "The model was not asked for a score" in the two full runs that are left out.
  for (const id of ['exp035', 'exp042']) assert.equal(Object.keys((await reportEntry(id)).task_qa ?? {}).length, 0)
  assert.equal(below, 'own-score')
})
