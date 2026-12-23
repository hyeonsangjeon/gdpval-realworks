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

/** What each note is called in `src/notes/text.ts`. */
export const NOTE_SLUGS = {
  prompt: 'when-more-prompt-is-less',
  runtime: '360-minute-experiment',
  integrity: 'honest-pipeline-lower-score',
  perception: 'from-audio-to-multimodal-sandbox',
  success: 'what-does-success-mean',
  sandbox: 'why-build-a-sandbox',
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
  const [{ noteText }, resolve, benchmarks] = await Promise.all([
    importSource('src/notes/text.ts'),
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
    const article = text.articles.find((entry) => entry.slug === NOTE_SLUGS[note])
    assert.ok(article, `${NOTE_SLUGS[note]} is not in the ${language} notes`)
    if (!resolvers[note]) return article
    const { metrics, hero, chart, sections } = resolvers[note](article, benchmark, text)
    return { ...article, metrics, hero, comparisonChart: chart, sections }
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
