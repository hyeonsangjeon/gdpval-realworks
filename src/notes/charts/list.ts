import files from '../../generated/note-charts/list.json'
import { listCharts } from './define'

/** The charts of the list page. Where each one stands is in `at`, by the names in `LIST_PLACES`. */
export default listCharts(files, {}, {}, {})
