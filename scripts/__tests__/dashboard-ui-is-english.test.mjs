// The dashboard routes are English for everyone. The Field Notes are the one
// part of the site a reader can switch: `/notes` and `/notes/:slug` come in
// Korean and in English.
//
// #821 put Korean on the exp042 pages and older Korean sat in the cost card, the
// failure reasons, the theme toggle and the loading text, all on routes whose
// every other word is English. Nothing failed when that happened, so this file
// is what fails next time:
//
//   1. no source renders Hangul except the few that hold the Korean of the
//      notes. The note pages and pictures are scanned too: they take every word
//      from those files or from the English ones, so Korean typed into one of
//      them would show up in the middle of an English note;
//   2. the Related Notes card reads English labels, not the Korean catalog;
//   3. no source formats with the browser's own locale, which is how a Korean
//      browser printed a Korean date in the footer. The one exception decides
//      the language of the notes, and no dashboard page may use it;
//   4. the footer's timestamp is the same in every browser;
//   5. this file runs in CI.
//
// The rendered half of the same rule is checked in the browser:
// `a-file-that-never-published-is-not-a-broken-link.browser.mjs` loads the
// exp042 pages under a ko-KR locale and walks every text node and attribute,
// `build-provenance.browser.mjs` reads the footer the same way, and
// `note-language.browser.mjs` opens the dashboard in a Korean browser from a
// Korean note.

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
 * The Korean of the Field Notes, by name. Nothing else in `src` may render
 * Hangul: not the pages that show the notes, and not their English.
 */
const KOREAN_FILES = new Set([
  'src/data/journal.ts',
  'src/data/journalLinks.ts',
  // Holds one Korean word: the name of the language in the switch.
  'src/notes/language.ts',
])
const KOREAN_DIRS = ['src/notes/ko/']

/** Reads the browser's language, to choose between the two languages of the notes. */
const LANGUAGE_RULE = 'src/notes/language.ts'

/** Everything that serves `/notes` and `/notes/:slug`. The dashboard is the rest. */
const NOTES_FILES = new Set(['src/data/journal.ts', 'src/pages/Journal.tsx', 'src/pages/JournalArticle.tsx'])
const NOTES_DIRS = ['src/notes/', 'src/components/notes/']

/** Served to every route and scanned whole: none of them has comments to strip. */
const RAW_FILES = ['src/index.css', 'index.html', 'public/404.html']

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx'])

const repoPath = (file) => relative(ROOT, file).split(sep).join('/')

const isIn = (files, dirs) => (rel) => files.has(rel) || dirs.some((dir) => rel.startsWith(dir))
const holdsKorean = isIn(KOREAN_FILES, KOREAN_DIRS)
const isNotes = isIn(NOTES_FILES, NOTES_DIRS)

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(full))
    else if (SOURCE_EXTENSIONS.has(extname(entry.name))) out.push(full)
  }
  return out
}

/** Every source file of the site, repo-relative. */
async function sources() {
  return (await walk(SRC)).map(repoPath).sort()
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

test('no source renders Hangul outside the Korean of the notes', async () => {
  const all = await sources()
  const files = all.filter((rel) => !holdsKorean(rel))
  // Teeth: the scan covered the files the Korean used to live in, on the dashboard and in the notes.
  for (const rel of [
    'src/App.tsx',
    'src/pages/ExperimentDetail.tsx',
    'src/components/run/Run.tsx',
    'src/components/run/readRun.ts',
    'src/pages/GradeDetail.tsx',
    'src/lib/cost.ts',
    'src/lib/composedReport.ts',
    'src/lib/promptComplexityBenchmark.ts',
    'src/pages/Journal.tsx',
    'src/pages/JournalArticle.tsx',
    'src/components/notes/NoteHeroVisual.tsx',
    'src/components/notes/LanguageSwitch.tsx',
    'src/components/notes/charts/NoteChart.tsx',
    'src/components/notes/charts/ChartControl.tsx',
    'src/components/notes/charts/forms/unitGrid.tsx',
    'src/notes/charts/define.ts',
    'src/notes/charts/words.ts',
    'src/notes/charts/360-minute-experiment.ts',
    'src/notes/en/charts/shared.ts',
    'src/notes/en/shared.ts',
    'src/notes/en/360-minute-experiment.ts',
  ]) {
    assert.ok(files.includes(rel), `${rel} was not scanned`)
  }

  const offenders = []
  for (const rel of files) {
    const code = await codeOf(rel)
    if (HANGUL.test(code)) offenders.push(`${rel}: ${firstHangulLine(code)}`)
  }
  for (const rel of RAW_FILES) {
    const raw = await readFile(join(ROOT, rel), 'utf8')
    if (HANGUL.test(raw)) offenders.push(`${rel}: ${firstHangulLine(raw)}`)
  }
  assert.deepEqual(offenders, [], 'Korean in a file that is not one of the Korean ones')

  // Teeth: the same transform still sees Hangul where it is meant to stay, and no
  // file is on the list without a reason to be.
  const korean = all.filter(holdsKorean)
  assert.ok(korean.length >= KOREAN_FILES.size + 6, 'a Korean file has moved')
  for (const rel of korean) assert.ok(HANGUL.test(await codeOf(rel)), `${rel} holds no Korean, so it needs no exception`)
  const rule = await codeOf(LANGUAGE_RULE)
  assert.deepEqual(rule.match(new RegExp(`${HANGUL.source}+`, 'g')), ['한국어'], 'the language rule holds more than the name of the language')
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

  const page = await readFile(join(ROOT, 'src/components/run/Run.tsx'), 'utf8')
  assert.ok(page.includes('relatedNoteTitle(slug)'), 'the page no longer reads relatedNoteTitle')
  assert.ok(page.includes('relatedNoteLensLabels[lens]'), 'the page no longer reads relatedNoteLensLabels')
  assert.doesNotMatch(page, /notes\.map\(\(\{[^}]*\btitle\b/, 'the page prints the Korean catalog title')
  assert.doesNotMatch(page, /\blensLabels\[/, 'the card prints the Korean catalog lens label')
})

test("no source formats with the browser's locale, and the dashboard cannot follow the notes' language", async () => {
  const offenders = []
  const all = await sources()
  assert.ok(all.includes(LANGUAGE_RULE), `${LANGUAGE_RULE} has moved`)
  for (const rel of all) {
    const code = await codeOf(rel)
    // The dashboard links to the notes by address. It takes nothing else from them.
    if (!isNotes(rel) && rel !== 'src/App.tsx') {
      const taken = /from "[^"]*(?:\/notes\/|\/Journal(?:Article)?)[^"]*"/.exec(code)
      if (taken) offenders.push(`${rel}: ${taken[0]}`)
    }
    if (rel === LANGUAGE_RULE) continue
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
  assert.deepEqual(offenders, [], 'something that changes with the browser')
  // The exception is there for one thing: which language a note opens in.
  assert.equal((await codeOf(LANGUAGE_RULE)).match(/navigator\.\w+/g)?.join(), 'navigator.language')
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
