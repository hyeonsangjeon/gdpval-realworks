// The numbers a note takes out of large or distant records stand in
// data/notes/charts/<slug>.yaml. Its recipe (scripts/note-charts/extracts)
// makes them again from the records here, and every value has to be the same:
// always where the records are in this repository, whose history is at hand,
// and for the other repositories where there are clones of them. A build and
// most test runs have no network.
//
//   NOTE_CLONES=<folder with the clones> node --test scripts/__tests__/note-charts-extracts.test.mjs
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { access, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'

import { HERE, check, commits, differences, elsewhere, pathOf } from '../note-charts/extracts.mjs'
import { NOTE_SLUGS, importSource, readRepoFile } from './note-text.mjs'

const slugs = (await readdir(new URL('../note-charts/extracts/', import.meta.url)).catch(() => [])).map((name) => name.replace(/\.mjs$/, '')).sort()
const files = new Map(await Promise.all(slugs.map(async (slug) => [slug, await readRepoFile(pathOf(slug))])))
const distant = new Map(await Promise.all(slugs.map(async (slug) => [slug, await elsewhere(slug)])))
const CLONES = process.env.NOTE_CLONES

test('a recipe belongs to a note, and reads the commits the page links to', async () => {
  const [pinned, { repositories, repositoryHref }] = await Promise.all([commits(), importSource('src/data/repositories.ts')])
  assert.deepEqual(pinned, repositories, 'the script finds other commits than the page has')
  for (const [name, commit] of Object.entries(repositories)) assert.equal(repositoryHref(name, 'docs'), `https://github.com/hyeonsangjeon/${name}/tree/${commit}/docs`)
  for (const slug of slugs) assert.ok(Object.values(NOTE_SLUGS).includes(slug), slug)
  // The other way round: a note with files of its own (all but the first six) has a recipe for its data file.
  const filesIn = (folder) => readdir(new URL(`../../${folder}/`, import.meta.url)).catch(() => [])
  const [cards, data] = await Promise.all(['src/notes/ko/cards', 'data/notes/charts'].map(filesIn))
  for (const slug of cards.map((name) => name.replace(/\.ts$/, ''))) if (data.includes(`${slug}.yaml`)) assert.ok(slugs.includes(slug), `${pathOf(slug)} has no recipe in scripts/note-charts/extracts`)
  // What a recipe reads in another repository is named on the note's page too.
  const { journalCatalog } = await importSource('src/data/journalLinks.ts')
  for (const [slug, names] of distant) for (const name of names) assert.ok(journalCatalog[slug].repositories?.includes(name), `${slug} reads ${name}, and its page does not say so`)
})

test('the files hold numbers and short codes, and nothing private', () => {
  for (const [slug, text] of files) {
    assert.ok(text.length <= 100_000, `${slug}: ${text.length} bytes`)
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.\w|azure\.com|\/Users\/|subscriptions?\//i, slug)
    const walk = (value) => {
      if (value && typeof value === 'object') Object.values(value).forEach(walk)
      else assert.ok(value === null || typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && value.length <= 200), `${slug}: ${JSON.stringify(value)}`)
    }
    walk(YAML.parse(text))
  }
})

test('a value that differs, is missing or is made by nobody is found, each by its place', () => {
  const file = { prices: { day: '2026-05-19', read: 4 }, names: ['a'], rows: [[1, 2], [3, 4]] }
  assert.deepEqual(differences(file, { prices: { day: '2026-05-19', read: 4 }, rows: [[1, 2], [3, 4]] }, { names: 'ours' }), [])
  assert.deepEqual(differences(file, { prices: { read: 5 }, rows: [[1, 2], [3, 5]], more: 1 }), [
    'prices.day: no record says it, and byHand does not name it', 'prices.read: the file says 4 and the records 5',
    'names: no record says it, and byHand does not name it', 'rows, row 2: the file says [3,4] and the records [3,5]', 'more is not in the file',
  ])
  assert.deepEqual(differences(file.rows, [[1, 2]], {}, 'rows'), ['rows: 2 rows in the file and 1 in the records'])
  assert.deepEqual(differences({ names: ['a'] }, { names: ['a'] }, { names: 'ours' }), ['names is made from the records, so it is not typed by hand'])
})

