#!/usr/bin/env node

// aggregate-gradings.mjs
// What the page of a grading says beside its own file: one small file for all of
// them, public/generated/gradings.json.
//
// `runs` has a line for every run that was judged: its listed grading, the sentence
// on what was different about it, its days, and how many tasks it finished in what
// time. So /grades/exp059 finds the listed grading of that run. `links` leads from a
// grading that a later one replaced to that one, and from a recomputed one to its
// source. The list of runs has 30 KB and the index of the gradings 5 MB, and the
// page needs this much of them.
//
// It reads what the scripts before it wrote: runs.json and grades-index.json.

import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadOfficialFilter } from './load-official-filter.mjs'

const GENERATED = join(fileURLToPath(new URL('..', import.meta.url)), 'public', 'generated')
const { derivedSourceFor, hiddenGradeReason, successorGradeFor } = await loadOfficialFilter()

/** The grading that a line on the page leads to, for one that the list of gradings leaves out. */
const OTHER = { superseded: successorGradeFor, derived: derivedSourceFor }

export function buildGradings({ runs, grades }) {
  const judged = runs.filter(({ grade }) => grade).map(({ run, grade, different, from, date, dayOfJudging, seconds, tasks, finished }) => ({ run, grade, different, from, date, ...(dayOfJudging ? { dayOfJudging } : {}), seconds, tasks, finished }))
  const links = grades.flatMap((grade) => { const other = OTHER[hiddenGradeReason(grade)]?.(grade, grades); return other ? [[grade.id, other.id]] : [] })
  return { schema: 'gradings-v1', runs: judged, links: Object.fromEntries(links) }
}

async function main() {
  const [{ runs }, grades] = await Promise.all(['runs.json', 'grades-index.json'].map(async (name) => JSON.parse(await readFile(join(GENERATED, name), 'utf8'))))
  const gradings = buildGradings({ runs, grades })
  const text = `${JSON.stringify(gradings)}\n`
  await writeFile(join(GENERATED, 'gradings.json'), text)
  console.log(`✅ gradings.json: ${gradings.runs.length} judged runs, ${Object.keys(gradings.links).length} gradings that lead to another one (${Math.round(text.length / 1024)} KB)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
