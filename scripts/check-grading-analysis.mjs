#!/usr/bin/env node
/**
 * check-grading-analysis — a warn-only audit of what the Grading Analysis tab
 * shows and of the files behind it.
 *
 * Reads public/generated/grades-index.json (build it first with
 * `node scripts/aggregate-reports.mjs && node scripts/aggregate-grades.mjs`)
 * and the top level of data/grades/.
 *
 * It never fails. Every finding is a GitHub `::warning::` line and a row in the
 * job summary, and the exit code is 0 even when the check itself breaks. The
 * owner decided on 2026-12-15 that this check may warn but must never turn a
 * deploy red: it runs in its own workflow, grading-analysis-check.yml, and
 * deploy.yml does not depend on it. A grade that lands legitimately therefore
 * never stops a deploy, which is the rule from 2026-11-07 (CHANGELOG.md).
 *
 * What it checks:
 *   A. Which rule hides each index entry. Report only, no warning, except when
 *      isHiddenGrade and the rules listed here disagree: then a rule was added
 *      to officialFilter.ts and this list needs it too.
 *   B. Two default-visible cards with the same label, or for the same
 *      experiment. That is how exp003 read as one result shown twice until its
 *      comparator was retired on 2026-12-15.
 *   C. Every top-level *.analysis.md and *.cost_ledger.jsonl belongs to a
 *      top-level grade JSON, by stem or by the `grade__<sha256>` name that
 *      scripts/analyze_grade_run.py falls back to past 255 bytes.
 *   D. Only the known subfolders of data/grades/.
 *   E. Evidence files that some tests skip, rather than fail, without. Deleting
 *      one turns nothing red, so this is the only place it shows.
 *   F. The experiment page reads the first grade of its experiment in index
 *      (file) order. Warn when that grade is hidden from the default view.
 */
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  isComposedPartGrade,
  isDemoGrade,
  isHiddenGrade,
  isLegacyExp003,
  isOfficialGrade,
  isPartialCorpusGrade,
  isSmokeId,
  isSupersededGrade,
} from '../src/lib/officialFilter.ts'
import { isHiddenDiagnosticExperimentId } from '../src/lib/officialExperimentScope.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const GRADES_DIR = join(ROOT, 'data', 'grades')
const INDEX_PATH = join(ROOT, 'public', 'generated', 'grades-index.json')

/** The hide rules isHiddenGrade applies, in its order, by name. */
export const HIDE_RULES = [
  ['demo', (g) => isDemoGrade(g)],
  ['smoke', (g) => isSmokeId(g.experiment_id) || isSmokeId(g.id)],
  ['diagnostic', (g) => isHiddenDiagnosticExperimentId(g.experiment_id) || isHiddenDiagnosticExperimentId(g.id)],
  ['superseded', (g) => isSupersededGrade(g)],
  ['composed part', (g) => isComposedPartGrade(g)],
  ['partial corpus', (g) => isPartialCorpusGrade(g)],
  ['legacy exp003', (g) => isLegacyExp003(g)],
]

/** The subfolders of data/grades/ as of 2026-12-15, and what each holds. */
export const KNOWN_SUBFOLDERS = new Map([
  ['_combined_usd', 'grading spend journals read by the Sol grading preflight'],
  ['_composite', 'parts lists of composed cards (exp042)'],
  ['_diagnostic', 'diagnostic cohorts pinned by tests and seals'],
  ['_repeats', 'judge repeat runs (noise evidence)'],
  ['_shards', 'per-shard provenance of published grades'],
  ['_validation', 'validation reports'],
])

/** Top-level files that are not grades and need no grade JSON. */
export const STANDALONE_FILES = new Set(['README.md'])

/**
 * Evidence some tests skip without. `path` is relative to data/grades/; a
 * `dirContaining` entry passes when exactly one subfolder of `path` has that
 * text in its name.
 */
