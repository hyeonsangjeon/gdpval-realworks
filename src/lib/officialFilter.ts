/**
 * officialFilter — dashboard display filter for demo / smoke entries.
 *
 * Phase 1 (conservative cleanup): hide obvious non-experiment cards — the
 * legacy demo (`dummy_gpt5_baseline`) and smoke/test runs (`exp99x` namespace,
 * e.g. `exp998_smoke_baseline_sample` grades and the `exp999` "Smoke Baseline"
 * report) — from the DEFAULT view. `?debug=1` restores them (see Dashboard).
 *
 * This is a DISPLAY filter only: the underlying grade/report JSON is never
 * mutated, so the effect is fully reversible (toggle the query param).
 *
 * Phase 2 extends this: superseded / partial exp003 cards (old `__<sha>__v*`
 * naming + the 10-task `_tight` subset) are also hidden by default, while the
 * curated clean-220 runs are pinned OFFICIAL (allowlist) and never hidden.
 *
 * Phase 3 replaces the name-matching half of that with a measured one: any
 * grade covering fewer tasks than the inference run it graded is a preflight
 * and is hidden. `_tight` was always an instance of this rule written by hand;
 * the pattern stays as a fallback for grades whose experiment has no report.
 *
 * Phase 4 curates what survives. The 220-task `gpt-5.6-sol` regrade is promoted
 * to OFFICIAL as the current result, and the older full-corpus runs are retired
 * down to a single A/B comparator — every rule up to here removes things that
 * are not results, this one decides which results still earn screen space.
 *
 * Phase 5 recurates that pair after the harness rebuild. The rebuilt run takes
 * the primary slot and its own predecessor — same judge, same rubric, differing
 * only in `grader_source_hash` — takes the comparator slot, so the two cards on
 * screen differ in exactly one variable. The `gpt-5.4` run it displaces joins
 * `gpt-5.4-mini` in retirement; it held the slot only while no same-judge
 * predecessor existed.
 *
 * Phase 6 folds the four Sol stage cards into the composed exp042 card
 * (`COMPOSED_PART_GRADE_IDS`): the 220-task score is that card's, and each
 * stage card stays one `?debug=1` away and at its own URL.
 *
 * Phase 7 (2026-12-15) retires the exp003 comparator. Both exp003 cards had the
 * same title and the same OFFICIAL badge and read as one result shown twice, so
 * the predecessor joins `SUPERSEDED_GRADE_IDS` and exp003 shows one card.
 *
 * The experiment page reads one grade per experiment through
 * `experimentGradeFor`, so it reads the card this filter leaves on screen.
 */
import type { GradeResult } from '../hooks/useGrades'
import type { ExperimentEntry } from '../types/report'
import {
  COMPOSED_PART_GRADE_IDS,
  gradesForAggregate,
  isComposedPartGradeId,
  isHiddenDiagnosticExperimentId,
  isHiddenOfficialExperiment,
  isOfficialGradeId,
  isPartialCorpusGrade,
  isSmokeExperimentId,
  isSupersededGradeId,
  OFFICIAL_GRADE_IDS,
  OFFICIAL_TASK_COUNT,
  SUPERSEDED_GRADE_IDS,
} from './officialExperimentScope.js'

export {
  COMPOSED_PART_GRADE_IDS,
  gradesForAggregate,
  OFFICIAL_GRADE_IDS,
  OFFICIAL_TASK_COUNT,
  SUPERSEDED_GRADE_IDS,
  isPartialCorpusGrade,
}

/**
 * Smoke / test identifier. `exp99x` is the reserved smoke namespace
 * (exp998 grade ids, exp999 report short_id); also catch any id/name that
 * literally contains "smoke". Never matches official ids exp003–exp025.
 */
export function isSmokeId(s: string | null | undefined): boolean {
  return isSmokeExperimentId(s)
}

/** Legacy demonstration grade (e.g. `dummy_gpt5_baseline`) — not a real run. */
export function isDemoGrade(
  g: Pick<GradeResult, 'is_dummy' | 'grade_status'>,
): boolean {
  return g.is_dummy === true || g.grade_status === 'legacy_dummy'
}

/**
 * Curated OFFICIAL grade ids (phase 2, recurated in phase 4). "Official" is a
 * hand-picked status, NOT a pattern — when a new official run is promoted, add
 * its id to `OFFICIAL_GRADE_IDS` in `officialExperimentScope.js`, where it sits
 * next to the retirement list and is covered by the node test suite.
 * These are pinned visible (badged) and never hidden by any rule.
 */

/** Curated official baseline (gets the OFFICIAL badge; never hidden). */
export function isOfficialGrade(g: Pick<GradeResult, 'id'>): boolean {
  return isOfficialGradeId(g.id)
}

/**
 * A complete run retired in favour of a newer one (phase 4: a newer judge; or a
 * same-identity regrade after a grader-side fix, as for exp036's pre-fix
 * selector). Distinct from `isPartialCorpusGrade`: the run covered its whole
 * corpus, it is simply no longer the comparison the page is making.
 */
export function isSupersededGrade(g: Pick<GradeResult, 'id'>): boolean {
  return isSupersededGradeId(g.id)
}

/**
 * One part of a composed entry (phase 6): a stage of a measurement whose
 * score is the composed card's. Not retirement — nothing replaced the run.
 */
export function isComposedPartGrade(g: Pick<GradeResult, 'id'>): boolean {
  return isComposedPartGradeId(g.id)
}

