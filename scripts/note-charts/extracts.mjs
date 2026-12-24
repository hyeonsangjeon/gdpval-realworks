#!/usr/bin/env node
// Numbers taken out of large or distant records. A build has no network and
// does not read 170 MB of grades for a few hundred numbers, so what the charts
// of a note need of them stands in data/notes/charts/<slug>.yaml, small enough
// to be read. How each value is found is written down once more as a program:
// scripts/note-charts/extracts/<slug>.mjs makes the same values again from the
// records, at the commits src/data/repositories.ts names, and
// note-charts-extracts.test.mjs compares the two.
//
//   node scripts/note-charts/extracts.mjs <slug> [folder with clones]    says where they differ
//   node scripts/note-charts/extracts.mjs <slug> [folder] --write        writes a file that is not there yet, one row a line. Comments are yours to add.
//
// A recipe exports what it reads, what it makes of it, and what no record says:
//
//   export const reads = { 'when-reasoning-pays-off': ['benchmarks/02-multi-step-reasoning/runs', 'pricing/…yaml'] }
//   export const take = ({ 'when-reasoning-pays-off': records }) => ({ requests: records.list('…/runs').map(records.json).map(…) })
//   export const byHand = { 'puzzles.questions': 'our short names for the twenty questions' }
//
// So a value in the file is either made again or named here with a reason. The
// file begins with `from`, the commits it was read at: that line is made too.
// `list(folder)` gives the paths under it, `text(path)`, `json(path)` and
// `yaml(path)` a file. This repository needs no clone, and its history is at
// hand: 'gdpval-realworks@<commit>' reads a report that was replaced later. The
// others are looked for as <folder>/<name>, and a bare fetch of the commit is
// enough.
import { execFileSync, spawnSync } from 'node:child_process'
import { access, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'
import YAML from 'yaml'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
export const HERE = 'gdpval-realworks'
export const pathOf = (slug) => `data/notes/charts/${slug}.yaml`
const must = (condition, message) => { if (!condition) throw new Error(message) }

/** The commit each repository is read at. The page links to the same ones, so they stand in a file of the page. */
export async function commits() {
  const source = await readFile(join(ROOT, 'src/data/repositories.ts'), 'utf8')
  return Object.fromEntries([...source.matchAll(/^ {2}'([a-z0-9-]+)': '([0-9a-f]{40})',$/gm)].map(([, repository, commit]) => [repository, commit]))
}

/** The files under `paths` as they were at the commit, without a checkout: two git processes, however many files there are. */
export function recordsAt(clone, commit, paths) {
  const ids = new Map(execFileSync('git', ['-C', clone, 'ls-tree', '-r', '-z', commit, '--', ...paths], { encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\0').filter(Boolean).map((line) => { const [head, path] = line.split('\t'); return [path, head.split(' ')[2]] }))
  for (const path of paths) must([...ids.keys()].some((file) => file === path || file.startsWith(`${path}/`)), `${path} is not in ${commit}`)
  const { stdout, status } = spawnSync('git', ['-C', clone, 'cat-file', '--batch'], { input: [...ids.values()].join('\n'), maxBuffer: 1 << 30 })
  must(status === 0, `git cannot read ${commit}`)
  const files = new Map()
  let at = 0
  for (const [path, id] of ids) {
    const end = stdout.indexOf(10, at)
    const [found, kind, size] = stdout.subarray(at, end).toString().split(' ')
    must(found === id && kind === 'blob', `${path} cannot be read`)
    files.set(path, stdout.subarray(end + 1, end + 1 + Number(size)))
    at = end + 2 + Number(size)
  }
  const text = (path) => { must(files.has(path), `the recipe does not say that it reads ${path}`); return files.get(path).toString('utf8') }
  return { list: (folder) => [...files.keys()].filter((path) => path.startsWith(`${folder}/`)), text, json: (path) => JSON.parse(text(path)), yaml: (path) => YAML.parse(text(path)) }
}

const isMap = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const short = (value) => { const text = JSON.stringify(value) ?? 'nothing'; return text.length > 90 ? `${text.slice(0, 90)}…` : text }

/** Where a file says something else than the records, or something nobody has made again. Comments and the order of the keys are free. */
export function differences(there, made, byHand = {}, path = '') {
  if (path in byHand) return made === undefined ? [] : [`${path} is made from the records, so it is not typed by hand`]
  if (made === undefined) return [`${path}: no record says it, and byHand does not name it`]
  if (there === undefined) return [`${path} is not in the file`]
  if (isMap(there) && isMap(made)) return [...new Set([...Object.keys(there), ...Object.keys(made)])].flatMap((key) => differences(there[key], made[key], byHand, path ? `${path}.${key}` : key))
  if (isDeepStrictEqual(there, made)) return []
  if (Array.isArray(there) && Array.isArray(made)) {
    if (there.length !== made.length) return [`${path}: ${there.length} rows in the file and ${made.length} in the records`]
    const row = there.findIndex((one, index) => !isDeepStrictEqual(one, made[index]))
    return [`${path}, row ${row + 1}: the file says ${short(there[row])} and the records ${short(made[row])}`]
  }
  return [`${path}: the file says ${short(there)} and the records ${short(made)}`]
}

const recipe = (slug) => import(`./extracts/${slug}.mjs`)
/** The repositories a recipe reads that are not this one. */
export const elsewhere = async (slug) => Object.keys((await recipe(slug)).reads).filter((name) => name.split('@')[0] !== HERE)

/** The values of a note's file, made from the records. */
export async function takeOut(slug, clones) {
  const [{ reads, take }, pinned] = await Promise.all([recipe(slug), commits()])
  const records = {}
  for (const [name, paths] of Object.entries(reads)) {
    const [repository, older] = name.split('@')
    must(pinned[repository], `${repository} is not in src/data/repositories.ts`)
    must(!older || (repository === HERE && /^[0-9a-f]{40}$/.test(older)), `${name}: only this repository is read at a second commit, and by its whole name`)
    records[name] = recordsAt(repository === HERE ? ROOT : join(clones, repository), older ?? pinned[repository], paths)
  }
  const from = Object.keys(reads).map((name) => (name.includes('@') ? name : `${name}@${pinned[name]}`))
  return JSON.parse(JSON.stringify({ from, ...take(records) }))
}

/** What is wrong with a note's file: nothing, if every value is made again or named in byHand. */
export async function check(slug, clones) {
  const [there, made, { byHand }] = await Promise.all([readFile(join(ROOT, pathOf(slug)), 'utf8').then(YAML.parse), takeOut(slug, clones), recipe(slug)])
  return differences(there, made, byHand)
}

/** One line for each row, and short things on one line, so that a change can be read in a diff. */
const print = (value, indent = '') => {
  const flat = JSON.stringify(value)
  if (value === null || typeof value !== 'object' || (flat.length < 100 && !Object.values(value).some((item) => item && typeof item === 'object'))) return flat
  const lines = Array.isArray(value) ? value.map((item) => `${indent}- ${JSON.stringify(item)}`)
    : Object.entries(value).map(([key, item]) => { const below = print(item, `${indent}  `); return `${indent}${JSON.stringify(key)}:${below.includes('\n') || below.startsWith(`${indent}  `) ? '\n' : ' '}${below}` })
  return lines.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [slug, clones] = process.argv.slice(2).filter((word) => !word.startsWith('--'))
  must(slug, 'node scripts/note-charts/extracts.mjs <slug> [folder with clones] [--write]')
  const file = join(ROOT, pathOf(slug))
  const there = await access(file).then(() => true, () => false)
  if (process.argv.includes('--write')) {
    must(!there, `${pathOf(slug)} is there, with comments that would be lost. Correct it by hand.`)
    await writeFile(file, `# What the charts of this note use. scripts/note-charts/extracts/${slug}.mjs makes the same values again from the records.\n${print(await takeOut(slug, clones))}\n`)
  } else must(there, `${pathOf(slug)} is not there yet: --write`)
  const wrong = await check(slug, clones)
  console.log(wrong.length ? `❌ ${pathOf(slug)}\n${wrong.slice(0, 20).join('\n')}` : `✅ ${pathOf(slug)} is what the records say`)
  if (wrong.length) process.exitCode = 1
}
