// What the node test of the charts looks at: the charts as the page gets them, and a way to draw one without a browser.
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server.browser'

export { chartSets } from '../../../src/notes/charts'
export { everyTask } from '../../../src/notes/charts/list'
export { noteText } from '../../../src/notes/text'
export const draw = (drawing: ReactNode) => renderToStaticMarkup(<svg>{drawing}</svg>)
