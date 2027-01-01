// The Field Notes in Korean and in English: one set of notes, said twice.
//
//   1. Which language a reader gets: the address, then what they picked before,
//      then the browser.
//   2. Both languages have the same notes: sections, paragraphs, points,
//      citations and their order, sources and links, experiments.
//   3. Every text has the same numbers as its twin, and a number that comes from
//      the data in Korean comes from the data in English.
//   4. Somebody has read each text next to its twin since either of them changed.
//      What no rule can see is left to that: two numbers that changed places, a
//      number in words, a unit, a label on the wrong bar, a limit left out.
//   5. The English files hold no Korean, and the pages hold no words at all, so
//      nothing a reader sees can be in one language only.
//
// The text of each language is checked for what it says elsewhere: the Korean in
// the five note tests. Here the two are held against each other.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdir, writeFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { NOTE_SLUGS, importSource, loadNotes, numberGaps, readRepoFile } from './note-text.mjs'

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/

// ── Numbers ──

const NO_GAPS = { onlyKorean: [], onlyEnglish: [] }

test('the number rule reads both languages and is not fooled by either', () => {
  for (const [korean, english] of [
    ['2026년 5월 18일에 220개 중 211개, 95.9%가 성공했습니다', 'On May 18, 2026, 211 of 220 tasks succeeded, or 95.9%'],
    ['시가총액이 500억 달러로 넷플릭스(8,750억 달러)보다', 'a market value of $50 billion, below Netflix at $875 billion'],
    ['하루 200만 문항쯤, 많아야 339만 문항이고 exp026만 봤습니다', 'about 2 million questions a day, 3.39 million at most, and only exp026'],
    ['5시간 반 만에 꺼졌고 두 번 다시 돌렸습니다', 'It was cut off after five and a half hours and rerun 2 times'],
    ['답의 길이를 4,000토큰에서 16,384토큰으로', 'from 4,000 tokens to 16,384'],
    ['과제 4개는 exp011과 exp012에서', 'The four tasks in exp011 and exp012.'],
    ['과제 번호 8079e27d, 0818571f, GPT-5.4로', 'tasks 8079e27d and 0818571f, run with GPT-5.4.'],
    ['24비트 WAV, 15초나 30초짜리, 5GB에서 8GB로', '24-bit WAV, 15- or 30-second, from 5 GB to 8 GB'],
    ['3월~7월, 1번씩', 'March to July, one each'],
  ]) assert.deepEqual(numberGaps(korean, english), NO_GAPS, english)

  for (const [korean, english, gaps] of [
    ['220개 중 211개', '212 of 220 tasks', { onlyKorean: ['211'], onlyEnglish: ['212'] }],
    ['5월 18일', 'on June 18', { onlyKorean: ['month 5'], onlyEnglish: ['month 6'] }],
    ['exp025에서', 'in exp026', { onlyKorean: ['exp025'], onlyEnglish: ['exp026'] }],
    ['95.9%에서 82.3%로', 'It fell from 95.9%', { onlyKorean: ['82.3'], onlyEnglish: [] }],
    ['성공이 줄었습니다', 'Successes fell by 30', { onlyKorean: [], onlyEnglish: ['30'] }],
    ['500억 달러', '$500 billion', { onlyKorean: ['50000000000'], onlyEnglish: ['500000000000'] }],
    ['GPT-5.4로', 'with GPT-5.2-chat', { onlyKorean: ['GPT-5.4'], onlyEnglish: ['GPT-5.2-chat'] }],
    ['다섯 번까지', 'up to 6 times', { onlyKorean: [], onlyEnglish: ['6'] }],
  ]) assert.deepEqual(numberGaps(korean, english), gaps, english)
})

// ── The two languages side by side ──

/** What a note, a question or an event has the very same of in both: names, dates, links, citations. */
const SAME_IN_BOTH = new Set([
  'slug', 'lens', 'publishedAt', 'revisedAt', 'relatedExperiments', 'readingStyle', 'terms', 'kind', 'variant', 'color', 'id', 'href', 'source',
  'thesisCitations', 'paragraphCitations', 'calloutCitations', 'benchmarkNarrative', 'date', 'state', 'experiments', 'articleSlug', 'articleSlugs',
  'topic', 'repositories', 'readNext', 'day',
])

