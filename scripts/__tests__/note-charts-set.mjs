// What the test of one note's charts needs (scripts/__tests__/note-charts/<slug>.test.mjs):
// the charts as the build makes them and as the page draws them, and the raw
// records to count their numbers again from. Count from another file than the
// chart used where there is one: the task table of a report.md where the chart
// used the index, a commit where it used a facts file.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import { ROOT, buildCharts } from '../aggregate-note-charts.mjs'
import { loadSources } from '../note-charts/sources.mjs'
import { importSource, readRepoFile } from './note-text.mjs'

const sources = loadSources(ROOT)

/** { id: { numbers, data, sources } } of one note, made now from the published files. */
export const builtCharts = async (slug) => JSON.parse(await buildCharts(slug, await sources))

/** The same charts with their words and drawings: `[{ id, at, words, view(language, choice), control }]`. */
export async function shownCharts(slug) {
  const { chartSets, listCharts } = await importSource('scripts/__tests__/fixtures/note-charts-entry.tsx')
  return slug === 'list' ? listCharts : chartSets[slug]
}

/** The entry of one experiment in the report index, as it is published. */
export async function reportEntry(id) {
  const { reports } = JSON.parse(await readRepoFile('public/generated/reports-index.json'))
  const found = reports.filter((entry) => entry.short_id === id)
  assert.equal(found.length, 1, id)
  return found[0]
}

/** The report.md of one experiment. */
export const reportText = async (id) => readRepoFile(`batch-runner/results/${(await reportEntry(id)).meta.experiment_id}/report/report.md`)

/** A file as it was in a commit. Git must run in the repository itself: never set GIT_DIR or GIT_WORK_TREE. */
export const gitShow = (commit, path) => execFileSync('git', ['show', `${commit}:${path}`], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8', maxBuffer: 1 << 28 })

/**
 * Asks for one test for each chart of the set, named after it: `test('<id>: …')`.
 * There the builder counts the chart's numbers again and holds up every claim
 * that is not a number ("most", "none", "rose").
 */
export function everyChartIsRecounted(slug, testFile) {
  test(`every chart of ${slug} is counted again in this file`, async () => {
    const source = await readFile(new URL(testFile), 'utf8')
    for (const id of Object.keys(await builtCharts(slug))) assert.match(source, new RegExp(`^test\\('${id}: `, 'm'), `no test('${id}: …') in this file`)
  })
}

/** Map.groupBy, which Node 20 does not have yet. */
export function groupBy(list, keyOf) {
  const groups = new Map()
  for (const one of list) {
    const key = keyOf(one)
    groups.set(key, [...(groups.get(key) ?? []), one])
  }
  return groups
}
