/**
 * Links and labels for a composed report (`meta.publication_plan`
 * `composed_from_parts`, e.g. exp042_sol_full220).
 *
 * A composed report has no HuggingFace dataset of its own. Each row was copied
 * from one published run (`row.part`), and that run's files live in its own
 * dataset at the revision `meta.parts` pins — so a file link is built from the
 * part, never from the composed id, and a row whose part is not listed gets no
 * link at all rather than one into a dataset that does not exist.
 *
 * Import-free on purpose, so the node tests can esbuild-transform it alone.
 */

export const REPO_BLOB_MAIN = 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main'

export interface PartLike {
  experiment_id: string
  role: string
  repo_id: string
  revision: string
  /** The part run's own start date (YYYY-MM-DD). */
  date?: string
}

interface CountedLike {
  unjudged_as_zero: { this: number; other: number; difference: number }
  judged_only: { this: number; other: number; this_tasks: number; other_tasks: number }
}

interface ComparisonLike {
  with: string
  model: string
  solved: { first: string; last: string }
  first_attempt: CountedLike
  with_retry: CountedLike
  judged_for_both: {
    tasks: number
    this: number
    other: number
    mean_difference: number
    lower_bound: number
    higher: number
    lower: number
    equal: number
    rule: string
  }
  served_model: { checked: string[]; not_checked: string[] }
  judge_drift: { tasks: number; mean: number; record: string } | null
}

export interface ComposedMetaLike {
  experiment_id?: string
  model?: string
  publication_plan?: string
  date?: string
  duration?: string
  parts?: PartLike[]
  /** `judge` to `comparison` are `composed-report-v2` only; exp042 carries none of them. */
  composition?: {
    readout?: string
    retry_replaces?: { task_id: string; replaced_cause: string }[]
    judge?: { model: string; reasoning_effort: string }
    booked?: { what: string; basis: string; usd: number; runs: string[] }[]
    listening?: {
      model: string
      evidence: string
      tasks: {
        task_id: string
        occupation: string | null
        items: number
        without_verdict: number
        other_items?: number
        other_without_verdict?: number
      }[]
    }
    comparison?: ComparisonLike | null
  }
}

export interface PartDatasetLink {
  partId: string
  role: string
  label: string
  href: string
  title: string
}

/** True for a report this repository composed from several published runs. */
export function isComposedReport(meta?: ComposedMetaLike | null): boolean {
  return meta?.publication_plan === 'composed_from_parts'
    && Array.isArray(meta.parts)
    && meta.parts.length > 0
}

/** The part a row was copied from, or null when the report does not list it. */
export function partFor(
  meta: ComposedMetaLike | null | undefined,
  partId: string | null | undefined,
): PartLike | null {
  const parts = meta?.parts
  if (!partId || !Array.isArray(parts)) return null
  return parts.find((part) => part.experiment_id === partId) ?? null
}

/** `exp039_sol_next98` → `exp039`; an id with no run number is returned whole. */
export function shortPartId(partId: string | null | undefined): string {
  if (!partId) return '—'
  const match = /^exp\d+[a-z]*/.exec(partId)
  return match ? match[0] : partId
}

export function roleLabel(role: string): string {
  if (role === 'first_attempt') return 'First attempt'
  if (role === 'retry') return 'Retry'
  return role
}

/**
 * Base URL for a task's deliverable links, or null for "no link".
 *
 * An ordinary report keeps the URL it always had,
 * `${hfBase}/${experiment_id}/resolve/main`. A composed one resolves each row
 * into its part's dataset at the pinned revision.
 */
export function deliverableBase(
  hfBase: string,
  meta: ComposedMetaLike | null | undefined,
  task: { part?: string } | null | undefined,
): string | null {
  if (isComposedReport(meta)) {
    const part = partFor(meta, task?.part)
    return part ? `${hfBase}/${part.experiment_id}/resolve/${part.revision}` : null
  }
  if (!meta?.experiment_id) return null
  return `${hfBase}/${meta.experiment_id}/resolve/main`
}