export const PINNED_EVIDENCE = [
  {
    path: '_diagnostic/17e2607b1a293be8802a36f1c1ca8e75b96e3437f99d707bfac13d9a9af247b1/exp026c_cost_receipt_smoke__judge_gpt-5_4__cost_smoke_exp026c_v2_gpt54__cfg_c4348e8fa153ce8d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_0d1d6df224d71aec23a0199ba1e7b272044b500b__src_7ca55f907056df2d__v2.2.json',
    tests: 'test_verify_published_grades.py, test_verify_cost_ledger.py',
  },
  {
    path: '_diagnostic/17e2607b1a293be8802a36f1c1ca8e75b96e3437f99d707bfac13d9a9af247b1/exp026c_cost_receipt_smoke__judge_gpt-5_4__cost_smoke_exp026c_v2_gpt54__cfg_5b77131b1e1fc221__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_0d1d6df224d71aec23a0199ba1e7b272044b500b__src_f4931215d1ec316b__v2.2.json',
    tests: 'test_verify_cost_ledger.py',
  },
  {
    path: '_shards',
    dirContaining: 'src_1c967673eb8081a6',
    tests: 'test_judge_error_breakdown.py',
  },
  {
    path: '_shards/exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2',
    tests: 'test_the_nine_exp035_shards_verify_as_published.py',
  },
  {
    path: '_combined_usd/exp036_sol_fixed5/run-42039154052-1.combined_usd.jsonl',
    tests: 'test_sol_batch_grading_approvals.py',
  },
  {
    path: 'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_1c967673eb8081a6__v2.2.json',
    tests: 'test_a_grading_estimate_never_prices_a_task_it_never_metered.py',
  },
]

/** The rules that hide one grade, by name; empty when it is visible. */
export function hideRulesOf(g) {
  if (isOfficialGrade(g)) return []
  return HIDE_RULES.filter(([, rule]) => rule(g)).map(([name]) => name)
}

/** A, B and F: what the default view shows, from the index alone. */
export function checkIndex(entries) {
  const rows = []
  const warnings = []
  for (const [i, g] of entries.entries()) {
    const rules = hideRulesOf(g)
    const hidden = isHiddenGrade(g)
    const official = isOfficialGrade(g)
    rows.push({ idx: i, id: g.id, label: g.label ?? '', hidden, official, rules })
    if (hidden !== rules.length > 0) {
      warnings.push({
        check: 'A',
        message: `index entry ${i} (${g.id}): isHiddenGrade says ${hidden ? 'hidden' : 'visible'} but the rules listed in check-grading-analysis.mjs say otherwise. A hide rule was probably added to officialFilter.ts; add it to HIDE_RULES too.`,
      })
    }
  }

  const visible = entries.filter((g) => !isHiddenGrade(g))
  for (const [key, field] of [['label', 'label'], ['experiment', 'experiment_id']]) {
    const groups = new Map()
    for (const g of visible) {
      const value = g[field]
      if (!value) continue
      groups.set(value, [...(groups.get(value) ?? []), g.id])
    }
    for (const [value, ids] of groups) {
      if (ids.length > 1) {
        warnings.push({
          check: 'B',
          message: `${ids.length} default-visible cards share the ${key} "${value}": ${ids.join(', ')}. Readers will take them for one result shown ${ids.length} times. Retire all but one (SUPERSEDED_GRADE_IDS), or give each a role readers can see.`,
        })
      }
    }
  }

  const firstByExperiment = new Map()
  for (const g of entries) {
    if (g.experiment_id && !firstByExperiment.has(g.experiment_id)) firstByExperiment.set(g.experiment_id, g)
  }
  for (const g of visible) {
    const first = firstByExperiment.get(g.experiment_id)
    if (first && first.id !== g.id && isHiddenGrade(first)) {
      warnings.push({
        check: 'F',
        message: `the experiment page for ${g.experiment_id} reads the first grade in file order, ${first.id}, which is hidden (${hideRulesOf(first).join(', ')}). It should read the visible card ${g.id}. See resolveScope and gradeRow in src/pages/ExperimentDetail.tsx.`,
      })
    }
  }
  return { rows, warnings }
}

/** C: every analysis and ledger at the top level belongs to a grade JSON. */
export function checkTopLevelFiles(fileNames) {
  const warnings = []
  const jsonNames = fileNames.filter((n) => n.endsWith('.json'))
  const stems = new Set(jsonNames.map((n) => n.slice(0, -'.json'.length)))
  const digests = new Set(jsonNames.map((n) => createHash('sha256').update(n, 'utf8').digest('hex')))
  for (const name of fileNames) {
    if (name.endsWith('.json') || STANDALONE_FILES.has(name)) continue
    const suffix = ['.analysis.md', '.cost_ledger.jsonl'].find((s) => name.endsWith(s))
    if (!suffix) {
      warnings.push({ check: 'C', message: `data/grades/${name} is neither a grade JSON nor an analysis or ledger of one.` })
      continue
    }
    const stem = name.slice(0, -suffix.length)
    const fallback = /^grade__([0-9a-f]{64})$/.exec(stem)
    const owned = fallback ? digests.has(fallback[1]) : stems.has(stem)
    if (!owned) {
      warnings.push({ check: 'C', message: `data/grades/${name} has no grade JSON at the top level of data/grades/.` })
    }
  }
  return warnings
}