/** What to call a text with, when it is a function of something other than the note's data. */
const SAMPLES = {
  intro: [{ notes: 41, questions: 42, events: 43 }],
  experiments: ['exp013~exp024'],
  dates: ['2026-07-15', '2026-12-24'],
  issue: ['2027-01'],
}

/**
 * Walks two values together. Everything but words has to be equal. The words
 * are handed over in pairs, with the place they stand in. `same` names the
 * strings that are no words.
 */
function inPairs(korean, english, place, onPair, same = new Set(), name = '') {
  if (typeof korean === 'function') {
    assert.equal(typeof english, 'function', place)
    const values = SAMPLES[name] ?? Array.from({ length: korean.length }, (_, index) => String(41 + index))
    inPairs(korean(...values), english(...values), `${place}()`, onPair, same)
  } else if (typeof korean === 'string' && !same.has(name)) {
    assert.equal(typeof english, 'string', place)
    onPair({ place, korean, english })
  } else if (korean === null || typeof korean !== 'object') {
    assert.equal(english, korean, place)
  } else {
    assert.equal(Array.isArray(english), Array.isArray(korean), place)
    const keys = (value) => Object.keys(value).filter((key) => value[key] !== undefined).sort()
    assert.deepEqual(keys(english), keys(korean), place)
    for (const key of keys(korean)) {
      inPairs(korean[key], english[key], `${place}.${key}`, onPair, same, Array.isArray(korean) ? name : key)
    }
  }
}

/** The parts of the text that are functions of the note's data. */
const WITH_DATA = ['resolved', 'picture', 'dataSource']

/** Every text of the notes in both languages. */
function allPairs({ noteText: { ko, en }, benchmarks, wholeNote }) {
  const pairs = []
  const onPair = (pair) => pairs.push(pair)
  for (const part of ['page', 'list', 'lensLabels', 'terms']) inPairs(ko[part], en[part], part, onPair)
  for (const part of ['groups', 'events']) inPairs(ko[part], en[part], part, onPair, SAME_IN_BOTH)
  for (const note of Object.keys(NOTE_SLUGS)) {
    const [entry, twin] = [ko, en].map((text) => text.entries.find(({ slug }) => slug === NOTE_SLUGS[note]))
    inPairs({ answer: entry.answer, limit: entry.limit }, { answer: twin.answer, limit: twin.limit }, `${note}.card`, onPair)
    inPairs(wholeNote(note, 'ko', benchmarks[note]), wholeNote(note, 'en', benchmarks[note]), note, onPair, SAME_IN_BOTH)
    for (const [name, korean] of Object.entries(ko[note] ?? {})) {
      if (name === 'resolved') continue // The whole note above has it in place.
      const at = (value) => typeof value === 'function' && WITH_DATA.includes(name) ? value(benchmarks[note], '2026-12-23 01:02') : value
      inPairs(at(korean), at(en[note][name]), `${note}.${name}`, onPair)
    }
  }
  return pairs
}

test('both languages have the same notes: structure, citations, sources, links and experiments', async () => {
  const notes = await loadNotes()
  const { validateJournalCitations } = await importSource('src/lib/journalCitations.ts')
  const pairs = allPairs(notes) // Fails where anything but the words differs.
  assert.ok(pairs.length > 800, `only ${pairs.length} texts were compared`)

  // Teeth: the comparison went through the parts that matter, in every note.
  for (const note of Object.keys(NOTE_SLUGS)) {
    const [korean, english] = ['ko', 'en'].map((language) => notes.wholeNote(note, language))
    const places = new Set(pairs.map((pair) => pair.place))
    for (const place of ['dek', 'thesis', 'period', 'title', 'background.paragraphs.0', ...(korean.hero ? ['hero.alt', 'hero.caption'] : []), 'sections.0.heading', 'sections.0.paragraphs.0', 'evidence.0.label', 'evidence.0.detail']) {
      assert.ok(places.has(`${note}.${place}`), `${note}.${place} was not compared`)
    }
    assert.deepEqual(english.sections.map((section) => [section.paragraphs.length, section.points?.length, Boolean(section.callout)]), korean.sections.map((section) => [section.paragraphs.length, section.points?.length, Boolean(section.callout)]))
    assert.deepEqual(english.evidence.map(({ id, href, source }) => [id, href, source]), korean.evidence.map(({ id, href, source }) => [id, href, source]))
    assert.equal(validateJournalCitations(english, english.sections), null)
  }

  // And it does fail where something differs.
  const changed = structuredClone(notes.wholeNote('sandbox', 'en'))
  changed.sections[4].paragraphCitations[0].reverse()
  assert.throws(() => inPairs(notes.wholeNote('sandbox', 'ko'), changed, 'sandbox', () => {}, SAME_IN_BOTH), /sandbox\.sections\.4\.paragraphCitations\.0\.0/)
})

