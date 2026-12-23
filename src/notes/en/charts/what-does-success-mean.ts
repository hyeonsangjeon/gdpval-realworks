import type * as korean from '../../ko/charts/what-does-success-mean'
import { englishCharts } from '../../charts/words'

/** The charts of the note on what a success means, in English: the same names and the same numbers as in the Korean. */
export const charts = englishCharts<typeof korean.charts>()({
  'success-scores-of-220': {
    title: 'Most successes scored between {from} and {to}',
    description: 'Each dot is one task, and left to right is the score the model gave its own result, out of {best}. The two dots with a ring are the spreadsheet and the presentation we opened for this note.',
    alt: 'A plot with {total} dots, one for each task of {run} from {month}, stacked by score. Of the {won} successes, {middle} scored between {from} and {to}, and {highs} scored {high} or higher. {failed} tasks scored below {pass} and failed the self-check, and {stopped} ended in an error. The spreadsheet we opened scored {workbook} and the presentation {briefing}.',
    caption: 'Of the {won} successes, {middle} scored between {from} and {to}, and only {highs} scored {high} or higher. The {stopped} tasks that ended in an error have no score, so they stand apart on the left.',
    labels: {
      run: '{run}, {total} tasks', line: '{pass} and up: "success"', axis: 'Own score, with the number of tasks below',
      won: 'Success: {won}', failed: 'Failed the self-check: {failed}', stopped: 'Error: {stopped}', workbook: 'S&P {sp} spreadsheet', briefing: 'Presentation', score: 'Score',
    },
    marks: { value: '{is}', name: '{task}', bin: '{score}', count: '{count}', scored: 'Score {score} · {state}' },
  },
  'success-44-jobs': {
    title: 'Of {tasks} tasks from {jobs} jobs, we opened two',
    description: 'Each row is one job and each cell is one task, and the number is the score the model gave its own result. A circle failed the self-check, an × ended in an error, and the two outlined cells are the tasks whose files we opened.',
    alt: 'The tasks of {jobs} jobs, five in a row, grouped by industry. Of the {tasks} tasks, {won} are a success, {failed} failed the self-check and {stopped} ended in an error. In {whole} jobs, all five are a success. The two we opened are both tasks for financial and investment analysts.',
    caption: 'In {whole} jobs, all five tasks were recorded as a "success." For software developers, three ended in an error. All three stopped because the code broke off in the middle, so it looks as if our own program cut it short when it took it out of the model\'s answer. With only five tasks per job, this is not enough to say which jobs AI does better.',
    labels: { scores: 'Scores of its five tasks' },
    marks: { value: '{is}', name: '{job}: {all}', scored: 'Score {score} · {state}', opened: 'Score {score} · {state} (we opened this one)' },
  },
  'success-two-tasks-in-22-runs': {
    title: 'In spring, the same spreadsheet was a "success" even with a low score',
    description: 'These are the {runs} experiments that had the two tasks in this note and a self-check, in order of date. (The last one had only the spreadsheet task.) Height is the score the model gave its own result, color is how the task was recorded at the time, and the shaded area is below the pass mark of {pass}.',
    alt: 'The scores of the two tasks in {runs} experiments, in order of date. In the {before} experiments before {changed}, the S&P {sp} spreadsheet was recorded as a success {won} times, and {wonLow} of those scored below {pass}. The presentation was a success all {briefings} times.',
    caption: 'Before {changed}, a task was recorded as a "success" whenever its code finished without an error and produced a file, however low the score. In the {before} experiments up to then, the S&P {sp} spreadsheet was a "success" {won} times, and in {wonLow} of those the model itself had scored it below {pass}. The model, the instructions and the place where the code ran differed from one experiment to the next, so this chart cannot tell why the scores went up and down.',
    labels: {
      workbook: 'S&P {sp} spreadsheet', briefing: 'Latin America presentation', won: 'Recorded as a "success"', failed: 'Recorded as "failed the self-check"',
      before: 'Below {pass} was still a "success"', after: 'From {changed}: "failed the self-check"',
    },
    marks: { value: '{note}', name: '{run} · {day}', both: 'Spreadsheet {workbook}, presentation {briefing}', alone: 'Spreadsheet {workbook}, no presentation task', scored: '{score} ({state})', point: '{score}', when: '{day} · {model}' },
  },
  'success-what-the-check-wrote': {
    title: 'For {unconfirmed} of the {won} successes, the model noted something unconfirmed',
    description: 'The width of a column is the number of tasks with that score, and the colored height is the share where the model noted something cut off or not confirmed. The outlined cell is this presentation, one of the {none} with no problem noted at all.',
    alt: 'The {won} successes, divided into columns by score. For {unconfirmed}, the model noted something cut off or not confirmed. For {other}, it noted other problems only, and for {none}, no problem at all. The presentation, which scored {briefing}, is one of those {none}.',
    caption: 'During the self-check, the model sees at most {characters} characters from the start of the result files. A PDF is read only up to page {pages}, and a PowerPoint file is given only by name and size. So it gave this {slides}-page presentation a {briefing} without seeing anything from page {next} on. We counted the {unconfirmed} by looking for words such as "cannot verify" and "truncated" in the model\'s notes, so the real number may differ a little.',
    labels: {
      unconfirmed: 'Something not confirmed', other: 'Other problems only', none: 'No problem noted',
      unconfirmedKey: 'Noted something cut off or not confirmed: {unconfirmed}', otherKey: 'Noted other problems only: {other}', noneKey: 'Noted no problem: {none}',
      opened: 'This presentation', openedScore: 'This presentation, score {briefing}', axis: 'Own score, with the number of tasks below', score: 'Score', share: 'Share not confirmed',
    },
    marks: { value: '{count} {count:task|tasks} ({share})', name: 'Score {column} · {state}', one: '{score}', span: '{low}–{high}' },
  },
  'success-self-score-vs-grade': {
    title: 'Results with the same self-check score got very different grades',
    description: 'Of the experiments with all {total} tasks, only {run}, from {month}, has both a self-check and a grade, so each dot is one of its tasks. The rows are the score the model gave its own result (out of {best}), and the scale below is the grade another model gave it with a rubric (out of {top}).',
    alt: 'A plot of the {graded} graded tasks, one row for each score the model gave itself. The middle grade rises from {lastMiddle} in the row of {last} to {firstMiddle} in the row of {first}, but {highBelow} of the {high} results that it scored {pass} or higher were graded below {half}.',
    caption: 'Results the model scored higher tended to get higher grades, but of the {high} it scored {pass} or higher, {highBelow} were graded below {half}, and of the {low} it scored below {pass}, {lowAbove} were graded {half} or higher. The {unread} tasks recorded as {zero} because the grading program could not pick a file to grade are set apart on the left, and the {stopped} that ended in an error and have no score are left out. A model did the grading, not a person ({judge}), but with another one ({otherJudge}) {close} of {both} grades were within {near} points. {run} was run with {model}, so these grades say nothing about the quality of {july}.',
    labels: {
      graded: '{graded} graded tasks', unread: '{unread} tasks with no file picked for grading', middle: 'Middle value (number on the right)', axis: 'Grade from another model (out of {top})',
      own: 'Self-check score', tasks: 'Graded tasks', none: 'Not graded', lowest: 'Lowest grade', highest: 'Highest grade', middleHead: 'Middle value',
    },
    marks: { value: 'Grade {value}', name: 'Self-check score {own} · {task}', row: 'Score {score}', none: 'Not graded' },
  },
  'success-missing-internet': {
    title: '{failedNoted} of the {failed} that failed were faulted for missing internet material',
    description: 'Each square is one task, and in a colored one the model noted during the self-check that material from the internet was missing or had been replaced with placeholders. The group on the left failed the self-check, and the outlined square is the S&P {sp} spreadsheet.',
    alt: 'The tasks as squares, stacked by score. The model noted missing internet material for {failedNoted} of the {failed} tasks that failed the self-check and for {wonNoted} of the {won} successes.',
    caption: 'Another {wonNoted} tasks had the same fault noted but scored {pass} or higher, so they were recorded as a "success." The notes are the model\'s own and not always right. One of the {failedNoted} that failed, a set of home flyers, came with the list of homes in an Excel file. Experiments outside the sandbox had the same notes, so the blocked internet cannot be the only reason. The {stopped} tasks that ended in an error were never self-checked and are left out.',
    labels: { noted: 'Internet material noted as missing', rest: 'No such note', failed: 'Failed', won: 'Success', score: 'Score' },
    marks: { value: '{state}', name: 'Self-check score: {grid} · {task}', below: 'Below {score}', one: '{score}', span: '{low}–{high}', part: '{noted} of {tasks}' },
  },
})
