import files from '../../generated/note-charts/what-does-success-mean.json'
import { unitGrid } from '../../components/notes/charts/forms'
import { charts as korean } from '../ko/charts/what-does-success-mean'
import { charts as english } from '../en/charts/what-does-success-mean'
import { noteCharts, type Common } from './define'

const states = (text: Common['text']) => (['success', 'failed', 'error'] as const).map((role) => ({ role, name: text.states[role] }))

/** DEMO SET */
export default noteCharts<'what-does-success-mean'>()(files, korean, english, {
  'success-industries': {
    at: { section: 1, after: 2 },
    view: (data, words, { sector, text, taskName }) => unitGrid({ grids: data.rows.map((row) => ({ name: sector(row.key), cells: row.cells, tasks: row.tasks })), columns: 25, states: states(text), taskName, mark: words.marks, tableHead: [text.sector, ...states(text).map((state) => state.name)] }),
  },
})
