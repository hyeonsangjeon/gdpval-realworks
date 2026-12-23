import type * as korean from '../../ko/charts/honest-pipeline-lower-score'
import { englishCharts } from '../../charts/words'

/** The English of the charts in this note: the same charts and the same `{slots}` as in ../../ko/charts/honest-pipeline-lower-score.ts. */
export const charts = englishCharts<typeof korean.charts>()({
  'integrity-score-dots': {
    title: "Of {march}'s {low} scores below {pass}, {near} missed the pass mark by just {by} point",
    description: 'Each dot is one task, and the numbers in the middle are the scores the model gave its own results (out of {best}). {march} is above them and {may} below, and the dots to the left of the dashed line missed the pass mark of {pass}.',
    alt: 'Dots stacked over each self-check score, one for each task. In {march}, {low} tasks scored below {pass}, and {near} of them scored {nearScore}. In {may}, {lowMay} tasks scored below {pass}. {errors} tasks in {march} and {errorsMay} in {may} ended in an error.',
    caption: "These are the model's own scores. A task that ended in an error has no result, so it has no score either. In {may}, tasks below {pass} were rerun, and the report keeps only the last score. So the drop from {low} to {lowMay} scores below {pass} does not mean that the model got better.",
    labels: { march: '{march}', may: '{may}', below: 'Below {pass}: {low}', belowMay: 'Below {pass}: {lowMay}', line: 'Pass mark {pass}', score: 'Score' },
    marks: { value: '{series}: {score}', name: '{other}: {otherScore} · {task}', score: 'Score {score}' },
  },

  'integrity-low-scores-march-to-may': {
    title: 'Most tasks that scored {nearScore} in {march} got over the pass mark in {may}',
    description: 'These are only the {tasks} tasks that scored below {pass} in {march} or in {may}. Each line is one task, from its {march} score on the left to its {may} score on the right.',
    alt: 'Lines from the {march} score to the {may} score of {tasks} tasks. Of the {near} tasks that scored {nearScore} in {march}, {nearPassed} got {pass} or more in {may}. Of the {lower} that scored {lowerScore} or less, only {lowerPassed} did.',
    caption: 'Of the {near} tasks that scored {nearScore} in {march}, {nearPassed} got {pass} or more in {may}; of the {lower} that scored {lowerScore} or less, only {lowerPassed} did. In {may}, a task below {pass} was rerun up to three times. We cannot tell whether a score rose because the program was fixed, because the task got more tries, or by chance. In {again}, run once more in {march} with nothing fixed, {againPassed} of the same {near} also got {pass} or more. The {others} tasks that are not shown scored {pass} or more or ended in an error, in {march} and in {may} alike.',
    labels: { march: '{march}', may: '{may}', line: 'Pass mark {pass}', passed: '{pass} or more in {may}', below: 'Below {pass} in {may}', error: 'An error in {may}' },
    marks: { value: '{from} → {to}', name: '{task}', score: 'Score {score}' },
  },

  'integrity-four-ways-to-count': {
    title: 'Depending on how you count, there are {fewer} fewer successes or {more} more',
    description: 'We counted the same {tasks} tasks in four ways. The hollow circle is {march} and the filled one is {may}; pick a way of counting, and only the tasks it counts as a success stay in full color in the squares below.',
    alt: 'The successes of {march} and {may}, counted in four ways. As recorded in the reports there are {marchRecorded} and {mayRecorded}. If every task without an error is a success, {marchNoError} and {mayNoError}. If only scores of {pass} or more count, {marchPassMark} and {mayPassMark}. If only the first try counts, {marchFirstTry} and {mayFirstTry}.',
    caption: 'Only the last way gives both months the same rule and the same number of chances. If we leave out the reruns and count only the first try, {march} has {marchFirstTry} and {may} has {mayFirstTry}, almost the same. Still, each of these is a single run, and whether a task passed was decided by the score the model gave its own result. We told the first tries apart by the rerun marks and the order of the tasks in the reports.',
    labels: {
      how: 'Way of counting', pickRecorded: 'As recorded', pickNoError: "{march}'s rule", pickPassMark: "{may}'s rule", pickFirstTry: "{may}'s rule, first try only",
      recorded: 'As recorded in the reports', noError: "{march}'s rule for both: no error", passMark: "{may}'s rule for both: {pass} or higher", firstTry: "{may}'s rule for both, first try only",
      march: '{march}', may: '{may}', atOnce: 'Passed on the first try', later: 'Passed after a rerun', below: 'Below {pass}', difference: 'Difference', rows: 'Way of counting, outcome of a task',
    },
    marks: { rowValue: '{from} → {to}', rowName: '{row} ({difference})', value: '{block}: {group}', name: '{other}: {otherGroup} · {task}', counted: '{count} successes', picked: '{row} (your choice)' },
  },

  'integrity-same-run-again': {
    title: 'Run again the same way, {switched} tasks came out differently',
    description: 'The bands follow all {tasks} tasks through three experiments, by whether they passed on the first try. The one in the middle is {again}, run on {againDay} under the same conditions as {first}.',
    alt: 'Bands that follow the tasks that passed on the first try, and those that did not, through three experiments. {firstPassed} passed on {firstDay}, {againPassed} on {againDay} and {laterPassed} on {laterDay}. {always} tasks passed all three times and {never} never did. From each experiment to the next, {switched} tasks changed sides.',
    caption: 'The totals are close ({firstPassed}, {againPassed} and {laterPassed}), but only {always} tasks passed all three times. Between the two {march} experiments, four days apart, {switched} tasks passed in one and not in the other, and between {againDay} and {may} it was {switched} again. A pass means that the task ended without an error and the model gave its own result {pass} or more. The settings file of {again} says "medium" for the reasoning effort, but that value did not reach the model either, so the conditions we know of are the same as in {first}. The exact model version at each time is not on record.',
    labels: {
      firstDay: '{firstDay}', againDay: '{againDay}', laterDay: '{laterDay}', first: '{first}', again: '{again}', later: '{later}', passed: 'Passed on first try', missed: 'Did not pass',
      always: '{always} passed all three times', never: '{never} never passed', stepAgain: 'Four days later, same conditions: {switched} changed', stepLater: '{may}, fixed program: {switched} changed',
      changed: 'Changed from one experiment to the next', unchanged: 'Unchanged in that step, changed in the other',
    },
    marks: { value: '{count} tasks', name: '{columns}' },
  },

  'integrity-every-earlier-run': {
    title: "By {may}'s rule, {runs} earlier experiments each lose {least} or more successes",
    description: 'These are the {runs} experiments that ran all {tasks} tasks before {ruleChanged}. The hollow circle is the number of tasks recorded as a "success" at the time, and the filled one is how many of those the model itself scored {pass} or more.',
    alt: 'The number of tasks recorded as a "success" in each of {runs} experiments, joined to how many of them scored {pass} or more. The experiment that loses the fewest loses {least}, and the one that loses the most loses {most}.',
    caption: "Of the {recorded} successes, {low} ({share}%) scored below {pass}. Under {may}'s rule we would have rerun those tasks, so this does not mean that the number of successes would have dropped by this much. The experiments differ in the model, the instructions or the way they were run, so a higher number does not mean a better experiment.",
    labels: { recorded: 'Recorded as a "success"', high: 'Of those, {pass} or more', difference: 'Difference', lost: 'Below {pass}', axis: 'Tasks (experiments in order of date)' },
    marks: { value: '{from} → {to} ({difference})', name: '{row}, {note}' },
  },
})
