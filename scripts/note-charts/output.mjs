// What may leave the build. Titles, file names, error texts, prompts, prices
// and addresses are free text or money, and none of them can pass: a string is
// a code, a task's first eight characters, an experiment, a model or a date.
const STRINGS = [
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, // a code of ours: 'failed', 'real-estate', 'exp013'
  /^[0-9a-f]{8}$/, // a task
  /^gpt-[\w.-]+$/, // a model
  /^\d{4}-\d{2}(?:-\d{2})?$/, // a month or a day
  /^--(?:0[1-9]|1[0-2])$/, // a month without its year: '--05'
  /^-?\d+(?:\.\d+)?$/, // a number that keeps its zeros ('6.0'), or a year
]
const SOURCE = /^(?:tasks|(?:report|grade|second-grade|settings|note|facts|record):[a-z0-9-]+|records:[a-z0-9-]+(?:\/[\w.-]+)+)$/
const MOST_BYTES = 60_000

function walk(value, place) {
  if (value === null || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${place} is ${value}`)
    if (Number(value.toFixed(4)) !== value) throw new Error(`${place} is not rounded: ${value}`)
  } else if (typeof value === 'string') {
    // One letter for each of 220 tasks reads like a code, but a long string cannot be checked. Send the place of each state in a short list.
    if (value.length > 72) throw new Error(`${place} is a string of ${value.length} letters: send an array of small numbers instead, one for each task`)
    if (!STRINGS.some((pattern) => pattern.test(value))) throw new Error(`${place} may not be published: ${JSON.stringify(value.slice(0, 60))}`)
  } else if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${place}.${index}`))
  else if (typeof value === 'object') for (const [key, item] of Object.entries(value)) walk(item, `${place}.${key}`)
  else throw new Error(`${place} is ${typeof value}`)
}

/** Checks the charts of one note and returns the text of their file: one line for each chart, no date, so the same input gives the same bytes. */
export function printCharts(note, charts) {
  for (const [id, chart] of Object.entries(charts)) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(id)) throw new Error(`${note}: ${id} is no chart id`)
    // `below` is the build's own word, not the chart's: see `forChart` in sources.mjs.
    const { below, ...rest } = chart
    if (below !== undefined && below !== 'own-score') throw new Error(`${id}: below is ${below}`)
    if (Object.keys(rest).sort().join() !== 'data,numbers,sources') throw new Error(`${id}: a chart is its numbers, its data and its sources`)
    if (!chart.sources.length || !chart.sources.every((source) => SOURCE.test(source))) throw new Error(`${id} has no source`)
    if (Object.values(chart.numbers).some((value) => !['number', 'string'].includes(typeof value))) throw new Error(`${id}: a number is missing`)
    walk(chart.numbers, `${id}.numbers`)
    walk(chart.data, `${id}.data`)
  }
  const text = `{\n${Object.entries(charts).map(([id, chart]) => `${JSON.stringify(id)}: ${JSON.stringify(chart)}`).join(',\n')}\n}\n`
  if (text.length > MOST_BYTES) throw new Error(`${note}: ${text.length} bytes, more than ${MOST_BYTES}`)
  return text
}
