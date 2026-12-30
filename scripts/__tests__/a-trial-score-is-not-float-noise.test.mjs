/**
 * A trial score on the grade page is a short number, not float noise.
 *
 * The "Scores" badge printed `task.scores[i]` as JavaScript formats it. That
 * was fine for the legacy 0/1 grade and wrong for an item-level grade, whose
 * trial score is its percent over 100: 97.18 arrives as 0.9718000000000001. On
 * 2026-12-16, 612 of the 3,017 trial-score badges on the 31 grade pages carried
 * such noise; 159 were on screen by default, on 24 pages, next to an Avg cell
 * that already said 97%.
 *
 * Gated: it imports the function the page renders with (src/lib/trialScore.js)
 * and runs it over every trial score the build publishes.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { formatTrialScore, trialScoreTitle } from '../../src/lib/trialScore.js'

const ROOT = new URL('../../', import.meta.url)
const SHORT = /^(?:0|1|0\.\d{2,4}|[<>][01])$/

test('a whole score keeps its one digit', () => {
  assert.equal(formatTrialScore(0), '0')
  assert.equal(formatTrialScore(1), '1')
})

test('a fraction shows two decimals, whatever float noise it carries', () => {
  assert.equal(formatTrialScore(0.9718000000000001), '0.97')
  assert.equal(formatTrialScore(0.9673999999999999), '0.97')
  assert.equal(formatTrialScore(0.7652), '0.77')
  assert.equal(formatTrialScore(0.5), '0.50')
  assert.equal(formatTrialScore(0.04), '0.04')
})

test('a fraction rounds the way the Avg cell beside it rounds', () => {
  // 0.975 is stored as 0.97499999999999997780; toFixed(2) gives 0.97 while the
  // Avg cell's (0.975 * 100).toFixed(0) gives 98.
  assert.equal(formatTrialScore(0.975), '0.98')
  assert.equal(formatTrialScore(0.855), '0.86')
  assert.equal(formatTrialScore(0.475), '0.48')
})

test('a fraction never reads as a whole number', () => {
  // A badge reading 1.00 in the amber "partial" colour would contradict itself.
  assert.equal(formatTrialScore(0.996), '0.996')
  assert.equal(formatTrialScore(0.9997), '0.9997')
  assert.equal(formatTrialScore(0.004), '0.004')
  assert.equal(formatTrialScore(0.0003), '0.0003')
  assert.equal(formatTrialScore(0.99996), '<1')
  assert.equal(formatTrialScore(0.00004), '>0')
})

test('something that is not a score renders as a dash, not as NaN', () => {
  for (const value of [null, undefined, Number.NaN, Infinity, '0.97']) {
    assert.equal(formatTrialScore(value), '—', String(value))
    assert.equal(trialScoreTitle(value), undefined, String(value))
  }
})

test('the hover text gives the stored value and its percent', () => {
  assert.equal(trialScoreTitle(0.9718000000000001), '0.9718 (97.18%)')
  assert.equal(trialScoreTitle(0.7652), '0.7652 (76.52%)')
  assert.equal(trialScoreTitle(1), '1 (100%)')
  assert.equal(trialScoreTitle(0), '0 (0%)')
  // The badge said "<1"; the hover must not say "1 (100%)".
  assert.equal(trialScoreTitle(0.99996), '<1 (0.99996)')
})

test("a snapped row's hover gives the graded figure, not a 100% or 0% that never happened", () => {
  assert.equal(trialScoreTitle(1, 99.77), 'Counted as 1 (near-perfect band); graded 99.77%')
  assert.equal(trialScoreTitle(0, 0.9), 'Counted as 0 (near-zero band); graded 0.9%')
})

test('every published trial score renders short and agrees with its row', async () => {
  const index = JSON.parse(await readFile(new URL('public/generated/grades-index.json', ROOT), 'utf8'))
  let scores = 0
  let fractions = 0
  let comparedWithAvg = 0
  let snappedTitles = 0
  for (const row of index) {
    // The aggregator writes the raw id as the file name; only URLs encode it.
    const grade = JSON.parse(await readFile(new URL(`public/generated/grades/${row.id}.json`, ROOT), 'utf8'))
    for (const task of grade.tasks ?? []) {
      const single = (task.scores ?? []).length === 1
      if (single && typeof task.pct_exact === 'number') {
        // Same arguments as the page: TaskTable.tsx passes pct_exact on single-trial rows.
        const title = trialScoreTitle(task.scores[0], task.pct_exact)
        assert.doesNotMatch(title, /\((?:100|0)%\)/, `${row.id} ${task.task_id}: ${title}`)
        assert.ok(title.includes(`graded ${Number(task.pct_exact.toFixed(2))}%`), `${row.id} ${task.task_id}: ${title}`)
        snappedTitles += 1
      } else if (single && !task.score_exclusion && typeof task.avg_score === 'number' && !Number.isInteger(task.avg_score)) {
        // The badge and the Avg cell (formatTaskScorePct: (avg_score * 100).toFixed(0)) must not disagree.
        const text = formatTrialScore(task.scores[0])
        assert.equal(
          Math.round(Number(text) * 100),
          Number((task.avg_score * 100).toFixed(0)),
          `${row.id} ${task.task_id}: badge ${text} vs Avg ${(task.avg_score * 100).toFixed(0)}%`,
        )
        comparedWithAvg += 1
      }
      for (const score of task.scores ?? []) {
        scores += 1
        const text = formatTrialScore(score)
        assert.match(text, SHORT, `${row.id} ${task.task_id}: ${score} rendered as ${text}`)
        if (!Number.isInteger(score)) {
          fractions += 1
          if (!/^[<>]/.test(text)) {
            assert.ok(Math.abs(Number(text) - score) <= 0.005 + 1e-9, `${row.id} ${task.task_id}: ${text} is not ${score}`)
          }
        }
      }
    }
  }
  // Not vacuous: on 2026-12-16 the build published 3,017 trial scores, 2,204
  // of them fractions.
  assert.ok(scores >= 3000, `only ${scores} trial scores were read`)
  assert.ok(fractions >= 2000, `only ${fractions} fractional trial scores were read`)
  assert.ok(comparedWithAvg >= 1000, `only ${comparedWithAvg} badges were compared with their Avg cell`)
  assert.ok(snappedTitles >= 10, `only ${snappedTitles} snapped rows were checked`)
})

test('the table of the grade page renders the badge through the formatter', async () => {
  const page = await readFile(new URL('src/components/grade/TaskTable.tsx', ROOT), 'utf8')
  assert.match(page, /\{formatTrialScore\(score\)\}/, 'the badge must render formatTrialScore(score)')
  assert.match(page, /data-testid="trial-score"/, 'the browser test finds the badge by this id')
  assert.doesNotMatch(page, /\{score\}/, 'a raw {score} is the float noise this test exists for')
  assert.match(
    page,
    /title=\{trialScoreTitle\(score, task\.scores\.length === 1 \? task\.pct_exact : undefined\)\}/,
    "a snapped row's hover needs its pct_exact",
  )
  // A fixed 24px badge clips 0.97: the class list must let it grow.
  const classes = /data-testid="trial-score"[\s\S]*?className=\{`([^`]*)`/.exec(page)?.[1]
  assert.ok(classes, "the badge's class list was not found")
  assert.match(classes, /(?<![\w-])min-w-6\b/)
  assert.doesNotMatch(classes, /(?<![\w-])w-6\b/)
})
