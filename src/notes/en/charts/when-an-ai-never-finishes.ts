import type * as korean from '../../ko/charts/when-an-ai-never-finishes'
import { englishCharts } from '../../charts/words'

/** Short names for the computer tasks, by the codes of the build. */
const tasks = {
  cancel: 'Function that cleans up when canceled', archive: 'Open a password-protected archive', 'dna-pieces': 'Plan for joining DNA pieces', climate: 'Update old climate analysis code', cells: 'Outline cells in a photo', processes: 'Split a calculation over processes', binary: 'Read values from a program file',
  invoices: 'Sort invoices, pull out amounts', printer: 'Read {three}D printer commands', windows: 'Boot an old Windows', store: 'Server that stores values', logs: 'Count log messages by date', batches: 'Pack requests into batches', network: 'Recover a network by asking it',
  certificate: 'Make a test certificate', typeset: 'Typeset without overfull lines', proof: 'Complete a proof about addition', spectrum: 'Fit peaks in a spectrum', database: 'Build a database from source', secret: 'Find the secret in a program',
  hurdles: 'Takeoff and landing in a hurdles video', chess: 'Best chess move from a picture', interpreter: 'Interpreter that can run itself', graphics: 'Build an old {three}D graphics program', 'dna-change': 'Plan for changing DNA', 'cipher-key': 'Recover the key of a cipher',
  cipher: 'Break an old cipher', simulation: 'Speed up a physics simulation', gates: 'Calculate with logic gates', battles: 'Program that beats five others', emulator: 'Emulator that runs an old game', 'two-languages': 'One file that works in two languages', statistics: 'Move a statistics script to Python',
} as const
/** With which shortening program a run was made. */
const ways = { none: 'nothing shortened', squeez: 'squeez', headroom: 'Headroom', llmlingua: 'LLMLingua-{two}' } as const
const grades = { passed: 'Passed', failed: 'Did not pass', open: 'Never graded' } as const