/** D: no subfolder beyond the known ones. */
export function checkSubfolders(dirNames) {
  return dirNames
    .filter((d) => !KNOWN_SUBFOLDERS.has(d))
    .map((d) => ({
      check: 'D',
      message: `data/grades/${d}/ is a new subfolder. Add it to KNOWN_SUBFOLDERS in scripts/check-grading-analysis.mjs with what writes and reads it.`,
    }))
}

/** E: pinned evidence is still where its tests look for it. */
export function checkEvidence(gradesDir, evidence = PINNED_EVIDENCE) {
  const warnings = []
  for (const item of evidence) {
    const full = join(gradesDir, item.path)
    let present
    if (item.dirContaining) {
      present = existsSync(full) && readdirSync(full, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name.includes(item.dirContaining)).length === 1
    } else {
      present = existsSync(full)
    }
    if (!present) {
      const what = item.dirContaining ? `one folder under data/grades/${item.path}/ with "${item.dirContaining}" in its name` : `data/grades/${item.path}`
      warnings.push({ check: 'E', message: `${what} is missing. ${item.tests} skip instead of failing without it, so nothing else will say so.` })
    }
  }
  return warnings
}

function escapeCell(text) {
  return String(text).replaceAll('|', '\\|').replaceAll('\n', ' ')
}

/** The job summary: the warnings, then which rule hides each index entry. */
export function renderSummary(rows, warnings) {
  const lines = ['## Grading Analysis check (warn only)', '']
  lines.push(warnings.length === 0
    ? 'No warnings.'
    : `${warnings.length} warning(s). This check never fails a run; read each one and decide.`)
  lines.push('')
  if (warnings.length > 0) {
    lines.push('| Check | Warning |', '| --- | --- |')
    for (const w of warnings) lines.push(`| ${w.check} | ${escapeCell(w.message)} |`)
    lines.push('')
  }
  const shown = rows.filter((r) => !r.hidden).length
  lines.push(`### Index entries: ${rows.length}, shown by default: ${shown}`, '')
  lines.push('| idx | Label | Default view | Rule | Grade id |', '| --- | --- | --- | --- | --- |')
  for (const r of rows) {
    const view = r.hidden ? 'hidden' : r.official ? 'shown, OFFICIAL' : 'shown'
    lines.push(`| ${r.idx} | ${escapeCell(r.label)} | ${view} | ${r.rules.join(', ') || '-'} | \`${escapeCell(r.id)}\` |`)
  }
  lines.push('')
  return lines.join('\n')
}

function annotate(warning) {
  const text = `[${warning.check}] ${warning.message}`.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')
  console.log(`::warning title=Grading Analysis check::${text}`)
}

function main() {
  const warnings = []
  let rows = []
  try {
    const entries = JSON.parse(readFileSync(INDEX_PATH, 'utf8'))
    const index = checkIndex(entries)
    rows = index.rows
    warnings.push(...index.warnings)
  } catch (err) {
    warnings.push({ check: 'A', message: `could not read ${INDEX_PATH} (${err.message}). Build it with aggregate-reports.mjs and aggregate-grades.mjs first; checks A, B and F did not run.` })
  }
  try {
    const listing = readdirSync(GRADES_DIR)
    const files = listing.filter((n) => statSync(join(GRADES_DIR, n)).isFile())
    const dirs = listing.filter((n) => statSync(join(GRADES_DIR, n)).isDirectory())
    warnings.push(...checkTopLevelFiles(files), ...checkSubfolders(dirs), ...checkEvidence(GRADES_DIR))
  } catch (err) {
    warnings.push({ check: 'C', message: `could not list data/grades/ (${err.message}); checks C, D and E did not run.` })
  }

  for (const w of warnings) annotate(w)
  const summary = renderSummary(rows, warnings)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
  else console.log(summary)
  console.log(`Grading Analysis check: ${warnings.length} warning(s), ${rows.length} index entries. Warn only; exit 0.`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main()
  } catch (err) {
    console.log(`::warning title=Grading Analysis check::the check itself failed (${err?.message ?? err}); nothing was checked.`)
  }
  process.exit(0)
}
