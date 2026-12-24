/**
 * Checked by `tsc` and part of no page: what the words of a chart may not do.
 * Every line under `@ts-expect-error` breaks one rule. Should the types ever
 * let one of them through, that comment itself becomes the error.
 */
import { englishCharts, koreanCharts } from './words'

interface Files {
  'demo-chart': { numbers: { march: string; low: number; total: number }; data: unknown; sources: string[] }
}

const good = { title: 'Won in {march}', description: 'Counted {total}.', alt: '{low} tasks', caption: 'Not a grade.' } as const
const korean = koreanCharts<Files>()({ 'demo-chart': { ...good, labels: { low: 'Too low' }, marks: { task: '{score} points' } } })
export const english = englishCharts<typeof korean>()({
  'demo-chart': {
    title: 'Successes in {march}', description: 'We counted {total}.', alt: '{low} {low:task|tasks}', caption: 'Not a grade.', labels: { low: 'Failed the self-check' }, marks: { task: '{score} points' },
  },
})

export const refused = [
  // @ts-expect-error a chart of the file has no words
  koreanCharts<Files>()({}),
  // @ts-expect-error a number is typed
  koreanCharts<Files>()({ 'demo-chart': { ...good, title: 'Won 211 in {march}' } }),
  // @ts-expect-error the file has no number called {errors}
  koreanCharts<Files>()({ 'demo-chart': { ...good, alt: '{errors} errors' } }),
  // @ts-expect-error a number is typed in the text of a mark
  koreanCharts<Files>()({ 'demo-chart': { ...good, marks: { task: '{score} of 10' } } }),
  // @ts-expect-error the caption is missing
  koreanCharts<Files>()({ 'demo-chart': { title: '', description: '', alt: '' } }),
  // @ts-expect-error the English leaves a label out
  englishCharts<typeof korean>()({ 'demo-chart': { title: '{march}', description: '{total}', alt: '{low}', caption: '', labels: {}, marks: { task: '{score}' } } }),
  // @ts-expect-error the English names another number than the Korean
  englishCharts<typeof korean>()({ 'demo-chart': { title: '{march}', description: '{low}', alt: '{low}', caption: '', labels: { low: '' }, marks: { task: '{score}' } } }),
  // @ts-expect-error the English says one number more than the Korean
  englishCharts<typeof korean>()({ 'demo-chart': { title: '{march}', description: '{total}', alt: '{low} of {total}', caption: '', labels: { low: '' }, marks: { task: '{score}' } } }),
  // @ts-expect-error the English has the word for a number, but not the number
  englishCharts<typeof korean>()({ 'demo-chart': { title: '{march}', description: '{total}', alt: 'Some {low:task|tasks}', caption: '', labels: { low: '' }, marks: { task: '{score}' } } }),
  // @ts-expect-error the English has the word for a number the Korean does not name
  englishCharts<typeof korean>()({ 'demo-chart': { title: '{march}', description: '{total}', alt: '{low} {total:task|tasks}', caption: '', labels: { low: '' }, marks: { task: '{score}' } } }),
  // @ts-expect-error the English types a number
  englishCharts<typeof korean>()({ 'demo-chart': { title: '{march}', description: '{total}', alt: '{low}', caption: 'Of 220.', labels: { low: '' }, marks: { task: '{score}' } } }),
]
