// A note is known by its slug in a few lists. The compiler asks for a line in
// those of `src`; this holds the others against them, so that a note is either
// everywhere or nowhere, and checks what every note with files of its own owes
// its reader, whoever writes it.
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import test from 'node:test'
import YAML from 'yaml'

import { CHART_SETS } from '../aggregate-note-charts.mjs'
import { NOTE_SLUGS, importSource, loadNotes, readRepoFile } from './note-text.mjs'

const slugs = Object.values(NOTE_SLUGS)
const [{ journalCatalog, NOTE_TOPICS }, { repositories }, { proseParts, plainWords }, notes] = await Promise.all([...['data/journalLinks', 'data/repositories', 'notes/proseLinks'].map((path) => importSource(`src/${path}.ts`)), loadNotes()])
/** The notes with files of their own: all but the first six, whose text is in src/data/journal.ts. */
const own = Object.keys(NOTE_SLUGS).filter((note) => !notes.noteText.ko.articles.some((article) => article.slug === NOTE_SLUGS[note]))
const exists = (path) => access(new URL(`../../${path}`, import.meta.url)).then(() => true, () => false)

test('a note is in every list or in none', async () => {
  assert.deepEqual(Object.keys(journalCatalog).sort(), [...slugs].sort(), 'NOTE_SLUGS in note-text.mjs')
  assert.deepEqual(CHART_SETS.filter((set) => !['list', 'blocks'].includes(set)).sort(), [...slugs].sort(), 'CHART_SETS in aggregate-note-charts.mjs')
  for (const slug of slugs) for (const path of [`scripts/note-charts/${slug}.mjs`, `scripts/__tests__/note-charts/${slug}.test.mjs`, `scripts/__tests__/fixtures/note-charts-read/${slug}.json`]) assert.ok(await exists(path), path)
  for (const note of own) for (const path of [`scripts/__tests__/notes/${NOTE_SLUGS[note]}.test.mjs`]) assert.ok(await exists(path), path)
})

test('every note stands in one part of the list, says where its records are, and leads on to other notes', () => {
  for (const [slug, note] of Object.entries(journalCatalog)) {
    assert.equal(note.slug, slug)
    assert.ok(NOTE_TOPICS.includes(note.topic), slug)
    assert.ok(note.relatedExperiments.length + (note.repositories?.length ?? 0) > 0, `${slug}: no experiment and no repository`)
    for (const id of note.repositories ?? []) assert.ok(repositories[id], `${slug}: ${id}`)
    for (const next of note.readNext ?? []) assert.ok(next !== slug && slugs.includes(next), `${slug} leads to ${next}`)
  }
  // A part without a note is not shown. One with a single note would be a heading over one card.
  for (const topic of NOTE_TOPICS) assert.notEqual(Object.values(journalCatalog).filter((note) => note.topic === topic).length, 1, `${topic} has too few notes to be a part of its own`)
})

