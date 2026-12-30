/**
 * The rule that picks the grading of a run and says which gradings stay hidden,
 * read from the site's own code, so that there is one rule and not two.
 *
 * That code is TypeScript. Node reads it without help only since version 22.18,
 * and the guides promise that Node 20 is enough, so esbuild reads it here for
 * every script of the build and for every test. check-grading-analysis.mjs alone
 * imports the file directly: it runs on Node 24 without any installed package.
 */
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const FILTER = join(fileURLToPath(new URL('..', import.meta.url)), 'src', 'lib', 'officialFilter.ts')

export async function loadOfficialFilter() {
  const { outputFiles } = await build({ entryPoints: [FILTER], bundle: true, write: false, format: 'esm', logLevel: 'silent' })
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
}