export const charts = englishCharts<typeof korean.charts>()({
  'agent-same-task-other-runs': {
    title: 'Runs without a grade cost more than the graded ones in all {both} tasks',
    description: 'These are the {tasks} tasks in which a run was never graded and its cost is public; {both} of them have graded runs as well. Each dot is one run with a public cost, and the hollow dots are the runs without a grade.',
    alt: 'Dots for the cost of {runs} runs of {tasks} tasks. In the {both} tasks with both kinds of runs, every run without a grade lies to the right of every graded one. The runs without a grade cost from ${least} to ${most}.',
    caption: 'The {open} runs without a grade were stopped by us after about ten hours or cut off for technical reasons. We repeated {again} of those cut off; each had already cost {low} to {high} times as much as the run that replaced it. The reason may be that the longer a run goes on, the more time there is for something to fail. At least {missing} more runs were cut off, but their cost is not public, so they are missing here.',
    labels: {
      ...grades,
      cipher: 'Break a cipher', simulation: 'Simulation', chess: 'Chess move', interpreter: 'Interpreter', graphics: '{three}D program', hurdles: 'Hurdles video', aloneRow: '{alone} other tasks',
      gates: 'Calculate with logic gates', battles: 'Program that beats five others', emulator: 'Emulator that runs an old game', 'two-languages': 'One file that works in two languages', statistics: 'Move a statistics script to Python',
      'we-stopped-it': 'we stopped it after about ten hours', 'one-answer': 'it kept waiting for one answer', 'stopped-waiting': 'our program stopped waiting for the answer', 'switched-off': 'the machine was switched off', 'service-error': 'service error',
      axis: 'Cost of one run (four times as high from line to line)', task: 'Task',
    },
    marks: { and: '{list} · {one}', dollars: '${usd}', value: '{value}', name: '{task} · {end}', calls: '{text} · {calls} {calls:call|calls}', why: '{text} ({why})' },
  },
  'agent-one-run-call-by-call': {
    title: 'With each new call we pay again for everything sent before',
    description: '{questions} real questions, worked through step by step. Each bar is one call to the model, and its length is what that call costs if the job is done {per} times.',
    alt: 'Bars for each call the model needed for {questions} questions: {callsA}, {callsB}, {callsC} and {callsD} calls. Done {per} times, the questions cost ${costA}, ${costB}, ${costC} and ${costD}. From the second call on, the largest part of each bar is for reading text that had been sent before.',
    caption: 'None of these questions is longer than {words} words, but the instructions and the descriptions of the tools are sent along with them, so even the first call reads {low} to {high} tokens. Reading text that had been sent before makes up {inFive}% of the cost in the question that took {five} calls, and {inAll}% in the whole test. The bar at the bottom is short because after {rounds} rounds with a tool we asked for the answer without the descriptions.',
    labels: {
      done: 'Just say "done"', percentage: '{percent}% of {sum}', revenue: 'Look up the revenue of two companies and add it up', headcount: 'Look up a headcount and cut it by {cut}%',
      answer: 'Answers', calculator: 'Asks the calculator', both: 'Looks up both at once', adds: 'Adds with the calculator', nothing: 'Searches, finds nothing', found: 'Other words, finds it', refused: 'Calculator refuses', again: 'Calculates again',
      before: 'Text sent before', first: 'Text read for the first time', written: 'Text written by the model', cost: 'Cost of {per} runs', call: 'Call to the model', sum: 'Total',
    },
    marks: { first: '{question}: {call}', dollars: '${usd}', heading: '${usd} in all', value: '{end}', name: '{row}: {before} tokens sent before, {fresh} read for the first time, {written} written' },
  },
  'agent-360-runs': {
    title: 'The question set the cost far more than the thinking setting did',
    description: 'Each square is one run. The rows are {older} and the five thinking settings of {model}, and the columns are {questions} questions, {tries} runs each, grouped by the kind of question.',
    alt: 'A map of {runs} runs: {questions} questions at {setups} settings, {tries} times each. In every row the step of the cost changes at the same places, and it depends on the setting only in the {several} questions that need several steps. The {missed} runs that did not pass belong to {hard} questions.',
    caption: 'The cheapest step holds exactly the {once} runs that called the model once, and the next one exactly the {twice} that called it twice. Among the {counted} runs of {model}, the number of calls explains {byCalls}% of the differences in cost, and the thinking setting (reasoning effort) {bySetup}%. On the {several} questions that need several steps, "xhigh" cost {moreSeveral}% more than "none," and on the other {others} it cost {moreOthers}% more. The empty square is a run whose request was refused, so no usage was recorded; it is one of the {missed} that did not pass.',
    labels: {
      noTool: 'No tool needed', oneTool: 'One tool, used once', several: 'Several steps',
      older: '{older}', none: 'none', low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh',
      stepA: 'under ${stepA}', stepB: 'under ${stepB}', stepC: 'under ${stepC}', stepD: 'under ${stepD}', stepE: 'under ${stepE}', stepF: '${stepE} or more',
      missed: 'Did not pass', empty: 'No usage on record', legend: 'Cost of {per} runs', setup: 'Setting', passed: 'Passed', average: 'Average ({per} runs)', greeting: 'Greeting', headcount: 'Headcount',
      q1: 'One-sentence greeting', q2: 'Answer with one word', q3: '{one} plus {one}', q4: 'Repeat a line as given', q5: 'Just say "done"', q6: 'Capital of France', q7: '{percent}% of {sum}', q8: '{left} × {right}', q9: 'Divide and round', q10: 'Square root of {root}',
      q11: 'City population', q12: 'Year a foundation began', q13: 'Team mascot color', q14: 'Headquarters city', q15: '{people}% of a population', q16: 'Age of a foundation', q17: 'Revenue of two companies', q18: 'Headcount after a {cut}% cut', q19: 'Company age squared', q20: 'Ratio of two populations',
    },
    marks: { column: '{question} (run {attempt})', cell: '${usd}, {calls} {calls:call|calls}, {points} of {most} points', emptyCell: 'No usage on record, {points} of {most} points', dollars: '${usd}', of: '{passed} of {all}', value: '{value}', name: '{column}, {row}' },
  },
  'agent-one-question': {
    title: 'All {begun} runs began with the same search, and it found nothing',
    description: 'The paths of {runs} runs of one question: look up the headcount of a made-up company and work out how many people are left after a {cut}% cut. Each line is one run, moving one step at a time from left to right.',
    alt: 'Lines for the paths of {runs} runs of one question. {stopped} was refused before it started, and the first search of the other {begun} found nothing. The second search found the number in {found} runs, and in {refused} of these the calculator refused once. In the end {passed} runs passed.',
    caption: 'The model searched for "number of employees at …", but the stored title was "employees at …". Of the {found} runs that found it with other words, {refused} then tried to round the result down with a function the calculator does not have, and were refused. So {needed} calls became {took}. The most expensive run spent {thinking} tokens on thinking first, and then searched for the very same words.',
    labels: {
      first: 'First search', second: 'Second search', calculator: 'Calculator', mark: 'Result', nothing: 'Nothing found', stopped: 'Refused at the start', found: 'Found', nothingAgain: 'Nothing again', never: 'Never ran',
      refused: 'Refused once', atOnce: 'Worked at once', noNumber: 'No number', passed: 'Passed', half: 'Right, half credit', missed: 'Did not pass', run: 'Run', older: '{older}',
    },
    marks: { run: '{setup}, run {attempt}', value: '{task}', name: '{through}' },
  },
  'agent-text-removed': {
    title: 'Costs went up and down, however much text was removed',
    description: 'Each dot is one run, placed by its cost against the run of the same task without a shortening program. From one vertical line to the next the cost doubles.',
    alt: 'Dots for {runs} runs with a shortening program, by their cost against the run of the same task without one. Of the {untouched} in which nothing was removed, {cheaper} cost less and {dearer} more, and the farthest dot is at {most} times. The {shortened} runs in which text was removed also lie on both sides of the line for the same cost.',
    caption: 'In the {untouched} runs of the top row a program was switched on but removed nothing. In the other {shortened} runs the pieces the programs worked on shrank by {cut}%, but that is {all}% of all the text those runs would have read, worth {cents} cents at full price for all of them together. Each task was run only once each way, so we cannot tell how much of a gap came from the shortening.',
    labels: {
      ...tasks, ...ways, rowA: 'Nothing was removed', rowB: 'Less than {under}% was removed', rowC: '{low} to {high}% was removed', lessA: '{lessA} cost less', moreA: '{moreA} cost more', lessB: '{lessB} cost less', moreB: '{moreB} cost more', lessC: '{lessC} cost less', moreC: '{moreC} cost more',
      same: 'Same cost', middle: 'Middle value', axis: 'Cost against the run without a shortening program', highest: 'Read {three}D printer commands, {most} times', touched: 'Text the program removed', cheaper: 'Cost less', dearer: 'Cost more',
    },
    marks: { times: '{times} times', part: '{whole}/{part}', half: 'half', value: '{value}', name: '{task} · {way}: ${before} → ${cost}, {callsBefore} {callsBefore:call|calls} → {calls}' },
  },
  'agent-what-the-money-bought': {
    title: 'The longer a run went on, the more of its money went into reading',
    description: 'All {runs} runs on record of the {tasks} tasks in which a run never finished, ordered by how often they called the model. Each bar is the money of one run taken as {hundred}%, divided by what it paid for.',
    alt: 'Bars that divide the cost of {runs} runs into text read at full price, text read again at a discount, and text the model wrote. The written part is {fewestShare}% in the run with {fewest} calls and {mostShare}% in the run with {most}.',
    caption: 'The {open} runs that never finished cost ${usd}, and {reading}% of that was for reading text. On average a call read {tokens} tokens and wrote {written}. Of the text they read, {old}% was charged at only {tenth}% of the full price, which came to {oldCost}% of the cost. The rest was charged in full and came to {restCost}%, and most of it had been sent before as well, because the discount does not always come. All {passed} runs that passed had a shortening program switched on, but so did the one that made {most} calls and never finished, so we cannot say that the programs made the difference.',
    labels: {
      ...ways, ...grades, cipher: 'Cipher', simulation: 'Simulation', gates: 'Logic gates', battles: 'Battle program',
      graded: 'Runs that were graded', unfinished: 'Runs that never finished', full: 'Text read at full price', again: 'Text read again at a discount', written: 'Text written by the model', cost: 'Cost of one run', run: 'Run', end: 'Result',
    },
    marks: { row: '{task}, {calls} calls', dollars: '${usd}', value: '{end}', name: '{row} · {grade} · {way}: reading at full price {full}%, reading again {again}%, writing {written}%' },
  },
  'agent-where-to-stop': {
    title: 'The {cut} runs past {limit} calls took {money}% of the money, and only one passed',
    description: 'Each dot is one run: the further right, the more calls to the model (four times as many from mark to mark), and the higher, the more it cost (five times). The dashed line is where to stop, and you can move it.',
    alt: '{runs} runs by the number of calls to the model and by cost. The more calls, the more expensive the run. Right of the dashed line at {limit} calls there are {cut} runs, and {money}% of the money went into them.',
    caption: 'Of the {passes} runs that passed, {quick} took {early} calls or fewer. A limit of {limit} would have stopped all {open} runs that never finished, but also one run that passed after {last}. The calls before the limit would still have been paid for, so the money of the runs that are cut off is not all money saved. We have only drawn a line over results we already had, not run the tasks under this rule. The number of calls of {unknown} more runs is not public, so they are missing here, and the {money}% is a share of the ${all} that the {runs} runs shown here cost.',
    labels: { ...tasks, ...grades, limit: 'How many calls should a run be allowed?', back: 'Back to our limit', x: 'Calls to the model', y: 'Cost of one run (US dollars)', result: 'Result', all: 'All runs', cut: 'Runs cut off', paid: 'What these cost', line: 'Where to stop' },
    marks: {
      says: 'Stopping at {limit} calls cuts off {cut} {cut:run|runs}: {passed} passed, {failed} did not, {none} had no grade. They cost ${usd}.', dollars: '${usd}', value: '${usd}, {x} {x:call|calls}', name: '{task} · {end}',
      alt: '{runs} runs by the number of calls to the model and by cost. With the limit at {limit} calls, {cut} {cut:run is|runs are} cut off: {passed} that passed, {failed} that did not and {none} without a grade. Together they cost ${usd}.',
    },
  },
})