/**
 * Superseded / partial exp003 grade (phase 2): the old 4-tuple naming
 * `…__<7-hex-sha>__v<n>` (e.g. `__11e7900__v1`, incl. `__v2sm` backfills) or
 * the 10-task `_tight` subset. Verified NOT to match the curated official ids
 * (they use `…__rubric_v2_tools[_mini]` — no sha, not ending in `_tight`);
 * `isHiddenGrade` also guards official explicitly (reverse protection).
 */
export function isLegacyExp003(g: Pick<GradeResult, 'id'>): boolean {
  return /__[0-9a-f]{7}__v\d/i.test(g.id) || g.id.endsWith('_tight')
}

/**
 * True when a grade card should be hidden from the default (non-debug) view:
 * legacy demo, smoke/test run, a superseded/partial exp003 card, a grading run
 * that covered only part of its inference corpus, a complete run retired in
 * favour of a newer one, or one stage of a composed entry.
 * Curated OFFICIAL ids are never hidden (reverse protection).
 */
export function isHiddenGrade(g: GradeResult): boolean {
  if (isOfficialGrade(g)) return false
  return (
    isDemoGrade(g) ||
    isSmokeId(g.experiment_id) ||
    isSmokeId(g.id) ||
    isHiddenDiagnosticExperimentId(g.experiment_id) ||
    isHiddenDiagnosticExperimentId(g.id) ||
    isSupersededGrade(g) ||
    isComposedPartGrade(g) ||
    isPartialCorpusGrade(g) ||
    isLegacyExp003(g)
  )
}

/** Why the default view hides a grade. See `hiddenGradeReason`. */
export type HiddenGradeReason =
  | 'demo'
  | 'smoke'
  | 'diagnostic'
  | 'superseded'
  | 'composed_part'
  | 'partial'
  | 'derived'
  | 'legacy'

/**
 * True for a grade recomputed from another grade's rows without new judge
 * calls (`…__v2sm`). Its judge-call and cost figures are copies of the
 * source's, so they are never its own and never belong in a total.
 */
export function isDerivedGrade(g: Pick<GradeResult, 'id'>): boolean {
  return g.id.endsWith('__v2sm')
}

/**
 * The first rule that hides `g`, in the order `isHiddenGrade` applies them, or
 * `null` when the default view shows it. The grade page names this rule, so a
 * reader who lands on a hidden grade by link learns why the tab leaves it out.
 * It must call every rule `isHiddenGrade` calls; official-filter.test.mjs
 * compares the two bodies.
 */
export function hiddenGradeReason(g: GradeResult): HiddenGradeReason | null {
  if (isOfficialGrade(g)) return null
  if (isDemoGrade(g)) return 'demo'
  if (isSmokeId(g.experiment_id) || isSmokeId(g.id)) return 'smoke'
  if (isHiddenDiagnosticExperimentId(g.experiment_id) || isHiddenDiagnosticExperimentId(g.id)) {
    return 'diagnostic'
  }
  if (isSupersededGrade(g)) return 'superseded'
  if (isComposedPartGrade(g)) return 'composed_part'
  if (isPartialCorpusGrade(g)) return 'partial'
  if (isLegacyExp003(g)) return isDerivedGrade(g) ? 'derived' : 'legacy'
  return null
}

/**
 * The visible grade that replaced a superseded one: same experiment, judge,
 * config, rubric and inference, differing only in the `__src_<hash>` part of
 * the id (the grader source). `undefined` when no such grade is on screen, as
 * for the `gpt-5.4` grades retired in favour of a different judge.
 */
export function successorGradeFor<T extends GradeResult>(
  g: Pick<GradeResult, 'id'>,
  grades: readonly T[],
): T | undefined {
  const key = g.id.replace(/__src_[0-9a-f]+/i, '')
  if (key === g.id) return undefined
  return grades.find(
    (o) => o.id !== g.id && o.id.replace(/__src_[0-9a-f]+/i, '') === key && !isHiddenGrade(o),
  )
}

/**
 * The grade a derived (`…__v2sm`) grade was recomputed from, if published.
 */
export function derivedSourceFor<T extends GradeResult>(
  g: Pick<GradeResult, 'id'>,
  grades: readonly T[],
): T | undefined {
  if (!isDerivedGrade(g)) return undefined
  const sourceId = g.id.slice(0, -'__v2sm'.length)
  return grades.find((o) => o.id === sourceId)
}

/**
 * The one grade an experiment page reads for its experiment: the first grade
 * of that experiment the default view shows, or, when every grade of it is
 * hidden (smoke runs, demo rows), the first one in index order.
 *
 * Index order is file order, and one experiment can have many grades: exp003
 * has twelve, eleven of them hidden calibrations and retired runs. Taking the
 * first match put a hidden `gpt-5.4` calibration grade behind the exp003 page
 * while the Grading Analysis tab showed the `gpt-5.6-sol` result. Matching is on
 * the exact experiment_id, never a prefix.
 */
export function experimentGradeFor<T extends GradeResult>(
  grades: readonly T[],
  experimentId: string | undefined,
): T | undefined {
  if (!experimentId) return undefined
  let firstHidden: T | undefined
  for (const g of grades) {
    if (g.experiment_id !== experimentId) continue
    if (!isHiddenGrade(g)) return g
    firstHidden ??= g
  }
  return firstHidden
}

/**
 * True when an experiment (inference report) should be hidden from the default
 * view: smoke/test runs and explicitly registered diagnostic reports.
 * `?debug=1` still exposes every underlying report.
 */
export function isHiddenExperiment(
  e: Pick<ExperimentEntry, 'short_id' | 'experiment_name' | 'total_tasks'>,
): boolean {
  return isHiddenOfficialExperiment(e)
}
