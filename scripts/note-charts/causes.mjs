// Why a task stopped, as one of a few codes. The text of an error never leaves
// this folder: it can hold a file name, a path or an address. Every chart that
// says why something stopped asks here, so the same error has the same cause in
// every note.
//
// The codes, and what a reader is told they mean:
//   wrong-guess    the model guessed wrong about something inside a file it was given, such as the name of an Excel column
//   code-cut       our own program cut the code short when it took it out of the model's answer
//   confidence     the number we asked for at the end of the answer got into the code
//   libreoffice    LibreOffice was not on the server
//   moviepy        the installed version of MoviePy does not have what the code asked for
//   output         the code ran, and our own program could not read what it had printed
//   memory         the machine had not enough memory
//   no-file        the answer held no code, or the code left no file
//   pages          the code's own check of the number of pages stopped it
//   decoding       a file was read as text that is none
//   refused        the service refused the request: too many in too short a time
//   connection     the connection to the model was lost before the answer was complete
//   filtered       the service's content filter stopped the task
//   too-long       the answer reached the limit on its length that we had set
//   other          none of these. A chart that names only the big causes adds `UNSORTED` up and says "not sorted".

/** In these three tasks the code ends inside a string that quotes a ``` of its own. Our program stops reading an answer at the first ```. */
const CUT_TASKS = new Set(['854f3814', '7de33b48', '4122f866'])

/** Read from the whole text, the first that matches. */
const WHOLE = [
  ['confidence', /name 'CONFIDENCE' is not defined/],
  ['libreoffice', /No such file or directory: '(?:libreoffice|soffice)'/],
  ['moviepy', /No module named 'moviepy\.editor'/],
  ['memory', /Insufficient memory|MemoryError|Unable to allocate/],
  ['no-file', /No Python code found|no deliverable files/],
  ['pages', /Page count is outside required range/],
  // Only our own subprocess_runner.py begins an error like this: the code had ended, and something of ours went wrong after it.
  ['output', /^Execution error: .*codec can't decode/],
  ['decoding', /codec can't decode/],
]
/** Read from the last line only: what the code expected inside a file and did not find there. */
const GUESS = new RegExp([
  /KeyError|StopIteration|IndexError: list index|index 0 is out of bounds|Length mismatch/,
  /(?:column|header|worksheet|sheet).*not found|(?:required|missing|expected).*columns?|missing (?:\w+ )?data for|\bno [\w -]*(?:found in|parsed from)|expected \w+ sequence .* found \[\]/,
  /(?:could not|cannot|unable to) (?:find|locate|parse)|could not convert string to float|cannot convert float NaN to integer/,
].map((part) => part.source).join('|'), 'i')

/** The line that names the error. A message can run over several lines, and only its first starts with the name. */
function lastLine(text) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  return lines.findLast((line) => /^[\w.]*(?:Error|Exception)\b/.test(line)) ?? lines.at(-1) ?? ''
}

/** The cause of one error of a run whose code our own program ran. `task` is the first eight characters of its id. Nobody can guess wrong about a file where the task came without one. */
export function causeOf(task, text, hasFile = true) {
  if (CUT_TASKS.has(task) && /unterminated/.test(text)) return 'code-cut'
  for (const [cause, pattern] of WHOLE) if (pattern.test(text)) return cause
  return hasFile && GUESS.test(lastLine(text)) ? 'wrong-guess' : 'other'
}

/** The cause of one error of September, when the model ran its own code and most errors came from the service. */
export function serviceCauseOf({ reason, message = '' }) {
  if (reason === 'rate_limit') return 'refused'
  if (reason === 'transport_error') return 'connection'
  if (reason === 'content_filter') return 'filtered'
  if (/error sending request|503 Service Unavailable/.test(message)) return 'connection'
  return /max_output_tokens/.test(message) ? 'too-long' : 'other'
}

/** The causes that are ours: our program, our server or our instructions. */
export const OUR_SIDE = ['code-cut', 'confidence', 'libreoffice', 'moviepy', 'output']
/** What a chart that names only the big causes calls "not sorted": 58 of the 242 errors of the 21 full runs with a self-check. */
export const UNSORTED = ['other', 'pages', 'decoding']
export const CAUSES = ['wrong-guess', ...OUR_SIDE, 'memory', 'no-file', 'pages', 'decoding', 'refused', 'connection', 'filtered', 'too-long', 'other']
