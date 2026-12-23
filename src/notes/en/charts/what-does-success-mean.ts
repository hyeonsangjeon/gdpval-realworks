import type * as korean from '../../ko/charts/what-does-success-mean'
import { englishCharts } from '../../charts/words'

/** DEMO WORDS */
export const charts = englishCharts<typeof korean.charts>()({
  'success-industries': {
    title: 'Which tasks failed in each industry',
    description: 'Each row is one industry, and each square is one task.',
    alt: 'The {total} tasks of {run}, laid out by industry. {failed} failed the self-check.',
    caption: 'The self-check is the score the model gives its own result.',
    marks: { value: '{state}', name: '{task}' },
  },
})
