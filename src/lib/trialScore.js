/**
 * One trial's score in the grade table's "Scores" column.
 *
 * The column was built for the legacy 0/1 grade: a square badge holding one
 * digit. An item-level grade's trial score is its percent over 100, and the
 * badge printed the JavaScript number as it arrived, so a task graded 97.18
 * showed 0.9718000000000001. On 2026-12-16, 612 of the 3,017 trial-score badges
 * on the 31 grade pages carried such noise (the exp042 composite repeats its
 * parts' rows); 159 of them were on screen by default, on 24 pages.
 *
 * A whole score keeps its one digit. A fraction shows two decimals, rounded
 * the way the Avg cell beside it rounds (`(avg_score * 100).toFixed(0)`), so a
 * stored 0.975 reads 0.98 next to 98% rather than 0.97. It takes more decimals
 * only when two would round it to a whole number: 0.996 is not 1, and a badge
 * reading 1.00 in the amber "partial" colour would contradict itself. The
 * badge's colour is still chosen from the stored number, not from this text.
 *
 * Plain JavaScript so the gated node tests can import the function the page
 * renders with, rather than a copy of it.
 */

const MAX_DIGITS = 4

/** @param {unknown} score @returns {string} */
export function formatTrialScore(score) {
  if (typeof score !== 'number' || !Number.isFinite(score)) return '—'
  if (Number.isInteger(score)) return String(score)
  for (let digits = 2; digits <= MAX_DIGITS; digits += 1) {
    const scale = 10 ** digits
    const rounded = Math.round(score * scale) / scale
    if (!Number.isInteger(rounded)) return rounded.toFixed(digits)
  }
  // Within 0.00005 of a whole number: say which side of it the score is on.
  const whole = Math.round(score)
  return score < whole ? `<${whole}` : `>${whole}`
}

/**
 * The badge's hover text, so a reader can match the badge to the grade file.
 *
 * Normally the stored value at the grader's own precision and its percent. On
 * a row the aggregator snapped into the near-perfect or near-zero band, the
 * trial score is a flat 1 or 0 that the task never got; the aggregator keeps
 * the real figure as `pct_exact`, and the hover says both rather than claiming
 * a 100% or 0% that never happened (see `formatTaskScorePct` in
 * src/data/scoreBands.ts, which the Avg cell uses).
 *
 * @param {unknown} score
 * @param {number | undefined} [pctExact] the row's `pct_exact`, single-trial rows only
 * @returns {string | undefined}
 */
export function trialScoreTitle(score, pctExact) {
  if (typeof score !== 'number' || !Number.isFinite(score)) return undefined
  if (typeof pctExact === 'number' && Number.isFinite(pctExact)) {
    const graded = `graded ${Number(pctExact.toFixed(2))}%`
    if (score === 1) return `Counted as 1 (near-perfect band); ${graded}`
    if (score === 0) return `Counted as 0 (near-zero band); ${graded}`
    return `${formatTrialScore(score)}; ${graded}`
  }
  if (Number.isInteger(score)) return `${score} (${score * 100}%)`
  const stored = Number(score.toFixed(MAX_DIGITS))
  // The badge said "<1" or ">0"; a hover reading "1 (100%)" would undo it.
  if (Number.isInteger(stored)) return `${formatTrialScore(score)} (${score})`
  return `${stored} (${Number((stored * 100).toFixed(MAX_DIGITS - 2))}%)`
}