const problemsOf = (pairs) => pairs
  .map(({ place, korean, english }) => ({ place, ...numberGaps(korean, english), korean, english }))
  .filter(({ onlyKorean, onlyEnglish }) => onlyKorean.length > 0 || onlyEnglish.length > 0)

test('every English text has the same numbers as the Korean it stands for', async () => {
  assert.deepEqual(problemsOf(allPairs(await loadNotes())), [])
})

/** The same data with other values: every count and percentage, every duration, every date. */
function shifted(value) {
  if (typeof value === 'number') return value * 3 + 600
  if (typeof value === 'string') {
    if (/^\d+m \d+s$/.test(value)) return value.replace(/^\d+/, (minutes) => String(minutes * 3 + 600))
    if (/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return new Date(Date.parse(value) + 40 * 24 * 60 * 60 * 1000).toISOString().slice(0, value.length === 10 ? 10 : undefined)
    return value
  }
  if (Array.isArray(value)) return value.map(shifted)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shifted(item)]))
  return value
}

test('a number the Korean reads from the data is read from the data in English too, never typed', async () => {
  const notes = await loadNotes()
  const other = { ...notes, benchmarks: shifted(notes.benchmarks) }
  // Teeth: the Korean does change with the data, in the text, the pictures and the data boxes.
  const [before, after] = [notes, other].map((version) => new Map(allPairs(version).map(({ place, korean }) => [place, korean])))
  const moved = [...before.keys()].filter((place) => before.get(place) !== after.get(place))
  for (const note of ['prompt', 'runtime', 'integrity', 'perception', 'success']) {
    assert.ok(moved.some((place) => place.startsWith(`${note}.sections.`)), `${note}: no paragraph follows the data`)
    assert.ok(moved.some((place) => place.startsWith(`${note}.picture.`)), `${note}: the picture does not follow the data`)
  }
  assert.deepEqual(problemsOf(allPairs(other)), [])
})

