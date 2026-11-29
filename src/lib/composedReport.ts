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

export interface ComposedMetaLike {
  experiment_id?: string
  publication_plan?: string
  date?: string
  duration?: string
  parts?: PartLike[]
  composition?: { readout?: string }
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
