/**
 * cost — how a per-task cost receipt turns into something on screen.
 *
 * There are four things a cost cell can mean, and collapsing any two of them
 * would misreport the run:
 *
 * - `Not recorded`  no receipt exists. The run predates cost instrumentation,
 *                   so nobody knows what it cost. This is NOT $0.
 * - `Unpriced`      a receipt exists but something went unpriced. Any amount
 *                   shown is a floor (`≥`), never a total.
 * - `Not judged`    the work never happened — the task was never graded, or
 *                   never run (`Not run`). There is nothing to price.
 * - `$0.0000`       a real, recorded zero. Priced, complete, and free.
 *
 * Beside them stands `Not shown here`, for the judging of a run whose scores
 * this site does not show: whether it happened is not for this cell to say.
 *
 * Every amount this module produces is derived from recorded usage against a
 * pinned price table. None of it is an Azure invoice figure, which is why
 * `COST_ESTIMATE_NOTE` rides along with each one.
 */

import type {
  CostComponent,
  CostField,
  CostReceipt,
  CostStatus,
  CostSummary,
  DerivedCost,
} from '../types/cost'

/** Shown beside every amount, hover or visible. Goal: no amount reads as billed. */
export const COST_ESTIMATE_NOTE = 'Estimated from usage, not an Azure bill'

/*
 * ── Reading a payload nothing has checked ───────────────────────────────────
 *
 * Every other cost payload on this page has been through a validator before it
 * arrives: grading receipts through `projectCostReceipt` in
 * `aggregate-grades.mjs`, run summaries through `projectCostSummary` in
 * `aggregate-reports.mjs`. Per-task solving receipts have been through neither.
 * `aggregate-reports.mjs` strips `task_results` from the index, so they reach
 * this module straight off an unauthenticated fetch of `self_report.json` from
 * HuggingFace. `CostReceipt` is what they are hoped to be, not what anything
 * has established.
 *
 * The gap is not theoretical, and it does not fail small. A receipt whose
 * amount arrives as the string `"0.04"` reaches `formatCostUsd`, `.toFixed` is
 * not a function, and the error boundary in `App.tsx` replaces the entire
 * experiment page with "Something went wrong" — every task, every score, every
 * summary gone over one field on one receipt. A `components` that is not an
 * array does the same through `.map`; so does a `missing_reasons` that is not
 * an array, through `.length`.
 *
 * So a field is used here only when it is what the contract says it is.
 * Anything else is read as absent, which lands the cell on one of the four
 * states this module already has — `Unpriced` for a receipt carrying no usable
 * number — rather than on a figure nobody can stand behind, the `$0` the
 * contract forbids, or a blank page.
 */

/** A money field is a finite number, or it is not there. */
function readAmount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Present, and not a number this module can use. Absent is not broken. */
function isBrokenAmount(value: unknown): boolean {
  return value !== null && value !== undefined && readAmount(value) === null
}

