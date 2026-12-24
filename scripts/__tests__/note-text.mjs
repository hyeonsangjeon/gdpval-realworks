// What the Field Notes say, for the tests: the real text modules and the real
// data, put together by the same code as on the page.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const ROOT = new URL('../../', import.meta.url)

export const readRepoFile = (path) => readFile(new URL(path, ROOT), 'utf8')

/**
 * A TypeScript module of `src` together with what it imports. Asked for twice,
 * it is the same module with the same state. `load` names another copy, as a
 * page that is loaded again gets one.
 */
export async function importSource(path, load = '') {
  const { build } = createRequire(import.meta.url)('esbuild')
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL(path, ROOT))],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node18',
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}${load && `#${load}`}`)
}

/** The short name of each note, which the ids of its charts start with. A test holds the list against the catalog. */
export const NOTE_SLUGS = {
  prompt: 'when-more-prompt-is-less',
  runtime: '360-minute-experiment',
  integrity: 'honest-pipeline-lower-score',
  perception: 'from-audio-to-multimodal-sandbox',
  success: 'what-does-success-mean',
  sandbox: 'why-build-a-sandbox',
  judge: 'how-far-to-trust-an-ai-grade',
  seen: 'what-the-checker-saw',
  effort: 'does-more-thinking-help',
  agent: 'when-an-ai-never-finishes',
  serving: 'is-your-own-gpu-cheaper',
}

const generated = (name) => readRepoFile(`public/generated/${name}.json`).then(JSON.parse)

/** The data of the five notes that have some, as the page selects it from the generated files. */
export async function noteBenchmarks() {
  const [reportsIndex, runtimeNote, integrityNote, perceptionNote, successNote, prompt, runtime, integrity, perception, success] = await Promise.all([
    ...['reports-index', 'runtime-note', 'integrity-note', 'perception-note', 'success-note'].map(generated),
    ...['promptComplexity', 'runtimeNote', 'integrityNote', 'perceptionNote', 'successNote'].map((name) => importSource(`src/lib/${name}Benchmark.ts`)),
  ])
  const { reports } = reportsIndex
  const benchmarks = {
    prompt: prompt.selectPromptComplexityBenchmark(reports),
    runtime: runtime.selectRuntimeNoteBenchmark(reports, runtimeNote),
    integrity: integrity.selectIntegrityNoteBenchmark(reports, integrityNote),
    perception: perception.selectPerceptionBenchmark(reports, perceptionNote),
    success: success.selectSuccessNoteBenchmark(reports, successNote),
  }
  for (const [note, selection] of Object.entries(benchmarks)) assert.equal(selection.status, 'ready', `the data of the ${note} note`)
  return benchmarks
}

/** A whole note in one language, with its data in it: what a reader sees. */
export async function loadNotes() {
  const [{ noteText }, { pages }, resolve, benchmarks] = await Promise.all([
    importSource('src/notes/text.ts'),
    importSource('scripts/__tests__/fixtures/notes-entry.ts'),
    importSource('src/notes/resolve.ts'),
    noteBenchmarks(),
  ])
  const resolvers = {
    prompt: resolve.resolvePromptComplexityArticle,
    runtime: resolve.resolveRuntimeArticle,
    integrity: resolve.resolveIntegrityArticle,
    perception: resolve.resolvePerceptionArticle,
    success: resolve.resolveSuccessArticle,
  }
  const wholeNote = (note, language, benchmark = benchmarks[note]) => {
    const text = noteText[language]
    const article = text.articles.find((entry) => entry.slug === NOTE_SLUGS[note]) ?? pages[NOTE_SLUGS[note]].articles?.[language]
    assert.ok(article, `${NOTE_SLUGS[note]} is not in the ${language} notes`)
    if (!resolvers[note]) return article
    return { ...article, ...resolvers[note](article, benchmark, text) }
  }
  return { noteText, benchmarks, wholeNote }
}

/**
 * One top-level `export const name = …` of a text file, up to the next one.
 * The checks that a number is read from the data, and not typed, look here.
 */
export function exportSource(source, name) {
  const start = source.indexOf(`export const ${name}`)
  assert.notEqual(start, -1, `${name} is not in the file`)
  const end = source.indexOf('\nexport const ', start + 1)
  return source.slice(start, end === -1 ? undefined : end)
}

/**
 * Every quoted string and template piece a text file can put on the page. The
 * paths of its imports and the names of its keys are code, so they are left out.
 */
export function textIn(source) {
  const file = ts.createSourceFile('text.tsx', source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TSX)
  const found = []
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return
    const isKey = ts.isPropertyAssignment(node.parent ?? file) && node.parent.name === node
    if (!isKey && (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && node.text.trim()) {
      found.push(node.text.trim())
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

// ── The numbers a text states, in either language ──

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Small numbers written as words. Either language may write "두 번" or "2번", "twice" or "2 times". */
const ENGLISH_COUNTS = {
  zero: 0, no: 0, none: 0, one: 1, once: 1, first: 1, two: 2, twice: 2, both: 2, second: 2, double: 2, three: 3, third: 3, four: 4, fourth: 4,
  five: 5, fifth: 5, six: 6, sixth: 6, seven: 7, seventh: 7, eight: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10, eleven: 11, twelve: 12,
}
const KOREAN_COUNTS = { 하나: 1, 한: 1, 첫: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 }
const anyOf = (words) => Object.keys(words).sort((a, b) => b.length - a.length).join('|')

const valueOf = (digits) => Number(digits.replace(/,/g, ''))
const countOf = (word) => ENGLISH_COUNTS[word.toLowerCase()] ?? valueOf(word)

/**
 * The numbers a text states, whichever language it is in: '5월 18일' and
 * 'May 18' are both month 5 and 18, '500억' and '50 billion' are one number, so
 * are '200만' and '2 million', and a name with a digit in it (exp026, GPT-5.4,
 * 8079e27d) is kept whole.
 */
function numbersIn(text) {
  const found = new Set()
  let rest = text
  const take = (pattern, read) => {
    rest = rest.replace(pattern, (...match) => { found.add(read(...match)); return ' ' })
  }
  take(/(\d{1,2})월/g, (_, month) => `month ${Number(month)}`)
  take(new RegExp(`\\b(?:${MONTHS.join('|')})\\b`, 'g'), (name) => `month ${MONTHS.indexOf(name) + 1}`)
  take(/(\d[\d,]*(?:\.\d+)?)억/g, (_, digits) => String(valueOf(digits) * 1e8))
  take(/(\d[\d,]*(?:\.\d+)?) billion\b/g, (_, digits) => String(valueOf(digits) * 1e9))
  take(/(\d+)시간 반/g, (_, digits) => String(valueOf(digits) + 0.5))
  take(new RegExp(`\\b(\\d+|${anyOf(ENGLISH_COUNTS)}) and a half\\b`, 'gi'), (_, word) => String(countOf(word) + 0.5))
  take(/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/g, (id) => id)
  take(/[A-Za-z_][\w.-]*\d[\w.-]*/g, (name) => name.replace(/[.-]+$/, ''))
  // After the names, so that 'exp026만', only exp026, stays a name.
  take(/(\d[\d,]*(?:\.\d+)?)만/g, (_, digits) => String(Math.round(valueOf(digits) * 1e4)))
  take(/(\d[\d,]*(?:\.\d+)?) million\b/g, (_, digits) => String(Math.round(valueOf(digits) * 1e6)))
  take(/\d[\d,]*(?:\.\d+)?/g, (digits) => String(valueOf(digits)))
  return found
}

function countsIn(text) {
  const english = text.match(new RegExp(`\\b(?:${anyOf(ENGLISH_COUNTS)})\\b`, 'gi')) ?? []
  const korean = text.match(new RegExp(`(?<![가-힣])(?:${anyOf(KOREAN_COUNTS)})(?=째|번째|[ ,.]|[을를은는이가도만]|$)`, 'g')) ?? []
  return new Set([...english.map(countOf), ...korean.map((word) => KOREAN_COUNTS[word])].map(String))
}

/** The numbers one text states and the other does not. */
export function numberGaps(korean, english) {
  const missingFrom = (from, to) => [...numbersIn(from)].filter((number) => !numbersIn(to).has(number) && !countsIn(to).has(number))
  return { onlyKorean: missingFrom(korean, english), onlyEnglish: missingFrom(english, korean) }
}