test('a note with files of its own explains itself, cites every paragraph in reading order and names its column once', () => {
  const sentences = (text) => text.match(/[다까요]\.(?=\s|$)/g)?.length ?? 0
  for (const note of own) {
    const { background, thesis, thesisCitations, sections, evidence, origin, metrics } = notes.wholeNote(note, 'ko')
    assert.ok(background.paragraphs.length >= 2 && background.paragraphs.length <= 4, `${note}: background`)
    assert.ok(sentences(thesis) <= 3 && thesisCitations.length > 0, `${note}: the summary is ${sentences(thesis)} sentences`)
    const { answer, limit } = notes.noteText.ko.entries.find((entry) => entry.slug === NOTE_SLUGS[note])
    assert.ok(sentences(answer) >= 1 && sentences(answer) <= 2 && sentences(limit) === 1, `${note}: the card has an answer in one or two sentences and one limit`)
    assert.equal(metrics.length, 0)
    // The months as every note writes them.
    for (const [language, pattern] of [['ko', /^2026년 \d{1,2}월(?:(?:~|과 )\d{1,2}월)?$/], ['en', /^(?:[A-Z][a-z]+ (?:to|and) )?[A-Z][a-z]+ 2026$/]]) assert.match(notes.wholeNote(note, language).period, pattern, note)
    for (const section of sections) {
      assert.equal(section.paragraphCitations?.length, section.paragraphs.length, `${note}: ${section.heading}`)
      assert.ok(section.paragraphCitations.every((ids) => ids.length > 0), `${note}: ${section.heading} has a paragraph without a source`)
    }
    const cited = [...thesisCitations, ...sections.flatMap((section) => [...section.paragraphCitations.flat(), ...(section.calloutCitations ?? [])])]
    assert.deepEqual(evidence.map((source) => source.id), [...new Set(cited)], `${note}: the sources are not numbered in reading order`)
    // A record of another repository is cited at a commit, never at a branch that moves on.
    for (const { id, href } of evidence) if (/github\.com\/hyeonsangjeon\/(?!gdpval-realworks\/)/.test(href)) assert.match(href, /\/(?:blob|tree|commit)\/[0-9a-f]{40}(?:\/|$|#|\?)/, `${note}: ${id}`)
    // The page names the columns itself, under "before you read". The text does not say it again.
    assert.ok(origin?.length, `${note}: the column it grew out of`)
    for (const { title, day, href } of origin) {
      assert.match(day, /^202[67]-\d\d(?:-\d\d)?$/, `${note}: ${title}`)
      assert.equal(Boolean(href), day.length > 7, `${note}: ${title} has a day and a link, or it is cited by its issue and has neither`)
    }
    assert.doesNotMatch([...background.paragraphs, ...sections.flatMap((section) => section.paragraphs)].join(' '), /아이티데일리|컴퓨터월드|ITDaily|Computerworld/, `${note} names the magazine a second time`)
  }
})

test('a column has the same title, day and link in every note that grew out of it', () => {
  for (const language of ['ko', 'en']) {
    const known = []
    for (const note of own) for (const column of notes.wholeNote(note, language).origin) {
      // It is the same column if one of the three is the same, and then all three have to be.
      const same = known.find(({ title, day, href }) => title === column.title || day === column.day || (href && href === column.href))
      assert.deepEqual(column, same ?? column, `${note} in ${language}`)
      known.push(column)
    }
  }
})

test('a link in a text leads to another note, the same one in both languages', () => {
  const at = (note, language) => {
    const { title, dek, thesis, background, sections, evidence, origin = [] } = notes.wholeNote(note, language)
    const { answer, limit } = notes.noteText[language].entries.find((entry) => entry.slug === NOTE_SLUGS[note])
    // The page makes links of these, and prints the others as they are.
    const prose = [...background.paragraphs, ...sections.flatMap(({ paragraphs, points = [], callout = '' }) => [...paragraphs, ...points, callout])]
    const plain = [title, dek, thesis, answer, limit, ...sections.flatMap(({ label = '', heading }) => [label, heading]), ...evidence.flatMap(({ label, detail }) => [label, detail]), ...origin.map((column) => column.title)]
    return { links: prose.map((text) => proseParts(text).flatMap(({ slug }) => slug ?? [])), rest: [...prose.map(plainWords), ...plain] }
  }
  for (const [note, slug] of Object.entries(NOTE_SLUGS)) {
    const [korean, english] = [at(note, 'ko'), at(note, 'en')]
    assert.deepEqual(english.links, korean.links, note)
    for (const to of korean.links.flat()) assert.ok(to !== slug && slugs.includes(to), `${note} links to ${to}`)
    for (const text of [...korean.rest, ...english.rest]) assert.doesNotMatch(text, /\[\[|\]\]/, `${note}: a link that is none`)
  }
  assert.deepEqual(proseParts('See [[a-note|this one]] and [[b|that]].'), [{ words: 'See ' }, { slug: 'a-note', words: 'this one' }, { words: ' and ' }, { slug: 'b', words: 'that' }, { words: '.' }])
  assert.equal(plainWords('[[a-note|This one]] first, not [this].'), 'This one first, not [this].')
})

test('the words the notes do not use', () => {
  const UNWANTED = ['GDPVal', '태스크', '완료율', '불변식', '표면', '경계', '계약', '병목', '관측', '배분', '레이턴시', 'baseline', 'latency', 'runner', 'relay', 'pinned', '실수', '중앙값', '가운데값', '—', '!']
  for (const note of own) {
    const { title, dek, thesis, period, background, sections, evidence } = notes.wholeNote(note, 'ko')
    const entry = notes.noteText.ko.entries.find((one) => one.slug === NOTE_SLUGS[note])
    const text = [title, dek, thesis, period, entry.answer, entry.limit, background.paragraphs, sections.map(({ label, heading, paragraphs, points = [], callout = '' }) => [label, heading, paragraphs, points, callout]), evidence.map(({ label, detail }) => [label, detail])].flat(Infinity).join('\n')
    for (const word of UNWANTED) assert.ok(!text.includes(word), `${note} says "${word}"`)
  }
})

test('the tests of the notes run in CI, those of a new note too', async () => {
  const { scripts } = JSON.parse(await readRepoFile('package.json'))
  for (const path of ['notes-registered.test.mjs', 'note-charts-extracts.test.mjs', 'notes/*.test.mjs', 'note-charts/*.test.mjs']) assert.ok(scripts['test:aggregate:prepared'].includes(` scripts/__tests__/${path}`), path)
})

test('the records of the other repositories are recounted in a workflow that can only read', async () => {
  const { on, permissions, jobs: { recount } } = YAML.parse(await readRepoFile('.github/workflows/note-records.yml'))
  assert.deepEqual([Object.keys(on).sort(), permissions, recount.permissions], [['pull_request', 'push', 'workflow_dispatch'], { contents: 'read' }, undefined])
  assert.deepEqual(on.push.paths, on.pull_request.paths)
  for (const path of ['data/notes/charts/**', 'scripts/note-charts/**', 'src/data/repositories.ts', 'src/notes/ko/**']) assert.ok(on.push.paths.includes(path), path)
  for (const { uses } of recount.steps) if (uses) assert.match(uses, /@[0-9a-f]{40}$/, 'an action is named by its commit')
  assert.doesNotMatch(JSON.stringify(recount), /secrets|\|\| true/)
  // Every test that asks for the clones runs where they are.
  const withClones = recount.steps.find(({ env }) => env?.NOTE_CLONES).run
  for (const file of ['note-charts-extracts.test.mjs', ...slugs.map((slug) => `note-charts/${slug}.test.mjs`)]) if ((await readRepoFile(`scripts/__tests__/${file}`)).includes('process.env.NOTE_CLONES')) assert.ok(withClones.split(' ').includes(`scripts/__tests__/${file}`), `${file} asks for the clones and does not run there`)
})