/** A name field is a string, or it is not there. */
function readText(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** A list field is a list, or it is empty. */
function readList<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

export const COST_FIELD_LABELS: Record<CostField, string> = {
  problem_solving_cost: 'Solving cost',
  grading_cost: 'Grading cost',
}

/**
 * What a cell is actually saying.
 *
 * `recorded` covers a genuine zero; the amount carries it. `floor` is a
 * partial receipt, whose amount is a lower bound. `unpriced` is a receipt that
 * could price nothing at all. `absent` is no receipt. `never_ran` is work that
 * did not happen.
 */
export type CostCellState =
  | 'recorded'
  | 'floor'
  | 'unpriced'
  | 'absent'
  | 'never_ran'
  | 'not_shown'
  // Not a fifth flavour of `recorded`. A recorded amount is one the run
  // settled and stood behind; a derived one was worked out afterwards from
  // the tokens the run left behind, because its own dollar column came back
  // empty. Same currency, different provenance, so a different state — a
  // reader who cannot tell them apart has been told the run measured
  // something it never did.
  | 'derived'

export interface CostCell {
  state: CostCellState
  /** What to render: an amount, or a state label (`Not recorded`, `Unpriced`, `Not run`, `Not judged`, …). */
  text: string
  /** Of a task's cell without an amount: why there is none, as a sentence. */
  why?: string
  /** Long-form explanation for `title=`; always carries the estimate note. */
  title: string
  /** True when `text` is money rather than a state word. */
  isAmount: boolean
}

/**
 * `not_run` reads differently per field: grading that never happened is
 * `Not judged`, generation that never happened is `Not run`. Both are the same state.
 */
const NEVER_RAN_LABELS: Record<CostField, string> = {
  problem_solving_cost: 'Not run',
  grading_cost: 'Not judged',
}

/** What is sure where a record holds no call. Not that work was done: a task can end because its first call was refused. */
const STARTED: Record<CostField, string> = {
  problem_solving_cost: 'The task was run',
  grading_cost: 'The answer went to the judge',
}

/**
 * The closed vocabulary the producer publishes for `components[].name`: the
 * five stages plus `retry`. No aliases — the names are fixed at the producer
 * and a synonym listed here would only hide the day one stopped matching.
 *
 * There is deliberately no `runtime` entry. Runtime fees are not model calls;
 * they arrive as `runtime_cost_usd` and are shown once, beside the components,
 * not as a row inside them.
 */
const COMPONENT_LABELS: Record<string, string> = {
  preprocessing: 'Preparing the files',
  generation: 'Working on the answer',
  self_qa: 'A look at its own answer',
  grading: 'Judging against the checklist',
  perception: 'Looking and listening',
  retry: 'Once more',
}

/**
 * Human label for a component slug; unknown slugs degrade to spaced words.
 *
 * A slug that is not a string at all degrades further, to `?`. It reaches here
 * off the unvalidated fetch, and `.split` on a number took the whole page down
 * the same way a malformed amount did.
 */
export function componentLabel(name: string): string {
  const slug = readText(name)
  if (slug === null) return '?'
  return COMPONENT_LABELS[slug] ?? slug.split('_').join(' ')
}

/**
 * Why a line had to be repeated. `none` never reaches a label — a first
 * attempt is shown under its own stage, not as a retry.
 */
const RETRY_KIND_LABELS: Record<string, string> = {
  semantic: 'once more, for a better reply',
  infrastructure: 'once more, after an error',
  resume: 'in a later round',
  internal_recovery: 'once more, on its own',
}

/**
 * What a component row is, in full: which stage it belongs to, when it was not
 * a first attempt why it happened again, and — when the run recorded it —
 * which model's call it was. Two stages that each had to retry are two rows
 * both labelled `Once more`; a visual reader and an audio reader that both ran are
 * two rows both labelled `Looking and listening`. Stage and retry reason tell the first pair
 * apart and the model tells the second, so a row is never two rows a reader
 * cannot distinguish.
 */
export function componentDetail(component: CostComponent): string {
  const stage = componentLabel(component.stage)
  const model = readText(
    component.resolved_model ?? component.requested_model ?? component.deployment,
  )
  const parts = [stage]
  const retryKind = readText(component.retry_kind)
  if (retryKind !== null && retryKind !== 'none') {
    parts.push(RETRY_KIND_LABELS[retryKind] ?? retryKind)
  }
  // Absent stays absent. Every receipt published before call identity was
  // recorded omits it, and inventing a name here would put one model's label
  // on another model's tokens. A value that is not a name is absent too — the
  // alternative is a tooltip reading `[object Object]`, which names nothing.
  if (model) parts.push(model)
  return parts.join(' · ')
}

/**
 * A row is identified by its stage, its retry kind *and whose call it was* —
 * never by its label.
 *
 * Stage and retry kind alone are not enough. Both perception models derive the
 * same pair, so grading a deliverable holding a picture and a recording gave
 * two rows one React key and left the reader two rows it could not tell apart.
 * These are the same seven fields the producer groups a task's lines under and
 * `projectCostReceipt` rejects duplicates of, so on any valid payload the key
 * is unique.
 *
 * Each part is percent-encoded before joining, so a `:` inside a deployment
 * alias cannot make two different rows produce one key.
 */
export function componentKey(component: CostComponent): string {
  return [
    component.stage,
    component.retry_kind,
    component.provider ?? '',
    component.deployment ?? '',
    component.requested_model ?? '',
    component.resolved_model ?? '',
    component.api_version ?? '',
  ]
    .map(encodeURIComponent)
    .join(':')
}

/** Four decimal places, matching the existing conservative-cost readouts. */
export function formatCostUsd(value: number): string {
  return `$${value.toFixed(4)}`
}

/**
 * The amount a receipt is willing to stand behind, or null.
 *
 * Status-gated on purpose. A receipt that recorded nothing still carries a
 * zero in its money fields, and returning it here would put `$0.0000` on
 * screen for a run nobody measured.
 */
export function receiptAmount(receipt: CostReceipt): number | null {
  if (receipt.status !== 'complete' && receipt.status !== 'partial') return null
  // Both fields are checked, not just the one that ends up being used. A
  // receipt carrying a broken `known_cost_usd` has already shown its money
  // fields cannot be read, and falling through to `estimated_cost_usd` would
  // be taking a number off a record known to be wrong.
  if (isBrokenAmount(receipt.estimated_cost_usd)) return null
  if (isBrokenAmount(receipt.known_cost_usd)) return null
  return readAmount(receipt.estimated_cost_usd) ?? readAmount(receipt.known_cost_usd)
}

/**
 * The component rows to draw.
 *
 * A `components` that is not an array is no rows, not a crash: the receipt
 * still has a status and possibly a total, and those are worth showing even
 * when the breakdown beside them is unreadable.
 */
export function receiptComponents(receipt: CostReceipt): CostComponent[] {
  return readList<CostComponent>(receipt.components)
}

/**
 * What one component row shows: `Not run` for a stage that never ran, the amount
 * when there is one, `Unpriced` when the line carries no number this can read.
 */
export function componentAmountText(component: CostComponent): string {
  if (component.status === 'not_run') return 'Not run'
  const amount = readAmount(component.known_cost_usd)
  return amount === null ? 'Unpriced' : formatCostUsd(amount)
}

/**
 * The runtime fee, when there was one.
 *
 * The producer sums runtime rows into a `Decimal` that starts at zero, so
 * every receipt carries `runtime_cost_usd` — a task that never opened a
 * sandbox reports `0`, not absence. A line gated on presence alone would
 * therefore appear on every task in the dashboard reading `Runtime $0.0000`.
 *
 * It is gated on "was anything charged" instead, which is the same rule the
 * producer applies to component lines: a stage that made no call gets no line.
 * Nothing is hidden by this. A zero runtime is still inside the task total,
 * and with the line absent the component lines add up to that total exactly —
 * which is the only reason the line exists.
 */
export function runtimeLineAmount(receipt: CostReceipt): number | null {
  const amount = readAmount(receipt.runtime_cost_usd)
  if (amount === null || amount === 0) return null
  return amount
}

/** Whether a line below the receipt's own amount shows money. */
export function partsHoldAmount(receipt: CostReceipt): boolean {
  return runtimeLineAmount(receipt) !== null || receiptComponents(receipt).some(({ known_cost_usd: amount }) => Boolean(readAmount(amount)))
}

function withNote(text: string): string {
  return `${text} · ${COST_ESTIMATE_NOTE}`
}

/**
 * The closed set of reasons a receipt gives for not carrying a number, from
 * §3.4 of the receipt spec. These are the only strings the producer emits.
 *
 * They are shown to a reader, not to a machine: `Why unpriced: price_missing`
 * is half a sentence. Each label says what happened, not what the field is
 * called, and starts lower-case because it always follows that colon.
 */
const MISSING_REASON_LABELS: Record<string, string> = {
  usage_absent: 'no usage in the response',
  usage_partial: 'usage partly missing',
  price_missing: 'model not in the price table',
  call_reachability_unknown: 'unknown whether the call reached the API',
  // Sits next to the line above on purpose: the two are the halves that used
  // to be one row. A refusal *did* reach the API — the status code is the
  // proof — so what is unknown is only whether it was billed. The cell already
  // says `Unpriced`; this says which of the two unknowns it is.
  call_refused_unpriced: 'call refused (no usage)',
  runtime_cost_unattributable: 'runtime shared (not attributable)',
  runtime_cost_unpriced: 'no runtime price',
  ledger_absent: 'no ledger for this run',
  stage_unsupported: 'this path is not instrumented',
}

/**
 * Human reading of one reason slug.
 *
 * An unknown slug is shown as it arrived. The producer may add a ninth reason
 * before this map hears about it, and printing the raw value is the honest
 * failure: it is ugly enough to get fixed, whereas dropping it or calling it
 * `unknown` would quietly lose the only word that says what went wrong.
 */
export function missingReasonLabel(reason: string): string {
  return MISSING_REASON_LABELS[reason] ?? reason
}

/** The same list, deduplicated by label and joined for display. */
export function missingReasonText(reasons: string[]): string {
  const list = readList<unknown>(reasons)
  return [...new Set(list.map((reason) => missingReasonLabel(String(reason))))].join(', ')
}

function unpricedTitle(reasons: string[]): string {
  const text = missingReasonText(reasons)
  return text ? `Why unpriced: ${text}` : 'No price could be calculated'
}

/** The grading cost of a task where this site shows no judged score for the run. */
export const NOT_SHOWN_HERE: CostCell = {
  state: 'not_shown',
  text: 'Not shown here',
  why: 'This site shows no judged score for this run.',
  title: 'Grading cost: This site shows no judged score for this run.',
  isAmount: false,
}

/**
 * Turn one receipt into a cell.
 *
 * `graded` exists for the grading-cost column: a task in an experiment that
 * was never judged has no receipt, but that is `Not judged`, not `Not recorded`. Pass
 * `false` to say the work never happened, `true` to say it did; without it the
 * receipt is taken at its word.
 *
 * A receipt can contradict that, both ways, and then what happened to the task
 * wins. exp035, exp042 and exp059 hold a complete receipt of $0 for every task
 * no judge ever saw, and a `not_run` receipt for most tasks they did finish.
 */
export function costCell(
  receipt: CostReceipt | null | undefined,
  field: CostField,
  { ran }: { ran?: boolean } = {},
): CostCell {
  const label = COST_FIELD_LABELS[field]
  const without = (state: CostCellState, text: string, why: string): CostCell => ({ state, text, why, title: `${label}: ${why}`, isAmount: false })
  const neverRan = () => without('never_ran', NEVER_RAN_LABELS[field], 'The work never happened, so there is no cost.')

  if (!receipt) return ran === false ? neverRan() : without('absent', 'Not recorded', 'There is no record of the cost. This is not $0; the amount is unknown.')

  const amount = receiptAmount(receipt)

  if ((ran === false && !amount) || (ran === undefined && receipt.status === 'not_run')) return neverRan()

  if (receipt.status === 'not_run') return without('absent', 'Not recorded', `${STARTED[field]}, but its record holds no call. This is not $0; the amount is unknown.`)

  if (receipt.status === 'complete' && amount !== null) {
    return {
      state: 'recorded',
      text: formatCostUsd(amount),
      title: withNote(`${label}: ${formatCostUsd(amount)}`),
      isAmount: true,
    }
  }

  // partial / unavailable — anything shown from here down is a lower bound.
  if (amount !== null) {
    return {
      state: 'floor',
      text: `≥ ${formatCostUsd(amount)}`,
      title: withNote(
        `${label}: partly unpriced. Only part of it was priced, so it is at least ${formatCostUsd(amount)}. ` +
          unpricedTitle(receipt.missing_reasons),
      ),
      isAmount: true,
    }
  }

  const reasons = missingReasonText(receipt.missing_reasons)
  return without('unpriced', 'Unpriced', reasons ? `Why there is no price: ${reasons}.` : 'No price could be calculated.')
}

/** The receipt, or null where it contradicts what happened to the task (see `costCell`). */
export function believableReceipt(
  receipt: CostReceipt | null | undefined,
  ran: boolean,
): CostReceipt | null {
  if (!receipt) return null
  if (ran ? receipt.status === 'not_run' : !receiptAmount(receipt)) return null
  return receipt
}

/**
 * The task-level conditional total (the modal's `Combined` row).
 *
 * Conditional in two ways: it does not exist unless at least one receipt does,
 * and it is only a total when both fields carry a complete receipt. A missing
 * grading receipt makes the pair a floor, because the unrecorded half is
 * unknown rather than free.
 */
export function combinedTaskCost(
  problem: CostReceipt | null | undefined,
  grading: CostReceipt | null | undefined,
): CostCell | null {
  const receipts = [problem, grading].filter(Boolean) as CostReceipt[]
  if (!receipts.length) return null

  const amounts = receipts
    .map(receiptAmount)
    .filter((amount): amount is number => amount !== null)

  // Work that never ran is not a hole in the sum; it contributed nothing.
  const accounted = receipts.filter((r) => r.status !== 'not_run')
  const exact =
    accounted.every((r) => r.status === 'complete') &&
    [problem, grading].every((r) => r == null || r.status !== 'partial') &&
    [problem, grading].filter(Boolean).length === 2 &&
    // Every receipt that ran also has to have produced a number. The three
    // clauses above read statuses, and a status is a claim: a receipt saying
    // `complete` while carrying an amount this module cannot read is left out
    // of the sum but was still voting that the sum is whole. That printed one
    // half of a pair as the pair's total — $0.0200 for two receipts worth
    // $0.0600 — which is a worse failure than the blank page, because it looks
    // like an answer. On a valid payload this clause never fires: a complete
    // receipt always carries its estimate.
    amounts.length === accounted.length

  if (!amounts.length) {
    return {
      state: 'unpriced',
      text: 'Unpriced',
      title: `Combined: no item was priced.`,
      isAmount: false,
    }
  }

  const total = Number(amounts.reduce((sum, value) => sum + value, 0).toFixed(6))

  if (exact) {
    return {
      state: 'recorded',
      text: formatCostUsd(total),
      title: withNote(`Combined: ${formatCostUsd(total)}`),
      isAmount: true,
    }
  }

  if (total === 0) {
    return { state: 'unpriced', text: 'Unpriced', title: 'Combined: no item has an amount above $0.', isAmount: false }
  }

  return {
    state: 'floor',
    text: `≥ ${formatCostUsd(total)}`,
    title: withNote(
      `Combined: a minimum that adds only the recorded items. Items with no record were not counted as $0.`,
    ),
    isAmount: true,
  }
}

const SUMMARY_STATUS_LABELS: Record<CostStatus, string> = {
  complete: 'Fully recorded',
  partial: 'Partly recorded',
  unavailable: 'Unpriced',
  not_run: 'Not run',
}

export function summaryStatusLabel(status: CostStatus): string {
  return SUMMARY_STATUS_LABELS[status]
}

/**
 * True when a summary holds no amount worth printing: it is not complete, and
 * what was priced adds up to 0. exp059's grading summary "measured" 28 rows, all
 * of them rows no judge ever saw, and so read `≥ $0.0000` with an average of
 * `$0.0000` for a judging that was paid for. A floor of $0 is true of every run.
 */
export function summaryKnowsNothing(summary: CostSummary): boolean {
  return summary.estimated_cost_usd === null && !summary.known_cost_usd
}

/**
 * A run total, honestly labelled. `complete` gives a total; anything else
 * gives the floor of what was recorded, marked `≥`. `unit` is what the summary
 * counts: `task`, or `attempt row` on a composed report, whose receipts include
 * the superseded first attempts.
 */
export function summaryTotalCell(summary: CostSummary, field: CostField, unit = 'task'): CostCell {
  const label = COST_FIELD_LABELS[field]
  if (summary.estimated_cost_usd !== null) {
    return {
      state: 'recorded',
      text: formatCostUsd(summary.estimated_cost_usd),
      title: withNote(`${label} total: ${formatCostUsd(summary.estimated_cost_usd)}`),
      isAmount: true,
    }
  }
  if (summary.measured_tasks > 0 && !summaryKnowsNothing(summary)) {
    return {
      state: 'floor',
      text: `≥ ${formatCostUsd(summary.known_cost_usd)}`,
      title: withNote(
        `${label}: only ${summary.measured_tasks} of ${summary.total_tasks} ${unit}s ${summary.measured_tasks === 1 ? 'was' : 'were'} priced, ` +
          'so this is a minimum, not a total.',
      ),
      isAmount: true,
    }
  }
  return {
    state: 'unpriced',
    text: 'Unpriced',
    title: `${label}: ${unpricedTitle(summary.missing_reasons)}`,
    isAmount: false,
  }
}

/**
 * A run's cost reconstructed after the fact, labelled as reconstructed.
 *
 * Shown only when a run has one, and never in place of `summaryTotalCell` —
 * the two sit next to each other so the reader can see that the run recorded
 * nothing and that someone priced its tokens anyway. The `≈` and `≥` marks
 * carry their usual meaning: `≥` when some calls could not be priced at all,
 * `≈` when they all could and the figure is simply not a bill.
 */
export function derivedTotalCell(derived: DerivedCost): CostCell {
  // Nothing priced means nothing derived. The producer sums an empty set to
  // 0.0 and reports it as a total like any other, so a run whose ledger was
  // never written — or was written and could not be read — arrives here as a
  // well-formed block carrying $0. Rendering that as `≈ $0.0000` would state
  // the one thing this whole path exists to avoid saying: that a run nobody
  // could price was free. A floor over zero priced calls is `≥ $0`, which is
  // true of every run ever made and so tells a reader nothing either.
  if (derived.calls_measured === 0) {
    return {
      state: 'unpriced',
      text: 'Not reconstructed',
      title: withNote(
        'No call record could be priced, so nothing was recalculated. '
          + `None of the recorded calls (${derived.calls_total}) still carry tokens. `
          + 'This does not mean the cost was 0; the amount is unknown.',
      ),
      isAmount: false,
    }
  }

  const amount = formatCostUsd(derived.derived_total_usd)
  const unpriced = derived.calls_unmeasured
  const detail = derived.derived_total_is_a_floor
    ? `${unpriced} of ${derived.calls_total} calls could not be priced, so this is a minimum, not a total.`
    : derived.calls_measured === 1
      ? 'The tokens of the one call were recalculated.'
      : `The tokens of all ${derived.calls_measured} calls were recalculated.`
  return {
    state: 'derived',
    text: derived.derived_total_is_a_floor ? `≥ ${amount}` : `≈ ${amount}`,
    title: withNote(
      'Not an amount the run recorded itself. It was recalculated later from the token counts the run recorded, ' +
        `using the price table. ${detail}`,
    ),
    isAmount: true,
  }
}

/** A single statistic inside the summary card; `null` renders as `Not recorded`. */
export function summaryStatCell(value: number | null): CostCell {
  if (value === null) {
    return {
      state: 'absent',
      text: 'Not recorded',
      title: 'No task was priced, so this cannot be computed.',
      isAmount: false,
    }
  }
  return {
    state: 'recorded',
    text: formatCostUsd(value),
    title: withNote(formatCostUsd(value)),
    isAmount: true,
  }
}

/**
 * Problem-solving cost per successful deliverable.
 *
 * Null has two causes worth telling apart: the run is not fully priced, so no
 * per-unit figure can be honest (`Unpriced`), or the run produced no successful
 * deliverable to divide by (`Not recorded`).
 */
export function perDeliverableCell(summary: CostSummary): CostCell {
  const value = summary.cost_per_successful_deliverable_usd
  if (value !== null) {
    return {
      state: 'recorded',
      text: formatCostUsd(value),
      title: withNote(`Per successful deliverable: ${formatCostUsd(value)}`),
      isAmount: true,
    }
  }
  if (summary.status !== 'complete') {
    return {
      state: 'unpriced',
      text: 'Unpriced',
      title: 'Some tasks are unpriced, so no per-deliverable cost can be computed.',
      isAmount: false,
    }
  }
  return {
    state: 'absent',
    text: 'Not recorded',
    title: 'No deliverable succeeded, so no per-deliverable cost can be computed.',
    isAmount: false,
  }
}

/**
 * Cost of failed work, honestly labelled.
 *
 * The amount on its own is ambiguous in the one direction that matters. A
 * failure that asked no model really did cost nothing, and a failure billed
 * against a model the price table has no entry for also contributes nothing.
 * Both arrive here as `0`. Which one the reader is looking at is decided by
 * how many failures could be priced, never by the amount. `unit` is what the
 * summary counts, as for `summaryTotalCell`.
 */
export function failedTaskCostCell(summary: CostSummary, unit = 'task', field?: CostField): CostCell {
  const failed = summary.failed_task_count
  // Judging: every failed task has a receipt, and none holds an amount. No judge saw them.
  if (field === 'grading_cost' && failed > 0 && summary.failed_measured_tasks === failed && !summary.failed_task_cost_usd) {
    return {
      state: 'never_ran',
      text: NEVER_RAN_LABELS[field],
      title: `No judge saw these ${unit}s, so nothing was spent on judging them.`,
      isAmount: false,
    }
  }
  if (failed > 0 && summaryKnowsNothing(summary)) {
    return {
      state: 'unpriced',
      text: 'Unpriced',
      title: `None of the failed ${unit}s (${failed}) has an amount above $0, and the run is not fully priced. The amount is unknown.`,
      isAmount: false,
    }
  }
  const amount = summary.failed_task_cost_usd
  // Absent on reports published before this count existed. There the amount is
  // trustworthy only when the whole run was priced, since a fully priced run
  // cannot contain an unpriced failure.
  const measured =
    summary.failed_measured_tasks ??
    (summary.measured_tasks === summary.receipt_tasks ? failed : 0)

  if (failed === 0 || measured === failed) {
    return {
      state: 'recorded',
      text: formatCostUsd(amount),
      title: withNote(`Failed-task cost: ${formatCostUsd(amount)}`),
      isAmount: true,
    }
  }
  if (measured === 0) {
    return {
      state: 'unpriced',
      text: 'Unpriced',
      title:
        `None of the failed ${unit}s (${failed}) could be priced. ` +
        'This is not $0; the amount is unknown.',
      isAmount: false,
    }
  }
  return {
    state: 'floor',
    text: `≥ ${formatCostUsd(amount)}`,
    title: withNote(
      `Only ${measured} of ${failed} failed ${unit}s ${measured === 1 ? 'was' : 'were'} priced, so this is a minimum, not a total.`,
    ),
    isAmount: true,
  }
}

/** Muted for state words, normal for money — a state word is not a number. */
export function costCellClass(cell: CostCell): string {
  switch (cell.state) {
    case 'recorded':
      return 'text-dash-text'
    case 'floor':
      return 'text-dash-warn'
    case 'unpriced':
      return 'text-dash-warn'
    // Deliberately not the plain text colour `recorded` gets. The figure is
    // real arithmetic but nobody's settlement, and it reads next to amounts
    // that are.
    case 'derived':
      return 'text-dash-accent'
    default:
      return 'text-dash-text-faint'
  }
}
