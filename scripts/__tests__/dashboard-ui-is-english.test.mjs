// The dashboard routes are English until multi-language support lands.
//
// `/`, `/experiments`, `/experiments/:id` and `/grades/:gradeId` print English;
// the Notes articles (`/notes`, `/notes/:slug`) stay Korean and are left for the
// i18n work. #821 put Korean on the exp042 pages and older Korean sat in the
// cost card, the failure reasons, the theme toggle and the loading text, all
// on routes whose every other word is English. Nothing failed when that
// happened, so this file is what fails next time:
//
//   1. no dashboard source renders Hangul, comments excepted;
//   2. the Related Notes card reads English labels, not the Notes catalog;
//   3. no dashboard source formats with the browser's own locale, which is how
//      a Korean browser printed a Korean date in the footer;
//   4. the footer's timestamp is the same in every browser;
//   5. this file runs in CI.
//
// The rendered half of the same rule is checked in the browser:
// `a-file-that-never-published-is-not-a-broken-link.browser.mjs` loads the
// exp042 pages under a ko-KR locale and walks every text node and attribute,
// and `build-provenance.browser.mjs` reads the footer the same way.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SRC = join(ROOT, 'src')

/** Hangul Jamo, Compatibility Jamo, Jamo Extended-A, Syllables, Jamo Extended-B. */
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/

/**
 * The Notes section: Korean long-form articles kept for the i18n work. Only
 * the files that serve `/notes` and `/notes/:slug`; a dashboard module that
 * happens to import one of them is still scanned.
 */
const NOTES_FILES = new Set([
  'src/data/journal.ts',
  'src/data/journalLinks.ts',
  'src/pages/Journal.tsx',
  'src/pages/JournalArticle.tsx',
  'src/lib/promptComplexityBenchmark.ts',
])
const NOTES_DIRS = ['src/components/notes/']

/** Served to every route and scanned whole: none of them has comments to strip. */
const RAW_FILES = ['src/index.css', 'index.html', 'public/404.html']

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx'])

const repoPath = (file) => relative(ROOT, file).split(sep).join('/')

const isNotes = (rel) => NOTES_FILES.has(rel) || NOTES_DIRS.some((dir) => rel.startsWith(dir))

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(full))
    else if (SOURCE_EXTENSIONS.has(extname(entry.name))) out.push(full)
  }
  return out
}

/** Every dashboard source file, repo-relative. */
async function dashboardSources() {
  const files = (await walk(SRC)).map(repoPath).filter((rel) => !isNotes(rel))
  return files.sort()
}

/**
 * A source file with its comments gone, its strings and JSX text kept.
 *
 * esbuild drops comments and turns JSX text into string arguments, the same
 * way `high-magnitude-label.test.mjs` reads the page. `charset: 'utf8'` is
 * what makes this a check at all: esbuild's default ASCII charset rewrites
 * every Hangul syllable as `\uXXXX`, and a scan of that output passes on
 * anything. `.d.ts` files emit no code, so they are read whole.
 */
async function codeOf(rel) {
  const raw = await readFile(join(ROOT, rel), 'utf8')
  if (rel.endsWith('.d.ts')) return raw
  const require = createRequire(join(ROOT, 'package.json'))
  const { code } = await require('esbuild').transform(raw, {
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.jsx': 'jsx', '.js': 'js' }[extname(rel)],
    format: 'esm',
    target: 'node18',
    charset: 'utf8',
  })
  return code
}

async function loadTs(rel) {
  const require = createRequire(join(ROOT, 'package.json'))
  const source = await readFile(join(ROOT, rel), 'utf8')
  const { code } = await require('esbuild').transform(source, { loader: 'ts', format: 'esm', target: 'node18' })
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
}

/** The first Hangul-bearing line of `text`, for the failure message. */
function firstHangulLine(text) {
  return text.split('\n').find((line) => HANGUL.test(line))?.trim().slice(0, 120) ?? ''
}