test('every English text is a whole, finished text', async () => {
  for (const { place, korean, english } of allPairs(await loadNotes())) {
    assert.doesNotMatch(english, HANGUL, place)
    assert.doesNotMatch(english, /\bundefined\b|\bNaN\b|\[object |\bTODO\b|\bTBD\b|\bto come:/, place)
    assert.equal(english, english.trim(), `${place} starts or ends with a space`)
    if (korean.trim()) assert.ok(english.trim(), `${place} is empty`)
  }
})

test('no English file holds Korean, not even in a comment', async () => {
  // Without a note that has files of its own there is no folder of cards.
  const names = async (folder) => (await readdir(new URL(`../../src/notes/${folder}`, import.meta.url), { withFileTypes: true }).catch(() => [])).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()
  const [files, charts, koreanCharts, cards, koreanCards] = await Promise.all(['en/', 'en/charts/', 'ko/charts/', 'en/cards/', 'ko/cards/'].map(names))
  assert.deepEqual(files.filter((name) => name !== 'format.ts'), [...Object.values(NOTE_SLUGS), 'shared'].map((name) => `${name}.ts`).sort())
  // The words of the charts: one file for each note that has some, one for the list, one for its blocks and one for what they share.
  assert.deepEqual(charts, koreanCharts, 'the charts of a note are in one language only')
  for (const name of charts) assert.ok([...Object.values(NOTE_SLUGS), 'list', 'blocks', 'shared'].includes(name.replace(/\.ts$/, '')), name)
  assert.deepEqual(cards, koreanCards, 'the card of a note is in one language only')
  for (const name of [...files, ...charts.map((chart) => `charts/${chart}`), ...cards.map((card) => `cards/${card}`)]) assert.doesNotMatch(await readRepoFile(`src/notes/en/${name}`), HANGUL, name)
})

test('English dates, durations and lists read as English', async () => {
  const { monthDay, hoursAndMinutes, minutesAndSeconds, listed } = await importSource('src/notes/en/format.ts')
  assert.equal(monthDay('2026-05-18'), 'May 18')
  assert.equal(monthDay('2026-05-18T23:59:59Z'), 'May 18')
  assert.equal(hoursAndMinutes('501m 32s'), '8 h 21 min')
  assert.equal(minutesAndSeconds('501m 32s'), '501 min 32 s')
  assert.deepEqual([listed([]), listed(['one']), listed(['one', 'two']), listed(['one', 'two', 'three'])], ['', 'one', 'one and two', 'one, two and three'])
})

// ── Read side by side ──

/**
 * One mark for each pair of texts: a short fingerprint of the two as they were
 * when somebody read them side by side. One file for each note and one for what
 * the pages share, so that two people at two notes never meet in one.
 */
const READ_PAIRS = 'scripts/__tests__/fixtures/notes-read'
const HOW_TO_RENEW = (part) => `Read these texts next to each other, correct what differs, then renew the marks:
READ_SIDE_BY_SIDE=${part} node --test scripts/__tests__/notes-in-two-languages.test.mjs`
const PARTS = [...Object.keys(NOTE_SLUGS), 'pages']
/** 'effort.sections.0.heading' belongs to the note of that name, and 'list.intro' to the pages. */
const partOf = ({ place }) => (Object.hasOwn(NOTE_SLUGS, place.split('.')[0]) ? place.split('.')[0] : 'pages')

const markOf = ({ korean, english }) => createHash('sha256').update(`${korean}\n${english}`).digest('hex').slice(0, 10)

/** The pairs that are new or have changed since they were read, and the marks of texts that are gone. */
const notRead = (pairs, marks) => ({
  changed: pairs.filter((pair) => marks[pair.place] !== markOf(pair)),
  gone: Object.keys(marks).filter((place) => !pairs.some((pair) => pair.place === place)),
})

test('every text has been read next to its twin since either of them changed', async () => {
  const pairs = allPairs(await loadNotes())
  assert.equal(new Set(pairs.map(({ place }) => place)).size, pairs.length, 'two texts share a place')
  const read = process.env.READ_SIDE_BY_SIDE
  if (read) {
    assert.ok(PARTS.includes(read), `READ_SIDE_BY_SIDE=${read}: one of ${PARTS.join(', ')}`)
    const marks = Object.fromEntries(pairs.filter((pair) => partOf(pair) === read).map((pair) => [pair.place, markOf(pair)]))
    await writeFile(new URL(`../../${READ_PAIRS}/${read}.json`, import.meta.url), `${JSON.stringify(marks, null, 1)}\n`)
  }
  const marksOf = async (part) => JSON.parse(await readRepoFile(`${READ_PAIRS}/${part}.json`))
  for (const part of PARTS) assert.deepEqual(notRead(pairs.filter((pair) => partOf(pair) === part), await marksOf(part)), { changed: [], gone: [] }, HOW_TO_RENEW(part))

  // Teeth: what the rules above let through. Either text may be the one that changed.
  const [own, marks] = [pairs.filter((pair) => partOf(pair) === 'sandbox'), await marksOf('sandbox')]
  const swapped = own.find(({ place }) => place === 'sandbox.sections.1.paragraphs.3')
  assert.match(swapped.english, /exp008 has 168 and exp010 has 147/)
  for (const change of [
    { english: swapped.english.replace('168', '#').replace('147', '168').replace('#', '147') },
    { korean: swapped.korean.replace('어렵습니다', '쉽습니다') },
  ]) {
    const changed = { ...swapped, ...change }
    assert.deepEqual(numberGaps(changed.korean, changed.english), NO_GAPS)
    assert.deepEqual(notRead(own.map((pair) => (pair === swapped ? changed : pair)), marks), { changed: [changed], gone: [] })
  }
  assert.deepEqual(notRead(own.slice(1), marks), { changed: [], gone: [own[0].place] })
})

// ── Nothing outside the text files ──

/** Everything that draws a note, its charts included. */
async function pageFiles() {
  const inFolder = async (folder) => (await readdir(new URL(`../../${folder}`, import.meta.url), { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => `${folder}${entry.name}`)
  const parts = await Promise.all(['src/components/notes/', 'src/components/notes/charts/', 'src/components/notes/charts/forms/'].map(inFolder))
  // What holds no markup holds no words between tags: the files of `src/notes/charts` have a rule of their own in note-charts.test.mjs.
  return ['src/pages/Journal.tsx', 'src/pages/JournalArticle.tsx', 'src/notes/NotesProvider.tsx', ...parts.flat().filter((path) => path.endsWith('.tsx'))]
}

/** The strings an expression can come out as: 'yes' and 'no' of `{b ? 'yes' : 'no'}`, but not 'b' of `{a === 'b' && …}`. */
function possibleStrings(node) {
  if (!node) return []
  if (ts.isStringLiteralLike(node)) return [node.text]
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.flatMap((span) => [...possibleStrings(span.expression), span.literal.text])]
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return possibleStrings(node.expression)
  if (ts.isConditionalExpression(node)) return [...possibleStrings(node.whenTrue), ...possibleStrings(node.whenFalse)]
  if (ts.isBinaryExpression(node)) {
    const { kind } = node.operatorToken
    if (kind === ts.SyntaxKind.AmpersandAmpersandToken) return possibleStrings(node.right)
    if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.PlusToken].includes(kind)) return [...possibleStrings(node.left), ...possibleStrings(node.right)]
  }
  return []
}