/** One dataset button per part, each at its pinned revision. */
export function partDatasetLinks(
  hfBase: string,
  meta: ComposedMetaLike | null | undefined,
): PartDatasetLink[] {
  if (!isComposedReport(meta)) return []
  return (meta?.parts ?? []).map((part) => ({
    partId: part.experiment_id,
    role: part.role,
    label: `🤗 ${shortPartId(part.experiment_id)}${part.role === 'retry' ? ' retry' : ''}`,
    href: `${hfBase}/${part.experiment_id}/tree/${part.revision}`,
    title: `${part.repo_id} @ ${part.revision.slice(0, 12)}`,
  }))
}

/** The readout the composition cites, on GitHub, or null when it names none. */
export function readoutUrl(meta: ComposedMetaLike | null | undefined): string | null {
  const readout = meta?.composition?.readout
  return typeof readout === 'string' && readout ? `${REPO_BLOB_MAIN}/${readout}` : null
}

/**
 * The date and duration a composed entry shows wherever one run's would go.
 *
 * `meta.date` is the last part's date and `meta.duration` is the sum of the
 * parts' wall times, so printed bare they read as one run that started on the
 * last date and ran that long. Both are labelled instead: the date as the
 * parts' range, the duration as a sum over that many runs. Null for an
 * ordinary report, which keeps its own date and duration.
 */
export function composedRunLabels(
  meta: ComposedMetaLike | null | undefined,
): { date: string; duration: string; title: string } | null {
  if (!isComposedReport(meta)) return null
  const parts = meta?.parts ?? []
  const dates = parts.map((p) => p.date).filter((d): d is string => typeof d === 'string' && d.length > 0).sort()
  const last = dates[dates.length - 1]
  const date = dates.length > 0 ? (dates[0] === last ? dates[0] : `${dates[0]} – ${last}`) : (meta?.date ?? '—')
  const duration = `Σ ${parts.length} runs ${meta?.duration ?? '—'}`
  return {
    date,
    duration,
    title: `Combines ${parts.length} runs. The date is the range of their start dates, and the duration is the sum of the ${parts.length} runs' wall times, not one continuous run.`,
  }
}

/** The slice of a leaderboard row's `composed` block the labels below read. */
export interface ComposedRowLike {
  parts: number
  first_date: string | null
  last_date: string | null
  retry_parts: string[]
  retry_rows: number | null
  retry_recovered: number | null
  first_attempt_error_count: number | null
  error_count: number | null
}

/** A composed row's date as the range of its parts' dates. */
export function composedDateLabel(row: ComposedRowLike, fallback: string): string {
  const { first_date: first, last_date: last } = row
  if (!first || !last) return fallback
  return first === last ? first : `${first} – ${last}`
}

/** A composed row's duration, labelled as a sum over its runs. */
export function composedDurationLabel(row: ComposedRowLike, duration: string): string {
  return `Σ ${row.parts} runs ${duration}`
}

/**
 * Why a composed row's Retried reads 0 while another run retried its failures.
 * `retried_count` counts retries inside one run; a composed entry's retries
 * were a separate run, so the count is said beside it rather than added to it.
 * Null when the row records no cross-run retry.
 */
export function crossRunRetryNote(row: ComposedRowLike): string | null {
  if (!row.retry_rows) return null
  const by = row.retry_parts.map(shortPartId).join('·')
  const recovered = row.retry_recovered == null ? '' : `, ${row.retry_recovered}/${row.retry_rows} recovered`
  const errors = row.first_attempt_error_count != null && row.error_count != null
    ? ` · first-attempt errors ${row.first_attempt_error_count} → ${row.error_count}`
    : ''
  const failures = `${row.retry_rows} first-attempt failure${row.retry_rows === 1 ? '' : 's'}`
  return `Retried counts only retries inside one run. A separate run${by ? ` (${by})` : ''} re-solved ${failures}${recovered}${errors}.`
}

/** What the readout's code for a superseded attempt's cause means (scripts/sol_stage_readout.py). */
const CAUSE_MEANINGS: Record<string, string> = {
  infrastructure: 'the run recorded a fault of the service, the connection or the machine',
  unclassified_failure: 'the run recorded no cause, and its job log names a fault on the Azure side',
  azure_timeout: 'a request to Azure timed out before our own time limit ("request timed out" or HTTP 408)',
}

