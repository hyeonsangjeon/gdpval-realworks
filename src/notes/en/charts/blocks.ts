import type * as korean from '../../ko/charts/blocks'
import { englishCharts } from '../../charts/words'

export const charts = englishCharts<typeof korean.charts>()({
  'list-same-blocks': {
    title: 'The same blocks, stacked by experiment and by task',
    description: 'Each block is one colored mark from the chart above, and each industry has a row of its own; in the flat view, a stronger color means more blocks in that place. Stacked by experiment, every experiment has some, but stacked by task they pile up at one end.',
    alt: 'Blocks for the {stuck} times one of {tasks} tasks got stuck in {runs} experiments. Stacked by experiment, every one has some, from {fewest} to {most}. Stacked by task, {never} tasks have none, and {fifthShare}% of the blocks stand on the {fifth} tasks that got stuck most often.',
    caption: 'These are the {stuck} blocks of {runs} experiments; the ones in {september} and {november}, when the model was not asked for a score, are left out. Of the {tasks} tasks, {never} have no block at all, and the {fifth} with the most hold {fifthShare}% of the blocks. In {may} and {july}, tasks with a low score were rerun, so there are fewer blocks. The picture does not say why a task got stuck.',
    labels: {
      how: 'How to stack them', byRun: 'By experiment', byTask: 'By task', solid: 'Show in depth', turn: 'Drag sideways to turn it.', stage: 'Picture in depth. The left and right arrow keys turn it.',
      first: 'first experiment', last: 'last experiment', often: 'often got stuck', seldom: 'seldom got stuck',
      times: 'Times it got stuck', tasks: 'Tasks', none: 'none',
    },
    marks: { block: '{state}', blockName: '{task} · {run}, {day}', runCell: '{value} {value:task|tasks}', runCellName: '{column} · {row}', taskCell: '{value} of {runs} times', mostRun: '{most} tasks', every: 'all {most} times', fromBack: 'Back to front: {first} to {last}.' },
  },
})