const isWhatTheRecordsSay = async (slug) => assert.deepEqual(await check(slug, CLONES), [], `node scripts/note-charts/extracts.mjs ${slug} <folder with clones>`)

test(`the files made from ${HERE} alone are what its records say`, async () => { for (const [slug, names] of distant) if (names.length === 0) await isWhatTheRecordsSay(slug) })

test('the files made from other repositories are what their pinned commits say', { skip: !CLONES && 'NOTE_CLONES names no folder with clones' }, async () => { for (const [slug, names] of distant) if (names.length > 0) await isWhatTheRecordsSay(slug) })

// ── The links a reader follows from a note into our repositories ──
const OURS = /^https:\/\/github\.com\/hyeonsangjeon\/([a-z0-9-]+)\/(?:blob|tree)\/([0-9a-f]{40})(?:\/([^#?]+))?(?:\?plain=1)?(?:#L(\d+)(?:-L(\d+))?)?$/
/** A commit as a whole, and a file as it is now: neither has a line. */
const WITHOUT_LINE = /^https:\/\/github\.com\/hyeonsangjeon\/gdpval-realworks\/(?:commit\/([0-9a-f]{40})|blob\/main\/([^#?]+))$/
const folderOf = (repository) => (repository === HERE ? fileURLToPath(new URL('../..', import.meta.url)) : join(CLONES, repository))
/** How many lines a file has at a commit. A folder has as many as you like, and what is not there has none. */
function linesAt(repository, commit, path) {
  const [clone, name] = [folderOf(repository), `${commit}:${path}`]
  const kind = spawnSync('git', ['-C', clone, 'cat-file', '-t', name], { encoding: 'utf8' }).stdout.trim()
  if (kind !== 'blob') return kind === 'tree' ? Infinity : 0
  return execFileSync('git', ['-C', clone, 'cat-file', 'blob', name], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').length
}

test('a link from a note into one of our repositories leads to a file that is there, and to a line it has', async () => {
  const [{ pages }, { repositories }] = await Promise.all(['scripts/__tests__/fixtures/notes-entry.ts', 'src/data/repositories.ts'].map((path) => importSource(path)))
  const links = Object.entries(pages).flatMap(([slug, page]) => [
    ...(page.articles?.ko.evidence ?? []).map(({ id, href }) => [`${slug}, source ${id}`, href.match(OURS)?.slice(1)]),
    // Under a chart: 'records:<repository>/<folder>'.
    ...page.charts.flatMap((chart) => chart.sources.filter((source) => source.startsWith('records:')).map((source) => { const [repository, ...folder] = source.slice('records:'.length).split('/'); return [`${slug}, chart ${chart.id}`, [repository, repositories[repository], folder.join('/')]] })),
  ]).filter(([, link]) => link && (link[0] === HERE || CLONES))
  // No link is left out because this test cannot read it.
  for (const [slug, page] of Object.entries(pages)) for (const { id, href } of page.articles?.ko.evidence ?? []) {
    if (!href.includes('//github.com/hyeonsangjeon/')) continue
    const place = `${slug}, source ${id}`
    assert.doesNotMatch(href, /\.md#L\d/, `${place}: GitHub opens a document at its top. With ?plain=1 before the # it goes to the line`)
    if (OURS.test(href)) continue
    const [, commit, file] = href.match(WITHOUT_LINE) ?? assert.fail(`${place}: this test cannot read ${href}`)
    if (commit) assert.equal(spawnSync('git', ['-C', folderOf(HERE), 'cat-file', '-t', commit], { encoding: 'utf8' }).stdout.trim(), 'commit', `${place}: no commit ${commit}`)
    else await assert.doesNotReject(access(join(folderOf(HERE), decodeURIComponent(file))), `${place}: ${file} is not in the repository now`)
  }
  for (const [place, [repository, commit, path = '', from, to]] of links) {
    const lines = linesAt(repository, commit, decodeURIComponent(path))
    assert.ok(lines > 0, `${place}: ${path} is not in ${repository} at ${commit}`)
    assert.ok(Number(to ?? from ?? 1) <= lines, `${place}: ${path} has only ${lines} lines`)
  }
})
