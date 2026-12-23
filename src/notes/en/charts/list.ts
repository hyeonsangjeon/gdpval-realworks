import type * as korean from '../../ko/charts/list'
import { englishCharts } from '../../charts/words'

export const charts = englishCharts<typeof korean.charts>()({
  'list-every-task': {
    title: 'Whatever we changed, much the same tasks went wrong',
    description: 'Each block is one task that went wrong in one experiment. The same blocks can be stacked by experiment or by task.',
    alt: 'Blocks for the {trouble} times one of {tasks} tasks went wrong in {runs} experiments. Stacked by experiment, every one has some, from {fewest} to {most}. Stacked by task, {never} tasks have none, and {fifthShare}% of the blocks stand on the {fifth} tasks that went wrong most often.',
    caption: 'A task went wrong if its code stopped on an error, or if the model gave its own result fewer than {pass} points. This is not a separate grade. Only what was still wrong after the reruns is counted. The experiments differ in model and instructions, and the last two also reran tasks with a low score, so they have fewer blocks. Two experiments without such scores are left out.',
    labels: {
      byRun: 'By experiment', byTask: 'By task', solid: 'Show in depth', turn: 'Drag sideways to turn it.',
      low: 'Below {pass} points', error: 'Stopped on an error', first: 'first experiment', last: 'last experiment', often: 'often went wrong', seldom: 'seldom went wrong',
      run: 'Experiment', day: 'Date', model: 'Model', sum: 'Total', times: 'Times it went wrong', tasks: 'Tasks', none: 'none', industry: 'Industry',
    },
    marks: { block: '{state}', blockName: '{task} · {run}, {day}', runCell: '{value} tasks', runCellName: '{run} · {sector}', taskCell: '{value} of {runs} times', taskCellName: '{task}', mostRun: '{most} tasks', every: 'all {most} times' },
  },
})
