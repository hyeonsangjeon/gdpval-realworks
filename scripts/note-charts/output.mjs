// What may leave the build. Titles, file names, error texts, prompts, prices
// and addresses are free text or money, and none of them can pass: a string is
// a code, a task's first eight characters, an experiment, a model or a date.
const STRINGS = [
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, // a code of ours: 'failed', 'real-estate', 'exp013'
  /^[0-9a-f]{8}$/, // a task
  /^gpt-[\w.-]+$/, // a model
  /^\d{4}-\d{2}(?:-\d{2})?$/, // a month or a day
  /^-?\d+(?:\.\d+)?$/, // a number that keeps its zeros: '6.0'
]
const SOURCE = /^(?:tasks|(?:report|grade|settings|note|facts):[a-z0-9-]+)$/
const MOST_BYTES = 60_000

function walk(value, place) {
  if (value === null || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${place} is ${value}`)
    if (Number(value.toFixed(4)) !== value) throw new Error(`${place} is not rounded: ${value}`)
  } else if (typeof value === 'string') {
    if (value.length > 72 || !STRINGS.some((pattern) => pattern.test(value))) throw new Error(`${place} may not be published: ${JSON.stringify(value.slice(0, 60))}`)
  } else if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${place}.${index}`))
  else if (typeof value === 'object') for (const [key, item] of Object.entries(value)) walk(item, `${place}.${key}`)
  else throw new Error(`${place} is ${typeof value}`)
}

/** Checks the charts of one note and returns the text of their file: one line for each chart, no date, so the same input gives the same bytes. */
export function printCharts(note, charts) {
  for (const [id, chart] of Object.entries(charts)) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(id)) throw new Error(`${note}: ${id} is no chart id`)
    if (Object.keys(chart).sort().join() !== 'data,numbers,sources') throw new Error(`${id}: a chart is its numbers, its data and its sources`)
    if (!chart.sources.length || !chart.sources.every((source) => SOURCE.test(source))) throw new Error(`${id} has no source`)
    if (Object.values(chart.numbers).some((value) => !['number', 'string'].includes(typeof value))) throw new Error(`${id}: a number is missing`)
    walk(chart.numbers, `${id}.numbers`)
    walk(chart.data, `${id}.data`)
  }
  const text = `{\n${Object.entries(charts).map(([id, chart]) => `${JSON.stringify(id)}: ${JSON.stringify(chart)}`).join(',\n')}\n}\n`
  if (text.length > MOST_BYTES) throw new Error(`${note}: ${text.length} bytes, more than ${MOST_BYTES}`)
  return text
}