/** Words typed between tags, or into a label a reader can see or hear. */
function typedWords(source) {
  const file = ts.createSourceFile('page.tsx', source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TSX)
  const READ_ALOUD = new Set(['title', 'aria-label', 'alt', 'label', 'placeholder', 'message'])
  const found = []
  const visit = (node) => {
    if (ts.isJsxText(node)) found.push(node.text)
    if (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent)) found.push(...possibleStrings(node.expression))
    if (ts.isJsxAttribute(node) && READ_ALOUD.has(node.name.getText()) && node.initializer) {
      found.push(...possibleStrings(ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer))
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found.map((text) => text.trim()).filter((text) => /\p{L}/u.test(text))
}

test('the pages and pictures of the notes hold no words of their own', async () => {
  // Teeth: the check sees words between tags, in a label and in a choice of two, and no class or comparison.
  assert.deepEqual(
    typedWords('const a = <p title="Back">Read {b ? "yes" : text.no} {c === "all" && <i className="big" aria-label={`Page ${n}`}>·</i>}</p>').sort(),
    ['Back', 'Page', 'Read', 'yes'],
  )

  const files = await pageFiles()
  assert.ok(files.length >= 7)
  for (const path of files) assert.deepEqual(typedWords(await readRepoFile(path)), [], path)
})

test('the switch, the title of the tab and the language of the page follow the reader', async () => {
  const [provider, languageSwitch, ...pages] = await Promise.all([
    'src/notes/NotesProvider.tsx', 'src/components/notes/LanguageSwitch.tsx', 'src/pages/Journal.tsx', 'src/pages/JournalArticle.tsx',
  ].map(readRepoFile))
  assert.match(provider, /document\.documentElement\.lang = language/)
  for (const page of pages) {
    assert.match(page, /<header [\s\S]*<LanguageSwitch [\s\S]*<\/header>/)
    assert.match(page, /<NotesProvider>/)
    assert.match(page, /useNoteTitle\(/)
    assert.match(page, /<div lang=\{language\} className="min-h-screen/)
    assert.doesNotMatch(page, /lang="|(?:to=|navigate\()[{(]?["'`]\/notes/, 'a link that would lose the language')
  }
  assert.match(languageSwitch, /aria-current=\{option === language \? 'true' : undefined\}/)
  // The dashboard's links name no language: the reader's own choice or browser decides.
  for (const page of ['src/pages/ExperimentDetail.tsx', 'src/components/run/Run.tsx', 'src/components/PageFrame.tsx']) assert.doesNotMatch(await readRepoFile(page), /hrefLang|[?&]lang=/)
})

// ── Which language ──

test('the address decides, then what the reader picked, then the browser', async () => {
  const { chooseLanguage, parseLanguage } = await importSource('src/notes/language.ts')
  const choose = (address, remembered, browser) => chooseLanguage({ address, remembered, browser })

  assert.equal(choose('en', 'ko', 'ko-KR'), 'en')
  assert.equal(choose('ko', 'en', 'en-US'), 'ko')
  assert.equal(choose(null, 'en', 'ko-KR'), 'en')
  assert.equal(choose(null, 'ko', 'en-US'), 'ko')
  assert.equal(choose(null, null, 'ko-KR'), 'ko')
  assert.equal(choose(null, null, 'ko'), 'ko')
  for (const browser of ['en-US', 'en', 'fr-FR', 'ja', 'zh-CN', 'kok-IN', '', undefined]) assert.equal(choose(null, null, browser), 'en', `browser: ${browser}`)

  // A language the notes do not have names none, so the next in line decides.
  for (const unknown of ['fr', '', 'korean', 'kr', 'null']) {
    assert.equal(parseLanguage(unknown), null, unknown)
    assert.equal(choose(unknown, null, 'ko-KR'), 'ko')
    assert.equal(choose(unknown, 'en', 'ko-KR'), 'en')
    assert.equal(choose(null, unknown, 'ko-KR'), 'ko')
  }
  assert.deepEqual(['KO', 'ko-kr', ' en ', 'EN-gb'].map(parseLanguage), ['ko', 'ko', 'en', 'en'])

  // Back leads to an address from before the last pick. The pick is newer, so it decides there.
  assert.equal(chooseLanguage({ pickedSince: 'en', address: 'ko', remembered: 'en', browser: 'ko-KR' }), 'en')
  assert.equal(chooseLanguage({ pickedSince: null, address: 'ko', remembered: 'en', browser: 'en-US' }), 'ko')
})

test('a pick is remembered, and a browser that keeps nothing still shows the page', async () => {
  const given = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const asWindow = (value) => Object.defineProperty(globalThis, 'window', { configurable: true, value })
  try {
    const kept = new Map()
    asWindow({ localStorage: { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, value) } } })
    const open = await importSource('src/notes/language.ts')
    assert.equal(open.rememberedLanguage(), null)
    assert.equal(open.pickedThisVisit(), null)
    open.rememberLanguage('en')
    assert.equal(open.rememberedLanguage(), 'en')
    assert.equal(open.pickedThisVisit(), 'en')
    assert.deepEqual([...kept], [['notes-language', 'en']])
    // The next page load remembers it too, but as a pick from before: a shared link comes first again.
    const loadedAgain = await importSource('src/notes/language.ts', 'again')
    assert.deepEqual([loadedAgain.rememberedLanguage(), loadedAgain.pickedThisVisit()], ['en', null])

    // Site data blocked: reaching for `localStorage` throws. The pick lasts for the visit.
    asWindow({ get localStorage() { throw new Error('The operation is insecure.') } })
    const blocked = await importSource('src/lib/storage.ts')
    assert.equal(blocked.readStored('notes-language'), null)
    blocked.writeStored('notes-language', 'ko')
    assert.equal(blocked.readStored('notes-language'), 'ko')

    // The theme is read before any page is drawn, so it may not reach for storage unguarded either.
    assert.doesNotMatch(await readRepoFile('src/contexts/ThemeContext.tsx'), /localStorage/)
  } finally {
    if (given) Object.defineProperty(globalThis, 'window', given)
    else delete globalThis.window
  }
})

test('this test and its browser half run in CI', async () => {
  const { scripts } = JSON.parse(await readRepoFile('package.json'))
  assert.match(scripts['test:aggregate:prepared'], / scripts\/__tests__\/notes-in-two-languages\.test\.mjs/)
  assert.match(scripts['test:notes-browser:dist'], /npm run test:notes-language-browser:dist/)
  assert.equal(scripts['test:notes-language-browser:dist'], 'node scripts/__tests__/note-language.browser.mjs')
  assert.match(await readRepoFile('.github/workflows/deploy.yml'), /run: npm run test:notes-browser:dist/)
})
