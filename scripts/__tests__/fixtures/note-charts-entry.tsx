// What the node test of the charts looks at: the charts as the page gets them, and a way to draw one without a browser.
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server.browser'
import { notePages } from '../../../src/notes/pages'

export { sameBlocks } from '../../../src/notes/charts/blocks'
export { LIST_PLACES, commonOf } from '../../../src/notes/charts/define'
export { default as listCharts } from '../../../src/notes/charts/list'
export { chartText } from '../../../src/notes/charts/text'
export { fill, show } from '../../../src/notes/charts/words'
export { bandNames } from '../../../src/components/notes/charts/forms/parts'
export { HEADLINE_GRADES, SECOND_GRADES } from '../../../src/components/notes/charts/NoteChart'
export { change, say, written } from '../../../src/components/notes/charts/view'
export { noteText } from '../../../src/notes/text'
export { default as demoCharts } from './note-charts-demo'
export const draw = (drawing: ReactNode) => renderToStaticMarkup(<svg>{drawing}</svg>)

/** The page fetches the text and the charts of one note when that note is opened. Here all of them are needed. */
export const pages = Object.fromEntries(await Promise.all(Object.entries(notePages).map(async ([slug, load]) => [slug, await load()] as const)))
export const chartSets = Object.fromEntries(Object.entries(pages).map(([slug, page]) => [slug, page.charts]))
