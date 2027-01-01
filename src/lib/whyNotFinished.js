/**
 * Why a task ended without an answer: the word that a run left, and how the site
 * says it. The page of the errors (through scripts/aggregate-errors.mjs) and the
 * page of a run both read this one table, so that they use the same words.
 */

const NO_FILE = 'no usable file'
const NO_START = 'the Codex tool did not start'
const SETUP = 'stopped by a check of the setup'
const STOPPED = 'the Codex tool stopped with an error'
const SPENT = 'our spending limit was reached'
const UNREAD = "the program's output could not be read"
/**
 * The reasons as the page draws them, with every word that a record may hold and
 * how the page says it. All errors of the program are one reason: the name of a
 * Python error does not say what went wrong (a missing column can be a KeyError or
 * a ValueError), so the page shows that name and draws no conclusion from it.
 */
export const REASONS = [
  { id: 'requests', name: 'Too many requests', words: { rate_limit: 'too many requests', rate_limited: 'too many requests' } },
  { id: 'connection', name: 'The connection broke or the server was busy', words: { connection: 'the connection broke', transport_error: 'the connection broke', server_503: 'the server was busy', infrastructure: 'a fault of the service', azure_timeout: 'the service was too slow' } },
  { id: 'filter', name: 'Stopped by the content filter', words: { content_filter: 'the content filter', content_filtered: 'the content filter' } },
  { id: 'limit', name: 'Hit a limit of time, length or memory', words: { turn_timeout: 'more than our 30 minutes', timeout: 'a time limit', task_deadline_exhausted: 'a time limit', time_budget_observation_deadline_exhausted: 'a time limit', output_limit: "the model's own limit of length", out_of_memory: 'not enough memory', _ArrayMemoryError: 'not enough memory', MemoryError: 'not enough memory' } },
  { id: 'unreadable', name: 'Python could not read the program', words: { SyntaxError: 'SyntaxError', IndentationError: 'IndentationError', syntax_error: 'SyntaxError' } },
  { id: 'program', name: 'The program stopped with an error', words: { schema_error: 'KeyError', api_compatibility: 'AttributeError', file_not_found: 'FileNotFoundError', import_error: 'ImportError', type_error: 'TypeError', value_error: 'ValueError', permission_error: 'PermissionError', StopIteration: 'StopIteration', execution_error: 'an error without a name' } },
  { id: 'other', name: 'Something else', words: {
    no_file: NO_FILE, model_other: NO_FILE, no_deliverable: NO_FILE, deliverable_contract: NO_FILE, output_verification: NO_FILE, output_validation: NO_FILE, artifact_verification_failed: NO_FILE, artifact_finalization_failed: NO_FILE,
    no_program: 'no program in the reply', no_code: 'no program in the reply', invalid_content: 'invalid content', binary_decode_error: UNREAD,
    turn_failed: STOPPED, unclassified_failure: STOPPED, runtime_unavailable: NO_START, runtime_start_failed: NO_START, session_start_failed: NO_START, turn_start_failed: NO_START,
    backend_unavailable: 'the program could not be started', workspace_error: 'the work folder could not be made', reference_error: "the task's files could not be copied", task_attempt_budget_exhausted: 'no more tries were allowed',
    model_mismatch: SETUP, task_deadline_state_refused: SETUP, time_budget_observation_admission_refused: SETUP, time_budget_observation_cleanup_unconfirmed: SETUP, execution_environment_refused: SETUP, execution_environment_changed: SETUP,
    sol_batch_context_window_mismatch: SETUP, sol_batch_gate_unverified: SETUP, sol_batch_listening_note_missing: SETUP, sol_gate: SETUP, usd_ceiling_reached: SPENT, usd_gate: SPENT,
  } },
  { id: 'none', name: 'No reason recorded', words: { none: 'no reason recorded' } },
]
/** The reasons that an error of the program itself has. */
const PROGRAM = ['unreadable', 'program']
const PLACE = new Map(REASONS.flatMap(({ words }, reason) => Object.entries(words).map(([word, said]) => [word, { reason, said }])))

/** The name of the error in a line of a Python traceback. The library stays in front of a name that is only "error". */
const nameIn = (line) => line.match(/^(?:[a-z_]\w*\.)*([A-Za-z_]\w*(?:Error|Exception)|StopIteration)(?::|$)/)?.[1] ?? line.match(/^([a-z_]\w*\.error)(?::|$)/)?.[1]

/** The name of the last error in what a program said. */
const lastError = (error) => error.split('\n').reverse().map((line) => nameIn(line.trim())).find(Boolean) ?? null

/** The word for how a task ended, out of what the run left: the name in the text of the error, a category, or only the type. */
export function wordOf({ error: text, error_category: category, error_type: type }) {
  const error = text ?? ''
  if (error.startsWith('memory_error:')) return 'out_of_memory'
  if (error.startsWith('needs_files=True but no deliverable')) return 'no_file'
  if (error.startsWith('No Python code found')) return 'no_program'
  // Not an error of the program: our runner could not read as text what the program had printed.
  if (error.startsWith("Execution error: 'utf-8' codec can't decode")) return 'binary_decode_error'
  const last = lastError(error)
  // The category of a runner says less than the name of an error in the program, but more where it names another reason.
  const known = PLACE.get(category)
  if (last && (!known || PROGRAM.includes(REASONS[known.reason].id) || category === 'binary_decode_error')) return last
  if (category) return category
  return error.trim() ? 'execution_error' : (type && type !== 'TaskExecutionError' ? type : 'none')
}

/** The name of an error in a program. It needs no plain name, because the page shows it as it is. A sentence that only ends like one is no name. */
const ERROR = /^[\w.]*(Error|Exception|\.error)$/
/** Is this a word that nobody has given a place and a plain name in this table yet? */
export const isNewWord = (word) => !PLACE.has(word) && !ERROR.test(word)

/** Where a word belongs and how the page says it. The runs may write a word that is new: it is shown as it is, unless it is a text and not a name. */
export function placeOf(word) {
  const known = PLACE.get(word)
  if (known) return known
  if (ERROR.test(word)) return { reason: REASONS.findIndex(({ id }) => id === 'program'), said: word }
  return { reason: REASONS.findIndex(({ id }) => id === 'other'), said: /^[\w.-]{1,40}$/.test(word) ? word.replace(/_/g, ' ') : 'a reason without a short name' }
}

/** The word that the run itself wrote down for a task, letter by letter, or null: its category, the name of its last error, or the type of the error. */
export function recordedWord({ error: text, error_category: category, error_type: type }) {
  const error = text ?? ''
  if (category) return category
  if (error.startsWith('memory_error:')) return 'memory_error'
  return lastError(error) ?? (!error.trim() && type && type !== 'TaskExecutionError' ? type : null)
}

/** The reason of a task by its record alone: the name of the reason, and the same in more detail. */
export function reasonFor(record) {
  const { reason, said } = placeOf(wordOf(record))
  return { name: REASONS[reason].name, said }
}
