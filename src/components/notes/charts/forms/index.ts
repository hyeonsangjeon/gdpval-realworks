/**
 * The forms a chart can take. Each is a function from data and words to a
 * drawing and its table; how to use it is at the head of its file. What it
 * returns is a plain object, so a chart that wants another table or a legend
 * takes the rest as it is: `{ ...histogram(…), legend }`. A table that does not
 * count the same things as the drawing needs `total: undefined`.
 */
export { unitGrid } from './unitGrid'
export { jobCells } from './jobCells'
export { stateMap } from './stateMap'
export { heatMap } from './heatMap'
export { histogram } from './histogram'
export { dotStrip } from './dotStrip'
export { countedPairs, scatter } from './scatter'
export { stackedRows } from './stackedRows'
export { dumbbell } from './dumbbell'
export { slope } from './slope'
export { flow } from './flow'
export { lines } from './lines'
export { overTime } from './overTime'
export type { MapRow, MapState } from './stateMap'
export type { SlopeLine, SlopeStep } from './slope'
export type { FlowColumn, FlowPanel, FlowPath } from './flow'
export type { Line } from './lines'
export type { RunValue, TimePanel } from './overTime'
export { ChartPatterns } from './parts'
