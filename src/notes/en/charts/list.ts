import type * as korean from '../../ko/charts/list'
import { englishCharts } from '../../charts/words'

export const charts = englishCharts<typeof korean.charts>()({
  'list-runs-in-time-order': {
    title: '{runs} experiments that ran all {tasks} tasks',
    description: 'Each row is one experiment run between {from} and {until} {year}, and the full bar is the {tasks} tasks. The bar is split by the score the model gave its own result (out of {best}) and by errors, and the thin line above it runs over the tasks we recorded as a "success" at the time.',
    alt: 'Bars for {runs} experiments, grouped by date and model, with the group that began first at the top. Before {changed}, tasks that the model itself scored below {pass} were still counted as a success; from that day on they were not. The four runs of {model} with the same setup had between {least} and {most} successes. In {september}, {septemberErrors} tasks stopped with an error.',
    caption: 'The scores are the model\'s own, not grades from a person or another model. Above and below a dashed line, "success" means different things, and the models and the way of running differ too, so the counts cannot be compared across it. Even four runs of {model} with the same setup ranged from {least} to {most}. In {azure}, which ran in Azure, a task could count as a success even after an error along the way. Of the {septemberErrors} errors in {september}, {septemberLost} were requests refused over a limit or lost connections, before the model\'s answer was complete.',
    labels: {
      high: 'Own score {pass} or more', unscored: 'Finished, not scored', stopped: 'Stopped with an error', line: 'Recorded as a "success" at the time', success: 'Success',
      changing: 'nine different\u00a0setups', four: 'same setup, four\u00a0times', two: 'same setup, twice', may: 'same settings as in {march}', july: 'in a workspace we built',
      september: 'the model runs and fixes its own\u00a0code', november: 'same way, {ranAgain} of the {firstFailed} failed tasks run\u00a0again',
      changed: '{changed}:', changedNote: 'a task the model itself scored below {pass} is no longer a success and is run again',
      later: '{september}, {november}:', laterNote: 'the model was not asked to score its own results',
      azureRule: 'a success even after an error', lost: '{septemberLost} errors came before the answer was complete', firstTry: '{firstTry} successes at first',
    },
    marks: { value: '{row}: {end} successes', name: '{day} · {model}{parts}{more}', part: ' · {state}: {count}', span: '{from} to {to}', spanInMonth: '{from} to {to}', setup: '{model}\u00a0· {what}', more: ' · {note}' },
  },
  'list-jobs-stuck': {
    title: 'How often the tasks of {jobs} occupations got stuck',
    description: 'Each row is one occupation and each square is one task; the stronger the color, the more often the task got stuck in the {spring} experiments run from {from} to {to}. Stuck means that it stopped with an error, or that the model gave its own result less than {pass} out of {best}.',
    alt: 'The tasks of {jobs} occupations as squares, {each} for each, showing how often each got stuck in {spring} experiments. Of all tasks, {never} never got stuck and {always} got stuck all {spring} times. A task that got stuck ten times or more is found in {often} occupations.',
    caption: "Of the {often} occupations with a task stuck ten times or more, {both} also have a task stuck once at most. Not all of it is the model's doing. The first square in Government is a task for administrative services managers, to find five academic papers and sum them up in a table; it got stuck all {paper} times, and each time the standard guidance our program adds to every task said not to use the internet. Of the {coders} times a software developer's task got stuck, {cut} look like our own program cutting the code short when it took it out of the model's answer. Each occupation has only {each} tasks, and the scores are the model's own, so this does not say how well AI does the work of an occupation.",
    labels: { times: 'Times stuck in {spring} experiments', five: 'Times each of its {each} tasks got stuck' },
    marks: { value: 'Stuck {text} of {runs} times', name: '{task} · {errors} {errors:error|errors}, {low} own {low:score|scores} below\u00a0{pass}' },
  },
  'list-same-tasks-stuck': {
    title: 'The same tasks got stuck again and again',
    description: 'Each row is one experiment and each place across is one task, and a colored mark is a task that stopped with an error or that the model itself scored below {pass}. The more often a task got stuck in the {spring} experiments up to {springEnd} ("spring" below), the further left it stands.',
    alt: 'A map of {runs} experiments, one row each, by {tasks} tasks, one column each. In spring, {often} tasks got stuck {ten} times or more and {never} never did. Of the {mayStuck} stuck in {may}, {mayOften} are among those {often}, and so are {julyOften} of the {julyStuck} stuck in {july}.',
    caption: 'The spring results set the order, so it is no surprise that the top {spring} rows crowd to the left; look at the four rows below them. Of the {mayStuck} tasks stuck in {may}, {mayOften} are among the {often} on the left, and so are {julyOften} of the {julyStuck} stuck in {july}. The {never} that never got stuck in spring did not get stuck in {may} or {july} either. The {septemberErrors} errors in {september} fell everywhere and hit {septemberNever} of those {never}, and in {septemberLost} of them the request was refused or the connection was lost. In {september} and {november} the model was not asked for a score, so only errors show.',
    labels: {
      often: 'Stuck ten times or more in spring', some: 'Stuck one to nine times in spring', never: 'Never stuck in spring', oftenShort: 'Stuck {ten} or more times in spring', someShort: 'Stuck {one} to {nine} times in spring', neverShort: 'Not stuck in spring',
      stopped: 'Stopped with an error', fine: 'Not stuck', finished: 'Finished, not scored', errors: 'Errors among them', unscored: 'Experiment without scores',
    },
    marks: { value: '{state}', name: '{column} · {row} · stuck {value} {value:time|times} in spring', span: '{from} to {to}', spanInMonth: '{from} to {to}', tasks: '{count} {count:task|tasks}', head: '{name} ({count}\u00a0{count:task|tasks})' },
  },
  'list-why-stopped': {
    title: 'Of {errors} errors, {ours} seem to have come from our side',
    description: 'Each square is one task that was still an error at the end, and the errors of {runs} experiments are grouped by cause. The colored rows are the {guesses} where the model guessed wrong about something inside a file, such as the name of an Excel column, and the {ours} that seem to have come from our own program, server or instructions.',
    alt: 'A picture of {errors} errors, grouped by cause. The largest group is the {guesses} where the model guessed wrong about something inside a file. Our side seems to have caused {ours}, and {unsorted} could not be sorted.',
    caption: "In the {cut} where the code was cut off, our own program seems to have cut it when it took it out of the model's answer. The confidence number is one we asked the model to write at the end of its answer, to say how sure it was; LibreOffice is a program that makes and converts documents, and MoviePy is a tool for editing video. The errors with this number and with MoviePy happened in code the model wrote, but we wrote the instructions and installed the tools, so we count them on our side. We sorted the errors ourselves by the error messages on record, and {unsorted} stay unsorted. The experiments did not all use the same model and instructions, and the picture does not say why the model gave other tasks a low score.",
    labels: { guessed: 'Something inside it, such as the name of an Excel column', ours: 'Apparently our side', rest: 'Other errors', unsorted: 'Not sorted by cause', guess: 'Wrong guess by the model', cause: 'Cause', group: 'Group', errors: 'Errors', different: 'Different tasks' },
    marks: { value: '{why}', name: '{task} · {run}, {day} · {again}', again: 'stopped {times} {times:time|times} for this reason', unsortedAgain: '{times} {times:error|errors} we could not sort' },
  },
})