test('no dashboard source renders Hangul', async () => {
  const files = await dashboardSources()
  // Teeth: the scan covered the files the Korean used to live in.
  for (const rel of [
    'src/App.tsx',
    'src/pages/ExperimentDetail.tsx',
    'src/pages/GradeDetail.tsx',
    'src/lib/cost.ts',
    'src/lib/composedReport.ts',
  ]) {
    assert.ok(files.includes(rel), `${rel} was not scanned`)
  }
  for (const rel of files) assert.equal(isNotes(rel), false, `${rel} is a Notes file`)

  const offenders = []
  for (const rel of files) {
    const code = await codeOf(rel)
    if (HANGUL.test(code)) offenders.push(`${rel}: ${firstHangulLine(code)}`)
  }
  for (const rel of RAW_FILES) {
    const raw = await readFile(join(ROOT, rel), 'utf8')
    if (HANGUL.test(raw)) offenders.push(`${rel}: ${firstHangulLine(raw)}`)
  }
  assert.deepEqual(offenders, [], 'Korean in a dashboard source file')

  // Teeth: the same transform still sees Hangul where it is meant to stay.
  assert.ok(HANGUL.test(await codeOf('src/data/journalLinks.ts')), 'the scan cannot see Hangul')
})

test('the Related Notes card reads English labels, not the Notes catalog', async () => {
  const labels = await loadTs('src/data/relatedNoteLabels.ts')
  const catalog = await loadTs('src/data/journalLinks.ts')

  const slugs = Object.keys(catalog.journalCatalog)
  assert.ok(slugs.length > 0, 'the Notes catalog is empty')
  for (const slug of slugs) {
    const title = labels.relatedNoteTitle(slug)
    assert.notEqual(title, slug, `${slug} has no English title`)
    assert.doesNotMatch(title, HANGUL, `${slug}: ${title}`)
  }
  for (const lens of Object.keys(catalog.lensLabels)) {
    const label = labels.relatedNoteLensLabels[lens]
    assert.equal(typeof label, 'string', `${lens} has no English lens label`)
    assert.doesNotMatch(label, HANGUL, `${lens}: ${label}`)
  }
  // An unknown slug falls back to itself, never to Korean.
  assert.equal(labels.relatedNoteTitle('no-such-note'), 'no-such-note')

  const page = await readFile(join(ROOT, 'src/pages/ExperimentDetail.tsx'), 'utf8')
  assert.ok(page.includes('relatedNoteTitle(article.slug)'), 'the card no longer reads relatedNoteTitle')
  assert.ok(page.includes('relatedNoteLensLabels[article.lens]'), 'the card no longer reads relatedNoteLensLabels')
  assert.equal(page.includes('{article.title}'), false, 'the card prints the Korean catalog title')
  assert.doesNotMatch(page, /\blensLabels\[/, 'the card prints the Korean catalog lens label')
})

test("no dashboard source formats with the browser's locale", async () => {
  const offenders = []
  for (const rel of await dashboardSources()) {
    const code = await codeOf(rel)
    // No locale, an explicit `undefined` or `[]`, or the browser's own list: each follows the viewer.
    for (const pattern of [
      /\.toLocale(?:Date|Time)?String\(\s*(?:\)|undefined\b|void 0\b|\[\s*\]|navigator\.)/,
      /\bIntl\.[A-Z]\w*\(\s*(?:\)|undefined\b|void 0\b|\[\s*\]|navigator\.)/,
      /\bnavigator\.languages?\b/,
      /\.localeCompare\(\s*[^,()]+\)/,
    ]) {
      const match = pattern.exec(code)
      if (match) offenders.push(`${rel}: ${match[0]}`)
    }
  }
  assert.deepEqual(offenders, [], 'a locale-dependent format on a dashboard route')
})

test('the UTC timestamp is the same in every browser', async () => {
  const { fmtUtcTimestamp } = await loadTs('src/lib/format.ts')
  assert.equal(fmtUtcTimestamp('2026-11-28T18:04:29.022Z'), '2026-11-28 18:04:29 UTC')
  assert.equal(fmtUtcTimestamp('not a date'), 'not a date')
})

test('this test runs in CI', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  assert.match(pkg.scripts['test:aggregate:prepared'], /dashboard-ui-is-english\.test\.mjs/)
})