/** Each cause code among these attempts with its meaning, in the order the codes first appear. */
export function causeMeanings(replaced: { replaced_cause: string }[]): { code: string; meaning: string }[] {
  return [...new Set(replaced.map((r) => r.replaced_cause))]
    .filter((code) => code in CAUSE_MEANINGS)
    .map((code) => ({ code, meaning: CAUSE_MEANINGS[code] }))
}

// ── What a composed entry's reader needs to not misread it (composed-report-v2) ──

export interface ReadingNote {
  id: 'runs' | 'azure-timeout' | 'judge' | 'listening' | 'served-model'
  text: string
  /** Tasks the note names, by the first eight characters of their id. */
  tasks?: { id: string; title: string }[]
  link?: { label: string; href: string }
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

function dateRange(dates: (string | undefined)[]): string {
  const known = dates.filter((d): d is string => typeof d === 'string' && d.length > 0).sort()
  if (known.length === 0) return 'date not recorded'
  const last = known[known.length - 1]
  return known[0] === last ? last : `${known[0]} to ${last}`
}

/** "19 rubric items heard, 4 without a verdict": an item without a verdict is left out of the score. */
const heard = (items: number, withoutVerdict = 0) =>
  `${count(items, 'rubric item')} heard${withoutVerdict > 0 ? `, ${withoutVerdict} without a verdict` : ''}`

/** "exp052, exp053 or exp056" */
function anyOf(ids: string[]): string {
  const short = ids.map(shortPartId)
  return short.length < 2 ? short.join('') : `${short.slice(0, -1).join(', ')} or ${short[short.length - 1]}`
}

/**
 * The notes that stand above a composed entry's figures, in the order they
 * matter: which runs and when, which retries rest on a rule written after the
 * losses, who judged, what was judged by ear, and what was not checked. Every
 * fact is the payload's. Empty for exp042, which was published before a
 * payload carried them.
 */
export function readingNotes(meta: ComposedMetaLike | null | undefined): ReadingNote[] {
  const { judge, listening, comparison } = meta?.composition ?? {}
  if (!isComposedReport(meta) || !judge) return []
  const parts = meta?.parts ?? []
  const first = parts.filter((p) => p.role === 'first_attempt')
  const retry = parts.filter((p) => p.role === 'retry')
  const notes: ReadingNote[] = [{
    id: 'runs',
    text: `Solved in ${count(first.length, 'first-attempt run')}, ${dateRange(first.map((p) => p.date))}, and `
      + `${count(retry.length, 'retry run')}, ${dateRange(retry.map((p) => p.date))}, for the tasks those lost on the `
      + 'Azure side.'
      + (comparison
        ? ` ${shortPartId(comparison.with)} (${comparison.model}) was solved `
          + `${dateRange([comparison.solved.first, comparison.solved.last])}.`
        : ''),
  }]
  const cut = (meta?.composition?.retry_replaces ?? []).filter((r) => r.replaced_cause === 'azure_timeout')
  if (cut.length > 0) {
    notes.push({
      id: 'azure-timeout',
      text: `${cut.length} of the retried tasks ended on a request to Azure that timed out ("request timed out" or HTTP `
        + `408) before our own time limit. ${cut.length === 1 ? 'It counts' : 'They count'} as lost on the Azure side by a `
        + 'rule written after the losses were known:',
      tasks: cut.map((r) => ({ id: r.task_id.slice(0, 8), title: r.task_id })),
      link: { label: 'The rule', href: `${REPO_BLOB_MAIN}/docs/astra-preregistration-amendment-13.md` },
    })
  }
  notes.push({
    id: 'judge',
    text: `Judged by ${judge.model} at effort ${judge.reasoning_effort}.`
      + (comparison?.model === judge.model
        ? ` ${shortPartId(comparison.with)} is that model's own entry, so in the comparison the judge marks its own answers.`
        : ''),
  })
  if (listening && listening.tasks.length > 0) {
    const one = listening.tasks.length === 1
    notes.push({
      id: 'listening',
      text: `${count(listening.tasks.length, 'task')} ${one ? 'is' : 'are'} judged partly by ear, through `
        + `${listening.model}, whose listening is unsteady. Read ${one ? 'its score' : 'their scores'} with care:`,
      tasks: listening.tasks.map((t) => ({
        id: t.task_id.slice(0, 8),
        title: `${t.occupation ?? 'Occupation not recorded'}. Here: ${heard(t.items, t.without_verdict)}.`
          + (t.other_items === undefined || !comparison
            ? ''
            : ` In ${shortPartId(comparison.with)}: ${heard(t.other_items, t.other_without_verdict)}.`),
      })),
      link: { label: 'What is known about its listening', href: `${REPO_BLOB_MAIN}/${listening.evidence}` },
    })
  }
  const unchecked = comparison?.served_model.not_checked ?? []
  if (unchecked.length > 0) {
    notes.push({
      id: 'served-model',
      text: `Not checked: whether another model answered any task of ${anyOf(unchecked)}. The records that would show `
        + 'it are not in the repository.',
    })
  }
  return notes
}

export interface ComparisonView {
  otherShortId: string
  otherModel: string
  rows: { id: string; label: string; mine: string; other: string; difference: string }[]
  /** The statistic, and what its lower bound does or does not show. */
  statistic: string
  firstAttempts: string
  /** What the comparison is, and how far the judge itself moved. */
  caveats: string
  ruleHref: string
}

const points = (n: number) => n.toFixed(2)
const signed = (n: number) => `${n > 0 ? '+' : ''}${points(n)}`

/** The comparison as the page prints it, or null for an entry set beside nothing. */
export function comparisonView(meta: ComposedMetaLike | null | undefined): ComparisonView | null {
  const comparison = meta?.composition?.comparison
  if (!isComposedReport(meta) || !comparison) return null
  const { unjudged_as_zero: zero, judged_only: only } = comparison.with_retry
  const both = comparison.judged_for_both
  const first = comparison.first_attempt
  const mine = meta?.model ?? 'this entry'
  const drift = comparison.judge_drift
  return {
    otherShortId: shortPartId(comparison.with),
    otherModel: comparison.model,
    rows: [{
      id: 'unjudged-as-zero', label: 'All tasks, unjudged ones as 0',
      mine: points(zero.this), other: points(zero.other), difference: signed(zero.difference),
    }, {
      id: 'judged-only', label: 'Judged tasks only',
      mine: `${points(only.this)} (${only.this_tasks})`, other: `${points(only.other)} (${only.other_tasks})`,
      difference: '—',
    }, {
      id: 'judged-for-both', label: `The ${both.tasks} tasks judged for both`,
      mine: points(both.this), other: points(both.other), difference: signed(both.mean_difference),
    }],
    statistic: `On the ${both.tasks} tasks judged for both, ${mine} minus ${comparison.model} is `
      + `${signed(both.mean_difference)} points on average, with a one-sided 95% lower bound of `
      + `${signed(both.lower_bound)}. `
      + (both.lower_bound > 0
        ? 'The bound is above 0. '
        : `The bound is not above 0, so these tasks do not show that ${mine} scores higher. `)
      + `It scores higher on ${both.higher} of them, lower on ${both.lower} and the same on ${both.equal}.`,
    firstAttempts: `First attempts alone: ${points(first.unjudged_as_zero.this)} against `
      + `${points(first.unjudged_as_zero.other)} with unjudged tasks as 0, and ${points(first.judged_only.this)} `
      + `(${first.judged_only.this_tasks} judged) against ${points(first.judged_only.other)} `
      + `(${first.judged_only.other_tasks}).`,
    caveats: 'This describes the two entries. No threshold was set for it and it decides nothing.'
      + (drift
        ? ` The marking moved between them too: the same ${drift.tasks} answers from ${comparison.model}, marked again `
          + `later, came out ${points(Math.abs(drift.mean))} points ${drift.mean < 0 ? 'lower' : 'higher'} on average. `
          + 'That holds changes in the judge, changes in the grading code and noise together.'
        : ''),
    ruleHref: `${REPO_BLOB_MAIN}/${both.rule}`,
  }
}

/** "solving USD 1,192.42 on astra_list_20261216, judging USD 641.81 on tenant_observed_20261126", or null. */
export function bookedText(meta: ComposedMetaLike | null | undefined): string | null {
  const booked = meta?.composition?.booked
  if (!booked || booked.length === 0) return null
  const usd = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return booked.map((b) => `${b.what} USD ${usd(b.usd)} on ${b.basis}`).join(', ')
}
