/**
 * Checked by `tsc` and part of no page: what a chart has to say about itself.
 * Every line under `@ts-expect-error` leaves something out or gets it wrong.
 */
import type { ChartView } from '../../components/notes/charts/view'
import { listCharts, noteCharts } from './define'

const files = { 'demo-chart': { numbers: { low: 6 }, data: { rows: [[1, 2]] }, sources: ['tasks'] } }
const words = { 'demo-chart': { title: '', description: '', alt: '', caption: '', labels: { low: '' } } }
const drawn: ChartView = { table: { head: [], rows: [] }, layout: () => ({ height: 1, marks: [], draw: () => null }) }
const view = () => drawn
const note = noteCharts<'360-minute-experiment'>()

export const good = [
  note(files, words, words, { 'demo-chart': { at: { section: 4, after: 1 }, view: (data, { labels }, { states }, choice) => ({ ...drawn, alt: `${labels.low}${states('failed')[0].role}${data.rows[0][0] + choice}` }) } }),
  note(files, words, words, { 'demo-chart': { at: { section: 1, after: 1 }, control: (_data, { labels }) => ({ kind: 'pick', name: labels.low, options: [labels.low] }), view } }),
  listCharts(files, words, words, { 'demo-chart': { at: ['before-questions', 'timeline'], view } }),
  note({}, {}, {}, {}),
]

export const refused = [
  // @ts-expect-error a chart of the file is not drawn
  note(files, words, words, {}),
  // @ts-expect-error it hangs nowhere
  note(files, words, words, { 'demo-chart': { view } }),
  // @ts-expect-error the note has no section 5
  note(files, words, words, { 'demo-chart': { at: { section: 5, after: 1 }, view } }),
  // @ts-expect-error the list page has no such place
  listCharts(files, words, words, { 'demo-chart': { at: 'top', view } }),
  // @ts-expect-error the words have no label of this name
  note(files, words, words, { 'demo-chart': { at: { section: 1, after: 1 }, view: (_data, { labels }) => ({ ...drawn, alt: labels.high }) } }),
  // @ts-expect-error a scale needs a way back to where it stood
  note(files, words, words, { 'demo-chart': { at: { section: 1, after: 1 }, control: () => ({ kind: 'slide', name: '', from: 1, to: 9, start: 5, says: String }), view } }),
  // @ts-expect-error the English is missing
  note(files, words, {}, { 'demo-chart': { at: { section: 1, after: 1 }, view } }),
]
