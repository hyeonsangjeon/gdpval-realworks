#!/usr/bin/env node
// The numbers behind the charts of the Field Notes: one file for each note, in
// `src/generated/note-charts/`, imported by the page when it is built.
//
//   node scripts/aggregate-note-charts.mjs                      all of them
//   node scripts/aggregate-note-charts.mjs 360-minute-experiment  one note, while working on it
//
// 'list' has the charts of the list page and 'blocks' the one drawing there that
// regroups in depth (RunBlocks.tsx).
//
// It runs after aggregate-reports, aggregate-grades and the four note scripts,
// whose output it reads. Any doubt about a number stops the build here.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { printCharts } from './note-charts/output.mjs'
import { INDUSTRIES, loadSources } from './note-charts/sources.mjs'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const CHART_SETS = [
  'when-more-prompt-is-less', '360-minute-experiment', 'honest-pipeline-lower-score',
  'from-audio-to-multimodal-sandbox', 'what-does-success-mean', 'why-build-a-sandbox',
  'how-far-to-trust-an-ai-grade',
  'what-the-checker-saw',
  'does-more-thinking-help',
  'when-an-ai-never-finishes',
  'is-your-own-gpu-cheaper',
  'list', 'blocks',
]

/** By kind and then by name: files that are asked for together are ready in a different order every time. */
const KINDS = ['report', 'grade', 'second-grade', 'record', 'records', 'settings', 'note', 'facts', 'tasks']
const kindOf = (source) => KINDS.indexOf(source.split(':')[0])
export const inOrder = (sources) => [...sources].sort((a, b) => kindOf(a) - kindOf(b) || a.localeCompare(b, 'en'))

export async function buildCharts(set, sources) {
  const { charts } = await import(`./note-charts/${set}.mjs`)
  const built = {}
  for (const [id, build] of Object.entries(charts)) {
    const given = sources.forChart()
    try {
      const { numbers, data } = await build(given)
      built[id] = { numbers, data, sources: inOrder(given.used), ...(given.told.ownScoreOnly && { below: 'own-score' }) }
    } catch (error) {
      throw new Error(`the chart ${id} of ${set} cannot be built: ${error.message}`, { cause: error })
    }
  }
  return printCharts(set, built)
}

async function main(wanted) {
  const unknown = wanted.filter((set) => !CHART_SETS.includes(set))
  if (unknown.length) throw new Error(`no such note: ${unknown.join(', ')}`)
  const sources = await loadSources(ROOT)
  const folder = join(ROOT, 'src', 'generated', 'note-charts')
  const texts = new Map()
  for (const set of wanted.length ? wanted : CHART_SETS) texts.set(`${set}.json`, await buildCharts(set, sources))
  texts.set('tasks.json', `${JSON.stringify({
    ids: sources.tasks.map((task) => task.id), sectors: sources.tasks.map((task) => task.sector), occupations: sources.tasks.map((task) => task.occupation),
    industries: Object.entries(INDUSTRIES).map(([code, jobs]) => ({ code, jobs })),
  })}\n`)
  // Nothing is written until everything has been checked.
  await mkdir(folder, { recursive: true })
  for (const [name, text] of texts) await writeFile(join(folder, name), text)
  console.log(`✅ ${folder} (${[...texts].map(([name, text]) => `${name} ${text.length}`).join(', ')})`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
