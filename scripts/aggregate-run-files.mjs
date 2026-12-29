#!/usr/bin/env node
/**
 * One small file for each run: public/generated/runs/<short id>.json.
 *
 * The page of a run needs one row of the index of all runs (1 MB) and one row
 * of the index of all gradings (5 MB). This puts the two rows side by side.
 * `grade` is the grading that src/lib/officialFilter.ts picks for the run, or
 * null: then the run was not judged. A run that was judged but has no report
 * gets a file as well, with the place of its scores, so that its address does
 * not end nowhere.
 *
 * It reads what the scripts before it wrote: reports-index.json,
 * grades-index.json, prompt-architecture.json and errors.json.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const GENERATED = join(ROOT, 'public', 'generated')

/** The rule that picks the grading of a run, read from the site's own code, so that there is one rule and not two. */
export async function loadOfficialFilter() {
  const { outputFiles } = await build({ entryPoints: [join(ROOT, 'src', 'lib', 'officialFilter.ts')], bundle: true, write: false, format: 'esm', logLevel: 'silent' })
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
}

/** `exp060_a62_head45` as `exp060`. */
const shortId = (experimentId) => /^exp\d+[a-z]*/.exec(experimentId)?.[0] ?? null

/** Why the tasks of a run did not finish, where we read that out of its record ourselves. For the other runs the page finds it by the same table. */
function readByUs({ runs, tasks, words, reasons }) {
  return new Map(runs.filter(({ read }) => read).map(({ run, failed }) => [run, Object.fromEntries(failed.map(([task, word]) => [tasks[task][0], { name: reasons[words[word][1]].name, said: words[word][0] }]))]))
}

/** The files by the short id of their run. */
export function runFiles({ reports, grades, prompts, errors = null, differences = {}, experimentGradeFor, isHiddenGrade, composedEntryOfGradeId }) {
  const about = new Map(prompts.map((entry) => [entry.exp_id, entry.description?.trim() || null]))
  const read = errors ? readByUs(errors) : new Map()
  const different = (run) => differences[run]?.different ?? null
  const files = new Map()
  for (const report of reports) {
    const run = report.short_id
    files.set(run, { run, different: different(run), about: about.get(report.meta.experiment_id) ?? null, report, grade: experimentGradeFor(grades, report.meta.experiment_id) ?? null, ...(read.has(run) ? { why: read.get(run) } : {}) })
  }
  for (const { experiment_id: experimentId, is_dummy: demo } of grades) {
    const run = shortId(experimentId)
    // The smoke tests are named exp99x. They are no runs that a reader could look for.
    if (!run || demo || files.has(run) || /^exp99/.test(run)) continue
    const grade = experimentGradeFor(grades, experimentId)
    const whole = grades.find(({ id }) => id === composedEntryOfGradeId(grade.id))
    files.set(run, {
      run,
      different: different(run),
      about: about.get(experimentId) ?? null,
      report: null,
      grade: null,
      scores: { grade: grade.id, model: grade.inference_model, tasks: grade.summary.total_tasks, judged: grade.summary.graded_tasks, listed: !isHiddenGrade(grade) },
      part_of: whole?.run_short_id ?? null,
    })
  }
  return files
}

async function main() {
  const read = async (name) => JSON.parse(await readFile(join(GENERATED, name), 'utf8'))
  const [{ reports }, grades, { experiments: prompts }, errors, differences, { experimentGradeFor, isHiddenGrade }, { composedEntryOfGradeId }] = await Promise.all([
    read('reports-index.json'), read('grades-index.json'), read('prompt-architecture.json'), read('errors.json'),
    readFile(join(ROOT, 'src', 'data', 'runDifferences.json'), 'utf8').then(JSON.parse), loadOfficialFilter(), import('../src/lib/officialExperimentScope.js'),
  ])
  const files = runFiles({ reports, grades, prompts, errors, differences, experimentGradeFor, isHiddenGrade, composedEntryOfGradeId })
  const folder = join(GENERATED, 'runs')
  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  let bytes = 0
  for (const [run, file] of files) {
    const text = JSON.stringify(file)
    bytes += text.length
    await writeFile(join(folder, `${run}.json`), text)
  }
  console.log(`✅ Wrote ${files.size} run file(s), ${Math.round(bytes / files.size / 1000)} kB on average → runs/`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
